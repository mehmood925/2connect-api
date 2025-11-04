// src/modules/ai-conversations/ai-conversations.controller.ts
import { Controller, Post, Body, UseGuards, Request, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiBody, ApiResponse } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { AiConversationsService } from 'src/modules/ai-conversations/ai-conversations.service';
import { InitiateAIChatDto } from 'src/modules/ai-conversations/dto/ai-conversation.dto';

@ApiTags('AI-Conversations')
@Controller('ai-conversations')
export class AiConversationsController {
  constructor(private readonly aiConversationsService: AiConversationsService) {}

  /**
   * initiateAIChat
   * --------------
   * Purpose:
   * - Starts an AI conversation for a given match.
   *
   * Request:
   * - Body: { match_id: UUID, responder_id: UUID, template?: string }
   *
   * Flow:
   * - Get caller from JWT (req.user.id).
   * - Pass user_id + payload to service.initiateAIChat().
   * - Service handles checks, creation, and returns the conversation.
   */
  @Post('initiate-ai-conversation')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiBody({ type: InitiateAIChatDto })
  @ApiResponse({
    status: 200,
    description: 'AI conversation started (or returned if already open).',
  })
  async initiateAIChat(@Request() req, @Body() body: InitiateAIChatDto) {
    const userId = req.user.id; // from JWT
    return this.aiConversationsService.initiateAIChat(userId, body);
  }
}
