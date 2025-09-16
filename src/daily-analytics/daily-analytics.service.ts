import { Injectable } from '@nestjs/common';
import { CreateDailyAnalyticDto } from './dto/create-daily-analytic.dto';
import { UpdateDailyAnalyticDto } from './dto/update-daily-analytic.dto';

@Injectable()
export class DailyAnalyticsService {
  create(createDailyAnalyticDto: CreateDailyAnalyticDto) {
    return 'This action adds a new dailyAnalytic';
  }

  findAll() {
    return `This action returns all dailyAnalytics`;
  }

  findOne(id: number) {
    return `This action returns a #${id} dailyAnalytic`;
  }

  update(id: number, updateDailyAnalyticDto: UpdateDailyAnalyticDto) {
    return `This action updates a #${id} dailyAnalytic`;
  }

  remove(id: number) {
    return `This action removes a #${id} dailyAnalytic`;
  }
}
