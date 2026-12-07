import 'reflect-metadata';

import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  IS_PUBLIC_KEY,
  REQUIRED_PERMISSIONS_KEY,
} from '../constants/auth.constants';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  const guard = new PermissionsGuard(new Reflector());
  const controller = class TestController {};

  function context(
    handler: () => void,
    user?: { permissions: string[] },
  ): ExecutionContext {
    return {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  it('denies authenticated routes without explicit permission metadata', () => {
    const handler = () => undefined;

    expect(() => guard.canActivate(context(handler, { permissions: [] }))).toThrow(
      ForbiddenException,
    );
  });

  it('allows authenticated-only routes with explicit empty permissions', () => {
    const handler = () => undefined;
    Reflect.defineMetadata(REQUIRED_PERMISSIONS_KEY, [], handler);

    expect(guard.canActivate(context(handler, { permissions: [] }))).toBe(true);
  });

  it('continues to allow explicitly public routes without an authenticated user', () => {
    const handler = () => undefined;
    Reflect.defineMetadata(IS_PUBLIC_KEY, true, handler);

    expect(guard.canActivate(context(handler))).toBe(true);
  });
});
