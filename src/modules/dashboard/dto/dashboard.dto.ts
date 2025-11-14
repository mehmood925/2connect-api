import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsObject,
  IsBoolean,
  IsOptional,
  IsString,
  IsInt,
  Min,
  IsEnum,
  IsDate,
  IsISO8601,
  Equals,
  IsNumberString,
} from 'class-validator';
import {
  StatusEnum,
  SubStatusEnum,
  AgentReviewStatusEnum,
  AgnetReviewSubStatusEnum,
} from 'src/common/utils/constants/list-matches.constant';

export class decideMatchDto {
  @ApiProperty({ example: 'approved' })
  @IsNotEmpty()
  @IsString()
  status: string;

  @ApiProperty({ example: 'uuid' })
  @IsNotEmpty()
  @IsString()
  match_id: string;
}

export class submitMatchFeedbackDto {
  @ApiProperty({ example: 'feedback' })
  @IsNotEmpty()
  @IsString()
  feedback: string;

  @ApiProperty({ example: 'uuid' })
  @IsNotEmpty()
  @IsString()
  match_id: string;
}

export class ListMatchesDto {
  @ApiProperty({
    example: 1,
    description: 'Page number starting from 1. Each page contains up to limit results.',
    required: false,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({
    example: 20,
    description: 'Results per page. Default: 20, Maximum: 100.',
    required: false,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @ApiProperty({
    enum: StatusEnum,
    description: 'Filter by status. Options: pending, approved, declined',
    required: false,
    default: StatusEnum.PENDING,
    example: StatusEnum.PENDING,
  })
  @IsOptional()
  @IsEnum(StatusEnum)
  status?: StatusEnum;

  @ApiProperty({
    enum: SubStatusEnum,
    description:
      'Filter by sub status. Options: all, awaiting_other, approved, passed_by_me, passed_by_other, passed',
    required: false,
    default: SubStatusEnum.ALL,
    example: SubStatusEnum.ALL,
  })
  @IsOptional()
  @IsEnum(SubStatusEnum)
  sub_status?: SubStatusEnum;

  @ApiProperty({
    example: '2025-01-01',
    description: 'Filter by match date. Format: YYYY-MM-DD',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  start_date?: Date;

  @ApiProperty({
    example: '2025-01-01',
    description: 'Filter by match date. Format: YYYY-MM-DD',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  end_date?: Date;

  @ApiProperty({ description: 'agent: 0' })
  @IsOptional()
  @IsNumberString()
  agent: string;
}

export class CountMatchesDto {
  @ApiProperty({
    example: '2025-01-01',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  start_date?: Date;

  @ApiProperty({
    example: '2025-01-01',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  end_date?: Date;

  @ApiProperty({ description: 'agent: 0' })
  @IsOptional()
  @IsNumberString()
  agent: string;
}

export class ListAgentReviewMatchesDto {
  @ApiProperty({
    example: 1,
    description: 'Page number starting from 1. Each page contains up to limit results.',
    required: false,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({
    example: 20,
    description: 'Results per page. Default: 20, Maximum: 100.',
    required: false,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @ApiProperty({
    enum: AgentReviewStatusEnum,
    description: 'Filter by status. Options: approved, declined',
    required: false,
    default: AgentReviewStatusEnum.APPROVED,
    example: AgentReviewStatusEnum.APPROVED,
  })
  @IsOptional()
  @IsEnum(AgentReviewStatusEnum)
  status?: AgentReviewStatusEnum;

  @ApiProperty({
    enum: AgnetReviewSubStatusEnum,
    description: 'Filter by sub status. Options: all',
    required: false,
    default: AgnetReviewSubStatusEnum.ALL,
    example: AgnetReviewSubStatusEnum.ALL,
  })
  @IsOptional()
  @IsEnum(AgnetReviewSubStatusEnum)
  sub_status?: AgnetReviewSubStatusEnum;

  @ApiProperty({
    example: '2025-01-01',
    description: 'Filter by match date. Format: YYYY-MM-DD',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  start_date?: Date;

  @ApiProperty({
    example: '2025-01-01',
    description: 'Filter by match date. Format: YYYY-MM-DD',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  end_date?: Date;

  @ApiProperty({ description: 'agent: 1 or 0' })
  @IsOptional()
  @IsNumberString()
  @Equals('1', { message: 'agent must always be 1' })
  agent: string;
}

export class CountAgentReviewMatchesDto {
  @ApiProperty({
    example: '2025-01-01',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  start_date?: Date;

  @ApiProperty({
    example: '2025-01-01',
    required: false,
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  end_date?: Date;

  @ApiProperty({ description: 'agent: 1 or 0' })
  @IsOptional()
  @IsNumberString()
  @Equals('1', { message: 'agent must always be 1' })
  agent: string;
}
