import 'server-only';
import { connection } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import {
  CODIGOS_PLAN_INTECLOK,
  inteclokPricing,
  planInteclok,
  type CodigoPlanInteclok,
} from '@/config/inteclokPricing';
import { db } from '@/lib/db/control';
import { planes } from '@/lib/db/schema';

export type PrecioPlanLanding = {
  precioPorEmpleado: number;
  minEmpleados: number;
  descuentoDesde10: number;
  descuentoDesde50: number;
};

function respaldo(): Record<CodigoPlanInteclok, PrecioPlanLanding> {
  const min = inteclokPricing.empleadosCotizador.min;
  return {
    esencial: {
      precioPorEmpleado: planInteclok('esencial').precioPorEmpleadoMxn,
      minEmpleados: min,
      descuentoDesde10: 0,
      descuentoDesde50: 0,
    },
    pro: {
      precioPorEmpleado: planInteclok('pro').precioPorEmpleadoMxn,
      minEmpleados: min,
      descuentoDesde10: 0,
      descuentoDesde50: 0,
    },
  };
}

function numeroValido(valor: string | number | null, fallback: number) {
  if (valor == null || valor === '') return fallback;
  const n = Number(valor);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function enteroPositivo(valor: number | null, fallback: number) {
  if (valor == null || !Number.isInteger(valor) || valor < 1) return fallback;
  return valor;
}

/** Unitario, mínimo y descuentos de Esencial y Pro activos. */
export async function preciosPorEmpleadoLanding(): Promise<
  Partial<Record<CodigoPlanInteclok, PrecioPlanLanding>>
> {
  await connection();
  const base = respaldo();
  try {
    const filas = await db
      .select({
        codigo: planes.codigo,
        precioPorEmpleado: planes.precioPorEmpleado,
        minEmpleados: planes.minEmpleados,
        descuentoDesde10: planes.descuentoDesde10,
        descuentoDesde50: planes.descuentoDesde50,
      })
      .from(planes)
      .where(and(eq(planes.estado, 'activo'), inArray(planes.codigo, [...CODIGOS_PLAN_INTECLOK])));
    const precios: Partial<Record<CodigoPlanInteclok, PrecioPlanLanding>> = {};
    for (const fila of filas) {
      if (fila.codigo !== 'esencial' && fila.codigo !== 'pro') continue;
      const respaldoPlan = base[fila.codigo];
      precios[fila.codigo] = {
        precioPorEmpleado: numeroValido(fila.precioPorEmpleado, respaldoPlan.precioPorEmpleado),
        minEmpleados: enteroPositivo(fila.minEmpleados, respaldoPlan.minEmpleados),
        descuentoDesde10: Math.min(100, numeroValido(fila.descuentoDesde10, 0)),
        descuentoDesde50: Math.min(100, numeroValido(fila.descuentoDesde50, 0)),
      };
    }
    return precios;
  } catch {
    return base;
  }
}
