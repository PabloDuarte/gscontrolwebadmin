import type { Metadata } from 'next';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { CODIGOS_PLAN_INTECLOK, inteclokPricing, planInteclok } from '@/config/inteclokPricing';
import { existenciasLanding } from '@/lib/apartados';
import { formatearPesos } from '@/lib/cotizacion';
import { LANDING_ESQUEMA, versionPreciosLanding } from '@/lib/landingVersion';
import { preciosPorEmpleadoLanding } from '@/lib/preciosLanding';
import { Cotizador } from './cotizador';
import { TelefonoApp } from './telefono-app';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function dinero(valor: number) {
  return formatearPesos(valor, 0);
}

function assetExiste(nombre: string) {
  return existsSync(path.join(process.cwd(), 'public', 'brand', nombre));
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Inteclok® · Control de asistencia',
    description:
      'Checadas en la nube con aplicación para dispositivos móviles, relojes biométricos y tu Servicio de IA vía BYOK (trae tu propia licencia).',
    icons: { icon: '/favicon.ico', apple: '/apple-icon.png' },
  };
}

const faq = [
  {
    q: '¿Los relojes físicos usan Push / ADMS?',
    a: 'Sí. Inteclok recibe checadas por el protocolo HTTP Push / ADMS. El reloj queda del lado del cliente y el cupo se habilita por cantidad de unidades en la cuenta.',
  },
  {
    q: '¿Cómo funciona tu Servicio de IA vía BYOK?',
    a:
      'BYOK es traer tu propia licencia. ' +
      inteclokPricing.byok +
      ' Esencial lo usa para consultas y tablas. Pro, además, para análisis de incidencias y reportes.',
  },
  {
    q: '¿El cupo es por teléfonos con la aplicación?',
    a: 'No. El cupo contratado cuenta empleados activos e inactivos en el catálogo: el inactivo se mantiene por el resguardo de su información. Eliminar a un empleado borra sus registros. No se valida por teléfonos con la aplicación ni por dispositivos ADMS.',
  },
  {
    q: '¿Por qué cuentan activos e inactivos?',
    a: 'Por el resguardo de la información. Un empleado inactivo sigue ocupando cupo mientras se conserva su historial. Si lo eliminas, se borran sus registros y se libera el lugar.',
  },
  {
    q: '¿La aplicación acepta registros sin internet?',
    a: 'Sí. En el móvil los registros se guardan sin internet y se envían cuando vuelve la señal. Esencial y Pro lo incluyen.',
  },
  {
    q: '¿Qué es la LFT y Inteclok la cumple?',
    a: 'La LFT es la Ley Federal del Trabajo, la ley mexicana que regula la relación de trabajo: jornada, tiempo extra, faltas y vacaciones. El cumplimiento de la LFT es responsabilidad de la empresa contratante. Inteclok® brinda lo necesario para cumplirla. El Plan Esencial cubre el registro digital y el resguardo de la información. El Plan Pro, además, la prenómina: retardos, faltas, tolerancias, horas extra dobles o triples, y el archivo listo para el sistema de nómina.',
  },
  {
    q: '¿Una tableta de registro cuenta como dispositivo ADMS?',
    a: 'Sí. Si el registro se hace en una tableta, esa tableta se convierte en un dispositivo ADMS y se considera su activación. El celular con la aplicación no cuenta como dispositivo ADMS.',
  },
];

function Marca({ conLogo }: { conLogo: boolean }) {
  if (conLogo) {
    return (
      <span className="inline-flex items-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/inteclok-logo.png" alt="Inteclok" className="h-8 w-auto rounded-md bg-white" />
        <sup className="ml-0.5 text-[10px] font-semibold leading-none text-slate-200">®</sup>
      </span>
    );
  }
  return (
    <span className="inline-flex items-start text-white">
      <span className="text-sm font-semibold tracking-[0.28em]">INTECLOK</span>
      <sup className="ml-0.5 text-[10px] font-semibold leading-none">®</sup>
    </span>
  );
}

function Isotipo({ conIcono, grande = false }: { conIcono: boolean; grande?: boolean }) {
  const caja = grande ? 'size-14 rounded-2xl' : 'size-9 rounded-xl';
  if (conIcono) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/brand/icon.png" alt="" className={caja} />
    );
  }
  return (
    <span
      className={`flex items-center justify-center bg-[#0b1020] font-bold text-[#38bdf8] ring-1 ring-[#2b8cff]/50 ${caja} ${grande ? 'text-sm' : 'text-xs'}`}
    >
      C/K
    </span>
  );
}

