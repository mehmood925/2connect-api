import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, Length } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ example: 'test@example.com', description: 'Email of the user' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '1234', description: '4-digit OTP code received by email' })
  @IsNotEmpty()
  @Length(4, 4)
  code: string;
}
