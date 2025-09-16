import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { User } from 'src/user/entities/user.entity';
import { Role } from 'src/role/entities/role.entity';

@Exclude()
export class AuthResponseDto {
  @Expose()
  @ApiProperty()
  access_token: string;

  @Expose()
  @ApiProperty()
  user: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: Role;
    is_email_verified: boolean;
    onboarding_status: string;
  };

  constructor(user: User, accessToken: string) {
    this.access_token = accessToken;
    this.user = {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      role: user.role,
      is_email_verified: user.is_email_verified,
      onboarding_status: user.onboarding_status,
    };
  }
}
