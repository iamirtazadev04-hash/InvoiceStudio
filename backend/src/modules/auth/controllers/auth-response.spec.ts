import type { AuthResult } from '../services/auth.service';
import { toPublicAuthResult } from './auth-response';

describe('toPublicAuthResult', () => {
  it('only includes explicitly approved user fields', () => {
    const result = {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresIn: 900,
      user: {
        id: 'user-id',
        email: 'user@example.com',
        fullName: 'Test User',
        passwordHash: 'sensitive-hash',
        sessionId: 'internal-session-id',
        memberships: [{ organizationId: 'internal-organization-id' }],
      },
    } as AuthResult;

    const response = toPublicAuthResult(result);

    expect(response).toEqual({
      accessToken: 'access-token',
      expiresIn: 900,
      user: {
        id: 'user-id',
        email: 'user@example.com',
        fullName: 'Test User',
      },
    });
    expect(response.user).not.toHaveProperty('passwordHash');
    expect(response.user).not.toHaveProperty('sessionId');
    expect(response.user).not.toHaveProperty('memberships');
  });
});
