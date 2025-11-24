import * as nodemailer from 'nodemailer';
import { Injectable, Logger } from '@nestjs/common';
import { SESv2Client, SendEmailCommand, SESv2ClientConfig } from '@aws-sdk/client-sesv2';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { Op, fn, col, WhereOptions } from 'sequelize';
import { Match } from 'src/common/entities/match.entity';
import { User } from 'src/common/entities/user.entity';
import { MatchStatusEnum, OnboardingStatusEnum } from 'src/common/enums';
import { VerifyEmailTemplate } from 'src/common/email-templates/email_verificartion_template';
import { forgotPasswordTemplate } from 'src/common/email-templates/forgot_password_template';
import { newApprovalTemplate } from 'src/common/email-templates/new_approval_template';
import { newMatchTemplate } from 'src/common/email-templates/new_match_template'; // assume you export HTML string
import { newMessageTemplate } from 'src/common/email-templates/new_message_template'; // assume you export HTML string

export type WeeklyMatchEmailJobPayload = {
  email: string;
  firstName: string;
  count: number;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly ses: SESv2Client;
  private readonly fromEmail: string;
  private readonly appName: string;
  private gmailTransporter?: nodemailer.Transporter;

  constructor(
    private readonly config: ConfigService,
    @InjectModel(Match) private readonly matchModel: typeof Match,
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectQueue('weekly-match-email')
    private readonly weeklyMatchEmailQueue: Queue<WeeklyMatchEmailJobPayload>,
  ) {
    // 1) Base client config
    const region = this.config.get<string>('AWS_REGION') || 'ap-south-1';
    const accessKeyId = this.config.get<string>('AWS_ACCESS_KEY_ID'); // present on local, absent on EC2

    const clientConfig: SESv2ClientConfig = { region };

    // 2) If running locally (env keys exist), set credentials explicitly.
    //    If not set, we are likely on EC2/ECS/Lambda -> SDK will use IAM role via IMDS automatically.
    if (accessKeyId) {
      const secretAccessKey = this.config.get<string>('AWS_SECRET_ACCESS_KEY')!;
      clientConfig.credentials = { accessKeyId, secretAccessKey };
      this.logger.log('SES: Using explicit credentials from environment (local dev).');
    } else {
      this.logger.log('SES: Using default credential provider chain (IAM role on EC2/ECS).');
      // Do NOT set credentials; SDK will fetch from instance profile (IMDSv2).
    }

    this.ses = new SESv2Client(clientConfig);

    this.fromEmail = this.config.get<string>('SES_FROM_EMAIL', 'no-reply@example.com');
    this.appName = this.config.get<string>('APP_NAME', 'App');
  }

  /**
   * Send account verification email using a static HTML template.
   * Replaces {{code}} (case-insensitive) with the actual code.
   */
  // async sendAccountVerificationEmail(email: string, code: string): Promise<boolean> {
  //   const html = this.injectCode(VerifyEmailTemplate, code);

  //   const textFallback =
  //     stripHtml(html) ||
  //     `${this.appName} verification code: ${code}. If you cannot view HTML, use this code in the app.`;

  //   const subject = `${this.appName} — Verify your email`;

  //   const cmd = new SendEmailCommand({
  //     FromEmailAddress: this.fromEmail,
  //     Destination: { ToAddresses: [email] },
  //     Content: {
  //       Simple: {
  //         Subject: { Data: subject, Charset: 'UTF-8' },
  //         Body: {
  //           Text: { Data: textFallback, Charset: 'UTF-8' },
  //           Html: { Data: html, Charset: 'UTF-8' },
  //         },
  //       },
  //     },
  //     // EmailTags: [{ Name: 'type', Value: 'email_verification' }],
  //     // ConfigurationSetName: 'prod-events', // if you use one
  //   });

  //   try {
  //     const res = await this.ses.send(cmd);
  //     this.logger.log(`SES message sent: ${res?.MessageId ?? 'no-id'} to ${email}`);
  //     return true;
  //   } catch (err) {
  //     this.logger.error('SES send failed', err as Error);
  //     return false;
  //   }
  // }

  /** Replace {{code}} (any case) with provided code */
  private injectCode(template: string, code: string): string {
    if (!template) return '';
    return template.replace(/{{\s*code\s*}}/gi, code);
  }

  /** Replace {{code}} (any case) with provided code */
  private injectApproverName(template: string, name: string): string {
    if (!template) return '';
    return template.replace(/{{\s*approver\s*}}/gi, name);
  }

  /** Replace {{code}} (any case) with provided code */
  private injectName(template: string, name: string): string {
    if (!template) return '';
    return template.replace(/{{\s*name\s*}}/gi, name);
  }

  /** Replace {{code}} (any case) with provided code */
  private injectSender(template: string, name: string): string {
    if (!template) return '';
    return template.replace(/{{\s*sender\s*}}/gi, name);
  }

  /** Replace {{code}} (any case) with provided code */
  private injectUrl(template: string): string {
    if (!template) return '';
    console.log({ baseUrl: process.env.FRONT_END_BASE_URL });
    const frontendUrl = process.env.FRONT_END_BASE_URL || '';
    return template.replace(/{{\s*frontend_url\s*}}/gi, frontendUrl);
  }

  /**
   * Send account verification email using Gmail (Nodemailer + App Password).
   * - Uses VerifyEmailTemplate and replaces {{code}}.
   * - Falls back to text if HTML is not supported.
   * - Returns true/false (no throw) for easy controller usage.
   */
  async sendAccountVerificationEmail(email: string, code: string): Promise<boolean> {
    // 1) Ensure transporter (lazy init, reuse connection)
    if (!this.gmailTransporter) {
      const user = this.config.get<string>('GMAIL_USER');
      const pass = this.config.get<string>('GMAIL_APP_PASSWORD');
      if (!user || !pass) {
        this.logger.error('Gmail creds missing. Set GMAIL_USER and GMAIL_APP_PASSWORD.');
        return false;
      }

      this.gmailTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass }, // Google App Password (NOT normal password)
      });
    }

    // 2) Build message
    const fromAddress =
      this.config.get<string>('GMAIL_FROM') || this.config.get<string>('GMAIL_USER')!;
    const html = this.injectCode(VerifyEmailTemplate, code);
    const textFallback =
      stripHtml(html) ||
      `${this.appName} verification code: ${code}. If you cannot view HTML, use this code in the app.`;
    const subject = `${this.appName} — Verify your email`;
    console.log({ fromAddress });
    // 3) Send
    try {
      const info = await this.gmailTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        html,
        text: textFallback,
      });
      this.logger.log(`Gmail message sent: ${info.messageId} to ${email}`);
      return true;
    } catch (err) {
      this.logger.error('Gmail send failed', err as Error);
      return false;
    }
  }

  /**
   * Send forgot-password email using Gmail (Nodemailer + App Password).
   * - Uses forgotPasswordTemplate and replaces {{code}}.
   * - Falls back to text if HTML is not supported.
   * - Returns true/false (no throw) for easy controller usage.
   */
  async sendForgotPasswordEmail(email: string, code: string): Promise<boolean> {
    // 1) Ensure transporter (lazy init, reuse connection)
    if (!this.gmailTransporter) {
      const user = this.config.get<string>('GMAIL_USER');
      const pass = this.config.get<string>('GMAIL_APP_PASSWORD');
      if (!user || !pass) {
        this.logger.error('Gmail creds missing. Set GMAIL_USER and GMAIL_APP_PASSWORD.');
        return false;
      }

      this.gmailTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass }, // Google App Password (NOT normal password)
      });
    }

    // 2) Build message
    const fromAddress =
      this.config.get<string>('GMAIL_FROM') || this.config.get<string>('GMAIL_USER')!;
    const html = this.injectCode(forgotPasswordTemplate, code);
    const textFallback =
      stripHtml(html) ||
      `${this.appName} password reset code: ${code}. If you cannot view HTML, use this code in the app.`;
    const subject = `${this.appName} — Reset your password`;

    // 3) Send
    try {
      const info = await this.gmailTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        html,
        text: textFallback,
      });
      this.logger.log(`Gmail password reset email sent: ${info.messageId} to ${email}`);
      return true;
    } catch (err) {
      this.logger.error('Gmail forgot-password send failed', err as Error);
      return false;
    }
  }

  /**
   * Send "awaiting response/approval" email using Gmail (Nodemailer + App Password).
   * - Uses newApprovalTemplate and replaces {{name}}.
   * - Falls back to text if HTML is not supported.
   * - Returns true/false (no throw) for easy controller usage.
   */
  async sendAwaitingResponseEmail(
    email: string,
    name: string,
    approver_name: string,
  ): Promise<boolean> {
    // 1) Ensure transporter (lazy init, reuse connection)
    if (!this.gmailTransporter) {
      const user = this.config.get<string>('GMAIL_USER');
      const pass = this.config.get<string>('GMAIL_APP_PASSWORD');
      if (!user || !pass) {
        this.logger.error('Gmail creds missing. Set GMAIL_USER and GMAIL_APP_PASSWORD.');
        return false;
      }

      this.gmailTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass }, // Google App Password (NOT normal password)
      });
    }

    // 2) Build message
    const fromAddress =
      this.config.get<string>('GMAIL_FROM') || this.config.get<string>('GMAIL_USER')!;

    // Replace {{name}} placeholder in the HTML template
    let html = this.injectApproverName(newApprovalTemplate, approver_name);
    html = this.injectName(html, name);
    html = this.injectUrl(html);

    // Plain-text fallback for clients that block HTML
    const textFallback =
      stripHtml(html) ||
      `${this.appName}: Hello ${name}, your request is awaiting your response/approval. Please open the app to continue.`;

    const subject = `${this.appName} — Awaiting your response`;

    // 3) Send
    try {
      const info = await this.gmailTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        html,
        text: textFallback,
      });
      this.logger.log(`Gmail awaiting-response email sent: ${info.messageId} to ${email}`);
      return true;
    } catch (err) {
      this.logger.error('Gmail awaiting-response send failed', err as Error);
      return false;
    }
  }

  /**
   * enqueueWeeklyMatchSummaryEmails
   * -------------------------------
   * Purpose:
   * - Find all eligible users who appeared in matches in last 7 days.
   * - For each user, enqueue a job in Redis (Bull queue).
   *
   * Note:
   * - This service does NOT send emails directly.
   * - Worker (processor) will consume jobs and call MailService.
   */
  async enqueueWeeklyMatchSummaryEmails(EMAIL_JOB_EXECUTION_TIME_IN_DAYS: number): Promise<void> {
    this.logger.log('Starting match summary enqueue job');

    const now = new Date();
    const xDaysAgo = new Date(
      now.getTime() - Number(EMAIL_JOB_EXECUTION_TIME_IN_DAYS) * 24 * 60 * 60 * 1000,
    );

    const matchWhere: WhereOptions = {
      created_at: { [Op.gte]: xDaysAgo },
      // status: { [Op.in]: [MatchStatusEnum.PENDING, MatchStatusEnum.APPROVED] },
    };

    const userWhere: WhereOptions = {
      is_active: true,
      email_notifications: true,
      allow_matching: true,
      onboarding_status: OnboardingStatusEnum.COMPLETED, // optional
    };

    // 1) Aggregate for user_a_id
    const resultsA = await this.matchModel.findAll({
      attributes: ['user_a_id', [fn('COUNT', col('Match.id')), 'match_count']],
      where: matchWhere,
      include: [
        {
          model: this.userModel,
          as: 'userA',
          attributes: ['id', 'email', 'first_name', 'last_name'],
          where: userWhere,
          required: true,
        },
      ],
      group: ['user_a_id', 'userA.id', 'userA.email', 'userA.first_name', 'userA.last_name'],
      raw: true,
    });

    // 2) Aggregate for user_b_id
    const resultsB = await this.matchModel.findAll({
      attributes: ['user_b_id', [fn('COUNT', col('Match.id')), 'match_count']],
      where: matchWhere,
      include: [
        {
          model: this.userModel,
          as: 'userB',
          attributes: ['id', 'email', 'first_name', 'last_name'],
          where: userWhere,
          required: true,
        },
      ],
      group: ['user_b_id', 'userB.id', 'userB.email', 'userB.first_name', 'userB.last_name'],
      raw: true,
    });

    type UserCount = {
      userId: string;
      email: string;
      firstName: string;
      lastName: string;
      count: number;
    };

    const userMap = new Map<string, UserCount>();

    const upsertUserCount = (
      userId: string,
      email: string,
      firstName: string,
      lastName: string,
      delta: number,
    ) => {
      const existing = userMap.get(userId);
      if (existing) {
        existing.count += delta;
      } else {
        userMap.set(userId, {
          userId,
          email,
          firstName,
          lastName,
          count: delta,
        });
      }
    };

    for (const row of resultsA as any[]) {
      upsertUserCount(
        row.user_a_id,
        row['userA.email'],
        row['userA.first_name'],
        row['userA.last_name'],
        Number(row.match_count) || 0,
      );
    }

    for (const row of resultsB as any[]) {
      upsertUserCount(
        row.user_b_id,
        row['userB.email'],
        row['userB.first_name'],
        row['userB.last_name'],
        Number(row.match_count) || 0,
      );
    }

    if (userMap.size === 0) {
      this.logger.log('No eligible users with matches in last 7 days. Skipping enqueue.');
      return;
    }

    this.logger.log(`Enqueuing weekly match emails for ${userMap.size} users`);

    // 3) Enqueue a job per user
    for (const [, item] of userMap) {
      if (!item.count) continue;

      await this.weeklyMatchEmailQueue.add(
        'weekly_match_summary', // job name
        {
          email: item.email,
          firstName: item.firstName,
          count: item.count,
        },
        {
          removeOnComplete: true,
          removeOnFail: false,
        },
      );
    }

    this.logger.log('Weekly match summary enqueue job finished');
  }

  /**
   * sendWeeklyMatchSummaryEmail
   * ---------------------------
   * Sends HTML email:
   *  "Hey {firstName}, you appeared in X matches this week"
   */
  async sendWeeklyMatchSummaryEmail(
    email: string,
    firstName: string,
    count: number,
  ): Promise<boolean> {
    // 1) Ensure transporter (lazy init)
    if (!this.gmailTransporter) {
      const user = this.config.get<string>('GMAIL_USER');
      const pass = this.config.get<string>('GMAIL_APP_PASSWORD');

      if (!user || !pass) {
        this.logger.error('Gmail creds missing. Set GMAIL_USER and GMAIL_APP_PASSWORD.');
        return false;
      }

      this.gmailTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
      });
    }

    const fromAddress =
      this.config.get<string>('GMAIL_FROM') || this.config.get<string>('GMAIL_USER')!;

    const plural = count === 1 ? 'match' : 'matches';

    // 2) Build HTML from template
    let html = this.buildWeeklyMatchSummaryHtml(firstName, count, plural);
    html = this.injectUrl(html);
    const textFallback =
      stripHtml(html) ||
      `Hey ${firstName || 'there'}, you appeared in ${count} ${plural} this week on ${
        this.appName
      }.`;

    const subject = `${this.appName} — Your weekly match summary`;

    try {
      const info = await this.gmailTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        html,
        text: textFallback,
      });
      this.logger.log(`Weekly summary email sent: ${info.messageId} to ${email}`);
      return true;
    } catch (err) {
      this.logger.error('Weekly summary email send failed', err as Error);
      return false;
    }
  }

  /**
   * buildWeeklyMatchSummaryHtml
   * ---------------------------
   * Simple helper to inject variables into HTML template.
   * You can replace with a more generic inject function if you already have one.
   */
  private buildWeeklyMatchSummaryHtml(
    firstName: string,
    count: number,
    pluralLabel: string,
  ): string {
    // Example placeholders in template:
    // {{first_name}}, {{match_count}}, {{match_label}}
    const name = firstName || 'there';

    return newMatchTemplate
      .replace(/{{\s*name\s*}}/g, name)
      .replace(/{{\s*match_count\s*}}/g, String(count))
      .replace(/{{\s*match_label\s*}}/g, pluralLabel);
  }

  /**
   * Send "new message" notification email using Gmail (Nodemailer + App Password).
   * - Uses newMessageTemplate and replaces {{first_name}}.
   * - Falls back to text if HTML is not supported.
   * - Returns true/false (no throw) for easy controller usage.
   */
  async sendNewMessageEmail(
    email: string,
    receiver_name: string,
    sender_name: string,
  ): Promise<boolean> {
    // 1) Ensure transporter (lazy init, reuse connection)
    if (!this.gmailTransporter) {
      const user = this.config.get<string>('GMAIL_USER');
      const pass = this.config.get<string>('GMAIL_APP_PASSWORD');
      if (!user || !pass) {
        this.logger.error('Gmail creds missing. Set GMAIL_USER and GMAIL_APP_PASSWORD.');
        return false;
      }

      this.gmailTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass }, // Google App Password (NOT normal password)
      });
    }

    // 2) Build message
    const fromAddress =
      this.config.get<string>('GMAIL_FROM') || this.config.get<string>('GMAIL_USER')!;

    // Inject first_name into template: replaces {{first_name}} / {{ first_name }} (case-insensitive)
    let html = (newMessageTemplate || '').replace(/{{\s*name\s*}}/gi, receiver_name || '');
    html = this.injectUrl(html);
    html = this.injectSender(html, sender_name);
    const textFallback =
      stripHtml(html) ||
      `Hi ${receiver_name || ''}, you have a new message on ${
        this.appName
      }. Please open the app to read it.`;

    const subject = `${this.appName} — You have a new message`;

    // 3) Send
    try {
      const info = await this.gmailTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        html,
        text: textFallback,
      });
      this.logger.log(`Gmail new message email sent: ${info.messageId} to ${email}`);
      return true;
    } catch (err) {
      this.logger.error('Gmail new message email send failed', err as Error);
      return false;
    }
  }
}

/** Tiny helper to extract a text fallback from HTML */
function stripHtml(html: string): string {
  return html
    ?.replace(/<style[\s\S]*?<\/style>/gi, '')
    ?.replace(/<script[\s\S]*?<\/script>/gi, '')
    ?.replace(/<[^>]+>/g, ' ')
    ?.replace(/\s+/g, ' ')
    ?.trim();
}
