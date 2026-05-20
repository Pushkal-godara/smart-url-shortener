import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { ClickProcessor } from './click.processor';

@Module({
  imports: [BullModule.registerQueue({ name: 'analytics' })],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, ClickProcessor],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
