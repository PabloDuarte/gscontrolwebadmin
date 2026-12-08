import type { CodigoPlanInteclok } from '@/config/inteclokPricing';
import type { PrecioPlanLanding } from '@/lib/preciosLanding';

/**
 * Súbelo cuando cambie la lógica de cotización (pasos, escalones, reglas de cupo).
 * Los precios/descuentos del admin invalidan solos vía la firma.
 */
export const LANDING_ESQUEMA = 3;

function fijo(n: number) {
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

/** Firma estable de precios activos. Si cambia el admin, la cotización vieja queda inválida. */
export function firmaPreciosLanding(
  precios: Partial<Record<CodigoPlanInteclok, PrecioPlanLanding>>,
) {
  const partes = (Object.keys(precios) as CodigoPlanInteclok[])
    .sort()
    .flatMap((codigo) => {
      const p = precios[codigo];
      if (!p) return [];
      return [
        codigo,
        fijo(p.precioPorEmpleado),
        String(p.minEmpleados),
        fijo(p.descuentoDesde5),
        fijo(p.descuentoDesde10),
        fijo(p.descuentoDesde25),
        fijo(p.descuentoDesde50),
        fijo(p.descuentoDesde100),
      ];
    });
  const crudo = partes.join('|');
  let hash = 2166136261;
  for (let i = 0; i < crudo.length; i++) {
    hash ^= crudo.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function versionPreciosLanding(
  precios: Partial<Record<CodigoPlanInteclok, PrecioPlanLanding>>,
) {
  return `${LANDING_ESQUEMA}.${firmaPreciosLanding(precios)}`;
}

export function mismaVersionLanding(recibida: string | null | undefined, actual: string) {
  if (!recibida) return false;
  return recibida.trim() === actual;
}
