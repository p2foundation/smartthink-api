import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { LiveProvider, LiveSessionStatus } from '../../shared';
import { ZoomService } from '../zoom/zoom.service';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly zoomService: ZoomService,
  ) {}

  async list(regionCode?: string) {
    const where: Record<string, unknown> = {};
    if (regionCode) {
      where.regionCode = regionCode;
    }

    return this.prisma.event.findMany({
      where,
      include: {
        sessions: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getById(id: string) {
    return this.prisma.event.findUnique({
      where: { id },
      include: { sessions: true },
    });
  }

  async create(dto: CreateEventDto) {
    const sessionProvider = dto.liveProvider ?? LiveProvider.ZOOM;
    const startDate = dto.startsAt ? new Date(dto.startsAt) : undefined;
    const endDate = dto.endsAt ? new Date(dto.endsAt) : undefined;

    let zoomData: {
      meetingId?: string;
      joinUrl?: string;
      startUrl?: string;
      passcode?: string;
    } | null = null;

    if (sessionProvider === LiveProvider.ZOOM && startDate) {
      try {
        const durationMinutes = endDate
          ? Math.max(15, Math.round((endDate.getTime() - startDate.getTime()) / 60000))
          : 60;
        const meeting = await this.zoomService.createMeeting({
          hostEmail: dto.hostEmail,
          topic: dto.title,
          startTime: startDate,
          durationMinutes,
          timezone: dto.timezone ?? 'Africa/Accra',
        });

        zoomData = {
          meetingId: String(meeting.id),
          joinUrl: meeting.join_url,
          startUrl: meeting.start_url,
          passcode: meeting.password,
        };
      } catch (error) {
        this.logger.error(
          `Zoom meeting creation failed for event "${dto.title}": ${String(error)}`,
        );
      }
    }

    return this.prisma.event.create({
      data: {
        title: dto.title,
        description: dto.description,
        type: dto.type,
        timezone: dto.timezone ?? 'Africa/Accra',
        startsAt: startDate,
        endsAt: endDate,
        regionCode: dto.regionCode,
        sessions: {
          create: [
            {
              provider: sessionProvider,
              scheduledStart: startDate,
              scheduledEnd: endDate,
              status: LiveSessionStatus.SCHEDULED,
              meetingId: zoomData?.meetingId,
              joinUrl: zoomData?.joinUrl,
              startUrl: zoomData?.startUrl,
              passcode: zoomData?.passcode,
              hostEmail: dto.hostEmail,
            },
          ],
        },
      },
      include: { sessions: true },
    });
  }
}
