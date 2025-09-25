import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { CreateDashboardDto } from './dto/create-dashboard.dto';
import { UpdateDashboardDto } from './dto/update-dashboard.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dailyAnalyticsService: DashboardService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createDailyAnalyticDto: CreateDashboardDto) {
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
  update(@Param('id') id: string, @Body() updateDailyAnalyticDto: UpdateDashboardDto) {
    return this.dailyAnalyticsService.update(+id, updateDailyAnalyticDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.dailyAnalyticsService.remove(+id);
  }
}
