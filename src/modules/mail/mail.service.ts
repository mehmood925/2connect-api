import * as nodemailer from 'nodemailer';
import { Injectable, Logger } from '@nestjs/common';
import { SESv2Client, SendEmailCommand, SESv2ClientConfig } from '@aws-sdk/client-sesv2';
import { ConfigService } from '@nestjs/config';
import { VerifyEmailTemplate } from 'src/common/email-templates/email_verificartion_template';
import { forgotPasswordTemplate } from 'src/common/email-templates/forgot_password_template';
import { newApprovalTemplate } from 'src/common/email-templates/new_approval_template';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly ses: SESv2Client;
  private readonly fromEmail: string;
  private readonly appName: string;
  private gmailTransporter?: nodemailer.Transporter;

  constructor(private readonly config: ConfigService) {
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
  private injectName(template: string, name: string): string {
    if (!template) return '';
    return template.replace(/{{\s*approver\s*}}/gi, name);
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
  async sendAwaitingResponseEmail(email: string, name: string): Promise<boolean> {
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
    const html = this.injectName(newApprovalTemplate, name);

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
