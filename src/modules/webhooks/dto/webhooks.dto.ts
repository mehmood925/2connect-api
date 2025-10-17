// submit-onboarding-section.dto.ts
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsUUID,
  ValidateNested,
  ValidatorConstraint,
  IsArray,
  ArrayUnique,
  ValidatorConstraintInterface,
  IsString,
  ArrayMinSize,
  IsOptional,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

@ValidatorConstraint({ name: 'StringNumberOrObject', async: false })
class StringNumberOrObject implements ValidatorConstraintInterface {
  validate(value: any): boolean {
    if (value === null || value === undefined) return false;
    const t = typeof value;
    return t === 'string' || t === 'number' || t === 'object'; // objects (incl. arrays) allowed
  }
  defaultMessage(): string {
    return 'answer must be a string, number, or object';
  }
}

export class MatchItemDto {
  @ApiProperty({ format: 'uuid', example: '8d8b7b26-4c9f-4a1e-8f1b-4d0f0a2b9eaa' })
  @IsUUID()
  target_user_id!: string; // keep snake_case to match incoming JSON

  @ApiProperty({ format: 'string', example: 'Product Manager' })
  @IsString()
  target_user_designation!: string; // keep snake_case to match incoming JSON
}

export class MatchesItemDto {
  @ApiProperty({ format: 'uuid', example: '8d8b7b26-4c9f-4a1e-8f1b-4d0f0a2b9eaa' })
  @IsUUID()
  user_a_id!: string; // keep snake_case to match incoming JSON

  @ApiProperty({ format: 'string', example: 'Product Manager' })
  @IsString()
  user_a_designation!: string; // keep snake_case to match incoming JSON

  @ApiProperty({ format: 'uuid', example: '8d8b7b26-4c9f-4a1e-8f1b-4d0f0a2b9eaa' })
  @IsUUID()
  user_b_id!: string; // keep snake_case to match incoming JSON

  @ApiProperty({ format: 'string', example: 'Product Manager' })
  @IsString()
  user_b_designation!: string; // keep snake_case to match incoming JSON
}

export class UserMatchesReadyWebhookDto {
  @ApiProperty({ format: 'uuid', example: '1b4e28ba-2fa1-11d2-883f-0016d3cca427' })
  @IsUUID()
  batch_id!: string;

  @ApiProperty({ format: 'uuid', example: 'f9b37a1a-1a2b-4a7c-9a2e-7a4b0848c6e1' })
  @IsUUID()
  user_id!: string;

  @ApiProperty({ type: [MatchItemDto] })
  @IsArray()
  // @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => MatchItemDto)
  @ArrayUnique((i: MatchItemDto) => i.target_user_id) // prevent duplicates
  matches!: MatchItemDto[];
}

export class MatchesReadyWebhookDto {
  @ApiProperty({ format: 'uuid', example: '1b4e28ba-2fa1-11d2-883f-0016d3cca427' })
  @IsUUID()
  batch_id!: string;

  @ApiProperty({ type: [MatchesItemDto] })
  @IsArray()
  // @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => MatchesItemDto)
  // @ArrayUnique((i: MatchesItemDto) => i.user_a_id) // prevent duplicates
  matches!: MatchesItemDto[];
}

export class SummaryReadyDto {
  @ApiProperty({ format: 'uuid', example: '8d8b7b26-4c9f-4a1e-8f1b-4d0f0a2b9eaa' })
  @IsUUID()
  user_id: string;

  // @ApiProperty({ format: 'uuid', example: '8d8b7b26-4c9f-4a1e-8f1b-4d0f0a2b9eaa' })
  // @IsUUID()
  // summary_id: string;

  @ApiProperty({ format: 'string', example: 'Sample Summary' })
  @IsString()
  summary: string;
}

export class AiChatMessageDto {
  @IsUUID()
  sender_id!: string; // must be either initiator_id or responder_id

  @IsString()
  content!: string;

  @IsOptional()
  metadata?: Record<string, any>;
}

export class AiChatReadyDto {
  @IsUUID()
  initiator_id!: string; // will be mapped to user_a_id

  @IsUUID()
  responder_id!: string; // will be mapped to user_b_id

  @IsUUID()
  match_id!: string;

  @IsString()
  ai_remarks!: string; // 2–3 words, short AI comment like: "Strong fit"

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AiChatMessageDto)
  conversation_data: AiChatMessageDto[];

  @IsOptional()
  compatibility_score?: number; // optional AI metrics (tokens, cost, etc.)
}
