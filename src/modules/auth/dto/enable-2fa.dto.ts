import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class EnableTwoFactorDto {
  @ApiPropertyOptional({ example: 'EMAIL', description: 'Two factor method (EMAIL or TOTP)' })
  @IsOptional()
  @IsString()
  method?: string;
}
