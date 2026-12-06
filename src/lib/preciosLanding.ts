import 'server-only';
import { connection } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import {
  CODIGOS_PLAN_INTECLOK,
  planInteclok,
  type CodigoPlanInteclok,
} from '@/config/inteclokPricing';
import { db } from '@/lib/db/control';
import { planes } from '@/lib/db/schema';

function respaldo(): Record<CodigoPlanInteclok, number> {
  return {
    esencial: planInteclok('esencial').precioPorEmpleadoMxn,
    pro: planInteclok('pro').precioPorEmpleadoMxn,
  };
}

function precioValido(valor: string | null) {
  if (valor == null || valor === '') return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/** Unitario de Esencial y Pro activos en `planes`. Si falta la fila, usa el config. */
export async function preciosPorEmpleadoLanding(): Promise<Record<CodigoPlanInteclok, number>> {
  await connection();
  const precios = respaldo();
  try {
    const filas = await db
      .select({ codigo: planes.codigo, precioPorEmpleado: planes.precioPorEmpleado })
      .from(planes)
      .where(and(eq(planes.activo, true), inArray(planes.codigo, [...CODIGOS_PLAN_INTECLOK])));
    for (const fila of filas) {
      if (fila.codigo !== 'esencial' && fila.codigo !== 'pro') continue;
      const n = precioValido(fila.precioPorEmpleado);
      if (n != null) precios[fila.codigo] = n;
    }
  } catch {
    return respaldo();
  }
  return precios;
}
