import { Suspense } from 'react';
import Link from 'next/link';
import { Plus, Tags } from 'lucide-react';
import { inteclokPricing } from '@/config/inteclokPricing';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { listarPlanes } from '@/lib/consultas';
import {
  ESTADOS_PLAN,
  ETIQUETA_PERIODICIDAD,
  TONO_PLAN,
  capitalizar,
  type EstadoPlan,
  type Periodicidad,
} from '@/lib/dominio';
import { formatearMoneda } from '@/lib/utils';
import { FiltroEstadoPlan } from './filtro-estado';

function limite(valor: number | null) {
  return valor ?? 'Sin límite';
}

function esEstadoPlan(valor: string): valor is EstadoPlan {
  return (ESTADOS_PLAN as readonly string[]).includes(valor);
}

export default async function PlanesPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { estado = 'activo' } = await searchParams;
  const filtro: EstadoPlan = esEstadoPlan(estado) ? estado : 'activo';
  const todos = await listarPlanes();
  const catalogo = todos.filter((plan) => plan.estado === filtro);

  return (
    <>
      <PageHeader
        titulo="Planes"
        descripcion="Catálogo comercial que se asigna a las empresas clientes."
        juntoAlTitulo={
          <Suspense>
            <FiltroEstadoPlan valor={filtro} />
          </Suspense>
        }
        acciones={
          <Link href="/admin/planes/nuevo" className={buttonVariants()}>
            <Plus />
            Nuevo plan
          </Link>
        }
      />

      {catalogo.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-20 text-center">
          <Tags className="mb-4 size-8 text-muted-foreground" />
          <p className="mb-5 text-sm text-muted-foreground">
            {todos.length === 0 ? 'Todavía no hay planes.' : 'Ningún plan coincide con el filtro.'}
          </p>
          {todos.length === 0 ? (
            <Link href="/admin/planes/nuevo" className={buttonVariants()}>
              <Plus />
              Crear el primero
            </Link>
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {catalogo.map((plan) => (
            <Link
              key={plan.id}
              href={`/admin/planes/${plan.id}`}
              className="group block transition-transform duration-200 ease-apple hover:scale-[1.02] active:scale-[0.98]"
            >
              <Card className="flex h-full flex-col p-8 transition-shadow duration-200 group-hover:shadow-apple-lg">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {plan.codigo}
                    </p>
                    <h2 className="mt-1 text-2xl font-semibold tracking-tight">{plan.nombre}</h2>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1">
                    {plan.esPrueba ? <Badge tono="info">Prueba</Badge> : null}
                    <Badge tono={TONO_PLAN[plan.estado]}>
                      {capitalizar(plan.estado)}
                    </Badge>
                  </div>
                </div>

                <p className="mt-8 text-4xl font-semibold tracking-tight">
                  {plan.modeloCobro === 'por_empleado'
                    ? formatearMoneda(plan.precioPorEmpleado, plan.moneda)
                    : 'Por empresa'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.modeloCobro === 'por_empleado'
                    ? `Por empleado · mín. ${plan.minEmpleados} · ${ETIQUETA_PERIODICIDAD[plan.periodicidad as Periodicidad]}`
                    : 'El precio del contrato se define en la empresa'}
                </p>
                {plan.modeloCobro === 'por_empleado' ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Descuento {plan.descuentoDesde10}% desde 10 · {plan.descuentoDesde50}% desde 50 ·{' '}
                    {inteclokPricing.descuentoDesde100Pct}% desde 100
                  </p>
                ) : null}

                {plan.descripcion ? (
                  <p className="mt-5 line-clamp-2 text-sm text-muted-foreground">{plan.descripcion}</p>
                ) : null}

                <ul className="mt-auto space-y-2 pt-8 text-sm text-muted-foreground">
                  {plan.modeloCobro === 'fijo' ? (
                    <>
                      <li>Límite de empleados por empresa</li>
                      <li>Límite de relojes ADMS por empresa</li>
                    </>
                  ) : plan.modeloCobro === 'por_empleado' ? (
                    <>
                      <li>Límite de empleados contratados</li>
                      <li>Límite de relojes ADMS</li>
                    </>
                  ) : (
                    <>
                      <li>{limite(plan.maxEmpleados)} empleados</li>
                      <li>{limite(plan.maxDispositivos)} dispositivos</li>
                      <li>{limite(plan.maxUsuarios)} usuarios</li>
                    </>
                  )}
                </ul>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
