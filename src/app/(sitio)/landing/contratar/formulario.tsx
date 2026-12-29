'use client';

import { useActionState, useState } from 'react';
import { inteclokPricing, type CodigoSolicitudLanding } from '@/config/inteclokPricing';
import { normalizarEmpleados, serializarEquipos, type EquiposCotizados } from '@/lib/cotizacion';
import { solicitarContratacion } from './actions';

type Solicitud = {
  plan: CodigoSolicitudLanding;
  empleados: number;
  relojes: number;
  activaciones: number;
  compraPedido: boolean;
};

const input =
  'mt-1 w-full rounded-xl border border-white/15 bg-[#0b1020] px-3 py-2 text-white outline-none focus:border-[#2b8cff]';

export function FormularioContratacion({
  solicitud,
  equipos,
  versionPrecios,
  nombre,
  descripcion,
  incluye,
}: {
  solicitud: Solicitud;
  equipos: EquiposCotizados;
  versionPrecios: string;
  nombre: string;
  descripcion: string;
  incluye: string[];
}) {
  const { paso } = inteclokPricing.empleadosCotizador;
  const min = inteclokPricing.empleadosCotizador.min;
  const [empleados, setEmpleados] = useState(() => normalizarEmpleados(solicitud.empleados, min));
  const [estado, accion, pendiente] = useActionState(solicitarContratacion, null);

  function fijarEmpleados(valor: number) {
    if (!Number.isFinite(valor)) return;
    setEmpleados(normalizarEmpleados(valor, min));
  }

  return (
    <form action={accion} className="space-y-8">
      <input type="hidden" name="plan" value={solicitud.plan} />
      <input type="hidden" name="relojes" value={solicitud.relojes} />
      <input type="hidden" name="mios" value={solicitud.activaciones} />
      <input type="hidden" name="compra" value={solicitud.compraPedido ? '1' : '0'} />
      <input type="hidden" name="equipos" value={serializarEquipos(equipos.lineas)} />
      <input type="hidden" name="v" value={versionPrecios} />
      <input type="hidden" name="pago" value="clabe" />
      <input type="text" name="sitio" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      <p className="text-slate-300">
        {empleados} {empleados === 1 ? 'empleado' : 'empleados'} · {solicitud.relojes}{' '}
        {solicitud.relojes === 1 ? 'dispositivo ADMS' : 'dispositivos ADMS'} · {nombre}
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
          de información; eliminar borra sus registros.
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
        <h2 className="text-2xl font-semibold text-white">Resumen de la solicitud</h2>
        <p className="mt-2 text-sm text-slate-300">{descripcion}</p>
        <dl className="mt-4 space-y-2 text-sm text-slate-300">
          <div className="flex justify-between gap-4">
            <dt>Oferta</dt>
            <dd className="text-white">{nombre}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Empleados</dt>
            <dd className="text-white">{empleados}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Dispositivos ADMS o tabletas</dt>
            <dd className="text-white">{solicitud.relojes}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Equipos</dt>
            <dd className="text-white">
              {solicitud.compraPedido ? 'Compra sobre pedido' : 'Propios del cliente'}
            </dd>
          </div>
          {equipos.lineas.map((linea) => (
            <div key={linea.id} className="flex justify-between gap-4">
              <dt>
                {linea.cantidad} × {linea.modelo}
              </dt>
              <dd className="text-white">Apartado</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-slate-400">
          El monto del servicio se define en el Contrato Empresarial.
          {equipos.lineas.length > 0
            ? ' Los equipos quedan apartados 2 horas. Si no envías la solicitud, regresan al saldo.'
            : ''}
        </p>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#0f172a] p-6">
        <h2 className="text-2xl font-semibold text-white">{nombre}</h2>
        <p className="mt-3 text-sm text-slate-300">
          Póliza de servicios, semestral o anual, con el cupo de empleados y de dispositivos ADMS de esta
          solicitud. El software es gratuito; solo se cobra por el almacenamiento y el soporte. Se factura
          directo a la empresa y se envía al correo de contacto.
        </p>
        <ul className="mt-4 space-y-2 text-sm text-slate-300">
          {incluye.map((item) => (
            <li key={item}>· {item}</li>
          ))}
        </ul>
        <label className="mt-4 flex items-start gap-3 text-sm text-white">
          <input type="checkbox" name="contrato" required className="mt-0.5 size-4 accent-[#2b8cff]" />
          Acepto solicitar el {nombre}.
        </label>
      </section>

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
