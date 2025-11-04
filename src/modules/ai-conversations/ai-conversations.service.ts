// src/modules/ai-conversations/ai-conversations.service.ts
import { Injectable, InternalServerErrorException, BadGatewayException } from '@nestjs/common';
import axios, { AxiosError } from 'axios';
import { InitiateAIChatDto } from 'src/modules/ai-conversations/dto/ai-conversation.dto';

type AiServiceInitiateBody = {
  initiator_id: string; // caller (from JWT)
  responder_id: string; // dto.responder_id
  match_id: string; // dto.match_id
  template: string; // default ''
};

@Injectable()
export class AiConversationsService {
  /**
   * initiateAIChat
   * --------------
   * Purpose:
   * - Build required payload for AI service and POST to `/user/initiate-ai-chat`.
   * - Returns the AI service response (pass-through). Keep controller thin.
   *
   * Inputs:
   * - userId: authenticated user id (initiator)
   * - dto: { match_id: UUID, responder_id: UUID, template?: string }
   *
   * Notes:
   * - If `template` is missing, send empty string as required by spec.
   * - Throws BadGateway on upstream failure for clear 502 semantics.
   */
  async initiateAIChat(userId: string, dto: InitiateAIChatDto) {
    // 0) Env + URL setup (normalize trailing slashes)
    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http';
    if (!aiServiceUrl) {
      throw new InternalServerErrorException('AI service URL not configured');
    }
    const apiKey = process.env.AI_SERVICE_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException('AI service API key not configured');
    }
    const base = aiServiceUrl.replace(/\/+$/, '');
    const url = `${base}/user/initiate-ai-chat`; // normalized (avoid accidental double slashes)

    // 1) Build body exactly as the third-party expects
    const params: AiServiceInitiateBody = {
      initiator_id: userId,
      responder_id: dto.responder_id,
      match_id: dto.match_id,
      template: dto.template ?? '', // default to empty string if missing
    };

    try {
      const resp = await axios.post(url, params, {
        headers: {
          'X-Api-Key': apiKey, // header name per spec
          // Axios auto-sets Content-Type for plain objects
        },
        timeout: 10_000, // avoid hanging calls
      });

      // Keep your familiar debug label (as in your snippet)
      console.log({ response_from_ai_service_initiate_ai_caht: resp.data });

      // Pass-through upstream response (or shape here if you prefer)
      return resp.data;
    } catch (err) {
      const e = err as AxiosError<any>;
      // Log enough details for debugging without leaking secrets
      console.error(
        '[AI Initiate Chat] Upstream error:',
        JSON.stringify({
          url,
          status: e.response?.status,
          data: e.response?.data,
          message: e.message,
        }),
      );

      // Map to a clean 502 for callers; include upstream details when available
      throw new BadGatewayException({
        message: 'Failed to initiate AI chat',
        upstream_status: e.response?.status ?? null,
        upstream_error: e.response?.data ?? e.message,
      });
    }
  }
}
