import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  Request,
  Res,
  HttpCode,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ProfileService } from 'src/modules/profile/profile.service';
import { RESPONSES } from 'src/common/responses';
import { UpdateProfileDto } from 'src/modules/profile/dto/profile.dto'

@ApiTags('Profile')
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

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
    @Res({ passthrough: true }) res: Response
  ) {
    const userId = req.user.id;
    const response = this.profileService.updateProfileData(userId, dto);
    return response;
  }

}
