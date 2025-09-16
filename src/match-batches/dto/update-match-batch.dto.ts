import { PartialType } from '@nestjs/swagger';
import { CreateMatchBatchDto } from './create-match-batch.dto';

export class UpdateMatchBatchDto extends PartialType(CreateMatchBatchDto) {}
