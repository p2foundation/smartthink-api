import { Controller, Get, Param, Req } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { RegionsService } from './regions.service';

@ApiTags('regions')
@Controller('regions')
export class RegionsController {
  constructor(private readonly regionsService: RegionsService) {}

  @Get()
  @ApiOperation({ summary: 'List all active regions with config' })
  async findAll() {
    const regions = await this.regionsService.findAll();
    return { success: true, data: regions };
  }

  @Get('detect')
  @ApiOperation({ summary: 'Auto-detect region from IP address' })
  async detect(@Req() req: Request) {
    // Try Cloudflare header first, then X-Forwarded-For, then remote IP
    const ip =
      (req.headers['cf-connecting-ip'] as string) ??
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
      req.ip ??
      '0.0.0.0';

    const regionCode = this.regionsService.detectRegionFromIp(ip);
    const region = await this.regionsService.findByCode(regionCode);

    return { success: true, data: region };
  }

  @Get(':code')
  @ApiOperation({ summary: 'Get region by code' })
  async findByCode(@Param('code') code: string) {
    const region = await this.regionsService.findByCode(code.toUpperCase());
    return { success: true, data: region };
  }
}
