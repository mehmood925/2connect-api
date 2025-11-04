// src/modules/ai-conversations/dto/initiate-ai-chat.dto.ts
// Purpose: Input shape for starting AI chat (MVP-safe, snake_case)

import { IsUUID, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InitiateAIChatDto {
  @ApiProperty({
    format: 'uuid',
    example: 'f0437514-3e82-4f95-8609-67b12f19b528',
    description: 'Match id for which AI chat will start',
  })
  @IsUUID()
  match_id!: string;

  @ApiProperty({
    format: 'uuid',
    example: 'd4153cda-da08-46bb-bcab-cec206d29ea3',
    description: 'Responder user id (other user in the match)',
  })
  @IsUUID()
  responder_id!: string;

  @ApiPropertyOptional({
    example: 'icebreaker_v1',
    description: 'Optional template key to seed AI conversation style',
  })
  @IsOptional()
  @IsString()
  template?: string;
}
