import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateCmsPageDto {
  @ApiPropertyOptional({ example: 'About SmartThink' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @ApiPropertyOptional({ description: 'Rich JSON content payload' })
  @IsOptional()
  content?: Record<string, unknown>;
}
