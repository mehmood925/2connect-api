import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { UserService } from 'src/user/user.service';
import { SignupDto } from './dto/signup.dto';
import { SigninDto } from './dto/login.dto';
import { AccountNotActiveException, GoogleAuthException } from './exceptions/auth.exceptions';
import { GoogleSignInDto } from './dto/google-signin.dto';
import { User } from 'src/user/entities/user.entity';
import { CodeTypeEnum, ProviderEnum } from 'src/shared/enums';
import { VerificationCodeService } from 'src/verification-code/verification-code.service';
import { UserResponseDto } from './dto/user-response.dto';
import { Role } from 'src/role/entities/role.entity';

@Injectable()
export class AuthService {
  private googleClient: OAuth2Client;

  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly verificationCodeService: VerificationCodeService,
  ) {
    this.googleClient = new OAuth2Client(this.configService.get('GOOGLE_CLIENT_ID'));
  }

  /**
   * Registers a new user in the system.
   * - Creates user record
   * - Generates and saves an email verification code
   * - Sends (logs) OTP for email verification
   * - Returns user without access token until email verification
   */
  async register(
    signupDto: SignupDto,
  ): Promise<{ user: any; email_verification_code: string; expires_at: Date }> {
    const user = await this.userService.register(signupDto);

    const verificationCode = await this.verificationCodeService.createCode(
      user.id,
      CodeTypeEnum.EMAIL_VERIFICATION,
    );
    console.log({ verificationCode });
    console.log(`Send email to ${user.email} with OTP: ${verificationCode.code}`);

    return {
      user,
      email_verification_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  }

  /**
   * Verifies a user's email with the given OTP code.
   * - Validates user existence
   * - Validates OTP code
   * - Marks email as verified
   * - Issues JWT access token
   */
  async verifyEmail(
    email: string,
    code: string,
  ): Promise<{ user: UserResponseDto; access_token: string }> {
    const user = await this.userService.findOne({
      where: {
        email,
        is_email_verified: false,
        is_active: true,
        deleted_at: null,
      },
      attributes: ['id', 'email', 'is_email_verified'],
      include: [
        {
          model: Role,
          attributes: ['id', 'title'],
        },
      ],
      raw: true,
      nest: true,
    });
    // console.log({user})
    if (!user) {
      throw new BadRequestException('Invalid or expired code');
    }

    const verificationCode = await this.verificationCodeService.validateCode(
      user.id,
      code,
      CodeTypeEnum.EMAIL_VERIFICATION,
    );
    // console.log({verificationCode})
    await this.verificationCodeService.consumeCode(verificationCode);

    user.is_email_verified = true;
    await this.userService.update(
      {
        is_email_verified: true,
      },
      {
        where: {
          id: user.id,
        },
      },
    );

    console.log(`Email ${email} successfully verified.`);

    const accessToken = this.generateToken(user);

    return {
      user: new UserResponseDto(user),
      access_token: accessToken,
    };
  }

  /**
   * Resends verification code to the given email.
   * - Checks if user exists
   * - Invalidates old codes
   * - Creates new OTP
   * - Logs/sends code email
   */
  async resendVerificationCode(email: string) {
    const user = await this.userService.findOne({
      where: {
        email,
        is_active: true,
        deleted_at: null,
      },
      attributes: ['id', 'email', 'is_email_verified'],
      include: [
        {
          model: Role,
          attributes: ['id', 'title'],
        },
      ],
      raw: true,
      nest: true,
    });
    if (!user) {
      throw new BadRequestException('Email does not exists in our system');
    }

    if (user.is_email_verified === true) {
      throw new BadRequestException('Email is already verified');
    }

    await this.verificationCodeService.invalidateOldCodes(user.id, CodeTypeEnum.EMAIL_VERIFICATION);

    const verificationCode = await this.verificationCodeService.createCode(
      user.id,
      CodeTypeEnum.EMAIL_VERIFICATION,
    );
    console.log({ verificationCode });
    console.log(`Resent code to ${user.email}: ${verificationCode.code}`);

    return {
      email_verification_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  }

  /**
   * Logs user into the system with email & password.
   * - Validates user existence and account active status
   * - Validates password
   * - Updates last login timestamp
   * - Issues JWT access token
   */
  async signin(signinDto: SigninDto) {
    const user = await this.userService.signin(signinDto.email);
    console.log({ user });
    if (!user) {
      throw new BadRequestException('Incorrect email or password!');
    }

    if (user.role.title !== 'user') {
      throw new BadRequestException('Incorrect email or password!');
    }

    const isPasswordValid = await this.userService.validatePassword(
      signinDto.password,
      user.password,
    );
    console.log({ isPasswordValid });
    if (!isPasswordValid) {
      throw new BadRequestException('Incorrect email or password!');
    }

    await this.userService.update(
      {
        last_login_at: Date.now(),
      },
      {
        where: {
          id: user.id,
        },
      },
    );

    const access_token = this.generateToken(user);

    return { user, access_token };
  }

  /**
   * Logs user into the system using Google OAuth.
   * - Verifies Google ID token
   * - Finds or creates user with Google provider
   * - Validates account active status
   * - Updates last login timestamp
   * - Issues JWT access token
   */
  async googleSignIn(googleSignInDto: GoogleSignInDto) {
    const ticket = await this.googleClient.verifyIdToken({
      idToken: googleSignInDto.token,
      audience: this.configService.get('GOOGLE_CLIENT_ID'),
    });

    const payload = ticket.getPayload();
    if (!payload?.email) throw new GoogleAuthException();

    let user = await this.userService.findOne({
      where: {
        email: payload.email,
      },
      attributes: ['id', 'email', 'provider', 'is_active'],
      include: [
        {
          model: Role,
          attributes: ['id', 'title'],
        },
      ],
      raw: true,
      nest: true,
    });

    if (!user) {
      user = await this.userService.registerWithGoogle({
        first_name: payload.given_name || '',
        last_name: payload.family_name || '',
        email: payload.email,
        password: null,
        provider: 'google',
        is_email_verified: payload.email_verified || false,
      } as any);
    } else if (user.provider !== ProviderEnum.GOOGLE) {
      throw new GoogleAuthException();
    }

    if (!user.is_active) throw new AccountNotActiveException();
    await this.userService.update(
      {
        last_login_at: Date.now(),
      },
      {
        where: {
          id: user.id,
        },
      },
    );
    const access_token = this.generateToken(user);
    return { user, access_token };
  }

  /**
   * Sends OTP for forgot password flow.
   * - Validates user existence
   * - Invalidates old reset codes
   * - Creates and sends new password reset OTP
   */
  async forgotPassword(email: string) {
    let user = await this.userService.findOne({
      where: {
        email,
      },
      attributes: ['id', 'email', 'provider', 'is_active'],
      include: [
        {
          model: Role,
          attributes: ['id', 'title'],
        },
      ],
      raw: true,
      nest: true,
    });
    if (!user) {
      return { password_reset_code: '8888', expires_at: new Date() };
    }
    console.log({ user });
    await this.verificationCodeService.invalidateOldCodes(user.id, CodeTypeEnum.PASSWORD_RESET);

    const verificationCode = await this.verificationCodeService.createCode(
      user.id,
      CodeTypeEnum.PASSWORD_RESET,
    );
    console.log({ verificationCode });
    console.log(`Sending forgot password OTP ${verificationCode.code} to ${email}`);

    return { password_reset_code: verificationCode.code, expires_at: verificationCode.expires_at };
  }

  /**
   * Resets password using OTP.
   * - Validates user existence
   * - Validates OTP code
   * - Consumes OTP
   * - Updates user password
   */
  async resetPassword(email: string, code: string, newPassword: string) {
    let user = await this.userService.findOne({
      where: {
        email,
      },
      attributes: ['id', 'email', 'provider', 'is_active'],
      include: [
        {
          model: Role,
          attributes: ['id', 'title'],
        },
      ],
      raw: true,
      nest: true,
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired code');
    }

    const verificationCode = await this.verificationCodeService.validateCode(
      user.id,
      code,
      CodeTypeEnum.PASSWORD_RESET,
    );

    await this.verificationCodeService.consumeCode(verificationCode);

    await this.userService.updatePassword(user.id, newPassword);

    return true;
  }

  /**
   * Updates user password by validating old password.
   * - Validates old password
   * - Updates with new password
   */
  async updatePassword(userId: string, oldPassword: string, newPassword: string) {
    let user: any = await this.userService.findOne({
      where: {
        id: userId,
      },
      attributes: ['id', 'email', 'password'],
      include: [
        {
          model: Role,
          attributes: ['id', 'title'],
        },
      ],
      raw: true,
      nest: true,
    });
    console.log({ user });
    const isMatch = await this.userService.validatePassword(oldPassword, user.password);
    console.log({ isMatch });
    if (!isMatch) throw new BadRequestException('Incorrect password!');

    await this.userService.updatePassword(user.id, newPassword);
    return true;
  }

  private generateToken(user: User): string {
    return this.jwtService.sign(
      { sub: user.id, email: user.email, role: user.role?.title },
      {
        expiresIn: this.configService.get<string>('JWT_EXPIRES_IN'),
      },
    );
  }
}
