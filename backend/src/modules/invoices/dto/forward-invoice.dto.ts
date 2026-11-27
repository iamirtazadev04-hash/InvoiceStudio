import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

function normalizeEmailList(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  return value
    .map((entry) => (typeof entry === 'string' ? entry.trim().toLowerCase() : entry))
    .filter((entry) => entry !== '');
}

export class ForwardInvoiceDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(320)
  to?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @Transform(({ value }) => normalizeEmailList(value))
  @IsEmail({}, { each: true })
  cc?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @Transform(({ value }) => normalizeEmailList(value))
  @IsEmail({}, { each: true })
  bcc?: string[];

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(200)
  subject?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(2000)
  message?: string;
}
