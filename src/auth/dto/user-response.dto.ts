import { ApiProperty } from '@nestjs/swagger';
import { User } from 'src/user/entities/user.entity';

export class UserResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  is_email_verified: boolean;

  @ApiProperty()
  created_at: Date;

  @ApiProperty()
  updated_at: Date;

  constructor(user: User) {
    this.id = user.id;
    this.email = user.email;
    this.is_email_verified = user.is_email_verified;
    this.created_at = user.created_at;
    this.updated_at = user.updated_at;
  }
}
