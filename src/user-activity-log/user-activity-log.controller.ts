import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { UserActivityLogService } from './user-activity-log.service';
import { CreateUserActivityLogDto } from './dto/create-user-activity-log.dto';
import { UpdateUserActivityLogDto } from './dto/update-user-activity-log.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('User Activity Logs')
@Controller('user-activity-log')
export class UserActivityLogController {
  constructor(private readonly userActivityLogService: UserActivityLogService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createUserActivityLogDto: CreateUserActivityLogDto) {
    return this.userActivityLogService.create(createUserActivityLogDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.userActivityLogService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.userActivityLogService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(@Param('id') id: string, @Body() updateUserActivityLogDto: UpdateUserActivityLogDto) {
    return this.userActivityLogService.update(+id, updateUserActivityLogDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.userActivityLogService.remove(+id);
  }
}
