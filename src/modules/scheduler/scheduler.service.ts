import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MailService } from 'src/modules/mail/mail.service';
import { AIServiceFacade } from 'src/integration/ai-service/ai-service.facade';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);
  constructor(
    private readonly mailService: MailService,
    private readonly aiService: AIServiceFacade,
  ) {}

  @Cron('0 0 0 * * *', {
    timeZone: 'UTC',
  })
  async matchesFoundEmilCron() {
    try {
      this.logger.debug(`cron job matchesFoundEmilCron : ${Date.now()}`);
      // await this.mailService.enqueueWeeklyMatchSummaryEmails();
    } catch (error) {
      this.logger.warn(`Failed to fetch metal rates: ${error.message}`);
    }
  }

  @Cron('0 0 0 * * *', {
    timeZone: 'UTC',
  })
  async matchingCycleCron() {
    try {
      this.logger.debug(`Running daily match cycle cron at: ${new Date().toISOString()}`);
      await this.aiService.triggerMatchCycle();
      this.logger.debug(`Match cycle triggered`);
    } catch (error: any) {
      this.logger.warn(`Failed to run match cycle cron: ${error.message}`);
    }
  }
}
