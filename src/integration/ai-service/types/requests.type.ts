/**
 * AI Service Request Types
 * -------------------------
 * Type definitions for all AI service request payloads
 */

/**
 * User Registration Request
 * POST /user/register
 */
export interface UserRegisterRequest {
  update: boolean;
  user_id: string;
  resume_link: string;
  questions: Array<{
    prompt: string;
    answer: string | Record<string, any>;
  }>;
}

/**
 * Approve Summary Request
 * POST /user/approve-summary
 */
export interface ApproveSummaryRequest {
  user_id: string;
}

/**
 * Initiate AI Chat Request
 * POST /user/initiate-ai-chat
 */
export interface InitiateAIChatRequest {
  initiator_id: string;
  responder_id: string;
  match_id: string;
  template?: string | null;
}

/**
 * User Feedback Request
 * POST /user/feedback
 */
export interface UserFeedbackRequest {
  user_id: string;
  type: 'match' | 'chat';
  id: string;
  feedback: string;
}
