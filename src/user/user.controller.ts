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
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiCookieAuth,
  ApiBearerAuth,
  ApiExcludeEndpoint,
} from '@nestjs/swagger';
import { UserService } from './user.service';
import { RegisterUserDto } from './dto/create-user.dto';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';

@ApiTags('Users')
@Controller('users')
@UseInterceptors(ClassSerializerInterceptor)
// @ApiBearerAuth('access_token')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiExcludeEndpoint()
  @HttpCode(HttpStatus.CREATED)
  //@ApiOperation({ summary: 'Create a new user' })
  async create(@Body() createUserDto: RegisterUserDto) {
    return this.userService.register(createUserDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  @HttpCode(HttpStatus.OK)
  //@ApiOperation({ summary: 'Get all users' })
  async findAll() {
    const users = await this.userService.findAll();
    return {
      data: users,
      message: 'Users retrieved successfully',
    };
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  @HttpCode(HttpStatus.OK)
  //@ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', description: 'User ID' })
  async findOne(@Param('id') id: string) {
    return await this.userService.findById(id);
  }

  @Get('test/profile')
  @ApiExcludeEndpoint()
  @Roles(RoleEnum.USER, RoleEnum.ADMIN)
  //@ApiOperation({ summary: 'User profile' })
  async getProfile() {
    return { message: 'This is a USER or ADMIN profile route' };
  }

  @Get('test/admin-only')
  @ApiExcludeEndpoint()
  @Roles(RoleEnum.ADMIN)
  //@ApiOperation({ summary: 'Admin only endpoint' })
  async adminOnly() {
    return { message: 'This is an ADMIN-only route' };
  }

  @Get('test/public')
  @ApiExcludeEndpoint()
  //@ApiOperation({ summary: 'Public endpoint (no auth)' })
  async publicEndpoint() {
    return { message: 'This is a public route' };
  }
}
