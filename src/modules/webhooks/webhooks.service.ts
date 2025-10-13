/**
 * WebhooksService
 * -------------------------------------------------------------
 * Purpose:
 * - Handle incoming webhook events from AI + Matching services.
 * - Persist AI summaries (versioned) and insert match rows.
 * - Notify users via FCM when summaries or matches are ready.
 *
 * Summary:
 * - All DB writes are wrapped in Sequelize transactions for atomicity.
 * - External I/O (FCM, HTTP) is performed after successful commits.
 */

import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { MatchBatch } from 'src/common/entities/match-batch.entity';
import { Match } from 'src/common/entities/match.entity';
import { NotificationService } from 'src/modules/notifications/notification.service';
import {
  UserMatchesReadyWebhookDto,
  MatchesReadyWebhookDto,
} from 'src/modules/webhooks/dto/webhooks.dto';
import { MatchBatchStatusEnum, MatchStatusEnum } from 'src/common/enums';

type SummaryReadyBody = {
  userId: string;
  summary: unknown; // JSON-serializable payload
};

@Injectable()
export class WebhooksService {
  constructor(
    private readonly sequelize: Sequelize,

    @InjectModel(UserSummaries)
    private userSummaryModel: typeof UserSummaries,

    @InjectModel(MatchBatch)
    private matchBatchModel: typeof MatchBatch,

    @InjectModel(Match)
    private matchModel: typeof Match,

    private readonly notificationService: NotificationService,
  ) {}

  /**
   * summaryReadyWebhook
   * -----------------------------------------------------------
   * Summary:
   * - Persist a new version of user's AI summary, then notify user.
   *
   * Steps:
   * 1) Validate input (userId + summary).
   * 2) TX: read latest version → create next version as "draft".
   * 3) After commit: send FCM data-only message to the user.
   *
   * Flow:
   * webhook → validate → TX(create summary) → commit → FCM notify → return true
   */
  async summaryReadyWebhook(body: SummaryReadyBody) {
    const { userId, summary } = body || ({} as SummaryReadyBody);
    if (!userId || summary === undefined || summary === null) {
      throw new BadRequestException('userId and summary are required');
    }

    // 1–2) persist inside a transaction
    const { version, summaryStr } = await this.sequelize.transaction(async (tx: Transaction) => {
      const latest: any = await this.userSummaryModel.findOne({
        where: { user_id: userId },
        attributes: ['version'],
        order: [['version', 'DESC']],
        raw: true,
        transaction: tx,
      });

      const nextVersion = (latest?.version ?? 0) + 1;
      const serialized = JSON.stringify(summary ?? {});

      await this.userSummaryModel.create(
        {
          user_id: userId,
          summary: serialized, // store as JSON string; change to JSONB column when available
          status: 'draft',
          version: nextVersion,
        },
        { transaction: tx },
      );

      return { version: nextVersion, summaryStr: serialized };
    });

    // 3) notify after successful commit
    const data: Record<string, string> = {
      type: 'SUMMARY_READY',
      userId: String(userId),
      version: String(version),
      summary: summaryStr,
    };

    const tokens = await this.notificationService.getFcmTokens(userId);
    if (Array.isArray(tokens) && tokens.length > 0) {
      await this.notificationService.sendToUser(
        String(userId),
        tokens,
        'Your AI summary is ready',
        'Tap to review and approve.',
        data,
      );
    }

    return true;
  }

