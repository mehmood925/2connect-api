/**
 * NotificationModule
 * -------------------
 * Purpose: Provide notification features using Firebase Admin and store user FCM tokens.
 * Summary:
 *  - Registers Sequelize model: UserFcmToken
 *  - Exposes FcmController endpoints
 *  - Initializes a singleton Firebase Admin app (from service account if provided)
 *  - Provides NotificationService for saving tokens and sending notifications
 */

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import * as admin from 'firebase-admin';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { NotificationService } from 'src/modules/notifications/notification.service';
import { FcmController } from 'src/modules/notifications/notification.controller';
import { UserFcmToken } from 'src/common/entities/user-fcm-token.entity';

// Injection token for the Firebase Admin app instance
export const FIREBASE_APP = 'FIREBASE_APP';

@Module({
  // Loads env config and registers the FCM token model
  imports: [ConfigModule.forRoot({ isGlobal: true }), SequelizeModule.forFeature([UserFcmToken])],

  // REST endpoints for notifications
  controllers: [FcmController],

  providers: [
    {
      // Provides a Firebase Admin app instance
      provide: FIREBASE_APP,
      useFactory: (config: ConfigService) => {
        // Reuse existing app if already initialized
        if (admin.apps.length) return admin.app();

        // Read service account path from config or env
        const credPath =
          config.get<string>('GOOGLE_APPLICATION_CREDENTIALS') ||
          process.env.GOOGLE_APPLICATION_CREDENTIALS;

        // Initialize with default credentials if no path is set
        if (!credPath) {
          return admin.initializeApp();
        }

        // Resolve path, read and parse the service account JSON
        const resolved = path.resolve(credPath);
        console.log({ resolved })
        const file = fs.readFileSync(resolved, 'utf8');
        const serviceAccount = JSON.parse(file);
        console.log({ serviceAccount })
        // Initialize Firebase Admin with explicit service account credentials
        return admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
      },
      inject: [ConfigService],
    },

    // Business logic for saving tokens and sending pushes
    NotificationService,
  ],

  // Make the service available to other modules
  exports: [NotificationService],
})
export class NotificationModule {}
