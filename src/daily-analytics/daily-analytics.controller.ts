import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { DailyAnalyticsService } from './daily-analytics.service';
import { CreateDailyAnalyticDto } from './dto/create-daily-analytic.dto';
import { UpdateDailyAnalyticDto } from './dto/update-daily-analytic.dto';

@Controller('daily-analytics')
export class DailyAnalyticsController {
  constructor(private readonly dailyAnalyticsService: DailyAnalyticsService) {}

  @Post()
  create(@Body() createDailyAnalyticDto: CreateDailyAnalyticDto) {
    return this.dailyAnalyticsService.create(createDailyAnalyticDto);
  }

  @Get()
  findAll() {
    return this.dailyAnalyticsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.dailyAnalyticsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDailyAnalyticDto: UpdateDailyAnalyticDto) {
    return this.dailyAnalyticsService.update(+id, updateDailyAnalyticDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.dailyAnalyticsService.remove(+id);
  }
}
