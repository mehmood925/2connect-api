import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AiConversationsService } from 'src/modules/ai-conversations/ai-conversations.service';
import { MailModule } from 'src/modules/mail/mail.module';
import { AiConversationsController } from 'src/modules/ai-conversations/ai-conversations.controller';
import { AiConversation } from 'src/common/entities/ai-conversation.entity';
import { User } from 'src/common/entities/user.entity';
import { Message } from 'src/common/entities/message.entity';
import { Match } from 'src/common/entities/match.entity';
import { UserActivityLogsModule } from 'src/modules/user-activity-logs/user-activity-logs.module';
import { DailyAnalyticsModule } from 'src/modules/daily-analytics/daily-analytics.module';

@Module({
  imports: [
    SequelizeModule.forFeature([AiConversation, User, Message, Match]),
    UserActivityLogsModule,
    MailModule,
    DailyAnalyticsModule,
  ],
  controllers: [AiConversationsController],
  providers: [AiConversationsService],
})
export class AiConversationsModule {}
