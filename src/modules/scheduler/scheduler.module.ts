import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationModule } from 'src/modules/notifications/notification.module';
import { SchedulerService } from './scheduler.service';
import { AIServiceFacade } from 'src/integration/ai-service/ai-service.facade';

@Module({
  imports: [ScheduleModule.forRoot(), NotificationModule],
  providers: [SchedulerService, AIServiceFacade],
})
export class SchedulerModule {}
