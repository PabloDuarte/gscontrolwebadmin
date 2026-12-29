'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { CODIGO_CONTRATO_EMPRESARIAL, inteclokPricing } from '@/config/inteclokPricing';
import { normalizarEmpleados, serializarEquipos } from '@/lib/cotizacion';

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
  existencias,
  versionPrecios,
}: {
  existencias: ExistenciaVisible[];
  versionPrecios: string;
}) {
  const { empleadosCotizador, relojesCotizador } = inteclokPricing;
  const minEmpleados = empleadosCotizador.min;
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

  const equiposApartados = useMemo(
    () =>
      existencias.flatMap((item) => {
        const cantidad = Math.min(pedidos[item.id] ?? 0, cupo[item.id] ?? item.cantidad);
        if (cantidad < 1) return [];
        return [{ id: item.id, modelo: item.modelo, cantidad }];
      }),
    [existencias, pedidos, cupo],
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
  const dispositivos = Math.max(relojes, mios);

  function fijarRelojes(valor: number) {
    if (!Number.isFinite(valor)) return;
    const cantidad = Math.min(relojesCotizador.max, Math.max(relojesCotizador.min, Math.round(valor)));
    setRelojes(cantidad);
    setMios(cantidad);
  }

  const hrefSolicitud = `/landing/contratar?plan=${CODIGO_CONTRATO_EMPRESARIAL}&empleados=${empleados}&relojes=${dispositivos}&mios=${mios}&compra=${compraPedido ? '1' : '0'}&equipos=${encodeURIComponent(serializarEquipos(equiposApartados))}&v=${encodeURIComponent(versionPrecios)}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
      <div className="space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
        <div className="rounded-2xl border border-[#2b8cff] bg-[#2b8cff]/15 p-4">
          <p className="font-semibold text-white">{inteclokPricing.contratoEmpresarial.nombre}</p>
          <p className="mt-1 text-sm text-slate-300">{inteclokPricing.contratoEmpresarial.subtitulo}</p>
        </div>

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
                            . Si no envías la solicitud, regresa al saldo.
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
            Compra sobre pedido a Inteclok. Si el reloj o la tableta ya es del cliente, se indica como
            dispositivo propio. El monto se define en el contrato.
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
              if (dispositivos === 1) return '1 dispositivo ADMS o tableta';
              if (dispositivos > 1) return `${dispositivos} dispositivos ADMS o tabletas`;
              return 'Dispositivos ADMS o tabletas';
            })()}
            <input
              type="number"
              min={relojesCotizador.min}
              max={relojesCotizador.max}
              value={dispositivos}
              onChange={(e) => fijarRelojes(Number(e.target.value))}
              className="w-24 rounded-xl border border-white/15 bg-[#0b1020] px-3 py-1.5 text-right text-white"
            />
          </span>
          <input
            type="range"
            min={relojesCotizador.min}
            max={relojesCotizador.max}
            value={Math.min(relojesCotizador.max, Math.max(relojesCotizador.min, dispositivos))}
            onChange={(e) => fijarRelojes(Number(e.target.value))}
            className="mt-3 w-full accent-[#38bdf8]"
          />
          <span className="mt-1 block text-xs text-slate-400">
            Indica cuántos relojes o tabletas necesitas. El celular con la aplicación no cuenta como
            dispositivo ADMS.
          </span>
        </label>
      </div>

      <div className="rounded-3xl border border-[#2b8cff]/40 bg-[#0b1020] p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#38bdf8]">
          {inteclokPricing.contratoEmpresarial.nombre}
        </p>
        <h3 className="mt-2 text-lg font-semibold text-white">Resumen de la solicitud</h3>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>Empleados</dt>
            <dd>{empleados}</dd>
          </div>
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>Dispositivos ADMS o tabletas</dt>
            <dd>{dispositivos}</dd>
          </div>
          <div className="flex justify-between gap-4 text-slate-300">
            <dt>Equipos</dt>
            <dd>{compraPedido ? 'Compra sobre pedido' : 'Propios del cliente'}</dd>
          </div>
        </dl>

        {mios > 0 || equiposApartados.length > 0 ? (
          <>
            <h3 className="mt-8 text-lg font-semibold text-white">Equipos indicados</h3>
            <ul className="mt-4 space-y-2 text-sm text-slate-300">
              {mios > 0 ? (
                <li className="flex items-center justify-between gap-2">
                  <span>
                    {mios} {mios === 1 ? 'dispositivo ADMS o tableta propio' : 'dispositivos ADMS o tabletas propios'}
                  </span>
                  <button
                    type="button"
                    onClick={() => fijarRelojes(0)}
                    className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-0.5 text-xs text-slate-300 hover:text-white"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    Eliminar
                  </button>
                </li>
              ) : null}
              {equiposApartados.map((linea) => (
                <li key={linea.id} className="flex items-center justify-between gap-2">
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
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <p className="mt-6 text-sm text-slate-400">
          El monto del servicio se define en el Contrato Empresarial. Esta solicitud no publica precios.
        </p>
        <Link
          href={hrefSolicitud}
          className="mt-8 block rounded-full bg-[#2b8cff] px-5 py-3 text-center text-sm font-semibold text-white hover:bg-[#38bdf8] hover:text-[#0b1020]"
        >
          Solicitar cotización
        </Link>
      </div>
    </div>
  );
}
