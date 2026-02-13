/**
 * AI Service Facade
 * ------------------
 * Main entry point for all AI service operations
 * Provides a unified interface for the rest of the application
 */

import { Injectable } from '@nestjs/common';
import { AIUserService } from 'src/integration/ai-service/services/user.service';
import {
  UserRegisterRequest,
  ApproveSummaryRequest,
  InitiateAIChatRequest,
  UserFeedbackRequest,
  ModifyQuestionTextRequest,
  predictAnswerPayload,
} from 'src/integration/ai-service/types/requests.type';
import {
  UserRegisterResponse,
  ApproveSummaryResponse,
  InitiateAIChatResponse,
  UserFeedbackResponse,
  GenerateQuestionTextResponse,
  PredictAnswerResponseFromAI,
} from 'src/integration/ai-service/types/responses.type';

@Injectable()
export class AIServiceFacade {
  constructor(private readonly userService: AIUserService) {}

  /**
   * Register a new user with AI service
   */
  async registerUser(request: UserRegisterRequest): Promise<UserRegisterResponse> {
    return this.userService.registerUser(request);
  }

  /**
   * Approve user's AI-generated summary
   */
  async approveSummary(request: ApproveSummaryRequest): Promise<ApproveSummaryResponse> {
    return this.userService.approveSummary(request);
  }

  /**
   * Initiate AI-to-AI chat between matched users
   */
  async initiateAIChat(request: InitiateAIChatRequest): Promise<InitiateAIChatResponse> {
    return this.userService.initiateAIChat(request);
  }

  /**
   * Submit user feedback for learning
   */
  async submitFeedback(request: UserFeedbackRequest): Promise<UserFeedbackResponse> {
    return this.userService.submitFeedback(request);
  }

  /**
   * Trigger Match Cycle
   */
  async triggerMatchCycle() {
    return this.userService.triggerMatchCycle();
  }

  /**
   * Modify Question Text
   */
  async modifyQuestionText(
    request: ModifyQuestionTextRequest,
  ): Promise<GenerateQuestionTextResponse> {
    return this.userService.modifyQuestionText(request);
  }

  /**
   * Predict Answer
   */
  async predictAnswer(request: predictAnswerPayload): Promise<PredictAnswerResponseFromAI> {
    return this.userService.predictAnswer(request);
  }

  /**
   * Submit user feedback for learning
   */
  async getOnboardingQuestion(request: any) {
    return this.userService.getOnboardingQuestion(request);
  }

  /**
   * Submit user feedback for learning
   */
  async submitOnboardingQuestion(request: any) {
    return this.userService.submitOnboardingQuestion(request);
  }

  /**
   * Submit user feedback for learning
   */
  async getOnboardingProgress(request: any) {
    return this.userService.getOnboardingProgress(request);
  }

  /**
   * Submit user feedback for learning
   */
  async resetOnboardingData(request: any) {
    return this.userService.resetOnboardingData(request);
  }
}
