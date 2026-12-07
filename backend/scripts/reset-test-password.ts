import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_SPECIAL_CHARACTER_PATTERN,
  PASSWORD_UPPERCASE_PATTERN,
} from '../src/common/constants/auth.constants';

const TEST_EMAIL = (process.env.TEST_EMAIL ?? '').trim().toLowerCase();
const EXPECTED_DATABASE = 'InvoiceStudio';
const EXPECTED_SCHEMA = 'public';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

class ResetScriptError extends Error {}

function assertSafeTarget(databaseUrl: string | undefined): void {
  if (!databaseUrl) {
    throw new ResetScriptError('DATABASE_URL is required.');
  }

  let target: URL;
  try {
    target = new URL(databaseUrl);
  } catch {
    throw new ResetScriptError('DATABASE_URL is invalid.');
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, ''));
  } catch {
    throw new ResetScriptError('DATABASE_URL is invalid.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !LOCAL_HOSTS.has(target.hostname.toLowerCase()) ||
    (target.port !== '' && target.port !== '5432') ||
    databaseName !== EXPECTED_DATABASE
  ) {
    throw new ResetScriptError(
      'Refusing to run: database target is not the approved local test database.',
    );
  }
}

async function main(): Promise<void> {
  if (!TEST_EMAIL) {
    throw new ResetScriptError('Set TEST_EMAIL to the local test account email.');
  }
  if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new ResetScriptError('Refusing to run when NODE_ENV is production.');
  }

  const password = process.env.NEW_TEST_PASSWORD;
  if (
    !password ||
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH ||
    !PASSWORD_UPPERCASE_PATTERN.test(password) ||
    !PASSWORD_SPECIAL_CHARACTER_PATTERN.test(password)
  ) {
    throw new ResetScriptError(
      `NEW_TEST_PASSWORD must be ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters and include an uppercase letter (A-Z) and a special character.`,
    );
  }

  assertSafeTarget(process.env.DATABASE_URL);

  const prisma = new PrismaClient();
  let resetCompleted = false;
  try {
    await prisma.$connect();

    const [target] = await prisma.$queryRaw<
      Array<{ databaseName: string; schemaName: string }>
    >`SELECT current_database() AS "databaseName", current_schema() AS "schemaName"`;
    if (
      target?.databaseName !== EXPECTED_DATABASE ||
      target.schemaName !== EXPECTED_SCHEMA
    ) {
      throw new ResetScriptError(
        'Refusing to run: connected database target is not approved.',
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: TEST_EMAIL },
      select: { id: true },
    });
    if (!user) {
      throw new ResetScriptError('Test account was not found.');
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const revokedAt = new Date();

    const revokedSessions = await prisma.$transaction(async (transaction) => {
      const updatedUser = await transaction.user.updateMany({
        where: { id: user.id, email: TEST_EMAIL },
        data: { passwordHash },
      });
      if (updatedUser.count !== 1) {
        throw new ResetScriptError(
          'Test account changed before reset; no changes were kept.',
        );
      }

      const sessions = await transaction.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt },
      });
      return sessions.count;
    });

    console.log(
      `Password reset completed. Active sessions revoked: ${revokedSessions}.`,
    );
    resetCompleted = true;
  } finally {
    try {
      await prisma.$disconnect();
    } catch {
      console.error(
        resetCompleted
          ? 'Warning: reset completed, but the database connection did not close cleanly.'
          : 'Warning: database connection cleanup failed; details withheld.',
      );
      process.exitCode = 1;
    }
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof ResetScriptError
      ? error.message
      : 'An unexpected database or script error occurred; details withheld.';
  console.error(`Password reset failed: ${message}`);
  process.exitCode = 1;
});
