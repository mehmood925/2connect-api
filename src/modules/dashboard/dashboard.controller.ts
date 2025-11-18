import {
  Controller,
  UseGuards,
  Request,
  Res,
  HttpCode,
  Get,
  Body,
  Post,
  Query,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiQuery,
  ApiOperation,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { RESPONSES } from 'src/common/responses';
import { DashboardService } from 'src/modules/dashboard/dashboard.service';
import {
  decideMatchDto,
  ListMatchesDto,
  submitMatchFeedbackDto,
  CountMatchesDto,
  ListAgentReviewMatchesDto,
  CountAgentReviewMatchesDto,
} from 'src/modules/dashboard/dto/dashboard.dto';
import {
  StatusEnum,
  SubStatusEnum,
  AgentReviewStatusEnum,
  AgnetReviewSubStatusEnum,
} from '../../common/utils/constants/list-matches.constant';

/**
 * DashboardController
 * -------------------
 * Purpose:
 * - Expose read and action endpoints for the user's dashboard.
 * - All routes here are JWT-protected and return 200 on success.
 *
 * How it works:
 * - Extract the authenticated user's id from the request.
 * - Call the corresponding DashboardService method.
 * - Return the service response as-is.
 *
 * Endpoints:
 * - GET /dashboard/onboarding-matches: list onboarding matches for the user.
 * - POST /dashboard/decide-match: accept or reject a match for the user.
 * - GET /dashboard/quick-stats: fetch quick numeric stats for the user.
 * - GET /dashboard/ai-match-analytics: fetch summarized AI match analytics.
 */
@ApiTags('Dashboard')
@Controller('dashboard')
export class DashboardController {
  /**
   * Dependencies:
   * - dashboardService: business logic layer for dashboard data and actions.
   */
  constructor(private readonly dashboardService: DashboardService) {}

  /**
   * GET /dashboard/onboarding-matches
   * ---------------------------------
   * Summary:
   * - Returns the user's onboarding matches.
   *
   * Flow:
   * 1) Read user id from JWT-authenticated request.
   * 2) Ask the service for matches.
   * 3) Return the list to the client.
   */
  @Get('onboarding-matches')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingMatchesSuccess.code,
    description: RESPONSES.onboardingMatchesSuccess.message,
    example: RESPONSES.onboardingMatchesSuccess,
  })
  async getOnboardingMatches(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.dashboardService.getOnboardingMatches(userId);
    return response;
  }

  /**
   * POST /dashboard/decide-match
   * ----------------------------
   * Summary:
   * - Records the user's decision on a specific match.
   *
   * Body DTO:
   * - decideMatchDto (status and match id are taken from the request body).
   *
   * Flow:
   * 1) Read user id from JWT-authenticated request.
   * 2) Read match id and decision status from body.
   * 3) Ask the service to save the decision.
   * 4) Return the service response.
   */
  @Post('decide-match')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiBody({ type: decideMatchDto })
  @ApiResponse({
    status: RESPONSES.onboardingMatchesSuccess.code,
    description: RESPONSES.onboardingMatchesSuccess.message,
    example: RESPONSES.onboardingMatchesSuccess,
  })
  async decideMatch(
    @Request() req,
    @Body() body: decideMatchDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const matchId = req.body.match_id;
    const status = body.status;
    const response = await this.dashboardService.decideMatch(matchId, userId, status);
    return response;
  }

  /**
   * GET /dashboard/quick-stats
   * --------------------------
   * Summary:
   * - Returns quick dashboard counters and small summaries.
   *
   * Flow:
   * 1) Read user id from JWT-authenticated request.
   * 2) Ask the service for quick stats.
   * 3) Return the stats object.
   */
  @Get('quick-stats')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingMatchesSuccess.code,
    description: RESPONSES.onboardingMatchesSuccess.message,
    example: RESPONSES.onboardingMatchesSuccess,
  })
  async quickStats(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.dashboardService.quickStats(userId);
    return response;
  }

  /**
   * GET /dashboard/ai-match-analytics
   * ---------------------------------
   * Summary:
   * - Returns AI-driven match analytics for the user.
   *
   * Flow:
   * 1) Read user id from JWT-authenticated request.
   * 2) Ask the service for AI match analytics.
   * 3) Return the analytics payload.
   */
  @Get('ai-match-analytics')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingMatchesSuccess.code,
    description: RESPONSES.onboardingMatchesSuccess.message,
    example: RESPONSES.onboardingMatchesSuccess,
  })
  async aiMatchAnalytics(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = await this.dashboardService.aiMatchAnalytics(userId);
    return response;
  }

  /**
   * submitMatchFeedback endpoint
   * ----------------------------
   * Purpose:
   * - Accepts feedback for a specific match from the logged-in user.
   * - Verifies the user via JWT guard.
   * - Extracts `match_id` and `feedback` from the request body (DTO validated).
   * - Calls the service to decide whether the user is A or B and update the right column.
   * Response:
   * - Returns the updated match record (or a shaped object) from the service.
   * Notes:
   * - Uses `@Res({ passthrough: true })` so we return JSON normally.
   * - DTO should validate presence and length of `match_id` and `feedback`.
   */
  @Post('submit-match-feedback')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.onboardingMatchesSuccess.code,
    description: RESPONSES.onboardingMatchesSuccess.message,
    example: RESPONSES.onboardingMatchesSuccess,
  })
  async submitMatchFeedback(
    @Request() req,
    @Body() body: submitMatchFeedbackDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const match_id = body.match_id;
    const feedback = body.feedback;
    const response = await this.dashboardService.submitMatchFeedback(userId, match_id, feedback);
    return response;
  }

  /**
   * recentAgentActivity endpoint
   * ----------------------------
   * Purpose:
   * - Returns recent agent/user activity for the last 7 days for the logged-in user.
   * - Verifies the user via JWT guard.
   * - Reads pagination from query: `page` and `limit` (validated via DTO or defaults).
   * - Delegates to service which filters only dashboard-relevant event types and time range.
   * Response:
   * - Paginated list with items, page meta, and time window (ISO).
   * Notes:
   * - Uses `@Res({ passthrough: true })` so we return JSON normally.
   * - Prefer a Query DTO with class-validator for `page` and `limit` (optional).
   */
  @Get('recent-agent-activity')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: 200,
    description: 'Recent agent activity fetched successfully',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: '1-based page number',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Items per page (max 100)',
  })
  async recentAgentActivity(
    @Request() req,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    //@Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    const currentPage = Number.isFinite(+page!) && +page! > 0 ? +page! : 1;
    const pageSize = Number.isFinite(+limit!) && +limit! > 0 ? +limit! : 10;

    const response = await this.dashboardService.recentAgentActivity(userId, currentPage, pageSize);
    return response;
  }

  /**
   * GET /dashboard/matches
   * ----------------------
   * Summary:
   * - Returns paginated matches for the logged-in user.
   *
   * Flow:
   * 1) Read user id from JWT.
   * 2) Validate and parse filters from query (page, limit, status, sub_status, dates).
   * 3) Ask service for paginated results.
   * 4) Return meta + items.
   */
  @Get('list-matches')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List matches (paginated + filterable)' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (>=1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Page size (1..100)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: StatusEnum,
    example: StatusEnum.PENDING,
    description: 'Match status filter',
  })
  @ApiQuery({
    name: 'sub_status',
    required: false,
    enum: SubStatusEnum,
    example: SubStatusEnum.ALL,
    description:
      'Sub status filter. Ignored when status=pending. For approved: approved | awaiting_other | all. For declined: passed_by_me | passed_by_other | passed | all.',
  })
  @ApiQuery({
    name: 'start_date',
    required: false,
    type: String,
    example: '2025-01-01',
    description: 'Filter from this date (YYYY-MM-DD) inclusive',
  })
  @ApiQuery({
    name: 'end_date',
    required: false,
    type: String,
    example: '2025-12-31',
    description: 'Filter up to this date (YYYY-MM-DD) inclusive',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated matches list',
    schema: {
      example: {
        meta: { page: 1, limit: 20, total: 2, pages: 1 },
        items: [
          {
            id: 'a52b9f2e-2bf7-4b9a-8a9f-9f9d2a9f2b7c',
            match_date: '2025-01-05T10:20:30.000Z',
            status: 'pending',
            status_label: 'Passed By Me',
            feedback: 'Feedback has been collected',
            is_ai_chat_initiated: false,
            other_user: {
              id: 'c1d2e3f4-5678-90ab-cdef-1234567890ab',
              name: 'Jane Doe',
              designation: 'Senior PM',
              objective: 'Find mentors in product leadership',
            },
          },
        ],
      },
    },
  })
  async listMatches(
    @Request() req,
    @Query() query: ListMatchesDto,
    @Res({ passthrough: true }) _res: Response,
  ) {
    const userId = req.user.id;
    // Delegates all filtering/pagination logic to service
    const response = await this.dashboardService.listMatches(userId, query);
    return response;
  }

  /**
   * GET /matches/counts?start_date=&end_date=
   * Returns counts for: pending, approved.{approved, awaiting_other}, passed.{passed_by_me, passed_by_other, passed}
   */
  @Get('matches-count')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: 200,
    description: 'Counts of matches by buckets',
    schema: {
      example: {
        pending: 3,
        approved: { approved: 2, awaiting_other: 1 },
        passed: { passed_by_me: 4, passed_by_other: 5, passed: 2 },
      },
    },
  })
  async countMatches(@Request() req, @Query() query: CountMatchesDto) {
    const userId = req.user.id as string;
    return this.dashboardService.countMatchesByStatus(userId, query);
  }

  /**
   * GET /dashboard/agent-review-matches
   * ----------------------
   * Summary:
   * - Returns paginated matches for the logged-in user's agent.
   *
   * Flow:
   * 1) Read user id from JWT.
   * 2) Validate and parse filters from query (page, limit, status, sub_status, dates).
   * 3) Ask service for paginated results.
   * 4) Return meta + items.
   */
  @Get('agent-review-matches')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List agent review matches (paginated + filterable)' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (>=1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Page size (1..100)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: AgentReviewStatusEnum,
    example: AgentReviewStatusEnum.APPROVED,
    description: 'Match status filter',
  })
  @ApiQuery({
    name: 'sub_status',
    required: false,
    enum: AgnetReviewSubStatusEnum,
    example: AgnetReviewSubStatusEnum.ALL,
    description: 'Sub status filter. all.',
  })
  @ApiQuery({
    name: 'start_date',
    required: false,
    type: String,
    example: '2025-01-01',
    description: 'Filter from this date (YYYY-MM-DD) inclusive',
  })
  @ApiQuery({
    name: 'end_date',
    required: false,
    type: String,
    example: '2025-12-31',
    description: 'Filter up to this date (YYYY-MM-DD) inclusive',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated matches list',
    schema: {
      example: {
        meta: { page: 1, limit: 20, total: 2, pages: 1 },
        items: [
          {
            id: 'a52b9f2e-2bf7-4b9a-8a9f-9f9d2a9f2b7c',
            match_date: '2025-01-05T10:20:30.000Z',
            status: 'approved',
            status_label: 'Awaiting other',
            feedback: 'Feedback has been collected',
            is_ai_chat_initiated: false,
            other_user: {
              id: 'c1d2e3f4-5678-90ab-cdef-1234567890ab',
              name: 'Jane Doe',
              designation: 'Senior PM',
              objective: 'Find mentors in product leadership',
            },
          },
        ],
      },
    },
  })
  async agentReviewMatches(
    @Request() req,
    @Query() query: ListAgentReviewMatchesDto,
    @Res({ passthrough: true }) _res: Response,
  ) {
    const userId = req.user.id;
    // Delegates all filtering/pagination logic to service
    const response = await this.dashboardService.listAgentReviewMatches(userId, query);
    return response;
  }

  /**
   * GET /matches/counts?start_date=&end_date=
   * Returns counts for: pending, approved.{approved, awaiting_other}, passed.{passed_by_me, passed_by_other, passed}
   */
  @Get('agent-review-matches-count')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: 200,
    description: 'Counts of matches by buckets',
    schema: {
      example: {
        approved: 1,
        passed: 5,
      },
    },
  })
  async countAgentReviewMatches(
    @Request() req,
    @Query() query: CountMatchesDto | CountAgentReviewMatchesDto,
  ) {
    const userId = req.user.id as string;
    return this.dashboardService.countAgentReviewMatchesByStatus(userId, query);
  }
}
