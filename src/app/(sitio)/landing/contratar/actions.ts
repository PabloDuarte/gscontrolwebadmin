'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { inteclokPricing, planInteclok } from '@/config/inteclokPricing';
import { cotizar, formatearPesos } from '@/lib/cotizacion';
import { enviarCorreo } from '@/lib/correo';
import { formatearTelefono, normalizarRfc, validarTelefonoPartes } from '@/lib/empresa';
import { preciosPorEmpleadoLanding } from '@/lib/preciosLanding';

const AVISO = 'pablo.duarte@intecontrol.com';
const ASUNTO = 'Solicitud de CONTRATACION';
const { min: minEmpleados, max: maxEmpleados } = inteclokPricing.empleadosCotizador;

const esquema = z.object({
  nombreComercial: z
    .string()
    .trim()
    .min(2, 'El nombre comercial es obligatorio')
    .max(150)
    .transform((v) => v.toUpperCase()),
  razonSocial: z
    .string()
    .trim()
    .max(200)
    .transform((v) => v.toUpperCase()),
  rfc: z
    .string()
    .trim()
    .min(12, 'RFC o ID fiscal requerido')
    .max(13, 'Máximo 13 caracteres')
    .transform(normalizarRfc)
    .refine((v) => /^[A-Z0-9Ñ&]{8,13}$/.test(v), 'RFC / ID fiscal no válido'),
  contactoNombre: z.string().trim().max(150),
  contactoEmail: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === '' || z.email().safeParse(v).success, 'Correo no válido'),
  telefonoPais: z.string().trim().max(3),
  telefonoArea: z.string().trim().max(4),
  telefonoNumero: z.string().trim().max(12),
  regimenFiscal: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{3}$/.test(v), 'Régimen fiscal de 3 dígitos'),
  usoCfdi: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || /^[A-Z0-9]{3,4}$/.test(v), 'Uso CFDI no válido'),
  codigoPostal: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{5}$/.test(v), 'Código postal de 5 dígitos'),
  plan: z.enum(['esencial', 'pro']),
  empleados: z.coerce
    .number()
    .int('Empleados a contratar debe ser un entero')
    .min(minEmpleados, 'Indica al menos 1 empleado')
    .max(maxEmpleados, `Máximo ${maxEmpleados} empleados`),
  relojes: z.coerce.number().int(),
  compra: z.enum(['0', '1']),
  pago: z.enum(['tarjeta', 'clabe']),
});

const COBRO = {
  tarjeta: 'Cargo automático con tarjeta',
  clabe: 'Depósitos por CLABE',
} as const;

function textoOGuion(valor: string) {
  const limpio = valor.trim();
  return limpio || '—';
}

export async function solicitarContratacion(
  _previo: { error: string } | null,
  datos: FormData,
): Promise<{ error: string } | null> {
  if (String(datos.get('sitio') ?? '').trim()) {
    redirect('/landing/contratar?enviada=1');
  }

  if (datos.get('politicas') !== 'on' || datos.get('precios') !== 'on' || datos.get('contrato') !== 'on') {
    return { error: 'Acepta las políticas de uso, los precios y el contrato.' };
  }

  const leido = esquema.safeParse({
    nombreComercial: datos.get('nombreComercial'),
    razonSocial: datos.get('razonSocial') ?? '',
    rfc: datos.get('rfc'),
    contactoNombre: datos.get('contactoNombre') ?? '',
    contactoEmail: datos.get('contactoEmail') ?? '',
    telefonoPais: datos.get('telefonoPais') ?? '',
    telefonoArea: datos.get('telefonoArea') ?? '',
    telefonoNumero: datos.get('telefonoNumero') ?? '',
    regimenFiscal: datos.get('regimenFiscal') ?? '',
    usoCfdi: datos.get('usoCfdi') ?? '',
    codigoPostal: datos.get('codigoPostal') ?? '',
    plan: datos.get('plan'),
    empleados: datos.get('empleados'),
    relojes: datos.get('relojes'),
    compra: datos.get('compra'),
    pago: datos.get('pago'),
  });
  if (!leido.success) {
    return { error: leido.error.issues[0]?.message ?? 'Revisa los datos de la empresa.' };
  }

  const valores = leido.data;
  const erroresTel = validarTelefonoPartes({
    pais: valores.telefonoPais,
    area: valores.telefonoArea,
    numero: valores.telefonoNumero,
  });
  if (erroresTel) {
    return { error: 'Revisa el teléfono (país, área y número) o déjalo vacío.' };
  }

  const precios = await preciosPorEmpleadoLanding();
  const quote = cotizar({
    plan: valores.plan,
    empleados: valores.empleados,
    relojes: valores.relojes,
    compraPedido: valores.compra === '1',
    precioPorEmpleado: precios[valores.plan],
  });
  const plan = planInteclok(quote.plan);
  const dinero = (valor: number) => formatearPesos(valor);
  const telefono = formatearTelefono({
    pais: valores.telefonoPais,
    area: valores.telefonoArea,
    numero: valores.telefonoNumero,
  });

  const texto = [
    'Solicitud de CONTRATACION',
    `Plan: ${plan.nombre}`,
    plan.descripcion,
    '',
    'Incluye:',
    ...plan.incluye.map((item) => `· ${item}`),
    '',
    'Cotización',
    `Empleados a contratar: ${valores.empleados}`,
    `Precio: ${dinero(quote.precioPorEmpleado)} por empleado, por mes, más impuestos`,
    `Subtotal mensual: ${dinero(quote.subtotalMensual)}`,
    `Impuestos: ${dinero(quote.ivaMensual)}`,
    `Total mensual: ${dinero(quote.totalMensual)}`,
    '',
    `Relojes y tabletas ADMS: ${quote.relojes} · ${quote.compraPedido ? 'compra sobre pedido' : 'equipo propio'}`,
    `Subtotal inicial: ${dinero(quote.subtotalAdms)}`,
    `Impuestos: ${dinero(quote.ivaAdms)}`,
    `Total inicial: ${dinero(quote.totalAdms)}`,
    'La activación de relojes y tabletas no se suma a la mensualidad.',
    '',
    `Forma de cobro: ${COBRO[valores.pago]}`,
    '',
    'Datos para el alta de la empresa',
    `Nombre comercial: ${valores.nombreComercial}`,
    `Razón social: ${textoOGuion(valores.razonSocial)}`,
    `RFC: ${valores.rfc}`,
    `Contacto: ${textoOGuion(valores.contactoNombre)}`,
    `Correo: ${textoOGuion(valores.contactoEmail)}`,
    `Teléfono país: ${textoOGuion(valores.telefonoPais)}`,
    `Teléfono área: ${textoOGuion(valores.telefonoArea)}`,
    `Teléfono número: ${textoOGuion(valores.telefonoNumero)}`,
    `Teléfono: ${telefono ?? '—'}`,
    `Régimen fiscal: ${textoOGuion(valores.regimenFiscal)}`,
    `Uso CFDI: ${textoOGuion(valores.usoCfdi)}`,
    `Código postal: ${textoOGuion(valores.codigoPostal)}`,
    '',
    'El cliente aceptó las políticas de uso, los precios de esta cotización y el contrato del plan.',
  ].join('\n');

  try {
    await enviarCorreo(AVISO, `${ASUNTO} · ${plan.nombre}`, texto);
  } catch {
    return { error: 'No se pudo enviar la solicitud. Inténtalo de nuevo en unos minutos.' };
  }

  redirect(`/landing/contratar?enviada=1&plan=${quote.plan}`);
}
