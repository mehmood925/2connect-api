import { Controller, Post, Body, Res, UseGuards, Request, HttpCode } from '@nestjs/common';
import { ApiTags, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { SuperAdminAuthService } from './super-admin-auth.service';
import { SuperAdminLoginDto } from './dto/super-admin-login.dto';
import { RESPONSES } from 'src/common/responses';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { RolesGuard } from 'src/common/guards/roles.guard';

/**
 * SuperAdminAuthController
 * -----------------------
 * Purpose:
 * - Expose super-admin-only authentication endpoints.
 *
 * Summary:
 * - All endpoints require SUPER_ADMIN role verification.
 * - Uses DTOs for validation and Swagger decorators for API documentation.
 * - Sets/clears an HTTP-only "access_token" cookie.
 * - Uses `@Res({ passthrough: true })` for cookie handling while returning JSON.
 * - Delegates business logic to SuperAdminAuthService (controller stays thin).
 */
@ApiTags('Super-Admin Authentication')
@Controller('super-admin/auth')
export class SuperAdminAuthController {
  constructor(private readonly superAdminAuthService: SuperAdminAuthService) {}

  /**
   * Super-admin login endpoint.
   * Sets an HTTP-only cookie and returns user + access_token.
   */
  @Post('login')
  @HttpCode(200)
  @ApiBody({ type: SuperAdminLoginDto })
  @ApiResponse({
    status: RESPONSES.superadminLoginSuccess.code,
    description: RESPONSES.superadminLoginSuccess.message,
    example: RESPONSES.superadminLoginSuccess,
  })
  @ApiResponse({
    status: RESPONSES.superadminLoginInvalidCredentials.code,
    description: RESPONSES.superadminLoginInvalidCredentials.message,
    example: RESPONSES.superadminLoginInvalidCredentials,
  })
  async login(@Body() dto: SuperAdminLoginDto, @Res({ passthrough: true }) res: Response) {
    const response = await this.superAdminAuthService.login(dto, res);
    return response;
  }

  /**
   * Super-admin logout endpoint.
   * Clears the access_token cookie.
   */
  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleEnum.SUPER_ADMIN)
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.superadminLogoutSuccess.code,
    description: RESPONSES.superadminLogoutSuccess.message,
    example: RESPONSES.superadminLogoutSuccess,
  })
  @ApiResponse({
    status: RESPONSES.superadminAccessDenied.code,
    description: RESPONSES.superadminAccessDenied.message,
    example: RESPONSES.superadminAccessDenied,
  })
  logout(@Request() req, @Res({ passthrough: true }) res: Response) {
    return this.superAdminAuthService.logout(res);
  }
}
