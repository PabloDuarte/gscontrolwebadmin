import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { PageHeader } from '@/components/page-header';
import { db } from '@/lib/db/control';
import { productos } from '@/lib/db/schema';
import { esUuid } from '@/lib/uuid';
import { ProductoForm } from '../producto-form';

export default async function EditarProductoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = (await params).id;
  if (!esUuid(id)) notFound();

  const [producto] = await db
    .select({
      id: productos.id,
      clave: productos.clave,
      modelo: productos.modelo,
      descripcion: productos.descripcion,
      overview: productos.overview,
      cantidad: productos.cantidad,
      precio: productos.precio,
      fotoMime: productos.fotoMime,
    })
    .from(productos)
    .where(eq(productos.id, id))
    .limit(1);

  if (!producto) notFound();

  return (
    <>
      <PageHeader titulo={producto.modelo} descripcion={`CLAVE ${producto.clave}`} />
      <ProductoForm producto={producto} />
    </>
  );
}
