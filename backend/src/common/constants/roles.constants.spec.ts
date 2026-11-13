import { DEFAULT_ROLE_PERMISSIONS } from './roles.constants';
import { PERMISSIONS } from './permissions.constants';

describe('organization branding permissions', () => {
  it('grants organization writes to owners and admins only', () => {
    expect(DEFAULT_ROLE_PERMISSIONS.OWNER).toContain(PERMISSIONS.ORGANIZATION_WRITE);
    expect(DEFAULT_ROLE_PERMISSIONS.ADMIN).toContain(PERMISSIONS.ORGANIZATION_WRITE);
    expect(DEFAULT_ROLE_PERMISSIONS.MEMBER).not.toContain(PERMISSIONS.ORGANIZATION_WRITE);
    expect(DEFAULT_ROLE_PERMISSIONS.GUEST).not.toContain(PERMISSIONS.ORGANIZATION_WRITE);
  });
});
