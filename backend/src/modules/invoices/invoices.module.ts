import { Module } from '@nestjs/common';
import { ConfigurationModule } from '../../config/configuration.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { InvoicesController } from './invoices.controller';
import { InvoicePaymentsService } from './invoice-payments.service';
import { PaymentsController } from './payments.controller';
import { InvoiceRemindersService } from './invoice-reminders.service';
import { InvoicesService } from './invoices.service';
import { PublicInvoicesController } from './public-invoices.controller';

@Module({
  imports: [NotificationsModule, AuthModule, ConfigurationModule],
  controllers: [InvoicesController, PublicInvoicesController, PaymentsController],
  providers: [InvoicesService, InvoiceRemindersService, InvoicePaymentsService],
})
export class InvoicesModule {}
