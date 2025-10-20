import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

/**
 * SuperAdminLoginDto
 * ------------------
 * Purpose:
 * - Validate super-admin login credentials (email + password).
 *
 * Summary:
 * - Email must be a valid email format.
 * - Password is required as a string (bcrypt comparison done server-side).
 */
export class SuperAdminLoginDto {
  @ApiProperty({ example: 'superadmin@2connect.ai', description: 'Super-admin email address' })
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SuperAdmin@123', description: 'Super-admin password' })
  @IsNotEmpty()
  @IsString()
  password: string;
}
