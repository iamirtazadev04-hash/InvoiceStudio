import { IsBoolean, IsEmail, IsInt, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class UpdateEmailSettingsDto {
  @IsString()
  @Matches(/^[a-z0-9.-]+$/i)
  @MaxLength(255)
  host!: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  port!: number;

  @IsBoolean()
  secure!: boolean;

  @IsString()
  @MaxLength(255)
  authUser!: string;

  @IsString()
  @MaxLength(1024)
  password!: string;

  @IsString()
  @MaxLength(255)
  fromName!: string;

  @IsEmail()
  @MaxLength(320)
  fromEmail!: string;
}
