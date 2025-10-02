import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProfileService } from 'src/modules/profile/profile.service';
import { ProfileController } from 'src/modules/profile/profile.controller';
import { UserModule } from 'src/modules/user/user.module';
import { UserDocument } from 'src/common/entities/user-document.entity';
import { MessageTemplate } from 'src/common/entities/message-template.entity';

@Module({
  imports: [SequelizeModule.forFeature([UserDocument, MessageTemplate]), UserModule],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
