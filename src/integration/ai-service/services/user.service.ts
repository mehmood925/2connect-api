/**
 * AI Service - User Operations
 * -----------------------------
 * Handles all user-related AI service operations
 */

import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { AIServiceHttpClient } from 'src/integration/ai-service/services/http.service';
import { AI_SERVICE_ENDPOINTS } from 'src/integration/ai-service/constants/endpoints.constant';
import {
  UserRegisterRequest,
  ApproveSummaryRequest,
  InitiateAIChatRequest,
  UserFeedbackRequest,
  ModifyQuestionTextRequest,
  predictAnswerPayload,
} from '../types/requests.type';
import {
  UserRegisterResponse,
  ApproveSummaryResponse,
  InitiateAIChatResponse,
  UserFeedbackResponse,
  TriggerMatchCycleResponse,
  GenerateQuestionTextResponse,
  PredictAnswerResponseFromAI,
} from '../types/responses.type';

@Injectable()
export class AIUserService {
  private readonly logger = new Logger(AIUserService.name);

  constructor(private readonly httpClient: AIServiceHttpClient) {}

  /**
   * Register User
   * -------------
   * Registers a new user with the AI service and initiates summary creation
   *
   * @param request - User registration payload
   * @returns Promise<UserRegisterResponse>
   * @throws InternalServerErrorException if registration fails
   */
  async registerUser(request: UserRegisterRequest): Promise<UserRegisterResponse> {
    try {
      this.logger.log(`Requesting AI Summary: ${request.user_id}`);

      const response = await this.httpClient.post<UserRegisterResponse>(
        AI_SERVICE_ENDPOINTS.USER.REGISTER,
        request,
      );

      if (response.Code === 200 && response.Result) {
        this.logger.log(`User registered successfully: ${request.user_id}`);
      }
      this.logger.log({ response_from_request_ai_summry_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to register user: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to register user with AI service: ${error.message}`,
      );
    }
  }

  /**
   * Approve Summary
   * ---------------
   * Approves a user's AI-generated summary and triggers matching
   *
   * @param request - Approve summary payload
   * @returns Promise<ApproveSummaryResponse>
   * @throws InternalServerErrorException if approval fails
   */
  async approveSummary(request: ApproveSummaryRequest): Promise<ApproveSummaryResponse> {
    try {
      this.logger.log(`Approving AI summary: ${request.user_id}`);

      const response = await this.httpClient.post<ApproveSummaryResponse>(
        AI_SERVICE_ENDPOINTS.USER.APPROVE_SUMMARY,
        request,
      );

      if (response.Code === 200 && response.Result) {
        this.logger.log(`Summary approved successfully: ${request.user_id}`);
      }
      this.logger.log({ response_from_request_approve_summry_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to approve summary: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to approve summary with AI service: ${error.message}`,
      );
    }
  }

  /**
   * Initiate AI Chat
   * ----------------
   * Starts an AI-to-AI conversation between two matched users
   *
   * @param request - Chat initiation payload
   * @returns Promise<InitiateAIChatResponse>
   * @throws InternalServerErrorException if chat initiation fails
   */
  async initiateAIChat(request: InitiateAIChatRequest): Promise<InitiateAIChatResponse> {
    try {
      this.logger.log(
        `Initiating AI chat between initiator ${request.initiator_id} and responder ${request.responder_id}`,
      );

      const response = await this.httpClient.post<InitiateAIChatResponse>(
        AI_SERVICE_ENDPOINTS.USER.INITIATE_AI_CHAT,
        request,
      );

      if (response.Code === 200 && response.Result) {
        this.logger.log(`AI chat initiated successfully for match: ${request.match_id}`);
      }
      this.logger.log({ response_from_initiate_ai_chat_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to initiate AI chat: ${error.message}`, error.stack);
      throw new InternalServerErrorException(`Failed to initiate AI chat: ${error.message}`);
    }
  }

  /**
   * Submit User Feedback
   * --------------------
   * Submits user feedback for matches or chats to improve AI learning
   *
   * @param request - Feedback payload
   * @returns Promise<UserFeedbackResponse>
   * @throws InternalServerErrorException if feedback submission fails
   */
  async submitFeedback(request: UserFeedbackRequest): Promise<UserFeedbackResponse> {
    try {
      this.logger.log(`Submitting ${request.type} feedback for user: ${request.user_id}`);

      const response = await this.httpClient.post<UserFeedbackResponse>(
        AI_SERVICE_ENDPOINTS.USER.FEEDBACK,
        request,
      );

      if (response.Code === 200 && response.Result) {
        this.logger.log(
          `Feedback submitted successfully: ${request.type} ${request.id} by ${request.user_id}`,
        );
      }
      this.logger.log({ response_from_submit_feedback_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to submit feedback: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to submit feedback to AI service: ${error.message}`,
      );
    }
  }

  /**
   * Trigger Match Cycle
   * -------------------
   * Calls the AI service to start a new match-cycle.
   */
  async triggerMatchCycle() {
    try {
      this.logger.log(`Starting match cycle`);

      // POST call to AI service
      const response = await this.httpClient.get<TriggerMatchCycleResponse>(
        `${AI_SERVICE_ENDPOINTS.USER.MATCH_CYCLE}`, // this should resolve to '/match-cycle'
      );

      if (response.Code === 200 && response.Result) {
        this.logger.log(`Match cycle started successfully`);
      }
      this.logger.log({ response_from_match_trigger_job_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to start match cycle: ${error.message}`, error.stack);
      throw new InternalServerErrorException(`Failed to start match cycle: ${error.message}`);
    }
  }

  /**
   * Modify Question Text
   * --------------------
   */
  async modifyQuestionText(
    request: ModifyQuestionTextRequest,
  ): Promise<GenerateQuestionTextResponse> {
    try {
      const response = await this.httpClient.post<GenerateQuestionTextResponse>(
        AI_SERVICE_ENDPOINTS.MODIFY_QUESTION,
        request,
      );
      console.log({ code: response.Code });
      console.log({ result: response.Result });
      if (response.Code === 200 && response.Result) {
        this.logger.log(
          `Question Text Modified Successfully: ${request.prompt} by ${response.ai_text}`,
        );
      }
      this.logger.log({ response_from_modify_question_text_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to modify question text: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to modify question text from AI service: ${error.message}`,
      );
    }
  }

  /**
   * Predict Answer
   * --------------------
   */
  async predictAnswer(request: predictAnswerPayload): Promise<PredictAnswerResponseFromAI> {
    try {
      const response = await this.httpClient.post<PredictAnswerResponseFromAI>(
        AI_SERVICE_ENDPOINTS.PREDICT_ANSWER,
        request,
      );
      console.log({ code: response.Code });
      console.log({ result: response.Result });
      if (response.Code === 200 && response.Result) {
        this.logger.log(
          `Answer Prediction call made successfullt: ${request.user_response} => ${response.valid_answer}`,
        );
      }
      this.logger.log({ response_from_predict_answer_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to predict answer: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to predict answer from AI service: ${error.message}`,
      );
    }
  }

  /**
   * Predict Answer
   * --------------------
   */
  async getOnboardingQuestion(request: any) {
    try {
      const response = await this.httpClient.post(
        AI_SERVICE_ENDPOINTS.ONBOARDING.GET_QUESTION,
        request,
      );
      if (response.Code === 200 && response.Result) {
        this.logger.log(`Get question call made successfullt`);
      }
      this.logger.log({ response_from_get_onboarding_question_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to get onboarding question: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to get question from AI Service: ${error.message}`,
      );
    }
  }

  /**
   * Predict Answer
   * --------------------
   */
  async submitOnboardingQuestion(request: any) {
    try {
      const response = await this.httpClient.post(
        AI_SERVICE_ENDPOINTS.ONBOARDING.SUBMIT_QUESTION,
        request,
      );
      if (response.Code === 200 && response.Result) {
        this.logger.log(`Submit question call made successfullt`);
      }
      this.logger.log({ response_from_submit_onboarding_question_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to Submit onboarding question: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to Submit question to AI Service: ${error.message}`,
      );
    }
  }

  /**
   * Predict Answer
   * --------------------
   */
  async getOnboardingProgress(request: any) {
    try {
      const response = await this.httpClient.post(
        AI_SERVICE_ENDPOINTS.ONBOARDING.PROGRESS,
        request,
      );
      if (response.Code === 200 && response.Result) {
        this.logger.log(`Get progress call made successfullt`);
      }
      this.logger.log({ response_from_get_progress_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to Get progress: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to Get progress from AI Service: ${error.message}`,
      );
    }
  }

  /**
   * Predict Answer
   * --------------------
   */
  async resetOnboardingData(request: any) {
    try {
      const response = await this.httpClient.post(AI_SERVICE_ENDPOINTS.ONBOARDING.RESET, request);
      if (response.Code === 200 && response.Result) {
        this.logger.log(`Reset onboarding data call made successfullt`);
      }
      this.logger.log({ response_from_reset_onboarding_data_ai_response: response });
      return response;
    } catch (error: any) {
      this.logger.error(`Failed to Reset onboarding data ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to Reset onboarding data from AI Service: ${error.message}`,
      );
    }
  }
}
