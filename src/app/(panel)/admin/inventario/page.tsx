import Link from 'next/link';
import { Package, Plus } from 'lucide-react';
import { asc } from 'drizzle-orm';
import { PageHeader } from '@/components/page-header';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { db } from '@/lib/db/control';
import { productos } from '@/lib/db/schema';
import { formatearMoneda } from '@/lib/utils';
import { FilaProducto } from './fila-producto';

export default async function InventarioPage() {
  const filas = await db
    .select({
      id: productos.id,
      clave: productos.clave,
      modelo: productos.modelo,
      cantidad: productos.cantidad,
      precio: productos.precio,
      moneda: productos.moneda,
      fotoMime: productos.fotoMime,
    })
    .from(productos)
    .orderBy(asc(productos.modelo));

  return (
    <>
      <PageHeader
        titulo="Inventario"
        descripcion="Productos y relojes disponibles de entrega."
        acciones={
          <Link href="/admin/inventario/nuevo" className={buttonVariants()}>
            <Plus />
            Nuevo producto
          </Link>
        }
      />

      {filas.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-20 text-center">
          <Package className="mb-4 size-8 text-muted-foreground" />
          <p className="mb-5 text-sm text-muted-foreground">Todavía no hay productos.</p>
          <Link href="/admin/inventario/nuevo" className={buttonVariants()}>
            <Plus />
            Agregar el primero
          </Link>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Foto</TH>
                  <TH>CLAVE</TH>
                  <TH>Modelo</TH>
                  <TH>Cantidad</TH>
                  <TH>Precio</TH>
                </TR>
              </THead>
              <TBody>
                {filas.map((producto) => (
                  <FilaProducto key={producto.id} href={`/admin/inventario/${producto.id}`}>
                    <TD>
                      {producto.fotoMime ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/productos/${producto.id}/foto`}
                          alt=""
                          className="h-10 w-10 rounded-lg bg-white object-contain p-0.5"
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">Sin foto</span>
                      )}
                    </TD>
                    <TD className="font-mono text-xs">{producto.clave}</TD>
                    <TD className="font-medium">{producto.modelo}</TD>
                    <TD>{producto.cantidad}</TD>
                    <TD>{formatearMoneda(producto.precio, producto.moneda)}</TD>
                  </FilaProducto>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  );
}
