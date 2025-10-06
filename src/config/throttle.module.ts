// src/infrastructure/rate-limit/throttler.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  ThrottlerModule as BaseThrottlerModule,
  ThrottlerModuleOptions,
} from '@nestjs/throttler';
// Optional Redis-backed storage (uncomment when you install it)
// import { ThrottlerStorageRedisService } from '@nestjs/throttler-storage-redis';

@Module({
  imports: [
    // Build rate-limit settings from environment at runtime
    BaseThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): ThrottlerModuleOptions => {
        // simple flags
        const ttl = Number(config.get<number>('THROTTLE_TTL') ?? 60);     // seconds
        const limit = Number(config.get<number>('THROTTLE_LIMIT') ?? 10); // requests per ttl
        const isTest = config.get<string>('NODE_ENV') === 'test';

        return {
          // You can define multiple throttlers if needed (e.g., per-route groups)
          throttlers: [
            {
              ttl,
              limit,
            },
          ],

          // Disable throttling in tests (optional)
          skipIf: () => isTest,

          // Optional: customize the error text returned when limited
          errorMessage:
            config.get<string>('THROTTLE_ERROR_MESSAGE') ||
            'Too many requests. Please try again shortly.',

          // ---- Optional: Redis storage (recommended for multi-instance deployments) ----
          // storage: new ThrottlerStorageRedisService({
          //   host: config.get<string>('REDIS_HOST') || 'localhost',
          //   port: Number(config.get<number>('REDIS_PORT') || 6379),
          //   password: config.get<string>('REDIS_PASSWORD') || undefined,
          //   // enable TLS if your provider requires it
          //   tls: String(config.get('REDIS_TLS')) === 'true' ? {} : undefined,
          //   keyPrefix: config.get<string>('REDIS_PREFIX') || 'reciprocity:',
          // }),
        };
      },
    }),
  ],
  // Re-export so other modules can import just this wrapper
  exports: [BaseThrottlerModule],
})
export class ThrottlerModule {}
