/**
 * Routes from before the panel split into sections. They live on in saved
 * links and bookmarks, so they keep working by pointing at their new home.
 */
const LEGACY_PREFIXES: Record<string, string> = {
  '/chats': '/marketing/chats',
  '/leads': '/marketing/leads',
  '/settings': '/marketing/settings',
};

/** Where an old route lives now (subpaths included), or `null` if it is not old. */
export function legacyRouteTarget(pathname: string): string | null {
  for (const [legacy, target] of Object.entries(LEGACY_PREFIXES)) {
    if (pathname === legacy || pathname.startsWith(`${legacy}/`)) {
      return `${target}${pathname.slice(legacy.length)}`;
    }
  }
  return null;
}
