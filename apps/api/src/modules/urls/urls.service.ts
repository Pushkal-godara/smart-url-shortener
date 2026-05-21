import { Injectable, BadRequestException, NotFoundException, ForbiddenException, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bullmq';
import { customAlphabet } from 'nanoid';
import { PrismaService } from '../prisma/prisma.service';
import { SpamService } from '../spam/spam.service';
import { ShortenUrlDto } from './dto/shorten-url.dto';

const nanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 7);

const SPAM_SCORE_THRESHOLD = 0.7;

// Tiered TTLs (seconds) based on click count.
// Works with allkeys-lfu: hot URLs get a longer TTL so their LFU counter
// has more time to accumulate, making them less likely to be evicted under
// memory pressure before the TTL expires.
function ttlForClickCount(clicks: number): number {
  if (clicks >= 1000) return 60 * 60;      // 1 hour  — viral
  if (clicks >= 100)  return 60 * 30;      // 30 min  — popular
  if (clicks >= 10)   return 60 * 10;      // 10 min  — warm
  return 60 * 2;                           // 2 min   — cold / new
}

@Injectable()
export class UrlsService {
  constructor(
    private prisma: PrismaService,
    private spamService: SpamService,
    private config: ConfigService,
    @Inject(CACHE_MANAGER) private cache: Cache,
    @InjectQueue('analytics') private analyticsQueue: Queue,
  ) {}

  async shorten(dto: ShortenUrlDto, userId?: string) {
    const { score } = await this.spamService.score(dto.url);
    if (score >= SPAM_SCORE_THRESHOLD) {
      throw new BadRequestException(`URL flagged as potentially malicious (score: ${score.toFixed(2)})`);
    }

    const shortCode = dto.customAlias ?? nanoid();

    const url = await this.prisma.url.create({
      data: {
        shortCode,
        originalUrl: dto.url,
        customAlias: dto.customAlias,
        userId,
        spamScore: score,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });

    // New URLs start cold (0 clicks) — 2-minute TTL
    await this.cache.set(`url:${shortCode}`, url.originalUrl, ttlForClickCount(0) * 1000);

    const baseUrl = this.config.get('app.baseUrl');
    return { shortUrl: `${baseUrl}/${shortCode}`, shortCode, spamScore: score };
  }

  async resolve(shortCode: string): Promise<string> {
    const cached = await this.cache.get<string>(`url:${shortCode}`);
    if (cached) return cached;

    const url = await this.prisma.url.findUnique({
      where: { shortCode },
      include: { _count: { select: { clicks: true } } },
    });
    if (!url || url.isBlocked) throw new NotFoundException('URL not found');
    if (url.expiresAt && url.expiresAt < new Date()) throw new NotFoundException('URL has expired');

    // Cache with a TTL proportional to how popular the URL already is.
    // This reinforces the LFU policy: hot URLs stay cached longer, reducing
    // both DB load and the chance they get evicted before next access.
    const ttl = ttlForClickCount(url._count.clicks);
    await this.cache.set(`url:${shortCode}`, url.originalUrl, ttl * 1000);
    return url.originalUrl;
  }

  async findByUser(userId: string) {
    return this.prisma.url.findMany({
      where: { userId },
      include: { _count: { select: { clicks: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async delete(shortCode: string, userId: string) {
    const url = await this.prisma.url.findUnique({ where: { shortCode } });
    if (!url) throw new NotFoundException();
    if (url.userId !== userId) throw new ForbiddenException();
    await this.prisma.url.delete({ where: { shortCode } });
    await this.cache.del(`url:${shortCode}`);
  }
}
