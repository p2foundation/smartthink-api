import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PrismaService } from '../../common/prisma/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Health check' })
  async check() {
    let dbStatus = 'ok';

    const dbOk = await this.prisma.healthCheck();
    if (!dbOk) dbStatus = 'error';

    return {
      success: true,
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
        services: {
          api: 'ok',
          database: dbStatus,
        },
      },
    };
  }
}
