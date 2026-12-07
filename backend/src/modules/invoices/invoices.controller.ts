import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { ForwardInvoiceDto } from './dto/forward-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { UpdateInvoiceStatusDto } from './dto/update-invoice-status.dto';
import { InvoicesService } from './invoices.service';

@ApiTags('Invoices')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.INVOICES_READ)
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.invoices.list(user);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.INVOICES_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateInvoiceDto) {
    return this.invoices.create(user, dto);
  }

  @Get('next-number')
  @RequirePermissions(PERMISSIONS.INVOICES_READ)
  getNextInvoiceNumber(@CurrentUser() user: AuthenticatedUser) {
    return this.invoices.getNextInvoiceNumber(user);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.INVOICES_READ)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.invoices.findOne(user, id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.INVOICES_WRITE)
  updateDraft(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.invoices.updateDraft(user, id, dto);
  }

  @Get(':id/public-link')
  @RequirePermissions(PERMISSIONS.INVOICES_READ)
  getPublicLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invoices.getPublicLink(user, id);
  }

  @Delete(':id/public-link')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.INVOICES_WRITE)
  revokePublicLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invoices.revokePublicLink(user, id);
  }

  @Post(':id/forward')
  @RequirePermissions(PERMISSIONS.INVOICES_WRITE)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  forward(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ForwardInvoiceDto,
  ) {
    return this.invoices.forwardInvoice(user, id, dto);
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.INVOICES_WRITE)
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInvoiceStatusDto,
  ) {
    return this.invoices.updateStatus(user, id, dto.status);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.INVOICES_DELETE)
  removeDraft(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.invoices.removeDraft(user, id);
  }
}
