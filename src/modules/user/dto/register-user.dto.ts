import { IsEmail, IsString, MinLength, IsBoolean, IsNotEmpty, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// export class RegisterUserDto {
//   @ApiProperty({ example: 'John' })
//   @IsNotEmpty()
//   @IsString()
//   @Matches(/^[a-zA-Z]+$/, { message: 'First name must contain only letters' })
//   first_name: string;

//   @ApiProperty({ example: 'Doe' })
//   @IsNotEmpty()
//   @IsString()
//   @Matches(/^[a-zA-Z]+$/, { message: 'Last name must contain only letters' })
//   last_name: string;

//   @ApiProperty({ example: 'john.doe@example.com' })
//   @IsNotEmpty()
//   @IsEmail()
//   email: string;

//   @ApiProperty({ example: 'Password123!' })
//   @IsNotEmpty()
//   @MinLength(8)
//   @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
//     message:
//       'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character',
//   })
//   password: string;
// }

// export class RegisterUserWithGoogleDto {
//   @ApiProperty({ example: 'John' })
//   @IsNotEmpty()
//   @IsString()
//   @Matches(/^[a-zA-Z]+$/, { message: 'First name must contain only letters' })
//   first_name: string;

//   @ApiProperty({ example: 'Doe' })
//   @IsNotEmpty()
//   @IsString()
//   @Matches(/^[a-zA-Z]+$/, { message: 'Last name must contain only letters' })
//   last_name: string;

//   @ApiProperty({ example: 'john.doe@example.com' })
//   @IsNotEmpty()
//   @IsEmail()
//   email: string;

//   @ApiProperty({ example: 'Password123!' })
//   @IsNotEmpty()
//   @MinLength(8)
//   @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
//     message:
//       'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character',
//   })
//   password: string;

//   @ApiProperty({ example: 'provider' })
//   @IsNotEmpty()
//   @IsString()
//   provider: string;

//   @ApiProperty({ example: 'picture url' })
//   @IsNotEmpty()
//   @IsString()
//   avatar: string;

//   @ApiProperty({ example: 'is_email_verified' })
//   @IsNotEmpty()
//   @IsBoolean()
//   is_email_verified: boolean;
// }
