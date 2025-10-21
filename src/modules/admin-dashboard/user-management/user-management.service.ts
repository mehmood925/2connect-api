import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Sequelize } from 'sequelize';
import { User } from 'src/common/entities/user.entity';
import { UserDocument } from 'src/common/entities/user-document.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { UserActivityLog } from 'src/common/entities/user-activity-log.entity';
import { ListUsersDto } from './dto/list-users.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import { RoleEnum } from 'src/common/enums';
import {
  calculateAge,
  capitalizeFirstLetter,
  formatOnboardingStatus,
  formatAccountStatus,
} from 'src/common/utils/formatting.util';

/**
 * UserManagementService
 * ---------------------
 * Purpose:
 * - Handle admin user management operations: listing, searching, detailed views.
 *
 * Summary:
 * - List users with pagination, filtering, and sorting.
 * - Search users by name/email (basic info only, max 20 results).
 * - Get detailed user view with documents, summary, and activity logs.
 *
 * Key responsibilities:
 * - Query optimization with eager loading.
 * - Filtering and search on name + email.
 * - Pagination with offset/limit.
 * - Return structured user data for admin dashboard.
 */
@Injectable()
export class UserManagementService {
  private readonly logger = new Logger(UserManagementService.name);

  constructor(
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(UserDocument) private readonly userDocumentModel: typeof UserDocument,
    @InjectModel(UserSummaries) private readonly userSummariesModel: typeof UserSummaries,
    @InjectModel(UserActivityLog) private readonly userActivityLogModel: typeof UserActivityLog,
  ) {}

