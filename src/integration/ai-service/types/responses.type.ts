/**
 * AI Service Response Types
 * --------------------------
 * Type definitions for all AI service responses
 */

/**
 * Standard AI Service Response Wrapper
 */
export interface AIServiceResponse<T = any> {
  Code: number;
  Message: string;
  Result: T;
}

/**
 * User Registration Response
 * POST /user/register
 */
export interface UserRegisterResponse extends AIServiceResponse<boolean> {
  Result: boolean;
}

/**
 * Approve Summary Response
 * POST /user/approve-summary
 */
export interface ApproveSummaryResponse extends AIServiceResponse<boolean> {
  Result: boolean;
}

/**
 * Initiate AI Chat Response
 * POST /user/initiate-ai-chat
 */
export interface InitiateAIChatResponse extends AIServiceResponse<boolean> {
  Result: boolean;
}

/**
 * User Feedback Response
 * POST /user/feedback
 */
export interface UserFeedbackResponse extends AIServiceResponse<boolean> {
  Result: boolean;
}

/**
 * Trigger Match Cycle Response
 * POST /match-cycle
 */
export interface TriggerMatchCycleResponse extends AIServiceResponse<boolean> {
  Result: boolean;
}

/**
 * AI Generated Question Text Response
 * Used for onboarding / question generation
 */
export interface GenerateQuestionTextResponse extends AIServiceResponse<boolean> {
  question_id: string; // Question UUID
  ai_text: string; // AI generated markdown / text
  suggestion_chips?: string; // Optional follow-up hint or chip text
}

/**
 * AI response after validating or predicting user answer
 */
export interface PredictAnswerResponseFromAI extends AIServiceResponse<boolean> {
  predicted_answer: string | null;
  // AI guessed or suggested answer (can be null)

  valid_answer: boolean | null;
  // whether user answer is valid (can be null)

  fallback_text: string | null;
  // text to show user if answer is invalid or unclear
}

/**
 * Generic Success Response
 */
export interface SuccessResponse extends AIServiceResponse<boolean> {
  Code: 200;
  Message: 'success';
  Result: true;
}

/**
 * Error Response
 */
export interface ErrorResponse extends AIServiceResponse<null> {
  Code: number;
  Message: string;
  Result: null;
}
