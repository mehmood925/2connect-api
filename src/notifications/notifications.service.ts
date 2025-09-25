// src/notifications/notifications.service.ts
import { Injectable, InternalServerErrorException, Inject } from '@nestjs/common';
import * as admin from 'firebase-admin';

@Injectable()
export class NotificationsService {
  constructor(@Inject('FIREBASE_ADMIN') private readonly fb: admin.app.App) {}

  async sendSummaryReady(tokens: string[], userId: string, summary: any) {
    if (!this.fb) {
      throw new InternalServerErrorException('Firebase not initialized');
    }
    if (!tokens?.length) return { delivered: 0, failed: 0 };

    const res = await this.fb.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: 'Your AI Summary is ready',
        body: 'Tap to review and approve.',
      },
      data: {
        type: 'SUMMARY_READY',
        userId,
        summary: JSON.stringify(summary), // FCM data must be strings
      },
      android: { priority: 'high' },
      apns: { headers: { 'apns-priority': '10' } },
    });

    return { delivered: res.successCount, failed: res.failureCount };
  }
}
