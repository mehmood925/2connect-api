// src/infrastructure/storage/s3.service.ts
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
// ⬇️ for local development with AWS SSO profile
import { fromSSO } from '@aws-sdk/credential-providers';

type UploadBufferOptions = {
  buffer: Buffer;
  contentType: string;
  originalName: string;
  keyPrefix?: string; // e.g. 'users/123/resumes/'
  cacheControl?: string; // e.g. 'public, max-age=31536000'
  acl?: 'private' | 'public-read';
};

type UploadResult = {
  bucket: string;
  key: string;
  url: string;
  etag?: string;
};

@Injectable()
export class S3Service {
  private readonly logger = new Logger(S3Service.name);
  private readonly bucket = process.env.AWS_S3_BUCKET!;
  private readonly region = process.env.AWS_REGION!;
  private readonly publicBaseUrl = process.env.AWS_S3_PUBLIC_BASE_URL; // optional CDN/CloudFront

  // ✅ Prod (EC2/ECS/Lambda): use instance/task role automatically
  // ✅ Local dev: if AWS_SSO_PROFILE is set, use SSO creds from ~/.aws (after `aws sso login`)
  private readonly s3 = new S3Client({
    region: this.region,
    ...(process.env.AWS_SSO_PROFILE
      ? { credentials: fromSSO({ profile: process.env.AWS_SSO_PROFILE }) }
      : {}), // no creds => default provider (picks up IAM role in AWS)
    // Optional: LocalStack support
    ...(process.env.AWS_LOCALSTACK === '1'
      ? {
          endpoint: process.env.AWS_ENDPOINT_URL_S3 ?? 'http://localhost:4566',
          forcePathStyle: true,
        }
      : {}),
  });

  /** Upload a file buffer to S3. Returns URL + key. */
  async uploadBuffer(opts: UploadBufferOptions): Promise<UploadResult> {
    try {
      const safeName = this.sanitizeName(opts.originalName);
      const key = `${opts.keyPrefix ?? ''}${crypto.randomUUID()}-${safeName}`;

      const cmd = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: opts.buffer,
        ContentType: opts.contentType,
        CacheControl: opts.cacheControl,
        ACL: opts.acl, // tip: prefer bucket policy + presigned URLs instead of public-read
      });

      const out = await this.s3.send(cmd);
      const url = this.buildPublicUrl(this.bucket, key);
      return { bucket: this.bucket, key, url, etag: out.ETag };
    } catch (err) {
      this.logger.error(`uploadBuffer failed: ${String(err)}`);
      throw new InternalServerErrorException('Failed to upload file to S3');
    }
  }

  /** Delete an object by full URL. */
  async deleteByUrl(url: string): Promise<{ bucket: string; key: string }> {
    const parsed = this.parseS3Url(url);
    if (!parsed) throw new BadRequestException('Unsupported S3 URL format');

    const { bucket, key } = parsed;
    try {
      await this.s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      return { bucket, key };
    } catch (err) {
      this.logger.error(`deleteByUrl failed for ${bucket}/${key}: ${String(err)}`);
      throw new InternalServerErrorException('Failed to delete file from S3');
    }
  }

  // ── helpers ───────────────────────────────────────────────────────────────────
  private buildPublicUrl(bucket: string, key: string): string {
    if (this.publicBaseUrl) return `${this.publicBaseUrl.replace(/\/+$/, '')}/${key}`;
    return `https://${bucket}.s3.${this.region}.amazonaws.com/${encodeURI(key)}`;
  }

  private sanitizeName(name: string): string {
    return name
      .trim()
      .normalize('NFKC')
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_+/g, '_');
  }

  private parseS3Url(urlStr: string): { bucket: string; key: string } | null {
    try {
      const u = new URL(urlStr);

      if (this.publicBaseUrl) {
        const base = new URL(this.publicBaseUrl);
        if (u.host === base.host) {
          const key = u.pathname.replace(/^\/+/, '');
          return { bucket: this.bucket, key };
        }
      }

      const vh = u.host.match(/^([^.]*)\.s3(?:[.-]([a-z0-9-]+))?\.amazonaws\.com$/i);
      if (vh) return { bucket: vh[1], key: u.pathname.replace(/^\/+/, '') };

      const ps = u.host.match(/^s3[.-]([a-z0-9-]+)\.amazonaws\.com$/i);
      if (ps) {
        const path = u.pathname.replace(/^\/+/, '');
        const i = path.indexOf('/');
        if (i > 0) return { bucket: path.substring(0, i), key: path.substring(i + 1) };
      }
      return null;
    } catch {
      return null;
    }
  }
}
