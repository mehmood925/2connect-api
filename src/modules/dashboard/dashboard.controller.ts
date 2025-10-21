import { Controller, UseGuards, Request, Res, HttpCode, Get, Body, Post } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiResponse, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import type { Response } from 'express';
import { RESPONSES } from 'src/common/responses';
import { DashboardService } from 'src/modules/dashboard/dashboard.service';
import { decideMatchDto } from 'src/modules/dashboard/dto/dashboard.dto';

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
  async decideMatch(@Request() req, @Body() body: any, @Res({ passthrough: true }) res: Response) {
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
}
