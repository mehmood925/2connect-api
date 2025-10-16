import { Module } from '@nestjs/common';
import { WebhooksService } from 'src/modules/webhooks/webhooks.service';
import { WebhooksController } from 'src/modules/webhooks/webhooks.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { MatchBatch } from 'src/common/entities/match-batch.entity';
import { AiConversation } from 'src/common/entities/ai-conversation.entity';
import { Message } from 'src/common/entities/message.entity';
import { Match } from 'src/common/entities/match.entity';
import { NotificationService } from 'src/modules/notifications/notification.service';
import { UserFcmToken } from 'src/common/entities/user-fcm-token.entity';

@Module({
  imports: [
    SequelizeModule.forFeature([
      UserSummaries,
      UserFcmToken,
      MatchBatch,
      Match,
      AiConversation,
      Message,
    ]),
  ],
  controllers: [WebhooksController],
  providers: [WebhooksService, NotificationService],
})
export class WebhooksModule {}
