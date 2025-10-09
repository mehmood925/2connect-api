import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  //  IsBoolean, IsDateString, IsEnum
} from 'class-validator';

export class UpdateProfileDto {
  @ApiProperty({ example: 'Mehmood' })
  @IsNotEmpty()
  @IsString()
  first_name: string;

  @ApiProperty({ example: 'Hussain' })
  @IsNotEmpty()
  @IsString()
  last_name: string;

  // @ApiProperty({ example: 'male', enum: ['male', 'female', 'other'] })
  // @IsNotEmpty()
  // @IsEnum(['male', 'female', 'other'])
  // gender: 'male' | 'female' | 'other';

  // @ApiProperty({ example: '1992-12-19', description: 'Date of birth in YYYY-MM-DD format' })
  // @IsNotEmpty()
  // @IsDateString()
  // date_of_birth: string;

  // @ApiProperty({ example: true })
  // @IsNotEmpty()
  // @IsBoolean()
  // email_notifications: boolean;

  // @ApiProperty({ example: true })
  // @IsNotEmpty()
  // @IsBoolean()
  // allow_matching: boolean;
}

export class UpdateAvatarDto {
  @ApiProperty({ example: 'url' })
  @IsNotEmpty()
  @IsString()
  url: string;
}
