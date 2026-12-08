'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { inteclokPricing, planPopular, type CodigoPlanInteclok } from '@/config/inteclokPricing';
import { cotizar, cotizarEnvioSiCompra, cotizarEquipos, etiquetaImpuestos, formatearPesos, normalizarEmpleados, serializarEquipos } from '@/lib/cotizacion';
import type { PrecioPlanLanding } from '@/lib/preciosLanding';

function dinero(valor: number) {
  return formatearPesos(valor);
}

export type ExistenciaVisible = {
  id: string;
  modelo: string;
  overview: string;
  descripcion: string;
  cantidad: number;
  precio: number;
  foto: boolean;
  apartado: number;
  expiraEn: string | null;
};

export function Cotizador({
  precios,
  disponibles,
  existencias,
  versionPrecios,
}: {
  precios: Partial<Record<CodigoPlanInteclok, PrecioPlanLanding>>;
  disponibles: CodigoPlanInteclok[];
  existencias: ExistenciaVisible[];
  versionPrecios: string;
}) {
  const { empleadosCotizador, relojesCotizador, planes } = inteclokPricing;
  const inicial = disponibles.includes(planPopular().codigo)
    ? planPopular().codigo
    : disponibles[0];
  const [plan, setPlan] = useState<CodigoPlanInteclok>(inicial);
  const precioPlan = precios[plan];
  const minEmpleados = precioPlan?.minEmpleados ?? empleadosCotizador.min;
  const [empleados, setEmpleados] = useState<number>(() =>
    normalizarEmpleados(Math.max(empleadosCotizador.inicial, minEmpleados), minEmpleados),
  );
  const [relojes, setRelojes] = useState<number>(relojesCotizador.inicial);
  const [mios, setMios] = useState(0);
  const [compraPedido, setCompraPedido] = useState(() => existencias.some((item) => item.apartado > 0));
  const [verExistencias, setVerExistencias] = useState(false);
  const [pedidos, setPedidos] = useState<Record<string, number>>(() =>
    Object.fromEntries(existencias.filter((item) => item.apartado > 0).map((item) => [item.id, item.apartado])),
  );
  const [borrador, setBorrador] = useState<Record<string, number>>(() =>
    Object.fromEntries(existencias.filter((item) => item.apartado > 0).map((item) => [item.id, item.apartado])),
  );
  const [cupo, setCupo] = useState<Record<string, number>>(() =>
    Object.fromEntries(existencias.map((item) => [item.id, item.cantidad])),
  );
  const [expira, setExpira] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(existencias.map((item) => [item.id, item.expiraEn])),
  );
  const [avisoApartado, setAvisoApartado] = useState('');
  const turno = useRef<Record<string, number>>({});

  const quote = useMemo(
    () =>
      cotizar({
        plan,
        empleados,
        relojes: Math.max(relojes, mios),
        activaciones: mios,
        compraPedido,
        precioPorEmpleado: precioPlan?.precioPorEmpleado ?? planes[plan].precioPorEmpleadoMxn,
        minEmpleados,
        descuentos: {
          desde5: precioPlan?.descuentoDesde5 ?? 0,
          desde10: precioPlan?.descuentoDesde10 ?? 0,
          desde25: precioPlan?.descuentoDesde25 ?? inteclokPricing.descuentoDesde25Pct,
          desde50: precioPlan?.descuentoDesde50 ?? inteclokPricing.descuentoDesde50Pct,
          desde100: precioPlan?.descuentoDesde100 ?? inteclokPricing.descuentoDesde100Pct,
        },
      }),
    [plan, empleados, relojes, mios, compraPedido, precioPlan, minEmpleados, planes],
  );
  const equipos = useMemo(
    () =>
      cotizarEquipos(
        existencias.flatMap((item) => {
          const cantidad = Math.min(pedidos[item.id] ?? 0, cupo[item.id] ?? item.cantidad);
          if (cantidad < 1 || !Number.isFinite(item.precio)) return [];
          return [{ id: item.id, modelo: item.modelo, cantidad, precio: item.precio }];
        }),
      ),
    [existencias, pedidos, cupo],
  );
  const envioCotizado = useMemo(
    () =>
      cotizarEnvioSiCompra({
        equipos: equipos.lineas.reduce((suma, linea) => suma + linea.cantidad, 0),
        relojesSobrePedido: compraPedido ? Math.max(0, relojes - mios) : 0,
      }),
    [equipos.lineas, compraPedido, relojes, mios],
  );

  async function fijarPedido(id: string, valor: number, maximo: number) {
    if (!Number.isFinite(valor)) return false;
    const cantidad = Math.min(maximo, Math.max(0, Math.round(valor)));
    const n = (turno.current[id] ?? 0) + 1;
    turno.current[id] = n;
    setPedidos((prev) => ({ ...prev, [id]: cantidad }));
    setAvisoApartado('');
    try {
      const respuesta = await fetch('/api/existencias/apartar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productoId: id, cantidad }),
      });
      const data = (await respuesta.json()) as {
        cantidad?: number;
        disponible?: number;
        expiraEn?: string | null;
        error?: string;
      };
      if (turno.current[id] !== n) return false;
      if (typeof data.cantidad === 'number') {
        const aceptada = data.cantidad ?? 0;
        setPedidos((prev) => ({ ...prev, [id]: aceptada }));
        setBorrador((prev) => ({ ...prev, [id]: aceptada }));
        if (aceptada > 0) setCompraPedido(true);
      }
      if (typeof data.disponible === 'number') {
        setCupo((prev) => ({ ...prev, [id]: data.disponible ?? 0 }));
      }
      setExpira((prev) => ({ ...prev, [id]: data.expiraEn ?? null }));
      if (data.error) {
        setAvisoApartado(data.error);
        return false;
      }
      return true;
    } catch {
      if (turno.current[id] !== n) return false;
      setAvisoApartado('No se pudo apartar. Inténtalo de nuevo.');
      return false;
    }
  }

  function fijarEmpleados(valor: number) {
    if (!Number.isFinite(valor)) return;
    setEmpleados(normalizarEmpleados(valor, minEmpleados));
  }

  const topeSlider = Math.max(empleadosCotizador.sliderMax, empleados, minEmpleados);

  function fijarRelojes(valor: number) {
    if (!Number.isFinite(valor)) return;
    const cantidad = Math.min(relojesCotizador.max, Math.max(relojesCotizador.min, Math.round(valor)));
    setRelojes(cantidad);
    setMios(cantidad);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
      <div className="space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
        <fieldset>
          <legend className="text-sm font-medium text-sky-100">Plan</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {disponibles.map((codigo) => {
              const opcion = planes[codigo];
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
                    onChange={() => {
                      setPlan(opcion.codigo);
                      const minimo = precios[opcion.codigo]?.minEmpleados ?? empleadosCotizador.min;
                      setEmpleados((prev) => Math.max(prev, minimo));
                    }}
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
                    {dinero(precios[opcion.codigo]?.precioPorEmpleado ?? opcion.precioPorEmpleadoMxn)} por empleado /
                    mes, más impuestos
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="block">
          <span className="flex items-baseline justify-between text-sm font-medium text-sky-100">
            Empleados (activos e inactivos)
            <input
              type="number"
              min={minEmpleados}
              step={empleadosCotizador.paso}
              value={empleados}
              onChange={(e) => fijarEmpleados(Number(e.target.value))}
              className="w-24 rounded-xl border border-white/15 bg-[#0b1020] px-3 py-1.5 text-right text-white"
            />
          </span>
          <input
            type="range"
            min={minEmpleados}
            max={topeSlider}
            step={empleadosCotizador.paso}
            value={Math.min(topeSlider, Math.max(minEmpleados, empleados))}
            onChange={(e) => fijarEmpleados(Number(e.target.value))}
            className="mt-3 w-full accent-[#2b8cff]"
          />
          <span className="mt-1 block text-xs text-slate-400">
            De {empleadosCotizador.paso} en {empleadosCotizador.paso}, sin límite (mínimo {minEmpleados}).
            El cupo incluye activos e inactivos por resguardo de información; eliminar a un empleado borra
            sus registros. No se valida por teléfonos con la aplicación ni por dispositivos ADMS.
          </span>
        </label>

        {verExistencias ? (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-existencias"
            onClick={() => setVerExistencias(false)}
          >
            <div
              className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0f172a] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <h3 id="titulo-existencias" className="text-lg font-semibold text-white">
                  Existencias
                </h3>
                <button
                  type="button"
                  onClick={() => setVerExistencias(false)}
                  className="text-sm text-slate-300 hover:text-white"
                >
                  Cerrar
                </button>
              </div>
              {avisoApartado ? <p className="mt-3 text-sm text-amber-200">{avisoApartado}</p> : null}
              {existencias.length === 0 ? (
                <p className="mt-4 text-sm text-slate-300">No hay equipos en existencia.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {existencias.map((item) => {
                    const disponible = cupo[item.id] ?? item.cantidad;
                    const pedido = pedidos[item.id] ?? 0;
                    const cantidadBorrador = borrador[item.id] ?? 0;
                    return (
                    <li
                      key={item.id}
                      className="flex items-start gap-4 rounded-2xl border border-white/10 bg-[#0b1020] p-3"
                    >
                      {item.foto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/productos/${item.id}/foto`}
                          alt=""
                          className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain p-1"
                        />
                      ) : (
                        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[10px] text-slate-400">
                          Sin foto
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-white">{item.modelo}</span>
                        <span className="block text-sm text-slate-400">
                          {disponible} {disponible === 1 ? 'disponible' : 'disponibles'}
                        </span>
                        <span className="mt-2 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Precio
                        </span>
                        <span className="block text-sm font-medium text-white">{dinero(item.precio)}</span>
                        {item.overview ? (
                          <span className="mt-2 block">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Overview
                            </span>
                            <span className="block text-sm text-slate-200">{item.overview}</span>
                          </span>
                        ) : null}
                        {item.descripcion ? (
                          <span className="mt-2 block">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Descripción
                            </span>
                            <span className="block whitespace-pre-line text-xs leading-5 text-slate-400">
                              {item.descripcion}
                            </span>
                          </span>
                        ) : null}
                        <label className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-200">
                          Cantidad
                          <input
                            type="number"
                            min={0}
                            max={disponible}
                            value={cantidadBorrador}
                            onChange={(e) => {
                              const valor = Number(e.target.value);
                              if (!Number.isFinite(valor)) return;
                              setBorrador((prev) => ({
                                ...prev,
                                [item.id]: Math.min(disponible, Math.max(0, Math.round(valor))),
                              }));
                            }}
                            className="w-20 rounded-xl border border-white/15 bg-[#0f172a] px-3 py-1.5 text-right text-white"
                          />
                        </label>
                        {pedido > 0 ? (
                          <span className="mt-2 block text-xs text-slate-400">
                            Apartado hasta{' '}
                            {expira[item.id]
                              ? new Date(expira[item.id] as string)
                                  .toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
                                  .replace(/\.$/, '')
                              : '2 horas'}
                            . Si no continúas la contratación, regresa al saldo.
                          </span>
                        ) : null}
                        <span className="mt-4 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setBorrador((prev) => ({ ...prev, [item.id]: pedido }));
                              setVerExistencias(false);
                            }}
                            className="rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const listo = await fijarPedido(item.id, cantidadBorrador, disponible);
                              if (listo) setVerExistencias(false);
                            }}
                            disabled={cantidadBorrador < 1}
                            className="rounded-full bg-[#2b8cff] px-4 py-2 text-sm font-semibold text-white hover:bg-[#38bdf8] hover:text-[#0b1020] disabled:opacity-40"
                          >
                            Apartar
                          </button>
                        </span>
                      </span>
                    </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : null}

        <label className="flex items-start gap-3 text-sm text-slate-200">
          <input
            type="checkbox"
            checked={compraPedido}
            onChange={(e) => {
              if (Object.values(pedidos).some((cantidad) => cantidad > 0)) return;
              setCompraPedido(e.target.checked);
            }}
            className="mt-0.5 size-4 accent-[#2b8cff]"
          />
          <span>
            Compra sobre pedido a Inteclok
            {inteclokPricing.relojesAdms.activacionGratisSiCompraPedido
              ? ' (activación en $0).'
              : '.'}{' '}
            Si el reloj o la tableta ya es del cliente, la activación es{' '}
            {dinero(inteclokPricing.relojesAdms.precioActivacionMxn)} por unidad, más impuestos.
            {' '}Envío {dinero(inteclokPricing.relojesAdms.envioMxn)} al comprar un dispositivo con Inteclok, más impuestos.
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setVerExistencias(true)}
            className="rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
          >
            Ver existencias
          </button>
        </div>

        <label className="block">
          <span className="flex items-baseline justify-between text-sm font-medium text-sky-100">
            {(() => {
              const cantidad = Math.max(relojes, mios);
              if (cantidad === 1) return '1 dispositivo ADMS o tableta · activación';
              if (cantidad > 1) return `${cantidad} dispositivos ADMS o tabletas · activación`;
              return 'Dispositivos ADMS o tabletas · activación';
            })()}
            <input
              type="number"
              min={relojesCotizador.min}
              max={relojesCotizador.max}
              value={Math.max(relojes, mios)}
              onChange={(e) => fijarRelojes(Number(e.target.value))}
              className="w-24 rounded-xl border border-white/15 bg-[#0b1020] px-3 py-1.5 text-right text-white"
            />
          </span>
          <input
            type="range"
            min={relojesCotizador.min}
            max={relojesCotizador.max}
            value={Math.min(relojesCotizador.max, Math.max(relojesCotizador.min, Math.max(relojes, mios)))}
            onChange={(e) => fijarRelojes(Number(e.target.value))}
            className="mt-3 w-full accent-[#38bdf8]"
          />
          <span className="mt-1 block text-xs text-slate-400">
            Si el dispositivo ADMS o la tableta ya es tuya, cada unidad lleva activación de{' '}
            {dinero(inteclokPricing.relojesAdms.precioActivacionMxn)}, más impuestos.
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
              {quote.descuentoPct > 0 ? ` (−${quote.descuentoPct}%)` : ''}
            </dt>
            <dd>{dinero(quote.subtotalMensual)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>{etiquetaImpuestos()}</dt>
            <dd>{dinero(quote.ivaMensual)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3 text-base font-semibold text-white">
            <dt>Total mensual</dt>
            <dd>{dinero(quote.totalMensual)}</dd>
          </div>
        </dl>

        {mios > 0 || equipos.lineas.length > 0 || envioCotizado.subtotal > 0 ? (
          <>
            <h3 className="mt-8 text-lg font-semibold text-white">Relojes y tabletas ADMS · inversión inicial</h3>
            <p className="mt-1 text-xs text-slate-400">No se suma a la mensualidad.</p>
            <dl className="mt-4 space-y-2 text-sm">
              {mios > 0 ? (
                <div className="flex justify-between gap-4 text-slate-300">
                  <dt className="flex items-center gap-2">
                    <span>
                      {mios} {mios === 1 ? 'dispositivo ADMS o tableta' : 'dispositivos ADMS o tabletas'} · activación
                    </span>
                    <button
                      type="button"
                      onClick={() => fijarRelojes(0)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-0.5 text-xs text-slate-300 hover:text-white"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Eliminar
                    </button>
                  </dt>
                  <dd>{dinero(mios * inteclokPricing.relojesAdms.precioActivacionMxn)}</dd>
                </div>
              ) : null}
              {equipos.lineas.map((linea) => (
                <div key={linea.id} className="flex justify-between gap-4 text-slate-300">
                  <dt className="flex items-center gap-2">
                    <span>
                      {linea.cantidad} × {linea.modelo}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const listo = await fijarPedido(linea.id, 0, cupo[linea.id] ?? 0);
                        if (!listo) return;
                        const quedaOtro = Object.entries(pedidos).some(
                          ([clave, cantidad]) => clave !== linea.id && cantidad > 0,
                        );
                        if (!quedaOtro && relojes === 0) setCompraPedido(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-0.5 text-xs text-slate-300 hover:text-white"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Eliminar
                    </button>
                  </dt>
                  <dd>{dinero(linea.subtotal)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 text-slate-300">
                <dt>{etiquetaImpuestos()}</dt>
                <dd>{dinero(quote.ivaAdms + equipos.iva + envioCotizado.iva)}</dd>
              </div>
              {envioCotizado.subtotal > 0 ? (
                <div className="flex justify-between gap-4 text-slate-300">
                  <dt>Envío</dt>
                  <dd>{dinero(envioCotizado.subtotal)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-t border-white/10 pt-3 text-base font-semibold text-white">
                <dt>Total inicial</dt>
                <dd>{dinero(quote.totalAdms + equipos.total + envioCotizado.total)}</dd>
              </div>
            </dl>
          </>
        ) : null}
        <Link
          href={`/landing/contratar?plan=${quote.plan}&empleados=${quote.empleados}&relojes=${quote.relojes}&mios=${mios}&compra=${quote.compraPedido ? '1' : '0'}&equipos=${encodeURIComponent(serializarEquipos(equipos.lineas))}&v=${encodeURIComponent(versionPrecios)}`}
          className="mt-8 block rounded-full bg-[#2b8cff] px-5 py-3 text-center text-sm font-semibold text-white hover:bg-[#38bdf8] hover:text-[#0b1020]"
        >
          Continuar contratación
        </Link>
      </div>
    </div>
  );
}
