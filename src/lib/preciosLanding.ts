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
  descuentoDesde5: number;
  descuentoDesde10: number;
  descuentoDesde25: number;
  descuentoDesde50: number;
  descuentoDesde100: number;
};

function respaldo(): Record<CodigoPlanInteclok, PrecioPlanLanding> {
  const min = inteclokPricing.empleadosCotizador.min;
  return {
    esencial: {
      precioPorEmpleado: planInteclok('esencial').precioPorEmpleadoMxn,
      minEmpleados: min,
      descuentoDesde5: 0,
      descuentoDesde10: 0,
      descuentoDesde25: inteclokPricing.descuentoDesde25Pct,
      descuentoDesde50: inteclokPricing.descuentoDesde50Pct,
      descuentoDesde100: inteclokPricing.descuentoDesde100Pct,
    },
    pro: {
      precioPorEmpleado: planInteclok('pro').precioPorEmpleadoMxn,
      minEmpleados: min,
      descuentoDesde5: 0,
      descuentoDesde10: 0,
      descuentoDesde25: inteclokPricing.descuentoDesde25Pct,
      descuentoDesde50: inteclokPricing.descuentoDesde50Pct,
      descuentoDesde100: inteclokPricing.descuentoDesde100Pct,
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
        descuentoDesde5: planes.descuentoDesde5,
        descuentoDesde10: planes.descuentoDesde10,
        descuentoDesde25: planes.descuentoDesde25,
        descuentoDesde50: planes.descuentoDesde50,
        descuentoDesde100: planes.descuentoDesde100,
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
        descuentoDesde5: Math.min(100, numeroValido(fila.descuentoDesde5, respaldoPlan.descuentoDesde5)),
        descuentoDesde10: Math.min(100, numeroValido(fila.descuentoDesde10, respaldoPlan.descuentoDesde10)),
        descuentoDesde25: Math.min(100, numeroValido(fila.descuentoDesde25, respaldoPlan.descuentoDesde25)),
        descuentoDesde50: Math.min(100, numeroValido(fila.descuentoDesde50, respaldoPlan.descuentoDesde50)),
        descuentoDesde100: Math.min(
          100,
          numeroValido(fila.descuentoDesde100, respaldoPlan.descuentoDesde100),
        ),
      };
    }
    return precios;
  } catch {
    return base;
  }
}
