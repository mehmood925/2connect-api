import { Module } from '@nestjs/common';
import { UserActivityLogService } from './user-activity-log.service';
import { UserActivityLogController } from './user-activity-log.controller';
import { User } from 'src/user/entities/user.entity';
import { UserActivityLog } from './entities/user-activity-log.entity';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [SequelizeModule.forFeature([UserActivityLog, User])],
  controllers: [UserActivityLogController],
  providers: [UserActivityLogService],
})
export class UserActivityLogModule {}
