// src/config/redis.config.ts
import { registerAs } from '@nestjs/config';

/**
 * Redis Configuration
 * -------------------
 * Central place to read Redis settings from env.
 * Registered under key 'redis' -> use configService.get('redis.*')
 */
export default registerAs('redis', () => ({
  /**
   * Host/IP of Redis server
   * Default: localhost (good for local dev)
   */
  host: process.env.REDIS_HOST || 'localhost',

  /**
   * Redis TCP port
   * Default: 6379
   */
  port: process.env.REDIS_PORT ? parseInt(process.env.REDIS_PORT, 10) : 6379,

  /**
   * Password for Redis AUTH (if enabled)
   * Default: '' (no auth)
   * ⚠️ Use env/secret manager in prod.
   */
  password: process.env.REDIS_PASSWORD || '',

  /**
   * Default TTL for cache entries (in seconds)
   * Example: 3600 = 1 hour
   */
  ttl: process.env.REDIS_TTL ? parseInt(process.env.REDIS_TTL, 10) : 3600,

  /**
   * Optional: global key prefix to avoid collisions across environments
   * Example result key: reciprocity:session:USER_ID
   */
  keyPrefix: process.env.REDIS_PREFIX || 'reciprocity:',

  /**
   * Optional: enable TLS for managed Redis (Upstash, AWS ElastiCache with in-transit)
   * Set REDIS_TLS=true to turn on.
   */
  tls: String(process.env.REDIS_TLS) === 'true',
}));
