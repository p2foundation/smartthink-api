import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class CreateUploadDto {
  @ApiProperty({ description: 'Lesson ID to attach the video to' })
  @IsString()
  @MinLength(1)
  lessonId!: string;
}
