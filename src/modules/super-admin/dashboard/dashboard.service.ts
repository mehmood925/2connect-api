import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { RoleEnum } from 'src/common/enums';
import { StatisticsVisibilityEnum } from 'src/common/utils/constants/dashboard.constant';
import { DayjsHelper } from 'src/common/utils/dayjs.helper';
import { UserSignupStatisticsDto } from './dto/user-signup-statistics.dto';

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
      where: { '$role.title$': { [Op.ne]: RoleEnum.ADMIN } },
      include: [{ association: 'role', required: true }],
    });

    // Active users excluding admins
    const activeUsers = await this.userModel.count({
      where: {
        is_active: true,
        '$role.title$': { [Op.ne]: RoleEnum.ADMIN },
      },
      include: [{ association: 'role', required: true }],
    });

    // AI Generated Summaries
    const totalSummaries = await this.userSummariesModel.count();

    this.logger.debug(
      `Dashboard counts: totalUsers=${totalUsers}, activeUsers=${activeUsers}, totalSummaries=${totalSummaries}`,
    );

    return [
      { label: 'Total Users', value: totalUsers },
      { label: 'Active Users', value: activeUsers },
      { label: 'AI Generated Summaries', value: totalSummaries },
    ];
  }

  /**
   * Get user signup statistics.
   * Summary:
   * - Returns user signup counts for the last 6 periods (weeks or months).
   * - Excludes admin users.
   * - Week1/Month1 = most recent period, Week6/Month6 = oldest period.
   *
   * Params:
   * - filters: 'week' (default) or 'month'
   *
   * Returns: Array of { label: string, value: number }
   */
  async getUserSignupStatistics(filters: UserSignupStatisticsDto) {
    const { visibility = StatisticsVisibilityEnum.WEEK } = filters;
    const signupsData: { label: string; value: number }[] = [];
    const periods = 6;

    // Get date ranges based on visibility mode
    const dateRanges =
      visibility === StatisticsVisibilityEnum.WEEK
        ? DayjsHelper.getLastNWeeks(periods)
        : DayjsHelper.getLastNMonths(periods);

    // Fetch counts for each period
    for (let i = 0; i < dateRanges.length; i++) {
      const { startDate, endDate } = dateRanges[i];

      const count = await this.userModel.count({
        where: {
          created_at: {
            [Op.gte]: startDate,
            [Op.lte]: endDate,
          },
          '$role.title$': { [Op.ne]: RoleEnum.ADMIN },
        },
        include: [{ association: 'role', required: true }],
      });

      const label = `${visibility === StatisticsVisibilityEnum.WEEK ? 'Week' : 'Month'} ${i + 1}`;
      signupsData.push({ label, value: count });
    }

    this.logger.debug(
      `User signup statistics (${visibility}): ${signupsData
        .map(d => `${d.label}=${d.value}`)
        .join(', ')}`,
    );

    return signupsData;
  }
}
