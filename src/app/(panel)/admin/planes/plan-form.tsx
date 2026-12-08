'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import Link from 'next/link';
import { AlertCircle, Percent } from 'lucide-react';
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
  descuentoDesde5: string;
  descuentoDesde10: string;
  descuentoDesde25: string;
  descuentoDesde50: string;
  descuentoDesde100: string;
  esPrueba: boolean;
  modeloCobro: string;
  precioPorEmpleado: string | null;
  estado: string;
};

type DescuentosVolumen = {
  desde5: string;
  desde10: string;
  desde25: string;
  desde50: string;
  desde100: string;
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
  const [modalDescuentos, setModalDescuentos] = useState(false);
  const [descuentos, setDescuentos] = useState<DescuentosVolumen>({
    desde5: plan?.descuentoDesde5 ?? '0.00',
    desde10: plan?.descuentoDesde10 ?? '0.00',
    desde25: plan?.descuentoDesde25 ?? '15.00',
    desde50: plan?.descuentoDesde50 ?? '20.00',
    desde100: plan?.descuentoDesde100 ?? '25.00',
  });
  const porEmpleado = modelo === 'por_empleado';
  const error = (campo: string) => estado?.errores?.[campo];

  function fijarDescuento(campo: keyof DescuentosVolumen, valor: string) {
    setDescuentos((prev) => ({ ...prev, [campo]: valor }));
  }

  return (
    <form action={accion} className="space-y-6">
      {plan ? <input type="hidden" name="id" value={plan.id} /> : null}
      <input type="hidden" name="descuentoDesde5" value={descuentos.desde5} />
      <input type="hidden" name="descuentoDesde10" value={descuentos.desde10} />
      <input type="hidden" name="descuentoDesde25" value={descuentos.desde25} />
      <input type="hidden" name="descuentoDesde50" value={descuentos.desde50} />
      <input type="hidden" name="descuentoDesde100" value={descuentos.desde100} />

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
              <div className="sm:col-span-2 space-y-2 rounded-2xl border border-border/60 bg-muted/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">Descuentos</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Por volumen. Cupo = activos e inactivos (resguardo); eliminar borra registros.
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => setModalDescuentos(true)}>
                    <Percent className="size-4" />
                    Descuentos por Volumen
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Desde 5: {descuentos.desde5}% · 10: {descuentos.desde10}% · 25: {descuentos.desde25}% · 50:{' '}
                  {descuentos.desde50}% · 100: {descuentos.desde100}%
                </p>
                {(error('descuentoDesde5') ||
                  error('descuentoDesde10') ||
                  error('descuentoDesde25') ||
                  error('descuentoDesde50') ||
                  error('descuentoDesde100')) && (
                  <p className="text-sm text-destructive">Revisa los porcentajes de descuento por volumen.</p>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Plan por contrato. El precio no se guarda en el catálogo: se define en la empresa.
              <input type="hidden" name="minEmpleados" value={plan?.minEmpleados ?? 5} />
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

      {modalDescuentos ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onMouseDown={() => setModalDescuentos(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-descuentos-volumen"
            className="w-full max-w-md space-y-5 rounded-3xl border border-black/5 bg-white/95 p-6 text-black shadow-apple-lg backdrop-blur-xl dark:border-white/10 dark:bg-[#161617]/95 dark:text-white"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div>
              <p id="titulo-descuentos-volumen" className="text-[17px] font-medium tracking-tight">
                Descuentos por Volumen
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                % sobre el precio unitario. El cupo incluye activos e inactivos por resguardo; eliminar borra
                sus registros.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Desde 5" htmlFor="modal-descuento-5" hint="%">
                <Input
                  id="modal-descuento-5"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={descuentos.desde5}
                  onChange={(e) => fijarDescuento('desde5', e.target.value)}
                />
              </Field>
              <Field label="Desde 10" htmlFor="modal-descuento-10" hint="%">
                <Input
                  id="modal-descuento-10"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={descuentos.desde10}
                  onChange={(e) => fijarDescuento('desde10', e.target.value)}
                />
              </Field>
              <Field label="Desde 25" htmlFor="modal-descuento-25" hint="%">
                <Input
                  id="modal-descuento-25"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={descuentos.desde25}
                  onChange={(e) => fijarDescuento('desde25', e.target.value)}
                />
              </Field>
              <Field label="Desde 50" htmlFor="modal-descuento-50" hint="%">
                <Input
                  id="modal-descuento-50"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={descuentos.desde50}
                  onChange={(e) => fijarDescuento('desde50', e.target.value)}
                />
              </Field>
              <Field label="Desde 100" htmlFor="modal-descuento-100" hint="%">
                <Input
                  id="modal-descuento-100"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={descuentos.desde100}
                  onChange={(e) => fijarDescuento('desde100', e.target.value)}
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalDescuentos(false)}>
                Listo
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
