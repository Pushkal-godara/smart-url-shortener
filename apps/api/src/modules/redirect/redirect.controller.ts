import { Controller, Get, Param, Req, Res, NotFoundException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bullmq';
import { UrlsService } from '../urls/urls.service';

@ApiTags('Redirect')
@Controller()
export class RedirectController {
  constructor(
    private urlsService: UrlsService,
    @InjectQueue('analytics') private analyticsQueue: Queue,
  ) {}

  @Get(':code')
  @ApiOperation({ summary: 'Redirect to original URL' })
  async redirect(@Param('code') code: string, @Req() req: Request, @Res() res: Response) {
    const originalUrl = await this.urlsService.resolve(code);

    this.analyticsQueue.add('record-click', {
      shortCode: code,
      ip: req.ip,
      referrer: req.headers.referer,
      userAgent: req.headers['user-agent'],
    });

    return res.redirect(301, originalUrl);
  }
}
