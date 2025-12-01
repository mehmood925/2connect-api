import { Controller, Post, Body, UseGuards, Request, HttpCode, Get, Query } from '@nestjs/common';
import { StreamChat } from 'stream-chat';
import { ApiTags, ApiBearerAuth, ApiBody, ApiResponse } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { AiConversationsService } from 'src/modules/ai-conversations/ai-conversations.service';
import {
  InitiateAIChatDto,
  TriggerUserToUserDto,
  ListAIConversationsQueryDto,
  GetAIConversationDetailQueryDto,
  SubmitAiChatFeedbackDto,
} from 'src/modules/ai-conversations/dto/ai-conversation.dto';
import { RESPONSES } from 'src/common/responses';

@ApiTags('AI-Conversations')
@Controller('ai-conversations')
export class AiConversationsController {
  private serverClient = StreamChat.getInstance(
    process.env.VITE_STREAM_API_KEY!,
    process.env.VITE_STREAM_API_SECRET!,
  );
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

  /**
   * getAIConversations (paginated)
   * ------------------------------
   * Purpose:
   * - Returns AI conversations for the logged-in user (as A or B), newest first.
   *
   * Request:
   * - Query: { page?: number = 1, limit?: number = 20 }
   * - Session/JWT: req.user.id (same as other endpoints)
   *
   * Response (shape):
   * {
   *   data: [...],
   *   total: number,
   *   page: number,
   *   limit: number,
   *   totalPages: number
   * }
   */
  @Get('get-all-conversations')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: 200,
    description: 'Paginated AI conversations for the current user.',
    schema: {
      example: {
        data: [],
        total: 12,
        page: 1,
        limit: 20,
        totalPages: 1,
      },
    },
  })
  async getAIConversations(@Request() req, @Query() query: ListAIConversationsQueryDto) {
    const userId = req.user.id; // from session/JWT
    const { page = 1, limit = 20 } = query;
    return this.aiConversationsService.getAIConversations(userId, page, limit);
  }

  /**
   * getAIConversationDetail (paginated)
   * -----------------------------------
   * Purpose:
   * - Returns a single conversation's messages (paginated) for the logged-in user.
   * - Adds other person’s id & name for quick UI rendering.
   *
   * Request:
   * - Query: { conversation_id: UUID, page?: number = 1, limit?: number = 20 }
   * - Session/JWT: req.user.id
   *
   * Response:
   * {
   *   meta: { id, other_person_id, other_person_name },
   *   data: [{ id, sender_id, content, created_at }],
   *   total, page, limit, totalPages
   * }
   */
  @Get('get-conversation-detail')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: 200,
    description: 'Single conversation detail (messages, paginated).',
    schema: {
      example: {
        meta: {
          id: 'c7e1…',
          other_person_id: '91d6…',
          other_person_name: 'Khalil Ur Rehman',
        },
        data: [
          {
            id: 'm1',
            sender_id: '8d8b…',
            content: 'Hi! Great to connect.',
            created_at: '2025-11-04T10:15:00.000Z',
          },
        ],
        total: 12,
        page: 1,
        limit: 20,
        totalPages: 1,
      },
    },
  })
  async getAIConversationDetail(@Request() req, @Query() query: GetAIConversationDetailQueryDto) {
    const userId = req.user.id; // from session/JWT
    return this.aiConversationsService.getAIConversationDetail(
      userId,
      query.conversation_id,
      query.page ?? 1,
      query.limit ?? 50,
    );
  }

  /**
   * submitAiChatFeedback endpoint
   * -----------------------------
   * Purpose:
   * - Accepts feedback for a specific AI chat from the logged-in user.
   * - Verifies the user via JWT guard.
   * - Extracts `ai_chat_id` and `feedback` from the request body (DTO validated).
   * - Calls the service to decide whether the user is A or B and update the correct column.
   * Response:
   * - Returns the updated ai_conversation record (or shaped object).
   */
  @Post('submit-ai-chat-feedback')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingMatchesSuccess.code,
    description: RESPONSES.onboardingMatchesSuccess.message,
    example: RESPONSES.onboardingMatchesSuccess,
  })
  async submitAiChatFeedback(@Request() req, @Body() body: SubmitAiChatFeedbackDto) {
    const userId = req.user.id;
    const ai_chat_id = body.ai_chat_id;
    const feedback = body.feedback;

    const response = await this.aiConversationsService.submitAiChatFeedback(
      userId,
      ai_chat_id,
      feedback,
    );
    return response;
  }

  /**
   * triggerUserToUserConversation
   * ------------------------------
   * Minimal endpoint to request the external user-to-user API for a given match.
   * Body: { match_id: string , responder_id: string }
   */
  @Post('initiate-user-to-user-conversation')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiBody({ type: TriggerUserToUserDto })
  @ApiResponse({ status: 200, description: 'Triggered user-to-user conversation request.' })
  async triggerUserToUser(@Request() req, @Body() body: TriggerUserToUserDto) {
    const initiatorId = req.user.id; // caller from JWT
    const result = await this.aiConversationsService.triggerUserToUser(initiatorId, body);
    return result;
  }

  @Get('token')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  async getToken(@Request() req) {
    const userId = req.user.id;
    if (process.env.NODE_ENV === 'development')
      return null;
    const token = this.serverClient.createToken(userId);
    return { token };
  }
}
