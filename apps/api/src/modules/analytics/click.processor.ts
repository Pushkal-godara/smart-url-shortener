import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bullmq';
import * as geoip from 'geoip-lite';
import { UAParser } from 'ua-parser-js';
import { PrismaService } from '../prisma/prisma.service';

@Processor('analytics')
export class ClickProcessor {
  constructor(private prisma: PrismaService) {}

  @Process('record-click')
  async handleClick(job: Job) {
    const { shortCode, ip, referrer, userAgent } = job.data;

    const geo = geoip.lookup(ip);
    const parser = new UAParser(userAgent);
    const ua = parser.getResult();

    const url = await this.prisma.url.findUnique({ where: { shortCode } });
    if (!url) return;

    await this.prisma.click.create({
      data: {
        urlId: url.id,
        ip,
        country: geo?.country,
        city: geo?.city,
        referrer,
        userAgent,
        device: ua.device.type ?? 'desktop',
        browser: ua.browser.name,
        os: ua.os.name,
      },
    });
  }
}
