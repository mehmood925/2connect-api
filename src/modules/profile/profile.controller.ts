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
import { ProfileService } from 'src/modules/profile/profile.service';
import { RESPONSES } from 'src/common/responses';
import { UpdateProfileDto, UpdateAvatarDto } from 'src/modules/profile/dto/profile.dto';
import { S3Service } from 'src/common/utils/s3.service';

// Allowed types: jpg, jpeg, png
const ALLOWED_MIME = new Set<string>([
  'image/jpeg', // covers .jpg and .jpeg
  'image/png',
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

@ApiTags('Profile')
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService,
    private readonly s3: S3Service
  ) {}

  @Get('get-profile')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.myProfileSuccess.code,
    description: RESPONSES.myProfileSuccess.message,
    example: RESPONSES.myProfileSuccess,
  })
  async getProfileData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = this.profileService.getProfileData(userId);
    return response;
  }

  @Get('stream-file')
  async stream(@Query('url') url: string, @Res() res: any) {
    if (!url) throw new BadRequestException('Missing url');
    // inline=true for images; pass inline=false to force download (resumes)
    await this.s3.streamToResponseByUrl(res, url, { inline: true });
  }

  @Patch('update-profile')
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
    @Body() dto: UpdateProfileDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = this.profileService.updateProfileData(userId, dto);
    return response;
  }

  @Post('upload-avatar')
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
          return cb(new BadRequestException('Only JPG, JPEG and PNG files are allowed'), false);
        }
        cb(null, true);
      },
    }),
  )
  @ApiBody({
    description: 'Upload Avatar. Returns a URL',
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
          example: 'https://bucket.s3.ap-south-1.amazonaws.com/users/USER_ID/avatar/uuid-file.pdf',
        },
        key: { type: 'string', example: 'users/USER_ID/avatar/uuid-file.pdf' },
        size: { type: 'number', example: 234567 },
        contentType: { type: 'string', example: 'application/pdf' },
      },
    },
  })
  async uploadResume(@UploadedFile() file: Express.Multer.File, @Request() req: any) {
    if (!file) throw new BadRequestException('File is required');
    if (file.size > MAX_BYTES) throw new BadRequestException('File too large (max 5 MB)');
    const userId = req?.user?.id as string | undefined;
    const response = await this.profileService.uploadAvatar(file, userId);
    return response;
  }

  @Patch('update-avatar')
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
    @Body() dto: UpdateAvatarDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = this.profileService.updateProfileAvatar(userId, dto);
    return response;
  }

  @Delete('delete-avatar')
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
    @Query('url') url: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = this.profileService.deleteProfileAvatar(url, userId);
    return response;
  }

  @Get('get-summary')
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
    const response = this.profileService.getSummary(userId);
    return response;
  }
}
