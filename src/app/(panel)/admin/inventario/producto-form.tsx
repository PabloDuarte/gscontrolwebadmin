'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/field';
import { guardarProducto, type EstadoFormulario } from './actions';

export type ProductoVisible = {
  id: string;
  clave: string;
  modelo: string;
  descripcion: string | null;
  overview: string | null;
  cantidad: number;
  precio: string;
  fotoMime: string | null;
};

function Guardar() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Guardando…' : 'Guardar'}
    </Button>
  );
}

export function ProductoForm({ producto }: { producto?: ProductoVisible }) {
  const [estado, accion] = useActionState<EstadoFormulario | undefined, FormData>(
    guardarProducto,
    undefined,
  );
  const error = (campo: string) => estado?.errores?.[campo];

  return (
    <form action={accion} className="space-y-6">
      {producto ? <input type="hidden" name="id" value={producto.id} /> : null}

      <Card>
        <CardHeader className="sticky top-4 z-20 flex-row items-start justify-between gap-4 space-y-0 rounded-3xl bg-white/95 shadow-apple backdrop-blur-xl dark:bg-[#161617]/95">
          <div className="space-y-1.5">
            <CardTitle>Datos del producto</CardTitle>
            <CardDescription>
              Reloj o producto disponible de entrega. La cantidad es el stock.
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Guardar />
            <Link href="/admin/inventario" className={buttonVariants({ variant: 'ghost' })}>
              Cancelar
            </Link>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="CLAVE" htmlFor="clave" error={error('clave')}>
            <Input
              id="clave"
              name="clave"
              defaultValue={producto?.clave}
              required
              className="uppercase"
            />
          </Field>

          <Field label="Modelo" htmlFor="modelo" error={error('modelo')}>
            <Input id="modelo" name="modelo" defaultValue={producto?.modelo} required />
          </Field>

          <Field label="Overview" htmlFor="overview" error={error('overview')} className="sm:col-span-2">
            <Input id="overview" name="overview" defaultValue={producto?.overview ?? ''} />
          </Field>

          <Field
            label="Descripción"
            htmlFor="descripcion"
            error={error('descripcion')}
            className="sm:col-span-2"
          >
            <Textarea
              id="descripcion"
              name="descripcion"
              defaultValue={producto?.descripcion ?? ''}
            />
          </Field>

          <Field label="Cantidad" htmlFor="cantidad" error={error('cantidad')}>
            <Input
              id="cantidad"
              name="cantidad"
              type="number"
              min="0"
              step="1"
              required
              defaultValue={producto?.cantidad ?? 0}
            />
          </Field>

          <Field label="Precio" htmlFor="precio" hint="MXN" error={error('precio')}>
            <Input
              id="precio"
              name="precio"
              type="number"
              min="0"
              step="0.01"
              required
              defaultValue={producto?.precio ?? '0.00'}
            />
          </Field>

          <Field
            label="Foto"
            htmlFor="foto"
            hint="PNG, JPG, WEBP o SVG, máximo 2 MB"
            error={error('foto')}
            className="sm:col-span-2"
          >
            {producto?.fotoMime ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/productos/${producto.id}/foto`}
                alt=""
                className="mb-3 h-16 w-16 rounded-xl bg-white object-contain p-1"
              />
            ) : null}
            <Input id="foto" name="foto" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
          </Field>
        </CardContent>
      </Card>

      {estado?.mensaje ? (
        <p className="flex items-center gap-2 rounded-2xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {estado.mensaje}
        </p>
      ) : null}
    </form>
  );
}
