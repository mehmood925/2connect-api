/**
 * OnBoardingService
 * -------------------------------------------------------------
 * Purpose:
 * - Manage onboarding sections, questions, answers, resume uploads.
 * - Drive AI summary request/approval flows.
 *
 * Summary:
 * - Read ops are plain queries.
 * - All write ops run inside Sequelize transactions for atomicity.
 * - Where external I/O happens (S3, HTTP), DB writes still stay ACID.
 */

import {
  BadRequestException,
  Injectable,
  NotFoundException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import axios from 'axios';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { OnboardingSection } from 'src/common/entities/onboarding-section.entity';
import { OnboardingQuestion } from 'src/common/entities/onboarding-question.entity';
import { UserOnboardingAnswer } from 'src/common/entities/user-onboarding-answer.entity';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { SubmitOnboardingSectionDto } from 'src/modules/onboarding/dto/onboarding.dto';
import { S3Service } from 'src/common/utils/s3.service';
import { UserDocument } from 'src/common/entities/user-document.entity';
import { dobFromAge } from 'src/common/utils/dob.util';
import { UserActivityLogsService } from 'src/modules/user-activity-logs/user-activity-logs.service';
import { DailyAnalyticsService } from 'src/modules/daily-analytics/daily-analytics.service';
import { OnboardingStatusEnum, SummaryStatusEnum, UserActivityEventsEnum } from 'src/common/enums';

@Injectable()
export class OnBoardingService {
  private readonly logger = new Logger(OnBoardingService.name);
  constructor(
    @InjectModel(UserDocument)
    private userDocumentModel: typeof UserDocument,

    @InjectModel(OnboardingSection)
    private onboardingSectionModel: typeof OnboardingSection,

    private readonly userActivityLogsService: UserActivityLogsService,
    private readonly dailyAnalyticsService: DailyAnalyticsService,
    @InjectModel(UserSummaries)
    private userSummaryModel: typeof UserSummaries,

    @InjectModel(OnboardingQuestion)
    private onboardingQuestionModel: typeof OnboardingQuestion,

    @InjectModel(UserOnboardingAnswer)
    private userOnboardingAnswerModel: typeof UserOnboardingAnswer,

    @InjectModel(User)
    private readonly userModel: typeof User,

    // @InjectModel(Role)
    // private readonly roleModel: typeof Role,
    // private userService: UserService,
    // private notificationService: NotificationService,
    // private configService: ConfigService,

    private readonly s3: S3Service,

    // Transaction manager
    private readonly sequelize: Sequelize,
  ) {}

  // ------------------------------------------------------------
  // getOnboardingSectionsData
  // Summary: read active sections sorted by display_order.
  // Steps: SELECT * FROM onboarding_sections WHERE is_active=true ORDER BY display_order.
  // ------------------------------------------------------------
  async getOnboardingSectionsData() {
    this.logger.log(`----- GET ONBOARDING SECTIONS DATA -----`);
    const sections: any = await this.onboardingSectionModel.findAll({
      where: { is_active: true },
      attributes: ['id', 'title', 'code', 'description', 'display_order'],
      order: [['display_order', 'ASC']],
      raw: true,
      nest: true,
    });
    if (!sections || sections.length === 0) throw new NotFoundException('No sections data found');
    return sections;
  }

  // ------------------------------------------------------------
  // getOnboardingQuestionsData
  // Summary: read a single active section with its active questions.
  // Steps: SELECT section + include questions (both must be active) ordered by display_order.
  // ------------------------------------------------------------
  async getOnboardingQuestionsData(sectionId: string) {
    this.logger.log(`----- GET ONBOARDING QUESTIONS DATA -----`);
    const section = await this.onboardingSectionModel.findOne({
      where: { id: sectionId, is_active: true },
      attributes: ['id', 'title', 'code', 'description', 'display_order'],
      include: [
        {
          model: OnboardingQuestion,
          as: 'questions',
          order: [['display_order', 'ASC']],
          where: { is_active: true },
          required: false,
        },
      ],
      order: [['display_order', 'ASC']],
    });
    if (!section) throw new NotFoundException('No section found');
    return section;
  }

  // ------------------------------------------------------------
  // uploadResume
  // Summary: upload resume to S3, then upsert UserDocument.url in a single TX.
  // Steps:
  //  1) Upload buffer to S3 (I/O).
  //  2) TX: if doc exists -> update url; else -> create row.
  // Return: basic file metadata.
  // ------------------------------------------------------------
  async uploadResume(file: Express.Multer.File, userId?: string) {
    this.logger.log(`----- UPLOAD RESUME -----`);
    this.logger.log({ user_id: userId });
    const keyPrefix = userId
      ? `2connect/users/resumes/${userId}/`
      : `2connect/users/resumes/userId/`;

    // External I/O (not transactional). DB writes below are kept ACID.
    const uploaded = await this.s3.uploadBuffer({
      buffer: file.buffer,
      contentType: file.mimetype,
      originalName: file.originalname,
      keyPrefix,
    });

    await this.sequelize.transaction(async (t: Transaction) => {
      const savedResume = await this.userDocumentModel.findOne({
        where: { user_id: userId },
        attributes: ['id', 'url'],
        transaction: t,
        raw: true,
        nest: true,
      });
      this.logger.log({ existing_resume: savedResume });
      if (savedResume?.id) {
        await this.userDocumentModel.update(
          { url: uploaded.url, title: file.originalname },
          { where: { id: savedResume.id }, transaction: t },
        );
      } else {
        await this.userDocumentModel.create(
          { user_id: userId, type: 'resume', url: uploaded.url, title: file.originalname },
          { transaction: t },
        );
      }
    });

    return {
      url: uploaded.url,
      key: uploaded.key,
      size: file.size,
      contentType: file.mimetype,
    };
  }

  // ------------------------------------------------------------
  // hasDuplicateQuestionIds
  // Summary: detect duplicates inside answers[].question_id.
  // Steps: track seen ids in a Set; return true on repeat.
  // ------------------------------------------------------------
  async hasDuplicateQuestionIds(answers: Array<{ question_id?: string }>) {
    const seen = new Set<string>();
    for (const a of answers) {
      const id = a?.question_id;
      if (!id) continue;
      if (seen.has(id)) return true;
      seen.add(id);
    }
    return false;
  }

  /**
   * validateOnboardingSubmission
   * ------------------------------------------------------------
   * Summary:
   * - Validate incoming answers for a section and derive useful ids/values.
   *
   * Inputs:
   * - dto: SubmitOnboardingSectionDto
   *
   * Returns:
   * - {
   *     primaryGoal: string | null,
   *     ageQuestionId: string | null,
   *     bioQuestionId: string | null,
   *     genderQuestionId: string | null,
   *     answersById: Map<string, any> // normalized values by question_id
   *   }
   *
   * Steps:
   *  1) Check duplicates and non-empty answers[].
   *  2) Load allowed question ids + codes once.
   *  3) Validate each answer belongs to section.
   *  4) Capture special question ids (goal, age, bio/linkedin, gender).
   *  5) Build answersById map with normalized values (prefers answer.value).
   */
  async validateOnboardingSubmission(dto: SubmitOnboardingSectionDto) {
    // 1) Pre-checks (no DB state change)
    const duplicates = await this.hasDuplicateQuestionIds(dto.answers);
    if (duplicates) throw new BadRequestException('Duplicate question ids found');

    if (!Array.isArray(dto.answers) || dto.answers.length === 0) {
      throw new BadRequestException('answers must be a non-empty array');
    }

    // 2) Load allowed ids + codes
    const qRows = await this.onboardingQuestionModel.findAll({
      where: { section_id: dto.section_id, is_active: true },
      attributes: ['id', 'code'],
      raw: true,
    });

    const allowedIds = new Set(qRows.map(q => q.id));
    const codeById = new Map<string, string | undefined>(
      qRows.map(q => [q.id, q.code as string | undefined]),
    );

    // Helpers
    const normalized = (ans: any) =>
      ans && typeof ans === 'object' && 'value' in ans ? ans.value : ans;

    // 3) Validate + 4) Derive ids + 5) Build answersById
    let objective: string | null = null;
    let age: string | null = null;
    let linkedin: string | null = null;
    let bio: string | null = null;
    let gender: string | null = null;
    // const answersById = new Map<string, any>();

    for (const item of dto.answers) {
      const qid = item?.question_id;
      if (!qid) throw new BadRequestException('Each answer must have question_id');
      if (!allowedIds.has(qid)) {
        throw new BadRequestException(`question_id ${qid} does not belong to section`);
      }

      const code = codeById.get(qid);
      if (code === 'gender') gender = item?.answer?.value ?? normalized(item?.answer);
      if (code === 'age') age = item?.answer?.value ?? null;
      if (code === 'primary_goal') objective = item?.answer?.value ?? null;
      if (code === 'resume_linkedin_bio') {
        bio = item?.answer?.value.bio ?? null;
        linkedin = item?.answer?.value.linkedIn ?? null;
      }
    }

    return {
      gender,
      age,
      objective,
      bio,
      linkedin,
    };
  }

  /**
   * submitOnboardingSection
   * ------------------------------------------------------------
   * Summary:
   * - First-time save for a section’s answers. Updates user fields (dob, bio, linkedin, gender),
   *   onboarding status, creates the answer row, logs activity, and checks completion.
   *
   * TX Scope:
   * - Ensure section not already submitted.
   * - Upsert user fields (single update payload).
   * - Create UserOnboardingAnswer.
   * - Update Users.onboarding_status.
   * - Compute progress; if 100% => mark completed and log.
   *
   * Returns:
   * - { onboarding_status: 'in_progress' | 'completed' }
   */
  async submitOnboardingSection(userId: string, dto: SubmitOnboardingSectionDto) {
    this.logger.log(`----- SUBMIT ONBOARDING SECTION -----`);
    this.logger.log({ user_id: userId });
    const { gender, age, objective, bio, linkedin } = await this.validateOnboardingSubmission(dto);

    // All writes in a single transaction
    return this.sequelize.transaction(async (t: Transaction) => {
      // Section must not exist for this user yet
      const existingSection = await this.userOnboardingAnswerModel.findOne({
        where: { user_id: userId, section_id: dto.section_id },
        transaction: t,
      });
      if (existingSection) throw new BadRequestException('section is already submitted');

      // Bootstrap onboarding status if needed
      const user = await this.userModel.findOne({
        where: { id: userId },
        attributes: ['id', 'onboarding_status'],
        transaction: t,
        raw: true,
      });

      const userUpdatePayload: any = {};

      if (user?.onboarding_status === 'not_started') {
        userUpdatePayload.onboarding_status = 'in_progress';
      }

      // gender
      if (gender) userUpdatePayload.gender = gender.toLowerCase();

      // Age → DOB
      if (age) userUpdatePayload.date_of_birth = dobFromAge(age);

      // Bio
      if (bio) userUpdatePayload.bio = bio;

      // linkedIn
      if (linkedin) userUpdatePayload.linkedin_profile = linkedin;

      // objective
      if (objective) userUpdatePayload.objective = objective;

      // Create the answer row
      await this.userOnboardingAnswerModel.create(
        {
          user_id: userId,
          section_id: dto.section_id,
          answer: dto.answers,
        },
        { transaction: t },
      );

      // Activity log: onboarding submission
      await this.userActivityLogsService.insertActivityLog(
        UserActivityEventsEnum.ONBOARDING_SUBMISSION,
        userId,
        t,
      );

      // Compute progress and possibly mark completed
      const [totalSections, userSections] = await Promise.all([
        this.onboardingSectionModel.count({ where: { is_active: true }, transaction: t }),
        this.userOnboardingAnswerModel.count({ where: { user_id: userId }, transaction: t }),
      ]);

      const progress = (userSections / Math.max(1, totalSections)) * 100;
      this.logger.log({ progress });
      if (progress >= 100) {
        userUpdatePayload.onboarding_status = 'completed';

        // daily analytics entry
        await this.dailyAnalyticsService.bumpToday('onboarding_completed', {
          by: 1,
          transaction: t,
        });
        // user activity
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.ONBOARDING_COMPLETED,
          userId,
          t,
        );
      }

      // Persist user updates in a single UPDATE if any fields collected
      if (Object.keys(userUpdatePayload).length > 0) {
        await this.userModel.update(userUpdatePayload, { where: { id: userId }, transaction: t });
      }

      return progress >= 100
        ? { onboarding_status: 'completed' as const }
        : { onboarding_status: 'in_progress' as const };
    });
  }

  /**
   * updateOnboardingSection
   * ------------------------------------------------------------
   * Summary:
   * - Update an already submitted section. Optionally updates user fields (dob, bio, linkedin, gender),
   *   updates the answer row/objective, and logs activity.
   *
   * TX Scope:
   * - Ensure section exists.
   * - Upsert user fields (single update payload).
   * - Update UserOnboardingAnswer (answer + optional objective).
   * - Log ONBOARDING_UPDATE.
   *
   * Returns:
   * - true
   */
  async updateOnboardingSection(userId: string, dto: SubmitOnboardingSectionDto) {
    this.logger.log(`----- UPDATE ONBOARDING SECTION -----`);
    this.logger.log({ user_id: userId });
    const { gender, age, objective, bio, linkedin } = await this.validateOnboardingSubmission(dto);

    await this.sequelize.transaction(async (t: Transaction) => {
      // Must exist to update
      const existingSection = await this.userOnboardingAnswerModel.findOne({
        where: { user_id: userId, section_id: dto.section_id },
        transaction: t,
      });
      if (!existingSection) throw new BadRequestException('section is not submitted');

      // User updates (DOB, bio, linkedin, gender) in a single UPDATE if present
      const userUpdatePayload: any = {};

      // gender
      if (gender) userUpdatePayload.gender = gender.toLowerCase();

      // Age → DOB
      if (age) userUpdatePayload.date_of_birth = dobFromAge(age);

      // Bio
      if (bio) userUpdatePayload.bio = bio;

      // linkedIn
      if (linkedin) userUpdatePayload.linkedin_profile = linkedin;

      // objective
      if (objective) userUpdatePayload.objective = objective;

      // Log activity first (still inside TX)
      await this.userActivityLogsService.insertActivityLog(
        UserActivityEventsEnum.ONBOARDING_UPDATE,
        userId,
        t,
      );

      // Apply updates
      await this.userOnboardingAnswerModel.update(
        { answer: dto.answers },
        { where: { id: existingSection.id }, transaction: t },
      );

      if (Object.keys(userUpdatePayload).length > 0) {
        await this.userModel.update(userUpdatePayload, { where: { id: userId }, transaction: t });
      }
    });

    return true;
  }

  // ------------------------------------------------------------
  // resetOnboardingData
  // Summary: delete all answers for a user.
  // TX Scope: single destroy where user_id=userId.
  // ------------------------------------------------------------
  async resetOnboardingData(userId: string) {
    this.logger.log(`----- RESET ONBOARDING DATA -----`);
    this.logger.log({ user_id: userId });
    await this.sequelize.transaction(async (t: Transaction) => {
      await this.userOnboardingAnswerModel.destroy({ where: { user_id: userId }, transaction: t });
      await this.userModel.update(
        { onboarding_status: OnboardingStatusEnum.NOT_STARTED },
        { where: { id: userId }, transaction: t },
      );
      // activity log
      await this.userActivityLogsService.insertActivityLog(
        UserActivityEventsEnum.ONBOARDING_RESET,
        userId,
        t,
      );
    });

    return true;
  }

  // ------------------------------------------------------------
  // getOnboardingProgress
  // Summary: compute progress = answeredSections/totalSections * 100.
  // Steps: COUNT(*) two tables, return percentage.
  // ------------------------------------------------------------
  async getOnboardingProgress(userId: string) {
    this.logger.log(`----- GET ONBOARDING PROGRESS -----`);
    this.logger.log({ user_id: userId });
    const [totalSections, userSections] = await Promise.all([
      this.onboardingSectionModel.count({ where: { is_active: true } }),
      this.userOnboardingAnswerModel.count({ where: { user_id: userId } }),
    ]);
    const progress = (userSections / Math.max(1, totalSections)) * 100;
    return { progress };
  }

  // ------------------------------------------------------------
  // getOnboardingAnswersData
  // Summary: returns enriched answers grouped by section with question metadata.
  // Steps:
  //  1) load all answer rows for user
  //  2) bulk-load sections + questions
  //  3) map + sort by display_order
  // ------------------------------------------------------------
  async getOnboardingAnswersData(userId: string) {
    this.logger.log(`----- GET ONBOARDING ANSWERS DATA -----`);
    this.logger.log({ user_id: userId });
    const rows = await this.userOnboardingAnswerModel.findAll({
      where: { user_id: userId },
      attributes: ['section_id', 'answer'],
      order: [['id', 'ASC']],
      raw: true,
    });
    if (!rows.length) return [];

    const sectionIds = [...new Set(rows.map(r => r.section_id))];
    const questionIds = [
      ...new Set(
        rows.flatMap(r =>
          Array.isArray(r.answer) ? r.answer.map(a => a?.question_id).filter(Boolean) : [],
        ),
      ),
    ];

    const [sections, questions] = await Promise.all([
      this.onboardingSectionModel.findAll({
        where: { id: { [Op.in]: sectionIds } },
        attributes: ['id', 'title', 'code', 'description', 'display_order'],
        raw: true,
      }),
      this.onboardingQuestionModel.findAll({
        where: { id: { [Op.in]: questionIds } },
        attributes: [
          'id',
          'prompt',
          'description',
          'code',
          'is_required',
          'display_order',
          'section_id',
          'input_type',
          'comma_separated',
        ],
        raw: true,
      }),
    ]);

    const sectionMap = new Map(sections.map(s => [s.id, s]));
    const questionMap = new Map(questions.map(q => [q.id, q]));
    const getValue = (ans: any) =>
      ans && typeof ans === 'object' && 'value' in ans ? ans.value : ans;

    const result = rows.map(r => {
      const sect = sectionMap.get(r.section_id);

      const enrichedAnswers = (Array.isArray(r.answer) ? r.answer : [])
        .map(a => {
          const q: any = questionMap.get(a?.question_id);
          return {
            question_id: a?.question_id ?? null,
            prompt: q?.prompt ?? null,
            description: q?.description ?? null,
            code: q?.code ?? null,
            type: q?.type ?? null,
            is_required: q?.is_required ?? null,
            display_order: q?.display_order ?? 0,
            input_type: q?.input_type,
            comma_separated: q?.comma_separated ?? null,
            answer: getValue(a?.answer),
          };
        })
        .sort((x, y) => (x.display_order ?? 0) - (y.display_order ?? 0));

      return {
        section_id: r.section_id,
        section_title: sect?.title ?? null,
        section_code: sect?.code ?? null,
        section_description: sect?.description ?? null,
        display_order: sect?.display_order ?? 0,
        questions: enrichedAnswers,
      };
    });

    result.sort((a, b) => a.display_order - b.display_order);
    return result;
  }

  // ------------------------------------------------------------
  // requestAiSummary
  // Summary: build payload from enriched answers and call AI summary endpoint.
  // Steps:
  //  1) load enriched answers
  //  2) extract resume link and Q/A pairs
  //  3) HTTP GET with query params to AI service
  // TX: no DB writes here; external call only.
  // ------------------------------------------------------------
  async requestAiSummary(userId: string) {
    this.logger.log(`----- REQUEST AI SUMMARY -----`);
    this.logger.log({ user_id: userId });
    // 0) Enforce weekly per-user limit before any heavy work
    await this.assertWeeklySummaryLimit(userId);

    const answerData = await this.getOnboardingAnswersData(userId);
    if (!answerData) throw new BadRequestException('Answer data not found');

    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http';
    if (!aiServiceUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }

    let resumeLink: any = '';
    const questions: any[] = [];

    // build payload from enriched answers
    for (const sec of answerData as any[]) {
      for (const q of sec.questions as any[]) {
        if (q.answer?.resume) resumeLink = q.answer?.resume;
        questions.push({ prompt: q.prompt, answer: q.answer }); // fixed "amnswer" -> "answer"
      }
    }

    try {
      const latest: any = await this.userSummaryModel.findOne({
        where: { user_id: userId },
        attributes: ['id', 'version', 'webhook'],
        order: [['version', 'DESC']],
        raw: true,
      });
      this.logger.log({ latest_summary: latest });
      const params = {
        user_id: userId,
        update: latest ? true : false,
        resume_link: resumeLink?.url ?? resumeLink,
        questions,
      };
      this.logger.log({ params_for_ai_endpoint: params });
      const resp = await axios.post(
        `${aiServiceUrl}/user/register`,
        params, // <- body
        {
          headers: {
            'X-Api-Key': process.env.AI_SERVICE_API_KEY!, // header name per spec
            // 'Content-Type' is auto-set for objects, no need to set
          },
          timeout: 10_000, // optional: avoid hanging forever
        },
      );
      this.logger.log({ response_from_ai_service_request_ai_summary: resp.data });
      await this.sequelize.transaction(async (t: Transaction) => {
        // daily analytics entry
        await this.dailyAnalyticsService.bumpToday('summaries_created', { by: 1, transaction: t });
        // activity log
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.AI_SUMMARY_REQUESTED,
          userId,
          t,
        );

        //update summary webhook to false
        if (latest) {
          await this.userSummaryModel.update(
            { webhook: false },
            { where: { id: latest.id }, transaction: t },
          );
        }
      });

      return resp.data;
    } catch (error: any) {
      throw new InternalServerErrorException(`Failed to fetch AI summary: ${error.message}`);
    }
  }

  /**
   * assertWeeklySummaryLimit
   * ------------------------
   * Purpose:
   * - Enforce max number of AI summary/persona requests per user per week.
   *
   * Rules:
   * - PERSONAS_PER_WEEK env defines max allowed per rolling 7 days.
   * - We count records in user_summaries for this user within last 7 days.
   * - If count >= limit => throw BadRequest (or 429 if you prefer).
   */
  private async assertWeeklySummaryLimit(userId: string): Promise<void> {
    // 1) Read limit from env, fallback to 5 if not set or invalid
    const limitFromEnv = Number(process.env.PERSONAS_PER_WEEK);
    const weeklyLimit = Number.isFinite(limitFromEnv) && limitFromEnv > 0 ? limitFromEnv + 1 : 5;
    this.logger.log({ weekly_limit: weeklyLimit });
    // 2) Define "week window" as last 7 days from now
    const now = new Date();
    const weekAgo = new Date();
    weekAgo.setDate(now.getDate() - 7);

    // 3) Count how many summaries this user has created in that window
    const usedThisWeek = await this.userSummaryModel.count({
      where: {
        user_id: userId,
        created_at: {
          [Op.gte]: weekAgo, // created_at >= weekAgo
        },
      },
    });
    this.logger.log({ summary_limit_used_this_week: usedThisWeek });
    this.logger.log({ user_id: userId });
    // 4) If quota reached, block the request
    if (usedThisWeek >= weeklyLimit) {
      throw new BadRequestException(
        `You have reached your weekly limit of ${weeklyLimit} AI summaries. Please try again later.`,
      );
    }
  }

  // ------------------------------------------------------------
  // approveAiSummary
  // Summary: tell AI to approve a summary then request persona creation.
  // Steps:
  //  1) GET approve-summary with userId, summaryId
  //  2) POST request-persona with userId
  // TX: external calls only; daily analytics increment can be added inside a TX if needed.
  // ------------------------------------------------------------
  async approveAiSummary(userId: string, summaryId: string) {
    this.logger.log('------- APPROVE AI SUMMARY ----------');
    this.logger.log({ timestamp: new Date(Date.now()) });
    this.logger.log({ user_id: userId });
    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http';
    if (!aiServiceUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }

    const user = await this.userModel.findOne({
      where: { id: userId },
      attributes: ['id', 'onboarding_status', 'has_requested_matches'],
      raw: true,
    });
    this.logger.log({ user });
    try {
      if (user && !user.has_requested_matches) {
        const resp = await axios.post(
          `${aiServiceUrl}/user/approve-summary`,
          { user_id: userId }, // <- body
          {
            headers: {
              'X-Api-Key': process.env.AI_SERVICE_API_KEY!, // header name per spec
              // 'Content-Type' is auto-set for objects, no need to set
            },
            timeout: 10_000, // optional: avoid hanging forever
          },
        );
        this.logger.log({ response_from_ai_service_approve_ai_summary: resp.data });
      }

      await this.sequelize.transaction(async (t: Transaction) => {
        // daily analytics entry
        await this.dailyAnalyticsService.bumpToday('personas_created', { by: 1, transaction: t });
        // activity log (Persona updated)
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.AI_SUMMARY_APPROVED,
          userId,
          t,
        );
        await this.userSummaryModel.update(
          { status: SummaryStatusEnum.APPROVED },
          { where: { id: summaryId }, transaction: t },
        );

        await this.userModel.update(
          { has_requested_matches: true },
          { where: { id: userId }, transaction: t },
        );
      });
      // daily_analytics increment could go here inside a TX if required
      return true;
    } catch (error: any) {
      throw new InternalServerErrorException(`Failed to approve AI summary: ${error.message}`);
    }
  }
}
