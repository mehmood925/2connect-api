import { Controller, Post, Body, Res, UseGuards, Request, HttpCode } from '@nestjs/common';
import { ApiTags, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { AdminAuthService } from './auth.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { RESPONSES } from 'src/common/responses';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';

/**
 * AdminAuthController
 * -------------------
 * Purpose:
 * - Expose admin-only authentication endpoints.
 *
 * Summary:
 * - All endpoints require SUPER_ADMIN role verification.
 * - Uses DTOs for validation and Swagger decorators for API documentation.
 * - Sets/clears an HTTP-only "access_token" cookie.
 * - Uses `@Res({ passthrough: true })` for cookie handling while returning JSON.
 * - Delegates business logic to AdminAuthService (controller stays thin).
 */
@ApiTags('Admin Authentication')
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  /**
   * Admin login endpoint.
   * Sets an HTTP-only cookie and returns user + access_token.
   */
  @Post('login')
  @HttpCode(200)
  @ApiBody({ type: AdminLoginDto })
  @ApiResponse({
    status: RESPONSES.adminLoginSuccess.code,
    description: RESPONSES.adminLoginSuccess.message,
    example: RESPONSES.adminLoginSuccess,
  })
  @ApiResponse({
    status: RESPONSES.adminLoginInvalidCredentials.code,
    description: RESPONSES.adminLoginInvalidCredentials.message,
    example: RESPONSES.adminLoginInvalidCredentials,
  })
  async login(@Body() dto: AdminLoginDto, @Res({ passthrough: true }) res: Response) {
    const response = await this.adminAuthService.login(dto, res);
    return response;
  }

  /**
   * Admin logout endpoint.
   * Clears the access_token cookie.
   */
  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleEnum.ADMIN)
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.adminLogoutSuccess.code,
    description: RESPONSES.adminLogoutSuccess.message,
    example: RESPONSES.adminLogoutSuccess,
  })
  @ApiResponse({
    status: RESPONSES.adminAccessDenied.code,
    description: RESPONSES.adminAccessDenied.message,
    example: RESPONSES.adminAccessDenied,
  })
  logout(@Request() req, @Res({ passthrough: true }) res: Response) {
    return this.adminAuthService.logout(res);
  }
}
