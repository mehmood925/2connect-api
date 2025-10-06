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
  buffer: Buffer;                     // file data to upload
  contentType: string;                // e.g. 'image/png', 'application/pdf'
  originalName: string;               // original file name from client
  keyPrefix?: string;                 // optional S3 prefix, e.g. 'users/123/resumes/'
  cacheControl?: string;              // e.g. 'public, max-age=31536000'
  acl?: 'private' | 'public-read';    // object ACL (prefer private in most cases)
};

type UploadResult = {
  bucket: string;
  key: string;                        // S3 object key
  url: string;                        // public URL (or CDN URL if configured)
  etag?: string;                      // S3 ETag (may not be MD5 for multipart)
};

@Injectable()
export class S3Service {
  private readonly logger = new Logger(S3Service.name);

  // Required envs
  private readonly bucket = process.env.AWS_S3_BUCKET!;
  private readonly region = process.env.AWS_REGION!;

  // Optional: CDN/CloudFront base (e.g., https://cdn.example.com)
  private readonly publicBaseUrl = process.env.AWS_S3_PUBLIC_BASE_URL;

  // AWS SDK v3 client
  private readonly s3: S3Client;

  constructor() {
    // Build S3 client config
    const clientCfg: S3ClientConfig = { region: this.region };

    // If static keys exist, use them (local dev); otherwise rely on IAM role
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    const sessionToken = process.env.AWS_SESSION_TOKEN; // for temp creds

    if (accessKeyId && secretAccessKey) {
      clientCfg.credentials = {
        accessKeyId,
        secretAccessKey,
        ...(sessionToken ? { sessionToken } : {}),
      };
    }

    // // LocalStack support (optional)
    // if (process.env.AWS_LOCALSTACK === '1') {
    //   clientCfg.endpoint = process.env.AWS_ENDPOINT_URL_S3 ?? 'http://localhost:4566';
    //   clientCfg.forcePathStyle = true;
    // }

    this.s3 = new S3Client(clientCfg);
  }

  /**
   * Upload a file buffer to S3.
   * - Generates a safe, unique key using UUID + sanitized originalName
   * - Returns bucket, key, public URL (or CDN URL), and ETag
   */
  async uploadBuffer(opts: UploadBufferOptions): Promise<UploadResult> {
    try {
      // Sanitize the incoming name to avoid weird characters in S3 keys
      const safeName = this.sanitizeName(opts.originalName);

      // Build final key: <prefix><uuid>-<safeName>
      const key = `${opts.keyPrefix ?? ''}${crypto.randomUUID()}-${safeName}`;

      // Prepare the upload command
      const cmd = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: opts.buffer,
        ContentType: opts.contentType,
        CacheControl: opts.cacheControl,
        ACL: opts.acl, // Tip: prefer "private" + presigned URLs or CDN
      });

      // Execute upload
      const out = await this.s3.send(cmd);

      // Build a public URL (from CDN if configured)
      const url = this.buildPublicUrl(this.bucket, key);

      return { bucket: this.bucket, key, url, etag: out.ETag };
    } catch (err) {
      // Log internal details, return generic 500 to client
      this.logger.error(`uploadBuffer failed: ${String(err)}`);
      throw new InternalServerErrorException('Failed to upload file to S3');
    }
  }

  /**
   * Delete an object using its URL.
   * - Supports virtual-hosted, path-style, and optional CDN base URLs
   */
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

  /**
   * Build a public URL for the object.
   * - If CDN base is provided, use that
   * - Else default to AWS virtual-hosted-style URL
   */
  private buildPublicUrl(bucket: string, key: string): string {
    if (this.publicBaseUrl) return `${this.publicBaseUrl.replace(/\/+$/, '')}/${key}`;
    return `https://${bucket}.s3.${this.region}.amazonaws.com/${encodeURI(key)}`;
  }

  /**
   * Make file names safe for URLs/keys.
   * - Trim & normalize unicode
   * - Replace spaces and unsafe chars with underscores
   */
  private sanitizeName(name: string): string {
    return name
      .trim()
      .normalize('NFKC')
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_+/g, '_');
  }

  /**
   * Parse S3 or CDN URL → { bucket, key }.
   * Supports:
   * - CDN base (AWS_S3_PUBLIC_BASE_URL)
   * - Virtual-hosted: https://<bucket>.s3.<region>.amazonaws.com/<key>
   * - Path-style:     https://s3.<region>.amazonaws.com/<bucket>/<key>
   */
  private parseS3Url(urlStr: string): { bucket: string; key: string } | null {
    try {
      const u = new URL(urlStr);

      // CDN case (host matches configured base)
      if (this.publicBaseUrl) {
        const base = new URL(this.publicBaseUrl);
        if (u.host === base.host) {
          const key = u.pathname.replace(/^\/+/, '');
          return { bucket: this.bucket, key };
        }
      }

      // Virtual-hosted-style
      const vh = u.host.match(/^([^.]*)\.s3(?:[.-]([a-z0-9-]+))?\.amazonaws\.com$/i);
      if (vh) return { bucket: vh[1], key: u.pathname.replace(/^\/+/, '') };

      // Path-style: s3.<region>.amazonaws.com/<bucket>/<key>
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
   * - inline=true  → browser tries to display (good for images/PDFs)
   * - inline=false → browser downloads (attachment)
   * - Uses pipeline(...) to handle backpressure
   */
  async streamToResponseByUrl(
    res: Response,
    fileUrl: string,
    opts: { inline?: boolean; downloadName?: string; extraCacheControl?: string } = {},
  ): Promise<void> {
    const { inline = true, downloadName, extraCacheControl } = opts;

    // Parse URL to get bucket/key
    const parsed = this.parseS3Url(fileUrl);
    if (!parsed) {
      res.status(400).send('Unsupported S3 URL format');
      return;
    }

    const { bucket, key } = parsed;

    try {
      // Fetch object (body is a readable stream)
      const out = await this.s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));

      // Build headers
      const contentType = out.ContentType ?? 'application/octet-stream';
      const contentLength = out.ContentLength ?? undefined;
      const etag = out.ETag ?? undefined;
      const lastModified = out.LastModified?.toUTCString();

      // Cache: prefer explicit override, then S3 object's header, else default
      const cacheControl =
        extraCacheControl ?? out.CacheControl ?? (inline ? 'public, max-age=300' : 'no-store');

      // Derive a safe file name for disposition
      const safeName =
        downloadName ??
        key.split('/').pop() ??
        (contentType.startsWith('image/') ? 'image' : 'file');

      // inline → display; attachment → download
      const disposition = inline
        ? `inline; filename="${safeName}"`
        : `attachment; filename="${safeName}"`;

      // Set response headers before streaming
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', disposition);
      if (cacheControl) res.setHeader('Cache-Control', cacheControl);
      if (etag) res.setHeader('ETag', etag);
      if (lastModified) res.setHeader('Last-Modified', lastModified);
      if (typeof contentLength === 'number') res.setHeader('Content-Length', contentLength.toString());

      // Stream S3 body → client (handles backpressure & errors)
      await pipeline(out.Body as NodeJS.ReadableStream, res);
    } catch (err) {
      this.logger.error(`streamToResponseByUrl failed for ${bucket}/${key}: ${String(err)}`);
      // Do not leak internal details to client
      if (!res.headersSent) res.status(404).send('File not found or access denied');
    }
  }
}
