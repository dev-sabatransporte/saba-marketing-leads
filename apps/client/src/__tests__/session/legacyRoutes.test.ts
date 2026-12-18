import { legacyRouteTarget } from '@/lib/legacyRoutes';

describe('legacyRouteTarget', () => {
  it.each([
    ['/chats', '/marketing/chats'],
    ['/chats/123', '/marketing/chats/123'],
    ['/leads', '/marketing/leads'],
    ['/settings', '/marketing/settings'],
  ])('%s → %s', (pathname, expected) => {
    expect(legacyRouteTarget(pathname)).toBe(expected);
  });

  it.each([
    '/',
    '/marketing/chats',
    '/collections',
    '/chatsviejos',
    '/login',
    '/api/backend/v1/leads',
  ])('leaves %s alone', (pathname) => {
    expect(legacyRouteTarget(pathname)).toBeNull();
  });
});
