import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AiConversationsService } from 'src/modules/ai-conversations/ai-conversations.service';
import { AiConversationsController } from 'src/modules/ai-conversations/ai-conversations.controller';
import { AiConversation } from 'src/common/entities/ai-conversation.entity';
import { User } from 'src/common/entities/user.entity';
import { Message } from 'src/common/entities/message.entity';

@Module({
  imports: [SequelizeModule.forFeature([AiConversation, User, Message])],
  controllers: [AiConversationsController],
  providers: [AiConversationsService],
})
export class AiConversationsModule {}
