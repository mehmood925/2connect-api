import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsObject, IsString } from 'class-validator';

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
