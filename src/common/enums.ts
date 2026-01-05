export enum GenderEnum {
  MALE = 'male',
  FEMALE = 'female',
  OTHER = 'other',
}

export enum OnboardingStatusEnum {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum ProviderEnum {
  PASSWORD = 'password',
  GOOGLE = 'google',
}

export enum SummaryStatusEnum {
  DRAFT = 'draft',
  APPROVED = 'approved',
}

export enum MatchBatchStatusEnum {
  DRAFT = 'draft',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum MatchStatusEnum {
  PENDING = 'pending',
  APPROVED = 'approved',
  DECLINED = 'declined',
}

export enum DecideMatchEnum {
  APPROVED = 'approved',
  DECLINED = 'declined',
}

export enum SubStatusEnum {
  ALL = 'all',
  AWAITING_OTHER = 'awaiting_other',
  APPROVED = 'approved',
  PASSED_BY_ME = 'passed_by_me',
  PASSED_BY_OTHER = 'passed_by_other',
  PASSED = 'passed',
}

export enum AgentReviewStatusEnum {
  APPROVED = 'approved',
  DECLINED = 'declined',
}

export enum AgnetReviewSubStatusEnum {
  ALL = 'all',
}

export enum ConversationStatusEnum {
  OPEN = 'open',
  DELETED = 'deleted',
}

export enum RoleEnum {
  ADMIN = 'admin',
  USER = 'user',
}

export enum CodeTypeEnum {
  EMAIL_VERIFICATION = 'email_verification',
  PASSWORD_RESET = 'password_reset',
}

export enum UserActivityEventsEnum {
  SIGN_UP = 'Signed Up', // done
  SIGN_IN = 'Signed In', // done
  SIGN_OUT = 'Signed Out', // done
  EMAIL_VERIFIED = 'Email Verified', // done
  UPDATE_PASSWORD = 'Updated Password', // done
  RESET_PASSWORD = 'Reset Password', // done
  REQUESTED_VERIFICATION_CODE = 'Requested Verification Code', // done
  UPDATE_PROFILE = 'Updated Profile', // done
  ONBOARDING_RESET = 'Reset Onboarding', // done
  ONBOARDING_SUBMISSION = 'Submitted Onboarding Question', // done
  ONBOARDING_UPDATE = 'Updated Onboarding Question', // done
  AI_SUMMARY_REQUESTED = 'Requested AI Summary', // done
  AI_SUMMARY_APPROVED = 'Updated The Persona', // done
  ONBOARDING_COMPLETED = 'Completed Onboarding', // done
  AI_TO_AI_CONVERSATION_INITIATED = 'Initiated AI-to-AI Conversation',
  NEW_MATCH_FOUND = 'New Match Found', // done
  NEW_MATCHES_FOUND = 'New Matches Found', // done
  USER_TO_USER_CONVERSATION_INITIATED = 'Initiated User-to-User Conversation', // done
}
