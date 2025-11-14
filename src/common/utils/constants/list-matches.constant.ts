/**
 * List Users Enums & Constants
 * ==================================
 * Purpose:
 * - Centralized enums for list matches filtering.
 * - Used by DashboardController and DashboardService.
 * - Provides type-safe options for API query parameters.
 *
 * Exported Enums:
 * - StatusEnum: Available filter statuses
 * - SubStatusEnum: Available filter sub statuses
 */
export enum StatusEnum {
  PENDING = 'pending',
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

/**
 * List Matches Constants
 * ========================
 * Fixed values for API behavior.
 */
export const LIST_MATCHES_CONSTANTS = {
  // Pagination limits
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT_LIST: 100, // Maximum items per page for list endpoint

  // API messages
  MESSAGES: {
    LIST_SUCCESS: 'Matches retrieved successfully',
  },

  // Description messages for Swagger
  DESCRIPTIONS: {
    PAGE: 'Page number starting from 1. Each page contains up to the specified limit of results.',
    LIMIT:
      'Number of results per page. Default is 20, maximum is 100. Cannot exceed 100 even if higher value provided.',
  },
};
