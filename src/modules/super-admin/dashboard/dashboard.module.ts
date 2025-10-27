import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

/**
 * DashboardModule
 * ---------------
 * Purpose:
 * - Module for dashboard-related operations.
 *
 * Summary:
 * - Provides dashboard counts for super-admin.
 */
@Module({
  imports: [SequelizeModule.forFeature([User, UserSummaries])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
