import type { AuthResult } from '../services/auth.service';

export function toPublicAuthResult(result: AuthResult) {
  return {
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
    user: {
      id: result.user.id,
      email: result.user.email,
      fullName: result.user.fullName,
    },
  };
}
