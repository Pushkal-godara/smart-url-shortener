import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { UrlsController } from './urls.controller';
import { UrlsService } from './urls.service';
import { SpamModule } from '../spam/spam.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'analytics' }),
    SpamModule,
  ],
  controllers: [UrlsController],
  providers: [UrlsService],
  exports: [UrlsService],
})
export class UrlsModule {}
