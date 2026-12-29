import type { TPermission } from '@repo/schemas';
import {
  Bell,
  LayoutDashboard,
  type LucideIcon,
  Mail,
  MessageSquare,
  MessageSquareText,
  Settings,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';

export interface NavigationLink {
  label: string;
  href: string;
  /** Left out two levels down, where the label needs the width. */
  icon?: LucideIcon;
  /** Highlighted only on its own page: other items live under its path. */
  exact?: boolean;
  /** Shown only to whoever has it; the API enforces it anyway. */
  permission?: TPermission;
}

/** Links, or other submenus, that unfold under one name. Without any it disappears. */
export interface NavigationSubmenu {
  label: string;
  icon: LucideIcon;
  items: NavigationItem[];
}

export type NavigationItem = NavigationLink | NavigationSubmenu;

export interface NavigationGroup {
  label: string;
  items: NavigationItem[];
  /** A section's access: without it the whole group disappears. */
  permission?: TPermission;
}

/** The panel's menu. A new item is added here, not in the component. */
export const NAVIGATION: NavigationGroup[] = [
  {
    label: 'General',
    items: [{ label: 'Inicio', href: '/', icon: LayoutDashboard }],
  },
  {
    label: 'Cobranza',
    permission: 'collections:access',
    items: [
      { label: 'Resumen', href: '/collections', icon: Wallet, exact: true },
      {
        label: 'Notificaciones',
        icon: Bell,
        items: [
          {
            label: 'SMS',
            icon: MessageSquareText,
            items: [
              {
                label: 'Recordatorios por SMS',
                href: '/collections/reminders/sms',
                permission: 'collections:sms_reminders',
              },
              { label: 'SMS masivo', href: '/collections/bulk-sms' },
            ],
          },
          {
            label: 'Email',
            href: '/collections/reminders/email',
            icon: Mail,
            permission: 'collections:email_reminders',
          },
          {
            label: 'Push',
            href: '/collections/reminders/push',
            icon: Smartphone,
            permission: 'collections:push_reminders',
          },
        ],
      },
    ],
  },
  {
    label: 'Mercadeo',
    permission: 'marketing:access',
    items: [
      { label: 'Chats', href: '/marketing/chats', icon: MessageSquare },
      { label: 'Leads', href: '/marketing/leads', icon: Users },
      {
        label: 'Ajustes',
        href: '/marketing/settings',
        icon: Settings,
        permission: 'assistant:manage',
      },
    ],
  },
];

function allows(
  permissions: readonly TPermission[],
  permission: TPermission | undefined
): boolean {
  return !permission || permissions.includes(permission);
}

export function isSubmenu(item: NavigationItem): item is NavigationSubmenu {
  return 'items' in item;
}

function visibleItem(
  item: NavigationItem,
  permissions: readonly TPermission[]
): NavigationItem[] {
  if (!isSubmenu(item))
    return allows(permissions, item.permission) ? [item] : [];
  const items = item.items.flatMap((child) => visibleItem(child, permissions));
  return items.length > 0 ? [{ ...item, items }] : [];
}

/** The menu for these permissions: what is left without items disappears. */
export function navigationFor(
  permissions: readonly TPermission[]
): NavigationGroup[] {
  return NAVIGATION.filter((group) => allows(permissions, group.permission))
    .map((group) => ({
      ...group,
      items: group.items.flatMap((item) => visibleItem(item, permissions)),
    }))
    .filter((group) => group.items.length > 0);
}

/** Whether the current page is this link, or one inside this submenu. */
export function hasCurrentPage(
  item: NavigationItem,
  pathname: string
): boolean {
  return isSubmenu(item)
    ? item.items.some((child) => hasCurrentPage(child, pathname))
    : isNavItemActive(item.href, pathname, item.exact);
}

/** `/marketing/chats/123` still highlights "Chats"; `/` only highlights itself. */
export function isNavItemActive(
  href: string,
  pathname: string,
  exact = href === '/'
): boolean {
  return exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}