  /**
   * userMatchesReadyWebhook
   * -----------------------------------------------------------
   * Summary:
   * - Ensure batch exists and insert missing user match pairs.
   * - Sends FCM with list of just-created matches.
   *
   * Steps:
   * 1) Validate input (batch_id, user_id, matches[]).
   * 2) Build map of target_id → target_designation.
   * 3) TX:
   *    a) upsert batch if not exists.
   *    b) load existing pairs in either orientation (A|B or B|A).
   *    c) insert only missing pairs normalized as (user_a=user_id, user_b=target).
   * 4) After commit: send FCM with created items.
   *
   * Flow:
   * webhook → validate → map targets → TX(upsert batch + insert matches) → commit → FCM → return
   */
  async userMatchesReadyWebhook(body: UserMatchesReadyWebhookDto) {
    const { batch_id, user_id, matches } = body || ({} as UserMatchesReadyWebhookDto);
    if (!batch_id || !user_id || !Array.isArray(matches)) {
      throw new BadRequestException('batch_id, user_id and matches[] are required');
    }

    // 2) collect targets and optional designations
    const byId = new Map<string, string | null>();
    for (const m of matches) {
      if (m?.target_user_id) byId.set(m.target_user_id, m.target_user_designation ?? null);
    }
    const targetIds = [...byId.keys()];
    if (targetIds.length === 0) {
      throw new BadRequestException('matches must contain at least one target_user_id');
    }

    // helpers
    const todayUtcYYYYMMDD = new Date().toISOString().slice(0, 10);
    const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

    // 3) all writes are transactional
    const createdRows = await this.sequelize.transaction(async (tx: Transaction) => {
      const now = new Date();

      // 3a) ensure batch exists
      const found = await this.matchBatchModel.findByPk(batch_id, {
        transaction: tx,
        raw: true,
      });
      if (!found) {
        await this.matchBatchModel.create(
          {
            id: batch_id,
            status: MatchBatchStatusEnum.COMPLETED,
            match_date: todayUtcYYYYMMDD,
            data: {},
            created_at: now,
            updated_at: now,
          },
          { transaction: tx },
        );
      }

      // 3b) load existing pairs for this batch in either orientation
      const existingPairs = await this.matchModel.findAll({
        where: {
          batch_id,
          [Op.or]: [
            { user_a_id: user_id, user_b_id: { [Op.in]: targetIds } },
            { user_b_id: user_id, user_a_id: { [Op.in]: targetIds } },
          ],
        },
        attributes: ['user_a_id', 'user_b_id'],
        raw: true,
        transaction: tx,
      });

      const existingSet = new Set<string>(
        existingPairs.map(e => pairKey(e.user_a_id, e.user_b_id)),
      );

      // 3c) prepare only missing rows; normalize as (A=user_id, B=target)
      const toInsertTargets = targetIds.filter(tid => !existingSet.has(pairKey(user_id, tid)));

      if (toInsertTargets.length === 0) {
        return [] as Match[];
      }

      const rows = toInsertTargets.map(tid => ({
        batch_id,
        user_a_id: user_id,
        user_b_id: tid,
        user_a_feedback: null,
        user_b_feedback: null,
        user_a_persona_compatibility_score: null,
        user_b_persona_compatibility_score: null,
        user_a_decision: null,
        user_b_decision: null,
        user_a_designation: null,
        user_b_designation: byId.get(tid) ?? null,
        user_a_objective: null,
        user_b_objective: null,
        ai_remarks_after_chat: null,
        user_to_user_conversation: false,
        status: MatchStatusEnum.PENDING,
        perfect_match: false,
        created_at: now,
        updated_at: now,
      }));

      const created = await this.matchModel.bulkCreate(rows, {
        returning: true,
        transaction: tx,
      });

      return created;
    });

    // 4) notify after successful commit (data-only push)
    await this.sendMatchesFcm(user_id, batch_id, createdRows);

    return {
      inserted: createdRows.length,
      skipped: Math.max(0, targetIds.length - createdRows.length),
      items: createdRows.map(m => ({
        id: m.id,
        batch_id: m.batch_id,
        user_a_id: m.user_a_id,
        user_b_id: m.user_b_id,
        user_b_designation: m.user_b_designation,
        status: m.status,
        perfect_match: m.perfect_match,
        created_at: m.created_at,
      })),
    };
  }

  /**
   * sendMatchesFcm
   * -----------------------------------------------------------
   * Summary:
   * - Send a data-only FCM notification with the newly created matches.
   *
   * Steps:
   * 1) Build compact payload.
   * 2) Fetch user's FCM tokens.
   * 3) Send notification if tokens exist.
   *
   * Flow:
   * items[] → payload → tokens → sendToUser
   */
  private async sendMatchesFcm(userId: string, batchId: string, created: Match[]) {
    const data: Record<string, string> = {
      type: 'MATCHES_READY',
      userId: String(userId),
      batchId: String(batchId),
      items: JSON.stringify(
        created.map(m => ({
          id: m.id,
          user_a_id: m.user_a_id,
          user_b_id: m.user_b_id,
          user_a_feedback: m.user_a_feedback,
          user_b_feedback: m.user_b_feedback,
          user_a_persona_compatibility_score: m.user_a_persona_compatibility_score,
          user_b_persona_compatibility_score: m.user_b_persona_compatibility_score,
          user_a_decision: MatchStatusEnum.PENDING,
          user_b_decision: MatchStatusEnum.PENDING,
          user_a_designation: m.user_a_designation,
          user_b_designation: m.user_b_designation,
          user_a_objective: m.user_a_objective,
          user_b_objective: m.user_b_objective,
          ai_remarks_after_chat: m.ai_remarks_after_chat,
          user_to_user_conversation: m.user_to_user_conversation,
          status: m.status,
          perfect_match: m.perfect_match,
          created_at: m.created_at,
          updated_at: m.updated_at,
        })),
      ),
    };

    const tokens = await this.notificationService.getFcmTokens(userId);
    if (Array.isArray(tokens) && tokens.length > 0) {
      await this.notificationService.sendToUser(
        String(userId),
        tokens,
        'Your Matches are ready',
        'Tap to review.',
        data,
      );
    }
  }

