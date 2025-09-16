import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class GoogleSignInDto {
  @ApiProperty({ description: 'Google OAuth2 token' })
  @IsNotEmpty()
  @IsString()
  token: string;
}
