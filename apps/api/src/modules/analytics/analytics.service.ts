import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getUrlStats(shortCode: string) {
    const url = await this.prisma.url.findUnique({
      where: { shortCode },
      include: { _count: { select: { clicks: true } } },
    });

    const [byCountry, byDevice, byBrowser, clicksOverTime] = await Promise.all([
      this.prisma.click.groupBy({
        by: ['country'],
        where: { url: { shortCode } },
        _count: true,
        orderBy: { _count: { country: 'desc' } },
        take: 10,
      }),
      this.prisma.click.groupBy({
        by: ['device'],
        where: { url: { shortCode } },
        _count: true,
      }),
      this.prisma.click.groupBy({
        by: ['browser'],
        where: { url: { shortCode } },
        _count: true,
        orderBy: { _count: { browser: 'desc' } },
        take: 5,
      }),
      this.prisma.$queryRaw`
        SELECT DATE_TRUNC('day', "clickedAt") AS day, COUNT(*) AS clicks
        FROM "Click"
        JOIN "Url" ON "Click"."urlId" = "Url"."id"
        WHERE "Url"."shortCode" = ${shortCode}
        GROUP BY day ORDER BY day DESC LIMIT 30
      `,
    ]);

    return { url, byCountry, byDevice, byBrowser, clicksOverTime };
  }
}
