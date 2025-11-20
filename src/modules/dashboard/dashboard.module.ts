import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { DashboardService } from 'src/modules/dashboard/dashboard.service';
import { DashboardController } from 'src/modules/dashboard/dashboard.controller';
import { DailyAnalytics } from 'src/common/entities/daily-analytics.entity';
import { Match } from 'src/common/entities/match.entity';
import { User } from 'src/common/entities/user.entity';
import { UserActivityLog } from 'src/common/entities/user-activity-log.entity';
import { AiConversation } from 'src/common/entities/ai-conversation.entity';
//import { MailService } from 'src/modules/mail/mail.service';
import { MailModule } from 'src/modules/mail/mail.module';
import { DailyAnalyticsService } from 'src/modules/daily-analytics/daily-analytics.service';

@Module({
  imports: [
    SequelizeModule.forFeature([DailyAnalytics, UserActivityLog, Match, User, AiConversation]),
    MailModule,
  ],
  controllers: [DashboardController],
  providers: [
    DashboardService,
    //MailService,
    DailyAnalyticsService,
  ],
})
export class DashboardModule {}
