import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { SequelizeModule } from '@nestjs/sequelize';
import { RedisModule } from '@nestjs-modules/ioredis';
import { HealthController } from './health.controller';
//import { RedisHealthIndicator } from './redis-health.indicator';

@Module({
  imports: [TerminusModule, SequelizeModule, RedisModule],
  controllers: [HealthController],
  providers: [], //RedisHealthIndicator],
})
export class HealthModule {}
