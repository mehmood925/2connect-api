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
import {
  ApiTags,
  ApiConsumes,
  ApiBody,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import * as multer from 'multer';
import type { Express, Response } from 'express';
import { OnBoardingService } from 'src/modules/onboarding/onboarding.service';
import { RESPONSES } from 'src/common/responses';
import { SubmitOnboardingSectionDto } from 'src/modules/onboarding/dto/onboarding.dto';

// Allowed file types for resume upload
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
// Max file size: 5 MB
const MAX_BYTES = 5 * 1024 * 1024;

@ApiTags('Onboarding')
@Controller('onboarding')
export class OnBoardingController {
  constructor(private readonly onBoardingService: OnBoardingService) {}

  // GET /onboarding/sections → All onboarding sections
  @Get('sections')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingSections.code,
    description: RESPONSES.onboardingSections.message,
    example: RESPONSES.onboardingSections,
  })
  async getOnboardingSectionsData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const response = await this.onBoardingService.getOnboardingSectionsData();
    return response;
  }

  // GET /onboarding/questions/:id → Questions for a section
  @Get('questions/:id')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiParam({
    name: 'id',
    description: 'Onboarding section ID',
    required: true,
    schema: { type: 'string', format: 'uuid' },
    example: 'ea520469-be47-48dd-9718-5ae43d5a39bf',
  })
  @ApiResponse({
    status: RESPONSES.onboardingQuestions.code,
    description: RESPONSES.onboardingQuestions.message,
    example: RESPONSES.onboardingQuestions,
  })
  async getOnboardingQuestionsData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const sectionId = req.params.id;
    const response = await this.onBoardingService.getOnboardingQuestionsData(sectionId);
    return response;
  }

  // POST /onboarding/upload-resume → Upload resume and return storage info
  @Post('upload-resume')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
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
  @ApiBody({
    description: 'Upload a resume file. Returns a URL',
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Upload successful',
    schema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          example: 'https://bucket.s3.ap-south-1.amazonaws.com/users/USER_ID/resumes/uuid-file.pdf',
        },
        key: { type: 'string', example: 'users/USER_ID/resumes/uuid-file.pdf' },
        size: { type: 'number', example: 234567 },
        contentType: { type: 'string', example: 'application/pdf' },
      },
    },
  })
  async uploadResume(@UploadedFile() file: Express.Multer.File, @Request() req: any) {
    // Validate required file and size
    if (!file) throw new BadRequestException('File is required');
    if (file.size > MAX_BYTES) throw new BadRequestException('File too large (max 5 MB)');

    const userId = req?.user?.id as string | undefined;
    const response = await this.onBoardingService.uploadResume(file, userId);
    return response;
  }

  // POST /onboarding/submit-section → Save answers for a section
  @Post('submit-section')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiBody({ type: SubmitOnboardingSectionDto })
  @ApiResponse({
    status: RESPONSES.submitOnboardingSectionSuccess.code,
    description: RESPONSES.submitOnboardingSectionSuccess.message,
    example: RESPONSES.submitOnboardingSectionSuccess,
  })
  @ApiResponse({
    status: RESPONSES.submitOnboardingSectionAlreadySubmitted.code,
    description: RESPONSES.submitOnboardingSectionAlreadySubmitted.message,
    example: RESPONSES.submitOnboardingSectionAlreadySubmitted,
  })
  async submitOnboardingSection(
    @Request() req,
    @Body() dto: SubmitOnboardingSectionDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = await this.onBoardingService.submitOnboardingSection(userId, dto);
    return response;
  }

  // POST /onboarding/reset-data → Remove all onboarding answers
  @Post('reset-data')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.resetOnoboardingDataSuccess.code,
    description: RESPONSES.resetOnoboardingDataSuccess.message,
    example: RESPONSES.resetOnoboardingDataSuccess,
  })
  async resetOnboardingData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.resetOnboardingData(userId);
    return response;
  }

  // POST /onboarding/update-section → Update answers for a section
  @Post('update-section')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiBody({ type: SubmitOnboardingSectionDto })
  @ApiResponse({
    status: RESPONSES.updateOnboardingSectionSuccess.code,
    description: RESPONSES.updateOnboardingSectionSuccess.message,
    example: RESPONSES.updateOnboardingSectionSuccess,
  })
  async updateOnboardingSection(
    @Request() req,
    @Body() dto: SubmitOnboardingSectionDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = await this.onBoardingService.updateOnboardingSection(userId, dto);
    return response;
  }

  // GET /onboarding/progress → Overall onboarding progress
  @Get('progress')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingProgress.code,
    description: RESPONSES.onboardingProgress.message,
    example: RESPONSES.onboardingProgress,
  })
  async getOnboardingProgress(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.getOnboardingProgress(userId);
    return response;
  }

  // GET /onboarding/answers → All saved answers for the user
  @Get('answers')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingAnswers.code,
    description: RESPONSES.onboardingAnswers.message,
    example: RESPONSES.onboardingAnswers,
  })
  async getOnboardingAnswersData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.getOnboardingAnswersData(userId);
    return response;
  }

  // POST /onboarding/request-ai-summary → Trigger AI draft profile summary
  @Post('request-ai-summary')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.requestAiSummarySucccess.code,
    description: RESPONSES.requestAiSummarySucccess.message,
    example: RESPONSES.requestAiSummarySucccess,
  })
  async requestAiSummary(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.onBoardingService.requestAiSummary(userId);
    return response;
  }

  // POST /onboarding/approve-ai-summary/:id → Approve a draft summary
  @Post('approve-ai-summary/:id')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.approveAiSummarySucccess.code,
    description: RESPONSES.approveAiSummarySucccess.message,
    example: RESPONSES.approveAiSummarySucccess,
  })
  async approveAiSummary(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const summaryId = req.params.id;
    const response = await this.onBoardingService.approveAiSummary(userId, summaryId);
    return response;
  }
}
