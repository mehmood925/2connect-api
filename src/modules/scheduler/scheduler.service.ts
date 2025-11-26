import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MailService } from 'src/modules/mail/mail.service';
import { AIServiceFacade } from 'src/integration/ai-service/ai-service.facade';
import { EMAIL_JOB_EXECUTION_TIME_IN_DAYS, EMAIL_JOB_CRON_EXPRESSION } from 'src/common/constants';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);
  constructor(
    private readonly mailService: MailService,
    private readonly aiService: AIServiceFacade,
  ) {}

  /**
   * matchesFoundEmailCron
   * ---------------------
   * - Runs every N days at 00:00:00 UTC.
   * - N is defined by EMAIL_JOB_EXECUTION_TIME_IN_DAYS (1–7).
   * - Example:
   *   N = 1 -> "0 0 0 * * *"  (every day at midnight)
   *   N = 3 -> '0 0 0 *'/'3 * *" (every 3rd day at midnight)
   */
  @Cron(EMAIL_JOB_CRON_EXPRESSION, {
    timeZone: 'UTC',
  })
  async matchesFoundEmilCron() {
    this.logger.log(`=+=+=+=+=+ MATCHES SUMMARY CRON =+=+=+=+=+`)
    // Optional: safety log so you can verify config at runtime
    this.logger.debug(
      `matchesFoundEmilCron triggered. interval_days=${EMAIL_JOB_EXECUTION_TIME_IN_DAYS}`,
    );

    try {
      this.logger.debug(`cron job matchesFoundEmilCron : ${Date.now()}`);
      await this.mailService.enqueueWeeklyMatchSummaryEmails(
        Number(EMAIL_JOB_EXECUTION_TIME_IN_DAYS),
      );
    } catch (error) {
      // Better message to match what this cron actually does
      this.logger.warn(`Failed to enqueue weekly match summary emails: ${error.message}`);
    }
  }

  @Cron('0 * * * * *', {
    // every 3 hours
    timeZone: 'UTC',
  })
  async matchingCycleCron() {
    this.logger.log(`=+=+=+=+=+ TRIGGER MATCH CYCLE CRON =+=+=+=+=+`)
    try {
      this.logger.debug(`Running daily match cycle cron at: ${new Date().toISOString()}`);
      await this.aiService.triggerMatchCycle();
      this.logger.debug(`Match cycle triggered`);
    } catch (error: any) {
      this.logger.warn(`Failed to run match cycle cron: ${error.message}`);
    }
  }
}
