import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import * as path from 'path';
import { ThrottlerModule } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { BullModule } from '@nestjs/bull';
import { redisStore } from 'cache-manager-redis-yet';
import { AuthModule } from './modules/auth/auth.module';
import { UrlsModule } from './modules/urls/urls.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { RedirectModule } from './modules/redirect/redirect.module';
import { SpamModule } from './modules/spam/spam.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { RateLimitModule } from './modules/rate-limit/rate-limit.module';
import appConfig from './config/app.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        path.join(process.cwd(), '.env.local'),
        path.join(process.cwd(), '.env'),
      ],
      load: [appConfig],
    }),

    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          { name: 'short', ttl: 1000, limit: 5 },
          { name: 'long',  ttl: 60000, limit: 100 },
        ],
      }),
    }),

    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => ({
        store: await redisStore({ socket: { host: config.get('REDIS_HOST'), port: config.get('REDIS_PORT') } }),
        ttl: 60 * 5,
      }),
    }),

    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: { host: config.get('REDIS_HOST'), port: config.get('REDIS_PORT') },
      }),
    }),

    PrismaModule,
    RateLimitModule,
    AuthModule,
    UrlsModule,
    AnalyticsModule,
    RedirectModule,
    SpamModule,
  ],
})
export class AppModule {}
