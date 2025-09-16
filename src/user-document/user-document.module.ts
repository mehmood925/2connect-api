import { Module } from '@nestjs/common';
import { UserDocumentService } from './user-document.service';
import { UserDocumentController } from './user-document.controller';
import { UserDocument } from './entities/user-document.entity';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [SequelizeModule.forFeature([UserDocument])],
  controllers: [UserDocumentController],
  providers: [UserDocumentService],
})
export class UserDocumentModule {}
