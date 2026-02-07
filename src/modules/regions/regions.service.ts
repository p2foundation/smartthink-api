import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class RegionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.region.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  async findByCode(code: string) {
    const region = await this.prisma.region.findUnique({
      where: { code },
    });

    if (!region) {
      throw new NotFoundException(`Region with code "${code}" not found`);
    }

    return region;
  }

  /**
   * Detect region from IP address.
   * In production, use Cloudflare's CF-IPCountry header or MaxMind GeoIP.
   * For now, returns a default.
   */
  detectRegionFromIp(ip: string): string {
    // TODO: Integrate MaxMind GeoIP2 or use Cloudflare CF-IPCountry header
    // Placeholder: default to Ghana (Africa-first)
    void ip;
    return 'GH';
  }
}
