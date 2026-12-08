import {
  inteclokPricing,
  planInteclok,
  type CodigoPlanInteclok,
} from '@/config/inteclokPricing';

export type DescuentosEmpleados = {
  desde5: number;
  desde10: number;
  desde25: number;
  desde50: number;
  desde100: number;
};

export type Cotizacion = {
  plan: CodigoPlanInteclok;
  empleados: number;
  relojes: number;
  /** Relojes que ya son del cliente. Pagan activación aunque haya compra sobre pedido. */
  activaciones: number;
  compraPedido: boolean;
  /** Unitario de lista (sin descuento). */
  precioLista: number;
  /** % aplicado según escalón 10 / 50 / 100. */
  descuentoPct: number;
  /** Unitario cobrado tras el descuento. */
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

/** Licencias en múltiplos del paso (5, 10, 15…), sin tope. */
export function normalizarEmpleados(valor: number, min: number, paso = inteclokPricing.empleadosCotizador.paso) {
  if (!Number.isFinite(valor)) return min;
  const piso = Math.max(1, Math.trunc(min));
  const salto = Math.max(1, Math.trunc(paso));
  const redondeado = Math.round(valor / salto) * salto;
  return Math.max(piso, redondeado);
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

/** % de descuento por volumen del plan: 5 / 10 / 25 / 50 / 100 (activos e inactivos). */
export function descuentoPorEmpleados(empleados: number, descuentos?: DescuentosEmpleados) {
  const desde5 = Math.min(100, Math.max(0, descuentos?.desde5 ?? 0));
  const desde10 = Math.min(100, Math.max(0, descuentos?.desde10 ?? 0));
  const desde25 = Math.min(100, Math.max(0, descuentos?.desde25 ?? inteclokPricing.descuentoDesde25Pct));
  const desde50 = Math.min(100, Math.max(0, descuentos?.desde50 ?? inteclokPricing.descuentoDesde50Pct));
  const desde100 = Math.min(100, Math.max(0, descuentos?.desde100 ?? inteclokPricing.descuentoDesde100Pct));
  if (empleados >= 100) return desde100;
  if (empleados >= 50) return desde50;
  if (empleados >= 25) return desde25;
  if (empleados >= 10) return desde10;
  if (empleados >= 5) return desde5;
  return 0;
}

export function precioUnitarioConDescuento(precioLista: number, descuentoPct: number) {
  if (!Number.isFinite(precioLista) || precioLista < 0) return 0;
  const pct = Math.min(100, Math.max(0, descuentoPct));
  const listaC = aCentavos(precioLista);
  const descC = Math.round(listaC * (pct / 100));
  return desdeCentavos(listaC - descC);
}

/** Mensual SaaS e inversión inicial de relojes, por separado. */
export function cotizar(entrada: {
  plan: CodigoPlanInteclok;
  empleados: number;
  relojes: number;
  /** Relojes que ya son del cliente y llevan activación. */
  activaciones?: number;
  compraPedido?: boolean;
  /** Unitario de lista del catálogo. Si no viene, se usa el respaldo del config. */
  precioPorEmpleado?: number;
  /** Mínimo de empleados del plan. Por defecto el del cotizador. */
  minEmpleados?: number;
  descuentos?: DescuentosEmpleados;
}): Cotizacion {
  const { empleadosCotizador, relojesCotizador, relojesAdms } = inteclokPricing;
  const minEmpleados =
    entrada.minEmpleados != null && Number.isInteger(entrada.minEmpleados) && entrada.minEmpleados > 0
      ? entrada.minEmpleados
      : empleadosCotizador.min;
  const empleados = normalizarEmpleados(entrada.empleados, minEmpleados, empleadosCotizador.paso);
  const relojes = enteroEnRango(entrada.relojes, relojesCotizador.min, relojesCotizador.max);
  const activaciones = enteroEnRango(entrada.activaciones ?? 0, 0, relojesCotizador.max);
  const compraPedido = Boolean(entrada.compraPedido);
  const recibido = entrada.precioPorEmpleado;
  const precioLista =
    recibido != null && Number.isFinite(recibido) && recibido >= 0
      ? recibido
      : planInteclok(entrada.plan).precioPorEmpleadoMxn;
  const descuentoPct = descuentoPorEmpleados(empleados, entrada.descuentos);
  const precioPorEmpleado = precioUnitarioConDescuento(precioLista, descuentoPct);

  const subtotalMensualC = aCentavos(precioPorEmpleado) * empleados;
  const ivaMensualC = ivaDe(subtotalMensualC);

  const paganActivacion = compraPedido ? activaciones : Math.max(relojes, activaciones);
  const subtotalAdmsC = aCentavos(relojesAdms.precioActivacionMxn) * paganActivacion;
  const ivaAdmsC = ivaDe(subtotalAdmsC);

  return {
    plan: entrada.plan,
    empleados,
    relojes,
    activaciones,
    compraPedido,
    precioLista,
    descuentoPct,
    precioPorEmpleado,
    subtotalMensual: desdeCentavos(subtotalMensualC),
    ivaMensual: desdeCentavos(ivaMensualC),
    totalMensual: desdeCentavos(subtotalMensualC + ivaMensualC),
    subtotalAdms: desdeCentavos(subtotalAdmsC),
    ivaAdms: desdeCentavos(ivaAdmsC),
    totalAdms: desdeCentavos(subtotalAdmsC + ivaAdmsC),
  };
}

export type LineaEquipo = {
  id: string;
  modelo: string;
  cantidad: number;
  precio: number;
};

export type EquiposCotizados = {
  lineas: Array<LineaEquipo & { subtotal: number }>;
  subtotal: number;
  iva: number;
  total: number;
};

/** Precio de equipos del inventario, aparte de la activación ADMS. */
export function cotizarEquipos(equipos: LineaEquipo[]): EquiposCotizados {
  const lineas = equipos.flatMap((equipo) => {
    if (!Number.isInteger(equipo.cantidad) || equipo.cantidad < 1) return [];
    if (!Number.isFinite(equipo.precio) || equipo.precio < 0) return [];
    return [{ ...equipo, subtotal: desdeCentavos(aCentavos(equipo.precio) * equipo.cantidad) }];
  });
  const subtotalC = lineas.reduce((suma, linea) => suma + aCentavos(linea.precio) * linea.cantidad, 0);
  const ivaC = ivaDe(subtotalC);
  return {
    lineas,
    subtotal: desdeCentavos(subtotalC),
    iva: desdeCentavos(ivaC),
    total: desdeCentavos(subtotalC + ivaC),
  };
}

export function etiquetaImpuestos() {
  return `Impuestos ${Math.round(inteclokPricing.ivaTasa * 100)}%`;
}

/** Envío de $250 si hay al menos un dispositivo comprado a Inteclok. */
export function cotizarEnvioSiCompra(entrada: { equipos: number; relojesSobrePedido: number }) {
  const compra = entrada.equipos > 0 || entrada.relojesSobrePedido > 0;
  return cotizarEnvio(compra ? inteclokPricing.relojesAdms.envioMxn : 0);
}

/** Envío de equipos, con el mismo IVA que el resto de la cotización. */
export function cotizarEnvio(pesos: number) {
  if (!Number.isFinite(pesos) || pesos <= 0) return { subtotal: 0, iva: 0, total: 0 };
  const subtotalC = aCentavos(Math.min(pesos, 999_999.99));
  const ivaC = ivaDe(subtotalC);
  return {
    subtotal: desdeCentavos(subtotalC),
    iva: desdeCentavos(ivaC),
    total: desdeCentavos(subtotalC + ivaC),
  };
}

export function serializarEquipos(lineas: { id: string; cantidad: number }[]) {
  return lineas
    .filter((linea) => linea.cantidad > 0)
    .map((linea) => `${linea.id}:${linea.cantidad}`)
    .join(',');
}
