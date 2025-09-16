import { Module } from '@nestjs/common';
import { DailyAnalyticsService } from './daily-analytics.service';
import { DailyAnalyticsController } from './daily-analytics.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { DailyAnalytics } from './entities/daily-analytic.entity';

@Module({
  imports: [SequelizeModule.forFeature([DailyAnalytics])],
  controllers: [DailyAnalyticsController],
  providers: [DailyAnalyticsService],
})
export class DailyAnalyticsModule {}
