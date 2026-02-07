import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, MinLength, IsNumber } from 'class-validator';

export class CreateCourseDto {
  @ApiProperty({ example: 'Intro to SOC Operations' })
  @IsString()
  @MinLength(1)
  title!: string;

  @ApiProperty({ example: 'intro-to-soc-operations' })
  @IsString()
  @MinLength(1)
  slug!: string;

  @ApiProperty({ example: 'Full course description' })
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  shortDescription?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  thumbnailUrl?: string;

  @ApiPropertyOptional({ example: 'BEGINNER' })
  @IsOptional()
  @IsString()
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  tags?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  prerequisites?: string[];

  @ApiPropertyOptional({
    description: 'Region pricing entries',
    example: [{ regionCode: 'GH', price: 49, currency: 'GHS' }],
  })
  @IsOptional()
  regionPrices?: Array<{
    regionCode: string;
    price: number;
    currency: string;
    originalPrice?: number;
    discountPercentage?: number;
  }>;
}
