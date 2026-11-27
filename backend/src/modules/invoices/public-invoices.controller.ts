import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { InvoicesService } from './invoices.service';

@ApiTags('Public Invoices')
@Controller('public/invoices')
export class PublicInvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Public()
  @Get(':token')
  findByPublicToken(@Param('token') token: string) {
    return this.invoices.findPublicByToken(token);
  }
}
