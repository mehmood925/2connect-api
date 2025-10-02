import { Module } from '@nestjs/common';
import { AiConversationsService } from './ai-conversations.service';
import { AiConversationsController } from './ai-conversations.controller';
import { AiConversation } from '../../common/entities/ai-conversation.entity';
import { SequelizeModule } from '@nestjs/sequelize';
import { User } from 'src/common/entities/user.entity';
import { Message } from '../../common/entities/message.entity';

@Module({
  imports: [SequelizeModule.forFeature([AiConversation, User, Message])],
  controllers: [AiConversationsController],
  providers: [AiConversationsService],
})
export class AiConversationsModule {}
