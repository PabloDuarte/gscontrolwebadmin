import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/control';
import { productos } from '@/lib/db/schema';
import { esUuid } from '@/lib/uuid';

const MIME_PERMITIDO = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);

export async function GET(_request: Request, contexto: { params: Promise<{ id: string }> }) {
  const { id } = await contexto.params;
  if (!esUuid(id)) return new Response('No encontrado', { status: 404 });

  const [fila] = await db
    .select({ mime: productos.fotoMime, bytes: productos.fotoBytes })
    .from(productos)
    .where(eq(productos.id, id))
    .limit(1);

  if (!fila?.bytes || !fila.mime || !MIME_PERMITIDO.has(fila.mime)) {
    return new Response('No encontrado', { status: 404 });
  }

  return new Response(new Uint8Array(fila.bytes), {
    headers: {
      'Content-Type': fila.mime,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
