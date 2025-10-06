import {
  BadRequestException,
  Injectable,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import axios from 'axios';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { Op } from 'sequelize';
import { OnboardingSection } from 'src/common/entities/onboarding-section.entity';
import { OnboardingQuestion } from 'src/common/entities/onboarding-question.entity';
import { UserOnboardingAnswer } from 'src/common/entities/user-onboarding-answer.entity';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { Role } from 'src/common/entities/role.entity';
import { SubmitOnboardingSectionDto } from 'src/modules/onboarding/dto/onboarding.dto';
import { S3Service } from 'src/common/utils/s3.service';
import { UserService } from 'src/modules/user/user.service';
import { NotificationService } from 'src/modules/notifications/notification.service';
import { UserDocument } from 'src/common/entities/user-document.entity';
import { dobFromAge } from 'src/common/utils/dob.util';
// type SummaryReadyBody = {
//   userId: string;
//   summary: unknown; // any JSON-serializable payload
// };
const FCM_DATA_BUDGET_BYTES = 3500; // keep data payload safely under 4KB

@Injectable()
export class OnBoardingService {
  constructor(
    @InjectModel(UserDocument)
    private userDocumentModel: typeof UserDocument,
    @InjectModel(OnboardingSection)
    private onboardingSectionModel: typeof OnboardingSection,
    @InjectModel(UserSummaries)
    private userSummaryModel: typeof UserSummaries,
    @InjectModel(OnboardingQuestion)
    private onboardingQuestionModel: typeof OnboardingQuestion,
    @InjectModel(UserOnboardingAnswer)
    private userOnboardingAnswerModel: typeof UserOnboardingAnswer,
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(Role)
    private readonly roleModel: typeof Role,
    private userService: UserService,
    private notificationService: NotificationService,
    private configService: ConfigService,
    private readonly s3: S3Service,
  ) {}

  async getOnboardingSectionsData() {
    const sections: any = await this.onboardingSectionModel.findAll({
      where: {
        is_active: true,
      },
      attributes: ['id', 'title', 'code', 'description', 'display_order'],
      order: [['display_order', 'ASC']],
      raw: true,
      nest: true,
    });
    if (!sections) throw new NotFoundException('No sections data found');
    return sections;
  }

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

  async uploadResume(file: Express.Multer.File, userId?: string) {
    const keyPrefix = userId
      ? `2connect/users/resumes/${userId}/`
      : `2connect/users/resumes/userId/`;
    const uploaded = await this.s3.uploadBuffer({
      buffer: file.buffer,
      contentType: file.mimetype,
      originalName: file.originalname,
      keyPrefix,
    });
    const savedResume = await this.userDocumentModel.findOne({
      where: {
        user_id: userId,
      },
      attributes: ['url'],
      raw: true,
      nest: true,
    });
    if (savedResume?.url) {
      this.userDocumentModel.update({ url: uploaded.url }, { where: { user_id: userId } });
    } else {
      await this.userDocumentModel.create({
        user_id: userId,
        type: 'resume',
        url: uploaded.url,
      });
    }

    return {
      url: uploaded.url,
      key: uploaded.key,
      size: file.size,
      contentType: file.mimetype,
    };
  }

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

  async submitOnboardingSection(userId: string, dto: SubmitOnboardingSectionDto) {
    /* check if section is already submitted */
    const existingSection = await this.userOnboardingAnswerModel.findOne({
      where: { user_id: userId, section_id: dto.section_id },
    });
    if (existingSection) throw new BadRequestException('section is already submitted');

    /* check for duplicated question ids */
    const duplicates = await this.hasDuplicateQuestionIds(dto.answers);
    if (duplicates) throw new BadRequestException('Duplicate question ids found');

    /* Fetch allowed question ids for this section once */
    const qRows = await this.onboardingQuestionModel.findAll({
      where: { section_id: dto.section_id, is_active: true },
      attributes: ['id'],
      raw: true,
    });
    const allowedIds = new Set(qRows.map(q => q.id));
    if (!Array.isArray(dto.answers) || dto.answers.length === 0) {
      throw new BadRequestException('answers must be a non-empty array');
    }
    let primaryGoal: any = null;
    /* Validate questions */
    let ageQuestionId: any = null;
    for (const item of dto.answers) {
      if (!item?.question_id) throw new BadRequestException('Each answer must have question_id');

      if (!allowedIds.has(item.question_id)) {
        throw new BadRequestException(`question_id ${item.question_id} does not belong to section`);
      }
      /* check if question code is some specific to objective. if yes, add the objective in answer. */
      const question: any = await this.onboardingQuestionModel.findOne({
        where: { id: item.question_id },
        attributes: ['code'],
        raw: true,
        nest: true,
      });
      if (question.code === 'primary_goal') {
        primaryGoal = item.answer.value;
      }
      if (question.code === 'age') {
        console.log('it is age question');
        ageQuestionId = item.question_id;
        console.log({ ageQuestionId });
      }
    }

    /* check if section is already submitted */
    const userOnboardingStatus = await this.userModel.findOne({
      where: { id: userId },
      attributes: ['id', 'onboarding_status'],
      raw: true,
      nest: true,
    });

    if (userOnboardingStatus?.onboarding_status === 'not_started') {
      await this.userModel.update({ onboarding_status: 'in_progress' }, { where: { id: userId } });
    }

    let answerObject = {
      user_id: userId,
      section_id: dto.section_id,
      answer: dto.answers,
      objective: null,
    };
    if (primaryGoal) {
      answerObject.objective = primaryGoal;
    }
    if (ageQuestionId) {
      const age = dto.answers.find(q => q.question_id === ageQuestionId)?.answer.value;
      const dob = dobFromAge(age);
      await this.userModel.update({ date_of_birth: dob }, { where: { id: userId } });
    }
    await this.userOnboardingAnswerModel.create(answerObject);

    const progressData: any = await this.getOnboardingProgress(userId);
    if (progressData.progress === 100) {
      await this.userModel.update({ onboarding_status: 'completed' }, { where: { id: userId } });
      // add count in daily_analytics
      return {
        onboarding_status: 'completed',
      };
    }
    return {
      onboarding_status: 'in_progress',
    };
  }

  async resetOnboardingData(userId: string) {
    /* check if section is already submitted */
   await this.userOnboardingAnswerModel.destroy({
      where: { user_id: userId},
    });
    
    return true;
  }
  
  async getOnboardingProgress(userId: string) {
    const totalSections = await this.onboardingSectionModel.count({
      where: { is_active: true },
    });
    const userSections = await this.userOnboardingAnswerModel.count({
      where: { user_id: userId },
    });

    const progress = (userSections / totalSections) * 100;

    return {
      progress,
    };
  }

  async updateOnboardingSection(userId: string, dto: SubmitOnboardingSectionDto) {
    /* check if section is already submitted */
    const existingSection = await this.userOnboardingAnswerModel.findOne({
      where: { user_id: userId, section_id: dto.section_id },
    });
    if (!existingSection) throw new BadRequestException('section is not submitted');

    const duplicates = await this.hasDuplicateQuestionIds(dto.answers);
    if (duplicates) throw new BadRequestException('Duplicate question ids found');
    /* Fetch allowed question ids for this section once */
    const qRows = await this.onboardingQuestionModel.findAll({
      where: { section_id: dto.section_id, is_active: true },
      attributes: ['id'],
      raw: true,
    });
    const allowedIds = new Set(qRows.map(q => q.id));
    if (!Array.isArray(dto.answers) || dto.answers.length === 0) {
      throw new BadRequestException('answers must be a non-empty array');
    }
    let primaryGoal: any = null;

    /* Validate questions */
    for (const item of dto.answers) {
      if (!item?.question_id) throw new BadRequestException('Each answer must have question_id');

      if (!allowedIds.has(item.question_id)) {
        throw new BadRequestException(`question_id ${item.question_id} does not belong to section`);
      }

      /* check if question code is some specific to objective. if yes, add the objective in answer. */
      const question: any = await this.onboardingQuestionModel.findOne({
        where: { id: item.question_id },
        attributes: ['code'],
        raw: true,
        nest: true,
      });
      if (question.code === 'primary_goal') {
        primaryGoal = item.answer.value;
      }
    }

    let answerObject: any = {
      answer: dto.answers,
    };
    if (primaryGoal) {
      answerObject.objective = primaryGoal;
    }
    await this.userOnboardingAnswerModel.update(
      { ...answerObject },
      { where: { id: existingSection.id } },
    );
    return true;
  }

  async getOnboardingAnswersData(userId: string) {
    // 1) User’s submitted sections (each row holds an array of answers)
    const rows = await this.userOnboardingAnswerModel.findAll({
      where: { user_id: userId },
      attributes: ['section_id', 'answer'],
      order: [['id', 'ASC']],
      raw: true,
    });
    if (!rows.length) return [];

    // 2) Bulk-load needed sections and questions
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

    // 3) Quick lookup maps
    const sectionMap = new Map(sections.map(s => [s.id, s]));
    const questionMap = new Map(questions.map(q => [q.id, q]));
    const getValue = (ans: any) =>
      ans && typeof ans === 'object' && 'value' in ans ? ans.value : ans;

    // 4) Build clean response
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
            display_order: q?.display_order ?? null,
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

  async requestAiSummary(userId: string) {
    const answerData = await this.getOnboardingAnswersData(userId);
    if (!answerData) throw new BadRequestException('Answer data not found');

    const aiServiceRequestSummaryUrl = process.env.AI_SERVICE_REQUEST_SUMMARY_URL || 'http';
    if (!aiServiceRequestSummaryUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }
    let resumeLink = 'a';
    let questions: any = [];
    answerData.forEach((obj: any) => {
      obj.questions.forEach((object: any) => {
        if (object.answer?.resume) resumeLink = object.answer?.resume;
        questions.push({
          prompt: object.prompt,
          answer: object.amnswer,
        });
      });
    });
    try {
      // GET request with query params
      const params = { user_id: userId, resume_link: resumeLink, questions };
      console.log({ params });
      const aiResponse = await axios.get(aiServiceRequestSummaryUrl, {
        params,
        headers: {
          'Content-Type': 'application/json',
        },
      });

      return true;
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch AI summary: ${error.message}`);
    }
  }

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
      // GET request with query params
      const params = { userId, summaryId };
      const aiResponse = await axios.get(aiServiceApproveSummaryUrl, {
        params,
        headers: {
          'Content-Type': 'application/json',
        },
      });

      await axios.post(
        aiServiceRequestPersonaUrl,
        {
          userId, // body
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
      // add count in daily_analytics (personas)
      return true;
    } catch (error) {
      throw new InternalServerErrorException(`Failed to approve AI summary: ${error.message}`);
    }
  }

  // async summaryReadyWebhook(body: SummaryReadyBody) {
  //   const { userId, summary } = body || ({} as SummaryReadyBody);
  //   if (!userId || summary === undefined || summary === null) {
  //     throw new BadRequestException('userId and summary are required');
  //   }

  //   // 1) Persist summary (versioned)
  //   const latest: any = await this.userSummaryModel.findOne({
  //     where: { user_id: userId },
  //     attributes: ['version'],
  //     order: [['version', 'DESC']],
  //     raw: true,
  //     nest: true,
  //   });

  //   const version = (latest?.version ?? 0) + 1;

  //   let summaryStr = JSON.stringify(summary ?? {});

  //   await this.userSummaryModel.create({
  //     user_id: userId,
  //     summary: summaryStr, // tip: store as JSONB later to avoid stringify
  //     status: 'draft',
  //     version,
  //   });
  //   // add count in daily_analytics (summaries)

  //   // 2) Prepare FCM data payload
  //   const data: Record<string, string> = {
  //     type: 'SUMMARY_READY',
  //     userId: String(userId),
  //     version: String(version),
  //     summary: summaryStr,
  //   };

  //   // 3) Send FCM to all user tokens (if any)
  //   const tokens: any = await this.notificationService.getFcmTokens(userId);

  //   if (Array.isArray(tokens) && tokens.length > 0) {
  //     await this.notificationService.sendToUser(
  //       String(userId),
  //       tokens,
  //       'Your AI summary is ready',
  //       'Tap to review and approve.',
  //       data,
  //     );
  //   } else {
  //     console.log(`No FCM tokens found for user ${userId}`);
  //   }

  //   return true;
  // }
}
