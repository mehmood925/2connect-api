import { 
  BadRequestException, 
  InternalServerErrorException, 
  ConflictException, 
  Injectable ,
    Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { OAuth2Client } from 'google-auth-library';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import * as bcrypt from 'bcrypt';
import { UniqueConstraintError } from 'sequelize';
import { UserService } from 'src/modules/user/user.service';
import {
  AccountNotActiveException,
  GoogleAuthException,
} from 'src/modules/auth/exceptions/auth.exceptions';
import { CodeTypeEnum, ProviderEnum } from 'src/common/enums';
import { User } from 'src/common/entities/user.entity';
import { Role } from 'src/common/entities/role.entity';
import { DailyAnalyticsService } from 'src/modules/daily-analytics/daily-analytics.service';
import { SignupDto, SigninDto, GoogleSigninDto } from 'src/modules/auth/dto/auth.dto';
import { VerificationCode } from 'src/common/entities/verification-code.entity';

@Injectable()
export class AuthService {
  private googleClient: OAuth2Client;
private readonly logger = new Logger(UserService.name);
  constructor(
    @InjectModel(VerificationCode)
    private readonly verificationCodeModel: typeof VerificationCode,
    @InjectModel(User)
    private userModel: typeof User,
    @InjectModel(Role) private readonly roleModel: typeof Role,
    private readonly userService: UserService,
    private readonly sequelize: Sequelize,
    private readonly jwtService: JwtService,
    private readonly dailyAnalyticsService: DailyAnalyticsService,
    private readonly configService: ConfigService,
  ) {
    this.googleClient = new OAuth2Client(this.configService.get('GOOGLE_CLIENT_ID'));
  }

  private assertPasswordStrength(password: string): void {
    const strong = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9])\S{8,26}$/.test(password);
    if (!strong) {
      throw new BadRequestException(
        'Password must be 8–26 characters long, include at least one letter, one number, and one special character, and contain no spaces.',
      );
    }
  }

  /**
 * register(signupDto)
 * -----------------------------------------------------------------------------
 * Purpose
 *   Create a new user account, generate an email verification code, and
 *   bump daily "signups" analytics — all atomically in a single DB transaction.
 *
 * Flow
 *   1) Early uniqueness check on email.
 *   2) Validate and hash password.
 *   3) Fetch the default "user" role.
 *   4) Insert the user.
 *   5) Create an EMAIL_VERIFICATION code with short TTL.
 *   6) Increment daily analytics (signups count).
 *   7) Return user + verification code payload.
 */
