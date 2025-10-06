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
} from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { UserMatchesReadyWebhookDto } from './dto/webhooks.dto';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('summary-ready')
  @HttpCode(200)
  async summaryReadyWebhook(
    @Request() req,
    @Body() body: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const response = this.webhooksService.summaryReadyWebhook(body);
    return response;
  }

  @Post('user-matches-ready')
  @HttpCode(200)
  async userMatchesReadyWebhook(
    @Request() req,
    @Body() body: UserMatchesReadyWebhookDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const response = this.webhooksService.userMatchesReadyWebhook(body);
    return response;
  }
}
