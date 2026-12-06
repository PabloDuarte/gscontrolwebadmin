'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { inteclokPricing, planPopular, type CodigoPlanInteclok } from '@/config/inteclokPricing';
import { cotizar, formatearPesos } from '@/lib/cotizacion';

function dinero(valor: number) {
  return formatearPesos(valor);
}

export function Cotizador({ precios }: { precios: Record<CodigoPlanInteclok, number> }) {
  const { empleadosCotizador, relojesCotizador, planes } = inteclokPricing;
  const [plan, setPlan] = useState<CodigoPlanInteclok>(planPopular().codigo);
  const [empleados, setEmpleados] = useState<number>(empleadosCotizador.inicial);
  const [relojes, setRelojes] = useState<number>(relojesCotizador.inicial);
  const [compraPedido, setCompraPedido] = useState(false);

  const quote = useMemo(
    () => cotizar({ plan, empleados, relojes, compraPedido, precioPorEmpleado: precios[plan] }),
    [plan, empleados, relojes, compraPedido, precios],
  );

  function fijarEmpleados(valor: number) {
    if (!Number.isFinite(valor)) return;
    setEmpleados(Math.round(valor));
  }

  function fijarRelojes(valor: number) {
    if (!Number.isFinite(valor)) return;
    setRelojes(Math.round(valor));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
      <div className="space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
        <fieldset>
          <legend className="text-sm font-medium text-sky-100">Plan</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(Object.values(planes) as Array<(typeof planes)[CodigoPlanInteclok]>).map((opcion) => {
              const activo = plan === opcion.codigo;
              return (
                <label
                  key={opcion.codigo}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    activo
                      ? 'border-[#2b8cff] bg-[#2b8cff]/15'
                      : 'border-white/10 bg-[#0b1020] hover:border-white/25'
                  }`}
                >
                  <input
                    type="radio"
                    name="plan"
                    value={opcion.codigo}
                    checked={activo}
                    onChange={() => setPlan(opcion.codigo)}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{opcion.nombre}</span>
                    {opcion.popular ? (
                      <span className="rounded-full bg-[#2b8cff] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Más popular
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-sm text-slate-300">
                    {dinero(precios[opcion.codigo])} por empleado / mes, más impuestos
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="block">
          <span className="flex items-baseline justify-between text-sm font-medium text-sky-100">
            Empleados en el catálogo
            <input
              type="number"
              min={empleadosCotizador.min}
              max={empleadosCotizador.max}
              value={empleados}
              onChange={(e) => fijarEmpleados(Number(e.target.value))}
              className="w-24 rounded-xl border border-white/15 bg-[#0b1020] px-3 py-1.5 text-right text-white"
            />
          </span>
          <input
            type="range"
            min={empleadosCotizador.min}
            max={empleadosCotizador.max}
            value={Math.min(empleadosCotizador.max, Math.max(empleadosCotizador.min, empleados))}
            onChange={(e) => fijarEmpleados(Number(e.target.value))}
            className="mt-3 w-full accent-[#2b8cff]"
          />
          <span className="mt-1 block text-xs text-slate-400">
            El cupo se valida contra empleados activos en el catálogo, no contra teléfonos con la aplicación.
          </span>
        </label>

        <label className="block">
          <span className="flex items-baseline justify-between text-sm font-medium text-sky-100">
            Relojes y tabletas ADMS
            <input
              type="number"
              min={relojesCotizador.min}
              max={relojesCotizador.max}
              value={relojes}
              onChange={(e) => fijarRelojes(Number(e.target.value))}
              className="w-24 rounded-xl border border-white/15 bg-[#0b1020] px-3 py-1.5 text-right text-white"
            />
          </span>
          <input
            type="range"
            min={relojesCotizador.min}
            max={relojesCotizador.max}
            value={Math.min(relojesCotizador.max, Math.max(relojesCotizador.min, relojes))}
            onChange={(e) => fijarRelojes(Number(e.target.value))}
            className="mt-3 w-full accent-[#38bdf8]"
          />
          <span className="mt-1 block text-xs text-slate-400">
            Cada unidad habilita un reloj o una tableta de registro. La tableta cuenta como dispositivo ADMS y lleva activación.
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-slate-200">
          <input
            type="checkbox"
            checked={compraPedido}
            onChange={(e) => setCompraPedido(e.target.checked)}
            className="mt-0.5 size-4 accent-[#2b8cff]"
          />
          <span>
            Compra sobre pedido a Inteclok
            {inteclokPricing.relojesAdms.activacionGratisSiCompraPedido
              ? ' (activación en $0).'
              : '.'}{' '}
            Si el reloj o la tableta ya es del cliente, la activación es{' '}
            {dinero(inteclokPricing.relojesAdms.precioActivacionMxn)} por unidad, más impuestos.
          </span>
        </label>
      </div>

      <div className="rounded-3xl border border-[#2b8cff]/40 bg-[#0b1020] p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#38bdf8]">
          {planes[quote.plan].nombre} · {quote.empleados}{' '}
          {quote.empleados === 1 ? 'empleado' : 'empleados'}
        </p>
        <h3 className="mt-2 text-lg font-semibold text-white">Total mensual SaaS</h3>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>
              {quote.empleados} × {dinero(quote.precioPorEmpleado)}
            </dt>
            <dd>{dinero(quote.subtotalMensual)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>Impuestos</dt>
            <dd>{dinero(quote.ivaMensual)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3 text-base font-semibold text-white">
            <dt>Total mensual</dt>
            <dd>{dinero(quote.totalMensual)}</dd>
          </div>
        </dl>

        <h3 className="mt-8 text-lg font-semibold text-white">Relojes y tabletas ADMS · inversión inicial</h3>
        <p className="mt-1 text-xs text-slate-400">No se suma a la mensualidad.</p>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>
              {quote.relojes} {quote.relojes === 1 ? 'unidad' : 'unidades'}
              {quote.compraPedido ? ' · compra sobre pedido' : ' · equipo propio'}
            </dt>
            <dd>{dinero(quote.subtotalAdms)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>Impuestos</dt>
            <dd>{dinero(quote.ivaAdms)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3 text-base font-semibold text-white">
            <dt>Total inicial</dt>
            <dd>{dinero(quote.totalAdms)}</dd>
          </div>
        </dl>
        <Link
          href={`/landing/contratar?plan=${quote.plan}&empleados=${quote.empleados}&relojes=${quote.relojes}&compra=${quote.compraPedido ? '1' : '0'}`}
          className="mt-8 block rounded-full bg-[#2b8cff] px-5 py-3 text-center text-sm font-semibold text-white hover:bg-[#38bdf8] hover:text-[#0b1020]"
        >
          Continuar contratación
        </Link>
      </div>
    </div>
  );
}
