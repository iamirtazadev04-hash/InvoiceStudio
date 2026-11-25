import { Transform } from 'class-transformer';
import { IsString, Length, Matches, MaxLength } from 'class-validator';

export class UpdateBrandingDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 160)
  @Matches(/\S/)
  name!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(255)
  brandTagline!: string;
}
