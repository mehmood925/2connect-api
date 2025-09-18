import { Controller, Post, Body, Res, UseGuards, Request, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { SigninDto } from './dto/login.dto';
import { GoogleSignInDto } from './dto/google-signin.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/forgot-password.dto';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { AuthGuard } from '@nestjs/passport';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { ResendVerificationDto } from './dto/resend-verification-code.dto';
import { VerifyResetCodeDto } from './dto/verify-reset-code.dto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @ApiOperation({ summary: 'User registration' })
  @ApiResponse({ status: 201, description: 'User successfully registered', type: AuthResponseDto })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async register(@Body() signupDto: SignupDto, @Res({ passthrough: true }) res: Response) {
    const { user, email_verification_code, expires_at } = await this.authService.register(
      signupDto,
    );
    return {
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        is_email_verified: user.is_email_verified,
        role: user.role,
      },
      email_verification_code,
      expires_at,
    };
  }

  @Post('verify-email')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify user email using OTP' })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
    schema: {
      example: {
        message: 'Email verified successfully',
        user: {
          id: 'd2b6c320-9d12-4c21-9e20-8e76e893f121',
          email: 'test@example.com',
          is_email_verified: true,
          created_at: '2025-09-12T15:20:30.000Z',
          updated_at: '2025-09-12T15:22:10.000Z',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired code',
  })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
  ): Promise<{ user: UserResponseDto; access_token: string }> {
    return this.authService.verifyEmail(dto.email, dto.code);
  }

  @Post('resend-email-verification-code')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resend verification email OTP' })
  @ApiBody({ type: ResendVerificationDto })
  @ApiResponse({
    status: 200,
    description: 'Verification code resent successfully',
    schema: {
      example: {
        success: true,
        message: 'Verification code resent successfully',
      },
    },
  })
  async resendVerification(@Body() body: ResendVerificationDto) {
    return this.authService.resendVerificationCode(body.email);
  }

  @Post('signin')
  @HttpCode(200)
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({ status: 200, description: 'User successfully logged in', type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Account not active' })
  async signIn(@Body() signinDto: SigninDto, @Res({ passthrough: true }) res: Response) {
    const response = await this.authService.signin(signinDto);

    if (response.access_token)
      res.cookie('access_token', response.access_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 96 * 60 * 60 * 1000,
      });
    return response;
  }

  @Post('google-signin')
  @HttpCode(200)
  @ApiOperation({ summary: 'Google OAuth2 login' })
  @ApiResponse({
    status: 200,
    description: 'Google authentication successful',
    type: AuthResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Google authentication failed' })
  async googleSignIn(
    @Body() googleSignInDto: GoogleSignInDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, access_token } = await this.authService.googleSignIn(googleSignInDto);

    res.cookie('access_token', access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 96 * 60 * 60 * 1000,
    });

    return {
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        role: {
          id: user.role?.id,
          title: user.role?.title,
        },
      },
      access_token,
    };
  }

  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Request a password reset link' })
  @ApiResponse({ status: 200, description: 'Password reset link generated' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('verify-reset-password-code')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify 4-digit code and issue temporary reset token' })
  @ApiBody({ type: VerifyResetCodeDto })
  @ApiResponse({ status: 200, description: 'Password reset token generated' })
  async verifyResetCode(@Body() dto: { email: string; code: string }) {
    return this.authService.verifyResetCode(dto.email, dto.code);
  }

  @Post('reset-password')
  @HttpCode(200)
  @UseGuards(AuthGuard('temp-jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reset password using the reset token' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  async resetPassword(@Request() req, @Body() dto: ResetPasswordDto) {
    const userId = req.user.id;
    return this.authService.resetPassword(userId, dto.password);
  }

  @Post('update-password')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update Password' })
  @ApiResponse({ status: 200, description: 'Password updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid current password' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async updatePassword(@Request() req, @Body() dto: UpdatePasswordDto) {
    const userId = req.user.id;
    return this.authService.updatePassword(userId, dto.current_password, dto.new_password);
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'User logout' })
  @ApiResponse({
    status: 200,
    description: 'User successfully logged out',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async logout(@Request() req, @Res({ passthrough: true }) res: Response) {
    try {
      res.clearCookie('access_token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
      });
      return true;
    } catch (error) {
      res.clearCookie('access_token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
      });

      throw error;
    }
  }
}
