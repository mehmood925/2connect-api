import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdatePasswordDto {
  @ApiProperty({
    example: 'Password123!',
    description: 'The current password of the user',
  })
  @IsString()
  current_password: string;

  @ApiProperty({
    example: 'NewStrongPassword456!',
    description: 'The new password (must be at least 8 characters long)',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  new_password: string;
}
