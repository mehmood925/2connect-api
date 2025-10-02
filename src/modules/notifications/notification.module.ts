import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { NotificationService } from './notification.service';
import { FcmController } from './notification.controller';
import { UserFcmToken } from '../../common/entities/user-fcm-token.entity';
import * as admin from 'firebase-admin';
import * as fs from 'node:fs';
import * as path from 'node:path';

export const FIREBASE_APP = 'FIREBASE_APP';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    SequelizeModule.forFeature([UserFcmToken]),
  ],
  controllers: [FcmController],
  providers: [
    {
      provide: FIREBASE_APP,
      useFactory: (config: ConfigService) => {
        if (admin.apps.length) return admin.app();

        const credPath =
          config.get<string>('GOOGLE_APPLICATION_CREDENTIALS') ||
          process.env.GOOGLE_APPLICATION_CREDENTIALS;

        if (!credPath) {
          return admin.initializeApp();
        }

        const resolved = path.resolve(credPath);
        const file = fs.readFileSync(resolved, 'utf8');
        const serviceAccount = JSON.parse(file);

        return admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
      },
      inject: [ConfigService],
    },
    NotificationService,
  ],
  exports: [NotificationService],
})
export class NotificationModule {}
