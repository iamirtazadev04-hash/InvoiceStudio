import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import type { AuthenticatedUser } from './auth.guard';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, any>): Promise<string> {
    const request = req as Request & { user?: AuthenticatedUser };
    const ip = request.ip || request.socket?.remoteAddress || 'unknown';
    return request.user?.userId ? `user:${request.user.userId}:${ip}` : `ip:${ip}`;
  }
}
