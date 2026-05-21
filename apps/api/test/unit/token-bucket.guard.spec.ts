import { ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TokenBucketGuard, TOKEN_BUCKET_KEY } from '../../src/modules/rate-limit/token-bucket.guard';

const buildMockRedis = (evalResult: number[]) => ({
  eval: jest.fn().mockResolvedValue(evalResult),
});

const buildCtx = (overrides: Partial<{ ip: string; userId: string }> = {}): ExecutionContext => ({
  switchToHttp: () => ({
    getRequest: () => ({ ip: overrides.ip ?? '1.2.3.4', user: overrides.userId ? { id: overrides.userId } : undefined }),
    getResponse: () => ({ setHeader: jest.fn() }),
  }),
  getHandler: () => ({}),
  getClass: () => ({}),
} as any);

describe('TokenBucketGuard', () => {
  const opts = { capacity: 5, refillRate: 1, keyPrefix: 'test' };

  let reflector: Reflector;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(opts) } as any;
  });

  it('allows request when tokens are available', async () => {
    const redis = buildMockRedis([1, 4, 1]);
    const guard = new TokenBucketGuard(reflector, redis as any);
    await expect(guard.canActivate(buildCtx())).resolves.toBe(true);
  });

  it('throws 429 when bucket is empty', async () => {
    const redis = buildMockRedis([0, 0, 5, 1]);
    const guard = new TokenBucketGuard(reflector, redis as any);
    await expect(guard.canActivate(buildCtx())).rejects.toBeInstanceOf(HttpException);
  });

  it('checks both ip and user buckets when authenticated', async () => {
    const redis = buildMockRedis([1, 4, 1]);
    const guard = new TokenBucketGuard(reflector, redis as any);
    await guard.canActivate(buildCtx({ userId: 'user-123' }));
    expect(redis.eval).toHaveBeenCalledTimes(2);
  });

  it('fails open when Redis is unreachable', async () => {
    const redis = { eval: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')) };
    const guard = new TokenBucketGuard(reflector, redis as any);
    await expect(guard.canActivate(buildCtx())).resolves.toBe(true);
  });

  it('skips guard when no metadata is set', async () => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as any;
    const redis = buildMockRedis([1, 4, 1]);
    const guard = new TokenBucketGuard(reflector, redis as any);
    await expect(guard.canActivate(buildCtx())).resolves.toBe(true);
    expect(redis.eval).not.toHaveBeenCalled();
  });
});
