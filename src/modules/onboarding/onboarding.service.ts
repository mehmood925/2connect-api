import {
  BadRequestException,
  Injectable,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import axios from 'axios';
//import { CreateOnBoardingDto } from './dto/create-onboarding.dto';
//import { UpdateOnBoardingDto } from './dto/update-onboarding.dto';
import { OnboardingSection } from './entities/onboarding-section.entity';
import { OnboardingQuestion } from './entities/onboarding-question.entity';
import { UserOnboardingAnswer } from './entities/user-onboarding-answer.entity';
import { User } from '../user/entities/user.entity';
import { Role } from '../user/entities/role.entity';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { SubmitOnboardingSectionDto } from './dto/onboarding.dto';
import { S3Service } from '../../utils/s3.service';
import { UserService } from '../user/user.service';
import { Op } from 'sequelize';
import * as admin from 'firebase-admin';

@Injectable()
export class OnBoardingService {
  constructor(
    @InjectModel(OnboardingSection)
    private onboardingSectionModel: typeof OnboardingSection,
    @InjectModel(OnboardingQuestion)
    private onboardingQuestionModel: typeof OnboardingQuestion,
    @InjectModel(UserOnboardingAnswer)
    private userOnboardingAnswerModel: typeof UserOnboardingAnswer,
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(Role)
    private readonly roleModel: typeof Role,
    private userService: UserService,
    private configService: ConfigService,
    private readonly s3: S3Service,
  ) {}

  // create(createOnBoardingQuestionDto: CreateOnBoardingDto) {
  //   return 'This action adds a new onBoardingQuestion';
  // }

  // findAll() {
  //   return `This action returns all onBoardingQuestions`;
  // }

  // findOne(id: number) {
  //   return `This action returns a #${id} onBoardingQuestion`;
  // }

  // update(id: number, updateOnBoardingQuestionDto: UpdateOnBoardingDto) {
  //   return `This action updates a #${id} onBoardingQuestion`;
  // }

  // remove(id: number) {
  //   return `This action removes a #${id} onBoardingQuestion`;
  // }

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

    await this.userOnboardingAnswerModel.create(answerObject);

    const progressData: any = await this.getOnboardingProgress(userId);
    if (progressData.progress === 100) {
      await this.userModel.update({ onboarding_status: 'completed' }, { where: { id: userId } });
      return {
        onboarding_status: 'completed',
      };
    }
    return {
      onboarding_status: 'in_progress',
    };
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

    const aiServiceRequestSummaryUrl = process.env.AI_SERVICE_REQUEST_SUMMARY_URL;
    if (!aiServiceRequestSummaryUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }
    let resumeLink = 'a';
    let questions:any = [];
    answerData.forEach((obj:any)=> {
      obj.questions.forEach((object:any)=>{
        if(object.answer?.resume)
          resumeLink = object.answer?.resume;      
        questions.push({
          prompt: object.prompt,
          answer: object.amnswer,
        });
      })
    })
    try {
      // GET request with query params
      const params = { user_id: userId, resume_link: resumeLink, questions };
      console.log({params});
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
    const aiServiceApproveSummaryUrl = process.env.AI_SERVICE_APPROVE_SUMMARY_URL;
    if (!aiServiceApproveSummaryUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }
    const aiServiceRequestPersonaUrl = process.env.AI_SERVICE_REQUEST_PERSONA_URL;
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

      return true;
    } catch (error) {
      throw new InternalServerErrorException(`Failed to approve AI summary: ${error.message}`);
    }
  }

  async summaryReadyWebhook(body: any) {
    const {userId, summary} = body;
    if (!userId || !summary) throw new BadRequestException('userId and summary are required');
    console.log({body})
    // 1) Get user's FCM tokens from DB (implement this in your service/repo)
    const tokens: any = await this.userService.getFcmTokens(userId);
    console.log({tokens})
    if (!tokens?.length) {
      return { delivered: 0, failed: 0, removed: 0 };
    }

    // 2) Build the message
    // NOTE: FCM data fields must be strings → JSON.stringify the summary
    const message: admin.messaging.MulticastMessage = {
      tokens,
      notification: {
        title: 'Your AI summary is ready',
        body: 'Tap to review and approve.',
      },
      data: {
        type: 'SUMMARY_READY',
        userId,
        summary: JSON.stringify(summary),
      },
      android: { ttl: 3600 * 1000, priority: 'high' },
      apns: { headers: { 'apns-priority': '10' } },
    };

    // 3) Send multicast
    try {
      const res = await admin.messaging().sendEachForMulticast(message);

      // 4) Optionally remove invalid tokens to keep DB clean
      let invalidTokens: string[] = [];
      res.responses.forEach((r, i) => {
        if (!r.success) {
          const code = (r.error as any)?.code;
          if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token'
          ) {
            invalidTokens.push(tokens[i]);
          }
        }
      });

      if (invalidTokens.length) {
        await this.userService.removeFcmTokens(userId, invalidTokens); // <-- replace with real removal
      }

      return {
        delivered: res.successCount,
        failed: res.failureCount,
        removed: invalidTokens.length,
      };
    } catch (err: any) {
      console.log({err})
      throw new InternalServerErrorException('Failed to notify user via FCM');
    }
  }
}
