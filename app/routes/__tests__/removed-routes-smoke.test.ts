// Smoke test for US3: Verify removed routes are absent from app routes configuration
// Covers SC-005 / US3-AC2: navigating to /schedule, /contacts, /performers does not match any route

import routes from '../../../app/routes';

describe('Removed Routes Smoke Test (US3)', () => {
  const routeConfig = routes as Array<{ path?: string }>;

  it('should not have a /schedule route registered', () => {
    const paths = routeConfig.map(r => r.path).filter(Boolean);
    expect(paths).not.toContain('/schedule');
  });

  it('should not have a /contacts route registered', () => {
    const paths = routeConfig.map(r => r.path).filter(Boolean);
    expect(paths).not.toContain('/contacts');
  });

  it('should not have a /performers route registered', () => {
    const paths = routeConfig.map(r => r.path).filter(Boolean);
    expect(paths).not.toContain('/performers');
  });
});
