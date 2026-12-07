import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { lastValueFrom, Observable, defer, from } from 'rxjs';
import { AuthenticatedUser } from '../common/guards/auth.guard';
import { PrismaService } from './prisma.service';
import { TenantTransactionContext } from './tenant-transaction-context';

@Injectable()
export class TenantRlsInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantTransactionContext,
  ) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
    }>();
    const user = request.user;
    if (!user) return next.handle();

    return defer(() =>
      from(
        this.prisma.$transaction(
          async (transaction) => {
            await this.tenantContext.set(transaction, {
              organizationId: user.organizationId,
              userId: user.userId,
            });
            return this.tenantContext.run(transaction, () =>
              lastValueFrom(next.handle()),
            );
          },
          { maxWait: 5_000, timeout: 30_000 },
        ),
      ),
    );
  }
}
