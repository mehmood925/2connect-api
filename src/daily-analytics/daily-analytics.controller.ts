import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { DailyAnalyticsService } from './daily-analytics.service';
import { CreateDailyAnalyticDto } from './dto/create-daily-analytic.dto';
import { UpdateDailyAnalyticDto } from './dto/update-daily-analytic.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Daily Analytics')
@Controller('daily-analytics')
export class DailyAnalyticsController {
  constructor(private readonly dailyAnalyticsService: DailyAnalyticsService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createDailyAnalyticDto: CreateDailyAnalyticDto) {
    return this.dailyAnalyticsService.create(createDailyAnalyticDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.dailyAnalyticsService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.dailyAnalyticsService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(@Param('id') id: string, @Body() updateDailyAnalyticDto: UpdateDailyAnalyticDto) {
    return this.dailyAnalyticsService.update(+id, updateDailyAnalyticDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.dailyAnalyticsService.remove(+id);
  }
}