  /**
   * matchesReadyWebhook
   * ------------------------------------------------------------
   * Summary:
   * - Accepts a batch of ready matches and saves missing pairs to DB.
   *
   * Payload:
   * {
   *   batch_id: UUID,
   *   matches: [
   *     { user_a_id: UUID, user_a_designation?: string,
   *       user_b_id: UUID, user_b_designation?: string },
   *     ...
   *   ]
   * }
   *
   * Steps:
   *  1) Validate input; normalize and de-duplicate pairs (order-independent).
   *  2) TX: ensure batch row exists (create if missing).
   *  3) TX: load existing pairs for this batch; build a canonical Set.
   *  4) TX: insert only missing pairs using provided A/B + designations.
   *  5) Return summary (inserted, skipped, items).
   */
  async matchesReadyWebhook(body: MatchesReadyWebhookDto) {
    const { batch_id, matches } = body || ({} as MatchesReadyWebhookDto);
    if (!batch_id || !Array.isArray(matches) || matches.length === 0) {
      throw new BadRequestException('batch_id and matches[] are required');
    }

    // Helper: canonical key so A|B == B|A
    const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

    // 1) Normalize + de-duplicate incoming pairs
    type InPair = {
      user_a_id: string;
      user_b_id: string;
      user_a_designation?: string | null;
      user_b_designation?: string | null;
    };

    const incoming: InPair[] = [];
    const seenIncoming = new Set<string>();
    const allUserIds = new Set<string>();

    for (const m of matches) {
      const ua = m?.user_a_id?.trim?.();
      const ub = m?.user_b_id?.trim?.();
      if (!ua || !ub || ua === ub) continue; // skip invalid/self pairs

      const k = pairKey(ua, ub);
      if (seenIncoming.has(k)) continue;
      seenIncoming.add(k);

      incoming.push({
        user_a_id: ua,
        user_b_id: ub,
        user_a_designation: m?.user_a_designation ?? null,
        user_b_designation: m?.user_b_designation ?? null,
      });

      allUserIds.add(ua);
      allUserIds.add(ub);
    }

    if (incoming.length === 0) {
      throw new BadRequestException('matches[] must contain at least one valid pair');
    }

    const todayUtcYYYYMMDD = new Date().toISOString().slice(0, 10);

    // 2–4) Transaction for DB writes
    const createdRows = await this.sequelize.transaction(async (tx: Transaction) => {
      const now = new Date();

      // 2) Ensure batch exists
      const existingBatch = await this.matchBatchModel.findByPk(batch_id, {
        transaction: tx,
        raw: true,
      });

      if (!existingBatch) {
        await this.matchBatchModel.create(
          {
            id: batch_id,
            status: MatchBatchStatusEnum.COMPLETED, // batch delivered/ready
            match_date: todayUtcYYYYMMDD,
            data: {},
            created_at: now,
            updated_at: now,
          },
          { transaction: tx },
        );
      }

      // 3) Load existing pairs for this batch; restrict by involved user ids
      const ids = [...allUserIds];
      const existingPairs = await this.matchModel.findAll({
        where: {
          batch_id,
          [Op.or]: [{ user_a_id: { [Op.in]: ids } }, { user_b_id: { [Op.in]: ids } }],
        },
        attributes: ['user_a_id', 'user_b_id'],
        raw: true,
        transaction: tx,
      });

      const existingSet = new Set<string>(
        existingPairs.map(e => pairKey(e.user_a_id, e.user_b_id)),
      );

      // 4) Prepare only missing rows (use provided A/B orientation as-is)
      const rows = incoming
        .filter(p => !existingSet.has(pairKey(p.user_a_id, p.user_b_id)))
        .map(p => ({
          batch_id,
          user_a_id: p.user_a_id,
          user_b_id: p.user_b_id,
          user_a_feedback: null,
          user_b_feedback: null,
          user_a_persona_compatibility_score: null,
          user_b_persona_compatibility_score: null,
          user_a_decision: MatchStatusEnum.PENDING,
          user_b_decision: MatchStatusEnum.PENDING,
          user_a_designation: p.user_a_designation ?? null,
          user_b_designation: p.user_b_designation ?? null,
          user_a_objective: null,
          user_b_objective: null,
          ai_remarks_after_chat: null,
          user_to_user_conversation: false,
          status: MatchStatusEnum.PENDING,
          perfect_match: false,
          created_at: now,
          updated_at: now,
        }));

      if (rows.length === 0) return [] as Match[];

      const created = await this.matchModel.bulkCreate(rows, {
        returning: true,
        transaction: tx,
      });

      return created;
    });

    // 5) Response summary (no FCM here, scope is "save to DB")
    return {
      inserted: createdRows.length,
      skipped: Math.max(0, incoming.length - createdRows.length),
      items: createdRows.map(m => ({
        id: m.id,
        batch_id: m.batch_id,
        user_a_id: m.user_a_id,
        user_b_id: m.user_b_id,
        user_a_designation: m.user_a_designation,
        user_b_designation: m.user_b_designation,
        status: m.status,
        perfect_match: m.perfect_match,
        created_at: m.created_at,
      })),
    };
  }
}
