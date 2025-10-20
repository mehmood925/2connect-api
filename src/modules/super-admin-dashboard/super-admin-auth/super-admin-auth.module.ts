import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SuperAdminAuthController } from './super-admin-auth.controller';
import { SuperAdminAuthService } from './super-admin-auth.service';
import { User } from 'src/common/entities/user.entity';
import { Role } from 'src/common/entities/role.entity';

/**
 * SuperAdminAuthModule
 * --------------------
 * Purpose:
 * - Encapsulate super-admin authentication logic in an isolated feature module.
 *
 * Summary:
 * - Imports Sequelize models for User/Role lookup.
 * - Configures JWT for token generation (96h expiry).
 * - Provides SuperAdminAuthService and SuperAdminAuthController.
 * - Scoped routes: /super-admin/auth/* (login, logout).
 * - All endpoints enforce SUPER_ADMIN role via guards.
 */
@Module({
  imports: [
    ConfigModule,
    SequelizeModule.forFeature([User, Role]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: '96h' },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [SuperAdminAuthController],
  providers: [SuperAdminAuthService],
  exports: [SuperAdminAuthService],
})
export class SuperAdminAuthModule {}
