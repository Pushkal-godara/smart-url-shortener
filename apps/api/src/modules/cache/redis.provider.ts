import { Inject, Logger } from '@nestjs/common';
import { FactoryProvider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';

export const InjectRedis = () => Inject(REDIS_CLIENT);

const logger = new Logger('RedisProvider');

export const RedisProvider: FactoryProvider<Redis> = {
  provide: REDIS_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => {
    const client = new Redis({
      host: config.get('REDIS_HOST', 'localhost'),
      port: config.get<number>('REDIS_PORT', 6379),
      lazyConnect: true,
    });

    // Apply LFU eviction policy at connection time so dev environments
    // without the docker redis.conf also get the correct behaviour.
    client.on('ready', async () => {
      try {
        await client.config('SET', 'maxmemory-policy', 'allkeys-lfu');
        await client.config('SET', 'lfu-log-factor',   '5');
        await client.config('SET', 'lfu-decay-time',   '2');
        logger.log('Redis eviction policy set: allkeys-lfu (log-factor=5, decay=2m)');
      } catch (err) {
        // CONFIG SET is disabled on some managed Redis providers (e.g. Redis Cloud
        // free tier). The docker redis.conf is the authoritative source in prod.
        logger.warn(`Could not set Redis eviction policy via CONFIG SET: ${err.message}`);
      }
    });

    return client;
  },
};