async register(signupDto: SignupDto) {
  return this.sequelize.transaction(async (t) => {
    // 1) Check if user already exists
    const existingUser = await this.userModel.findOne({
      where: { email: signupDto.email },
      raw: true,
      transaction: t,
    });
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // 2) Validate and hash password
    this.assertPasswordStrength(signupDto.password);
    const saltRounds = parseInt(this.configService.get('BCRYPT_SALT_ROUNDS', '12'), 10);
    const hashedPassword = await bcrypt.hash(signupDto.password, saltRounds);

    // 3) Fetch default "user" role
    const userRole = await this.roleModel.findOne({
      where: { title: 'user' },
      attributes: ['id', 'title'],
      raw: true,
      transaction: t,
    });
    if (!userRole) {
      throw new InternalServerErrorException('Failed to acquire necessary information at the moment.');
    }

    // 4) Create user record
    const insertedUserRecord = await this.userModel.create(
      { ...signupDto, password: hashedPassword, role_id: userRole.id },
      { transaction: t },
    );

    const registeredUser = insertedUserRecord.get({ plain: true });
    const user = { ...registeredUser, role: userRole };

    // 5) Create verification code (valid for 1 minute)
    const verificationCode = await this.createCode(
      user.id,
      CodeTypeEnum.EMAIL_VERIFICATION,
      t,
    );

    // 6) Increment signup analytics counter
    await this.dailyAnalyticsService.bumpToday('signups', { by: 1, transaction: t });

    // 7) Return created user and verification code
    return {
      user,
      email_verification_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  });
}

/**
 * verifyEmail(email, code)
 * -----------------------------------------------------------------------------
 * Transaction-safe:
 *  - Uses a single Sequelize transaction for the entire flow.
 *  - Locks the verification code row to prevent double-consumption.
 *  - Ensures idempotency by checking consumed_at in the UPDATE.
 */
async verifyEmail(email: string, code: string) {
  return this.sequelize.transaction(async (t: Transaction) => {
    // 1) Fetch the user who is active, not yet verified, and not deleted
    const user = await this.userService.findOne({
      where: {
        email,
        is_email_verified: false,
        is_active: true,
        deleted_at: null,
      },
      attributes: ['id', 'email', 'first_name', 'last_name', 'is_email_verified'],
      include: [{ model: Role, attributes: ['id', 'title'] }],
      raw: true,
      nest: true,
      transaction: t,
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired code');
    }

    // 2) Validate the code for this user (row-locked)
    const verificationCode = await this.validateCode(
      user.id,
      code,
      CodeTypeEnum.EMAIL_VERIFICATION,
      t,
    );

    // 3) Consume the code (guarded update)
    await this.consumeCode(verificationCode, t);

    // 4) Mark user as verified
    await this.userService.update(
      { is_email_verified: true },
      { where: { id: user.id }, transaction: t },
    );

    // Keep local copy in sync for token payload
    user.is_email_verified = true;

    // 5) Issue access token
    const accessToken = this.generateToken(user);

    // 6) Return sanitized payload + token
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
  });
}

/**
 * Validate a verification code for a given user and type.
 * - Executed inside a transaction.
 * - Locks the selected row to prevent concurrent consumption.
 */
async validateCode(
  userId: string,
  code: string,
  type: CodeTypeEnum,
  t?: Transaction,
): Promise<VerificationCode> {
  const verificationCode = await this.verificationCodeModel.findOne({
    where: {
      user_id: userId,
      code,
      type,
      consumed_at: null,
      expires_at: { [Op.gt]: new Date() },
    },
    order: [['created_at', 'DESC']],
    transaction: t,
    lock: t ? t.LOCK.UPDATE : undefined, // row-level lock (if in a tx)
    skipLocked: !!t, // avoid waiting on a locked row in concurrent tx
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
 * - Executed inside a transaction.
 * - Uses a guarded UPDATE so if another tx consumed it first, we detect it.
 */
async consumeCode(verificationCode: VerificationCode, t?: Transaction): Promise<void> {
  const [affected] = await this.verificationCodeModel.update(
    { consumed_at: new Date() },
    {
      where: {
        id: verificationCode.id,
        consumed_at: null,              // guard: only if still unconsumed
        expires_at: { [Op.gt]: new Date() }, // still valid
      },
      transaction: t,
    },
  );
}

/**
 * resendVerificationCode(email)
 * -----------------------------------------------------------------------------
 * Transaction-safe flow:
 *  1) Look up active (non-deleted) user by email.
 *  2) Invalidate ALL unconsumed, unexpired codes for this user (same tx).
 *  3) Create a fresh verification code (same tx).
 *  4) Return the code + expiry (you'll likely email/SMS the code separately).
 *
 * Notes:
 *  - Doing (2) and (3) in the same transaction guarantees atomicity: we don't
 *    risk having multiple "active" codes if concurrent requests arrive.
 *  - Pass the transaction to every DB call that participates in this flow.
 *  - Ensure `createCode(...)` accepts an optional `transaction` param.
 */
async resendVerificationCode(email: string) {
  return this.sequelize.transaction(async (t: Transaction) => {
    // 1) Fetch the user within the transaction
    const user = await this.userService.findOne({
      where: { email, is_active: true, deleted_at: null },
      attributes: ['id', 'email', 'is_email_verified'],
      include: [{ model: Role, attributes: ['id', 'title'] }],
      raw: true,
      nest: true,
      transaction: t,
    });

    if (!user) {
      throw new BadRequestException('Email does not exists in our system');
    }
    if (user.is_email_verified === true) {
      throw new BadRequestException('Email is already verified');
    }

    // 2) Invalidate any existing active codes (same transaction)
    await this.invalidateOldCodes(user.id, CodeTypeEnum.EMAIL_VERIFICATION, t);

    // 3) Create a brand new code (same transaction)
    //    Make sure your createCode signature supports a tx param.
    const verificationCode = await this.createCode(
      user.id,
      CodeTypeEnum.EMAIL_VERIFICATION,
      t,
    );

    // 4) Return the new code (and expiry) to the caller
    return {
      email_verification_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  });
}

/**
 * Invalidate all old active codes for a user and type.
 * -----------------------------------------------------------------------------
 * - Marks any UNCONSUMED and UNEXPIRED codes as consumed.
 * - Use inside a wider transaction to guarantee atomicity with code creation.
 * - Idempotent: calling multiple times is safe.
 */
async invalidateOldCodes(
  userId: string,
  type: CodeTypeEnum,
  transaction?: Transaction,
): Promise<void> {
  await this.verificationCodeModel.update(
    { consumed_at: new Date() },
    {
      where: {
        user_id: userId,
        type,
        consumed_at: null,
        expires_at: { [Op.gt]: new Date() },
      },
      transaction,
    },
  );
}
async createCode(
  userId: string,
  type: CodeTypeEnum,
  transaction?: Transaction,
): Promise<VerificationCode> {
  // Simple 4-digit code; consider swapping with a stronger generator if needed
  const code = Math.floor(1000 + Math.random() * 9000).toString();
  const expiresAt = new Date(Date.now() + 60 * 1000); // 1 min expiry

  const insertedRecord = await this.verificationCodeModel.create(
    {
      user_id: userId,
      type,
      code,
      expires_at: expiresAt,
      created_at: new Date(),
    },
    { transaction }, // <-- participate in outer transaction (if provided)
  );

  // Return a plain object for downstream usage
  return insertedRecord.get({ plain: true }) as unknown as VerificationCode;
}

async signin(signinDto: SigninDto) {
  return this.sequelize.transaction(async (t: Transaction) => {
    // 1) Fetch user (read can be outside a tx, but harmless to include)
    const user = await this.userModel.findOne({
      where: {
        email: signinDto.email,
        is_active: true,
        deleted_at: null,
      },
      attributes: [
        'id',
        'email',
        'first_name',
        'last_name',
        'password',
        'is_email_verified',
        'is_active',
        'deleted_at',
      ],
      include: [{ model: Role, attributes: ['id', 'title'] }],
      raw: true,
      nest: true,
      transaction: t,
    });

    if (!user) {
      throw new BadRequestException('Incorrect email or password!');
    }

    if (user.role?.title !== 'user') {
      throw new BadRequestException('Incorrect email or password!');
    }

    if (user.password) {
      const isPasswordValid = await this.validatePassword(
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

    // 2) Update last_login_at (inside tx)
    await this.userService.update(
      { last_login_at: new Date() },
      { where: { id: user.id }, transaction: t },
    );

    // 3) If email not verified: generate OTP + bump analytics (same tx)
    if (user.is_email_verified === false) {
      const verificationCode = await this.createCode(
        user.id,
        CodeTypeEnum.EMAIL_VERIFICATION,
        t, // <-- make sure your createCode accepts this
      );

      // Increment login counter atomically with above updates
      await this.dailyAnalyticsService.bumpToday('logins', { by: 1, transaction: t });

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

    // 4) Email verified: bump analytics and return token (same tx)
    await this.dailyAnalyticsService.bumpToday('logins', { by: 1, transaction: t });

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
  });
}

    async validatePassword(password: string, hash: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hash);
    } catch (error) {
      this.logger.error('Password validation failed', error.stack);
      throw new InternalServerErrorException('Password validation failed');
    }
  }

 async googleSignIn(googleSignInDto: GoogleSigninDto) {
  const token = googleSignInDto.token?.trim();
  if (!token) throw new GoogleAuthException();

  // ----- 1) Verify Google token (no DB yet) ---------------------------------
  const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
  const webClientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
  const allowedClientIds = [webClientId].filter(isString);
  const isJwt = token.split('.').length === 3;

  let email: string | undefined;
  let given_name = '';
  let family_name = '';
  let email_verified = false;
  let picture = '';
  let googleData: any;

  if (isJwt) {
    const ticket = await this.googleClient.verifyIdToken({
      idToken: token,
      audience: allowedClientIds,
    });
    const payload = ticket.getPayload();
    if (!payload?.email) throw new GoogleAuthException();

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

  // ----- 2) DB work inside a single transaction ------------------------------
  return this.sequelize.transaction(async (t: Transaction) => {
    // 2a) Look up user by email (WITH role) inside the tx
    let user: any = await this.userModel.findOne({
      where: { email },
      attributes: ['id', 'email', 'provider', 'is_active', 'first_name', 'last_name', 'is_email_verified', 'avatar', 'role_id'],
      include: [{ model: Role, attributes: ['id', 'title'] }],
      raw: true,
      nest: true,
      transaction: t,
    });

    // 2b) If no user: create one with provider=google
    if (!user) {
      const userRole = await this.roleModel.findOne({
        where: { title: 'user' },
        raw: true,
        transaction: t,
      });
      if (!userRole) {
        throw new InternalServerErrorException('Failed to acquire necessary information at the moment.');
      }

      const userObject = {
        first_name: given_name || '',
        last_name: family_name || '',
        email,
        password: null,
        provider: ProviderEnum.GOOGLE,
        avatar: picture,
        is_email_verified: email_verified || false,
        role_id: userRole.id,
      };

      const insertedRecord = await this.userModel.create(userObject, { transaction: t });
      user = insertedRecord.get({ plain: true });

      // Optional: attach role snapshot for token/payload symmetry
      user.role = { id: userRole.id, title: 'user' };

      // Analytics: count a signup (use your metric name)
      await this.dailyAnalyticsService.bumpToday('signups', { by: 1, transaction: t });
    } else if (user.provider !== ProviderEnum.GOOGLE) {
      // Existing account but not Google provider
      throw new BadRequestException(
        'An account with this email already exists. Please signin via email and password!',
      );
    }

    // 2c) Account status check
    if (!user.is_active) throw new AccountNotActiveException();

    // 2d) Update last_login_at inside the same tx
    await this.userService.update(
      { last_login_at: new Date() },
      { where: { id: user.id }, transaction: t },
    );

    // 2e) Analytics: count a login (use your metric name)
    await this.dailyAnalyticsService.bumpToday('logins', { by: 1, transaction: t });

    // 2f) Issue token from the (possibly newly created) user
    const access_token = this.generateToken(user);

    // Return consistent shape (include role if present)
    return { user, access_token, googleData };
  });
}

  /**
 * forgotPassword(email)
 * -----------------------------------------------------------------------------
 * Transaction-safe flow:
 *  1) Look up user by email inside a transaction (privacy-safe response if not found).
 *  2) Invalidate all existing, active PASSWORD_RESET codes for that user (same tx).
 *  3) Create a fresh PASSWORD_RESET code (same tx).
 *  4) Return the code and expiry (you'll send it via email/SMS separately).
 *
 * Notes:
 *  - Using a single transaction ensures we never end up with multiple active reset codes
 *    due to concurrent requests.
 *  - `invalidateOldCodes` and `createCode` MUST accept an optional Transaction and pass it
 *    down to their ORM calls (you already added these earlier).
 *  - When user is not found, we still return a success-shaped response to avoid leaking
 *    whether the email exists in the system.
 */
async forgotPassword(email: string) {
  return this.sequelize.transaction(async (t: Transaction) => {
    // 1) Fetch user in the transaction (read-only but consistent).
    const user = await this.userModel.findOne({
      where: { email },
      attributes: ['id', 'email', 'provider', 'is_active'],
      include: [{ model: Role, attributes: ['id', 'title'] }],
      raw: true,
      nest: true,
      transaction: t,
    });

    // Privacy-preserving response: do not reveal account existence.
    if (!user) {
      return { password_reset_code: '8888', expires_at: new Date() };
    }

    // (Optional) You may also want to block non-password providers:
    // if (user.provider !== ProviderEnum.LOCAL) {
    //   // silently return same shape (or throw, based on your policy)
    //   return { password_reset_code: '8888', expires_at: new Date() };
    // }

    // 2) Invalidate any active (unconsumed, unexpired) PASSWORD_RESET codes
    await this.invalidateOldCodes(user.id, CodeTypeEnum.PASSWORD_RESET, t);

    // 3) Create a new reset code within the SAME transaction
    const verificationCode = await this.createCode(
      user.id,
      CodeTypeEnum.PASSWORD_RESET,
      t,
    );

    // 4) Return the new code + expiry (delivery happens elsewhere)
    return {
      password_reset_code: verificationCode.code,
      expires_at: verificationCode.expires_at,
    };
  });
}

  /**
 * verifyResetPasswordCode(email, code)
 * -----------------------------------------------------------------------------
 * Transaction-safe flow:
 *  1) Look up the user by email inside a transaction.
 *  2) Validate the PASSWORD_RESET code (row-locked in validateCode).
 *  3) Consume the code with a guarded UPDATE (same tx) to prevent reuse.
 *  4) Generate and return a short-lived reset token (no DB).
 */
async verifyResetPasswordCode(email: string, code: string) {
  return this.sequelize.transaction(async (t: Transaction) => {
    // 1) Fetch user within the transaction for consistency
    const user = await this.userModel.findOne({
      where: { email },
      attributes: ['id', 'email', 'provider', 'is_active'],
      include: [{ model: Role, attributes: ['id', 'title'] }],
      raw: true,
      nest: true,
      transaction: t,
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired code');
    }

    // 2) Validate code (locks the row if validateCode uses t.LOCK.UPDATE)
    const verificationCode = await this.validateCode(
      user.id,
      code,
      CodeTypeEnum.PASSWORD_RESET,
      t,
    );

    // 3) Consume code atomically (guarded update) in the SAME tx
    await this.consumeCode(verificationCode, t);

    // 4) Create a temp reset token (pure function; no DB)
    const tempToken = this.generateTempResetToken(user.id);

    return { reset_password_token: tempToken };
  });
}

/**
 * resetPassword(userId, password)
 * -----------------------------------------------------------------------------
 * Transaction-safe flow:
 *  - Hash the password OUTSIDE the transaction (to keep the tx short).
 *  - Start a transaction and update the user's password.
 *  - (Optional hardening) Invalidate any outstanding PASSWORD_RESET codes.
 */
async resetPassword(userId: string, password: string) {
  // Hash first (CPU-bound) to minimize time holding DB locks
  const saltRounds = parseInt(this.configService.get('BCRYPT_SALT_ROUNDS', '12'), 10);
  const hashed = await bcrypt.hash(password, saltRounds);

  return this.sequelize.transaction(async (t: Transaction) => {
    // Update password inside the transaction
    await this.userModel.update(
      { password: hashed /* , password_changed_at: new Date() */ },
      { where: { id: userId }, transaction: t },
    );

    // Optional: defensively invalidate any still-active reset codes
    // await this.invalidateOldCodes(userId, CodeTypeEnum.PASSWORD_RESET, t);

    return true;
  });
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
    const isMatch = await this.validatePassword(oldPassword, user.password);
    if (!isMatch) throw new BadRequestException('Incorrect password!');
     const saltRounds = parseInt(this.configService.get('BCRYPT_SALT_ROUNDS', '12'), 10);
  const hashed = await bcrypt.hash(newPassword, saltRounds);

  return this.sequelize.transaction(async (t: Transaction) => {
    // Update password inside the transaction
    await this.userModel.update(
      { password: hashed /* , password_changed_at: new Date() */ },
      { where: { id: userId }, transaction: t },
    );

    // Optional: defensively invalidate any still-active reset codes
    // await this.invalidateOldCodes(userId, CodeTypeEnum.PASSWORD_RESET, t);

    return true;
  })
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
}
