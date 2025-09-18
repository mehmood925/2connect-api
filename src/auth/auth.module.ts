import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { User } from 'src/user/entities/user.entity';
import { Role } from 'src/role/entities/role.entity';
import { JwtStrategy } from './jwt.strategy';
import { UserModule } from 'src/user/user.module';
import { VerificationCodeModule } from 'src/verification-code/verification-code.module';
import { TempJwtStrategy } from './temp-jwt.strategy';

@Module({
  imports: [
    SequelizeModule.forFeature([User, Role]),
    UserModule,
    VerificationCodeModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: '96h' },
      }),
      inject: [ConfigService],
    }),
    JwtModule.registerAsync({
      useFactory: (cs: ConfigService) => ({
        secret: cs.get<string>('TEMP_JWT_SECRET'),
        signOptions: {
          expiresIn: cs.get<string>('TEMP_JWT_EXPIRES_IN'), // 5m
          issuer: cs.get<string>('TEMP_JWT_ISS'),
          audience: cs.get<string>('TEMP_JWT_AUD'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, TempJwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
