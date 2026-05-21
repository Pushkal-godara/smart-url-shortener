import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRedis } from '../cache/redis.provider';
import Redis from 'ioredis';

export interface TokenBucketOptions {
  capacity: number;     // max tokens (burst ceiling)
  refillRate: number;   // tokens added per second
  keyPrefix?: string;   // namespace for the bucket key
}

export const TOKEN_BUCKET_KEY = 'TOKEN_BUCKET';
export const TokenBucket = (opts: TokenBucketOptions) =>
  SetMetadata(TOKEN_BUCKET_KEY, opts);

/**
 * Atomic token-bucket implementation using a Redis Lua script.
 *
 * State stored per key: [tokens (float), last_refill_ms (int)]
 *
 * The Lua script runs atomically — no race conditions between
 * read-compute-write. Falls back to allowing the request if Redis
 * is unreachable so a cache outage never takes down the API.
 */
const TOKEN_BUCKET_LUA = `
local key        = KEYS[1]
local capacity   = tonumber(ARGV[1])
local refill_rate = tonumber(ARGV[2])
local now_ms     = tonumber(ARGV[3])
local ttl_sec    = tonumber(ARGV[4])

local data = redis.call('HMGET', key, 'tokens', 'last_refill')
local tokens      = tonumber(data[1]) or capacity
local last_refill = tonumber(data[2]) or now_ms

local elapsed_sec = math.max(0, (now_ms - last_refill) / 1000)
local refilled    = elapsed_sec * refill_rate
tokens = math.min(capacity, tokens + refilled)

if tokens >= 1 then
  tokens = tokens - 1
  redis.call('HSET', key, 'tokens', tokens, 'last_refill', now_ms)
  redis.call('EXPIRE', key, ttl_sec)
  return { 1, math.floor(tokens), math.floor(capacity - tokens) }
else
  redis.call('HSET', key, 'tokens', tokens, 'last_refill', now_ms)
  redis.call('EXPIRE', key, ttl_sec)
  local retry_after = math.ceil((1 - tokens) / refill_rate)
  return { 0, 0, math.floor(capacity), retry_after }
end
`;

@Injectable()
export class TokenBucketGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectRedis() private redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const opts = this.reflector.getAllAndOverride<TokenBucketOptions>(TOKEN_BUCKET_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!opts) return true;

    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    const ip     = req.ip ?? 'unknown';
    const userId = req.user?.id;
    const prefix = opts.keyPrefix ?? 'tb';

    // Enforce two independent buckets — per-IP always, per-user when authenticated
    const keys = [`${prefix}:ip:${ip}`];
    if (userId) keys.push(`${prefix}:user:${userId}`);

    const ttlSec = Math.ceil(opts.capacity / opts.refillRate) * 2;

    try {
      for (const key of keys) {
        const result = await (this.redis as any).eval(
          TOKEN_BUCKET_LUA,
          1,
          key,
          opts.capacity,
          opts.refillRate,
          Date.now(),
          ttlSec,
        ) as number[];

        const allowed     = result[0] === 1;
        const remaining   = result[1];
        const retryAfter  = result[3];

        res.setHeader('X-RateLimit-Limit',     opts.capacity);
        res.setHeader('X-RateLimit-Remaining', remaining);
        res.setHeader('X-RateLimit-Key',       key);

        if (!allowed) {
          res.setHeader('Retry-After', retryAfter ?? 1);
          throw new HttpException(
            {
              statusCode: HttpStatus.TOO_MANY_REQUESTS,
              message: 'Rate limit exceeded',
              retryAfter,
            },
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }
    } catch (err) {
      if (err instanceof HttpException) throw err;
      // Redis unreachable — fail open so a cache outage doesn't block all traffic
      return true;
    }

    return true;
  }
}