export default async function InteclokPage() {
  const conLogo = assetExiste('inteclok-logo.png');
  const conIcono = assetExiste('icon.png');
  const [precios, existencias] = await Promise.all([
    preciosPorEmpleadoLanding(),
    existenciasLanding(),
  ]);
  const versionPrecios = versionPreciosLanding(precios);
  const planes = CODIGOS_PLAN_INTECLOK.flatMap((codigo) => {
    const precio = precios[codigo];
    if (precio == null) return [];
    return [
      {
        ...planInteclok(codigo),
        precioPorEmpleadoMxn: precio.precioPorEmpleado,
        minEmpleados: precio.minEmpleados,
        descuentoDesde5: precio.descuentoDesde5,
        descuentoDesde10: precio.descuentoDesde10,
        descuentoDesde25: precio.descuentoDesde25,
        descuentoDesde50: precio.descuentoDesde50,
        descuentoDesde100: precio.descuentoDesde100,
      },
    ];
  });

  return (
    <div className="min-h-screen bg-[#0b1020] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b1020]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="#inicio" className="flex items-center">
            <Marca conLogo={conLogo} />
          </a>
          <nav className="hidden items-center gap-5 text-sm text-slate-300 md:flex">
            <a href="#planes" className="hover:text-white">
              Planes
            </a>
            <a href="#lft" className="hover:text-white">
              LFT
            </a>
            <a href="#cotizador" className="hover:text-white">
              Cotizador
            </a>
            <a href="#relojes" className="hover:text-white">
              Relojes ADMS
            </a>
            <a href="#faq" className="hover:text-white">
              FAQ
            </a>
          </nav>
        </div>
        <nav className="flex gap-4 overflow-x-auto px-4 pb-3 text-sm text-slate-300 md:hidden">
          <a href="#planes">Planes</a>
          <a href="#lft">LFT</a>
          <a href="#cotizador">Cotizador</a>
          <a href="#relojes">Relojes ADMS</a>
          <a href="#faq">FAQ</a>
        </nav>
      </header>

      <main>
        <section id="inicio" className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <p className="text-xs font-semibold uppercase text-[#38bdf8]">
              <span className="tracking-[0.2em]">Inteclok</span>
              <sup className="ml-0.5 text-[0.65em] font-semibold leading-none tracking-normal">®</sup>
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Asistencia en la nube con app móvil, relojes biométricos y chatIA — más agilidad, menos gestión manual y registros siempre seguros.
            </h1>
            <p className="mt-5 text-lg text-slate-300">
              Centraliza las checadas de tu equipo en <strong className="font-semibold text-white">Inteclok®</strong>, automatiza tus registros y cumple con la{' '}
              <strong className="font-semibold text-white">Ley Federal del Trabajo (LFT)</strong>, con tus registros protegidos y respaldados en la nube, y genera reportes al instante usando{' '}
              <strong className="font-semibold text-white">CHATia</strong> integrado en todos los planes.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#planes"
                className="rounded-full bg-[#2b8cff] px-5 py-3 text-center text-sm font-semibold text-white"
              >
                Ver Planes
              </a>
              <a
                href="#cotizador"
                className="rounded-full border border-white/20 px-5 py-3 text-center text-sm font-semibold text-white"
              >
                Ir al Cotizador
              </a>
              <a
                href="#relojes"
                className="rounded-full px-5 py-3 text-center text-sm font-semibold text-[#38bdf8]"
              >
              Conectar Relojes Físicos
            </a>
            </div>
          </div>
          <TelefonoApp />
        </section>

        <section id="planes" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="flex items-center gap-3">
            <Isotipo conIcono={conIcono} grande />
            <h2 className="text-3xl font-semibold text-white">Planes</h2>
          </div>
          <p className="mt-2 max-w-2xl text-slate-300">
            Precio por empleado, por mes, más impuestos.
            {planes.length > 1
              ? ' Los dos incluyen tu Servicio de IA vía BYOK (trae tu propia licencia).'
              : ' Incluye tu Servicio de IA vía BYOK (trae tu propia licencia).'}
          </p>
          {planes.length === 0 ? (
            <p className="mt-8 text-slate-300">No hay planes disponibles por ahora.</p>
          ) : (
          <>
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            {planes.map((plan) => (
              <article
                key={plan.codigo}
                className={`rounded-3xl border p-6 sm:p-8 ${
                  plan.popular
                    ? 'border-[#2b8cff] bg-[#0f172a]'
                    : 'border-white/10 bg-[#0f172a]/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Isotipo conIcono={conIcono} grande />
                    <div>
                      <h3 className="text-2xl font-semibold text-white">{plan.nombre}</h3>
                      <p className="text-sm text-slate-400">{plan.subtitulo}</p>
                    </div>
                  </div>
                  {plan.popular ? (
                    <span className="rounded-full bg-[#2b8cff] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                      Más popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-6 text-4xl font-semibold text-white">
                  {dinero(plan.precioPorEmpleadoMxn)}
                  <span className="ml-2 text-base font-normal text-slate-400">por empleado / mes, más impuestos</span>
                </p>
                <p className="mt-2 text-sm text-slate-400">
                  Licencias de 5 en 5 desde {plan.minEmpleados}, sin límite. Descuentos por volumen:{' '}
                  {plan.descuentoDesde5}% desde 5, {plan.descuentoDesde10}% desde 10,{' '}
                  {plan.descuentoDesde25}% desde 25, {plan.descuentoDesde50}% desde 50 y{' '}
                  {plan.descuentoDesde100}% desde 100. El cupo incluye activos e inactivos (resguardo);
                  eliminar borra sus registros.
                </p>
                <p className="mt-3 text-sm text-slate-300">{plan.descripcion}</p>
                <ul className="mt-6 space-y-2 text-sm text-slate-200">
                  {plan.incluye.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="text-[#38bdf8]">+</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <div className="mt-8 overflow-x-auto rounded-3xl border border-white/10">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-[#0f172a] text-slate-300">
                <tr>
                  <th className="px-4 py-3 font-medium">Incluye</th>
                  {planes.map((plan) => (
                    <th key={plan.codigo} className="px-4 py-3 font-medium">
                      {plan.nombre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {inteclokPricing.comparativa.map((fila) => (
                  <tr key={fila.id} className="border-t border-white/10">
                    <td className="px-4 py-3 text-slate-200">{fila.etiqueta}</td>
                    {planes.map((plan) => (
                      <td key={plan.codigo} className="px-4 py-3">
                        {fila[plan.codigo] ? 'Sí' : '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
          )}
        </section>

        <section id="lft" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="rounded-3xl border border-white/10 bg-[#0f172a] p-6 sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#38bdf8]">México</p>
            <h2 className="mt-3 text-3xl font-semibold text-white">Ley Federal del Trabajo (LFT)</h2>
            <p className="mt-4 max-w-3xl text-slate-300">
              La LFT es la ley que regula la relación de trabajo en México: la duración de la jornada, el pago del tiempo extraordinario, las faltas y las vacaciones.
            </p>
            <p className="mt-4 max-w-3xl text-slate-300">
              <strong className="font-semibold text-white">El cumplimiento de la LFT es responsabilidad de la empresa contratante. Inteclok® brinda lo necesario para cumplirla.</strong> El Plan Esencial cubre el registro digital y el resguardo de la información. El Plan Pro, además, la prenómina: retardos, faltas, tolerancias, horas extra dobles o triples, y el archivo listo para el sistema de nómina.
            </p>
          </div>
        </section>

        <section id="cotizador" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex items-center gap-3">
            <Isotipo conIcono={conIcono} grande />
            <h2 className="text-3xl font-semibold text-white">Cotizador</h2>
          </div>
          <p className="mt-2 max-w-2xl text-slate-300">
            El mensual es el precio por empleado, por mes, más impuestos. Los relojes ADMS se cotizan aparte, como
            inversión inicial.
          </p>
          <div className="mt-8">
            {planes.length === 0 ? (
              <p className="text-slate-300">No hay planes disponibles por ahora.</p>
            ) : (
              <Cotizador
                precios={precios}
                disponibles={planes.map((plan) => plan.codigo)}
                existencias={existencias}
                versionPrecios={versionPrecios}
              />
            )}
          </div>
        </section>

        <section id="relojes" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="rounded-3xl border border-white/10 bg-[#0f172a] p-6 sm:p-10">
            <div className="flex items-center gap-3">
              <Isotipo conIcono={conIcono} grande />
              <h2 className="text-3xl font-semibold text-white">Relojes físicos y tabletas de registro</h2>
            </div>
            <p className="mt-4 max-w-3xl text-slate-300">
              El equipo se queda en el sitio del cliente. En Inteclok se habilita un cupo de
              dispositivos: 0, 1, 2 o más. El celular con la aplicación no entra en ese cupo.
            </p>
            <ul className="mt-6 grid gap-3 text-sm text-slate-200 sm:grid-cols-2">
              <li className="rounded-2xl bg-[#0b1020] p-4">
                La aplicación para dispositivos móviles y los relojes conviven: el celular y cada unidad ADMS escriben en el mismo catálogo.
              </li>
              <li className="rounded-2xl bg-[#0b1020] p-4">
                Una tableta de registro se convierte en dispositivo ADMS y se considera la activación por unidad.
              </li>
              <li className="rounded-2xl bg-[#0b1020] p-4 sm:col-span-2">
                El cupo cuenta empleados activos e inactivos en el catálogo (resguardo de información). No se
                valida por teléfonos con la aplicación ni por dispositivos ADMS. Eliminar a un empleado borra
                sus registros y libera el lugar.
              </li>
              <li className="rounded-2xl bg-[#0b1020] p-4 sm:col-span-2">{inteclokPricing.byok}</li>
            </ul>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#0b1020] p-4">
                <dt className="text-sm text-slate-400">Activación de reloj o tableta propia</dt>
                <dd className="mt-1 text-2xl font-semibold text-white">
                  {dinero(inteclokPricing.relojesAdms.precioActivacionMxn)}, más impuestos
                </dd>
                <dd className="mt-1 text-sm text-slate-400">Por unidad, un solo cargo.</dd>
              </div>
              <div className="rounded-2xl bg-[#0b1020] p-4">
                <dt className="text-sm text-slate-400">Compra sobre pedido</dt>
                <dd className="mt-1 text-2xl font-semibold text-white">
                  {inteclokPricing.relojesAdms.activacionGratisSiCompraPedido
                    ? 'Activación en $0'
                    : 'Activación de catálogo'}
                </dd>
                <dd className="mt-1 text-sm text-slate-400">
                  Margen configurable:{' '}
                  {Math.round(inteclokPricing.relojesAdms.margenCompraPedido * 100)}%. Envío{' '}
                  {dinero(inteclokPricing.relojesAdms.envioMxn)}, más impuestos, al comprar un dispositivo con Inteclok.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-semibold text-white">FAQ</h2>
          <div className="mt-6 divide-y divide-white/10 rounded-3xl border border-white/10">
            {faq.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="cursor-pointer list-none font-medium text-white">
                  {item.q}
                </summary>
                <p className="mt-2 text-sm leading-6 text-slate-300">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-4 py-8 text-center text-sm text-slate-500">
        <p>
          Inteclok<sup className="text-[0.65em] leading-none">®</sup> · precios en {inteclokPricing.moneda}, por empleado, por mes, más impuestos
        </p>
        <p className="mt-2 text-xs text-slate-600">
          Esquema de precios v{LANDING_ESQUEMA} · firma {versionPrecios}
        </p>
        <div className="mx-auto mt-6 max-w-2xl space-y-2 leading-6 text-slate-400">
          <p className="font-semibold text-slate-300">Términos y condiciones</p>
          <p>
            Los precios mostrados son por empleado, por mes, más impuestos. Inteclok® confirma la contratación
            después de la solicitud. Inteclok® se reserva el derecho de cambiar precios, planes, alcances y estas
            condiciones.
          </p>
          <p>
            El cumplimiento de la LFT es responsabilidad de la empresa contratante. Inteclok® brinda lo necesario para cumplirla. El Plan Esencial cubre el registro digital y el resguardo de la información. El Plan Pro, además, la prenómina: retardos, faltas, tolerancias, horas extra dobles o triples, y el archivo listo para el sistema de nómina.
          </p>
        </div>
      </footer>
    </div>
  );
}
