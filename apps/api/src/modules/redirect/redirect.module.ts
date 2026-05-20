import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { RedirectController } from './redirect.controller';
import { UrlsModule } from '../urls/urls.module';
import { AnalyticsModule } from '../analytics/analytics.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'analytics' }),
    UrlsModule,
    AnalyticsModule,
  ],
  controllers: [RedirectController],
})
export class RedirectModule {}
