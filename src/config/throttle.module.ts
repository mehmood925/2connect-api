import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule as BaseThrottlerModule, ThrottlerModuleOptions } from '@nestjs/throttler';

@Module({
  imports: [
    BaseThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService): ThrottlerModuleOptions => ({
        throttlers: [
          {
            ttl: configService.get<number>('THROTTLE_TTL', 60), // time window in seconds
            limit: configService.get<number>('THROTTLE_LIMIT', 10), // max requests
          },
        ],
      }),
      inject: [ConfigService],
    }),
  ],
  exports: [BaseThrottlerModule],
})
export class ThrottlerModule {}
