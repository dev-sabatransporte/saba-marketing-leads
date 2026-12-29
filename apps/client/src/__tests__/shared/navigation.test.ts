import type { TPermission } from '@repo/schemas';
import {
  isNavItemActive,
  isSubmenu,
  type NavigationItem,
  navigationFor,
} from '@/shared/ui/layouts/navigation';

describe('isNavItemActive', () => {
  it.each([
    ['/', '/', true],
    ['/', '/marketing/chats', false],
    ['/marketing/chats', '/marketing/chats', true],
    ['/marketing/chats', '/marketing/chats/123', true],
    ['/marketing/chats', '/marketing/chatsviejos', false],
  ])('%s on %s → %s', (href, pathname, expected) => {
    expect(isNavItemActive(href, pathname)).toBe(expected);
  });
});

function hrefsOf(item: NavigationItem): string[] {
  return isSubmenu(item) ? item.items.flatMap(hrefsOf) : [item.href];
}

/** `{ group: [hrefs] }`, with those of a submenu in their place, so each case reads as the menu it builds. */
function menuFor(
  permissions: readonly TPermission[]
): Record<string, string[]> {
  return Object.fromEntries(
    navigationFor(permissions).map((group) => [
      group.label,
      group.items.flatMap(hrefsOf),
    ])
  );
}

describe('navigationFor', () => {
  it('shows only Marketing with marketing:access', () => {
    expect(menuFor(['marketing:access'])).toEqual({
      General: ['/'],
      Mercadeo: ['/marketing/chats', '/marketing/leads'],
    });
  });

  it('adds the assistant settings to Marketing with assistant:manage', () => {
    expect(menuFor(['marketing:access', 'assistant:manage'])).toEqual({
      General: ['/'],
      Mercadeo: ['/marketing/chats', '/marketing/leads', '/marketing/settings'],
    });
  });

  it('shows only Collections with collections:access', () => {
    expect(menuFor(['collections:access'])).toEqual({
      General: ['/'],
      Cobranza: ['/collections', '/collections/bulk-sms'],
    });
  });

  it('adds the SMS reminders to Collections with collections:sms_reminders', () => {
    expect(
      menuFor(['collections:access', 'collections:sms_reminders'])
    ).toEqual({
      General: ['/'],
      Cobranza: [
        '/collections',
        '/collections/reminders/sms',
        '/collections/bulk-sms',
      ],
    });
  });

  it('does not show the SMS reminders without Collections access', () => {
    expect(menuFor(['marketing:access', 'collections:sms_reminders'])).toEqual({
      General: ['/'],
      Mercadeo: ['/marketing/chats', '/marketing/leads'],
    });
  });

  it('adds the email reminders to Collections with collections:email_reminders', () => {
    expect(
      menuFor(['collections:access', 'collections:email_reminders'])
    ).toEqual({
      General: ['/'],
      Cobranza: [
        '/collections',
        '/collections/bulk-sms',
        '/collections/reminders/email',
      ],
    });
  });

  it('does not show the email reminders without Collections access', () => {
    expect(
      menuFor(['marketing:access', 'collections:email_reminders'])
    ).toEqual({
      General: ['/'],
      Mercadeo: ['/marketing/chats', '/marketing/leads'],
    });
  });

  it('adds the push reminders to Collections with collections:push_reminders', () => {
    expect(
      menuFor(['collections:access', 'collections:push_reminders'])
    ).toEqual({
      General: ['/'],
      Cobranza: [
        '/collections',
        '/collections/bulk-sms',
        '/collections/reminders/push',
      ],
    });
  });

  it('does not show the push reminders without Collections access', () => {
    expect(menuFor(['marketing:access', 'collections:push_reminders'])).toEqual(
      {
        General: ['/'],
        Mercadeo: ['/marketing/chats', '/marketing/leads'],
      }
    );
  });

  it('keeps in each submenu only what it can open', () => {
    const labelsOf = (item: NavigationItem): string[] =>
      isSubmenu(item)
        ? [item.label, ...item.items.flatMap(labelsOf)]
        : [item.label];
    const labels = (permissions: TPermission[]) =>
      navigationFor(permissions)
        .flatMap((group) => group.items)
        .flatMap(labelsOf);

    expect(labels(['collections:access', 'collections:sms_reminders'])).toEqual(
      [
        'Inicio',
        'Resumen',
        'Notificaciones',
        'SMS',
        'Recordatorios por SMS',
        'SMS masivo',
      ]
    );
    expect(labels(['collections:access'])).toEqual([
      'Inicio',
      'Resumen',
      'Notificaciones',
      'SMS',
      'SMS masivo',
    ]);
  });

  it('shows both sections with both accesses', () => {
    expect(menuFor(['collections:access', 'marketing:access'])).toEqual({
      General: ['/'],
      Cobranza: ['/collections', '/collections/bulk-sms'],
      Mercadeo: ['/marketing/chats', '/marketing/leads'],
    });
  });

  it('does not show the settings without Marketing access', () => {
    expect(menuFor(['collections:access', 'assistant:manage'])).toEqual({
      General: ['/'],
      Cobranza: ['/collections', '/collections/bulk-sms'],
    });
  });
});
