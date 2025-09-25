import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from './config/throttle.module';
import { TerminusModule } from '@nestjs/terminus';
import { LoggerModule } from './common/logger/logger.module';
import databaseConfig from './config/database.config';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { DatabaseModule } from './config/database.module';
import { MatchesModule } from './modules/matches/matches.module';
import { AiConversationsModule } from './modules/ai-conversations/ai-conversations.module';
import { OnBoardingModule } from './modules/onboarding/onboarding.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { MeModule } from './modules/me/me.module';
import { FirebaseModule } from './modules/firebase/firebase.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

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
