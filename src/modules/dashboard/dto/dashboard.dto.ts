import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsObject } from 'class-validator';

export class decideMatchDto {
  @ApiProperty({ example: 'approved' })
  @IsNotEmpty()
  @IsObject()
  status: string;

  @ApiProperty({ example: 'uuid' })
  @IsNotEmpty()
  @IsObject()
  match_id: string;
}
