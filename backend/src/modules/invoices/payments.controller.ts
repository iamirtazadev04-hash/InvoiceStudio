import { Body, Controller, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { InvoicePaymentsService } from './invoice-payments.service';

@ApiTags('Payments')
@Controller()
export class PaymentsController {
  constructor(private readonly payments: InvoicePaymentsService) {}

  /** Payer side: start a Safepay checkout from a public invoice link. */
  @Public()
  @Post('public/invoices/:token/pay')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  createCheckout(@Param('token') token: string) {
    return this.payments.createCheckout(token);
  }

  /** Safepay server-to-server notification. Trusted only after its signature checks out. */
  @Public()
  @SkipThrottle()
  @Post('payments/safepay/webhook')
  @HttpCode(200)
  webhook(@Body() body: unknown, @Headers('x-sfpy-signature') signature?: string) {
    return this.payments.handleWebhook(body, signature);
  }
}
