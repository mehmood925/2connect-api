import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { AiConversationsService } from './ai-conversations.service';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('AI-Conversations')
@Controller('ai-conversations')
export class AiConversationsController {
  constructor(private readonly aiConversationsService: AiConversationsService) {}

}
