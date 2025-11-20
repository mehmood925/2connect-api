import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { BullModule } from '@nestjs/bull'; // 👈 ADD THIS
import { MailService } from './mail.service';
import { Match } from 'src/common/entities/match.entity';
import { User } from 'src/common/entities/user.entity';
import { WeeklyMatchEmailProcessor } from './match-mail.processor'; // 👈 ADD THIS

@Module({
  imports: [
    // DB models
    SequelizeModule.forFeature([Match, User]),

    // Config (you already made it global, so here you can just import ConfigModule)
    ConfigModule,

    // 👇 Register the Bull queue in this module context
    BullModule.registerQueue({
      name: 'weekly-match-email',
    }),
  ],
  providers: [
    MailService,
    WeeklyMatchEmailProcessor, // 👈 so processor is also wired
  ],
  exports: [MailService],
})
export class MailModule {}
