import 'server-only';

import { and, eq, gt, inArray } from 'drizzle-orm';
import { leerToken } from '@/lib/apartados';
import { cotizarEquipos, type EquiposCotizados, type LineaEquipo } from '@/lib/cotizacion';
import { db } from '@/lib/db/control';
import { apartados, productos } from '@/lib/db/schema';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parsearPedidos(texto: string | undefined) {
  const pedidos = new Map<string, number>();
  if (!texto) return pedidos;
  for (const parte of texto.split(',')) {
    const [id, crudo] = parte.split(':');
    const cantidad = Number(crudo);
    if (!id || !UUID.test(id) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99) continue;
    pedidos.set(id, cantidad);
  }
  return pedidos;
}

/** Solo entran equipos con apartado vigente de esta cotización. */
export async function equiposDeParam(texto: string | undefined): Promise<EquiposCotizados> {
  const pedidos = parsearPedidos(texto);
  const ids = [...pedidos.keys()];
  const token = await leerToken();
  if (!token || ids.length === 0) return cotizarEquipos([]);
  const filas = await db
    .select({
      id: productos.id,
      modelo: productos.modelo,
      cantidad: productos.cantidad,
      precio: productos.precio,
      apartado: apartados.cantidad,
    })
    .from(productos)
    .innerJoin(
      apartados,
      and(eq(apartados.productoId, productos.id), eq(apartados.token, token), gt(apartados.expiraEn, new Date())),
    )
    .where(inArray(productos.id, ids));
  const lineas: LineaEquipo[] = filas.flatMap((fila) => {
    const pedida = pedidos.get(fila.id) ?? 0;
    const cantidad = Math.min(pedida, fila.apartado, fila.cantidad);
    const precio = Number(fila.precio);
    if (cantidad < 1 || !Number.isFinite(precio)) return [];
    return [{ id: fila.id, modelo: fila.modelo, cantidad, precio }];
  });
  return cotizarEquipos(lineas);
}
