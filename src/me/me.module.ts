import { Module } from '@nestjs/common';
import { MeService } from './me.service';
import { MeController } from './me.controller';
import { UserModule } from 'src/user/user.module';
import { UserDocument } from '../me/entities/user-document.entity';
import { MessageTemplate } from '../me/entities/message-template.entity';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [SequelizeModule.forFeature([UserDocument, MessageTemplate]), UserModule],
  controllers: [MeController],
  providers: [MeService],
})
export class MeModule {}
