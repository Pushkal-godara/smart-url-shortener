import {
  Controller, Post, Get, Delete, Body, Param, UseGuards, Request, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UrlsService } from './urls.service';
import { ShortenUrlDto } from './dto/shorten-url.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtGuard } from '../../common/guards/optional-jwt.guard';

@ApiTags('URLs')
@Controller()
export class UrlsController {
  constructor(private readonly urlsService: UrlsService) {}

  @Post('shorten')
  @UseGuards(OptionalJwtGuard)
  @Throttle({ short: { limit: 3, ttl: 1000 }, long: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Shorten a URL' })
  @ApiResponse({ status: 201, description: 'URL shortened successfully' })
  @ApiResponse({ status: 400, description: 'URL flagged as spam' })
  shorten(@Body() dto: ShortenUrlDto, @Request() req) {
    return this.urlsService.shorten(dto, req.user?.id);
  }

  @Get('urls')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List URLs for authenticated user' })
  listMyUrls(@Request() req) {
    return this.urlsService.findByUser(req.user.id);
  }

  @Delete('urls/:code')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteUrl(@Param('code') code: string, @Request() req) {
    return this.urlsService.delete(code, req.user.id);
  }
}
