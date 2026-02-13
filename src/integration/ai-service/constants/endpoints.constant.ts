/**
 * AI Service API Endpoints
 * -------------------------
 * All API endpoints are defined here for easy maintenance
 */

export const AI_SERVICE_ENDPOINTS = {
  USER: {
    REGISTER: '/user/register',
    APPROVE_SUMMARY: '/user/approve-summary',
    INITIATE_AI_CHAT: '/user/initiate-ai-chat',
    FEEDBACK: '/user/feedback',
    MATCH_CYCLE: '/user/run-scheduled-matchmaking',
  },
  ONBOARDING: {
    GET_QUESTION: '/onbnoarding/get-question',
    SUBMIT_QUESTION: '/onbnoarding/submit-question',
    PROGRESS: '/onbnoarding/progress',
    RESET: '/onbnoarding/reset',
  },
  MODIFY_QUESTION: '/modify-question',
  PREDICT_ANSWER: '/predict-answer',
  WEBHOOKS: {
    SUMMARY_READY: '/webhooks/summary-ready',
    USER_MATCHES_READY: '/webhooks/user-matches-ready',
    MATCHES_READY: '/webhooks/matches-ready',
    AI_CHAT_READY: '/webhooks/ai-chat-ready',
  },
} as const;

export type AIServiceEndpoint = typeof AI_SERVICE_ENDPOINTS;
