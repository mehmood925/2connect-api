import { Controller, Post, Body, UseGuards, Request, Res, HttpCode } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBody, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationService } from 'src/modules/notifications/notification.service';
import { saveFcmTokenDto } from 'src/modules/notifications/dto/notification.dto';
import { RESPONSES } from 'src/common/responses';

@Controller('notification') // Route prefix: all endpoints live under /notification
export class FcmController {
  // Inject our notification service to save tokens and send pushes
  constructor(private readonly notificationService: NotificationService) {}

  @Post('save-fcm-token') // POST /notification/save-fcm-token
  @HttpCode(200) // Return HTTP 200 on success
  @UseGuards(AuthGuard('jwt')) // Require a valid JWT (user must be logged in)
  @ApiBearerAuth() // Show bearer auth in Swagger UI
  @ApiBody({ type: saveFcmTokenDto }) // Document request body schema in Swagger
  @ApiResponse({
    // Document success response in Swagger (code + example object)
    status: RESPONSES.saveFcmTokenSucccess.code,
    description: RESPONSES.saveFcmTokenSucccess.message,
    example: RESPONSES.saveFcmTokenSucccess,
  })
  async saveFcmToken(
    @Request() req, // Access the decoded JWT payload (e.g., req.user.id)
    @Body() dto: saveFcmTokenDto, // Validated DTO with the FCM token string
    @Res({ passthrough: true }) res: Response, // NOTE: not used below; safe to remove if not needed
  ) {
    const userId = req.user.id; // Current user id from JWT
    // NOTE: consider adding `await` so the controller waits for DB write/network call to finish
    const response = this.notificationService.saveFcmToken(userId, dto.token);
    return response; // Return standard response object (fits your global interceptor shape)
  }

  @Post('send-token') // POST /notification/send-token
  @HttpCode(200) // Return HTTP 200 on success
  async sendToToken(
    // Simple body payload for ad-hoc sends (admin/internal tooling)
    @Body() body: { token: string; title: string; body: string; data?: Record<string, string> },
  ) {
    // Forward to service that wraps the push provider (FCM/OneSignal/etc.)
    return this.notificationService.sendToToken(body.token, body.title, body.body, body.data || {});
  }
}
