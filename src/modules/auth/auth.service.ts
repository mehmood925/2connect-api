import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { OAuth2Client } from 'google-auth-library';
import { Op } from 'sequelize';
import { UserService } from 'src/modules/user/user.service';
import {
  AccountNotActiveException,
  GoogleAuthException,
} from 'src/modules/auth/exceptions/auth.exceptions';
import { User } from 'src/common/entities/user.entity';
import { CodeTypeEnum, ProviderEnum } from 'src/common/enums';
import { Role } from 'src/common/entities/role.entity';
import { SignupDto, SigninDto, GoogleSigninDto } from 'src/modules/auth/dto/auth.dto';
import { VerificationCode } from 'src/common/entities/verification-code.entity';

@Injectable()
export class AuthService {
  private googleClient: OAuth2Client;

  constructor(
    @InjectModel(VerificationCode)
    private readonly verificationCodeModel: typeof VerificationCode,
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.googleClient = new OAuth2Client(this.configService.get('GOOGLE_CLIENT_ID'));
  }

  async register(
    signupDto: SignupDto,
  ): Promise<{ user: any; email_verification_code: string; expires_at: Date }> {
    const user = await this.userService.register(signupDto);

    const verificationCode = await this.createCode(user.id, CodeTypeEnum.EMAIL_VERIFICATION);
    // sendEmail();
    // add count in daily_analytics

    return {
      user,
      email_verification_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  }

  async verifyEmail(email: string, code: string) {
    const user = await this.userService.findOne({
      where: {
        email,
        is_email_verified: false,
        is_active: true,
        deleted_at: null,
      },
      attributes: ['id', 'email', 'first_name', 'last_name', 'is_email_verified'],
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

    const verificationCode = await this.validateCode(
      user.id,
      code,
      CodeTypeEnum.EMAIL_VERIFICATION,
    );
    await this.consumeCode(verificationCode);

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

    const accessToken = this.generateToken(user);

    return {
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        is_email_verified: true,
        role: {
          id: user.role?.id,
          title: user.role?.title,
        },
      },
      access_token: accessToken,
    };
  }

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

    await this.invalidateOldCodes(user.id, CodeTypeEnum.EMAIL_VERIFICATION);

    const verificationCode = await this.createCode(user.id, CodeTypeEnum.EMAIL_VERIFICATION);

    return {
      email_verification_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  }

  async signin(signinDto: SigninDto) {
    const user = await this.userService.signin(signinDto.email);
    if (!user) {
      throw new BadRequestException('Incorrect email or password!');
    }

    if (user.role.title !== 'user') {
      throw new BadRequestException('Incorrect email or password!');
    }

    if (user.password) {
      const isPasswordValid = await this.userService.validatePassword(
        signinDto.password,
        user.password,
      );
      if (!isPasswordValid) {
        throw new BadRequestException('Incorrect email or password!');
      }
    } else {
      throw new BadRequestException(
        'An account is already registered against this email via google. Please use google signin',
      );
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

    if (user.is_email_verified === false) {
      const verificationCode = await this.createCode(user.id, CodeTypeEnum.EMAIL_VERIFICATION);
      // sendEmail();
      // add count in daily_analytics
      return {
        user: {
          id: user.id,
          first_name: user.first_name,
          last_name: user.last_name,
          email: user.email,
          is_email_verified: user.is_email_verified,
          role: user.role,
        },
        email_verification_code: verificationCode.code,
        expires_at: verificationCode.expires_at,
        access_token: null,
      };
    }

    const access_token = this.generateToken(user);

    return {
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        is_email_verified: user.is_email_verified,
        role: user.role,
      },
      access_token,
    };
  }

  async googleSignIn(googleSignInDto: GoogleSigninDto) {
    const token = googleSignInDto.token?.trim();
    if (!token) throw new GoogleAuthException();

    const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
    const webClientId = this.configService.get<string>('GOOGLE_CLIENT_ID'); // your Web client ID
    const allowedClientIds = [webClientId].filter(isString);

    const isJwt = token.split('.').length === 3;

    let email: string | undefined;
    let given_name = '';
    let family_name = '';
    let email_verified = false;
    let picture = '';
    let googleData;
    if (isJwt) {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: token,
        audience: allowedClientIds,
      });

      const payload = ticket.getPayload();
      if (!payload?.email) throw new GoogleAuthException();
      console.log({ payload });
      googleData = payload;
      email = payload.email;
      given_name = payload.given_name || '';
      family_name = payload.family_name || '';
      email_verified = !!payload.email_verified;
      picture = payload?.picture || '';
    } else {
      const info = await this.googleClient.getTokenInfo(token);

      if (allowedClientIds.length && info.aud && !allowedClientIds.includes(info.aud)) {
        throw new GoogleAuthException();
      }

      const resp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!resp.ok) throw new GoogleAuthException();
      const profile = await resp.json();
      googleData = profile;

      email = profile.email;
      given_name = profile.given_name || '';
      family_name = profile.family_name || '';
      email_verified = !!profile.email_verified;
      picture = profile?.picture || '';

      if (!email) throw new GoogleAuthException();
    }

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
      user = await this.userService.registerWithGoogle({
        first_name: given_name || '',
        last_name: family_name || '',
        email: email,
        password: null,
        provider: 'google',
        avatar: picture,
        is_email_verified: email_verified || false,
      } as any);
      // add count in daily_analytics
    } else if (user.provider !== ProviderEnum.GOOGLE) {
      throw new BadRequestException(
        'An account with this email already exists. Please signin via email and password!',
      );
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
    // add count in daily_analytics
    return { user, access_token, googleData };
  }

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

    await this.invalidateOldCodes(user.id, CodeTypeEnum.PASSWORD_RESET);

    const verificationCode = await this.createCode(user.id, CodeTypeEnum.PASSWORD_RESET);

    return { password_reset_code: verificationCode.code, expires_at: verificationCode.expires_at };
  }

  async verifyResetPasswordCode(email: string, code: string) {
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

    const verificationCode = await this.validateCode(user.id, code, CodeTypeEnum.PASSWORD_RESET);

    await this.consumeCode(verificationCode);

    const tempToken = this.generateTempResetToken(user.id);
    return { reset_password_token: tempToken };
  }

  async resetPassword(userId: string, password: string) {
    await this.userService.updatePassword(userId, password);
    return true;
  }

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
    const isMatch = await this.userService.validatePassword(oldPassword, user.password);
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

  private generateTempResetToken(userId: string): string {
    const secret = this.configService.get<string>('TEMP_JWT_SECRET');
    const expiresIn = this.configService.get<string>('TEMP_JWT_EXPIRES_IN');
    const issuer = this.configService.get<string>('TEMP_JWT_ISS');
    const audience = this.configService.get<string>('TEMP_JWT_AUD');

    const tempSigner = new JwtService({
      secret,
      signOptions: { expiresIn, issuer, audience },
    });

    return tempSigner.sign({
      sub: userId,
      kind: 'reset_password',
    });
  }

  async createCode(userId: string, type: CodeTypeEnum): Promise<VerificationCode> {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const expiresAt = new Date(Date.now() + 60 * 1000); // 1 min expiry

    const insertedRecord = await this.verificationCodeModel.create({
      user_id: userId,
      type,
      code,
      expires_at: expiresAt,
      created_at: new Date(),
    });
    const codeRecord = insertedRecord.get({ plain: true });
    return codeRecord;
  }

  /**
   * Validate a verification code for a given user and type.
   * - Checks if the code exists
   * - Ensures it is not consumed and not expired
   * - Returns the valid code entity
   * Throws BadRequestException if code is invalid/expired.
   */
  async validateCode(userId: string, code: string, type: CodeTypeEnum): Promise<VerificationCode> {
    const verificationCode = await this.verificationCodeModel.findOne({
      where: {
        user_id: userId,
        code,
        type,
        consumed_at: null,
        expires_at: { [Op.gt]: new Date() },
      },
      order: [['created_at', 'DESC']],
      raw: true,
      nest: true,
    });

    if (!verificationCode) {
      throw new BadRequestException('Invalid or expired code');
    }

    return verificationCode;
  }

  /**
   * Mark a verification code as consumed (used).
   * - Updates the consumed_at timestamp
   */
  async consumeCode(verificationCode: VerificationCode): Promise<void> {
    verificationCode.consumed_at = new Date();
    await this.verificationCodeModel.update(
      { consumed_at: new Date() },
      { where: { id: verificationCode.id } },
    );
  }

  /**
   * Invalidate all old active codes for a user and type.
   * - Marks any unconsumed and unexpired codes as consumed
   * - Useful when resending a new OTP
   */
  async invalidateOldCodes(userId: string, type: CodeTypeEnum): Promise<void> {
    await this.verificationCodeModel.update(
      { consumed_at: new Date() },
      {
        where: {
          user_id: userId,
          type,
          consumed_at: null,
          expires_at: { [Op.gt]: new Date() },
        },
      },
    );
  }
}
