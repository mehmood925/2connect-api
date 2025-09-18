import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, MinLength } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'john.doe@example.com', description: 'User email address' })
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  // @ApiProperty({ example: 'john.doe@example.com', description: 'User email address' })
  // @IsEmail()
  // email: string;

  @ApiProperty({ example: 'newStrongPassword123', description: 'New password for the account' })
  @IsNotEmpty()
  @MinLength(8)
  password: string;

  // @ApiProperty({ example: 'otp-code-from-email', description: 'OTP code sent via email' })
  // @IsNotEmpty()
  // code: string;
}
