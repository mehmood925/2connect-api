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
} from '@nestjs/common';
import axios from 'axios';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { OnboardingSection } from 'src/common/entities/onboarding-section.entity';
import { OnboardingQuestion } from 'src/common/entities/onboarding-question.entity';
import { UserOnboardingAnswer } from 'src/common/entities/user-onboarding-answer.entity';
import { User } from 'src/common/entities/user.entity';
import { SubmitOnboardingSectionDto } from 'src/modules/onboarding/dto/onboarding.dto';
import { S3Service } from 'src/common/utils/s3.service';
import { UserDocument } from 'src/common/entities/user-document.entity';
import { dobFromAge } from 'src/common/utils/dob.util';
import { UserActivityLogsService } from 'src/modules/user-activity-logs/user-activity-logs.service';
import { UserActivityEventsEnum } from 'src/common/enums';

@Injectable()
export class OnBoardingService {
  constructor(
    @InjectModel(UserDocument)
    private userDocumentModel: typeof UserDocument,

    @InjectModel(OnboardingSection)
    private onboardingSectionModel: typeof OnboardingSection,

    private readonly userActivityLogsService: UserActivityLogsService,
    // @InjectModel(UserSummaries)
    // private userSummaryModel: typeof UserSummaries,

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

      if (savedResume?.id) {
        await this.userDocumentModel.update(
          { url: uploaded.url },
          { where: { id: savedResume.id }, transaction: t },
        );
      } else {
        await this.userDocumentModel.create(
          { user_id: userId, type: 'resume', url: uploaded.url },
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

  async validateOnboardingSubmission(dto: SubmitOnboardingSectionDto) {
    // pre-checks that do not change state
    const duplicates = await this.hasDuplicateQuestionIds(dto.answers);
    if (duplicates) throw new BadRequestException('Duplicate question ids found');

    if (!Array.isArray(dto.answers) || dto.answers.length === 0) {
      throw new BadRequestException('answers must be a non-empty array');
    }

    // allowed question ids for section
    const qRows = await this.onboardingQuestionModel.findAll({
      where: { section_id: dto.section_id, is_active: true },
      attributes: ['id', 'code'],
      raw: true,
    });
    const allowedIds = new Set(qRows.map(q => q.id));
    const codeById = new Map(qRows.map(q => [q.id, q.code as string | undefined]));

    let primaryGoal: string | null = null;
    let ageQuestionId: string | null = null;
    let bioQuestionId: string | null = null;
    let genderQuestionId: string | null = null;

    // validate and derive
    for (const item of dto.answers) {
      const qid = item?.question_id;
      if (!qid) throw new BadRequestException('Each answer must have question_id');
      if (!allowedIds.has(qid)) {
        throw new BadRequestException(`question_id ${qid} does not belong to section`);
      }
      const code = codeById.get(qid);
      if (code === 'primary_goal') primaryGoal = item?.answer?.value;
      if (code === 'age') ageQuestionId = qid;
      if (code === 'resume_linkedin_bio') bioQuestionId = qid;
      if (code === 'gender') genderQuestionId = qid;
      
    }
    return {
      primaryGoal,
      ageQuestionId,
      bioQuestionId,
      genderQuestionId,
    }
  }

  // ------------------------------------------------------------
  // submitOnboardingSection
  // Summary: first-time save for a section's answers; updates user status and DOB if age provided.
  // TX Scope:
  //  - ensure section not already submitted
  //  - validate answers vs allowed question ids + extract primary_goal/age
  //  - create UserOnboardingAnswer
  //  - update Users.onboarding_status (+ date_of_birth if age present)
  //  - compute progress and possibly mark completed
  // Return: onboarding_status after save.
  // ------------------------------------------------------------
  async submitOnboardingSection(userId: string, dto: SubmitOnboardingSectionDto) {
    
    const {
      primaryGoal,
      ageQuestionId,
      bioQuestionId,
      genderQuestionId,
    } = await this.validateOnboardingSubmission(dto);
    
    // transaction for all writes
    return this.sequelize.transaction(async (t: Transaction) => {
      // section must not already exist for this user
      const existingSection = await this.userOnboardingAnswerModel.findOne({
        where: { user_id: userId, section_id: dto.section_id },
        transaction: t,
      });
      if (existingSection) throw new BadRequestException('section is already submitted');

      // onboarding status bootstrap
      const userOnboardingStatus = await this.userModel.findOne({
        where: { id: userId },
        attributes: ['id', 'onboarding_status'],
        transaction: t,
        raw: true,
        nest: true,
      });

      if (userOnboardingStatus?.onboarding_status === 'not_started') {
        await this.userModel.update(
          { onboarding_status: 'in_progress' },
          { where: { id: userId }, transaction: t },
        );
      }

      // age -> dob update
      if (ageQuestionId) {
        const age = dto.answers.find(q => q.question_id === ageQuestionId)?.answer?.value;
        if (age !== undefined && age !== null) {
          const dob = dobFromAge(age);
          await this.userModel.update(
            { date_of_birth: dob },
            { where: { id: userId }, transaction: t },
          );
        }
      }

      // bio, linkedin update
      if (bioQuestionId) {
        const bio = dto.answers.find(q => q.question_id === bioQuestionId)?.answer?.value?.bio || null;
        const linkedin = dto.answers.find(q => q.question_id === bioQuestionId)?.answer?.value?.linkedIn || null;
        
        if (bio !== null) {
          await this.userModel.update(
            { bio },
            { where: { id: userId }, transaction: t },
          );
        }
        if (linkedin !== null) {
          await this.userModel.update(
            { linkedin_profile: linkedin },
            { where: { id: userId }, transaction: t },
          );
        }
      }

      if (genderQuestionId) {
        const gender = dto.answers.find(q => q.question_id === genderQuestionId)?.answer?.value || null;
        
        if (gender !== null) {
          await this.userModel.update(
            { gender: gender.toLowerCase() },
            { where: { id: userId }, transaction: t },
          );
        }
      }

      // create answer row
      const answerPayload: any = {
        user_id: userId,
        section_id: dto.section_id,
        answer: dto.answers,
        objective: primaryGoal ?? null,
      };
      await this.userOnboardingAnswerModel.create(answerPayload, { transaction: t });

      // activity log
      await this.userActivityLogsService.insertActivityLog(
        UserActivityEventsEnum.ONBOARDING_SUBMISSION,
        userId,
        t,
      );

      // compute progress (reads can use the same TX for consistency)
      const totalSections = await this.onboardingSectionModel.count({
        where: { is_active: true },
        transaction: t,
      });
      const userSections = await this.userOnboardingAnswerModel.count({
        where: { user_id: userId },
        transaction: t,
      });
      const progress = (userSections / Math.max(1, totalSections)) * 100;

      if (progress >= 100) {
        await this.userModel.update(
          { onboarding_status: 'completed' },
          { where: { id: userId }, transaction: t },
        );
        // activity log
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.ONBOARDING_COMPLETED,
          userId,
          t,
        );
        return { onboarding_status: 'completed' as const };
      }
      return { onboarding_status: 'in_progress' as const };
    });
  }

  // ------------------------------------------------------------
  // updateOnboardingSection
  // Summary: update an already submitted section; can update objective if primary_goal present.
  // TX Scope:
  //  - ensure section exists
  //  - validate answers vs allowed question ids
  //  - update answer/objective in UserOnboardingAnswer
  // ------------------------------------------------------------
  async updateOnboardingSection(userId: string, dto: SubmitOnboardingSectionDto) {
    
    const {
      primaryGoal,
      ageQuestionId,
      bioQuestionId,
      genderQuestionId,
    } = await this.validateOnboardingSubmission(dto);
    
    // const duplicates = await this.hasDuplicateQuestionIds(dto.answers);
    // if (duplicates) throw new BadRequestException('Duplicate question ids found');
    // if (!Array.isArray(dto.answers) || dto.answers.length === 0) {
    //   throw new BadRequestException('answers must be a non-empty array');
    // }

    // // preload allowed ids + codes
    // const qRows = await this.onboardingQuestionModel.findAll({
    //   where: { section_id: dto.section_id, is_active: true },
    //   attributes: ['id', 'code'],
    //   raw: true,
    // });
    // const allowedIds = new Set(qRows.map(q => q.id));
    // const codeById = new Map(qRows.map(q => [q.id, q.code as string | undefined]));

    // let primaryGoal: string | null = null;
    // for (const item of dto.answers) {
    //   const qid = item?.question_id;
    //   if (!qid) throw new BadRequestException('Each answer must have question_id');
    //   if (!allowedIds.has(qid))
    //     throw new BadRequestException(`question_id ${qid} does not belong to section`);
    //   const code = codeById.get(qid);
    //   if (code === 'primary_goal') primaryGoal = item?.answer?.value;
    // }

    await this.sequelize.transaction(async (t: Transaction) => {
      const existingSection = await this.userOnboardingAnswerModel.findOne({
        where: { user_id: userId, section_id: dto.section_id },
        transaction: t,
      });
      if (!existingSection) throw new BadRequestException('section is not submitted');

      const updatePayload: any = { answer: dto.answers };
      if (primaryGoal) updatePayload.objective = primaryGoal;

      // activity log
      await this.userActivityLogsService.insertActivityLog(
        UserActivityEventsEnum.ONBOARDING_UPDATE,
        userId,
        t,
      );
      await this.userOnboardingAnswerModel.update(updatePayload, {
        where: { id: existingSection.id },
        transaction: t,
      });

       // age -> dob update
      if (ageQuestionId) {
        const age = dto.answers.find(q => q.question_id === ageQuestionId)?.answer?.value;
        if (age !== undefined && age !== null) {
          const dob = dobFromAge(age);
          await this.userModel.update(
            { date_of_birth: dob },
            { where: { id: userId }, transaction: t },
          );
        }
      }

       // bio, linkedin update
      if (bioQuestionId) {
        const bio = dto.answers.find(q => q.question_id === bioQuestionId)?.answer?.value?.bio || null;
        const linkedin = dto.answers.find(q => q.question_id === bioQuestionId)?.answer?.value?.linkedIn || null;
        if (bio !== null) {
          await this.userModel.update(
            { bio },
            { where: { id: userId }, transaction: t },
          );
        }
        if (linkedin !== null) {
          await this.userModel.update(
            { linkedin_profile: linkedin },
            { where: { id: userId }, transaction: t },
          );
        }
      }

      if (genderQuestionId) {
        const gender = dto.answers.find(q => q.question_id === genderQuestionId)?.answer?.value || null;
        console.log({gender})
        
        if (gender !== null) {
          await this.userModel.update(
            { gender: gender.toLowerCase() },
            { where: { id: userId }, transaction: t },
          );
        }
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
    await this.sequelize.transaction(async (t: Transaction) => {
      await this.userOnboardingAnswerModel.destroy({ where: { user_id: userId }, transaction: t });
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
    const answerData = await this.getOnboardingAnswersData(userId);
    if (!answerData) throw new BadRequestException('Answer data not found');

    const aiServiceRequestSummaryUrl = process.env.AI_SERVICE_REQUEST_SUMMARY_URL || 'http';
    if (!aiServiceRequestSummaryUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }

    let resumeLink = '';
    const questions: any[] = [];

    // build payload from enriched answers
    for (const sec of answerData as any[]) {
      for (const q of sec.questions as any[]) {
        if (q.answer?.resume) resumeLink = q.answer?.resume;
        questions.push({ prompt: q.prompt, answer: q.answer }); // fixed "amnswer" -> "answer"
      }
    }

    try {
      const params = { user_id: userId, resume_link: resumeLink, questions };
      await axios.get(aiServiceRequestSummaryUrl, {
        params,
        headers: { 'Content-Type': 'application/json' },
      });
      await this.sequelize.transaction(async (t: Transaction) => {
        // activity log
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.AI_SUMMARY_REQUESTED,
          userId,
          t,
        );
      });

      return true;
    } catch (error: any) {
      throw new InternalServerErrorException(`Failed to fetch AI summary: ${error.message}`);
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
    const aiServiceApproveSummaryUrl = process.env.AI_SERVICE_APPROVE_SUMMARY_URL || '';
    if (!aiServiceApproveSummaryUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }
    const aiServiceRequestPersonaUrl = process.env.AI_SERVICE_REQUEST_PERSONA_URL || '';
    if (!aiServiceRequestPersonaUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }

    try {
      await axios.get(aiServiceApproveSummaryUrl, {
        params: { userId, summaryId },
        headers: { 'Content-Type': 'application/json' },
      });

      await axios.post(
        aiServiceRequestPersonaUrl,
        { userId },
        { headers: { 'Content-Type': 'application/json' } },
      );

      await this.sequelize.transaction(async (t: Transaction) => {
        // activity log
        await this.userActivityLogsService.insertActivityLog(
          UserActivityEventsEnum.AI_SUMMARY_APPROVED,
          userId,
          t,
        );
      });
      // daily_analytics increment could go here inside a TX if required
      return true;
    } catch (error: any) {
      throw new InternalServerErrorException(`Failed to approve AI summary: ${error.message}`);
    }
  }
}
