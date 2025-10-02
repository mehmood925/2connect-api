import { Injectable, Logger, InternalServerErrorException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { UserFcmToken } from '../../common/entities/user-fcm-token.entity';

import * as admin from 'firebase-admin';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
     @InjectModel(UserFcmToken) private readonly userFcmTokenModel: typeof UserFcmToken,
  ) {}

    async saveFcmToken(userId: string, token: string) {
    const row = await this.userFcmTokenModel.findOne({
      where: {
        user_id: userId,
      },
      rejectOnEmpty: false,
      raw: true,
      nest: true,
    });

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
      where: { user_id: userId },
      attributes: ['tokens'],
      rejectOnEmpty: false,
      raw: true,
      nest: true,
    });
    return row?.tokens ?? [];
  }

  async removeFcmTokens(userId: string, tokensToRemove: string[]) {
    if (!tokensToRemove?.length) return 0;
    const row: any = await this.userFcmTokenModel.findOne({
      where: {
        user_id: userId,
      },
      rejectOnEmpty: false,
      raw: true,
      nest: true,
    });
    if (!row || !row.tokens?.length) return 0;

    const before = row.tokens.length;
    const removeSet = new Set(tokensToRemove);
    const kept = row.tokens.filter(t => !removeSet.has(t));

    if (kept.length !== before) {
      await this.userFcmTokenModel.update(
        {
          tokens: kept,
        },
        {
          where: {
            id: row.id,
          },
        },
      );
    }

    return before - kept.length;
  }

  async sendToToken(token: string, title: string, body: string, data: Record<string,string> = {}) {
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

  async sendToUser(tokens: string[], title: string, body: string, data: Record<string,string> = {}) {
    const res = await admin.messaging().sendEachForMulticast({
      tokens,//: tokens.map((t:any) => t.token),
      notification: { title, body },
      data,
    });

    // Clean up invalid tokens per Firebase guidance
    res.responses.forEach((r, idx) => {
      if (!r.success) {
        
      }//this.handleSendError(r.error, tokens[idx].token);
    });

    return { success: true, sent: res.successCount, failed: res.failureCount };
  }
}
