import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { UserService } from 'src/user/user.service';
import { SignupDto } from './dto/signup.dto';
import { SigninDto } from './dto/login.dto';
import { AccountNotActiveException, GoogleAuthException } from './exceptions/auth.exceptions';
import { GoogleSignInDto } from './dto/google-signin.dto';
import { User } from 'src/user/entities/user.entity';
import { CodeTypeEnum, ProviderEnum } from 'src/common/enums';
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

  async register(
    signupDto: SignupDto,
  ): Promise<{ user: any; email_verification_code: string; expires_at: Date }> {
    const user = await this.userService.register(signupDto);

    const verificationCode = await this.verificationCodeService.createCode(
      user.id,
      CodeTypeEnum.EMAIL_VERIFICATION,
    );
    // sendEmail();

    return {
      user,
      email_verification_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  }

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

    const verificationCode = await this.verificationCodeService.validateCode(
      user.id,
      code,
      CodeTypeEnum.EMAIL_VERIFICATION,
    );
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

    await this.verificationCodeService.invalidateOldCodes(user.id, CodeTypeEnum.EMAIL_VERIFICATION);

    const verificationCode = await this.verificationCodeService.createCode(
      user.id,
      CodeTypeEnum.EMAIL_VERIFICATION,
    );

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
      throw new BadRequestException('An account is already registered against this email via google. Please use google signin');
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
      const verificationCode = await this.verificationCodeService.createCode(
        user.id,
        CodeTypeEnum.EMAIL_VERIFICATION,
      );
      // sendEmail();
      console.log({ verificationCode });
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

  async googleSignIn(googleSignInDto: GoogleSignInDto) {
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

    if (isJwt) {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: token,
        audience: allowedClientIds, // accept web + mobile client IDs
      });

      const payload = ticket.getPayload();
      if (!payload?.email) throw new GoogleAuthException();

      email = payload.email;
      given_name = payload.given_name || '';
      family_name = payload.family_name || '';
      email_verified = !!payload.email_verified;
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

      email = profile.email;
      given_name = profile.given_name || '';
      family_name = profile.family_name || '';
      email_verified = !!profile.email_verified;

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
    console.log({ profileFromDb: user });
    if (!user) {
      user = await this.userService.registerWithGoogle({
        first_name: given_name || '',
        last_name: family_name || '',
        email: email,
        password: null,
        provider: 'google',
        is_email_verified: email_verified || false,
      } as any);
    } else if (user.provider !== ProviderEnum.GOOGLE) {
      throw new BadRequestException('An account with this email already exists. Please signin via email and password!');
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

    await this.verificationCodeService.invalidateOldCodes(user.id, CodeTypeEnum.PASSWORD_RESET);

    const verificationCode = await this.verificationCodeService.createCode(
      user.id,
      CodeTypeEnum.PASSWORD_RESET,
    );

    return { password_reset_code: verificationCode.code, expires_at: verificationCode.expires_at };
  }

  async verifyResetCode(email: string, code: string) {
    console.log("===================================")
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
    console.log({user})
    if (!user) {
      throw new BadRequestException('Invalid or expired code');
    }

    const verificationCode = await this.verificationCodeService.validateCode(
      user.id,
      code,
      CodeTypeEnum.PASSWORD_RESET,
    );

    await this.verificationCodeService.consumeCode(verificationCode);


    // const matches = user.reset_code_hash === hashCode(code);
    // const notExpired = user.reset_code_expires_at && user.reset_code_expires_at > new Date();

    // if (!matches || !notExpired) throw new Error('Invalid or expired code');

    // clear code to prevent reuse
    // await User.update(
    //   { reset_code_hash: null, reset_code_expires_at: null },
    //   { where: { id: user.id } },
    // );

    // issue 5-min temp token
    const tempToken = this.generateTempResetToken(user.id);
    return { reset_password_token: tempToken }; // client will use this for /reset-password
  }

  async resetPassword(userId: string, password: string) {
    // let user = await this.userService.findOne({
    //   where: {
    //     email,
    //   },
    //   attributes: ['id', 'email', 'provider', 'is_active'],
    //   include: [
    //     {
    //       model: Role,
    //       attributes: ['id', 'title'],
    //     },
    //   ],
    //   raw: true,
    //   nest: true,
    // });
    // if (!user) {
    //   throw new BadRequestException('Invalid or expired code');
    // }

    // const verificationCode = await this.verificationCodeService.validateCode(
    //   user.id,
    //   code,
    //   CodeTypeEnum.PASSWORD_RESET,
    // );

    // await this.verificationCodeService.consumeCode(verificationCode);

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

    // create a “scoped” signer for temp use
    const tempSigner = new JwtService({
      secret,
      signOptions: { expiresIn, issuer, audience },
    });

    // include a purpose claim (defense in depth)
    return tempSigner.sign({
      sub: userId,
      kind: 'reset_password',
    });
  }
}
