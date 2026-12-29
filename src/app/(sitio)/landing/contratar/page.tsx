import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  CODIGO_CONTRATO_EMPRESARIAL,
  esContratoEmpresarial,
  inteclokPricing,
} from '@/config/inteclokPricing';
import { normalizarEmpleados, serializarEquipos } from '@/lib/cotizacion';
import { equiposDeParam } from '@/lib/equiposCotizacion';
import { mismaVersionLanding, versionPreciosLanding } from '@/lib/landingVersion';
import { preciosPorEmpleadoLanding } from '@/lib/preciosLanding';
import { FormularioContratacion } from './formulario';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Solicitar cotización Inteclok®',
};

function enteroEnRango(valor: number, min: number, max: number) {
  if (!Number.isInteger(valor)) return min;
  return Math.min(max, Math.max(min, valor));
}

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
  if (params.enviada !== '1' && !esContratoEmpresarial(codigo)) {
    redirect('/landing#cotizador');
  }

  const { empleadosCotizador, relojesCotizador, contratoEmpresarial } = inteclokPricing;
  const empleados = normalizarEmpleados(Number(params.empleados), empleadosCotizador.min);
  const relojes = enteroEnRango(Number(params.relojes), relojesCotizador.min, relojesCotizador.max);
  const activaciones = enteroEnRango(Number(params.mios), 0, relojesCotizador.max);
  const compraPedido = params.compra === '1';
  const equipos = await equiposDeParam(params.equipos);

  return (
    <div className="min-h-screen bg-[#0b1020] text-slate-100">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/landing" className="inline-flex items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/inteclok-logo-dark.png" alt="Inteclok" className="h-8 w-auto" />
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
              Recibimos la solicitud de cotización del Contrato Empresarial. Inteclok dará seguimiento al
              correo que capturaste. El monto se define en el contrato.
            </p>
            <Link href="/landing" className="mt-6 inline-block text-sm font-semibold text-[#38bdf8]">
              Volver al inicio
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-semibold text-white">Solicitar cotización</h1>
            <p className="mt-3 text-slate-300">
              {contratoEmpresarial.nombre}. El monto se define en el contrato; esta solicitud no publica
              precios.
            </p>
            <div className="mt-8">
              <FormularioContratacion
                key={`${CODIGO_CONTRATO_EMPRESARIAL}-${empleados}-${relojes}-${activaciones}-${compraPedido ? '1' : '0'}-${serializarEquipos(equipos.lineas)}-${versionPrecios}`}
                solicitud={{
                  plan: CODIGO_CONTRATO_EMPRESARIAL,
                  empleados,
                  relojes,
                  activaciones,
                  compraPedido,
                }}
                equipos={equipos}
                versionPrecios={versionPrecios}
                nombre={contratoEmpresarial.nombre}
                descripcion={contratoEmpresarial.descripcion}
                incluye={[...contratoEmpresarial.incluye]}
              />
            </div>
            <div className="mx-auto mt-10 max-w-2xl space-y-2 text-center text-sm leading-6 text-slate-400">
              <p className="font-semibold text-slate-300">Términos y condiciones</p>
              <p>
                Inteclok® confirma la cotización y el contrato después de la solicitud. Inteclok® se reserva
                el derecho de cambiar alcances, condiciones y esta oferta.
              </p>
              <p>
                El cumplimiento de la LFT es responsabilidad de la empresa contratante. Inteclok® brinda lo necesario para cumplirla. El Contrato Empresarial cubre el registro digital, el resguardo de la información y, según el alcance firmado, la prenómina.
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
