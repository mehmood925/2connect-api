import { Injectable, Logger, InternalServerErrorException, Inject } from '@nestjs/common';
import { Op } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { UserFcmToken } from 'src/common/entities/user-fcm-token.entity';

import * as admin from 'firebase-admin';

const PERMANENT_ERROR_CODES = new Set<string>([
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
]);

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(@InjectModel(UserFcmToken) private readonly userFcmTokenModel: typeof UserFcmToken) {}

  async saveFcmToken(userId: string, token: string) {
    const row = await this.userFcmTokenModel.findOne({
      where: {
        user_id: userId,
      },
      rejectOnEmpty: false,
      raw: true,
      nest: true,
    });
    console.log({ first: row });
    if (!row) {
      await this.userFcmTokenModel.create({
        user_id: userId,
        tokens: [token],
      });
      return true;
    }

    if (!row.tokens?.includes(token)) {
      const updated = Array.from(new Set([...(row.tokens ?? []), token]));
      await this.userFcmTokenModel.update(
        {
          tokens: updated,
        },
        {
          where: {
            id: row.id,
          },
        },
      );
    }
    return true;
  }

  async getFcmTokens(userId: string) {
    const row = await this.userFcmTokenModel.findOne({
      where: {
        user_id: userId,
      },
      attributes: ['tokens'],
      raw: true,
      nest: true,
    });

    return row?.tokens ?? [];
  }

  // Remove invalid FCM tokens from a user's record
  async removeFcmTokens(userId: string, tokensToRemove: string[]) {
    if (!tokensToRemove?.length) return 0;

    const row: any = await this.userFcmTokenModel.findOne({
      where: { user_id: userId },
      rejectOnEmpty: false,
      raw: false, // <-- use instance so we can call instance.update()
      nest: true,
    });

    if (!row || !Array.isArray(row.tokens) || row.tokens.length === 0) return 0;

    const before = row.tokens.length;
    const removeSet = new Set(tokensToRemove);
    const kept = row.tokens.filter((t: string) => !removeSet.has(t));

    if (kept.length === before) return 0;

    await row.update({ tokens: kept }); // instance update keeps hooks/validators
    return before - kept.length;
  }

  async sendToToken(token: string, title: string, body: string, data: Record<string, string> = {}) {
    try {
      const res = await admin.messaging().send({
        token,
        notification: { title, body },
        data,
        android: { priority: 'high' },
        apns: { payload: { aps: { sound: 'default' } } },
      });

      return { messageId: res };
    } catch (e: any) {
      //this.handleSendError(e, token);
      throw e;
    }
  }

  async sendToUser(
    userId: string,
    tokens: string[],
    title: string,
    body: string,
    data: Record<string, string> = {},
  ) {
    if (!tokens?.length) {
      return { success: false, sent: 0, failed: 0, removed: 0 };
    }

    // NOTE: sendEachForMulticast supports up to 500 tokens per call
    const res = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: { title, body },
      data,
    }); // Collect tokens that failed with permanent error codes
    const toRemove: string[] = [];
    res.responses.forEach((r, idx) => {
      if (!r.success && r.error && PERMANENT_ERROR_CODES.has(r.error.code)) {
        toRemove.push(tokens[idx]);
      }
    });

    // Remove bad tokens from DB
    let removed = 0;
    if (toRemove.length) {
      removed = await this.removeFcmTokens(userId, toRemove);
    }

    return {
      success: true,
      sent: res.successCount,
      failed: res.failureCount,
      removed, // how many tokens we actually removed from DB
    };
  }
}
