import { Controller, Post, Body, Res, UseGuards, Request, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import { AuthService } from 'src/modules/auth/auth.service';
import { RESPONSES } from 'src/common/responses';
import {
  SigninDto,
  SignupDto,
  GoogleSigninDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  UpdatePasswordDto,
  VerifyEmailDto,
  ResendVerificationDto,
  VerifyResetPasswordCodeDto,
} from 'src/modules/auth/dto/auth.dto';

/**
 * Authentication endpoints for the public app.
 * - Uses DTOs for validation/typing
 * - Uses Swagger decorators for docs
 * - Sets/clears HTTP-only cookie for access_token where needed
 *
 * NOTE:
 * - We use `@Res({ passthrough: true })` so we can both set cookies AND return JSON objects
 *   that still pass through Nest's response pipeline.
 * - Prefer to keep controller slim; business logic stays in AuthService.
 */
@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Email/password signup.
   * Returns user (safe fields only) + email verification code meta.
   */
  @Post('signup')
  @ApiBody({ type: SignupDto })
  @ApiResponse({
    status: RESPONSES.signupSuccessResponse.code,
    description: RESPONSES.signupSuccessResponse.message,
    example: RESPONSES.signupSuccessResponse,
  })
  @ApiResponse({
    status: RESPONSES.signupAccountALreadyExistsResponse.code,
    description: RESPONSES.signupAccountALreadyExistsResponse.message,
    example: RESPONSES.signupAccountALreadyExistsResponse,
  })
  async register(@Body() signupDto: SignupDto, @Res({ passthrough: true }) res: Response) {
    // Service handles hashing, role assignment, verification code creation, etc.
    const response = await this.authService.register(signupDto);
    const { user, email_verification_code, expires_at } = response;

    // Return only safe fields to client; do NOT return password/secret fields.
    return {
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        is_email_verified: user.is_email_verified,
        role: user.role, // optional: map to {id,title} to keep surface thin
      },
      email_verification_code,
      expires_at,
    };
  }

  /**
   * Verify email using code sent after signup.
   * 200 even on failures is okay if RESPONSES contains proper `code` in body,
   * but consider returning 4xx on invalid/expired code for stricter APIs.
   */
  @Post('verify-email')
  @HttpCode(200)
  @ApiBody({ type: VerifyEmailDto })
  @ApiResponse({
    status: RESPONSES.verifyEmailSuccessResponse.code,
    description: RESPONSES.verifyEmailSuccessResponse.message,
    example: RESPONSES.verifyEmailSuccessResponse,
  })
  @ApiResponse({
    status: RESPONSES.verifyEmailCodeExpiredResponse.code,
    description: RESPONSES.verifyEmailCodeExpiredResponse.message,
    example: RESPONSES.verifyEmailCodeExpiredResponse,
  })
  async verifyEmail(@Body() dto: VerifyEmailDto, @Res({ passthrough: true }) res: Response) {
    // TODO: Add `await` (service likely returns Promise)
    const response = this.authService.verifyEmail(dto.email, dto.code);
    return response;
  }

  /**
   * Resend email verification code.
   */
  @Post('resend-email-verification-code')
  @HttpCode(200)
  @ApiBody({ type: ResendVerificationDto })
  @ApiResponse({
    status: RESPONSES.resendVerificationCodeSuccess.code,
    description: RESPONSES.resendVerificationCodeSuccess.message,
    example: RESPONSES.resendVerificationCodeSuccess,
  })
  @ApiResponse({
    status: RESPONSES.resendVerificationCodeEmailAlreadyVerified.code,
    description: RESPONSES.resendVerificationCodeEmailAlreadyVerified.message,
    example: RESPONSES.resendVerificationCodeEmailAlreadyVerified,
  })
  async resendVerification(
    @Body() body: ResendVerificationDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    // TODO: Add `await` if service is async
    const response = this.authService.resendVerificationCode(body.email);
    return response;
  }

  /**
   * Email/password signin.
   * Sets `access_token` as HTTP-only cookie for web; also returns response JSON.
   */
  @Post('signin')
  @HttpCode(200)
  @ApiBody({ type: SigninDto })
  @ApiResponse({
    status: RESPONSES.signinSuccess.code,
    description: RESPONSES.signinSuccess.message,
    example: RESPONSES.signinSuccess,
  })
  @ApiResponse({
    status: RESPONSES.signinIncorrectCredentials.code,
    description: RESPONSES.signinIncorrectCredentials.message,
    example: RESPONSES.signinIncorrectCredentials,
  })
  async signIn(@Body() signinDto: SigninDto, @Res({ passthrough: true }) res: Response) {
    const response = await this.authService.signin(signinDto);

    // Write auth cookie for browser usage.
    if (response.access_token)
      res.cookie('access_token', response.access_token, {
        httpOnly: true, // protects against XSS
        secure: process.env.NODE_ENV === 'production', // secure only on HTTPS in prod
        sameSite: 'strict', // reduce CSRF
        maxAge: 96 * 60 * 60 * 1000, // 96 hours
      });

    return response;
  }

  /**
   * Google sign-in/up.
   * Accepts GoogleSigninDto (idToken/access_token depending on your flow).
   * Sets access_token cookie like email-password flow.
   */
  @Post('google-signin')
  @HttpCode(200)
  @ApiBody({ type: GoogleSigninDto })
  @ApiResponse({
    status: RESPONSES.googleSigninSuccess.code,
    description: RESPONSES.googleSigninSuccess.message,
    example: RESPONSES.googleSigninSuccess,
  })
  async googleSignin(
    @Body() googleSigninDto: GoogleSigninDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const response = await this.authService.googleSignIn(googleSigninDto);
    const { user, access_token, googleData } = response;

    // Issue same cookie policy as /signin for consistency.
    res.cookie('access_token', access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 96 * 60 * 60 * 1000,
    });

    // Keep the response minimal & consistent with /signin.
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
      access_token, // optional: omit if you rely only on cookie on web
      googleData, // optional: remove in prod if not needed by FE
    };
  }

  /**
   * Forgot password: send code/link to email.
   * TIP: throttle/always 200 to avoid account enumeration.
   */
  @Post('forgot-password')
  @HttpCode(200)
  @ApiBody({ type: ForgotPasswordDto })
  @ApiResponse({
    status: RESPONSES.forgotPassworduccess.code, // NOTE: typo in key name "uccess"
    description: RESPONSES.forgotPassworduccess.message,
    example: RESPONSES.forgotPassworduccess,
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Res({ passthrough: true }) res: Response) {
    // TODO: Add `await`
    const response = this.authService.forgotPassword(dto.email);
    return response;
  }

  /**
   * Verify the code sent for resetting password (pre-step).
   * Could return a temp JWT to authorize /reset-password.
   */
  @Post('verify-reset-password-code')
  @HttpCode(200)
  @ApiBody({ type: VerifyResetPasswordCodeDto })
  @ApiResponse({
    status: RESPONSES.verifyResetPasswordCodeSuccess.code,
    description: RESPONSES.verifyResetPasswordCodeSuccess.message,
    example: RESPONSES.verifyResetPasswordCodeSuccess,
  })
  @ApiResponse({
    status: RESPONSES.verifyResetPasswordCodeFailure.code,
    description: RESPONSES.verifyResetPasswordCodeFailure.message,
    example: RESPONSES.verifyResetPasswordCodeFailure,
  })
  async verifyResetPasswordCode(
    @Body() dto: VerifyResetPasswordCodeDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    // TODO: Add `await`
    const response = this.authService.verifyResetPasswordCode(dto.email, dto.code);
    return response;
  }

  /**
   * Reset password using a temporary auth (guard = 'temp-jwt').
   * Requires a valid temp token from previous step.
   */
  @Post('reset-password')
  @HttpCode(200)
  @UseGuards(AuthGuard('temp-jwt')) // validates the short-lived reset token
  @ApiBearerAuth()
  @ApiBody({ type: ResetPasswordDto })
  @ApiResponse({
    status: RESPONSES.resetPasswordSuccess.code,
    description: RESPONSES.resetPasswordSuccess.message,
    example: RESPONSES.resetPasswordSuccess,
  })
  async resetPassword(
    @Request() req,
    @Body() dto: ResetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id; // set by temp-jwt strategy

    // TODO: Add `await`
    const response = this.authService.resetPassword(userId, dto.password);
    return response;
  }

  /**
   * Update password for authenticated users (guard = 'jwt').
   */
  @Post('update-password')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiBody({ type: UpdatePasswordDto })
  @ApiResponse({
    status: RESPONSES.updatePasswordSuccess.code,
    description: RESPONSES.updatePasswordSuccess.message,
    example: RESPONSES.updatePasswordSuccess,
  })
  @ApiResponse({
    status: RESPONSES.updatePasswordIncorrectCreds.code,
    description: RESPONSES.updatePasswordIncorrectCreds.message,
    example: RESPONSES.updatePasswordIncorrectCreds,
  })
  async updatePassword(
    @Request() req,
    @Body() dto: UpdatePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;

    // TODO: Add `await`
    const response = this.authService.updatePassword(
      userId,
      dto.current_password,
      dto.new_password,
    );
    return response;
  }

  /**
   * Logout current session.
   * Clears the access_token cookie (stateless JWT); if you track server sessions,
   * also revoke/blacklist token server-side.
   */
  @Post('logout')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.logoutSuccess.code,
    description: RESPONSES.logoutSuccess.message,
    example: RESPONSES.logoutSuccess,
  })
  async logout(@Request() req, @Res({ passthrough: true }) res: Response) {
    // Remove cookie on the browser.
    res.clearCookie('access_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });

    // Consider returning a response object with standardized shape
    // (e.g., { code, message, result }) via an interceptor.
    return true;
  }
}
