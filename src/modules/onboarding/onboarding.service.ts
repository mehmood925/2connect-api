/**
 * OnBoardingService
 * -------------------------------------------------------------
 * Purpose:
 * - Manage onboarding questions, answers, resume uploads.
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
import { SubmitOnboardingQuestionDto } from 'src/modules/onboarding/dto/onboarding.dto';
import { S3Service } from 'src/common/utils/s3.service';
import { UserDocument } from 'src/common/entities/user-document.entity';
import { dobFromAge } from 'src/common/utils/dob.util';
import { UserActivityLogsService } from 'src/modules/user-activity-logs/user-activity-logs.service';
import { DailyAnalyticsService } from 'src/modules/daily-analytics/daily-analytics.service';
import { OnboardingStatusEnum, SummaryStatusEnum, UserActivityEventsEnum } from 'src/common/enums';
import { AIServiceFacade } from 'src/integration/ai-service/ai-service.facade';
import { onboarding_questions } from 'src/common/constants';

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

    private readonly s3: S3Service,

    private readonly sequelize: Sequelize,

    private readonly aiService: AIServiceFacade,
  ) {}

  /**
   * Normalize suggestion_chips value
   */
  // normalizeSuggestionChips(value: any) {
  //   if (!value) return undefined;

  //   // Remove wrapping quotes if stringified
  //   if (typeof value === 'string') {
  //     return value.replace(/^"(.*)"$/, '$1');
  //   }

  //   // If JSON object stored as string, ignore for MVP
  //   return undefined;
  // }

  /**
   * Transform raw onboarding answers into API response format
   */
  // formatOnboardingAnswers(rawAnswers: any[]) {
  //   if (!Array.isArray(rawAnswers)) return [];

  //   return rawAnswers.map(item => ({
  //     question_id: item.id, // use question id
  //     ai_text: item.ai_text ?? '', // fallback safe
  //     prompt: item.prompt,
  //     description: item.description ?? '',
  //     narration: item.narration ?? '',
  //     suggestion_chips: item.suggestion_chips ?? '',
  //     options: Array.isArray(item.options)
  //       ? item.options.map((opt: any) => ({
  //           label: opt.label,
  //           value: opt.value,
  //         }))
  //       : null,
  //     user_response: item.user_response,
  //   }));
  // }
  // ------------------------------------------------------------
  // getNextOnboardingQuestion
  async getNextOnboardingQuestion(userId: string) {
    this.logger.log(`----- GET ONBOARDING QUESTION -----`);
    this.logger.log({ user_id: userId });

    return this.sequelize.transaction(async (t: Transaction) => {
      const onboardingHistory = await this.getOnboardingAnswersData(userId);
      console.log({ onboardingHistory });
      const nextPossibleQuestionPayload = {
        user_id: userId,
        onboarding_history: onboardingHistory,
      };
      // const getQuestionResponse = await this.aiService.getOnboardingQuestion(nextPossibleQuestionPayload);
      const getQuestionResponse = {
        next_question: {
          question_code: 'gender',
          question_text:
            'hello! please specify your gender. Note that this is a dummy response and will be static untill AI endpoints are ready!',
        },
        //next_question: null,
        progress: 33.33,
        //progress: 100,
      };
      return getQuestionResponse;
    });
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

  /**
   * submitOnboardingQuestion
   */
  async submitOnboardingQuestion(userId: string, dto: SubmitOnboardingQuestionDto) {
    this.logger.log(`----- SUBMIT ONBOARDING QUESTION -----`);
    this.logger.log({ user_id: userId });
    const onboardingHistory = await this.getOnboardingAnswersData(userId);
    console.log({ onboardingHistory });
    // All writes in a single transaction
    return this.sequelize.transaction(async (t: Transaction) => {
      const user = await this.userModel.findOne({
        where: { id: userId },
        attributes: ['id', 'onboarding_status'],
        transaction: t,
        raw: true,
      });
      console.log({ user });

      const userUpdatePayload: any = {};
      console.log({ userUpdatePayload });

      const existingResponse: any = await this.userOnboardingAnswerModel.findOne({
        where: {
          user_id: userId,
          code: dto.question_code,
        },
        attributes: ['id'],
        transaction: t,
      });
      console.log({ existingResponse });
      console.log({ userUpdatePayload });

      let submitQuestionResponse: any;
      let submitQuestionPayload = {
        user_id: userId,
        onboarding_history: onboardingHistory,
        current_question_payload: dto,
        update: false,
      };
      if (existingResponse) {
        console.log('quesiton exists, so updating the question');
        submitQuestionPayload.update = true;
        // submitQuestionResponse = await this.aiService.submitOnboardingQuestion(submitQuestionPayload);
        submitQuestionResponse = {
          //next_question: null,
          next_question: {
            question_code: 'gender',
            question_text:
              'hello! please specify your gender. Note that this is a dummy response and will be static untill AI endpoints are ready!',
          },
          conflicts: [
            {
              question_code: '',
              updated_answer: '',
            },
          ],
          // conflicts: [
          // ],
          is_answer_accepted: true,
          progress: 33.33,
          //progress: 100,
        };

        await this.userOnboardingAnswerModel.update(
          {
            user_response: dto.user_response,
          },
          { where: { id: existingResponse.id }, transaction: t },
        );
      } else {
        console.log('submitting the fresh question');
        if (user?.onboarding_status === 'not_started') {
          userUpdatePayload.onboarding_status = 'in_progress';
        }
        // submitQuestionResponse = await this.aiService.submitOnboardingQuestion(submitQuestionPayload);
        submitQuestionResponse = {
          //next_question: null,
          next_question: {
            question_code: 'gender',
            question_text:
              'hello! please specify your gender. Note that this is a dummy response and will be static untill AI endpoints are ready!',
          },
          // conflicts: [
          // ],
          conflicts: [
            {
              question_code: '',
              updated_answer: '',
            },
          ],
          is_answer_accepted: true,
          progress: 33.33,
          // progress: 100,
        };
        console.log('writing');

        await this.userOnboardingAnswerModel.create(
          {
            user_id: userId,
            prompt: dto.question_text,
            user_response: dto.user_response,
            code: dto.question_code,
          },
          { transaction: t },
        );
        console.log('done');
      }

      if (submitQuestionResponse.conflicts.length > 0) {
        // handle conflicts
        for (let conflict of submitQuestionResponse.conflicts) {
          // await this.userOnboardingAnswerModel.update(
          //   {
          //     user_response: conflict.updated_answer,
          //   },
          //   { where: { code: conflict.question_code }, transaction: t },
          // );
        }
      }

      if (submitQuestionResponse.progress === 100) {
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.ONBOARDING_COMPLETED,
          userId,
          t,
        );
        userUpdatePayload.onboarding_status = 'completed';
        console.log({ userUpdatePayload });
      }

      // Persist user updates in a single UPDATE if any fields collected
      if (Object.keys(userUpdatePayload).length > 0) {
        console.log('updating the user object');
        await this.userModel.update(userUpdatePayload, { where: { id: userId }, transaction: t });
      }

      const returnObject = {
        submitResponse: {
          onboarding_status:
            submitQuestionResponse.progress === 100
              ? ('completed' as const)
              : ('in_progress' as const),
          user_response: dto.user_response,
          is_answer_accepted: submitQuestionResponse.is_answer_accepted,
        },
        nextQuestion: {
          question_code: submitQuestionResponse?.next_question?.question_code ?? null,
          question_text: submitQuestionResponse?.next_question?.question_text ?? null,
        },
        progress: submitQuestionResponse.progress,
      };
      return returnObject;
    });
  }

  async getUserResponseByQuestionId(userId: string, code: string) {
    this.logger.log(`----- GET USER RESPONSE BY QUESTION ID -----`);
    this.logger.log({ user_id: userId });

    // All writes in a single transaction
    return this.sequelize.transaction(async (t: Transaction) => {
      const existingRecord = await this.userOnboardingAnswerModel.findOne({
        where: {
          user_id: userId,
          code,
        },
        attributes: ['id'],
        transaction: t,
      });
      if (!existingRecord) throw new BadRequestException('question not found');

      return existingRecord.id;
    });
  }

  /**
   * updateOnboardingQuestion
   * ------------------------------------------------------------
   */
  // async updateOnboardingQuestion(userId: string, dto: SubmitOnboardingQuestionDto) {
  //   this.logger.log(`----- UPDATE ONBOARDING QUESTION -----`);
  //   this.logger.log({ user_id: userId });
  //   let userResponse: any;
  //   let userInputResponse = dto.user_response;

  //   return await this.sequelize.transaction(async (t: Transaction) => {
  //     // Must exist to update
  //     const existingResponse = await this.userOnboardingAnswerModel.findOne({
  //       where: { user_id: userId, question_id: dto.question_id },
  //       transaction: t,
  //     });
  //     if (!existingResponse) throw new BadRequestException('question is not submitted');

  //     // User updates (DOB, bio, linkedin, gender) in a single UPDATE if present
  //     const userUpdatePayload: any = {};

  //     const onboardingQuestion: any = await this.onboardingQuestionModel.findOne({
  //       where: { id: dto.question_id },
  //       attributes: ['id', 'code', 'display_order', 'options', 'input_type'],
  //       transaction: t,
  //       raw: true,
  //     });

  //     // gender
  //     if (onboardingQuestion.code === 'gender')
  //       userUpdatePayload.gender = dto.user_response.toLowerCase();

  //     // Age → DOB
  //     if (onboardingQuestion.code === 'age') {
  //       userUpdatePayload.date_of_birth = dobFromAge(dto.user_response);
  //       if (!userUpdatePayload.date_of_birth) {
  //         let nextQuestion = await this.getNextOnboardingQuestion(userId);
  //         if (!nextQuestion) {
  //           // recall this question again
  //           let nextPossibleQuestion: any = await this.onboardingQuestionModel.findOne({
  //             where: { is_active: true, id: onboardingQuestion.id },
  //             order: [['display_order', 'ASC']],
  //             raw: true,
  //             nest: true,
  //             transaction: t,
  //           });
  //           const modifyQuestionPayload: any = {
  //             previous_user_response: [],
  //             question_id: nextPossibleQuestion.id,
  //             code: nextPossibleQuestion.code,
  //             prompt: nextPossibleQuestion.prompt,
  //             description: nextPossibleQuestion.description,
  //             narration: nextPossibleQuestion.narration,
  //             suggestion_chips: nextPossibleQuestion.suggestion_chips ?? '',
  //             options: nextPossibleQuestion.options,
  //           };
  //           const aiResponse: any = await this.aiService.modifyQuestionText(modifyQuestionPayload);
  //           nextPossibleQuestion.ai_text = aiResponse.ai_text;
  //           nextPossibleQuestion.suggestion_chips = aiResponse.suggestion_chips;
  //           nextPossibleQuestion.ai_text = aiResponse.fallback_text;
  //           return {
  //             user_response: userResponse ?? dto.user_response,
  //             user_input_response: userInputResponse,
  //             fallback: true,
  //             nextQuestion: nextPossibleQuestion,
  //           };
  //         }
  //         nextQuestion.ai_text =
  //           'It looks like that the age you just provided does not sound right. We would appreciate if you could provide us a valid age. It will help us get the best results for you.';
  //         return {
  //           user_response: userResponse ?? dto.user_response,
  //           user_input_response: userInputResponse,
  //           fallback: true,
  //           nextQuestion,
  //         };
  //       }
  //     }

  //     // Bio

  //     if (onboardingQuestion.code === 'resume_linkedin_bio') {
  //       const isObject: Boolean = await this.isTheValueAnObject(userResponse ?? dto.user_response);
  //       if (isObject) {
  //         const bio = JSON.parse(userResponse ?? dto.user_response)?.bio ?? null;
  //         const linkedIn = JSON.parse(userResponse ?? dto.user_response)?.linkedIn ?? null;
  //         if (bio) userUpdatePayload.bio = bio;
  //         if (linkedIn) userUpdatePayload.linkedin_profile = linkedIn;
  //       }
  //     } else {
  //       if (
  //         onboardingQuestion.options &&
  //         onboardingQuestion.input_type === 'single_select' &&
  //         Array.isArray(onboardingQuestion.options) &&
  //         onboardingQuestion.options.length > 0
  //       ) {
  //         const paramsForPrediction = {
  //           options: onboardingQuestion.options,
  //           user_response: dto.user_response,
  //         };
  //         const aiResponse: any = await this.aiService.predictAnswer(paramsForPrediction);
  //         if (aiResponse.valid_answer) {
  //           userResponse =
  //             onboardingQuestion.code === 'gender'
  //               ? aiResponse.predicted_answer.toLowerCase()
  //               : aiResponse.predicted_answer;
  //         } else {
  //           let nextPossibleQuestion: any = await this.onboardingQuestionModel.findOne({
  //             where: { is_active: true, id: onboardingQuestion.id },
  //             order: [['display_order', 'ASC']],
  //             raw: true,
  //             nest: true,
  //             transaction: t,
  //           });
  //           nextPossibleQuestion.ai_text = aiResponse.fallback_text;
  //           return {
  //             fallback: true,
  //             nextQuestion: nextPossibleQuestion,
  //             user_response: userResponse ?? dto.user_response,
  //             user_input_response: userInputResponse,
  //           };
  //         }
  //       }
  //     }

  //     // objective
  //     if (onboardingQuestion.code === 'primary_goal') {
  //       userUpdatePayload.objective = userResponse ?? dto.user_response;
  //       // force whole number
  //       const sortOrder = Math.floor(Number(onboardingQuestion.display_order));

  //       // safe upper bound
  //       const nextOrder = sortOrder + 1;
  //       await this.userOnboardingAnswerModel.destroy({
  //         where: {
  //           user_id: userId,
  //           display_order: {
  //             [Op.gt]: sortOrder,
  //             [Op.lt]: nextOrder,
  //           },
  //         },
  //         transaction: t,
  //       });

  //       await this.userModel.update(
  //         { onboarding_status: OnboardingStatusEnum.IN_PROGRESS },
  //         { where: { id: userId }, transaction: t },
  //       );
  //     }
  //     // Log activity first (still inside TX)
  //     await this.userActivityLogsService.insertActivityLog(
  //       UserActivityEventsEnum.ONBOARDING_UPDATE,
  //       userId,
  //       t,
  //     );

  //     // Apply updates
  //     await this.userOnboardingAnswerModel.update(
  //       {
  //         user_response: userResponse ?? dto.user_response,
  //         user_input_response: userInputResponse,
  //       },
  //       { where: { id: existingResponse.id }, transaction: t },
  //     );

  //     if (Object.keys(userUpdatePayload).length > 0) {
  //       if (userUpdatePayload.gender) {
  //         userUpdatePayload.gender = userResponse ?? dto.user_response;
  //       }
  //       await this.userModel.update(userUpdatePayload, { where: { id: userId }, transaction: t });
  //     }
  //     return {
  //       user_response: userResponse ?? dto.user_response,
  //       user_input_response: userInputResponse,
  //       fallback: false,
  //     };
  //   });
  // }

  // ------------------------------------------------------------
  // resetOnboardingData
  // Summary: delete all answers for a user.
  // TX Scope: single destroy where user_id=userId.
  // ------------------------------------------------------------
  async resetOnboardingData(userId: string) {
    this.logger.log(`----- RESET ONBOARDING DATA -----`);
    this.logger.log({ user_id: userId });
    await this.sequelize.transaction(async (t: Transaction) => {
      // const resetResponse = await this.aiService.getOnboardingQuestion({user_id: userId });
      const resetResponse = { code: 200 };
      if (resetResponse.code === 200) {
        await this.userOnboardingAnswerModel.destroy({
          where: { user_id: userId },
          transaction: t,
        });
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
      }
    });

    return true;
  }

  // getOnboardingProgress
  // ------------------------------------------------------------
  async getOnboardingProgress(userId: string) {
    this.logger.log('----- GET ONBOARDING PROGRESS -----');
    this.logger.log({ user_id: userId });
    const onboardingHistory = await this.getOnboardingAnswersData(userId);
    console.log({ onboardingHistory });
    const getProgressPayload = {
      user_id: userId,
      onboarding_history: onboardingHistory,
    };
    // const progress = await this.aiService.getOnboardingQuestion(getProgressPayload);
    // call ai for progress against user_id
    return {
      progress: 33.33,
    };
  }

  // ------------------------------------------------------------
  // getOnboardingAnswersData
  // Summary: returns enriched answers grouped by section with question metadata.
  // Steps:
  //  1) load all answer rows for user
  //  3) map + sort by display_order
  // ------------------------------------------------------------
  async getOnboardingAnswersData(userId: string) {
    this.logger.log(`----- GET ONBOARDING ANSWERS DATA -----`);
    this.logger.log({ user_id: userId });
    const rows = await this.userOnboardingAnswerModel.findAll({
      where: { user_id: userId },
      attributes: [
        'id',
        ['code', 'question_code'], // alias code → question_code
        ['prompt', 'question_text'], // alias prompt → question_text
        'user_response',
        'created_at',
        'updated_at',
      ],
      order: [['created_at', 'ASC']],
      raw: true,
      nest: true,
    });
    if (!rows.length) return [];
    return rows; //this.transformOnboardingAnswers(rows);
  }

  async getOnboardingAnswersDataForAISummary(userId: string) {
    this.logger.log(`----- GET ONBOARDING ANSWERS DATA -----`);
    this.logger.log({ user_id: userId });
    const rows = await this.userOnboardingAnswerModel.findAll({
      where: { user_id: userId },
      include: [
        {
          model: OnboardingQuestion,
          as: 'onboarding_question',
          where: { is_active: true },
        },
      ],
      order: [['display_order', 'ASC']],
      raw: true,
      nest: true,
    });
    if (!rows.length) return [];
    return rows;
  }

  /**
   * Transform onboarding answer rows into
   * question-centric response with user answer merged
   */
  transformOnboardingAnswers(rows: any[]) {
    return rows.map(row => {
      const q = row.onboarding_question;

      return {
        id: q.id,
        section_id: q.section_id,
        answer_id: row.id,
        code: q.code,
        section_code: q.onboarding_section.code,
        prompt: q.prompt,
        narration: q.narration,
        description: q.description,
        input_type: q.input_type,
        comma_separated: q.comma_separated,
        options: q.options,
        suggestion_chips: q.suggestion_chips,
        is_required: q.is_required,
        display_order: q.display_order,
        is_active: q.is_active,
        has_nested_question: q.has_nested_question,
        nested_question: q.nested_question,
        ai_text: row.prompt,
        user_response: row.user_response,
        user_input_response: row.user_input_response,
        is_answer_accepted: true,
        created_at: q.created_at,
        updated_at: q.updated_at,
      };
    });
  }

  async isTheValueAnObject(value?: string | null): Promise<boolean> {
    if (!value) return false;

    // Fast check: JSON must start with { or [
    const firstChar = value.trim().charAt(0);
    if (firstChar !== '{' && firstChar !== '[') {
      return false; // plain string
    } else {
      return true;
    }
  }

  // ------------------------------------------------------------
  // requestAiSummary
  async requestAiSummary(userId: string) {
    this.logger.log(`----- REQUEST AI SUMMARY -----`);
    this.logger.log({ user_id: userId });
    // 0) Enforce weekly per-user limit before any heavy work
    await this.assertWeeklySummaryLimit(userId);

    const answerData = await this.getOnboardingAnswersDataForAISummary(userId);
    if (!answerData) throw new BadRequestException('Answer data not found');

    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http';
    if (!aiServiceUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }

    let resumeLink: any = '';
    const questions: any[] = [];

    // build payload from enriched answers
    for (const q of answerData as any[]) {
      const isObject: Boolean = await this.isTheValueAnObject(q.user_response);
      if (isObject) resumeLink = JSON.parse(q.user_response)?.resume;
      questions.push({ prompt: q.onboarding_question.prompt, answer: q.user_response }); // fixed "amnswer" -> "answer"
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

      return params; //resp.data;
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

  // async script(options: any) {
  //   const batchSize = options?.batchSize ?? 20000;
  //   const deleteOldRows = options?.deleteOldRows ?? true;
  //   const validateQuestionIds = options?.validateQuestionIds ?? false;
  //   const dryRun = options?.dryRun ?? false;

  //   this.logger.log('----- BACKFILL user_onboarding_answer START -----');
  //   this.logger.log({ batchSize, deleteOldRows, validateQuestionIds, dryRun });

  //   let processedOldRows = 0;
  //   let createdNewRows = 0;
  //   let skippedOldRows = 0;

  //   const oldRows = await this.userOnboardingAnswerModel.findAll({
  //     where: {
  //       section_id: { [Op.ne]: null },
  //       question_id: { [Op.is]: null },
  //     },
  //     order: [['created_at', 'ASC']],
  //   });

  //   await this.sequelize.transaction(async (t: Transaction) => {
  //     for (let q of onboarding_questions) {
  //       await this.onboardingQuestionModel.update(
  //         { display_order: q.display_order },
  //         { where: { code: q.code }, transaction: t },
  //       );
  //     }

  //     for (const oldRow of oldRows) {
  //       const rawAnswer = oldRow.answer;

  //       let arr: any[] = [];
  //       try {
  //         arr = Array.isArray(rawAnswer)
  //           ? rawAnswer
  //           : typeof rawAnswer === 'string'
  //           ? JSON.parse(rawAnswer)
  //           : [];
  //       } catch (e) {
  //         arr = [];
  //       }

  //       if (!Array.isArray(arr) || arr.length === 0) {
  //         skippedOldRows++;
  //         return;
  //       }

  //       const questionIds: string[] = arr
  //         .map(x => x?.question_id)
  //         .filter(Boolean)
  //         .map((x: any) => String(x));

  //       if (!questionIds.length) {
  //         skippedOldRows++;
  //         return;
  //       }

  //       const questionRows = await this.onboardingQuestionModel.findAll({
  //         where: { id: { [Op.in]: questionIds } },
  //         attributes: ['id', 'prompt', 'display_order', 'code'],
  //         transaction: t,
  //         raw: true,
  //       });

  //       const qMap = new Map<
  //         string,
  //         { prompt: string | null; display_order: number | null; code: string | null }
  //       >();

  //       for (const q of questionRows) {
  //         qMap.set(String(q.id), {
  //           prompt: q.prompt ?? null,
  //           display_order:
  //             q.display_order === undefined || q.display_order === null
  //               ? null
  //               : Number(q.display_order),
  //           code: q.code ?? null,
  //         });
  //       }

  //       const allowedQuestionIdSet = validateQuestionIds ? new Set(Array.from(qMap.keys())) : null;

  //       const inserts = arr
  //         .map(item => {
  //           const qid = item?.question_id ? String(item.question_id) : null;
  //           if (!qid) return null;

  //           if (allowedQuestionIdSet && !allowedQuestionIdSet.has(qid)) {
  //             return null;
  //           }

  //           const qMeta = qMap.get(qid);

  //           const value = item?.answer?.value;

  //           let userResponse: string | null = null;
  //           if (value === undefined || value === null) {
  //             userResponse = null;
  //           } else if (typeof value === 'object') {
  //             userResponse = JSON.stringify(value);
  //           } else {
  //             userResponse = String(value);
  //           }

  //           return {
  //             user_id: oldRow.user_id,
  //             section_id: oldRow.section_id,
  //             question_id: qid,
  //             user_response: userResponse,
  //             user_input_response: userResponse,
  //             prompt: qMeta?.prompt ?? null,
  //             display_order: qMeta?.display_order ?? null,
  //             code: qMeta?.code ?? null,
  //             answer: null,
  //           };
  //         })
  //         .filter(Boolean);

  //       if (!inserts.length) {
  //         skippedOldRows++;
  //         return;
  //       }

  //       if (!dryRun) {
  //         await this.userOnboardingAnswerModel.bulkCreate(inserts as any[], {
  //           transaction: t,
  //           validate: false,
  //         });

  //         if (deleteOldRows) {
  //           await this.userOnboardingAnswerModel.destroy({
  //             where: { id: oldRow.id },
  //             transaction: t,
  //           });
  //         }
  //       }

  //       processedOldRows++;
  //       createdNewRows += inserts.length;

  //       this.logger.log({
  //         old_row_id: oldRow.id,
  //         user_id: oldRow.user_id,
  //         section_id: oldRow.section_id,
  //         created_new_rows: inserts.length,
  //         dryRun,
  //       });
  //     }
  //   });

  //   this.logger.log('----- BACKFILL user_onboarding_answer DONE -----');

  //   return {
  //     processedOldRows,
  //     createdNewRows,
  //     skippedOldRows,
  //   };
  // }
}
