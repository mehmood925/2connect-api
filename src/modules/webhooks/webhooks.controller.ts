import {
  Controller,
  UseGuards,
  Request,
  Res,
  HttpCode,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseInterceptors,
  BadRequestException,
  UploadedFile,
  Headers, // NOTE: useful if you verify webhook signatures (e.g., 'x-signature')
} from '@nestjs/common';
import type { Response } from 'express'; // NOTE: Response is used below
import { WebhooksService } from './webhooks.service';
import { UserMatchesReadyWebhookDto } from './dto/webhooks.dto';

@Controller('webhooks') // Route prefix for all incoming webhooks
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('summary-ready') // POST /webhooks/summary-ready
  @HttpCode(200) // Always return 200 on accepted processing
  async summaryReadyWebhook(
    @Request() req, // Raw request (may be needed if you validate signatures on raw body)
    @Body() body: any, // Payload from AI service: summary metadata
    @Res({ passthrough: true }) res: Response, // NOTE: not used; safe to remove
    // @Headers('x-signature') signature?: string, // NOTE: enable if you add HMAC verification
  ) {
    // NOTE: add signature verification here (HMAC or public-key) before processing
    // NOTE: add `await` so processing completes (and errors are caught by your global filter)
    const response = await this.webhooksService.summaryReadyWebhook(body);
    return response; // Return your standard envelope/object
  }

  @Post('user-matches-ready') // POST /webhooks/user-matches-ready
  @HttpCode(200)
  async userMatchesReadyWebhook(
    @Request() req, // Keep if you need IP allowlist or raw body
    @Body() body: UserMatchesReadyWebhookDto, // Validated DTO for matches batch payload
    @Res({ passthrough: true }) res: Response, // NOTE: not used; safe to remove
    // @Headers('x-signature') signature?: string, // NOTE: enable if you add HMAC verification
  ) {
    // NOTE: verify signature / timestamp / replay protection before processing
    // NOTE: add `await` so async work finishes before sending 200
    const response = await this.webhooksService.userMatchesReadyWebhook(body);
    return response;
  }
}
