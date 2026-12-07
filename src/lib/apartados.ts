import 'server-only';

import { and, asc, eq, gt, gte, lt, ne, sql } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { db } from '@/lib/db/control';
import { apartados, productos } from '@/lib/db/schema';
import { esUuid } from '@/lib/uuid';

const COOKIE = 'apartado';
const VIGENCIA_MS = 2 * 60 * 60 * 1000;
const VIGENCIA_SEG = 2 * 60 * 60;

export type ExistenciaLanding = {
  id: string;
  modelo: string;
  overview: string;
  descripcion: string;
  cantidad: number;
  precio: number;
  foto: boolean;
  apartado: number;
  expiraEn: string | null;
};

class ApartadoError extends Error {}

function tokenNuevo() {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '');
}

export async function leerToken() {
  const jar = await cookies();
  const valor = jar.get(COOKIE)?.value;
  return valor && /^[a-f0-9]{64}$/.test(valor) ? valor : undefined;
}

export async function asegurarToken() {
  const actual = await leerToken();
  if (actual) return actual;
  const token = tokenNuevo();
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: VIGENCIA_SEG,
  });
  return token;
}

async function limpiarVencidos() {
  await db.delete(apartados).where(lt(apartados.expiraEn, new Date()));
}

/** Saldo visible: existencia menos apartados de otras cotizaciones. */
export async function existenciasLanding(): Promise<ExistenciaLanding[]> {
  await limpiarVencidos();
  const token = await leerToken();
  const ahora = new Date();
  const [filas, reservas] = await Promise.all([
    db
      .select({
        id: productos.id,
        modelo: productos.modelo,
        overview: productos.overview,
        descripcion: productos.descripcion,
        cantidad: productos.cantidad,
        precio: productos.precio,
        fotoMime: productos.fotoMime,
      })
      .from(productos)
      .where(gt(productos.cantidad, 0))
      .orderBy(asc(productos.modelo)),
    db
      .select({
        productoId: apartados.productoId,
        token: apartados.token,
        cantidad: apartados.cantidad,
        expiraEn: apartados.expiraEn,
      })
      .from(apartados)
      .where(gt(apartados.expiraEn, ahora)),
  ]);

  const ajeno = new Map<string, number>();
  const propio = new Map<string, { cantidad: number; expiraEn: Date }>();
  for (const reserva of reservas) {
    if (token && reserva.token === token) {
      propio.set(reserva.productoId, { cantidad: reserva.cantidad, expiraEn: reserva.expiraEn });
    } else {
      ajeno.set(reserva.productoId, (ajeno.get(reserva.productoId) ?? 0) + reserva.cantidad);
    }
  }

  return filas.flatMap((fila) => {
    const disponible = fila.cantidad - (ajeno.get(fila.id) ?? 0);
    if (disponible < 1) return [];
    const mio = propio.get(fila.id);
    const apartado = Math.min(mio?.cantidad ?? 0, disponible);
    return [
      {
        id: fila.id,
        modelo: fila.modelo,
        overview: fila.overview ?? '',
        descripcion: fila.descripcion ?? '',
        cantidad: disponible,
        precio: Number(fila.precio),
        foto: Boolean(fila.fotoMime),
        apartado,
        expiraEn: apartado > 0 && mio ? mio.expiraEn.toISOString() : null,
      },
    ];
  });
}

