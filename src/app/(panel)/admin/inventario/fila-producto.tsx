'use client';

import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import { TR } from '@/components/ui/table';

export function FilaProducto({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter();

  function abrir(e: MouseEvent<HTMLTableRowElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('a, button')) return;
    router.push(href);
  }

  return (
    <TR className="cursor-pointer" onClick={abrir}>
      {children}
    </TR>
  );
}
