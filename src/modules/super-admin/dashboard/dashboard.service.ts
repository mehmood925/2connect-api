import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { RoleEnum } from 'src/common/enums';

/**
 * DashboardService
 * ----------------
 * Purpose:
 * - Handle dashboard-related operations for super-admin.
 *
 * Summary:
 * - Provides counts for users and summaries.
 */
@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(UserSummaries) private readonly userSummariesModel: typeof UserSummaries,
  ) {}

  /**
   * Get dashboard counts.
   * Summary:
   * - Returns total users (excluding admins), active users, and AI Generated Summaries.
   *
   * Returns: Array of { label: string, value: number }
   */
  async getDashboardCounts() {
    // Total users excluding admins
    const totalUsers = await this.userModel.count({
      where: { '$role.title$': { [require('sequelize').Op.ne]: RoleEnum.ADMIN } },
      include: [{ association: 'role', required: true }],
    });

    // Active users excluding admins
    const activeUsers = await this.userModel.count({
      where: {
        is_active: true,
        '$role.title$': { [require('sequelize').Op.ne]: RoleEnum.ADMIN },
      },
      include: [{ association: 'role', required: true }],
    });

    // AI Generated Summaries
    const totalSummaries = await this.userSummariesModel.count();

    this.logger.debug(`Dashboard counts: totalUsers=${totalUsers}, activeUsers=${activeUsers}, totalSummaries=${totalSummaries}`);

    return [
      { label: 'Total Users', value: totalUsers },
      { label: 'Active Users', value: activeUsers },
      { label: 'AI Generated Summaries', value: totalSummaries },
    ];
  }
}