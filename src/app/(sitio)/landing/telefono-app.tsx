function Boton({
  color,
  etiqueta,
  icono,
}: {
  color: string;
  etiqueta: string;
  icono: 'entrada' | 'salida' | 'receso' | 'regreso';
}) {
  return (
    <div className={`flex h-16 flex-col items-center justify-center rounded-2xl text-white ${color}`}>
      <Icono tipo={icono} />
      <span className="mt-1 text-[10px] font-bold tracking-wide">{etiqueta}</span>
    </div>
  );
}

function Icono({ tipo }: { tipo: 'entrada' | 'salida' | 'receso' | 'regreso' }) {
  if (tipo === 'receso') {
    return (
      <svg viewBox="0 0 24 24" className="size-4 fill-white" aria-hidden>
        <path d="M6 8h12v2a5 5 0 0 1-4 4.9V17h2v2H8v-2h2v-2.1A5 5 0 0 1 6 10V8zm2 2v.2A3 3 0 0 0 11 13h2a3 3 0 0 0 3-2.8V10H8z" />
      </svg>
    );
  }
  const vuelta = tipo === 'salida' || tipo === 'regreso';
  return (
    <svg viewBox="0 0 24 24" className={`size-4 fill-none stroke-white stroke-2 ${vuelta ? '-scale-x-100' : ''}`} aria-hidden>
      <path d="M5 12h11M13 7l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TelefonoApp() {
  return (
    <div className="mx-auto w-[280px] shrink-0 rounded-[2.4rem] border border-white/15 bg-black p-2 shadow-2xl shadow-black/40">
      <div className="overflow-hidden rounded-[2rem] bg-[#121214] text-white">
        <div className="flex items-center justify-between px-5 pt-3 text-[10px] text-white/80">
          <span>15:35</span>
          <span className="h-4 w-16 rounded-full bg-black" />
          <span>95</span>
        </div>
        <div className="flex items-start justify-between px-4 pt-2">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/inteclok-logo-dark.png"
              alt="Inteclok"
              className="h-5 w-auto object-contain object-left"
            />
            <p className="mt-1 text-[8px] uppercase tracking-wider text-white/50">
              Empresa de prueba SA de CV
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-white/70">10.0.42</p>
            <p className="text-[9px] text-emerald-400">Con conexión</p>
            <span className="mt-1 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[10px]">Cerrar</span>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3 px-4">
          <span className="flex size-12 items-center justify-center rounded-full bg-[#2b8cff]/20 text-sm font-semibold text-[#7cc4ff]">
            AL
          </span>
          <p className="text-2xl font-semibold leading-6">
            Ana
            <br />
            López
          </p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 px-4">
          <span className="rounded-full bg-[#2f80ff] py-2 text-center text-sm font-semibold">Asistencia</span>
          <span className="rounded-full bg-white/10 py-2 text-center text-sm text-white/80">Mis Eventos</span>
        </div>
        <div className="mx-4 mt-3 rounded-2xl bg-white/[0.04] px-3 py-2">
          <p className="text-[10px] text-white/45">Ubicación</p>
          <p className="text-sm font-semibold">Mexico Ave s/n</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 px-4">
          <Boton color="bg-[#22c55e]" etiqueta="ENTRADA" icono="entrada" />
          <Boton color="bg-[#ef4444]" etiqueta="SALIDA" icono="salida" />
          <Boton color="bg-[#f97316]" etiqueta="RECESO" icono="receso" />
          <Boton color="bg-[#eab308]" etiqueta="REGRESO" icono="regreso" />
        </div>
        <div className="mx-4 mt-3 rounded-2xl bg-white/[0.04] px-3 py-2">
          <p className="text-[10px] text-emerald-400">Última operación guardada</p>
          <p className="text-[13px] font-semibold leading-4">
            Salida Comedor - Mexico&nbsp;Ave&nbsp;s/n
          </p>
          <p className="text-[10px] text-white/45">06/12/2026 12:45</p>
          <p className="mt-2 text-[10px] text-white/45">En este equipo</p>
          <p className="text-sm font-semibold">0 pendientes</p>
        </div>
        <div className="mx-4 mb-4 mt-3 rounded-full bg-white/10 py-2 text-center text-xs text-white/80">
          Consultar mi historial
        </div>
      </div>
    </div>
  );
}
