import { Module } from '@nestjs/common';
import { VerificationCodeService } from './verification-code.service';
import { VerificationCodeController } from './verification-code.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { VerificationCode } from './entities/verification-code.entity';

@Module({
  imports: [SequelizeModule.forFeature([VerificationCode])],
  controllers: [VerificationCodeController],
  providers: [VerificationCodeService],
  exports: [VerificationCodeService],
})
export class VerificationCodeModule {}
