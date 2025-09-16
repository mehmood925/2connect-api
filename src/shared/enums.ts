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

export enum ConversationStatusEnum {
  OPEN = 'open',
  DELETED = 'deleted',
}

export enum MessageModeEnum {
  AI_TO_AI = 'ai_to_ai',
  USER_TO_USER = 'user_to_user',
}

export enum SenderKindEnum {
  AI = 'ai',
  HUMAN = 'human',
}

export enum RoleEnum {
  ADMIN = 'admin',
  USER = 'user',
}

export enum CodeTypeEnum {
  EMAIL_VERIFICATION = 'email_verification',
  PASSWORD_RESET = 'password_reset',
}
