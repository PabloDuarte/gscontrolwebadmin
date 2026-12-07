'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { ESTADOS_PLAN, ETIQUETA_PERIODICIDAD, PERIODICIDADES, capitalizar } from '@/lib/dominio';
import { guardarPlan, type EstadoFormulario } from './actions';

export type PlanVisible = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  precio: string;
  moneda: string;
  periodicidad: string;
  maxEmpleados: number | null;
  maxDispositivos: number | null;
  maxUsuarios: number | null;
  minEmpleados: number;
  descuentoDesde10: string;
  descuentoDesde50: string;
  esPrueba: boolean;
  modeloCobro: string;
  precioPorEmpleado: string | null;
  estado: string;
};

function Guardar() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Guardando…' : 'Guardar'}
    </Button>
  );
}

export function PlanForm({ plan }: { plan?: PlanVisible }) {
  const [estado, accion] = useActionState<EstadoFormulario | undefined, FormData>(
    guardarPlan,
    undefined,
  );
  const [modelo, setModelo] = useState(plan?.modeloCobro ?? 'por_empleado');
  const porEmpleado = modelo === 'por_empleado';
  const error = (campo: string) => estado?.errores?.[campo];

  return (
    <form action={accion} className="space-y-6">
      {plan ? <input type="hidden" name="id" value={plan.id} /> : null}

      <Card>
        <CardHeader className="sticky top-4 z-20 flex-row items-start justify-between gap-4 space-y-0 rounded-3xl bg-white/95 shadow-apple backdrop-blur-xl dark:bg-[#161617]/95">
          <div className="space-y-1.5">
            <CardTitle>Datos del plan</CardTitle>
            <CardDescription>
              El precio del plan es por empleado. En un contrato, el monto se define en la empresa.
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Guardar />
            <Link href="/admin/planes" className={buttonVariants({ variant: 'ghost' })}>
              Cancelar
            </Link>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Código" htmlFor="codigo" error={error('codigo')}>
            <Input id="codigo" name="codigo" defaultValue={plan?.codigo} required />
          </Field>

          <Field label="Nombre" htmlFor="nombre" error={error('nombre')}>
            <Input id="nombre" name="nombre" defaultValue={plan?.nombre} required />
          </Field>

          <Field
            label="Descripción"
            htmlFor="descripcion"
            className="sm:col-span-2"
            error={error('descripcion')}
          >
            <Textarea id="descripcion" name="descripcion" defaultValue={plan?.descripcion ?? ''} />
          </Field>

          <Field label="Modelo de cobro" htmlFor="modeloCobro" error={error('modeloCobro')}>
            <Select
              id="modeloCobro"
              name="modeloCobro"
              value={modelo}
              onChange={(e) => setModelo(e.target.value)}
            >
              <option value="por_empleado">Por empleado</option>
              <option value="fijo">Por contrato</option>
            </Select>
          </Field>

          <Field label="Moneda" htmlFor="moneda" error={error('moneda')}>
            <Input id="moneda" name="moneda" maxLength={3} defaultValue={plan?.moneda ?? 'MXN'} />
          </Field>

          {porEmpleado ? (
            <>
              <Field
                label="Precio por empleado"
                htmlFor="precioPorEmpleado"
                hint="MXN al mes, sin IVA. Aplica desde el mínimo de empleados."
                error={error('precioPorEmpleado')}
              >
                <Input
                  id="precioPorEmpleado"
                  name="precioPorEmpleado"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  defaultValue={plan?.precioPorEmpleado ?? ''}
                />
              </Field>
              <Field
                label="Mín. empleados"
                htmlFor="minEmpleados"
                hint="Mínimo del cotizador; licencias de 5 en 5."
                error={error('minEmpleados')}
              >
                <Input
                  id="minEmpleados"
                  name="minEmpleados"
                  type="number"
                  min="5"
                  step="5"
                  required
                  defaultValue={plan?.minEmpleados ?? 5}
                />
              </Field>
              <Field
                label="Descuento desde 10"
                htmlFor="descuentoDesde10"
                hint="% sobre el unitario de lista."
                error={error('descuentoDesde10')}
              >
                <Input
                  id="descuentoDesde10"
                  name="descuentoDesde10"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  defaultValue={plan?.descuentoDesde10 ?? '0.00'}
                />
              </Field>
              <Field
                label="Descuento desde 50"
                htmlFor="descuentoDesde50"
                hint="% sobre el unitario de 50 a 99. Desde 100 aplica 20% fijo."
                error={error('descuentoDesde50')}
              >
                <Input
                  id="descuentoDesde50"
                  name="descuentoDesde50"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  defaultValue={plan?.descuentoDesde50 ?? '0.00'}
                />
              </Field>
              <p className="text-sm text-muted-foreground sm:col-span-2">
                Desde 100 empleados el descuento es fijo: 20%.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Plan por contrato. El precio no se guarda en el catálogo: se define en la empresa.
              <input type="hidden" name="minEmpleados" value={plan?.minEmpleados ?? 5} />
              <input type="hidden" name="descuentoDesde10" value={plan?.descuentoDesde10 ?? '0.00'} />
              <input type="hidden" name="descuentoDesde50" value={plan?.descuentoDesde50 ?? '0.00'} />
            </p>
          )}

          <Field label="Periodicidad" htmlFor="periodicidad" error={error('periodicidad')}>
            <Select id="periodicidad" name="periodicidad" defaultValue={plan?.periodicidad ?? 'mensual'}>
              {PERIODICIDADES.map((p) => (
                <option key={p} value={p}>
                  {ETIQUETA_PERIODICIDAD[p]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Máx. empleados"
            htmlFor="maxEmpleados"
            hint="Vacío = sin límite"
            error={error('maxEmpleados')}
          >
            <Input
              id="maxEmpleados"
              name="maxEmpleados"
              type="number"
              min="1"
              step="1"
              defaultValue={plan?.maxEmpleados ?? ''}
            />
          </Field>

          <Field
            label="Máx. dispositivos"
            htmlFor="maxDispositivos"
            hint="Vacío = sin límite"
            error={error('maxDispositivos')}
          >
            <Input
              id="maxDispositivos"
              name="maxDispositivos"
              type="number"
              min="1"
              step="1"
              defaultValue={plan?.maxDispositivos ?? ''}
            />
          </Field>

          <Field
            label="Máx. usuarios"
            htmlFor="maxUsuarios"
            hint="Vacío = sin límite"
            error={error('maxUsuarios')}
          >
            <Input
              id="maxUsuarios"
              name="maxUsuarios"
              type="number"
              min="1"
              step="1"
              defaultValue={plan?.maxUsuarios ?? ''}
            />
          </Field>

          <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
            <input
              type="checkbox"
              name="esPrueba"
              defaultChecked={plan?.esPrueba ?? false}
              className="size-4 rounded-md border-input accent-primary"
            />
            Plan de prueba (la primera suscripción con este plan queda en periodo de prueba)
          </label>

          <Field label="Estado" htmlFor="estado" error={error('estado')}>
            <Select id="estado" name="estado" defaultValue={plan?.estado ?? 'activo'}>
              {ESTADOS_PLAN.map((estadoPlan) => (
                <option key={estadoPlan} value={estadoPlan}>
                  {capitalizar(estadoPlan)}
                </option>
              ))}
            </Select>
          </Field>
        </CardContent>
      </Card>

      {estado?.mensaje ? (
        <p className="flex items-center gap-2 rounded-2xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {estado.mensaje}
        </p>
      ) : null}

      {estado?.errores && !estado.mensaje ? (
        <p className="flex items-center gap-2 rounded-2xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          Revisa los campos marcados.
        </p>
      ) : null}

    </form>
  );
}
