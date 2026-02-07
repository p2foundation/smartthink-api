import { Controller, Post, Body, UseGuards, Headers, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { VideoService } from './video.service';
import { CreateUploadDto } from './dto/create-upload.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole, JwtPayload } from '../../shared';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';

@ApiTags('video')
@Controller('video')
export class VideoController {
  constructor(
    private readonly videoService: VideoService,
    private readonly config: ConfigService,
  ) {}

  @Post('uploads')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a Mux direct upload URL for a lesson' })
  async createUpload(@CurrentUser() user: JwtPayload, @Body() dto: CreateUploadDto) {
    const data = await this.videoService.createDirectUpload(dto.lessonId, user);
    return { success: true, data };
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Mux webhook receiver' })
  async webhook(@Headers('mux-signature') signature: string | undefined, @Body() body: any) {
    const secret = this.config.get<string>('MUX_WEBHOOK_SECRET');
    if (secret && signature) {
      const sig = signature.split(',').find((s) => s.startsWith('v1='));
      const ts = signature.split(',').find((s) => s.startsWith('t='));
      if (sig && ts) {
        const timestamp = ts.split('=')[1];
        const expected = crypto
          .createHmac('sha256', secret)
          .update(`${timestamp}.${JSON.stringify(body)}`)
          .digest('hex');
        const provided = sig.split('=')[1];
        if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided))) {
          return { success: false, message: 'Invalid signature' };
        }
      }
    }

    await this.videoService.handleWebhook(body);
    return { success: true };
  }

  @Get('playback/:lessonId')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get playback URL (signed if configured)' })
  async playback(@Param('lessonId') lessonId: string) {
    const url = await this.videoService.getPlaybackUrl(lessonId);
    return { success: true, data: { url } };
  }
}
