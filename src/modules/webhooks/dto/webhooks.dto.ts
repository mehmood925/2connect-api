// submit-onboarding-section.dto.ts
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsDefined,
  IsUUID,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  IsArray,
  ArrayUnique,
  ValidatorConstraintInterface,
  IsString,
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

export class UserMatchesReadyWebhookDto {
  @ApiProperty({ format: 'uuid', example: '1b4e28ba-2fa1-11d2-883f-0016d3cca427' })
  @IsUUID()
  batch_id!: string;

  @ApiProperty({ format: 'uuid', example: 'f9b37a1a-1a2b-4a7c-9a2e-7a4b0848c6e1' })
  @IsUUID()
  user_id!: string;

  @ApiProperty({ type: [MatchItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => MatchItemDto)
  @ArrayUnique((i: MatchItemDto) => i.target_user_id) // prevent duplicates
  matches!: MatchItemDto[];
}