export async function apartarProducto(token: string, productoId: string, cantidadPedida: number) {
  if (!esUuid(productoId) || !/^[a-f0-9]{64}$/.test(token)) {
    return { error: 'Solicitud no válida', cantidad: 0, disponible: 0, expiraEn: null as string | null };
  }
  const pedida = Number.isInteger(cantidadPedida) ? Math.min(99, Math.max(0, cantidadPedida)) : 0;
  await limpiarVencidos();

  return db.transaction(async (tx) => {
    const [producto] = await tx
      .select({ id: productos.id, cantidad: productos.cantidad })
      .from(productos)
      .where(eq(productos.id, productoId))
      .for('update');
    if (!producto) {
      return { error: 'Producto no disponible', cantidad: 0, disponible: 0, expiraEn: null as string | null };
    }

    const ahora = new Date();
    const ajenos = await tx
      .select({ cantidad: apartados.cantidad })
      .from(apartados)
      .where(
        and(eq(apartados.productoId, productoId), gt(apartados.expiraEn, ahora), ne(apartados.token, token)),
      );
    const reservadoAjeno = ajenos.reduce((suma, fila) => suma + fila.cantidad, 0);
    const libre = Math.max(0, producto.cantidad - reservadoAjeno);
    const [propio] = await tx
      .select()
      .from(apartados)
      .where(and(eq(apartados.token, token), eq(apartados.productoId, productoId)))
      .for('update');
    const vigente = propio && propio.expiraEn > ahora ? propio : null;

    if (pedida < 1 || libre < 1) {
      if (propio) await tx.delete(apartados).where(eq(apartados.id, propio.id));
      return {
        error: pedida > 0 ? 'Ya no hay existencia' : undefined,
        cantidad: 0,
        disponible: libre,
        expiraEn: null as string | null,
      };
    }

    const cantidad = Math.min(pedida, libre);
    const expiraEn = vigente?.expiraEn ?? new Date(ahora.getTime() + VIGENCIA_MS);
    if (propio) {
      await tx
        .update(apartados)
        .set({ cantidad, expiraEn, updatedAt: ahora })
        .where(eq(apartados.id, propio.id));
    } else {
      await tx
        .insert(apartados)
        .values({ token, productoId, cantidad, expiraEn })
        .onConflictDoUpdate({
          target: [apartados.token, apartados.productoId],
          set: { cantidad, expiraEn, updatedAt: ahora },
        });
    }
    return { cantidad, disponible: libre, expiraEn: expiraEn.toISOString() };
  });
}

/** Baja definitiva del saldo al enviar la contratación. */
export async function darDeBaja(token: string, lineas: { id: string; cantidad: number }[]) {
  if (lineas.length === 0) return { ok: true as const, lineas: [] as { id: string; cantidad: number }[] };
  try {
    const hechas = await db.transaction(async (tx) => {
      const resultado: { id: string; cantidad: number }[] = [];
      for (const linea of lineas) {
        const [producto] = await tx
          .select({ id: productos.id, cantidad: productos.cantidad })
          .from(productos)
          .where(eq(productos.id, linea.id))
          .for('update');
        const [apartado] = await tx
          .select()
          .from(apartados)
          .where(
            and(
              eq(apartados.token, token),
              eq(apartados.productoId, linea.id),
              gt(apartados.expiraEn, new Date()),
            ),
          )
          .for('update');
        if (!producto || !apartado || apartado.cantidad < linea.cantidad || producto.cantidad < linea.cantidad) {
          throw new ApartadoError('El apartado venció o ya no hay existencia. Vuelve a cotizar.');
        }
        const [actualizado] = await tx
          .update(productos)
          .set({ cantidad: sql`${productos.cantidad} - ${linea.cantidad}` })
          .where(and(eq(productos.id, linea.id), gte(productos.cantidad, linea.cantidad)))
          .returning({ id: productos.id });
        if (!actualizado) {
          throw new ApartadoError('El apartado venció o ya no hay existencia. Vuelve a cotizar.');
        }
        await tx.delete(apartados).where(eq(apartados.id, apartado.id));
        resultado.push({ id: linea.id, cantidad: linea.cantidad });
      }
      return resultado;
    });
    return { ok: true as const, lineas: hechas };
  } catch (error) {
    if (error instanceof ApartadoError) return { ok: false as const, error: error.message };
    throw error;
  }
}

/** Devuelve el saldo si el correo de contratación no salió. */
export async function reponerApartado(token: string, lineas: { id: string; cantidad: number }[]) {
  if (lineas.length === 0) return;
  const expiraEn = new Date(Date.now() + VIGENCIA_MS);
  await db.transaction(async (tx) => {
    for (const linea of lineas) {
      await tx
        .update(productos)
        .set({ cantidad: sql`${productos.cantidad} + ${linea.cantidad}` })
        .where(eq(productos.id, linea.id));
      await tx
        .insert(apartados)
        .values({ token, productoId: linea.id, cantidad: linea.cantidad, expiraEn })
        .onConflictDoUpdate({
          target: [apartados.token, apartados.productoId],
          set: { cantidad: linea.cantidad, expiraEn, updatedAt: new Date() },
        });
    }
  });
}
