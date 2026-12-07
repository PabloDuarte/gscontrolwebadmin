'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { ESTADOS_PLAN, capitalizar, type EstadoPlan } from '@/lib/dominio';
import { cn } from '@/lib/utils';

const OPCIONES = ESTADOS_PLAN.map((estado) => ({
  valor: estado,
  etiqueta: capitalizar(estado),
}));

export function FiltroEstadoPlan({ valor }: { valor: EstadoPlan }) {
  const router = useRouter();
  const params = useSearchParams();

  function elegir(siguiente: EstadoPlan) {
    const consulta = new URLSearchParams(params.toString());
    consulta.set('estado', siguiente);
    router.push(`/admin/planes?${consulta.toString()}`);
  }

  return (
    <div
      role="group"
      aria-label="Filtrar planes por estado"
      className="inline-flex rounded-full bg-black/5 p-0.5 dark:bg-white/10"
    >
      {OPCIONES.map((opcion) => {
        const activo = opcion.valor === valor;
        return (
          <button
            key={opcion.etiqueta}
            type="button"
            aria-pressed={activo}
            onClick={() => elegir(opcion.valor)}
            className={cn(
              'rounded-full px-3 py-1 text-[13px] font-medium transition-all duration-200 ease-apple',
              activo
                ? 'bg-white text-foreground shadow-sm dark:bg-white/15'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {opcion.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
