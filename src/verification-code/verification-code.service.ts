import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { VerificationCode } from './entities/verification-code.entity';
import { Op } from 'sequelize';
import { CodeTypeEnum } from 'src/common/enums';

@Injectable()
export class VerificationCodeService {
  constructor(
    @InjectModel(VerificationCode)
    private readonly verificationCodeModel: typeof VerificationCode,
  ) {}

  /**
   * Generate a new verification code for a given user and type.
   * - Creates a random 4-digit code
   * - Sets 1 minute expiry
   * - Saves the code in DB
   * Note: Old codes are not auto-consumed here (handled separately).
   */
  async createCode(userId: string, type: CodeTypeEnum): Promise<VerificationCode> {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const expiresAt = new Date(Date.now() + 60 * 1000); // 1 min expiry

    const insertedRecord = await this.verificationCodeModel.create({
      user_id: userId,
      type,
      code,
      expires_at: expiresAt,
      created_at: new Date(),
    });
    const codeRecord = insertedRecord.get({ plain: true });
    return codeRecord;
  }

  /**
   * Validate a verification code for a given user and type.
   * - Checks if the code exists
   * - Ensures it is not consumed and not expired
   * - Returns the valid code entity
   * Throws BadRequestException if code is invalid/expired.
   */
  async validateCode(userId: string, code: string, type: CodeTypeEnum): Promise<VerificationCode> {
    const verificationCode = await this.verificationCodeModel.findOne({
      where: {
        user_id: userId,
        code,
        type,
        consumed_at: null,
        expires_at: { [Op.gt]: new Date() },
      },
      order: [['created_at', 'DESC']],
      raw: true,
      nest: true,
    });
    console.log({verificationCode})


    if (!verificationCode) {
      throw new BadRequestException('Invalid or expired code');
    }

    return verificationCode;
  }

  /**
   * Mark a verification code as consumed (used).
   * - Updates the consumed_at timestamp
   */
  async consumeCode(verificationCode: VerificationCode): Promise<void> {
    verificationCode.consumed_at = new Date();
    await this.verificationCodeModel.update(
      { consumed_at: new Date() },
      { where: { id: verificationCode.id } },
    );
  }

  /**
   * Invalidate all old active codes for a user and type.
   * - Marks any unconsumed and unexpired codes as consumed
   * - Useful when resending a new OTP
   */
  async invalidateOldCodes(userId: string, type: CodeTypeEnum): Promise<void> {
    await this.verificationCodeModel.update(
      { consumed_at: new Date() },
      {
        where: {
          user_id: userId,
          type,
          consumed_at: null,
          expires_at: { [Op.gt]: new Date() },
        },
      },
    );
  }
}
