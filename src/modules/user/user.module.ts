import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { User } from './entities/user.entity';
import { Match } from 'src/modules/matches/entities/match.entity';
//import { RoleModule } from 'src/role/role.module';
import { Role } from './entities/role.entity';
import { UserFcmToken } from './entities/user-fcm-token.entity';

@Module({
  imports: [SequelizeModule.forFeature([User, Match, Role, UserFcmToken])], //, RoleModule],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