  /**
   * List users with pagination, filtering, and sorting.
   * Summary:
   * - Returns paginated list of users with basic info.
   * - EXCLUDES admin users - only shows regular (USER role) users.
   * - Supports filtering by onboarding_status, is_active, gender.
   * - Supports searching on name/email combination.
   * - Supports sorting by created_at, updated_at, first_name, email.
   *
   * Inputs: dto with page, limit, sort, order, search, filters.
   * Returns: { data: User[], total: number, page: number, limit: number, totalPages: number }.
   */
  async listUsers(dto: ListUsersDto) {
    const {
      page = 1,
      limit = 10,
      sort = 'created_at',
      order = 'DESC',
      search,
      onboarding_status,
      account_status,
      gender,
    } = dto;

    // Validate limit (max 100)
    const validLimit = Math.min(limit, 100);
    const offset = (page - 1) * validLimit;

    // Build where clause - exclude admin users by filtering on role title
    const where: Record<string, unknown> = {
      '$role.title$': { [Op.ne]: RoleEnum.ADMIN },
    };

    // Search filter (name or email)
    if (search) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
      const whereObj = where as any;
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
      whereObj[Op.or] = [
        Sequelize.where(
          Sequelize.fn('CONCAT', Sequelize.col('first_name'), ' ', Sequelize.col('last_name')),
          Op.iLike,
          `%${search}%`,
        ),
        { email: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Status filters
    if (onboarding_status) {
      where.onboarding_status = onboarding_status;
    }

    // Handle account status filter (string comparison from DTO)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((account_status as any) === 'active') {
      where.is_active = true;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } else if ((account_status as any) === 'inactive') {
      where.is_active = false;
    }

    if (gender) {
      where.gender = gender;
    }

    // Execute query with pagination and join to Role table
    const { count, rows } = await this.userModel.findAndCountAll({
      where,
      attributes: [
        'id',
        'first_name',
        'last_name',
        'email',
        'gender',
        'date_of_birth',
        'onboarding_status',
        'is_active',
        'created_at',
        'updated_at',
      ],
      include: [{ association: 'role', required: true }],
      order: [[sort, order]],
      limit: validLimit,
      offset,
      subQuery: false,
    });

    const totalPages = Math.ceil(count / validLimit);

    // Map to simplified response format
    const formattedData = rows.map(user => ({
      id: user.id,
      full_name: `${user.first_name} ${user.last_name}`,
      email: user.email,
      gender: user.gender ? capitalizeFirstLetter(user.gender) : null,
      age: user.date_of_birth ? calculateAge(user.date_of_birth) : null,
      onboarding_status: user.onboarding_status
        ? formatOnboardingStatus(user.onboarding_status)
        : null,
      account_status: formatAccountStatus(user.is_active),
      created_at: user.created_at,
      updated_at: user.updated_at,
    }));

    this.logger.debug(`Listed users - Page: ${page}, Total: ${count} (excluding admins)`);

    return {
      data: formattedData,
      total: count,
      page,
      limit: validLimit,
      totalPages,
    };
  }

  /**
   * Search users by name/email (basic info only).
   * Summary:
   * - Returns max 20 results (no pagination).
   * - EXCLUDES admin users - only shows regular (USER role) users.
   * - Returns only: id, first_name, last_name, email, gender, age.
   * - Search on name (full name concat) or email (case-insensitive).
   *
   * Inputs: dto with query and optional limit.
   * Returns: { data: User[], total: number }.
   */
  async searchUsers(dto: SearchUsersDto) {
    const { query, limit = 20 } = dto;

    const validLimit = Math.min(limit, 20);

    // Build where clause - exclude admin users by filtering on role title
    const where: Record<string, unknown> = {
      '$role.title$': { [Op.ne]: RoleEnum.ADMIN },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
    const whereObj = where as any;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
    whereObj[Op.or] = [
      Sequelize.where(
        Sequelize.fn('CONCAT', Sequelize.col('first_name'), ' ', Sequelize.col('last_name')),
        Op.iLike,
        `%${query}%`,
      ),
      { email: { [Op.iLike]: `%${query}%` } },
    ];

    const results = await this.userModel.findAll({
      where,
      attributes: ['id', 'first_name', 'last_name', 'email', 'gender', 'date_of_birth'],
      include: [{ association: 'role', required: true }],
      limit: validLimit,
      subQuery: false,
    });

    this.logger.debug(
      `Searched users with query: "${query}", results: ${results.length} (excluding admins)`,
    );

    // Map to simplified response format
    const formattedData = results.map(user => ({
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      gender: user.gender ? capitalizeFirstLetter(user.gender) : null,
      age: user.date_of_birth ? calculateAge(user.date_of_birth) : null,
    }));

    return {
      data: formattedData,
      total: results.length,
    };
  }

  /**
   * Get detailed user information.
   * Summary:
   * - Returns full user info with related data.
   * - EXCLUDES admin users - cannot view admin user details.
   * - Includes: User profile, all documents, latest summary (1 record), activity logs (5 most recent).
   *
   * Inputs: userId (UUID).
   * Returns: User with documents, summary, and activity logs.
   * Throws: NotFoundException if user not found or is an admin.
   */
  async getUserDetail(userId: string) {
    // Fetch main user with role information
    const user = await this.userModel.findByPk(userId, {
      include: [{ association: 'role', required: true }],
    });

    if (!user) {
      this.logger.warn(`User detail not found: ${userId}`);
      throw new NotFoundException('User not found');
    }

    // Check if user is admin - if so, reject the request
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access
    if ((user.role as any)?.title === RoleEnum.ADMIN) {
      this.logger.warn(`Access denied: Attempted to view admin user details: ${userId}`);
      throw new NotFoundException('User not found');
    }

    // Fetch user documents (all)
    const documents = await this.userDocumentModel.findAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
    });

    // Fetch latest user summary (1 record only)
    const summary = await this.userSummariesModel.findOne({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
    });

    // Fetch activity logs (5 most recent)
    const activityLogs = await this.userActivityLogModel.findAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
      limit: 5,
    });

    this.logger.debug(`Fetched user detail: ${userId}`);

    // Format user data
    const formattedUser = {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      gender: user.gender ? capitalizeFirstLetter(user.gender) : null,
      age: user.date_of_birth ? calculateAge(user.date_of_birth) : null,
      date_of_birth: user.date_of_birth,
      bio: user.bio || null,
      objective: user.objective || null,
      avatar: user.avatar || null,
      linkedin_profile: user.linkedin_profile || null,
      onboarding_status: user.onboarding_status
        ? formatOnboardingStatus(user.onboarding_status)
        : null,
      is_active: user.is_active,
      account_status: formatAccountStatus(user.is_active),
      is_email_verified: user.is_email_verified,
      email_notifications: user.email_notifications,
      allow_matching: user.allow_matching,
      timezone: user.timezone || null,
      last_login_at: user.last_login_at || null,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };

    // Format documents
    const formattedDocuments = documents.map(doc => ({
      id: doc.id,
      user_id: doc.user_id,
      document_url: doc.url,
      document_type: doc.type || null,
      parsed_metadata: doc.parsed_metadata || null,
      created_at: doc.created_at,
      updated_at: doc.updated_at,
    }));

    // Format summary
    const formattedSummary = summary
      ? {
          id: summary.id,
          user_id: summary.user_id,
          summary_text: summary.summary,
          status: summary.status || null,
          version: summary.version || null,
          created_at: summary.created_at,
          updated_at: summary.updated_at,
        }
      : null;

    // Format activity logs
    const formattedActivityLogs = activityLogs.map(log => ({
      id: log.id,
      user_id: log.user_id,
      event_type: log.event_type,
      event_time: log.event_time,
      metadata: log.metadata || null,
      created_at: log.created_at,
    }));

    return {
      user: formattedUser,
      documents: formattedDocuments,
      summary: formattedSummary,
      activity_logs: formattedActivityLogs,
    };
  }
}
