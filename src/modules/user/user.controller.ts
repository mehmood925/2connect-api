import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  HttpStatus,
  HttpCode,
  UseInterceptors,
  ClassSerializerInterceptor,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiParam, ApiCookieAuth, ApiExcludeEndpoint } from '@nestjs/swagger';
import { UserService } from 'src/modules/user/user.service';
import { RegisterUserDto } from 'src/modules/user/dto/register-user.dto';
// import { Roles } from 'src/common/decorators/roles.decorator';
// import { RoleEnum } from 'src/common/enums';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';

@ApiTags('Users')
@Controller('users')
@UseInterceptors(ClassSerializerInterceptor)
@ApiCookieAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiExcludeEndpoint()
  async create(@Body() createUserDto: RegisterUserDto) {
    return this.userService.create(createUserDto);
  }
}
