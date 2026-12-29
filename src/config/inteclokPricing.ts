/** Copy comercial, IVA y activación ADMS. El precio por empleado de la landing sale de `planes`. */

export const CODIGOS_PLAN_INTECLOK = ['esencial', 'pro'] as const;
export type CodigoPlanInteclok = (typeof CODIGOS_PLAN_INTECLOK)[number];

export type PlanInteclok = {
  codigo: CodigoPlanInteclok;
  nombre: string;
  subtitulo: string;
  descripcion: string;
  precioPorEmpleadoMxn: number;
  popular: boolean;
  asistenteIa: 'opencode-byok';
  incluye: string[];
};

export type FilaComparativa = {
  id: string;
  etiqueta: string;
  esencial: boolean;
  pro: boolean;
};

export const inteclokPricing = {
  moneda: 'MXN' as const,
  ivaTasa: 0.16,
  /** Licencias de 5 en 5 (5, 10, 15…) sin tope. El slider solo usa un techo visual. */
  empleadosCotizador: { min: 5, paso: 5, inicial: 10, sliderMax: 100 },
  /** Respaldo si el plan no trae descuentos. */
  descuentoDesde25Pct: 15,
  descuentoDesde50Pct: 20,
  descuentoDesde100Pct: 25,
  escalonesEmpleados: [
    { desde: 5, etiqueta: 'Desde 5' },
    { desde: 10, etiqueta: 'Desde 10' },
    { desde: 25, etiqueta: 'Desde 25' },
    { desde: 50, etiqueta: 'Desde 50' },
    { desde: 100, etiqueta: 'Desde 100' },
  ] as const,
  relojesCotizador: { min: 0, max: 30, inicial: 0 },
  planes: {
    esencial: {
      codigo: 'esencial',
      nombre: 'Esencial',
      subtitulo: 'Bitácora digital',
      descripcion:
        'Checadas en la aplicación para dispositivos móviles, bitácora y exportación. El precio es por empleado, por mes, más impuestos.',
      precioPorEmpleadoMxn: 19,
      popular: true,
      asistenteIa: 'opencode-byok',
      incluye: [
        'Aplicación para dispositivos móviles con GPS, geocercas y selfie',
        'Registros sin internet en el móvil; se guardan y se envían al volver la señal',
        'Bitácora cruda',
        'Registro digital y resguardo de la información',
        'Exportación CSV y Excel',
        'Tu Servicio de IA vía BYOK para consultas y tablas',
        'Tabletas de registro: cuentan como dispositivo ADMS y llevan activación',
        'Compatible con relojes físicos Push / ADMS',
      ],
    },
    pro: {
      codigo: 'pro',
      nombre: 'Pro',
      subtitulo: 'Asistencia y prenómina',
      descripcion:
        'Todo Esencial, más turnos, vacaciones y prenómina LFT lista para el sistema de nómina.',
      precioPorEmpleadoMxn: 42,
      popular: false,
      asistenteIa: 'opencode-byok',
      incluye: [
        'Todo el Plan Esencial',
        'Tabletas de registro: cuentan como dispositivo ADMS y llevan activación',
        'Turnos, horarios, permisos con goce y sin goce de sueldo, y control de vacaciones',
        'Posibilidad de marcaje en eventos',
        'Prenómina LFT: retardos, faltas, tolerancias y horas extra dobles o triples',
        'Layouts para CONTPAQi Nóminas, Aspel NOI y Nominax',
        'Tu Servicio de IA vía BYOK para análisis de incidencias y reportes',
      ],
    },
  } satisfies Record<CodigoPlanInteclok, PlanInteclok>,
  comparativa: [
    {
      id: 'movil',
      etiqueta: 'Aplicación para dispositivos móviles (GPS, geocercas, selfie)',
      esencial: true,
      pro: true,
    },
    {
      id: 'sin-internet',
      etiqueta: 'Registros sin internet en el móvil; se envían al volver la señal',
      esencial: true,
      pro: true,
    },
    { id: 'bitacora', etiqueta: 'Bitácora y exportación CSV/Excel', esencial: true, pro: true },
    {
      id: 'ia',
      etiqueta: 'Servicio de IA vía BYOK',
      esencial: true,
      pro: true,
    },
    { id: 'adms', etiqueta: 'Compatible con relojes Push / ADMS', esencial: true, pro: true },
    {
      id: 'tableta',
      etiqueta: 'Tabletas de registro (cuentan como dispositivo ADMS, con activación)',
      esencial: true,
      pro: true,
    },
    {
      id: 'turnos',
      etiqueta: 'Turnos, horarios, permisos con goce y sin goce de sueldo, y control de vacaciones',
      esencial: false,
      pro: true,
    },
    {
      id: 'marcaje-eventos',
      etiqueta: 'Marcaje en eventos',
      esencial: false,
      pro: true,
    },
    {
      id: 'prenomina',
      etiqueta: 'Prenómina LFT (retardos, faltas, tolerancias, horas extra)',
      esencial: false,
      pro: true,
    },
    {
      id: 'layouts',
      etiqueta: 'Layouts CONTPAQi Nóminas, Aspel NOI y Nominax',
      esencial: false,
      pro: true,
    },
    {
      id: 'ia-incidencias',
      etiqueta: 'Servicio de IA vía BYOK para incidencias y reportes',
      esencial: false,
      pro: true,
    },
  ] satisfies FilaComparativa[],
  relojesAdms: {
    /** Cargo único por activar un reloj que ya es del cliente. No entra al mensual. */
    precioActivacionMxn: 2500,
    activacionGratisSiCompraPedido: true,
    /** Margen sobre equipo comprado a Inteclok. 0 = sin margen publicado. */
    margenCompraPedido: 0,
    /** Un solo cargo si la cotización incluye al menos un dispositivo comprado a Inteclok. */
    envioMxn: 250,
  },
  byok:
    'Cada empresa trae su propia licencia (BYOK) del Servicio de IA y paga el consumo de tokens directo, sin sobreprecio.',
  /** Oferta pública del landing: cotización por contrato, sin precio SaaS. */
  contratoEmpresarial: {
    codigo: 'contrato-empresarial',
    nombre: 'Contrato Empresarial',
    subtitulo: 'Póliza de servicios',
    descripcion:
      'Póliza de servicios, semestral o anual. El monto es el del contrato, no un precio por empleado. No se cobra por cargos automáticos: se factura directo a la empresa y se envía al correo de contacto. El software es gratuito; solo se cobra por el almacenamiento y el soporte. ¡Solicita ya tu cotización!',
    visibleEnLanding: true,
    incluye: [
      'Aplicación para dispositivos móviles con GPS, geocercas y selfie',
      'Registros sin internet en el móvil; se guardan y se envían al volver la señal',
      'Bitácora, resguardo de la información y exportación CSV/Excel',
      'Compatible con relojes físicos Push / ADMS y tabletas de registro',
      'Tu Servicio de IA vía BYOK para consultas y reportes',
    ],
  },
} as const;

export const CODIGO_CONTRATO_EMPRESARIAL = inteclokPricing.contratoEmpresarial.codigo;
export type CodigoSolicitudLanding = typeof CODIGO_CONTRATO_EMPRESARIAL;

export function esContratoEmpresarial(codigo: string): codigo is CodigoSolicitudLanding {
  return codigo === CODIGO_CONTRATO_EMPRESARIAL;
}

export function esPlanInteclok(codigo: string): codigo is CodigoPlanInteclok {
  return (CODIGOS_PLAN_INTECLOK as readonly string[]).includes(codigo);
}

export function planInteclok(codigo: CodigoPlanInteclok): PlanInteclok {
  return inteclokPricing.planes[codigo];
}

/** Plan con `popular: true` (insignia «Más popular»). Si ninguno, el primero del catálogo. */
export function planPopular(): PlanInteclok {
  for (const codigo of CODIGOS_PLAN_INTECLOK) {
    const plan = planInteclok(codigo);
    if (plan.popular) return plan;
  }
  return planInteclok(CODIGOS_PLAN_INTECLOK[0]);
}
