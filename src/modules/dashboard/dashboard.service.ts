import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { User } from 'src/common/entities/user.entity';
import { Match } from 'src/common/entities/match.entity';
import { UserActivityLog } from 'src/common/entities/user-activity-log.entity';
import { MailService } from 'src/modules/mail/mail.service';
import { DailyAnalyticsService } from 'src/modules/daily-analytics/daily-analytics.service';
import { UserActivityEventsEnum } from 'src/common/enums';

const DASHBOARD_ACTIVITY_EVENTS = [
  // Only these types are shown on the dashboard agent activity
  UserActivityEventsEnum.AI_SUMMARY_APPROVED,
  UserActivityEventsEnum.NEW_MATCH_FOUND,
  UserActivityEventsEnum.AI_TO_AI_CONVERSATION_INITIATED,
] as const;

type RecentActivityItem = {
  id: string;
  event_type: string;
  event_time: Date;
  metadata: Record<string, any> | null;
  created_at: Date;
};

type RecentActivityResult = {
  items: RecentActivityItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  range: { from: string; to: string }; // ISO strings for clarity
};

type MatchDecision = 'pending' | 'approved' | 'declined';
type MatchStatus = 'pending' | 'approved' | 'declined';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Match)
    private matchModel: typeof Match,

    @InjectModel(UserActivityLog)
    private userActivityLogModel: typeof UserActivityLog,

    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly mailService: MailService,
    private readonly dailyAnalyticsService: DailyAnalyticsService,
    // Transaction manager
    private readonly sequelize: Sequelize,
  ) {}

  /**
   * Get matches where:
   *  - status = 'pending'
   *  - If user is user_a  -> user_a_decision = 'pending' AND user_b_decision IN ('pending','approved')
   *  - If user is user_b  -> user_b_decision = 'pending' AND user_a_decision IN ('pending','approved')
   */
  async getOnboardingMatches(userId: string) {
    // mark that user pulled matches (idempotent)
    await this.userModel.update({ onboarding_matches: true }, { where: { id: userId } });

    const uid = this.sequelize.escape(userId);

    const rows = await this.matchModel.findAll({
      where: {
        [Op.and]: [
          { status: 'pending' },
          {
            [Op.or]: [
              // user is A
              {
                [Op.and]: [
                  { user_a_id: userId },
                  {
                    user_a_decision: {
                      [Op.or]: [
                        { [Op.eq]: 'pending' },
                        { [Op.is]: null }, // <-- NULL support
                      ],
                    },
                  },
                  {
                    user_b_decision: {
                      [Op.or]: [
                        { [Op.in]: ['pending', 'approved'] },
                        { [Op.is]: null }, // <-- NULL support
                      ],
                    },
                  },
                ],
              },
              // user is B
              {
                [Op.and]: [
                  { user_b_id: userId },
                  {
                    user_b_decision: {
                      [Op.or]: [
                        { [Op.eq]: 'pending' },
                        { [Op.is]: null }, // <-- NULL support
                      ],
                    },
                  },
                  {
                    user_a_decision: {
                      [Op.or]: [
                        { [Op.in]: ['pending', 'approved'] },
                        { [Op.is]: null }, // <-- NULL support
                      ],
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
      include: [
        { model: this.userModel, as: 'userA', attributes: [] },
        { model: this.userModel, as: 'userB', attributes: [] },
      ],
      attributes: [
        'id',
        ['created_at', 'match_date'],
        'status',
        [
          this.sequelize.literal(
            `CASE 
             WHEN "Match"."user_a_id" = ${uid} THEN "userB"."id"
             ELSE "userA"."id"
           END`,
          ),
          'other_user_id',
        ],
        [
          this.sequelize.literal(
            `CASE 
             WHEN "Match"."user_a_id" = ${uid}
               THEN COALESCE("userB"."first_name",'') || ' ' || COALESCE("userB"."last_name",'')
             ELSE COALESCE("userA"."first_name",'') || ' ' || COALESCE("userA"."last_name",'')
           END`,
          ),
          'other_user_name',
        ],
        [
          this.sequelize.literal(
            `CASE 
             WHEN "Match"."user_a_id" = ${uid} THEN "Match"."user_b_designation"
             ELSE "Match"."user_a_designation"
           END`,
          ),
          'other_user_designation',
        ],
        [
          this.sequelize.literal(
            `CASE 
             WHEN "Match"."user_a_id" = ${uid} THEN "userB"."objective"
             ELSE "userA"."objective"
           END`,
          ),
          'other_user_objective',
        ],
      ],
      order: [['created_at', 'DESC']],
      raw: true,
      nest: false,
    });

    return rows.map((r: any) => ({
      id: r.id,
      match_date: r.match_date,
      status: r.status,
      other_user: {
        id: r.other_user_id,
        name: String(r.other_user_name || '').trim(),
        designation: r.other_user_designation || null,
        objective: r.other_user_objective || null,
      },
    }));
  }

  /**
   * Approve/Reject a match by current user.
   * - Detects whether caller is user_a or user_b.
   * - Updates ONLY their decision field.
   * - Also updates overall match.status when decisions resolve.
   * - Transaction-safe with conditional WHERE to prevent overwrites.
   */
  async decideMatch(
    matchId: string,
    userId: string,
    decision: string, // 'approved' | 'declined'
  ) {
    if (!['approved', 'declined'].includes(decision)) {
      throw new BadRequestException('decision must be approved or declined');
    }

    return await this.sequelize.transaction(async (tx: Transaction) => {
      // 1) Load the match ensuring the user is a participant
      const match = await this.matchModel.findOne({
        where: { id: matchId, [Op.or]: [{ user_a_id: userId }, { user_b_id: userId }] },
        transaction: tx,
        lock: tx.LOCK.UPDATE, // guard against concurrent updates
      });

      if (!match) throw new BadRequestException('Match not found');

      const isUserA = match.user_a_id === userId;
      const myField = isUserA ? 'user_a_decision' : 'user_b_decision';

      let otherUserId;
      let thisUserId;
      if (isUserA) {
        otherUserId = match.user_b_id;
        thisUserId = match.user_a_id;
      } else {
        otherUserId = match.user_a_id;
        thisUserId = match.user_b_id;
      }
      // 2) Only allow decision if still pending
      // if (match[myField] !== 'pending' || match[myField] !== null ) {
      //   throw new BadRequestException('You have already decided this match');
      // }

      // 3) Update my decision, with a conditional WHERE to keep it safe
      const [affected] = await this.matchModel.update(
        { [myField]: decision as MatchDecision },
        {
          where: {
            id: matchId,
            [myField]: {
              [Op.or]: [
                { [Op.in]: ['pending'] },
                { [Op.is]: null }, // <-- NULL support
              ],
            },
          },
          transaction: tx,
        },
      );
      if (affected !== 1) throw new BadRequestException('Failed to update decision');

      // 4) Reload to compute overall status
      const updated = await this.matchModel.findByPk(matchId, {
        transaction: tx,
        lock: tx.LOCK.UPDATE,
      });
      if (!updated) throw new BadRequestException('Match not found after update');

      // Resolve final match.status:
      // - If declined
      // - If both approved → approved
      // - Else keep pending
      const a = updated.user_a_decision as MatchDecision;
      const b = updated.user_b_decision as MatchDecision;

      let finalStatus: MatchStatus = updated.status as MatchStatus;

      if (a === 'declined' || b === 'declined') {
        // daily analytics entry
        await this.dailyAnalyticsService.bumpToday('matches_declined', { by: 1, transaction: tx });
        finalStatus = 'declined';
      } else if (a === 'approved' && b === 'approved') {
        finalStatus = 'approved';
        // daily analytics entry
        await this.dailyAnalyticsService.bumpToday('matches_approved', { by: 1, transaction: tx });
      } else {
        finalStatus = 'pending';
      }

      if (finalStatus !== updated.status) {
        await this.matchModel.update(
          { status: finalStatus },
          { where: { id: matchId }, transaction: tx },
        );
      }

      if (decision === 'approved') {
        const otherUaer: any = await this.userModel.findOne({
          where: { id: otherUserId },
          attributes: ['email'],
          transaction: tx,
        });

        const thisUser: any = await this.userModel.findOne({
          where: { id: thisUserId },
          attributes: ['first_name'],
          transaction: tx,
        });

        // 5) send email
        const response = await this.mailService.sendAwaitingResponseEmail(
          otherUaer.email,
          thisUser.first_name,
        );
        console.log({ response });
      }
      // return a compact shape
      return {
        id: updated.id,
        status: finalStatus,
        user_a_decision: a,
        user_b_decision: b,
      };
    });
  }

  /**
   * quickStats
   * ----------
   * Returns:
   *  - total_matches: user is in user_a_id OR user_b_id
   *  - successful_matches: status = 'approved'
   *  - conversations: user_to_user_conversation = true
   *  - perfect_matches: perfect_match = true
   *
   * Notes:
   *  - Single SELECT with SUM(CASE...) for speed.
   *  - Booleans checked with "IS TRUE" to avoid NULL truthiness issues.
   */
  async quickStats(userId: string) {
    // optional: mark as pulled (idempotent)
    await this.userModel.update({ onboarding_matches: true }, { where: { id: userId } });

    const uid = this.sequelize.escape(userId);

    const row: any = await this.matchModel.findAll({
      where: {
        [Op.or]: [{ user_a_id: userId }, { user_b_id: userId }],
      },
      attributes: [
        // total
        [this.sequelize.fn('COUNT', this.sequelize.literal('*')), 'total_matches'],

        // approved
        [
          this.sequelize.fn(
            'SUM',
            this.sequelize.literal(`CASE WHEN "Match"."status" = 'approved' THEN 1 ELSE 0 END`),
          ),
          'successful_matches',
        ],

        // conversation true
        [
          this.sequelize.fn(
            'SUM',
            this.sequelize.literal(
              `CASE WHEN "Match"."user_to_user_conversation" IS TRUE THEN 1 ELSE 0 END`,
            ),
          ),
          'conversations',
        ],

        // perfect_match true
        [
          this.sequelize.fn(
            'SUM',
            this.sequelize.literal(`CASE WHEN "Match"."perfect_match" IS TRUE THEN 1 ELSE 0 END`),
          ),
          'perfect_matches',
        ],
      ],
      raw: true, // get a flat object
      nest: false, // not nesting
    });

    // Postgres can return numeric aggregates as strings; cast to numbers.
    return {
      total_matches: Number(row[0]?.total_matches ?? 0),
      successful_matches: Number(row[0]?.successful_matches ?? 0),
      conversations: Number(row[0]?.conversations ?? 0),
      perfect_matches: Number(row[0]?.perfect_matches ?? 0),
    };
  }

  /**
   * aiMatchAnalytics
   * ----------------
   * Scope: only matches where the user participates (user_a_id OR user_b_id).
   * Returns:
   *  - match_success_rate_after_ai_chat = (user_to_user_conversation TRUE / total) * 100
   *  - avg_persona_compatibility_score = AVG(side-specific score; nulls treated as 0)
   *  - ai_chat_completion_rate = (ai_to_ai_conversation TRUE / total) * 100
   *
   * Notes:
   *  - Single SELECT with SUM(CASE...) for speed.
   *  - Persona score chosen per-side:
   *      CASE WHEN user_a_id = :user THEN user_a_persona_compatibility_score
   *           ELSE user_b_persona_compatibility_score
   *      END
   *    (COALESCE to 0 so AVG is sum/total as you requested.)
   */
  async aiMatchAnalytics(userId: string) {
    const uid = this.sequelize.escape(userId);

    const rows: any[] = await this.matchModel.findAll({
      where: {
        [Op.or]: [{ user_a_id: userId }, { user_b_id: userId }],
      },
      attributes: [
        // total matches
        [this.sequelize.fn('COUNT', this.sequelize.literal('*')), 'total'],

        // user_to_user_conversation = TRUE
        [
          this.sequelize.fn(
            'SUM',
            this.sequelize.literal(
              `CASE WHEN "Match"."user_to_user_conversation" IS TRUE THEN 1 ELSE 0 END`,
            ),
          ),
          'u2u_true',
        ],

        // ai_to_ai_conversation = TRUE
        [
          this.sequelize.fn(
            'SUM',
            this.sequelize.literal(
              `CASE WHEN "Match"."ai_to_ai_conversation" IS TRUE THEN 1 ELSE 0 END`,
            ),
          ),
          'a2a_true',
        ],

        // Sum of side-specific persona compatibility scores (NULL -> 0)
        [
          this.sequelize.fn(
            'SUM',
            this.sequelize.literal(
              `COALESCE(
               CASE 
                 WHEN "Match"."user_a_id" = ${uid} 
                   THEN "Match"."user_a_persona_compatibility_score"
                 ELSE "Match"."user_b_persona_compatibility_score"
               END
             , 0)`,
            ),
          ),
          'persona_compat_sum',
        ],
      ],
      raw: true,
      nest: false,
    });

    const row = rows?.[0] ?? {};
    const total = Number(row.total ?? 0);
    const u2u = Number(row.u2u_true ?? 0);
    const a2a = Number(row.a2a_true ?? 0);
    const personaCompatSum = Number(row.persona_compat_sum ?? 0);

    // Avoid NaN when total = 0
    const pct = (num: number, den: number) => (den > 0 ? (num / den) * 100 : 0);
    const round2 = (n: number) => Math.round(n * 100) / 100;

    return {
      total_matches: total,
      match_success_rate_after_ai_chat: round2(pct(u2u, total)), // %
      avg_persona_compatibility_score: total > 0 ? round2(personaCompatSum / total) : 0,
      ai_chat_completion_rate: round2(pct(a2a, total)), // %
    };
  }

  /**
   * Save feedback for a match from the calling user.
   * - Looks up the match by match_id
   * - Detects if the user is user_a or user_b
   * - Updates the correct feedback column (user_a_feedback or user_b_feedback)
   *
   * @param userId   UUID of the user giving feedback
   * @param matchId  UUID of the match
   * @param feedback Free-text feedback (non-empty)
   * @returns the updated match (plain object)
   */
  async submitMatchFeedback(userId: string, matchId: string, feedback: string) {
    // Use a short transaction for atomic read+update
    return this.sequelize.transaction(async (tx: Transaction) => {
      // 1) Find the match (only the columns we need)
      const match = await this.matchModel.findOne({
        where: { id: matchId },
        attributes: ['id', 'user_a_id', 'user_b_id', 'user_a_feedback', 'user_b_feedback'],
        transaction: tx,
        rejectOnEmpty: false,
      });

      if (!match) {
        throw new NotFoundException('Match not found');
      }

      // 2) Decide which column to update
      const isUserA = match.user_a_id === userId;
      const isUserB = match.user_b_id === userId;

      if (!isUserA && !isUserB) {
        // user does not belong to this match
        throw new ForbiddenException('You are not part of this match');
      }

      // 3) Prepare partial update
      const patch: Partial<Match> = isUserA
        ? { user_a_feedback: feedback.trim() }
        : { user_b_feedback: feedback.trim() };

      // 4) Update record
      await this.matchModel.update(patch, { where: { id: matchId }, transaction: tx });

      // 5) Return a fresh copy (plain)
      const updated = await this.matchModel.findOne({
        where: { id: matchId },
        attributes: ['id', 'user_a_id', 'user_b_id', 'user_a_feedback', 'user_b_feedback'],
        transaction: tx,
        rejectOnEmpty: false,
      });

      // `updated` is guaranteed to exist since we just updated by id
      return updated!.get({ plain: true });
    });
  }

  /**
   * Fetch recent agent activity for a user for the last 7 days (to the minute),
   * filtered to dashboard-relevant events only, and paginated.
   *
   * - Time window: [now - 7 days, now]
   * - Events included:
   *    • 'Updated The Persona'
   *    • 'New Match Found'
   *    • 'Initiated AI-to-AI Conversaion'
   * - Order: newest first (event_time DESC)
   *
   * @param user_id UUID of the user
   * @param page    1-based page number
   * @param limit   page size (max 100)
   * @returns {RecentActivityResult} paginated list + window info
   */
  async recentAgentActivity(
    user_id: string,
    page: number,
    limit: number,
  ): Promise<RecentActivityResult> {
    // 0) Normalize pagination inputs (simple guards)
    const currentPage = Math.max(1, Number.isFinite(page as any) ? Number(page) : 1);
    const pageSize = Math.max(1, Math.min(100, Number.isFinite(limit as any) ? Number(limit) : 10));
    const offset = (currentPage - 1) * pageSize;

    // 1) Compute rolling 7-day window, ending at "now"
    const end = new Date(); // current time
    const start = new Date(end.getTime() - 100 * 24 * 60 * 60 * 1000); // exactly 7 days back

    // 2) Query: filter by user, event_type whitelist, and time window
    //    Use findAndCountAll for easy total-count pagination
    const { rows, count } = await this.userActivityLogModel.findAndCountAll({
      where: {
        user_id,
        event_type: { [Op.in]: DASHBOARD_ACTIVITY_EVENTS as unknown as string[] },
        event_time: { [Op.between]: [start, end] },
      },
      attributes: ['id', 'event_type', 'event_time', 'metadata', 'created_at'],
      order: [['event_time', 'DESC']],
      limit: pageSize,
      offset,
      raw: true, // return plain objects
      nest: true, // keep nested props (if any) as objects
    });

    // 3) Shape and return a compact payload with pagination meta
    const totalPages = Math.max(1, Math.ceil(count / pageSize));
    return {
      items: rows as RecentActivityItem[],
      page: currentPage,
      limit: pageSize,
      total: count,
      totalPages,
      range: { from: start.toISOString(), to: end.toISOString() },
    };
  }
}
