import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from './config/throttle.module';
import { TerminusModule } from '@nestjs/terminus';
//import { RedisModule } from './config/redis.module';
import { HealthModule } from './core/health/health.module';
import { LoggerModule } from './common/logger/logger.module';
import databaseConfig from './config/database.config';
//import redisConfig from './config/redis.config';
import { UserModule } from './user/user.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './config/database.module';
import { RoleModule } from './role/role.module';
import { VerificationCodeModule } from './verification-code/verification-code.module';
import { UserActivityLogModule } from './user-activity-log/user-activity-log.module';
import { UserDocumentModule } from './user-document/user-document.module';
import { MatchesModule } from './matches/matches.module';
import { MessagesModule } from './messages/messages.module';
import { AiConversationsModule } from './ai-conversations/ai-conversations.module';
import { OnBoardingQuestionsModule } from './onboarding-questions/onboarding-questions.module';
import { MessageTemplatesModule } from './message-templates/message-templates.module';
import { MatchBatchesModule } from './match-batches/match-batches.module';
import { UserOnBoardingAnswersModule } from './user-onboarding-answers/user-onboarding-answers.module';
import { OnboardingSectionsModule } from './onboarding-sections/onboarding-sections.module';
import { DailyAnalyticsModule } from './daily-analytics/daily-analytics.module';
import { MeModule } from './me/me.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig /*redisConfig*/],
      envFilePath: ['.env'],
    }),
    DatabaseModule,
    //RedisModule,
    ThrottlerModule,
    TerminusModule,
    LoggerModule,
    HealthModule,
    UserModule,
    AuthModule,
    RoleModule,
    VerificationCodeModule,
    UserActivityLogModule,
    UserDocumentModule,
    MatchesModule,
    MessagesModule,
    AiConversationsModule,
    OnBoardingQuestionsModule,
    MessageTemplatesModule,
    MatchBatchesModule,
    UserOnBoardingAnswersModule,
    OnboardingSectionsModule,
    DailyAnalyticsModule,
    MeModule,
  ],
})
export class AppModule {}
