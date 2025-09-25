// src/infrastructure/storage/s3.service.ts
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';

type UploadBufferOptions = {
  buffer: Buffer;
  contentType: string;
  originalName: string;
  keyPrefix?: string; // e.g. 'users/123/resumes/'
  cacheControl?: string; // e.g. 'public, max-age=31536000'
  acl?: 'private' | 'public-read'; // optional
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
  private readonly publicBaseUrl = process.env.AWS_S3_PUBLIC_BASE_URL; // optional (e.g., CloudFront domain)

  private readonly s3 = new S3Client({
    region: this.region,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
  });

  /**
   * Upload a file buffer to S3. Returns URL + key.
   * Note: Objects are private by default unless you set `acl: 'public-read'` and your bucket policy allows it.
   */
  async uploadBuffer(opts: UploadBufferOptions): Promise<UploadResult> {
    try {
      const safeName = this.sanitizeName(opts.originalName);
      console.log({ safeName });
      const key = `${opts.keyPrefix ?? ''}${crypto.randomUUID()}-${safeName}`;

      const cmd = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: opts.buffer,
        ContentType: opts.contentType,
        CacheControl: opts.cacheControl,
        ACL: opts.acl, // omit if you don't manage ACLs per object
      });

      const out = await this.s3.send(cmd);
      const url = this.buildPublicUrl(this.bucket, key);

      return { bucket: this.bucket, key, url, etag: out.ETag };
    } catch (err) {
      this.logger.error(`uploadBuffer failed: ${String(err)}`);
      throw new InternalServerErrorException('Failed to upload file to S3');
    }
  }

  /**
   * Delete an object by a full URL. Supports:
   * - https://{bucket}.s3.{region}.amazonaws.com/{key}
   * - https://s3.{region}.amazonaws.com/{bucket}/{key}
   * - https://{bucket}.s3.amazonaws.com/{key}  (us-east-1)
   * - Custom/CloudFront URL if AWS_S3_PUBLIC_BASE_URL is set (assumes current bucket)
   */
  async deleteByUrl(url: string): Promise<{ bucket: string; key: string }> {
    const parsed = this.parseS3Url(url);
    if (!parsed) {
      throw new BadRequestException('Unsupported S3 URL format');
    }

    const { bucket, key } = parsed;

    try {
      await this.s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      return { bucket, key };
    } catch (err) {
      this.logger.error(`deleteByUrl failed for ${bucket}/${key}: ${String(err)}`);
      throw new InternalServerErrorException('Failed to delete file from S3');
    }
  }

  // ──────────────────────────────────────────────────────────────────────────────
  // Helpers
  // ──────────────────────────────────────────────────────────────────────────────

  private buildPublicUrl(bucket: string, key: string): string {
    // If you use CloudFront or a custom CDN domain, set AWS_S3_PUBLIC_BASE_URL (e.g., https://cdn.example.com)
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl.replace(/\/+$/, '')}/${key}`;
    }
    // Standard virtual-hosted–style URL:
    // Note: Including region works for all regions. (us-east-1 also supports regionless)
    return `https://${bucket}.s3.${this.region}.amazonaws.com/${encodeURI(key)}`;
  }

  private sanitizeName(name: string): string {
    return name
      .trim()
      .normalize('NFKC') // normalize unicode
      .replace(/\s+/g, '_') // spaces → underscores
      .replace(/[^a-zA-Z0-9._-]/g, '_') // anything not allowed → underscore
      .replace(/_+/g, '_'); // collapse multiple underscores
  }
  /**
   * Parse supported S3/CloudFront URLs into { bucket, key }.
   * Returns null if unsupported.
   */
  private parseS3Url(urlStr: string): { bucket: string; key: string } | null {
    try {
      const u = new URL(urlStr);

      // If a custom CDN/base url is configured, assume this.bucket and strip prefix
      if (this.publicBaseUrl) {
        const base = new URL(this.publicBaseUrl);
        if (u.host === base.host) {
          let key = u.pathname.replace(/^\/+/, '');
          return { bucket: this.bucket, key };
        }
      }

      // virtual-hosted–style: {bucket}.s3.{region}.amazonaws.com/key
      // also covers {bucket}.s3.amazonaws.com/key (regionless)
      const vh = u.host.match(/^([^.]*)\.s3(?:[.-]([a-z0-9-]+))?\.amazonaws\.com$/i);
      if (vh) {
        const bucket = vh[1];
        const key = u.pathname.replace(/^\/+/, '');
        return { bucket, key };
      }

      // path-style: s3.{region}.amazonaws.com/{bucket}/{key}
      const ps = u.host.match(/^s3[.-]([a-z0-9-]+)\.amazonaws\.com$/i);
      if (ps) {
        const [, ,] = ps;
        const path = u.pathname.replace(/^\/+/, '');
        const firstSlash = path.indexOf('/');
        if (firstSlash > 0) {
          const bucket = path.substring(0, firstSlash);
          const key = path.substring(firstSlash + 1);
          return { bucket, key };
        }
      }

      return null;
    } catch {
      return null;
    }
  }
}
