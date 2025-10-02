import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';
import { AiConversationsService } from 'src/modules/ai-conversations/ai-conversations.service';

@ApiTags('AI-Conversations')
@Controller('ai-conversations')
export class AiConversationsController {
  constructor(private readonly aiConversationsService: AiConversationsService) {}

}
