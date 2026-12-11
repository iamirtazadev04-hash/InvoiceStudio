import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AsyncLocalStorage } from 'node:async_hooks';

interface TenantTransactionStore {
  transaction: Prisma.TransactionClient;
}

@Injectable()
export class TenantTransactionContext {
  private readonly storage = new AsyncLocalStorage<TenantTransactionStore>();

  currentTransaction(): Prisma.TransactionClient | undefined {
    return this.storage.getStore()?.transaction;
  }

  run<T>(
    transaction: Prisma.TransactionClient,
    callback: () => T,
  ): T {
    return this.storage.run({ transaction }, callback);
  }

  async set(
    transaction: Prisma.TransactionClient,
    context: {
      organizationId?: string;
      userId?: string;
      publicInvoiceId?: string;
      /** Read-only access across workspaces; only for super admins. */
      platformAdmin?: boolean;
    },
  ): Promise<void> {
    await transaction.$queryRaw`
      SELECT
        set_config('app.organization_id', ${context.organizationId ?? ''}, true),
        set_config('app.user_id', ${context.userId ?? ''}, true),
        set_config('app.public_invoice_id', ${context.publicInvoiceId ?? ''}, true),
        set_config('app.platform_admin', ${context.platformAdmin ? 'on' : ''}, true)
    `;
  }
}
