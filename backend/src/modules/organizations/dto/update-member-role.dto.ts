import { IsEnum } from 'class-validator';
import { RoleCode } from '@prisma/client';

export class UpdateMemberRoleDto {
  @IsEnum(RoleCode)
  roleCode!: RoleCode;
}
