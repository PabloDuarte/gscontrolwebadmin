import { apartarProducto, asegurarToken } from '@/lib/apartados';
import { esUuid } from '@/lib/uuid';

export async function POST(request: Request) {
  let cuerpo: { productoId?: unknown; cantidad?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return Response.json({ error: 'Solicitud no válida' }, { status: 400 });
  }
  const productoId = typeof cuerpo.productoId === 'string' ? cuerpo.productoId : '';
  const cantidad = typeof cuerpo.cantidad === 'number' ? cuerpo.cantidad : Number(cuerpo.cantidad);
  if (!esUuid(productoId) || !Number.isInteger(cantidad)) {
    return Response.json({ error: 'Solicitud no válida' }, { status: 400 });
  }
  const token = await asegurarToken();
  const resultado = await apartarProducto(token, productoId, cantidad);
  return Response.json(resultado, { status: resultado.error ? 409 : 200 });
}
