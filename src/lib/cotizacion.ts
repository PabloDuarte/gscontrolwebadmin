import {
  inteclokPricing,
  planInteclok,
  type CodigoPlanInteclok,
} from '@/config/inteclokPricing';

export type Cotizacion = {
  plan: CodigoPlanInteclok;
  empleados: number;
  relojes: number;
  compraPedido: boolean;
  precioPorEmpleado: number;
  subtotalMensual: number;
  ivaMensual: number;
  totalMensual: number;
  subtotalAdms: number;
  ivaAdms: number;
  totalAdms: number;
};

function aCentavos(pesos: number) {
  return Math.round(pesos * 100);
}

function desdeCentavos(centavos: number) {
  return centavos / 100;
}

function ivaDe(centavos: number) {
  return Math.round(centavos * inteclokPricing.ivaTasa);
}

function enteroEnRango(valor: number, min: number, max: number) {
  if (!Number.isInteger(valor)) return min;
  return Math.min(max, Math.max(min, valor));
}

/** Pesos MXN sin Intl, para que servidor y navegador pinten el mismo texto. */
export function formatearPesos(valor: number, decimales = 2) {
  const negativo = valor < 0;
  const fijo = Math.abs(valor).toFixed(decimales);
  const [entero, frac] = fijo.split('.');
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const cuerpo = decimales > 0 ? `${miles}.${frac}` : miles;
  return `${negativo ? '-' : ''}$${cuerpo}`;
}

/** Mensual SaaS e inversión inicial de relojes, por separado. */
export function cotizar(entrada: {
  plan: CodigoPlanInteclok;
  empleados: number;
  relojes: number;
  compraPedido?: boolean;
  /** Unitario del catálogo. Si no viene, se usa el respaldo del config. */
  precioPorEmpleado?: number;
}): Cotizacion {
  const { empleadosCotizador, relojesCotizador, relojesAdms } = inteclokPricing;
  const empleados = enteroEnRango(entrada.empleados, empleadosCotizador.min, empleadosCotizador.max);
  const relojes = enteroEnRango(entrada.relojes, relojesCotizador.min, relojesCotizador.max);
  const compraPedido = Boolean(entrada.compraPedido);
  const recibido = entrada.precioPorEmpleado;
  const precioPorEmpleado =
    recibido != null && Number.isFinite(recibido) && recibido >= 0
      ? recibido
      : planInteclok(entrada.plan).precioPorEmpleadoMxn;

  const subtotalMensualC = aCentavos(precioPorEmpleado) * empleados;
  const ivaMensualC = ivaDe(subtotalMensualC);

  const activacionUnitaria =
    compraPedido && relojesAdms.activacionGratisSiCompraPedido ? 0 : relojesAdms.precioActivacionMxn;
  const subtotalAdmsC = aCentavos(activacionUnitaria) * relojes;
  const ivaAdmsC = ivaDe(subtotalAdmsC);

  return {
    plan: entrada.plan,
    empleados,
    relojes,
    compraPedido,
    precioPorEmpleado,
    subtotalMensual: desdeCentavos(subtotalMensualC),
    ivaMensual: desdeCentavos(ivaMensualC),
    totalMensual: desdeCentavos(subtotalMensualC + ivaMensualC),
    subtotalAdms: desdeCentavos(subtotalAdmsC),
    ivaAdms: desdeCentavos(ivaAdmsC),
    totalAdms: desdeCentavos(subtotalAdmsC + ivaAdmsC),
  };
}
