// src/infrastructure/redis/redis.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RedisModule as IoRedisModule } from '@nestjs-modules/ioredis';

@Module({
  imports: [
    // Build Redis connection at runtime using env vars
    IoRedisModule.forRootAsync({
      imports: [ConfigModule], // expose ConfigService
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        // Basic flags
        const host = config.get<string>('REDIS_HOST') || 'localhost';
        const port = Number(config.get<number>('REDIS_PORT') || 6379);
        const password = config.get<string>('REDIS_PASSWORD') || '';
        const username = config.get<string>('REDIS_USERNAME') || undefined; // Redis ACL (optional)
        const keyPrefix = config.get<string>('REDIS_PREFIX') || 'reciprocity:'; // avoid key collisions
        const db = Number(config.get<number>('REDIS_DB') || 0); // logical DB index
        const useTls = String(config.get('REDIS_TLS')) === 'true'; // TLS for Upstash/ElastiCache etc.

        // Use rediss:// when TLS is enabled, redis:// otherwise
        const scheme = useTls ? 'rediss' : 'redis';
        const url = `${scheme}://${host}:${port}`;

        return {
          type: 'single', // single-node (upgrade to 'cluster' or 'sentinel' later)
          url,

          // ioredis options
          options: {
            // Auth (username is optional; omit if not using Redis ACL)
            password: password || undefined,
            username,

            // Namespace keys across envs/services
            keyPrefix,

            // Select logical DB (0..15 typical)
            db,

            // TLS: most managed providers want an empty object to enable
            tls: useTls ? {} : undefined,

            // Reasonable retry policy for MVP
            // Backoff up to ~2s; return null to stop retrying
            retryStrategy: (times: number) => Math.min(times * 100, 2000),

            // Avoid hanging requests if connection drops
            maxRetriesPerRequest: 3,

            // Optional: reconnect only on transient errors
            reconnectOnError: (err: Error) => {
              const msg = err.message.toLowerCase();
              // retry on READONLY (failover) / connection reset
              return msg.includes('read only') || msg.includes('econnreset') ? true : false;
            },
          },
        };
      },
    }),
  ],
  exports: [IoRedisModule], // re-export so other modules can inject Redis
})
export class RedisModule {}
