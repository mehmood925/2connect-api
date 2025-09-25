import { Injectable } from '@nestjs/common';
import { CreateDashboardDto } from './dto/create-dashboard.dto';
import { UpdateDashboardDto } from './dto/update-dashboard.dto';

@Injectable()
export class DashboardService {
  create(createDailyAnalyticDto: CreateDashboardDto) {
    return 'This action adds a new dailyAnalytic';
  }

  findAll() {
    return `This action returns all dailyAnalytics`;
  }

  findOne(id: number) {
    return `This action returns a #${id} dailyAnalytic`;
  }

  update(id: number, updateDailyAnalyticDto: UpdateDashboardDto) {
    return `This action updates a #${id} dailyAnalytic`;
  }

  remove(id: number) {
    return `This action removes a #${id} dailyAnalytic`;
  }
}
