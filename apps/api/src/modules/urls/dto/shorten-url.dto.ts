import { IsUrl, IsOptional, IsString, MinLength, MaxLength, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ShortenUrlDto {
  @ApiProperty({ example: 'https://example.com/very/long/url' })
  @IsUrl({}, { message: 'Must be a valid URL' })
  url: string;

  @ApiPropertyOptional({ example: 'my-link' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(20)
  customAlias?: string;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
