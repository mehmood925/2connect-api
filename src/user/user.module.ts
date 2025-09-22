import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { User } from './entities/user.entity';
import { Match } from 'src/matches/entities/match.entity';
//import { RoleModule } from 'src/role/role.module';
import { Role } from './entities/role.entity';

@Module({
  imports: [SequelizeModule.forFeature([User, Match, Role])], //, RoleModule],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
