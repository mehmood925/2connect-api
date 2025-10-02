import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Res,
  HttpCode,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBody, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationService } from 'src/modules/notifications/notification.service';
import { saveFcmTokenDto } from 'src/modules/notifications/dto/notification.dto';
import { RESPONSES } from 'src/common/responses';

@Controller('notification')
export class FcmController {
  constructor(private readonly notificationService: NotificationService) {}

  @Post('save-fcm-token')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiBody({ type: saveFcmTokenDto })
  @ApiResponse({
    status: RESPONSES.saveFcmTokenSucccess.code,
    description: RESPONSES.saveFcmTokenSucccess.message,
    example: RESPONSES.saveFcmTokenSucccess,
  })
  async saveFcmToken(
    @Request() req,
    @Body() dto: saveFcmTokenDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const response = this.notificationService.saveFcmToken(userId, dto.token);
    return response;
  }

  @Post('send-token')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async sendToToken(@Body() body: { token: string; title: string; body: string; data?: Record<string,string> }) {
    return this.notificationService.sendToToken(body.token, body.title, body.body, body.data || {});
  }
}
