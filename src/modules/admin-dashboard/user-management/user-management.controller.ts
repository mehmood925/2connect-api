import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UserManagementService } from './user-management.service';
import { ListUsersDto } from './dto/list-users.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import { UserDetailDto } from './dto/user-detail.dto';
import { RESPONSES } from 'src/common/responses';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { USER_MANAGEMENT_CONSTANTS } from 'src/common/utils/constants/user-management.constant';

/**
 * UserManagementController
 * -----------------------
 * Purpose:
 * - Expose admin user management endpoints.
 *
 * Summary:
 * - List users with pagination/filtering (with guard).
 * - Search users by name/email (with guard).
 * - Get user detail with documents, summary, activity logs (with guard).
 * - All endpoints require ADMIN role verification.
 * - Uses DTOs for validation and Swagger decorators for API documentation.
 */
@ApiTags('Admin User Management')
@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleEnum.ADMIN)
@ApiBearerAuth()
export class UserManagementController {
  constructor(private readonly userManagementService: UserManagementService) {}

  /**
   * List users with pagination and filters.
   * Endpoint: GET /api/admin/users/list
   * Query params: page, limit, sort, order, search, onboarding_status, account_status, gender
   *
   * Features:
   * - Pagination: page (default 1) and limit (default 20, max 100)
   * - Sorting: Multiple fields with ASC/DESC order
   * - Filtering: By onboarding status, account status, and gender
   * - Searching: By name and email (case-insensitive)
   * - Security: Requires ADMIN role and valid JWT
   *
   * Message: "Users retrieved successfully"
   */
  @Get('list')
  @ApiResponse({
    status: 200,
    description: `${USER_MANAGEMENT_CONSTANTS.MESSAGES.LIST_SUCCESS}. Returns paginated list of users with all fields.`,
    example: RESPONSES.listUsersSuccess,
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
  async listUsers(@Query() query: ListUsersDto) {
    return this.userManagementService.listUsers(query);
  }

  /**
   * Search users by name/email (basic info only).
   * Endpoint: GET /api/admin/users/search
   * Query params: query (required), limit (optional, max 20)
   *
   * Features:
   * - Search across name and email fields (case-insensitive)
   * - Returns basic user info only (5 fields)
   * - No pagination - limited to 20 results max
   * - Fast search for quick user lookups
   * - Security: Requires ADMIN role and valid JWT
   *
   * Message: "User search completed"
   */
  @Get('search')
  @ApiResponse({
    status: 200,
    description: `${USER_MANAGEMENT_CONSTANTS.MESSAGES.SEARCH_SUCCESS}. Returns basic user info (id, names, email, gender, age)`,
    example: RESPONSES.searchUsersSuccess,
  })
  @ApiResponse({
    status: 400,
    description: `${USER_MANAGEMENT_CONSTANTS.MESSAGES.SEARCH_QUERY_REQUIRED}`,
    example: RESPONSES.badRequest,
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
  async searchUsers(@Query() query: SearchUsersDto) {
    return this.userManagementService.searchUsers(query);
  }

  /**
   * Get user detail with related data.
   * Endpoint: GET /api/admin/users/:id
   * Route params: id (user UUID)
   *
   * Features:
   * - Returns complete user profile
   * - Includes ALL user documents
   * - Includes LATEST user summary (1 record max)
   * - Includes LAST 5 activity logs
   * - Comprehensive user overview in single request
   * - Security: Requires ADMIN role and valid JWT
   *
   * Message: "User details retrieved successfully"
   */
  @Get(':id')
  @ApiResponse({
    status: 200,
    description: `${USER_MANAGEMENT_CONSTANTS.MESSAGES.DETAIL_SUCCESS}. Returns user + all documents + latest summary + last 5 activity logs`,
    example: RESPONSES.userDetailSuccess,
  })
  @ApiResponse({
    status: 404,
    description: `${USER_MANAGEMENT_CONSTANTS.MESSAGES.USER_NOT_FOUND}`,
    example: RESPONSES.userNotFound,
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
  async getUserDetail(@Param() params: UserDetailDto) {
    return this.userManagementService.getUserDetail(params.id);
  }
}
