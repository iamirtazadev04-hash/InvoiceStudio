import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export enum ClientStatusFilter {
  ALL = 'ALL',
  ACTIVE = 'ACTIVE',
  OVERDUE = 'OVERDUE',
  NO_INVOICES = 'NO_INVOICES',
}

export class ListClientsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @IsOptional()
  @IsEnum(ClientStatusFilter)
  status?: ClientStatusFilter;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
