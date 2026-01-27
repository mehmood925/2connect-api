/**
 * OnBoardingController
 * --------------------
 * Purpose:
 *   Secure, user-scoped endpoints that drive the full onboarding journey.
 *
 * Delivers:
 *   • Structure: sections → questions → answers → progress
 *   • Files: strict resume upload (type/size guarded, memory buffer)
 *   • AI: request and approve profile summaries
 *   • Auth: every action bound to the authenticated user (JWT)
 *
 * Contract:
 *   Clean 200 responses with documented Swagger schemas for easy client integration.
 */

import {
  Controller,
  UseGuards,
  Request,
  Res,
  HttpCode,
  Get,
  Post,
  Body,
  UseInterceptors,
  BadRequestException,
  UploadedFile,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import * as multer from 'multer';
import type { Express, Response } from 'express';
import { OnBoardingService } from 'src/modules/onboarding/onboarding.service';
import { SubmitOnboardingQuestionDto } from 'src/modules/onboarding/dto/onboarding.dto';

// Allowed file types for resume upload
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
// Max file size: 5 MB
const MAX_BYTES = 5 * 1024 * 1024;

@Controller('onboarding')
export class OnBoardingController {
  constructor(private readonly onBoardingService: OnBoardingService) {}

  @Get('question')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async getNextOnboardingQuestion(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req?.user?.id as string;
    const response = await this.onBoardingService.getNextOnboardingQuestion(userId);
    return response;
  }

  @Post('upload-resume')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: { fileSize: MAX_BYTES },
      fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIME.has(file.mimetype)) {
          return cb(new BadRequestException('Only PDF or DOC/DOCX files are allowed'), false);
        }
        cb(null, true);
      },
    }),
  )
  async uploadResume(@UploadedFile() file: Express.Multer.File, @Request() req: any) {
    // Validate required file and size
    if (!file) throw new BadRequestException('File is required');
    if (file.size > MAX_BYTES) throw new BadRequestException('File too large (max 5 MB)');

    const userId = req?.user?.id as string | undefined;
    const response = await this.onBoardingService.uploadResume(file, userId);
    return response;
  }

  @Post('submit-question')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async submitOnboardingQuestion(
    @Request() req,
    @Body() dto: SubmitOnboardingQuestionDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const submitResponse = await this.onBoardingService.submitOnboardingQuestion(userId, dto);
    if (submitResponse.fallback) {
      return {
        submitResponse: {
          user_response: submitResponse.user_response,
          user_input_response: submitResponse.user_input_response,
          is_answer_accepted: false,
        },
        nextQuestion: submitResponse.nextQuestion,
      };
    }
    const userResponse = await this.onBoardingService.getUserResponseByQuestionId(
      userId,
      dto.question_id,
    );
    const nextQuestion = await this.onBoardingService.getNextOnboardingQuestion(userId);
    return {
      submitResponse: {
        onboarding_status: submitResponse.onboarding_status,
        user_response: submitResponse.user_response,
        user_input_response: submitResponse.user_input_response,
        answer_id: userResponse,
        is_answer_accepted: true,
      },
      nextQuestion,
    };
  }

  @Post('reset-data')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async resetOnboardingData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.resetOnboardingData(userId);
    return response;
  }

  @Post('update-question')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async updateOnboardingQuestion(
    @Request() req,
    @Body() dto: SubmitOnboardingQuestionDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const submitUpdateddResponse: any = await this.onBoardingService.updateOnboardingQuestion(
      userId,
      dto,
    );
    if (submitUpdateddResponse.fallback) {
      return {
        submitResponse: {
          user_response: submitUpdateddResponse.user_response,
          user_input_response: submitUpdateddResponse.user_input_response,
          is_answer_accepted: false,
        },
        nextQuestion: submitUpdateddResponse.nextQuestion,
      };
    }
    const userResponse = await this.onBoardingService.getUserResponseByQuestionId(
      userId,
      dto.question_id,
    );
    const nextQuestion = await this.onBoardingService.getNextOnboardingQuestion(userId);
    return {
      submitResponse: {
        user_response: submitUpdateddResponse.user_response,
        user_input_response: submitUpdateddResponse.user_input_response,
        answer_id: userResponse,
        is_answer_accepted: true,
      },
      nextQuestion,
    };
  }

  @Get('progress')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async getOnboardingProgress(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.getOnboardingProgress(userId);
    return response;
  }

  @Get('answers')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async getOnboardingAnswersData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.getOnboardingAnswersData(userId);
    return response;
  }

  @Post('request-ai-summary')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async requestAiSummary(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.requestAiSummary(userId);
    return response;
  }

  @Post('approve-ai-summary/:id')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  async approveAiSummary(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const summaryId = req.params.id;
    const response = await this.onBoardingService.approveAiSummary(userId, summaryId);
    return response;
  }

  @Post('script')
  @HttpCode(200)
  async script(@Request() req, @Res({ passthrough: true }) res: Response) {
    const response = await this.onBoardingService.script({});
    return response;
  }
}
