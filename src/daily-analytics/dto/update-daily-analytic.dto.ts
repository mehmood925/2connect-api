import { PartialType } from '@nestjs/swagger';
import { CreateDailyAnalyticDto } from './create-daily-analytic.dto';

export class UpdateDailyAnalyticDto extends PartialType(CreateDailyAnalyticDto) {}
