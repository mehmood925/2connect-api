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
import { SubmitOnboardingQuestionDto } from 'src/modules/onboarding/dto/onboarding.dto';
import { S3Service } from 'src/common/utils/s3.service';
import { UserDocument } from 'src/common/entities/user-document.entity';
import { dobFromAge } from 'src/common/utils/dob.util';
import { UserActivityLogsService } from 'src/modules/user-activity-logs/user-activity-logs.service';
import { DailyAnalyticsService } from 'src/modules/daily-analytics/daily-analytics.service';
import { OnboardingStatusEnum, SummaryStatusEnum, UserActivityEventsEnum } from 'src/common/enums';
import { forEachLeadingCommentRange } from 'typescript';

type NestedQuestionsJson = {
  kind: 'branches';
  branches: Record<string, Array<{ code: string }>>;
};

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
  // async getOnboardingSectionsData() {
  //   this.logger.log(`----- GET ONBOARDING SECTIONS DATA -----`);
  //   const sections: any = await this.onboardingSectionModel.findAll({
  //     where: { is_active: true },
  //     attributes: ['id', 'title', 'code', 'description', 'display_order'],
  //     order: [['display_order', 'ASC']],
  //     raw: true,
  //     nest: true,
  //   });
  //   if (!sections || sections.length === 0) throw new NotFoundException('No sections data found');
  //   return sections;
  // }

  // ------------------------------------------------------------
  // getOnboardingQuestionsData
  // Summary: read a single active section with its active questions.
  // Steps: SELECT section + include questions (both must be active) ordered by display_order.
  // ------------------------------------------------------------
  async getOnboardingQuestion(userId: string) {
    this.logger.log(`----- GET ONBOARDING QUESTION -----`);
    this.logger.log({ user_id: userId });
    
    return this.sequelize.transaction(async (t: Transaction) => {
      let lastSubmittedResponse:any
      let nextPossibleQuestion:any
      let userSubmittedResponse:any
     
      // check if primary goal is among the user answers
      const existingPrimaryGoalResponse:any = await this.userOnboardingAnswerModel.findOne({
        where: { 
          user_id: userId, 
        },
        include: [
          {
            model: OnboardingQuestion,
            as: 'onboarding_question',
           where: { code: 'primary_goal' },
          },
        ],
        transaction: t,
        raw: true,
        nest: true,
      });
      console.log({existingPrimaryGoalResponse})     
      if (existingPrimaryGoalResponse) {
        
        // if primary goal found among answers, 
        // extract the nested questions based on user response of primary goal.
        const nestedQuestionsForPrimaryGoalResponse = existingPrimaryGoalResponse.onboarding_question.nested_question.branches[`${existingPrimaryGoalResponse.user_response}`];
        console.log({nestedQuestionsForPrimaryGoalResponse})
        
        // check the nested questions if these are among user responses
        const existingNestedRecordResponses:any = await this.userOnboardingAnswerModel.findAll({
          where: { 
            user_id: userId, 
            code: { [Op.in]: nestedQuestionsForPrimaryGoalResponse.map(q => q.code) },
          },
          order: [
            ['display_order', 'ASC'],
          ],
          transaction: t,
        });
        console.log({existingNestedRecord: existingNestedRecordResponses.length})
        
        // now we figure out which questions in the originally extracted nested questions
        // are already among user responses, so that we can present the next one in line OR
        // the next possible question if all are answered
        let allNestedQuestionsAnswered = false;
        let code:any
        if (existingNestedRecordResponses.length === 0) {
          code = nestedQuestionsForPrimaryGoalResponse[0].code;
        } else if (existingNestedRecordResponses.length === nestedQuestionsForPrimaryGoalResponse.length) {
          allNestedQuestionsAnswered = true;
        } else {
          code = nestedQuestionsForPrimaryGoalResponse[existingNestedRecordResponses.length].code;
        }
        console.log({allNestedQuestionsAnswered})
        console.log({code})
        if (allNestedQuestionsAnswered) {
            // if all nested questions are among user responses,
            // we need to get the next question which is not part of primary_goal family.
            // But make sure the question should not be among user responses. it should be fresh. 
            nextPossibleQuestion = await this.onboardingQuestionModel.findOne({
              where: { is_active: true, display_order:  existingPrimaryGoalResponse.display_order + 1},
              raw: true,
              nest: true,
              transaction: t
            });
            userSubmittedResponse = await this.userOnboardingAnswerModel.findOne({
              where: { 
                user_id: userId, 
                code: nextPossibleQuestion?.code,
              },
              transaction: t,
              raw: true,
              nest: true,
            });
            console.log({userSubmittedResponse})
            if (userSubmittedResponse) {
              // it means that this question is already answered. 
              // now, get the latest question answered based on display_order and give the next one from it.
              lastSubmittedResponse = await this.userOnboardingAnswerModel.findOne({
                where: { 
                  user_id: userId, 
                },
                order: [
                  ['display_order', 'DESC'],
                ],
                transaction: t,
              });
              nextPossibleQuestion = await this.onboardingQuestionModel.findOne({
                where: { 
                  display_order:  { [Op.gt]: lastSubmittedResponse.display_order}
                },
                order: [
                  ['display_order', 'ASC'],
                ],
                transaction: t,
                raw: true,
                nest: true,
              });
              return nextPossibleQuestion;
            }
            return nextPossibleQuestion;
        } 
        nextPossibleQuestion = await this.onboardingQuestionModel.findOne({
            where: { is_active: true, code, },
            raw: true,
            nest: true,
            transaction: t,
          });
        return nextPossibleQuestion;
         
      } else {
        lastSubmittedResponse = await this.userOnboardingAnswerModel.findOne({
        where: { 
          user_id: userId, 
        },
        order: [
          ['display_order', 'DESC'],
        ],
        transaction: t,
      });
      //let question: any;
      if (!lastSubmittedResponse) {
        nextPossibleQuestion = await this.onboardingQuestionModel.findOne({
          where: { is_active: true },
          //attributes: ['id', 'prompt', 'code', 'description', 'narration', 'suggestion_chips', 'display_order'],
          order: [
            ['display_order', 'ASC'],
          ],
          raw: true,
          nest: true,
          transaction: t,
        });
        return nextPossibleQuestion;
      } 
     //existingRecord = existingRecord.get({ plain: true });
      console.log({existingRecord: lastSubmittedResponse.display_order})
      // const checkQuestion:any = await this.onboardingQuestionModel.findOne({
      //   where: { id: lastSubmittedResponse.question_id },
      //   raw: true,
      //   nest: true, 
      //   transaction: t,
      // });
      //console.log({checkQuestion})
      // if (checkQuestion.code === 'primary_goal' && checkQuestion.has_nested_question === true) {
      //  console.log({primaryGOal: true})
      //   const nestedQuestions = checkQuestion.nested_question.branches[`${lastSubmittedResponse.user_response}`];
      // // console.log({nestedQuestions})
      //  nextPossibleQuestion = await this.onboardingQuestionModel.findOne({
      //   where: { is_active: true, code:  nestedQuestions[0].code },
      //   order: [
      //     ['display_order', 'ASC'],
      //   ],
      //   raw: true,
      //   nest: true,
      //   transaction: t,
      // });
      // return nextPossibleQuestion; 
      // }
      //console.log(" i am here")
      nextPossibleQuestion = await this.onboardingQuestionModel.findOne({
        where: { is_active: true, display_order:  { [Op.gt]: lastSubmittedResponse.display_order} },
        order: [
          ['display_order', 'ASC'],
        ],
        raw: true,
        nest: true,
        transaction: t,
      });
      if (!nextPossibleQuestion) return null;
      console.log({nextPossibleQuestion})
      console.log({currentRecord: nextPossibleQuestion.display_order})
      console.log({ees: nextPossibleQuestion.display_order - lastSubmittedResponse.display_order})
      console.log({ee: (nextPossibleQuestion.display_order - lastSubmittedResponse.display_order <= 0.011 && nextPossibleQuestion.display_order - lastSubmittedResponse.display_order >= 0.001)})
      if (nextPossibleQuestion.display_order - lastSubmittedResponse.display_order <= 0.011 && nextPossibleQuestion.display_order - lastSubmittedResponse.display_order >= 0.001) {
        return nextPossibleQuestion;
      } else if (nextPossibleQuestion.display_order - lastSubmittedResponse.display_order === 1) {
        return nextPossibleQuestion;
      }
      console.log("tyytytytytytyty")
      nextPossibleQuestion = await this.onboardingQuestionModel.findOne({
        where: { is_active: true, display_order:  { [Op.gte]: Math.ceil(lastSubmittedResponse.display_order)} },
        order: [
          ['display_order', 'ASC'],
        ],
        raw: true,
        nest: true,
        transaction: t,
      });
      return nextPossibleQuestion;
    }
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
  // async validateOnboardingSubmission(dto: SubmitOnboardingQuestionDto) {
  //   // 1) Pre-checks (no DB state change)
  //   const duplicates = await this.hasDuplicateQuestionIds(dto.answers);
  //   if (duplicates) throw new BadRequestException('Duplicate question ids found');

  //   if (!Array.isArray(dto.answers) || dto.answers.length === 0) {
  //     throw new BadRequestException('answers must be a non-empty array');
  //   }

  //   // 2) Load allowed ids + codes
  //   const qRows = await this.onboardingQuestionModel.findAll({
  //     where: { section_id: dto.section_id, is_active: true },
  //     attributes: ['id', 'code'],
  //     raw: true,
  //   });

  //   const allowedIds = new Set(qRows.map(q => q.id));
  //   const codeById = new Map<string, string | undefined>(
  //     qRows.map(q => [q.id, q.code as string | undefined]),
  //   );

  //   // Helpers
  //   const normalized = (ans: any) =>
  //     ans && typeof ans === 'object' && 'value' in ans ? ans.value : ans;

  //   // 3) Validate + 4) Derive ids + 5) Build answersById
  //   let objective: string | null = null;
  //   let age: string | null = null;
  //   let linkedin: string | null = null;
  //   let bio: string | null = null;
  //   let gender: string | null = null;
  //   // const answersById = new Map<string, any>();

  //   for (const item of dto.answers) {
  //     const qid = item?.question_id;
  //     if (!qid) throw new BadRequestException('Each answer must have question_id');
  //     if (!allowedIds.has(qid)) {
  //       throw new BadRequestException(`question_id ${qid} does not belong to section`);
  //     }

  //     const code = codeById.get(qid);
  //     if (code === 'gender') gender = item?.answer?.value ?? normalized(item?.answer);
  //     if (code === 'age') age = item?.answer?.value ?? null;
  //     if (code === 'primary_goal') objective = item?.answer?.value ?? null;
  //     if (code === 'resume_linkedin_bio') {
  //       bio = item?.answer?.value.bio ?? null;
  //       linkedin = item?.answer?.value.linkedIn ?? null;
  //     }
  //   }

  //   return {
  //     gender,
  //     age,
  //     objective,
  //     bio,
  //     linkedin,
  //   };
  // }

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
  async submitOnboardingQuestion(userId: string, dto: SubmitOnboardingQuestionDto) {
    this.logger.log(`----- SUBMIT ONBOARDING QUESTION -----`);
    this.logger.log({ user_id: userId });
    
    // All writes in a single transaction
    return this.sequelize.transaction(async (t: Transaction) => {
      const existingRecord = await this.userOnboardingAnswerModel.findOne({
        where: { 
          user_id: userId, 
          question_id: dto.question_id 
        },
        transaction: t,
      });
      if (existingRecord) throw new BadRequestException('question is already submitted');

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

      const question:any = await this.onboardingQuestionModel.findOne({
        where: { id: dto.question_id },
        attributes: ['id', 'code', 'display_order'],
        transaction: t,
        raw: true,
      });
      
      // gender
      if (question.code === 'gender') userUpdatePayload.gender = dto.user_response.toLowerCase();

      // Age → DOB
     if (question.code === 'age') userUpdatePayload.date_of_birth = dobFromAge(dto.user_response);

      // Bio
      if (question.code === 'resume_linkedin_bio') {
        const isObject:Boolean = await this.isTheValueAnObject(dto.user_response);
        if (isObject) {
          const bio = JSON.parse(dto.user_response)?.bio ?? null;
          const linkedIn = JSON.parse(dto.user_response)?.linkedIn ?? null;
          if (bio) userUpdatePayload.bio = bio;
          if (linkedIn) userUpdatePayload.linkedin_profile = linkedIn;
        }
      }

      // objective
      if (question.code === 'primary_goal') userUpdatePayload.objective = dto.user_response;

      // Create the answer row
      await this.userOnboardingAnswerModel.create(
        {
          user_id: userId,
          question_id: dto.question_id,
          prompt: dto.ai_text,
          user_response: dto.user_response,
          display_order: question.display_order,
          code: question.code,
        },
        { transaction: t },
      );

      // Activity log: onboarding submission
      await this.userActivityLogsService.insertActivityLog(
        UserActivityEventsEnum.ONBOARDING_SUBMISSION,
        userId,
        t,
      );
      
      const progress:any = await this.getOnboardingProgress(userId);
      console.log({total: progress.meta.totalQuestions})
      console.log({answered: progress.meta.answeredQuestions})
      console.log({resut: progress.meta.totalQuestions - progress.meta.answeredQuestions})
      if ((progress.meta.totalQuestions - progress.meta.answeredQuestions) === 1) {
        console.log("in here")
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.ONBOARDING_COMPLETED,
          userId,
          t,
        );
        userUpdatePayload.onboarding_status = "completed"
      }
      console.log({userUpdatePayload})

    //   const progress = (userSections / Math.max(1, totalSections)) * 100;
    //   this.logger.log({ progress });
    //   if (progress >= 100) {
    //     userUpdatePayload.onboarding_status = 'completed';

    //     // daily analytics entry
    //     await this.dailyAnalyticsService.bumpToday('onboarding_completed', {
    //       by: 1,
    //       transaction: t,
    //     });
    //     // user activity
        
  
    //   // Persist user updates in a single UPDATE if any fields collected
      if (Object.keys(userUpdatePayload).length > 0) {
        await this.userModel.update(userUpdatePayload, { where: { id: userId }, transaction: t });
      }

      return (progress.meta.totalQuestions - progress.meta.answeredQuestions === 1)
        ? { onboarding_status: 'completed' as const, user_response: dto.user_response, }
        : { onboarding_status: 'in_progress' as const, user_response: dto.user_response, };
  });

}

async getUserResponseByQuestionId(userId: string, questionId: string) {
  this.logger.log(`----- GET USER RESPONSE BY QUESTION ID -----`);
  this.logger.log({ user_id: userId });
  
  // All writes in a single transaction
  return this.sequelize.transaction(async (t: Transaction) => {
    const existingRecord = await this.userOnboardingAnswerModel.findOne({
      where: { 
        user_id: userId, 
        question_id: questionId 
      },
      attributes: ['id'],
      transaction: t,
    });
    if (!existingRecord) throw new BadRequestException('question not found');

    return existingRecord.id;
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
  async updateOnboardingQuestion(userId: string, dto: SubmitOnboardingQuestionDto) {
    this.logger.log(`----- UPDATE ONBOARDING QUESTION -----`);
    this.logger.log({ user_id: userId });
//    const { gender, age, objective, bio, linkedin } = //await this.validateOnboardingSubmission(dto);

    await this.sequelize.transaction(async (t: Transaction) => {
      // Must exist to update
      const existingQuestion = await this.userOnboardingAnswerModel.findOne({
        where: { user_id: userId, question_id: dto.question_id },
        transaction: t,
      });
      console.log({existingQuestion})
      if (!existingQuestion) throw new BadRequestException('question is not submitted');

      // User updates (DOB, bio, linkedin, gender) in a single UPDATE if present
      const userUpdatePayload: any = {};

      const question:any = await this.onboardingQuestionModel.findOne({
        where: { id: dto.question_id },
        attributes: ['id', 'code', 'display_order'],
        transaction: t,
        raw: true,
      });
      console.log({question})
      
      // gender
      if (question.code === 'gender') userUpdatePayload.gender = dto.user_response.toLowerCase();

      // Age → DOB
     if (question.code === 'age') userUpdatePayload.date_of_birth = dobFromAge(dto.user_response);

      // Bio
      if (question.code === 'resume_linkedin_bio') {
        const isObject:Boolean = await this.isTheValueAnObject(dto.user_response);
        if (isObject) {
          const bio = JSON.parse(dto.user_response)?.bio ?? null;
          const linkedIn = JSON.parse(dto.user_response)?.linkedIn ?? null;
          if (bio) userUpdatePayload.bio = bio;
          if (linkedIn) userUpdatePayload.linkedin_profile = linkedIn;
        }
      }

      // objective
      if (question.code === 'primary_goal') {
        userUpdatePayload.objective = dto.user_response;
       // force whole number
        const sortOrder = Math.floor(Number(question.display_order));

        // safe upper bound
        const nextOrder = sortOrder + 1;
        await this.userOnboardingAnswerModel.destroy({ where: { user_id: userId, display_order: {
          [Op.gt]: sortOrder,
          [Op.lt]: nextOrder,
        }, }, transaction: t });
        
        await this.userModel.update(
          { onboarding_status: OnboardingStatusEnum.IN_PROGRESS },
          { where: { id: userId }, transaction: t },
        );
        
        // delete all user responses for the primary goal nested questions
      }
      console.log({userUpdatePayload})


      
      // Log activity first (still inside TX)
      await this.userActivityLogsService.insertActivityLog(
        UserActivityEventsEnum.ONBOARDING_UPDATE,
        userId,
        t,
      );

      // Apply updates
      await this.userOnboardingAnswerModel.update(
       { user_response: dto.user_response },
       { where: { id: existingQuestion.id }, transaction: t },
     );

      if (Object.keys(userUpdatePayload).length > 0) {
        await this.userModel.update(userUpdatePayload, { where: { id: userId }, transaction: t });
      }
    });

    return { user_response: dto.user_response};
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
//
// What this does:
// - Calculates onboarding progress based on QUESTIONS (not sections).
// - Total onboarding questions are dynamic because "core_objectives"
//   has a "primary_goal" question that can unlock nested questions.
//
// Logic (current MVP):
// 1) Fetch onboarding sections + questions.
// 2) Count total base questions from all sections EXCEPT "core_objectives".
// 3) In "core_objectives", locate the question with code "primary_goal".
// 4) If user has answered "primary_goal":
//    - Add 1 for the primary_goal itself
//    - Add extra questions count based on nested_question.branches[userAnswer]
// 5) If user has NOT answered "primary_goal":
//    - Add a fallback number (currently 4) to represent core_objectives work.
// 6) Progress = answeredQuestions / totalQuestions * 100
//
// Notes / assumptions:
// - user_onboarding_answers has one row per (user_id, question_id) (unique constraint).
// - user_response is stored as string for "primary_goal" answers.
// - nested_question.branches is an object where keys are answer values and values are arrays.
// ------------------------------------------------------------
async getOnboardingProgress(userId: string) {
  this.logger.log('----- GET ONBOARDING PROGRESS -----');
  this.logger.log({ user_id: userId });

  /**
   * Helper: safe percent calculation.
   */
  const toPercent = (answered: number, total: number) => {
    if (!total || total <= 0) return 0;
    const p = (answered / total) * 100;
    // Keep it clean, optional: round to 2 decimals
    return Math.min(100, Math.max(0, Number(p.toFixed(2))));
  };

  /**
   * 1) Fetch sections and their questions.
   *    Tip: If you only want active/required questions, add proper where clauses.
   */
  const sections = await this.onboardingSectionModel.findAll({
    attributes: ['id', 'code', 'title'],
    include: [
      {
        model: OnboardingQuestion,
        as: 'questions',
        required: false,
        attributes: ['id', 'code', 'is_required', 'nested_question'],
        // Optional (recommended): only count active questions
        // where: { is_active: true },
      },
    ],
    order: [['display_order', 'ASC']],
  });

  /**
   * 2) Count "base" questions (all sections except core_objectives)
   *    and also find the primary_goal question.
   */
  let totalQuestions = 0;
  let primaryGoalQuestion: any | null = null;

  for (const sec of sections) {
    const questions = Array.isArray(sec.questions) ? sec.questions : [];

    if (sec.code !== 'core_objectives') {
      // If you want only required questions, replace with:
      // totalQuestions += questions.filter(q => q.is_required).length;
      totalQuestions += questions.length;
      continue;
    }

    // core_objectives: find the question that drives branches
    primaryGoalQuestion = questions.find((q) => q.code === 'primary_goal') || null;
  }

  /**
   * If primary goal question is missing, we cannot calculate dynamic part.
   * Return progress based on base questions only.
   */
  if (!primaryGoalQuestion?.id) {
    // Count answered questions (distinct question_id) for this user
    const answeredQuestions = await this.userOnboardingAnswerModel.count({
      where: { user_id: userId },
      distinct: true,
      col: 'question_id',
    });

    return { progress: toPercent(answeredQuestions, totalQuestions) };
  }

  /**
   * 3) Read user's answer for primary_goal.
   */
  const primaryGoalAnswer = await this.userOnboardingAnswerModel.findOne({
    where: { user_id: userId, question_id: primaryGoalQuestion.id },
    raw: true,
  });

  /**
   * 4) Add dynamic question count for core_objectives.
   *    - If not answered, use fallback (your current rule).
   *    - If answered, add (1 + branch questions length).
   */
  if (!primaryGoalAnswer) {
    // Your fallback rule: core_objectives totals to 4 questions if not answered yet.
    totalQuestions += 4;
  } else {
    const userResponse = (primaryGoalAnswer as any)?.user_response;

    const branches = (primaryGoalQuestion as any)?.nested_question?.branches;

    // Always count the primary_goal question itself as part of total
    totalQuestions += 1;

    if (branches && typeof branches === 'object' && typeof userResponse === 'string') {
      const branchItems = branches[userResponse];
      if (Array.isArray(branchItems)) {
        totalQuestions += branchItems.length;
      }
    }
  }

  /**
   * 5) Count answered questions for this user.
   *    Use distinct question_id to be safe.
   */
  const answeredQuestions = await this.userOnboardingAnswerModel.count({
    where: { user_id: userId },
    distinct: true,
    col: 'question_id',
  });

  /**
   * 6) Return percentage.
   */
  const progress = toPercent(answeredQuestions, totalQuestions);

  return {
    progress,
    meta: {
      answeredQuestions,
      totalQuestions,
      hasPrimaryGoalAnswer: Boolean(primaryGoalAnswer),
    },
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
      //attributes: ['id', 'question_id', 'prompt', 'user_response', 'created_at'],
      include: [
        {
          model: OnboardingQuestion,
          as: 'onboarding_question',
          // attributes: [
          //  'id',
          // //'section_id',
          // 'prompt',
          // 'description',
          // 'code',
          // 'is_required',
          // 'display_order',
          // 'section_id',
          // 'input_type',
          // 'comma_separated',
          // ],
         where: { is_active: true },
        },
      ],
      order: [['display_order', 'ASC']],
      raw: true,
      nest: true,
    });
    console.log({rows})
    if (!rows.length) return [];

    // const questionIds = [
    //   ...new Set(
    //     rows.map(r =>
    //       r.question_id
    //     ),
    //   ),
    // ];

    // const [sections, questions] = await Promise.all([
      // const questions = await this.onboardingQuestionModel.findAll({
      //   where: { id: { [Op.in]: questionIds } },
      //   attributes: [
      //     'id',
      //     'section_id',
      //     'prompt',
      //     'description',
      //     'code',
      //     'is_required',
      //     'display_order',
      //     'section_id',
      //     'input_type',
      //     'comma_separated',
      //   ],
      //   include: [
      //     {
      //       model: OnboardingSection,
      //       as: 'onboarding_section',
      //       attributes: [
      //         'id',
      //         'title', 'code', 'description', 'display_order'
      //       ],
      //       where: { is_active: true },
      //     },
      //   ],
      //   nest: true,
      //   raw: true,
      // });
  //  let result = rows.map( r => {
      //const [q]: any = questions.filter(q => q.id === r.question_id);
      //console.log({q})    
      // return {
      //       section_id: q?.onboarding_section?.id,
      //       section_title: q?.onboarding_section?.title,
      //       section_code: q?.onboarding_section?.code,
      //       section_description: q?.onboarding_section?.description,
      //       section_display_order: q?.onboarding_section?.display_order,
      //       question_id: r.question_id,
      //       prompt: q?.prompt ?? null,
      //       description: q?.description ?? null,
      //       code: q?.code ?? null,
      //       type: q?.type ?? null,
      //       is_required: q?.is_required ?? null,
      //       display_order: q?.display_order ?? 0,
      //       input_type: q?.input_type,
      //       comma_separated: q?.comma_separated ?? null,
      //       ai_text: r.prompt ?? null,
      //       answer: r.user_response,
      //     };
      //   }).sort((x, y) => (x.section_display_order ?? 0) - (y.section_display_order ?? 0));
      
      //   result.sort((a, b) => a.section_display_order - b.section_display_order);
      
    return this.transformOnboardingAnswers(rows);
  }

  /**
 * Transform onboarding answer rows into
 * question-centric response with user answer merged
 */
 transformOnboardingAnswers(rows: any[]) {
  return rows.map((row) => {
    const q = row.onboarding_question;

    return {
      // Question fields (spread exactly as stored)
      id: q.id,
      section_id: q.section_id,
      answer_id: row.id,
      code: q.code,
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
      created_at: q.created_at,
      updated_at: q.updated_at,
    };
  });
}

  async isTheValueAnObject(
    value?: string | null,
  ): Promise<boolean> {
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
    //for (const sec of answerData as any[]) {
      for (const q of answerData as any[]) {
        const isObject:Boolean = await this.isTheValueAnObject(q.user_response);
        if (isObject) resumeLink = JSON.parse(q.user_response)?.resume;
        //else resumeLink = q.user_response;
        questions.push({ prompt: q.onboarding_question.prompt, answer: q.user_response }); // fixed "amnswer" -> "answer"
      }
    //}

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
     // console.log({params})
      this.logger.log({ params_for_ai_endpoint: params });
      // const resp = await axios.post(
      //   `${aiServiceUrl}/user/register`,
      //   params, // <- body
      //   {
      //     headers: {
      //       'X-Api-Key': process.env.AI_SERVICE_API_KEY!, // header name per spec
      //       // 'Content-Type' is auto-set for objects, no need to set
      //     },
      //     timeout: 10_000, // optional: avoid hanging forever
      //   },
      // );
      //this.logger.log({ response_from_ai_service_request_ai_summary: resp.data });
      // await this.sequelize.transaction(async (t: Transaction) => {
      //   // daily analytics entry
      //   await this.dailyAnalyticsService.bumpToday('summaries_created', { by: 1, transaction: t });
      //   // activity log
      //   await this.userActivityLogsService.insertActivityLog(
      //     UserActivityEventsEnum.AI_SUMMARY_REQUESTED,
      //     userId,
      //     t,
      //   );

      //   //update summary webhook to false
      //   if (latest) {
      //     await this.userSummaryModel.update(
      //       { webhook: false },
      //       { where: { id: latest.id }, transaction: t },
      //     );
      //   }
      // });

      return true;//resp.data;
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

  /**
   * Backfill old onboarding answers (JSONB array stored in `answer`) into:
   * - question_id (STRING)
   * - user_response (TEXT)
   *
   * Old shape (one row per section):
   *   user_id, section_id, answer: [{question_id, answer:{value}}, ...]
   *
   * New shape (one row per question):
   *   user_id, section_id, question_id, user_response, answer (single object per row)
   *
   * Safe rerun rule:
   * - only reads rows where question_id is NULL (old rows)
   */
  async script(options: any) {
    const batchSize = options?.batchSize ?? 20000;
    const deleteOldRows = options?.deleteOldRows ?? true;
    const validateQuestionIds = options?.validateQuestionIds ?? false;
    const dryRun = options?.dryRun ?? false;

    this.logger.log('----- BACKFILL user_onboarding_answer START -----');
    this.logger.log({ batchSize, deleteOldRows, validateQuestionIds, dryRun });

    let processedOldRows = 0;
    let createdNewRows = 0;
    let skippedOldRows = 0;

      // 1) Load old rows only (section submitted rows)
      const oldRows = await this.userOnboardingAnswerModel.findAll({
        where: {
          section_id: { [Op.ne]: null },
        },
        order: [['created_at', 'ASC']],
      });


      for (const oldRow of oldRows) {
        await this.sequelize.transaction(async (t: Transaction) => {
          // IMPORTANT: lock row to avoid double processing if script runs twice in parallel
          // const lockedRow:any = await this.userOnboardingAnswerModel.findOne({
          //   where: { id: oldRow.id },
          //   transaction: t,
          //   lock: t.LOCK.UPDATE,
          // });

          // // might have been processed by another worker
          // if (!lockedRow || lockedRow.question_id) {
          //   skippedOldRows++;
          //   return;
          // }

          const rawAnswer = oldRow.answer;

          // Your stored shape is an array
          const arr: any[] = Array.isArray(rawAnswer)
            ? rawAnswer
            : typeof rawAnswer === 'string'
              ? JSON.parse(rawAnswer)
              : [];

          if (!Array.isArray(arr) || arr.length === 0) {
            skippedOldRows++;
            return;
          }

          // 2) Extract question_ids from the array
          const questionIds = arr.map((x) => x?.question_id).filter(Boolean);

          // 3) Optional: validate these question_ids exist
          // let allowedQuestionIdSet: Set<string> | null = null;
          // if (validateQuestionIds && questionIds.length) {
          //   const rows = await this.onboardingQuestionModel.findAll({
          //     where: { id: { [Op.in]: questionIds } },
          //     attributes: ['id'],
          //     transaction: t,
          //     raw: true,
          //   });
          //   allowedQuestionIdSet = new Set(rows.map((r) => String(r.id)));
          // }

          // 4) Build insert payload: one new row per answer item
          const inserts:any = arr
            .map((item) => {
              const qid = item?.question_id;
              const value = item?.answer?.value;

              if (!qid) return null;

              // // validate question_id if enabled
              // if (allowedQuestionIdSet && !allowedQuestionIdSet.has(String(qid))) {
              //   return null;
              // }

              // normalize user_response
              let userResponse: string | null = null;
              if (value === undefined || value === null) {
                userResponse = null;
              } else if (typeof value === 'object') {
                userResponse = JSON.stringify(value); // object -> string
              } else {
                userResponse = String(value); // primitive -> string
              }

              return {
                user_id: oldRow.user_id,
                section_id: oldRow.section_id,

                // new columns
                question_id: String(qid),
                user_response: userResponse,

                /**
                 * keep answer column populated per-row, safest if your DB has NOT NULL on answer
                 * store ONLY the single item.answer (not the whole array)
                 */
                answer: null,
              };
            })
            .filter(Boolean);

          if (!inserts.length) {
            skippedOldRows++;
            return;
          }

          // 5) Write
            await this.userOnboardingAnswerModel.bulkCreate(inserts, {
              transaction: t,
              validate: false,
            });

            // 6) cleanup old row
            if (deleteOldRows) {
              await this.userOnboardingAnswerModel.destroy({
                where: { id: oldRow.id },
                transaction: t,
              });
            }
          

          processedOldRows++;
          createdNewRows += inserts.length;

          this.logger.log({
            old_row_id: oldRow.id,
            user_id: oldRow.user_id,
            section_id: oldRow.section_id,
            created_new_rows: inserts.length,
          });
        });
      }
    

    this.logger.log('----- BACKFILL user_onboarding_answer DONE -----');
    return {
      processedOldRows,
      createdNewRows,
      skippedOldRows,
    };
  }


/* =========================================================
   Helpers (safe parsing / extracting selected branch key)
========================================================= */

/**
 * Safe JSON parse for TEXT/JSON columns.
 * Returns null if not JSON.
 */
async safeJsonParse (value: any) {
  if (value === null || value === undefined) return null;

  // already object/array
  if (typeof value === 'object') return value;

  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  // Quick check to avoid throwing for normal strings
  const first = trimmed[0];
  if (first !== '{' && first !== '[' && first !== '"') return null;

  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/**
 * Extract the selected option string from different answer shapes.
 * Supports:
 * - "Recruiting for a key role"
 * - { value: "...", label: "..." }
 * - ["Recruiting for a key role"]
 * - [{label:"..."},{...}]
 */
async extractSelectedKey(answer: any) {
  if (answer === null || answer === undefined) return null;

  if (typeof answer === 'string') return answer.trim() || null;

  if (Array.isArray(answer)) {
    const first = answer[0];
    if (typeof first === 'string') return first.trim() || null;

    if (first && typeof first === 'object') {
      return (
        (typeof first.label === 'string' && first.label.trim()) ||
        (typeof first.value === 'string' && first.value.trim()) ||
        null
      );
    }
    return null;
  }

  if (typeof answer === 'object') {
    if (typeof answer.label === 'string' && answer.label.trim())
      return answer.label.trim();

    if (typeof answer.value === 'string' && answer.value.trim())
      return answer.value.trim();

    if (typeof answer.selected === 'string' && answer.selected.trim())
      return answer.selected.trim();
  }

  return null;
}

/**
 * Returns nested question codes for the selected branch key.
 */
async getNestedCodes(
  nested: NestedQuestionsJson | null,
  selectedKey: string | null,
) {
  if (!nested || nested.kind !== 'branches' || !selectedKey) return [];
  const list = nested.branches?.[selectedKey];
  if (!Array.isArray(list)) return [];
  return list.map(x => x.code).filter(Boolean);
}

/**
 * Answer empty check:
 * - null/undefined
 * - "" (trimmed)
 * - [] empty
 * - {} empty
 */
async isEmptyAnswer(value: any) {
  if (value === null || value === undefined) return true;

  if (typeof value === 'string') return value.trim() === '';

  if (Array.isArray(value)) return value.length === 0;

  if (typeof value === 'object') return Object.keys(value).length === 0;

  return false;
}

/* =========================================================
   Minimal Model Types (for typing only)
   Replace with your real model imports if you want.
========================================================= */

// Replace these imports with your actual model imports if you have them.
// Example:
// import { OnboardingSection } from '../models/onboarding-section.model';
// import { OnboardingQuestion } from '../models/onboarding-question.model';
// import { UserOnboardingAnswer } from '../models/user-onboarding-answer.model';

  // async getOnboardingProgress(userId: string) {
  //   // 1) Load active sections + active questions
  //   const sections = await this.sectionModel.findAll({
  //     where: { isActive: true } as any,
  //     attributes: ['id', 'code', 'title'] as any,
  //     include: [
  //       {
  //         model: this.questionModel,
  //         as: 'questions',
  //         required: false,
  //         attributes: ['id', 'code', 'isActive', 'isRequired', 'nestedQuestions'] as any,
  //         where: { isActive: true } as any,
  //       },
  //     ] as any,
  //     order: [['displayOrder', 'ASC']] as any,
  //   });

  //   // 2) Base question ids (exclude section code: core_objectives)
  //   const baseQuestionIds = new Set<string>();

  //   for (const s of sections) {
  //     if (s.code === 'core_objectives') continue;

  //     const qs = (s as any).questions as OnboardingQuestion[] | undefined;
  //     if (!qs?.length) continue;

  //     for (const q of qs) {
  //       // If you want to count ALL questions, remove isRequired check.
  //       if (q.isRequired) baseQuestionIds.add(q.id);
  //     }
  //   }

  //   // 3) Branching question: primary_goal (fallback core_objectives)
  //   const branchingQuestion =
  //     (await this.questionModel.findOne({
  //       where: { code: 'primary_goal', isActive: true } as any,
  //       attributes: ['id', 'code', 'nestedQuestions'] as any,
  //     })) ||
  //     (await this.questionModel.findOne({
  //       where: { code: 'core_objectives', isActive: true } as any,
  //       attributes: ['id', 'code', 'nestedQuestions'] as any,
  //     }));

  //   const countedQuestionIds = new Set<string>(baseQuestionIds);

  //   if (branchingQuestion) {
  //     // Always count the branching question itself
  //     countedQuestionIds.add(branchingQuestion.id);

  //     // 3.1) read user answer
  //     const branchingAnswerRow = await this.answerModel.findOne({
  //       where: { userId, questionId: branchingQuestion.id } as any,
  //       attributes: ['answer'] as any,
  //     });

  //     // Answer might be TEXT or JSON already
  //     const parsedAnswer =
  //       safeJsonParse<any>((branchingAnswerRow as any)?.answer) ??
  //       (branchingAnswerRow as any)?.answer;

  //     const selectedKey = extractSelectedKey(parsedAnswer);

  //     // nestedQuestions might be TEXT or JSON already
  //     const nestedJson =
  //       safeJsonParse<NestedQuestionsJson>((branchingQuestion as any).nestedQuestions) ??
  //       ((branchingQuestion as any).nestedQuestions as NestedQuestionsJson | null);

  //     const nestedCodes = getNestedCodes(nestedJson, selectedKey);

  //     if (nestedCodes.length) {
  //       // 3.2) fetch nested question rows by code (active + required)
  //       const nestedQuestions = await this.questionModel.findAll({
  //         where: {
  //           code: { [Op.in]: nestedCodes },
  //           isActive: true,
  //           isRequired: true,
  //         } as any,
  //         attributes: ['id', 'code'] as any,
  //       });

  //       for (const q of nestedQuestions) countedQuestionIds.add(q.id);
  //     }
  //   }

  //   const totalQuestions = countedQuestionIds.size;

  //   // 4) Answered questions count (only non-empty answers)
  //   const answeredRows = await this.answerModel.findAll({
  //     where: {
  //       userId,
  //       questionId: { [Op.in]: Array.from(countedQuestionIds) },
  //     } as any,
  //     attributes: ['questionId', 'answer'] as any,
  //   });

  //   const answeredQuestionIds = new Set<string>();

  //   for (const row of answeredRows as any[]) {
  //     // answer might be JSON string or normal string
  //     const parsed = safeJsonParse<any>(row.answer) ?? row.answer;

  //     if (!isEmptyAnswer(parsed)) answeredQuestionIds.add(row.questionId);
  //   }

  //   const answeredQuestions = answeredQuestionIds.size;

  //   const percent =
  //     totalQuestions === 0
  //       ? 0
  //       : Math.min(100, Math.round((answeredQuestions / totalQuestions) * 100));

  //   return {
  //     totalQuestions,
  //     answeredQuestions,
  //     percent,
  //   };
  // }


/* =========================================================
   Optional Controller (same file)
   - Replace JwtAuthGuard with your guard
========================================================= */

// Example placeholder guard import:
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

}
