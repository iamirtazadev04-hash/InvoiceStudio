import { DiscountType } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { InvoiceItemDto } from './invoice-item.dto';

export class CreateInvoiceDto {
  @IsOptional()
  @IsString({ message: 'Client ID must be a string' })
  @IsUUID('4', { message: 'Choose a valid client' })
  clientId?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'Invoice number is required' })
  @IsString({ message: 'Invoice number must be a string' })
  @Matches(/^[a-zA-Z0-9-]+$/, {
    message: "Only letters, numbers and '-' are allowed",
  })
  @MaxLength(32, { message: 'Invoice number must be 32 characters or fewer' })
  invoiceNumber!: string;

  @Transform(({ value, obj }) => value || obj?.issuedAt)
  @IsNotEmpty({ message: 'Issue date is required' })
  @IsDateString({}, { message: 'Issue date must be a valid date' })
  issueDate!: string;

  @IsOptional()
  @IsDateString()
  issuedAt?: string;

  @Transform(({ value, obj }) => value || obj?.dueAt)
  @IsNotEmpty({ message: 'Due date is required' })
  @IsDateString({}, { message: 'Due date must be a valid date' })
  dueDate!: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  clientName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  clientCompany?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  clientEmail?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9]\d{1,14}$/)
  clientPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  clientAddress?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string = 'USD';

  @IsOptional()
  @IsString()
  @IsIn(['classic', 'minimal', 'bold', 'studio', 'essential', 'executive'], {
    message: 'Choose a valid invoice template',
  })
  templateKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  fontKey?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[\da-fA-F]{6}$/)
  accentColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  brandTagline?: string;

  @IsOptional()
  @IsEnum(DiscountType)
  globalDiscountType?: DiscountType;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 4 })
  @Min(0)
  globalDiscountValue?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 6 })
  @Min(0)
  @Max(1)
  taxRate?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 4 })
  @Min(0)
  shippingAmount?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 4 })
  @Min(0)
  depositPaid?: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  paymentTerms?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  paymentMethod?: string;

  @IsOptional()
  @IsObject()
  bankDetails?: Record<string, string>;

  @ArrayMinSize(1, { message: 'Add at least one invoice item' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items!: InvoiceItemDto[];
}
