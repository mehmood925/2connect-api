import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from 'src/config/throttle.module';
import { TerminusModule } from '@nestjs/terminus';
import { LoggerModule } from 'src/common/logger/logger.module';
import databaseConfig from 'src/config/database.config';
import { UserModule } from 'src/modules/user/user.module';
import { AuthModule } from 'src/modules/auth/auth.module';
import { DatabaseModule } from 'src/config/database.module';
import { MatchesModule } from 'src/modules/matches/matches.module';
import { AiConversationsModule } from 'src/modules/ai-conversations/ai-conversations.module';
import { OnBoardingModule } from 'src/modules/onboarding/onboarding.module';
import { DashboardModule } from 'src/modules/dashboard/dashboard.module';
import { ProfileModule } from 'src/modules/profile/profile.module';
import { NotificationModule } from 'src/modules/notifications/notification.module';
import { MessageTemplatesModule } from 'src/modules/message-templates/message-templates.module';
import { WebhooksModule } from 'src/modules/webhooks/webhooks.module';
import { DailyAnalyticsModule } from 'src/modules/daily-analytics/daily-analytics.module';
import { UserActivityLogsModule } from './modules/user-activity-logs/user-activity-logs.module';
import { MailModule } from './modules/mail/mail.module';
import { SuperAdminModule } from './modules/super-admin/super-admin.module';
import { AIServiceModule } from './integration/ai-service/ai-service.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig],
      envFilePath: ['.env'],
    }),
    DatabaseModule,
    ThrottlerModule,
    TerminusModule,
    LoggerModule,
    AIServiceModule,
    UserModule,
    AuthModule,
    MatchesModule,
    AiConversationsModule,
    OnBoardingModule,
    DashboardModule,
    ProfileModule,
    NotificationModule,
    MessageTemplatesModule,
    WebhooksModule,
    DailyAnalyticsModule,
    UserActivityLogsModule,
    MailModule,
    SuperAdminModule,
  ],
  providers: [],
})
export class AppModule {}
