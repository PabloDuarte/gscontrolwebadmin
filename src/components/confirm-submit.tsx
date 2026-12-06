'use client';

import { Button } from '@/components/ui/button';

export function ConfirmSubmit({
  mensaje,
  children,
  variant = 'destructive',
}: {
  mensaje: string;
  children: React.ReactNode;
  variant?: 'destructive' | 'outline';
}) {
  return (
    <Button
      variant={variant}
      type="submit"
      onClick={(evento) => {
        if (!window.confirm(mensaje)) evento.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
