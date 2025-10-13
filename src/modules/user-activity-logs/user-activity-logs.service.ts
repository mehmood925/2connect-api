import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { UserActivityLog } from 'src/common/entities/user-activity-log.entity';
import { UserActivityEventsEnum } from 'src/common/enums';

@Injectable()
export class UserActivityLogsService {
  constructor(
    @InjectModel(UserActivityLog) private userActivityLogsModel: typeof UserActivityLog,
    private readonly sequelize: Sequelize,
  ) {}

  async insertActivityLog(event: UserActivityEventsEnum, userId: string, transaction: Transaction) {
    const tx = transaction;
    const now = new Date();

    await this.userActivityLogsModel.create(
      {
        user_id: userId,
        event_type: event,
        event_time: now,
        created_at: now,
      },
      { transaction: tx },
    );
  }
}
