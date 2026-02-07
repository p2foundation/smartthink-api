import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsDateString, IsUUID } from 'class-validator';
import { EventType, LiveProvider } from '../../../shared';

export class CreateEventDto {
  @ApiProperty({ example: 'SOC Analyst Live Class' })
  @IsString()
  title!: string;

  @ApiPropertyOptional({ example: 'Hands-on live session with SOC analysts' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: EventType, example: EventType.CLASS })
  @IsEnum(EventType)
  type!: EventType;

  @ApiPropertyOptional({ example: 'Africa/Accra' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ example: '2026-03-10T10:00:00Z' })
  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @ApiPropertyOptional({ example: '2026-03-10T12:00:00Z' })
  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @ApiPropertyOptional({ example: 'GH', description: 'Region code (GH, NG, US, EU)' })
  @IsOptional()
  @IsString()
  regionCode?: string;

  @ApiPropertyOptional({ enum: LiveProvider, example: LiveProvider.ZOOM })
  @IsOptional()
  @IsEnum(LiveProvider)
  liveProvider?: LiveProvider;

  @ApiPropertyOptional({ example: 'host@smartthinkllc.com', description: 'Zoom host email' })
  @IsOptional()
  @IsString()
  hostEmail?: string;
}
