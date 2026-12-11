import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { TenantTransactionContext } from './tenant-transaction-context';

type PrismaOperation<T> = Promise<T> | Prisma.PrismaPromise<T>;

export interface PrismaServiceOptions {
  isProduction?: boolean;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(
    options?: PrismaServiceOptions,
    private readonly tenantContext = new TenantTransactionContext(),
  ) {
    super({
      log: options?.isProduction ? ['error'] : ['warn', 'error'],
    });

    return new Proxy(this, {
      get: (target, property, receiver) => {
        const transaction = tenantContext.currentTransaction();
        if (transaction && property === '$transaction') {
          return (operation: unknown) => {
            if (typeof operation === 'function') {
              return Promise.resolve(
                (operation as (tx: typeof transaction) => unknown)(transaction),
              );
            }
            if (Array.isArray(operation)) return Promise.all(operation);
            throw new TypeError('Unsupported nested Prisma transaction');
          };
        }

        if (transaction) {
          const transactionValue = Reflect.get(
            transaction,
            property,
            transaction,
          );
          if (transactionValue !== undefined) return transactionValue;
        }

        const value = Reflect.get(target, property, receiver);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  }

  withOrganization<T>(
    organizationId: string,
    userId: string | undefined,
    callback: (transaction: Prisma.TransactionClient) => PrismaOperation<T>,
    options?: { timeout?: number },
  ): Promise<T> {
    const activeTransaction = this.tenantContext.currentTransaction();
    if (activeTransaction) {
      return this.tenantContext
        .set(activeTransaction, { organizationId, userId })
        .then(() => callback(activeTransaction));
    }
    return super.$transaction(async (transaction) => {
      await this.tenantContext.set(transaction, { organizationId, userId });
      return this.tenantContext.run(transaction, () => callback(transaction));
    }, options);
  }

  withUser<T>(
    userId: string,
    callback: (transaction: Prisma.TransactionClient) => PrismaOperation<T>,
  ): Promise<T> {
    const activeTransaction = this.tenantContext.currentTransaction();
    if (activeTransaction) {
      return this.tenantContext
        .set(activeTransaction, { userId })
        .then(() => callback(activeTransaction));
    }
    return super.$transaction(async (transaction) => {
      await this.tenantContext.set(transaction, { userId });
      return this.tenantContext.run(transaction, () => callback(transaction));
    });
  }

  /**
   * Runs read queries across all workspaces. Callers must have checked that the user is a super admin;
   * the database only allows reads under this flag.
   */
  withPlatformAdmin<T>(
    userId: string,
    callback: (transaction: Prisma.TransactionClient) => PrismaOperation<T>,
  ): Promise<T> {
    const activeTransaction = this.tenantContext.currentTransaction();
    if (activeTransaction) {
      return this.tenantContext
        .set(activeTransaction, { userId, platformAdmin: true })
        .then(() => callback(activeTransaction));
    }
    return super.$transaction(async (transaction) => {
      await this.tenantContext.set(transaction, { userId, platformAdmin: true });
      return this.tenantContext.run(transaction, () => callback(transaction));
    });
  }

  withPublicInvoice<T>(
    invoiceId: string,
    callback: (transaction: Prisma.TransactionClient) => PrismaOperation<T>,
  ): Promise<T> {
    const activeTransaction = this.tenantContext.currentTransaction();
    if (activeTransaction) {
      return this.tenantContext
        .set(activeTransaction, { publicInvoiceId: invoiceId })
        .then(() => callback(activeTransaction));
    }
    return super.$transaction(async (transaction) => {
      await this.tenantContext.set(transaction, { publicInvoiceId: invoiceId });
      return this.tenantContext.run(transaction, () => callback(transaction));
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
