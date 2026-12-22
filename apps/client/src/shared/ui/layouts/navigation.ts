import type { TPermission } from '@repo/schemas';
import {
  Bell,
  LayoutDashboard,
  type LucideIcon,
  Mail,
  MessageSquare,
  MessageSquareText,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';

export interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Highlighted only on its own page: other items live under its path. */
  exact?: boolean;
  /** Shown only to whoever has it; the API enforces it anyway. */
  permission?: TPermission;
}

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
        label: 'Recordatorios por SMS',
        href: '/collections/reminders/sms',
        icon: MessageSquareText,
        permission: 'collections:sms_reminders',
      },
      {
        label: 'Recordatorios por email',
        href: '/collections/reminders/email',
        icon: Mail,
        permission: 'collections:email_reminders',
      },
      {
        label: 'Recordatorios por push',
        href: '/collections/reminders/push',
        icon: Bell,
        permission: 'collections:push_reminders',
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

/** The menu for these permissions: groups left without items disappear. */
export function navigationFor(
  permissions: readonly TPermission[]
): NavigationGroup[] {
  return NAVIGATION.filter((group) => allows(permissions, group.permission))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => allows(permissions, item.permission)),
    }))
    .filter((group) => group.items.length > 0);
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
