'use client';

import { useActionState, useMemo, useState } from 'react';
import { inteclokPricing, type CodigoPlanInteclok } from '@/config/inteclokPricing';
import { cotizar, etiquetaImpuestos, formatearPesos, normalizarEmpleados, serializarEquipos, type EquiposCotizados } from '@/lib/cotizacion';
import { solicitarContratacion } from './actions';

type Quote = {
  plan: CodigoPlanInteclok;
  empleados: number;
  relojes: number;
  activaciones: number;
  compraPedido: boolean;
  precioLista: number;
  descuentoPct: number;
  precioPorEmpleado: number;
  subtotalMensual: number;
  ivaMensual: number;
  totalMensual: number;
  subtotalAdms: number;
  ivaAdms: number;
  totalAdms: number;
  minEmpleados?: number;
  descuentos?: {
    desde5: number;
    desde10: number;
    desde25: number;
    desde50: number;
    desde100: number;
  };
};

const input =
  'mt-1 w-full rounded-xl border border-white/15 bg-[#0b1020] px-3 py-2 text-white outline-none focus:border-[#2b8cff]';

export function FormularioContratacion({
  quote,
  equipos,
  envio,
  versionPrecios,
  nombre,
  descripcion,
  incluye,
}: {
  quote: Quote;
  equipos: EquiposCotizados;
  envio: { subtotal: number; iva: number; total: number };
  versionPrecios: string;
  nombre: string;
  descripcion: string;
  incluye: string[];
}) {
  const { paso } = inteclokPricing.empleadosCotizador;
  const min = quote.minEmpleados ?? inteclokPricing.empleadosCotizador.min;
  const [empleados, setEmpleados] = useState(() => normalizarEmpleados(quote.empleados, min));
  const [estado, accion, pendiente] = useActionState(solicitarContratacion, null);
  const dinero = (valor: number) => formatearPesos(valor);
  const viva = useMemo(
    () =>
      cotizar({
        plan: quote.plan,
        empleados,
        relojes: quote.relojes,
        activaciones: quote.activaciones,
        compraPedido: quote.compraPedido,
        precioPorEmpleado: quote.precioLista,
        minEmpleados: min,
        descuentos: quote.descuentos,
      }),
    [empleados, quote.plan, quote.relojes, quote.activaciones, quote.compraPedido, quote.precioLista, quote.descuentos, min],
  );

  function fijarEmpleados(valor: number) {
    if (!Number.isFinite(valor)) return;
    setEmpleados(normalizarEmpleados(valor, min));
  }

  return (
    <form action={accion} className="space-y-8">
      <input type="hidden" name="plan" value={quote.plan} />
      <input type="hidden" name="relojes" value={quote.relojes} />
      <input type="hidden" name="mios" value={quote.activaciones} />
      <input type="hidden" name="compra" value={quote.compraPedido ? '1' : '0'} />
      <input type="hidden" name="equipos" value={serializarEquipos(equipos.lineas)} />
      <input type="hidden" name="v" value={versionPrecios} />
      <input type="text" name="sitio" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      <p className="text-slate-300">
        {viva.empleados} {viva.empleados === 1 ? 'empleado' : 'empleados'} · {viva.relojes}{' '}
        {viva.relojes === 1 ? 'dispositivo ADMS' : 'dispositivos ADMS'} · precio por empleado, por mes, más
        impuestos · {inteclokPricing.moneda}
      </p>

      <section className="rounded-3xl border border-white/10 bg-[#0f172a] p-6">
        <h2 className="text-2xl font-semibold text-white">Empleados a contratar</h2>
        <label className="mt-5 block max-w-xs text-sm text-slate-300">
          Empleados a contratar
          <input
            name="empleados"
            type="number"
            inputMode="numeric"
            required
            min={min}
            step={paso}
            value={empleados}
            onChange={(e) => fijarEmpleados(Number(e.target.value))}
            className={input}
          />
        </label>
        <p className="mt-2 text-xs text-slate-400">
          De {paso} en {paso}, sin límite (mínimo {min}). El cupo incluye activos e inactivos por resguardo
          de información; eliminar borra sus registros. La mensualidad se recalcula con este número.
        </p>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#0f172a] p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#38bdf8]">Alta de la empresa</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Datos para el alta de la empresa</h2>
        <p className="mt-2 text-sm text-slate-300">
          Inteclok® usa estos datos para dar de alta la empresa. Obligatorios: nombre comercial y RFC. Los
          demás se pueden capturar ahora o dejar vacíos.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-slate-300">
            Nombre comercial
            <input name="nombreComercial" required minLength={2} maxLength={150} className={`${input} uppercase`} />
          </label>
          <label className="block text-sm text-slate-300">
            Razón social
            <input name="razonSocial" maxLength={200} className={`${input} uppercase`} />
          </label>
          <label className="block text-sm text-slate-300">
            RFC / ID fiscal
            <input
              name="rfc"
              required
              minLength={12}
              maxLength={13}
              className={`${input} uppercase`}
              aria-describedby="rfc-ayuda"
            />
            <span id="rfc-ayuda" className="mt-1 block text-xs text-slate-400">
              Identificador único del cliente.
            </span>
          </label>
          <label className="block text-sm text-slate-300">
            Contacto
            <input name="contactoNombre" maxLength={150} className={input} />
          </label>
          <label className="block text-sm text-slate-300">
            Correo de contacto
            <input name="contactoEmail" type="email" maxLength={200} className={input} />
          </label>
          <div className="sm:col-span-2">
            <p className="text-sm text-slate-300">Teléfono</p>
            <div className="mt-2 grid grid-cols-[5rem_5rem_1fr] gap-2">
              <label className="block text-sm text-slate-300">
                País
                <input
                  name="telefonoPais"
                  inputMode="numeric"
                  maxLength={3}
                  placeholder="52"
                  className={input}
                />
              </label>
              <label className="block text-sm text-slate-300">
                Área
                <input
                  name="telefonoArea"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="33"
                  className={input}
                />
              </label>
              <label className="block text-sm text-slate-300">
                Número
                <input
                  name="telefonoNumero"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12345678"
                  className={input}
                />
              </label>
            </div>
          </div>
          <label className="block text-sm text-slate-300">
            Régimen fiscal
            <input
              name="regimenFiscal"
              inputMode="numeric"
              maxLength={3}
              pattern="\d{3}"
              className={input}
              aria-describedby="regimen-ayuda"
            />
            <span id="regimen-ayuda" className="mt-1 block text-xs text-slate-400">
              3 dígitos SAT. Se usa en el CFDI.
            </span>
          </label>
          <label className="block text-sm text-slate-300">
            Uso CFDI
            <input
              name="usoCfdi"
              maxLength={4}
              pattern="[A-Za-z0-9]{3,4}"
              className={`${input} uppercase`}
              aria-describedby="cfdi-ayuda"
            />
            <span id="cfdi-ayuda" className="mt-1 block text-xs text-slate-400">
              Ej. G03 o CP01.
            </span>
          </label>
          <label className="block text-sm text-slate-300">
            Código postal
            <input name="codigoPostal" inputMode="numeric" maxLength={5} pattern="\d{5}" className={input} />
          </label>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#0f172a] p-6">
        <h2 className="text-2xl font-semibold text-white">Políticas de uso</h2>
        <ul className="mt-4 space-y-2 text-sm text-slate-300">
          <li>
            El cupo contratado cuenta usuarios activos e inactivos en el catálogo, por el resguardo de la
            información. No se valida por teléfonos con la aplicación ni por dispositivos ADMS.
          </li>
          <li>
            Si eliminas a un usuario, se borran sus registros y se libera el lugar del cupo. El inactivo se
            conserva para resguardo y sigue ocupando cupo.
          </li>
          <li>El celular con la aplicación no cuenta como dispositivo ADMS.</li>
          <li>Una tableta de registro cuenta como dispositivo ADMS y lleva activación.</li>
          <li>{inteclokPricing.byok}</li>
        </ul>
        <label className="mt-4 flex items-start gap-3 text-sm text-white">
          <input type="checkbox" name="politicas" required className="mt-0.5 size-4 accent-[#2b8cff]" />
          Acepto las políticas de uso.
        </label>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#0f172a] p-6">
        <h2 className="text-2xl font-semibold text-white">Precios del Plan {nombre}</h2>
        <p className="mt-2 text-sm text-slate-300">{descripcion}</p>
        <dl className="mt-4 space-y-2 text-sm text-slate-300">
          <div className="flex justify-between gap-4">
            <dt>
              {viva.empleados} × {dinero(viva.precioPorEmpleado)}
              {viva.descuentoPct > 0 ? ` (−${viva.descuentoPct}%)` : ''}
            </dt>
            <dd>{dinero(viva.subtotalMensual)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{etiquetaImpuestos()}</dt>
            <dd>{dinero(viva.ivaMensual)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3 font-semibold text-white">
            <dt>Total mensual</dt>
            <dd>{dinero(viva.totalMensual)}</dd>
          </div>
          {viva.relojes > 0 || viva.activaciones > 0 ? (
            <div className="flex justify-between gap-4 pt-3">
              <dt>
                {viva.activaciones > 0
                  ? `${viva.activaciones} ${viva.activaciones === 1 ? 'dispositivo ADMS o tableta' : 'dispositivos ADMS o tabletas'} · activación`
                  : `${viva.relojes} ${viva.relojes === 1 ? 'reloj o tableta' : 'relojes o tabletas'} · ${viva.compraPedido ? 'compra sobre pedido' : 'equipo propio'}`}
              </dt>
              <dd>{dinero(viva.totalAdms)} con impuestos</dd>
            </div>
          ) : null}
          {equipos.lineas.map((linea) => (
            <div key={linea.id} className="flex justify-between gap-4">
              <dt>
                {linea.cantidad} × {linea.modelo}
              </dt>
              <dd>{dinero(linea.subtotal)}</dd>
            </div>
          ))}
          {equipos.lineas.length > 0 || envio.subtotal > 0 ? (
            <div className="flex justify-between gap-4">
              <dt>{etiquetaImpuestos()}</dt>
              <dd>{dinero(equipos.iva + envio.iva)}</dd>
            </div>
          ) : null}
          {envio.subtotal > 0 ? (
            <div className="flex justify-between gap-4">
              <dt>Envío</dt>
              <dd>{dinero(envio.subtotal)}</dd>
            </div>
          ) : null}
          {equipos.lineas.length > 0 || envio.subtotal > 0 ? (
            <div className="flex justify-between gap-4 font-semibold text-white">
              <dt>Total inicial con equipos</dt>
              <dd>{dinero(viva.totalAdms + equipos.total + envio.total)} con impuestos</dd>
            </div>
          ) : null}
        </dl>
        <p className="mt-3 text-xs text-slate-400">
          La activación de relojes y tabletas no se suma a la mensualidad. Reloj o tableta propia:{' '}
          {dinero(inteclokPricing.relojesAdms.precioActivacionMxn)} por unidad, más impuestos.
          {equipos.lineas.length > 0
            ? ' Los equipos quedan apartados 2 horas. Si no envías la solicitud, regresan al saldo.'
            : ''}
        </p>
        <label className="mt-4 flex items-start gap-3 text-sm text-white">
          <input type="checkbox" name="precios" required className="mt-0.5 size-4 accent-[#2b8cff]" />
          Acepto estos precios.
        </label>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#0f172a] p-6">
        <h2 className="text-2xl font-semibold text-white">Contrato del Plan {nombre}</h2>
        <p className="mt-3 text-sm text-slate-300">
          Servicio mensual de Inteclok en el Plan {nombre}, con el cupo de empleados y de dispositivos ADMS de esta solicitud.
        </p>
        <ul className="mt-4 space-y-2 text-sm text-slate-300">
          {incluye.map((item) => (
            <li key={item}>· {item}</li>
          ))}
        </ul>
        <label className="mt-4 flex items-start gap-3 text-sm text-white">
          <input type="checkbox" name="contrato" required className="mt-0.5 size-4 accent-[#2b8cff]" />
          Acepto el contrato del Plan {nombre}.
        </label>
      </section>

      <fieldset className="rounded-3xl border border-white/10 bg-[#0f172a] p-6">
        <legend className="text-2xl font-semibold text-white">Forma de cobro</legend>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="cursor-pointer rounded-2xl border border-white/10 bg-[#0b1020] p-4 text-sm text-slate-200">
            <input type="radio" name="pago" value="tarjeta" required className="mr-2 accent-[#2b8cff]" />
            <span className="font-semibold text-white">Cargo automático con tarjeta</span>
            <span className="mt-1 block text-slate-400">La mensualidad y la activación se cargan a la tarjeta.</span>
          </label>
          <label className="cursor-pointer rounded-2xl border border-white/10 bg-[#0b1020] p-4 text-sm text-slate-200">
            <input type="radio" name="pago" value="clabe" className="mr-2 accent-[#2b8cff]" />
            <span className="font-semibold text-white">Depósitos por CLABE</span>
            <span className="mt-1 block text-slate-400">El pago se hace por transferencia a la CLABE que Inteclok indique.</span>
          </label>
        </div>
      </fieldset>

      {estado?.error ? <p className="text-sm text-red-300">{estado.error}</p> : null}

      <button
        type="submit"
        disabled={pendiente}
        className="rounded-full bg-[#2b8cff] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? 'Enviando…' : 'Enviar solicitud'}
      </button>
    </form>
  );
}
