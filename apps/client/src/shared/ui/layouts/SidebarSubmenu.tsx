'use client';

import {
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@repo/ui/components/sidebar';
import { cn } from '@repo/ui/lib/utils';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import {
  hasCurrentPage,
  isSubmenu,
  type NavigationItem,
  type NavigationSubmenu,
} from './navigation';

interface SubmenuProps {
  submenu: NavigationSubmenu;
}

/** Unfolded by itself on one of the submenu's pages. */
function useUnfolded(
  isCurrent: boolean
): [boolean, React.Dispatch<React.SetStateAction<boolean>>] {
  const [unfolded, setUnfolded] = React.useState(isCurrent);

  React.useEffect(() => {
    if (isCurrent) setUnfolded(true);
  }, [isCurrent]);

  return [unfolded, setUnfolded];
}

function SubmenuLabel({
  submenu,
  unfolded,
}: SubmenuProps & { unfolded: boolean }): React.JSX.Element {
  return (
    <>
      <submenu.icon />
      <span>{submenu.label}</span>
      <ChevronRight
        aria-hidden="true"
        className={cn('ml-auto transition-transform', unfolded && 'rotate-90')}
      />
    </>
  );
}

function SubmenuItems({
  id,
  items,
}: {
  id: string;
  items: NavigationItem[];
}): React.JSX.Element {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    // Flush right: each level already loses width on the left.
    <SidebarMenuSub id={id} className="mr-0 pr-0">
      {items.map((item) =>
        isSubmenu(item) ? (
          <NestedSubmenu key={item.label} submenu={item} />
        ) : (
          <SidebarMenuSubItem key={item.href}>
            <SidebarMenuSubButton
              asChild
              isActive={hasCurrentPage(item, pathname)}
            >
              <Link
                href={item.href}
                onClick={() => isMobile && setOpenMobile(false)}
              >
                {item.icon && <item.icon />}
                <span>{item.label}</span>
              </Link>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        )
      )}
    </SidebarMenuSub>
  );
}

/** A submenu inside another one. */
function NestedSubmenu({ submenu }: SubmenuProps): React.JSX.Element {
  const isCurrent = hasCurrentPage(submenu, usePathname());
  const id = React.useId();
  const [unfolded, setUnfolded] = useUnfolded(isCurrent);

  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton asChild isActive={isCurrent && !unfolded}>
        <button
          type="button"
          aria-expanded={unfolded}
          aria-controls={unfolded ? id : undefined}
          onClick={() => setUnfolded(!unfolded)}
          className="w-full cursor-pointer"
        >
          <SubmenuLabel submenu={submenu} unfolded={unfolded} />
        </button>
      </SidebarMenuSubButton>
      {unfolded && <SubmenuItems id={id} items={submenu.items} />}
    </SidebarMenuSubItem>
  );
}

/** Items that unfold under one name. It opens by itself on one of their pages. */
export function SidebarSubmenu({ submenu }: SubmenuProps): React.JSX.Element {
  const { isMobile, state, setOpen } = useSidebar();
  const isCurrent = hasCurrentPage(submenu, usePathname());
  const id = React.useId();
  const [unfolded, setUnfolded] = useUnfolded(isCurrent);

  // Collapsed to icons there is no room for the links.
  const isIconOnly = state === 'collapsed' && !isMobile;
  const showsLinks = unfolded && !isIconOnly;

  function toggle(): void {
    if (isIconOnly) setOpen(true);
    setUnfolded(!showsLinks);
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        type="button"
        aria-expanded={showsLinks}
        aria-controls={showsLinks ? id : undefined}
        // With the links in sight, the current one is highlighted instead.
        isActive={isCurrent && !showsLinks}
        onClick={toggle}
        tooltip={submenu.label}
        className="cursor-pointer"
      >
        <SubmenuLabel submenu={submenu} unfolded={showsLinks} />
      </SidebarMenuButton>
      {showsLinks && <SubmenuItems id={id} items={submenu.items} />}
    </SidebarMenuItem>
  );
}
