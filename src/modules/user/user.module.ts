import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { User } from '../../common/entities/user.entity';
import { Match } from 'src/common/entities/match.entity';
//import { RoleModule } from 'src/role/role.module';
import { Role } from '../../common/entities/role.entity';
import { UserFcmToken } from '../../common/entities/user-fcm-token.entity';
import { UserSummaries } from '../../common/entities/user-summaries.entity';

@Module({
  imports: [SequelizeModule.forFeature([User, Match, Role, UserFcmToken, UserSummaries])], //, RoleModule],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
