import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type ZoomToken = {
  accessToken: string;
  expiresAt: number;
};

type ZoomMeeting = {
  id: number;
  join_url: string;
  start_url: string;
  password?: string;
};

@Injectable()
export class ZoomService {
  private readonly logger = new Logger(ZoomService.name);
  private tokenCache?: ZoomToken;

  constructor(private readonly config: ConfigService) {}

  private get zoomAccountId() {
    return this.config.get<string>('ZOOM_ACCOUNT_ID') ?? '';
  }

  private get zoomClientId() {
    return this.config.get<string>('ZOOM_CLIENT_ID') ?? '';
  }

  private get zoomClientSecret() {
    return this.config.get<string>('ZOOM_CLIENT_SECRET') ?? '';
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.tokenCache && this.tokenCache.expiresAt > now + 60_000) {
      return this.tokenCache.accessToken;
    }

    if (!this.zoomAccountId || !this.zoomClientId || !this.zoomClientSecret) {
      throw new Error('Zoom credentials are not configured');
    }

    const basicAuth = Buffer.from(`${this.zoomClientId}:${this.zoomClientSecret}`).toString('base64');
    const tokenUrl = `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${this.zoomAccountId}`;

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Zoom token error: ${response.status} ${errorText}`);
      throw new Error('Failed to retrieve Zoom access token');
    }

    const data = (await response.json()) as { access_token: string; expires_in: number };
    this.tokenCache = {
      accessToken: data.access_token,
      expiresAt: now + data.expires_in * 1000,
    };

    return data.access_token;
  }

  async createMeeting(params: {
    hostEmail?: string;
    topic: string;
    startTime: Date;
    durationMinutes: number;
    timezone: string;
  }): Promise<ZoomMeeting> {
    const token = await this.getAccessToken();
    const userId = params.hostEmail ?? 'me';

    const response = await fetch(`https://api.zoom.us/v2/users/${userId}/meetings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        topic: params.topic,
        type: 2, // scheduled meeting
        start_time: params.startTime.toISOString(),
        duration: params.durationMinutes,
        timezone: params.timezone,
        settings: {
          join_before_host: false,
          approval_type: 0,
          meeting_authentication: false,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Zoom create meeting error: ${response.status} ${errorText}`);
      throw new Error('Failed to create Zoom meeting');
    }

    return (await response.json()) as ZoomMeeting;
  }
}
