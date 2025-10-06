import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Query,
  Body,
  UseGuards,
  Request,
  Res,
  HttpCode,
  UseInterceptors,
  BadRequestException,
  UploadedFile,
} from '@nestjs/common';
import * as multer from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiResponse, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import type { Response, Express } from 'express'; // NOTE: Response & Express types are used below
import { ProfileService } from 'src/modules/profile/profile.service';
import { RESPONSES } from 'src/common/responses';
import { UpdateProfileDto, UpdateAvatarDto } from 'src/modules/profile/dto/profile.dto';
import { S3Service } from 'src/common/utils/s3.service';

// Allowed image types for avatar upload
const ALLOWED_MIME = new Set<string>([
  'image/jpeg', // covers .jpg and .jpeg
  'image/png',
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

@ApiTags('Profile') // Swagger group
@Controller('profile') // Route prefix: /profile
export class ProfileController {
  // Inject ProfileService and S3Service
  constructor(private readonly profileService: ProfileService, private readonly s3: S3Service) {}

  @Get('get-profile') // GET /profile/get-profile
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt')) // Require JWT
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.myProfileSuccess.code,
    description: RESPONSES.myProfileSuccess.message,
    example: RESPONSES.myProfileSuccess,
  })
  async getProfileData(@Request() req, @Res({ passthrough: true }) res: Response) {
    // NOTE: @Res is not used; safe to remove if not setting headers/cookies
    const userId = req.user.id;
    // NOTE: add await so controller waits for service call to finish
    const response = await this.profileService.getProfileData(userId);
    return response;
  }

  @Get('stream-file') // GET /profile/stream-file?url=...
  async stream(@Query('url') url: string, @Res() res: Response) {
    if (!url) throw new BadRequestException('Missing url');
    // Inline = true to preview in browser; set inline=false to force download
    await this.s3.streamToResponseByUrl(res, url, { inline: true });
  }

  @Patch('update-profile') // PATCH /profile/update-profile
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.updateProfileSuccess.code,
    description: RESPONSES.updateProfileSuccess.message,
    example: RESPONSES.updateProfileSuccess,
  })
  async updateProfileData(
    @Request() req,
    @Body() dto: UpdateProfileDto, // Validated DTO for profile fields
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    // NOTE: add await so errors bubble correctly
    const response = await this.profileService.updateProfileData(userId, dto);
    return response;
  }

  @Post('upload-avatar') // POST /profile/upload-avatar
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data') // Swagger: file upload
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(), // Keep file in memory buffer
      limits: { fileSize: MAX_BYTES }, // Enforce 5 MB limit
      fileFilter: (req, file, cb) => {
        // Accept only images defined in ALLOWED_MIME
        if (!ALLOWED_MIME.has(file.mimetype)) {
          return cb(new BadRequestException('Only JPG, JPEG and PNG files are allowed'), false);
        }
        cb(null, true);
      },
    }),
  )
  @ApiBody({
    description: 'Upload avatar image. Returns a URL',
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
          example: 'https://bucket.s3.ap-south-1.amazonaws.com/users/USER_ID/avatar/uuid-file.png',
        },
        key: { type: 'string', example: 'users/USER_ID/avatar/uuid-file.png' },
        size: { type: 'number', example: 234567 },
        contentType: { type: 'string', example: 'image/png' },
      },
    },
  })
  // NOTE: method name says "resume" but endpoint is "upload-avatar" → rename for clarity
  async uploadAvatar(@UploadedFile() file: Express.Multer.File, @Request() req: any) {
    // Controller-level validation for presence and size
    if (!file) throw new BadRequestException('File is required');
    if (file.size > MAX_BYTES) throw new BadRequestException('File too large (max 5 MB)');

    const userId = req?.user?.id as string | undefined; // Current user from JWT
    // Forward to service for storage (e.g., S3) and metadata response
    const response = await this.profileService.uploadAvatar(file, userId);
    return response;
  }

  @Patch('update-avatar') // PATCH /profile/update-avatar
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.updateProfileSuccess.code,
    description: RESPONSES.updateProfileSuccess.message,
    example: RESPONSES.updateProfileSuccess,
  })
  async updateProfileAvatar(
    @Request() req,
    @Body() dto: UpdateAvatarDto, // e.g., { url: '...', crop: {...} }
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = await this.profileService.updateProfileAvatar(userId, dto);
    return response;
  }

  @Delete('delete-avatar') // DELETE /profile/delete-avatar?url=...
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.deleteProfileAvatarSuccess.code,
    description: RESPONSES.deleteProfileAvatarSuccess.message,
    example: RESPONSES.deleteProfileAvatarSuccess,
  })
  async deleteProfileAvatar(
    @Request() req,
    @Query('url') url: string, // Avatar URL to delete
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = await this.profileService.deleteProfileAvatar(url, userId);
    return response;
  }

  @Get('get-summary') // GET /profile/get-summary
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.getLatestSummarySuccess.code,
    description: RESPONSES.getLatestSummarySuccess.message,
    example: RESPONSES.getLatestSummarySuccess,
  })
  async getSummary(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.profileService.getSummary(userId);
    return response;
  }
}
