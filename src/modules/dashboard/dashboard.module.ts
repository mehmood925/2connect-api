import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { DashboardService } from 'src/modules/dashboard/dashboard.service';
import { DashboardController } from 'src/modules/dashboard/dashboard.controller';
import { DailyAnalytics } from 'src/common/entities/daily-analytics.entity';
import { UserActivityLog } from 'src/common/entities/user-activity-log.entity';

@Module({
  imports: [SequelizeModule.forFeature([DailyAnalytics, UserActivityLog])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
