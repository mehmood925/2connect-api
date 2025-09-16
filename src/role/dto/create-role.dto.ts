import { IsString, Length } from 'class-validator';

export class CreateRoleDto {
  @IsString()
  @Length(3, 100)
  title: string;
}
