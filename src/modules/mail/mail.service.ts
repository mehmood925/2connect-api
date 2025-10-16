// src/modules/mail/mail.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { SESv2Client, SendEmailCommand, SESv2ClientConfig } from '@aws-sdk/client-sesv2';
import { ConfigService } from '@nestjs/config';
import { VerifyEmailTemplate } from 'src/common/email-templates/email_verificartion_template';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly ses: SESv2Client;
  private readonly fromEmail: string;
  private readonly appName: string;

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
  async sendAccountVerificationEmail(email: string, code: string): Promise<boolean> {
    const html = this.injectCode(VerifyEmailTemplate, code);

    const textFallback =
      stripHtml(html) ||
      `${this.appName} verification code: ${code}. If you cannot view HTML, use this code in the app.`;

    const subject = `${this.appName} — Verify your email`;

    const cmd = new SendEmailCommand({
      FromEmailAddress: this.fromEmail,
      Destination: { ToAddresses: [email] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: 'UTF-8' },
          Body: {
            Text: { Data: textFallback, Charset: 'UTF-8' },
            Html: { Data: html, Charset: 'UTF-8' },
          },
        },
      },
      // EmailTags: [{ Name: 'type', Value: 'email_verification' }],
      // ConfigurationSetName: 'prod-events', // if you use one
    });

    try {
      const res = await this.ses.send(cmd);
      this.logger.log(`SES message sent: ${res?.MessageId ?? 'no-id'} to ${email}`);
      return true;
    } catch (err) {
      this.logger.error('SES send failed', err as Error);
      return false;
    }
  }

  /** Replace {{code}} (any case) with provided code */
  private injectCode(template: string, code: string): string {
    if (!template) return '';
    return template.replace(/{{\s*code\s*}}/gi, code);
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
