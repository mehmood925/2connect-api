import {
  Injectable,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  HttpException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { User } from 'src/common/entities/user.entity';
import { RegisterUserDto, RegisterUserWithGoogleDto } from 'src/modules/user/dto/register-user.dto';
import { Role } from 'src/common/entities/role.entity';
//import { UserFcmToken } from 'src/modules/user/entities/user-fcm-token.entity';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectModel(User)
    private userModel: typeof User,
    @InjectModel(Role) private readonly roleModel: typeof Role,
   // @InjectModel(UserFcmToken) private readonly userFcmToken: typeof UserFcmToken,
    private configService: ConfigService,
  ) {}
  create(createMessageDto: RegisterUserDto) {
    return 'This action adds a new user';
  }

  /** Throws 400 if password is weak.
   *  Rules: 8–26 chars, at least one letter, one number, one special char, no spaces.
   */
  private assertPasswordStrength(password: string): void {
    const strong = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9])\S{8,26}$/.test(password);
    if (!strong) {
      throw new BadRequestException(
        'Password must be 8–26 characters long, include at least one letter, one number, and one special character, and contain no spaces.',
      );
    }
  }

  async register(registerUserDto: RegisterUserDto): Promise<User> {
    try {
      const existingUser = await this.userModel.findOne({
        where: { email: registerUserDto.email },
        raw: true,
      });
      if (existingUser) {
        throw new ConflictException('User with this email already exists');
      }

      // validate password before hashing
      this.assertPasswordStrength(registerUserDto.password);

      const saltRounds = parseInt(this.configService.get('BCRYPT_SALT_ROUNDS', '12'));
      const hashedPassword = await bcrypt.hash(registerUserDto.password, saltRounds);
      const userRole = await this.roleModel.findOne({
        where: { title: 'user' },
        attributes: ['id', 'title'],
        raw: true,
      });
      if (!userRole)
        throw new InternalServerErrorException(
          'Failed to acquire necessary information at the moment.',
        );

      const insertedRecord = await this.userModel.create({
        ...registerUserDto,
        password: hashedPassword,
        role_id: userRole.id,
      });
      const registeredUser = insertedRecord.get({ plain: true });
      return {
        ...registeredUser,
        role: userRole,
      };
    } catch (error) {
      this.logger.error(
        'Failed to signup at the moment. Please try in a few minutes',
        error.message,
      );
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException(
        'Failed to signup at the moment. Please try in a few minutes.',
      );
    }
  }

  async registerWithGoogle(registerUserWithGoogleDto: RegisterUserWithGoogleDto): Promise<User> {
    try {
      const userRole = await this.roleModel.findOne({ where: { title: 'user' }, raw: true });
      if (!userRole)
        throw new InternalServerErrorException(
          'Failed to acquire necessary information at the moment.',
        );

      const userObject = {
        ...registerUserWithGoogleDto,
        role_id: userRole.id,
      };

      const insertedRecord = await this.userModel.create(userObject);
      const registeredUser = insertedRecord.get({ plain: true });
      return registeredUser;
    } catch (error) {
      this.logger.error(
        'Failed to signup at the moment. Please try in a few minutes',
        error.message,
      );
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException(
        'Failed to signup at the moment. Please try in a few minutes.',
      );
    }
  }

  async signin(email: string): Promise<User | null> {
    try {
      const user = await this.userModel.findOne({
        where: {
          email,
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
        include: [
          {
            model: Role,
            attributes: ['id', 'title'],
          },
        ],
        raw: true,
        nest: true,
      });

      return user;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      this.logger.error(`Error retrieving user by email: ${email}`, error.stack);
      throw new InternalServerErrorException('Error fetching user by email');
    }
  }

  async findOne(args: any): Promise<User | null> {
    try {
      const user = await this.userModel.findOne(args);
      return user;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new InternalServerErrorException('Error fetching user');
    }
  }

  async update(fields: any, where: any): Promise<User | null> {
    try {
      const user: any = await this.userModel.update(fields, where);
      return user;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new InternalServerErrorException('Error fetching user');
    }
  }

  async findById(id: string, withRole = false): Promise<User> {
    try {
      const user = await this.userModel.findByPk(id, {
        include: withRole ? [Role] : [],
      });

      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }

      return user;
    } catch (error) {
      this.logger.error(`Error retrieving user by ID: ${id}`, error.stack);
      if (error instanceof HttpException) {
        throw error;
      }

      throw new InternalServerErrorException('Error fetching user by ID');
    }
  }

  async validatePassword(password: string, hash: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hash);
    } catch (error) {
      this.logger.error('Password validation failed', error.stack);
      throw new InternalServerErrorException('Password validation failed');
    }
  }

  async updatePassword(userId: string, newPassword: string): Promise<void> {
    try {
      // validate password before hashing
      this.assertPasswordStrength(newPassword);

      const saltRounds = parseInt(this.configService.get('BCRYPT_SALT_ROUNDS', '12'));
      const hashed = await bcrypt.hash(newPassword, saltRounds);
      const user: any = await this.userModel.update(
        { password: hashed },
        { where: { id: userId } },
      );
      return user;
    } catch (error) {
      this.logger.error(`Failed to update password for user ID: ${userId}`, error.stack);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to update password');
    }
  }

  async updateLastLogin(userId: string): Promise<void> {
    try {
      const user = await this.findById(userId);
      await user.update({ last_login_at: new Date() });
    } catch (error) {
      this.logger.error(`Failed to update last login for user ID: ${userId}`, error.stack);
    }
  }

  // async upsertFcmToken(userId: string, token: string) {
  //   const row = await this.userFcmToken.findOne({
  //     where: {
  //       user_id: userId,
  //     },
  //     rejectOnEmpty: false,
  //     raw: true,
  //     nest: true,
  //   });

  //   if (!row) {
  //     return this.userFcmToken.create({
  //       user_id: userId,
  //       tokens: [token],
  //     });
  //   }

  //   if (!row.tokens?.includes(token)) {
  //     const updated = Array.from(new Set([...(row.tokens ?? []), token]));
  //     await this.userFcmToken.update(
  //       {
  //         tokens: updated,
  //       },
  //       {
  //         where: {
  //           id: row.id,
  //         },
  //       },
  //     );
  //   }
  //   return true;
  // }

  // async getFcmTokens(userId: string) {
  //   const row = await this.userFcmToken.findOne({
  //     where: { user_id: userId },
  //     attributes: ['tokens'],
  //     rejectOnEmpty: false,
  //     raw: true,
  //     nest: true,
  //   });
  //   return row?.tokens ?? [];
  // }

  // async removeFcmTokens(userId: string, tokensToRemove: string[]) {
  //   if (!tokensToRemove?.length) return 0;
  //   const row: any = await this.userFcmToken.findOne({
  //     where: {
  //       user_id: userId,
  //     },
  //     rejectOnEmpty: false,
  //     raw: true,
  //     nest: true,
  //   });
  //   if (!row || !row.tokens?.length) return 0;

  //   const before = row.tokens.length;
  //   const removeSet = new Set(tokensToRemove);
  //   const kept = row.tokens.filter(t => !removeSet.has(t));

  //   if (kept.length !== before) {
  //     await this.userFcmToken.update(
  //       {
  //         tokens: kept,
  //       },
  //       {
  //         where: {
  //           id: row.id,
  //         },
  //       },
  //     );
  //   }

  //   return before - kept.length;
  // }
}
