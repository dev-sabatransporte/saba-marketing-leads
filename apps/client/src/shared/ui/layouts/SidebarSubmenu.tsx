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
import { isNavItemActive, type NavigationSubmenu } from './navigation';

/** Links that unfold under one name. It opens by itself on one of their pages. */
export function SidebarSubmenu({
  submenu,
}: {
  submenu: NavigationSubmenu;
}): React.JSX.Element {
  const pathname = usePathname();
  const { isMobile, state, setOpen, setOpenMobile } = useSidebar();
  const id = React.useId();
  const hasCurrentPage = submenu.links.some((link) =>
    isNavItemActive(link.href, pathname, link.exact)
  );
  const [unfolded, setUnfolded] = React.useState(hasCurrentPage);

  React.useEffect(() => {
    if (hasCurrentPage) setUnfolded(true);
  }, [hasCurrentPage]);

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
        isActive={hasCurrentPage && !showsLinks}
        onClick={toggle}
        tooltip={submenu.label}
        className="cursor-pointer"
      >
        <submenu.icon />
        <span>{submenu.label}</span>
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'ml-auto transition-transform',
            showsLinks && 'rotate-90'
          )}
        />
      </SidebarMenuButton>
      {showsLinks && (
        <SidebarMenuSub id={id}>
          {submenu.links.map((link) => (
            <SidebarMenuSubItem key={link.href}>
              <SidebarMenuSubButton
                asChild
                isActive={isNavItemActive(link.href, pathname, link.exact)}
              >
                <Link
                  href={link.href}
                  onClick={() => isMobile && setOpenMobile(false)}
                >
                  <link.icon />
                  <span>{link.label}</span>
                </Link>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
  );
}
