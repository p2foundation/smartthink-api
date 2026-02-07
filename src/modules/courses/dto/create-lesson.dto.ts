import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateLessonDto {
  @ApiProperty({ example: 'What is SIEM?' })
  @IsString()
  @MinLength(1)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  videoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  thumbnailUrl?: string;

  @ApiPropertyOptional({ description: 'Additional media array (JSON)' })
  @IsOptional()
  mediaUrls?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  duration?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  order?: number;

  @ApiPropertyOptional({ example: 'VIDEO' })
  @IsOptional()
  @IsString()
  type?: string;
}
