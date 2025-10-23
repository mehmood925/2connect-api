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
import { UserActivityLogsService } from 'src/modules/user-activity-logs/user-activity-logs.service';
import { UserFcmToken } from 'src/common/entities/user-fcm-token.entity';
import { UserActivityLog } from 'src/common/entities/user-activity-log.entity';

@Module({
  imports: [
    SequelizeModule.forFeature([
      UserSummaries,
      UserFcmToken,
      MatchBatch,
      Match,
      AiConversation,
      Message,
      UserActivityLog,
    ]),
  ],
  controllers: [WebhooksController],
  providers: [WebhooksService, NotificationService, UserActivityLogsService],
})
export class WebhooksModule {}
