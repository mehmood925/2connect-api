import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction, WhereOptions, literal, fn, col } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { User } from 'src/common/entities/user.entity';
import { Match } from 'src/common/entities/match.entity';
import { UserActivityLog } from 'src/common/entities/user-activity-log.entity';
import { AiConversation } from 'src/common/entities/ai-conversation.entity';
import { MailService } from 'src/modules/mail/mail.service';
import { DailyAnalyticsService } from 'src/modules/daily-analytics/daily-analytics.service';
import { UserActivityEventsEnum } from 'src/common/enums';
import { ListMatchesDto, CountMatchesDto } from 'src/modules/dashboard/dto/dashboard.dto';
import { StatusEnum, SubStatusEnum } from 'src/common/utils/constants/list-matches.constant';
import { AIServiceFacade } from 'src/integration/ai-service/ai-service.facade';
import { UserFeedbackRequest } from 'src/integration/ai-service/types/requests.type';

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
    @InjectModel(AiConversation)
    private readonly aiConversationModel: typeof AiConversation,
    private readonly mailService: MailService,
    private readonly dailyAnalyticsService: DailyAnalyticsService,
    private readonly aiService: AIServiceFacade,
    // Transaction manager
    private readonly sequelize: Sequelize,
  ) {}  /**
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
        'user_a_id',
        'user_b_id',
        'user_a_decision',
        'user_b_decision',
        'user_a_feedback',
        'user_b_feedback',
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

    return rows.map((r: any) => {
      // Determine if current user is userA or userB
      const isUserA = r.user_a_id === userId;
      const myDecision = isUserA ? r.user_a_decision : r.user_b_decision;
      const otherDecision = isUserA ? r.user_b_decision : r.user_a_decision;

      // For onboarding matches, status is always 'pending'
      // Compute status_label based on decisions
      let statusLabel = 'Pending';
      
      if (myDecision === 'approved') {
        statusLabel = 'Awaiting Other';
      }

      // Compute feedback message based on conditions
      let feedbackMessage = '';
      const userAFeedback = r.user_a_feedback;
      const userBFeedback = r.user_b_feedback;
      const hasFeedback = (userAFeedback && userAFeedback.trim()) || (userBFeedback && userBFeedback.trim());

      if (statusLabel === 'Passed') {
        // Both parties declined
        feedbackMessage = 'The match has been Passed by both parties';
      } else if (hasFeedback) {
        // At least one party gave feedback
        feedbackMessage = 'Feedback has been collected';
      } else {
        // No feedback from either side
        feedbackMessage = 'No Feedback was given';
      }

      return {
        id: r.id,
        match_date: r.match_date,
        status: r.status,
        status_label: statusLabel,
        feedback: feedbackMessage,
        other_user: {
          id: r.other_user_id,
          name: String(r.other_user_name || '').trim(),
          designation: r.other_user_designation || null,
          objective: r.other_user_objective || null,
        },
      };
    });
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
      if (match[myField] !== 'pending' && match[myField] !== null && match[myField] !== undefined) {
        throw new BadRequestException('You have already submitted your decision for this match');
      }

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

      // daily analytics entry
      if (decision === 'declined') {
        await this.dailyAnalyticsService.bumpToday('matches_declined', { by: 1, transaction: tx });
      } else if (decision === 'approved') {
        await this.dailyAnalyticsService.bumpToday('matches_approved', { by: 1, transaction: tx });
      }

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
        finalStatus = 'declined';
      } else if (a === 'approved' && b === 'approved') {
        finalStatus = 'approved';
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
   * - Sends feedback to AI service for learning and persona refinement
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

      // 5) Send feedback to AI service for learning
      // This happens outside the transaction to avoid blocking DB commit
      // Fire-and-forget approach (don't wait for AI response)
      this.sendFeedbackToAI(userId, matchId, feedback).catch((error) => {
        // Log error but don't fail the entire operation
        console.error('Failed to send feedback to AI service:', error);
      });

      // 6) Return a fresh copy (plain)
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
   * Send feedback to AI service
   * ---------------------------
   * Private helper method that sends match feedback to AI service
   * for persona refinement and learning
   *
   * @param userId User ID
   * @param matchId Match ID
   * @param feedback Feedback text
   */
  private async sendFeedbackToAI(userId: string, matchId: string, feedback: string) {
    try {
      const request: UserFeedbackRequest = {
        user_id: userId,
        type: 'match',
        id: matchId,
        feedback: feedback.trim(),
      };

      await this.aiService.submitFeedback(request);
    } catch (error) {
      // Re-throw to be caught by caller
      throw error;
    }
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

  /**
   * List matches for the logged-in user with filters & pagination.
   * - status: pending | approved | declined
   * - sub_status depends on status (see JSDoc switch below)
   * - start_date, end_date filter by created_at (match_date)
   * - returns paginated items with "other_user" fields (id, name, designation, objective)
   */
  async listMatches(userId: string, dto: ListMatchesDto) {
    // 1) Safety + pagination
    // validate status and sub_status
    await this.assertStatusSubStatusRules(dto);

    const page = Math.max(1, Number(dto.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(dto.limit ?? 20)));
    const offset = (page - 1) * limit;

    // 2) Precompute common bits
    const uid = this.sequelize.escape(userId); // safe for CASE literals

    // 3) Date window (inclusive)
    const dateWhere: WhereOptions = {};
    if (dto.start_date || dto.end_date) {
      dateWhere['created_at'] = {
        ...(dto.start_date ? { [Op.gte]: dto.start_date } : {}),
        ...(dto.end_date ? { [Op.lte]: dto.end_date } : {}),
      };
    }

    /**
     * 4) Status/Sub-Status Matrix (A-side and B-side branches)
     *
     * PENDING (ignore sub_status):
     *   A-branch: user_a_id=userId AND user_a_decision IN (pending,NULL) AND user_b_decision IN (pending,approved,NULL)
     *   B-branch: user_b_id=userId AND user_b_decision IN (pending,NULL) AND user_a_decision IN (pending,approved,NULL)
     *
     * APPROVED:
     *   sub_status=approved:
     *     BOTH approved & status=approved
     *   sub_status=awaiting_other:
     *     A approved / B pending | A pending / B approved, but overall status still pending
     *   sub_status=all:
     *     UNION of above two
     *
     * DECLINED:
     *   sub_status=passed_by_me:
     *     logged user's decision = declined (status overall declined)
     *   sub_status=passed_by_other:
     *     other user's decision = declined (status overall declined)
     *   sub_status=passed (both declined):
     *     both decisions declined (status overall declined)
     *   sub_status=all:
     *     UNION of the three above
     */

    // helpers for NULL-safe "pending"
    const isPendingOrNull = { [Op.or]: [{ [Op.eq]: 'pending' }, { [Op.is]: null }] };
    const isPendingApprovedOrNull = {
      [Op.or]: [{ [Op.in]: ['pending', 'approved'] }, { [Op.is]: null }],
    };

    // Build OR branches for "user is A" and "user is B"
    const branches: WhereOptions[] = [];

    // --- PENDING ---
    if (dto.status === StatusEnum.PENDING) {
      branches.push(
        {
          [Op.and]: [
            { status: StatusEnum.PENDING },
            dateWhere,
            { user_a_id: userId },
            { user_a_decision: isPendingOrNull },
            { user_b_decision: isPendingApprovedOrNull },
          ],
        },
        {
          [Op.and]: [
            { status: StatusEnum.PENDING },
            dateWhere,
            { user_b_id: userId },
            { user_b_decision: isPendingOrNull },
            { user_a_decision: isPendingApprovedOrNull },
          ],
        },
      );
    }

    // --- APPROVED ---
    if (dto.status === StatusEnum.APPROVED) {
      const sub = dto.sub_status ?? SubStatusEnum.ALL;

      // Case 1: both approved & status=approved
      const bothApprovedA: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.APPROVED },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.APPROVED },
          { user_b_decision: StatusEnum.APPROVED },
        ],
      };
      const bothApprovedB: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.APPROVED },
          dateWhere,
          { user_b_id: userId },
          { user_a_decision: StatusEnum.APPROVED },
          { user_b_decision: StatusEnum.APPROVED },
        ],
      };

      // Case 2: I approved, other pending (awaiting_other). Overall status still pending.
      const awaitingOtherA: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.PENDING },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.APPROVED },
          { user_b_decision: { [Op.or]: [StatusEnum.PENDING, { [Op.is]: null }] } },
        ],
      };
      const awaitingOtherB: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.PENDING },
          dateWhere,
          { user_b_id: userId },
          { user_b_decision: StatusEnum.APPROVED },
          { user_a_decision: { [Op.or]: [StatusEnum.PENDING, { [Op.is]: null }] } },
        ],
      };

      if (sub === SubStatusEnum.APPROVED) {
        branches.push(bothApprovedA, bothApprovedB);
      } else if (sub === SubStatusEnum.AWAITING_OTHER) {
        branches.push(awaitingOtherA, awaitingOtherB);
      } else {
        // ALL = union of bothApproved and awaitingOther
        branches.push(bothApprovedA, bothApprovedB, awaitingOtherA, awaitingOtherB);
      }
    }

    // --- DECLINED ---
    if (dto.status === StatusEnum.DECLINED) {
      const sub = dto.sub_status ?? SubStatusEnum.ALL;

      // passed_by_me: my decision declined (overall status declined)
      const passedByMeA: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
        ],
      };
      const passedByMeB: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_b_id: userId },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      };

      // passed_by_other: the other person declined
      const passedByOtherA: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_a_id: userId },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      };
      const passedByOtherB: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_b_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
        ],
      };

      // passed: both declined
      const bothDeclinedA: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      };
      const bothDeclinedB: WhereOptions = {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_b_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      };

      if (sub === SubStatusEnum.PASSED_BY_ME) {
        branches.push(passedByMeA, passedByMeB);
      } else if (sub === SubStatusEnum.PASSED_BY_OTHER) {
        branches.push(passedByOtherA, passedByOtherB);
      } else if (sub === SubStatusEnum.PASSED) {
        branches.push(bothDeclinedA, bothDeclinedB);
      } else {
        // ALL = union of the three groups
        branches.push(
          passedByMeA,
          passedByMeB,
          passedByOtherA,
          passedByOtherB,
          bothDeclinedA,
          bothDeclinedB,
        );
      }
    }

    // Fallback: if no branches (shouldn't happen), return empty
    if (branches.length === 0) {
      return {
        meta: { page, limit, total: 0, pages: 0 },
        items: [],
      };
    }

    // 5) Query using a single OR across A/B branches
  const { rows, count } = await this.matchModel.findAndCountAll({
      where: { [Op.or]: branches },
      // include users and ai_conversations so we can COUNT(ai_conversations.id) via JOIN
      include: [
        { model: this.userModel, as: 'userA', attributes: [] },
        { model: this.userModel, as: 'userB', attributes: [] },
        { model: this.aiConversationModel, as: 'ai_conversations', attributes: [], required: false },
      ],
      attributes: [
        'id',
        ['created_at', 'match_date'],
        'status',
        'user_a_id',
        'user_b_id',
        'user_a_decision',
        'user_b_decision',
        'user_a_feedback',
        'user_b_feedback',
        // other_user_id
        [
          literal(`CASE WHEN "Match"."user_a_id" = ${uid} THEN "userB"."id" ELSE "userA"."id" END`),
          'other_user_id',
        ],
        // other_user_name
        [
          literal(
            `CASE WHEN "Match"."user_a_id" = ${uid}
                THEN COALESCE("userB"."first_name",'') || ' ' || COALESCE("userB"."last_name",'')
                ELSE COALESCE("userA"."first_name",'') || ' ' || COALESCE("userA"."last_name",'') END`,
          ),
          'other_user_name',
        ],
        // other_user_designation
        [
          literal(
            `CASE WHEN "Match"."user_a_id" = ${uid}
                THEN "Match"."user_b_designation"
                ELSE "Match"."user_a_designation" END`,
          ),
          'other_user_designation',
        ],
        // other_user_objective
        [
          literal(
            `CASE WHEN "Match"."user_a_id" = ${uid}
               THEN "userB"."objective" ELSE "userA"."objective" END`,
          ),
          'other_user_objective',
        ],
        // count of linked ai_conversations (0 => no AI chat exists)
        [this.sequelize.fn('COUNT', this.sequelize.col('ai_conversations.id')), 'ai_conversation_count'],
      ],
      // GROUP required because of COUNT; disable subQuery so joins appear in the same SELECT
      group: ['Match.id', 'userA.id', 'userB.id'],
      subQuery: false,
      order: [['created_at', 'DESC']],
      offset,
      limit,
      raw: true,
      nest: false,
    });

  // Normalize count to a number (Sequelize can return weird types when grouping)
  const total = Number(count as any);

    const items = rows.map((r: any) => {
      // Determine if current user is userA or userB
      const isUserA = r.user_a_id === userId;
      const myDecision = isUserA ? r.user_a_decision : r.user_b_decision;
      const otherDecision = isUserA ? r.user_b_decision : r.user_a_decision;

      // Compute status_label based on decisions and overall status
      let statusLabel = '';

      if (r.status === 'pending') {
        if (myDecision === 'approved') {
          statusLabel = 'awaiting_other';
        } else if (myDecision === 'pending' || myDecision === null) {
          statusLabel = 'Pending';
        }
      } else if (r.status === 'approved') {
        statusLabel = 'Approved';
      } else if (r.status === 'declined') {
        if (myDecision === 'declined' && otherDecision === 'declined') {
          statusLabel = 'Passed';
        } else if (myDecision === 'declined') {
          statusLabel = 'passed_by_me';
        } else if (otherDecision === 'declined') {
          statusLabel = 'passed_by_other';
        }
      }

      // Compute feedback message based on conditions
      let feedbackMessage = '';
      const userAFeedback = r.user_a_feedback;
      const userBFeedback = r.user_b_feedback;
      const hasFeedback = (userAFeedback && userAFeedback.trim()) || (userBFeedback && userBFeedback.trim());

      if (statusLabel === 'Passed') {
        // Both parties declined
        feedbackMessage = 'The match has been Passed by both parties';
      } else if (hasFeedback) {
        // At least one party gave feedback
        feedbackMessage = 'Feedback has been collected';
      } else {
        // No feedback from either side
        feedbackMessage = 'No Feedback was given';
      }

      return {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        id: r.id,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        match_date: r.match_date,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        status: r.status,
        status_label: statusLabel,
        feedback: feedbackMessage,
        is_ai_chat_initiated:
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          r.status === StatusEnum.APPROVED && Number(r.ai_conversation_count) === 0,
        other_user: {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
          id: r.other_user_id,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          name: String(r.other_user_name || '').trim(),
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
          designation: r.other_user_designation || 'Member',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
          objective: r.other_user_objective || null,
        },
      };
    });

    return {
      meta: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      items,
    };
  }

  /**
   * Validates the (status, sub_status) pair.
   * Rules:
   * - status=pending  -> sub_status MUST be omitted/undefined.
   * - status=approved -> sub_status (if provided) ∈ { all, awaiting_other, approved }
   * - status=declined -> sub_status (if provided) ∈ { all, passed, passed_by_me, passed_by_other }
   */
  async assertStatusSubStatusRules(dto: ListMatchesDto) {
    const status = dto.status ?? StatusEnum.PENDING; // your DTO default
    const sub = dto.sub_status;

    // 1) pending: sub_status must NOT be present
    if (status === StatusEnum.PENDING) {
      if (typeof sub !== 'undefined' && sub !== null) {
        throw new BadRequestException('sub_status must not be provided when status=pending');
      }
      return; // valid
    }

    // 2) approved: sub_status optional, but if present must be in allowed set
    if (status === StatusEnum.APPROVED) {
      const allowed = new Set<SubStatusEnum>([
        SubStatusEnum.ALL,
        SubStatusEnum.AWAITING_OTHER,
        SubStatusEnum.APPROVED,
      ]);
      if (typeof sub !== 'undefined' && sub !== null && !allowed.has(sub)) {
        throw new BadRequestException(
          `Invalid sub_status for status=approved. Allowed: ${Array.from(allowed).join(', ')}`,
        );
      }
      return; // valid
    }

    // 3) declined: sub_status optional, but if present must be in allowed set
    if (status === StatusEnum.DECLINED) {
      const allowed = new Set<SubStatusEnum>([
        SubStatusEnum.ALL,
        SubStatusEnum.PASSED,
        SubStatusEnum.PASSED_BY_ME,
        SubStatusEnum.PASSED_BY_OTHER,
      ]);
      if (typeof sub !== 'undefined' && sub !== null && !allowed.has(sub)) {
        throw new BadRequestException(
          `Invalid sub_status for status=declined. Allowed: ${Array.from(allowed).join(', ')}`,
        );
      }
      return; // valid
    }

    // 4) unknown status
    throw new BadRequestException('Invalid status value.');
  }

  /**
   * Build a date window where-clause identical to listMatches.
   */
  private buildDateWhere(dto: CountMatchesDto): WhereOptions {
    const dateWhere: WhereOptions = {};
    if (dto.start_date || dto.end_date) {
      dateWhere['created_at'] = {
        ...(dto.start_date ? { [Op.gte]: dto.start_date } : {}),
        ...(dto.end_date ? { [Op.lte]: dto.end_date } : {}),
      };
    }
    return dateWhere;
  }

  /**
   * Helpers reused from listMatches semantics.
   * We build "branches" and then do count({ where: { [Op.or]: branches } })
   */
  private pendingBranches(userId: string, dateWhere: WhereOptions): WhereOptions[] {
    const isPendingOrNull = { [Op.or]: [{ [Op.eq]: 'pending' }, { [Op.is]: null }] };
    const isPendingApprovedOrNull = {
      [Op.or]: [{ [Op.in]: ['pending', 'approved'] }, { [Op.is]: null }],
    };

    return [
      {
        [Op.and]: [
          { status: StatusEnum.PENDING },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: isPendingOrNull },
          { user_b_decision: isPendingApprovedOrNull },
        ],
      },
      {
        [Op.and]: [
          { status: StatusEnum.PENDING },
          dateWhere,
          { user_b_id: userId },
          { user_b_decision: isPendingOrNull },
          { user_a_decision: isPendingApprovedOrNull },
        ],
      },
    ];
  }

  private approvedBothBranches(userId: string, dateWhere: WhereOptions): WhereOptions[] {
    return [
      {
        [Op.and]: [
          { status: StatusEnum.APPROVED },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.APPROVED },
          { user_b_decision: StatusEnum.APPROVED },
        ],
      },
      {
        [Op.and]: [
          { status: StatusEnum.APPROVED },
          dateWhere,
          { user_b_id: userId },
          { user_a_decision: StatusEnum.APPROVED },
          { user_b_decision: StatusEnum.APPROVED },
        ],
      },
    ];
  }

  private approvedAwaitingOtherBranches(userId: string, dateWhere: WhereOptions): WhereOptions[] {
    return [
      {
        [Op.and]: [
          { status: StatusEnum.PENDING }, // overall still pending
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.APPROVED },
          { user_b_decision: { [Op.or]: [StatusEnum.PENDING, { [Op.is]: null }] } },
        ],
      },
      {
        [Op.and]: [
          { status: StatusEnum.PENDING },
          dateWhere,
          { user_b_id: userId },
          { user_b_decision: StatusEnum.APPROVED },
          { user_a_decision: { [Op.or]: [StatusEnum.PENDING, { [Op.is]: null }] } },
        ],
      },
    ];
  }

  private declinedPassedByMeBranches(userId: string, dateWhere: WhereOptions): WhereOptions[] {
    return [
      {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
        ],
      },
      {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_b_id: userId },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      },
    ];
  }

  private declinedPassedByOtherBranches(userId: string, dateWhere: WhereOptions): WhereOptions[] {
    return [
      {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_a_id: userId },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      },
      {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_b_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
        ],
      },
    ];
  }

  private declinedBothBranches(userId: string, dateWhere: WhereOptions): WhereOptions[] {
    return [
      {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_a_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      },
      {
        [Op.and]: [
          { status: StatusEnum.DECLINED },
          dateWhere,
          { user_b_id: userId },
          { user_a_decision: StatusEnum.DECLINED },
          { user_b_decision: StatusEnum.DECLINED },
        ],
      },
    ];
  }

  /**
   * countMatchesByStatus
   * --------------------
   * Returns counts in the exact shape you requested, using the same rules as listMatches.
   * Only date filters are accepted (no status/sub_status filter in input).
   */
  async countMatchesByStatus(userId: string, dto: CountMatchesDto) {
    const dateWhere = this.buildDateWhere(dto);
    const countByBranches = async (branches: WhereOptions[]): Promise<number> =>
      branches.length ? this.matchModel.count({ where: { [Op.or]: branches } }) : 0;

    // Pending
    const pending = await countByBranches(this.pendingBranches(userId, dateWhere));

    // Approved buckets
    const approvedBothBranches = this.approvedBothBranches(userId, dateWhere);
    const approvedAwaitingOtherBranches = this.approvedAwaitingOtherBranches(userId, dateWhere);

    const approvedApproved = await countByBranches(approvedBothBranches);
    const approvedAwaitingOther = await countByBranches(approvedAwaitingOtherBranches);

    // **Union** (no double-count) by OR-ing both approved branch sets
    const approvedTotal = await countByBranches([
      ...approvedBothBranches,
      ...approvedAwaitingOtherBranches,
    ]);

    // Passed buckets
    const passedByMeBranches = this.declinedPassedByMeBranches(userId, dateWhere);
    const passedByOtherBranches = this.declinedPassedByOtherBranches(userId, dateWhere);
    const bothPassedBranches = this.declinedBothBranches(userId, dateWhere);

    const passedByMe = await countByBranches(passedByMeBranches);
    const passedByOther = await countByBranches(passedByOtherBranches);
    const bothPassed = await countByBranches(bothPassedBranches);

    // **Union** (no double-count) across all three passed conditions
    const passedTotal = await countByBranches([
      ...passedByMeBranches,
      ...passedByOtherBranches,
      ...bothPassedBranches,
    ]);

    return {
      pending,
      approved: {
        approved: approvedApproved,
        awaiting_other: approvedAwaitingOther,
        total: approvedTotal, // union of approved buckets
      },
      passed: {
        passed_by_me: passedByMe,
        passed_by_other: passedByOther,
        passed: bothPassed,
        total: passedTotal, // union of passed buckets (no double count)
      },
    };
  }
}
