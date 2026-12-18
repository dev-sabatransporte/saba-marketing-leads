import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

/** A section (Cobranza, Mercadeo) on Home: a few figures and the way in. */
export function SectionCard({
  title,
  description,
  icon: Icon,
  href,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  children?: React.ReactNode;
}): React.JSX.Element {
  const titleId = React.useId();

  return (
    <Card role="region" aria-labelledby={titleId}>
      <CardHeader>
        <CardTitle id={titleId} className="flex items-center gap-2">
          <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {children != null && (
        <CardContent className="flex flex-col gap-3">{children}</CardContent>
      )}
      <CardFooter className="mt-auto">
        <Link
          href={href}
          className="inline-flex items-center gap-1 font-medium text-primary text-sm hover:underline"
        >
          Ir a {title}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </CardFooter>
    </Card>
  );
}
