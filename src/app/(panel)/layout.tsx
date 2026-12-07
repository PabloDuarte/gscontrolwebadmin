import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { PanelShell } from '@/components/panel-shell';

export const metadata: Metadata = {
  title: 'Inteclok Panel Licenciamiento Empresarial',
};

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const sesion = await auth();
  if (!sesion?.user) redirect('/login');

  return (
    <PanelShell nombre={sesion.user.name} correo={sesion.user.email}>
      {children}
    </PanelShell>
  );
}
