// src/infrastructure/storage/s3.service.ts
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  S3ClientConfig,
} from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
import type { Response } from 'express';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { pipeline } from 'stream/promises';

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
  private readonly s3: S3Client;

  constructor() {
    // If keys exist in env, use them (local dev). Else rely on IAM role (EC2/ECS/Lambda).
    const clientCfg: S3ClientConfig = {
      region: this.region,
    };

    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    const sessionToken = process.env.AWS_SESSION_TOKEN; // optional (for temporary creds)

    if (accessKeyId && secretAccessKey) {
      clientCfg.credentials = {
        accessKeyId,
        secretAccessKey,
        ...(sessionToken ? { sessionToken } : {}),
      };
    }
    // // Optional: LocalStack support
    // if (process.env.AWS_LOCALSTACK === '1') {
    //   clientCfg.endpoint = process.env.AWS_ENDPOINT_URL_S3 ?? 'http://localhost:4566';
    //   clientCfg.forcePathStyle = true;
    // }

    this.s3 = new S3Client(clientCfg);
  }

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

  /**
   * Stream an S3 object (by URL) directly to the HTTP response.
   * - For images/avatars: set inline = true  (renders in browser)
   * - For resumes/PDFs:   set inline = false (forces download)
   */
  async streamToResponseByUrl(
    res: Response,
    fileUrl: string,
    opts: { inline?: boolean; downloadName?: string; extraCacheControl?: string } = {},
  ): Promise<void> {
    const { inline = true, downloadName, extraCacheControl } = opts;

    // Reuse your URL → {bucket,key} parser
    const parsed = this.parseS3Url(fileUrl);
    if (!parsed) {
      res.status(400).send('Unsupported S3 URL format');
      return;
    }

    const { bucket, key } = parsed;

    try {
      const out = await this.s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));

      // Default headers
      const contentType = out.ContentType ?? 'application/octet-stream';
      const contentLength = out.ContentLength ?? undefined;
      const etag = out.ETag ?? undefined;
      const lastModified = out.LastModified?.toUTCString();
      const cacheControl =
        extraCacheControl ?? out.CacheControl ?? (inline ? 'public, max-age=300' : 'no-store'); // adjust for your case

      // Content-Disposition (inline vs attachment)
      const safeName =
        downloadName ??
        key.split('/').pop() ??
        (contentType.startsWith('image/') ? 'image' : 'file');

      const disposition = inline
        ? `inline; filename="${safeName}"`
        : `attachment; filename="${safeName}"`;

      // Set headers before streaming
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', disposition);
      if (cacheControl) res.setHeader('Cache-Control', cacheControl);
      if (etag) res.setHeader('ETag', etag);
      if (lastModified) res.setHeader('Last-Modified', lastModified);
      if (typeof contentLength === 'number')
        res.setHeader('Content-Length', contentLength.toString());

      // Stream body to client (handles backpressure & errors)
      // Body is a Node.js Readable stream in AWS SDK v3 (Node)
      await pipeline(out.Body as NodeJS.ReadableStream, res);
    } catch (err) {
      this.logger.error(`streamToResponseByUrl failed for ${bucket}/${key}: ${String(err)}`);
      // Avoid leaking internal error details to client
      if (!res.headersSent) res.status(404).send('File not found or access denied');
    }
  }
}
