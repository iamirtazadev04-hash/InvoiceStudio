import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateSettingsDto {
  @IsOptional()
  @IsIn(['classic', 'minimal', 'bold', 'studio', 'essential', 'executive'])
  defaultTemplateKey?: string;

  @IsOptional()
  @IsIn(['studio', 'minimal', 'bold', 'essential', 'editorial', 'technical', 'classic', 'friendly'])
  defaultFontKey?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[\da-fA-F]{6}$/)
  defaultAccentColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  businessName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  taxId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  logoUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/, {
    message: 'defaultCurrency must be a three-letter uppercase code, for example USD',
  })
  defaultCurrency?: string;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 6 })
  @Min(0)
  @Max(1)
  defaultTaxRate?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  invoicePrefix?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  defaultNotes?: string | null;

  @IsOptional()
  @IsBoolean()
  remindersEnabled?: boolean;
}
