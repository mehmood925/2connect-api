/**
 * WebhooksController
 * -------------------------------------------------------------
 * Purpose:
 * - Receive incoming webhooks from external AI/matching services.
 *
 * Summary:
 * - Exposes two POST endpoints:
 *   1) /webhooks/summary-ready         → handles AI summary-ready events
 *   2) /webhooks/user-matches-ready    → handles matches batch events
 * - Delegates processing to WebhooksService.
 */

import {
  Controller,
  Request,
  HttpCode,
  Post,
  Body,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { WebhooksService } from 'src/modules/webhooks/webhooks.service';
import {
  UserMatchesReadyWebhookDto,
  MatchesReadyWebhookDto,
  SummaryReadyDto,
  AiChatReadyDto,
} from 'src/modules/webhooks/dto/webhooks.dto';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  /**
   * POST /webhooks/summary-ready
   * Summary:
   * - Accepts AI summary-ready payload and forwards to service.
   * Steps:
   * - Read body → call service.summaryReadyWebhook → return result.
   */
  @Post('summary-ready')
  @HttpCode(200)
  async summaryReadyWebhook(
    @Request() _req: any,
    @Body() body: SummaryReadyDto,
    @Headers('x-api-key') apiKey?: string,
  ) {
    if (!apiKey || apiKey !== process.env.AI_SERVICE_WEBHOOK_API_KEY) {
      throw new UnauthorizedException('Invalid API key');
    }

    const response = await this.webhooksService.summaryReadyWebhook(body);
    return response;
  }

  /**
   * POST /webhooks/user-matches-ready
   * Summary:
   * - Accepts user-matches batch payload and forwards to service.
   * Steps:
   * - Read body → call service.userMatchesReadyWebhook → return result.
   */
  @Post('user-matches-ready')
  @HttpCode(200)
  async userMatchesReadyWebhook(
    @Request() _req: any,
    @Body() body: UserMatchesReadyWebhookDto,
    @Headers('x-api-key') apiKey?: string,
  ) {
    if (!apiKey || apiKey !== process.env.AI_SERVICE_WEBHOOK_API_KEY) {
      throw new UnauthorizedException('Invalid API key');
    }

    const response = await this.webhooksService.userMatchesReadyWebhook(body);
    return response;
  }

  /**
   * POST /webhooks/user-matches-ready
   * Summary:
   * - Accepts user-matches batch payload and forwards to service.
   * Steps:
   * - Read body → call service.userMatchesReadyWebhook → return result.
   */
  @Post('matches-ready')
  @HttpCode(200)
  async matchesReadyWebhook(
    @Request() _req: any,
    @Body() body: MatchesReadyWebhookDto,
    @Headers('x-api-key') apiKey?: string,
  ) {
    if (!apiKey || apiKey !== process.env.AI_SERVICE_WEBHOOK_API_KEY) {
      throw new UnauthorizedException('Invalid API key');
    }

    const response = await this.webhooksService.matchesReadyWebhook(body);
    return response;
  }


  /**
   * POST /webhooks/ai-chat-ready
   * Summary:
   * - Accepts AI-to-AI chat payload and forwards to service.
   * Steps:
   * - Check x-api-key → verify against env.
   * - Read body → call service.aiChatReadyWebhook → return result.
   */
  @Post('ai-chat-ready')
  @HttpCode(200)
  async aiChatReadyWebhook(
    @Request() _req: any,
    @Body() body: AiChatReadyDto,
    @Headers('x-api-key') apiKey?: string,
  ) {
    // 0) simple shared-secret check (public endpoint hardening)
    if (!apiKey || apiKey !== process.env.AI_SERVICE_WEBHOOK_API_KEY) {
      throw new UnauthorizedException('Invalid API key');
    }

    // 1) forward to service (service already validates content and runs tx)
    const response = await this.webhooksService.aiChatReadyWebhook(body);

    // 2) return unified shape
    return response;
  }
}
