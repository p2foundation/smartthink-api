import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';

export class VerifyTwoFactorDto {
  @ApiProperty({ description: 'MFA token received from login' })
  @IsString()
  @MinLength(1)
  mfaToken!: string;

  @ApiProperty({ description: '6-digit verification code', example: '482910' })
  @IsString()
  @MinLength(6)
  @MaxLength(6)
  code!: string;
}
