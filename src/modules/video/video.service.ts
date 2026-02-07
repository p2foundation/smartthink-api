import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Mux from '@mux/mux-node';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { JwtPayload } from '../../shared';

@Injectable()
export class VideoService {
  private readonly mux?: Mux;
  private readonly muxSigningKeyId?: string;
  private readonly muxSigningKeyPrivate?: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const tokenId = this.config.get<string>('MUX_TOKEN_ID');
    const tokenSecret = this.config.get<string>('MUX_TOKEN_SECRET');
    if (tokenId && tokenSecret) {
      this.mux = new Mux({ tokenId, tokenSecret });
    }
    this.muxSigningKeyId = this.config.get<string>('MUX_SIGNING_KEY_ID');
    this.muxSigningKeyPrivate = this.config.get<string>('MUX_SIGNING_KEY_PRIVATE');
  }

  async createDirectUpload(lessonId: string, actor: JwtPayload) {
    if (!this.mux) {
      throw new Error('MUX credentials not configured');
    }

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { include: { course: true } } },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');

    const adminRoles = new Set(['CONTENT_MANAGER', 'ADMIN', 'SUPER_ADMIN']);
    const isAdmin = adminRoles.has(actor.role);
    const isOwner = lesson.module.course.instructorId === actor.sub;
    if (!isAdmin && !isOwner) throw new ForbiddenException('You do not have permission to upload for this lesson');

    const upload = await this.mux.video.uploads.create({
      new_asset_settings: {
        playback_policy: this.muxSigningKeyId ? ['signed'] : ['public'],
        passthrough: JSON.stringify({ lessonId }),
      },
      cors_origin: this.config.get<string>('APP_URL') ?? 'http://localhost:3000',
    });

    return { uploadId: upload.id, url: upload.url };
  }

  async handleWebhook(event: any) {
    if (!event || !event.type) return;

    if (event.type === 'video.upload.asset_created' || event.type === 'video.asset.ready') {
      const asset = event.data?.asset ?? event.data;
      if (!asset) return;

      const playbackId = asset.playback_ids?.[0]?.id;
      const passthrough = event.data?.passthrough ?? asset.passthrough;
      const lessonId = this.extractLessonId(passthrough);

      if (lessonId) {
        await this.prisma.lesson.update({
          where: { id: lessonId },
          data: {
            videoProvider: 'MUX',
            videoAssetId: asset.id,
            videoPlaybackId: playbackId ?? null,
            videoUrl: playbackId ? `https://stream.mux.com/${playbackId}.m3u8` : null,
          },
        });
      }
    }
  }

  async getPlaybackUrl(lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!lesson || !lesson.videoPlaybackId) {
      throw new NotFoundException('No playback ID found for lesson');
    }

    if (this.muxSigningKeyId && this.muxSigningKeyPrivate) {
      // For now, return the unsigned URL - JWT signing needs proper Mux API setup
      return `https://stream.mux.com/${lesson.videoPlaybackId}.m3u8`;
    }

    return `https://stream.mux.com/${lesson.videoPlaybackId}.m3u8`;
  }

  private extractLessonId(passthrough?: string): string | null {
    if (!passthrough) return null;
    try {
      const data = JSON.parse(passthrough);
      return data.lessonId ?? null;
    } catch {
      return null;
    }
  }
}
