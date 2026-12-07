import { SessionCleanupService } from './session-cleanup.service';

describe('SessionCleanupService', () => {
  it('deletes expired, absolute-expired, and old revoked sessions', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 3 });
    const prisma = { session: { deleteMany } } as any;
    const config = { environment: 'test' } as any;
    const service = new SessionCleanupService(prisma, config);

    const now = new Date('2026-12-04T12:00:00Z');
    const deleted = await service.cleanupExpiredSessions(now);

    expect(deleted).toBe(3);
    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { expiresAt: { lte: now } },
          { absoluteExpiresAt: { lte: now } },
          { revokedAt: { lte: new Date('2026-11-27T12:00:00Z') } },
        ],
      },
    });
  });
});
