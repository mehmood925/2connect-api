import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { RESPONSES } from 'src/common/responses';
import { DashboardService } from './dashboard.service';

/**
 * DashboardController
 * -------------------
 * Purpose:
 * - Expose dashboard endpoints for super-admin.
 *
 * Summary:
 * - Provides counts for users and summaries.
 */
@ApiTags('Admin Dashboard')
@Controller('admin/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleEnum.ADMIN)
@ApiBearerAuth()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  /**
   * Get dashboard counts.
   * Endpoint: GET /api/admin/dashboard/counts
   *
   * Features:
   * - Returns total users, active users, and AI Generated Summaries.
   * - Security: Requires ADMIN role and valid JWT.
   *
   * Message: "Dashboard counts retrieved successfully"
   */
  @Get('counts')
  @ApiResponse({
    status: 200,
    description: 'Dashboard counts retrieved successfully. Returns total users, active users, and AI Generated Summaries with labels and values.',
    example: RESPONSES.dashboardCountsSuccess,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or expired JWT token',
    example: RESPONSES.unauthorized,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only ADMIN role users can access this resource',
    example: RESPONSES.forbidden,
  })
  async getCounts() {
    return this.dashboardService.getDashboardCounts();
  }
}