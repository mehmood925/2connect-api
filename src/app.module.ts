import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from './config/throttle.module';
import { TerminusModule } from '@nestjs/terminus';
import { HealthModule } from './core/health/health.module';
import { LoggerModule } from './common/logger/logger.module';
import databaseConfig from './config/database.config';
import { UserModule } from './user/user.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './config/database.module';
import { MatchesModule } from './matches/matches.module';
import { AiConversationsModule } from './ai-conversations/ai-conversations.module';
import { OnBoardingModule } from './onboarding/onboarding.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { MeModule } from './me/me.module';
import { FirebaseModule } from './firebase/firebase.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig /*redisConfig*/],
      envFilePath: ['.env'],
    }),
    DatabaseModule,
    ThrottlerModule,
    TerminusModule,
    LoggerModule,
    HealthModule,
    UserModule,
    AuthModule,
    MatchesModule,
    AiConversationsModule,
    OnBoardingModule,
    DashboardModule,
    MeModule,
    FirebaseModule,
    NotificationsModule,
  ],
})
export class AppModule {}
