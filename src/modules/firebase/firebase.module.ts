// firebase.module.ts
import { Module, Global } from '@nestjs/common';
import * as admin from 'firebase-admin';

@Global()
@Module({
  providers: [
    {
      provide: 'FIREBASE_ADMIN',
      useFactory: () => {
        // Uses GOOGLE_APPLICATION_CREDENTIALS automatically
        if (admin.apps.length) return admin.app();
        return admin.initializeApp({
          credential: admin.credential.applicationDefault(),
        });
      },
    },
  ],
  exports: ['FIREBASE_ADMIN'],
})
export class FirebaseModule {}
