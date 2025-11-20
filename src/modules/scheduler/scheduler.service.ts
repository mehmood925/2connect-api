import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NotificationService } from 'src/modules/notifications/notification.service';
import { MailService } from 'src/modules/mail/mail.service';
import { AIServiceFacade } from 'src/integration/ai-service/ai-service.facade';

@Injectable()
export class SchedulerService {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly mailService: MailService,
    private readonly aiService: AIServiceFacade,
  ) {}

  @Cron('*/10 * * * * *', {
    timeZone: 'UTC',
  })
  async matchesFoundEmilCron() {
    try {
      console.log(`cron job matchesFoundEmilCron : ${Date.now()}`);
      await this.mailService.enqueueWeeklyMatchSummaryEmails();
    } catch (error) {
      console.log(`Failed to fetch metal rates: ${error.message}`, error.stack);
    }
  }

  @Cron('*/10 * * * * *', {
    timeZone: 'UTC',
  })
  async matchingCycleCron() {
    try {
      console.log(`Running daily match cycle cron at: ${new Date().toISOString()}`);

      // Trigger match cycle (call the function you created above)
      await this.aiService.triggerMatchCycle();

      console.log(`Match cycle triggered`);
    } catch (error: any) {
      console.error(`Failed to run match cycle cron: ${error.message}`, error.stack);
    }
  }
}
