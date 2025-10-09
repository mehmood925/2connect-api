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

import { Controller, Request, HttpCode, Post, Body } from '@nestjs/common';
import { WebhooksService } from 'src/modules/webhooks/webhooks.service';
import { UserMatchesReadyWebhookDto } from 'src/modules/webhooks/dto/webhooks.dto';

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
  async summaryReadyWebhook(@Request() _req: any, @Body() body: any) {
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
  async userMatchesReadyWebhook(@Request() _req: any, @Body() body: UserMatchesReadyWebhookDto) {
    const response = await this.webhooksService.userMatchesReadyWebhook(body);
    return response;
  }
}
