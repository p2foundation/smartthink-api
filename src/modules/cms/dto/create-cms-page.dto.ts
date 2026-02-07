import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateCmsPageDto {
  @ApiProperty({ example: 'about' })
  @IsString()
  @MinLength(1)
  slug!: string;

  @ApiProperty({ example: 'About SmartThink' })
  @IsString()
  @MinLength(1)
  title!: string;

  @ApiProperty({ description: 'Rich JSON content payload' })
  content!: Record<string, unknown>;

  @ApiPropertyOptional({ example: 'GH' })
  @IsOptional()
  @IsString()
  regionCode?: string;
}
