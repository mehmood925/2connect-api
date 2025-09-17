import { ApiProperty } from '@nestjs/swagger';
import { User } from 'src/user/entities/user.entity';

export class UserResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  is_email_verified: boolean;

  @ApiProperty()
  role: object;

  // @ApiProperty()
  // created_at: Date;

  // @ApiProperty()
  // updated_at: Date;

  constructor(user: User) {
    this.id = user.id;
    this.first_name = user.first_name;
    this.last_name = user.last_name;
    this.email = user.email;
    this.is_email_verified = user.is_email_verified;
    this.role = user.role;
    
    // this.created_at = user.created_at;
    // this.updated_at = user.updated_at;
  }
}
