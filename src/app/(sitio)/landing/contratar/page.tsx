import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CODIGOS_PLAN_INTECLOK, planInteclok, planPopular, esPlanInteclok } from '@/config/inteclokPricing';
import { cotizar, cotizarEnvioSiCompra, serializarEquipos } from '@/lib/cotizacion';
import { equiposDeParam } from '@/lib/equiposCotizacion';
import { mismaVersionLanding, versionPreciosLanding } from '@/lib/landingVersion';
import { preciosPorEmpleadoLanding } from '@/lib/preciosLanding';
import { FormularioContratacion } from './formulario';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Contratar Inteclok®',
};

export default async function ContratarPage({
  searchParams,
}: {
  searchParams: Promise<{
    plan?: string;
    empleados?: string;
    relojes?: string;
    mios?: string;
    compra?: string;
    equipos?: string;
    v?: string;
    enviada?: string;
  }>;
}) {
  const params = await searchParams;
  const codigo = params.plan ?? '';
  const precios = await preciosPorEmpleadoLanding();
  const versionPrecios = versionPreciosLanding(precios);
  if (params.enviada !== '1' && !mismaVersionLanding(params.v, versionPrecios)) {
    redirect('/landing#cotizador');
  }
  const pedido = esPlanInteclok(codigo) ? codigo : null;
  if (pedido && precios[pedido] == null) redirect('/landing');
  const plan =
    pedido ??
    (precios[planPopular().codigo] != null
      ? planPopular().codigo
      : CODIGOS_PLAN_INTECLOK.find((codigoPlan) => precios[codigoPlan] != null));
  const precio = plan ? precios[plan] : undefined;
  if (!plan || precio == null) redirect('/landing');
  const equipos = await equiposDeParam(params.equipos);
  const quote = cotizar({
    plan,
    empleados: Number(params.empleados),
    relojes: Number(params.relojes),
    activaciones: Number(params.mios),
    compraPedido: params.compra === '1',
    precioPorEmpleado: precio.precioPorEmpleado,
    minEmpleados: precio.minEmpleados,
    descuentos: {
      desde5: precio.descuentoDesde5,
      desde10: precio.descuentoDesde10,
      desde25: precio.descuentoDesde25,
      desde50: precio.descuentoDesde50,
      desde100: precio.descuentoDesde100,
    },
  });
  const envio = cotizarEnvioSiCompra({
    equipos: equipos.lineas.reduce((suma, linea) => suma + linea.cantidad, 0),
    relojesSobrePedido: quote.compraPedido ? Math.max(0, quote.relojes - quote.activaciones) : 0,
  });
  const elegido = planInteclok(quote.plan);

  return (
    <div className="min-h-screen bg-[#0b1020] text-slate-100">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/landing" className="inline-flex items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/inteclok-logo.png" alt="Inteclok" className="h-8 w-auto rounded-md bg-white" />
            <sup className="ml-0.5 text-[10px] font-semibold leading-none text-slate-200">®</sup>
          </Link>
          <Link href="/landing#cotizador" className="text-sm text-slate-300 hover:text-white">
            Volver al cotizador
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {params.enviada === '1' ? (
          <div className="rounded-3xl border border-white/10 bg-[#0f172a] p-8">
            <h1 className="text-3xl font-semibold text-white">Solicitud enviada</h1>
            <p className="mt-3 text-slate-300">
              Recibimos la solicitud de contratación
              {esPlanInteclok(codigo) ? ` del Plan ${planInteclok(codigo).nombre}` : ''}.
              Inteclok dará seguimiento al correo que capturaste.
            </p>
            <Link href="/landing" className="mt-6 inline-block text-sm font-semibold text-[#38bdf8]">
              Volver al inicio
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-semibold text-white">Contratar Plan {elegido.nombre}</h1>
            <div className="mt-8">
              <FormularioContratacion
                key={`${quote.plan}-${quote.empleados}-${quote.relojes}-${quote.activaciones}-${quote.compraPedido ? '1' : '0'}-${serializarEquipos(equipos.lineas)}-${envio.subtotal}-${versionPrecios}`}
                quote={{
                  ...quote,
                  minEmpleados: precio.minEmpleados,
                  descuentos: {
                    desde5: precio.descuentoDesde5,
                    desde10: precio.descuentoDesde10,
                    desde25: precio.descuentoDesde25,
                    desde50: precio.descuentoDesde50,
                    desde100: precio.descuentoDesde100,
                  },
                }}
                equipos={equipos}
                envio={envio}
                versionPrecios={versionPrecios}
                nombre={elegido.nombre}
                descripcion={elegido.descripcion}
                incluye={[...elegido.incluye]}
              />
            </div>
            <div className="mx-auto mt-10 max-w-2xl space-y-2 text-center text-sm leading-6 text-slate-400">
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
          </>
        )}
      </main>
    </div>
  );
}
