import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { DailyAnalytics } from '../../common/entities/daily-analytic.entity';
import { UserActivityLog } from '../../common/entities/user-activity-log.entity';

@Module({
  imports: [SequelizeModule.forFeature([DailyAnalytics, UserActivityLog])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
