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
import { User } from './entities/user.entity';
import { RegisterUserDto, RegisterUserWithGoogleDto } from './dto/create-user.dto';
import { ConfigService } from '@nestjs/config';
import { Role } from 'src/role/entities/role.entity';
import { RoleService } from 'src/role/role.service';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectModel(User)
    private userModel: typeof User,
    private readonly roleService: RoleService,
    private configService: ConfigService,
  ) {}

  async register(registerUserDto: RegisterUserDto): Promise<User> {
    try {
      const existingUser = await this.userModel.findOne({
        where: { email: registerUserDto.email },
        raw: true,
      });
      if (existingUser) {
        throw new ConflictException('User with this email already exists');
      }

      const saltRounds = parseInt(this.configService.get('BCRYPT_SALT_ROUNDS', '12'));
      const hashedPassword = await bcrypt.hash(registerUserDto.password, saltRounds);
      const userRole = await this.roleService.findOne({ where: { title: 'user' }, raw: true });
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

  async registerWithGoogle(registerUserWithGoogleDto: RegisterUserWithGoogleDto): Promise<User> {
    try {
      const userRole = await this.roleService.findOne({ where: { title: 'user' }, raw: true });
      console.log({ userRole });
      if (!userRole)
        throw new InternalServerErrorException(
          'Failed to acquire necessary information at the moment.',
        );
      const userObject = {
        ...registerUserWithGoogleDto,
        role_id: userRole.id,
      };
      console.log({ userObject });
      const insertedRecord = await this.userModel.create(userObject);
      console.log({ insertedRecord });
      const registeredUser = insertedRecord.get({ plain: true });
      console.log({ registeredUser });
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
          is_email_verified: true,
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

  /**
   * Finds a user by their email.
   * - Optionally includes role relationship
   * - Throws NotFound if user does not exist
   */
  async findByEmail(email: string, withRole = false): Promise<User | null> {
    try {
      const user = await this.userModel.findOne({
        where: { email },
        include: withRole ? [Role] : [],
      });

      if (!user) {
        throw new NotFoundException(`User with email ${email} not found`);
      }

      return user;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(`Error retrieving user by email: ${email}`, error.stack);
      throw new InternalServerErrorException('Error fetching user by email');
    }
  }

  /**
   * Fetches all users from the database.
   */
  async findAll(): Promise<User[]> {
    try {
      return await this.userModel.findAll();
    } catch (error) {
      this.logger.error('Error fetching all users', error.stack);
      throw new InternalServerErrorException('Failed to fetch users');
    }
  }

  /**
   * Validates user password against stored hash.
   * - Returns true if passwords match
   */
  async validatePassword(password: string, hash: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hash);
    } catch (error) {
      this.logger.error('Password validation failed', error.stack);
      throw new InternalServerErrorException('Password validation failed');
    }
  }

  /**
   * Updates a user's password.
   * - Finds user by ID
   * - Hashes new password
   * - Updates password in DB
   */
  async updatePassword(userId: string, newPassword: string): Promise<void> {
    try {
      const saltRounds = parseInt(this.configService.get('BCRYPT_SALT_ROUNDS', '12'));
      const hashed = await bcrypt.hash(newPassword, saltRounds);
      const user: any = await this.userModel.update(
        { password: hashed },
        { where: { id: userId } },
      );
      return user;
    } catch (error) {
      this.logger.error(`Failed to update password for user ID: ${userId}`, error.stack);
      throw new InternalServerErrorException('Failed to update password');
    }
  }

  /**
   * Updates the last login timestamp for a user.
   * - Used during sign-in flows
   * - Errors are logged but not thrown to avoid UX impact
   */
  async updateLastLogin(userId: string): Promise<void> {
    try {
      const user = await this.findById(userId);
      await user.update({ last_login_at: new Date() });
    } catch (error) {
      this.logger.error(`Failed to update last login for user ID: ${userId}`, error.stack);
      // Intentionally not throwing to avoid impacting user experience
    }
  }
}
