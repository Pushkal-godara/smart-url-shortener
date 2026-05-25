import { Module, Global } from '@nestjs/common';
import { TokenBucketGuard } from './token-bucket.guard';
import { RedisProvider } from '../cache/redis.provider';

@Global()
@Module({
  providers: [RedisProvider, TokenBucketGuard],
  exports: [RedisProvider, TokenBucketGuard],
})
export class RateLimitModule {}
