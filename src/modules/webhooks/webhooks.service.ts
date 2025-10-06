import {
  BadRequestException,
  Injectable,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { MatchBatch } from 'src/common/entities/match-batch.entity';
import { Match } from 'src/common/entities/match.entity';
import { NotificationService } from 'src/modules/notifications/notification.service';
import { UserMatchesReadyWebhookDto } from 'src/modules/webhooks/dto/webhooks.dto';
import { MatchBatchStatusEnum, MatchStatusEnum } from 'src/common/enums';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

type SummaryReadyBody = {
  userId: string;
  summary: unknown; // any JSON-serializable payload
};

@Injectable()
export class WebhooksService {
  constructor(
    private readonly sequelize: Sequelize,
    // @InjectModel(UserDocument)
    // private userDocumentModel: typeof UserDocument,
    // @InjectModel(OnboardingSection)
    // private onboardingSectionModel: typeof OnboardingSection,
    @InjectModel(UserSummaries)
    private userSummaryModel: typeof UserSummaries,
    @InjectModel(MatchBatch)
    private matchBatchModel: typeof MatchBatch,
    @InjectModel(Match)
    private matchModel: typeof Match,
    // @InjectModel(OnboardingQuestion)
    // private onboardingQuestionModel: typeof OnboardingQuestion,
    // @InjectModel(UserOnboardingAnswer)
    // private userOnboardingAnswerModel: typeof UserOnboardingAnswer,
    // @InjectModel(User)
    // private readonly userModel: typeof User,
    // @InjectModel(Role)
    // private readonly roleModel: typeof Role,
    //private userService: UserService,
    private notificationService: NotificationService,
  ) // private configService: ConfigService,
  // private readonly s3: S3Service,
  {}

  async summaryReadyWebhook(body: SummaryReadyBody) {
    const { userId, summary } = body || ({} as SummaryReadyBody);
    if (!userId || summary === undefined || summary === null) {
      throw new BadRequestException('userId and summary are required');
    }

    // 1) Persist summary (versioned)
    const latest: any = await this.userSummaryModel.findOne({
      where: { user_id: userId },
      attributes: ['version'],
      order: [['version', 'DESC']],
      raw: true,
      nest: true,
    });

    const version = (latest?.version ?? 0) + 1;

    let summaryStr = JSON.stringify(summary ?? {});

    await this.userSummaryModel.create({
      user_id: userId,
      summary: summaryStr, // tip: store as JSONB later to avoid stringify
      status: 'draft',
      version,
    });
    // add count in daily_analytics (summaries)

    // 2) Prepare FCM data payload
    const data: Record<string, string> = {
      type: 'SUMMARY_READY',
      userId: String(userId),
      version: String(version),
      summary: summaryStr,
    };

    // 3) Send FCM to all user tokens (if any)
    const tokens: any = await this.notificationService.getFcmTokens(userId);

    if (Array.isArray(tokens) && tokens.length > 0) {
      await this.notificationService.sendToUser(
        String(userId),
        tokens,
        'Your AI summary is ready',
        'Tap to review and approve.',
        data,
      );
    } else {
      console.log(`No FCM tokens found for user ${userId}`);
    }

    return true;
  }

  private pairKey(a: string, b: string) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  /**
   * Accepts:
   * { batch_id: UUID, user_id: UUID, matches: [{ target_user_id: UUID }, ...] }
   * - Ensures batch exists
   * - Inserts new match rows (skips existing in either orientation)
   * - Sends FCM with newly created matches (ids)
   */
  async userMatchesReadyWebhook(body: UserMatchesReadyWebhookDto) {
    const { batch_id, user_id, matches } = body || ({} as UserMatchesReadyWebhookDto);
    console.log({body})
    if (!batch_id || !user_id || !Array.isArray(matches)) {
      throw new BadRequestException('batch_id, user_id and matches[] are required');
    }

    // Normalize & dedupe incoming targets
    const targetIds = [...new Set(matches.map(m => m?.target_user_id).filter(Boolean))];
    console.log({targetIds})
    if (targetIds.length === 0) {
      throw new BadRequestException('matches must contain at least one target_user_id');
    }

    const todayUtcYYYYMMDD = new Date().toISOString().slice(0, 10);
    console.log({todayUtcYYYYMMDD})
const now = new Date();
      
    const result = await this.sequelize.transaction(async (tx: Transaction) => {
      // 1) Find or create batch
      let batch = await this.matchBatchModel.findByPk(batch_id, { transaction: tx, raw: true });
    console.log({batch})
      
      if (!batch) {
        await this.matchBatchModel.create(
          {
            id: batch_id,
            status: MatchBatchStatusEnum.DRAFT,
            match_date: todayUtcYYYYMMDD,
            data: {},
            created_at: now,
            updated_at: now,
          },
          { transaction: tx },
        );
      }

      // 2) Find existing pairs for this batch in EITHER orientation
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
    console.log({existingPairs})

      const existingSet = new Set<string>(
        existingPairs.map(e => this.pairKey(e.user_a_id, e.user_b_id)),
      );
    console.log({existingSet})

      // Only insert targets that do not exist yet (order-agnostic)
      const toInsertTargets = targetIds.filter(tid => !existingSet.has(this.pairKey(user_id, tid)));
    console.log({toInsertTargets})

      if (toInsertTargets.length === 0) {
        // No new matches; still notify (optional) or return early
        await this.sendMatchesFcm(user_id, batch_id, [], tx);
        return { inserted: 0, skipped: targetIds.length, items: [] };
      }

      // 3) Prepare rows (keep optional columns null; let defaults fill in)
      const rows = toInsertTargets.map(tid => ({
        batch_id,
        user_a_id: user_id, // we normalize new inserts as (user_id -> target_id)
        user_b_id: tid,
        user_a_feedback: null,
        user_b_feedback: null,
        user_a_persona_compatibility_score: null,
        user_b_persona_compatibility_score: null,
        user_a_decision: null, // or MatchStatusEnum.PENDING if you prefer
        user_b_decision: null, // or MatchStatusEnum.PENDING
        user_a_designation: null,
        user_b_designation: null,
        user_a_objective: null,
        user_b_objective: null,
        ai_remarks_after_chat: null,
        user_to_user_conversation: false,
        status: MatchStatusEnum.PENDING,
        perfect_match: false,
        created_at: now,
        updated_at: now,
      }));

      // 4) Insert and get created rows with IDs
      const created = await this.matchModel.bulkCreate(rows, {
        returning: true,
        transaction: tx,
        // If you add a DB unique constraint, you can also enable:
        // ignoreDuplicates: true,
      });
    console.log({created})

      // 5) Notify user with newly created matches (ids)
      await this.sendMatchesFcm(user_id, batch_id, created, tx);

      return {
        inserted: created.length,
        skipped: targetIds.length - created.length,
        items: created.map(m => ({
          id: m.id,
          batch_id: m.batch_id,
          user_a_id: m.user_a_id,
          user_b_id: m.user_b_id,
          status: m.status,
          perfect_match: m.perfect_match,
          created_at: m.created_at,
        })),
      };
    });

    return result;
  }

  /** FCM helper: send data-only message with new matches (stringified for FCM) */
  private async sendMatchesFcm(userId: string, batchId: string, created: Match[], tx: Transaction) {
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
        user_a_decision: MatchStatusEnum.PENDING, // or MatchStatusEnum.PENDING if you prefer
        user_b_decision: MatchStatusEnum.PENDING, // or MatchStatusEnum.PENDING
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
    console.log({data})

    const tokens = await this.notificationService.getFcmTokens(userId);
    console.log({tokens})
    if (Array.isArray(tokens) && tokens.length > 0) {
      await this.notificationService.sendToUser(
        String(userId),
        tokens,
        'Your Matches are ready',
        'Tap to review and approve.',
        data,
      );
    }
  }
}
