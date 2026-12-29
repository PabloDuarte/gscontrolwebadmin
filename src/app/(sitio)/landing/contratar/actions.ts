'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  CODIGO_CONTRATO_EMPRESARIAL,
  inteclokPricing,
} from '@/config/inteclokPricing';
import { darDeBaja, leerToken, reponerApartado } from '@/lib/apartados';
import { equiposDeParam } from '@/lib/equiposCotizacion';
import { enviarCorreo } from '@/lib/correo';
import { formatearTelefono, normalizarRfc, validarTelefonoPartes } from '@/lib/empresa';
import { mismaVersionLanding, versionPreciosLanding } from '@/lib/landingVersion';
import { preciosPorEmpleadoLanding } from '@/lib/preciosLanding';

const AVISO = 'pablo.duarte@intecontrol.com';
const CONCEPTO = 'Solicitud de cotización';
const { min: minEmpleadosBase, paso: pasoEmpleados } = inteclokPricing.empleadosCotizador;
const contrato = inteclokPricing.contratoEmpresarial;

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
  plan: z.literal(CODIGO_CONTRATO_EMPRESARIAL),
  empleados: z.coerce
    .number()
    .int('Empleados a contratar debe ser un entero')
    .min(minEmpleadosBase, `Indica al menos ${minEmpleadosBase} empleados`)
    .refine((n) => n % pasoEmpleados === 0, `Las licencias van de ${pasoEmpleados} en ${pasoEmpleados}`),
  relojes: z.coerce.number().int(),
  mios: z.coerce.number().int().min(0).max(30).optional().default(0),
  compra: z.enum(['0', '1']),
  equipos: z.string().max(2000).optional().default(''),
  v: z.string().trim().min(1, 'Vuelve a cotizar: el esquema de la solicitud cambió'),
  pago: z.enum(['tarjeta', 'clabe']).optional().default('clabe'),
});

function textoOGuion(valor: string) {
  const limpio = valor.trim();
  return limpio || '—';
}

function enteroEnRango(valor: number, min: number, max: number) {
  if (!Number.isInteger(valor)) return min;
  return Math.min(max, Math.max(min, valor));
}

export async function solicitarContratacion(
  _previo: { error: string } | null,
  datos: FormData,
): Promise<{ error: string } | null> {
  if (String(datos.get('sitio') ?? '').trim()) {
    redirect('/landing/contratar?enviada=1');
  }

  if (datos.get('politicas') !== 'on' || datos.get('contrato') !== 'on') {
    return { error: 'Acepta las políticas de uso y el Contrato Empresarial.' };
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
    mios: datos.get('mios') ?? '0',
    compra: datos.get('compra'),
    equipos: datos.get('equipos') ?? '',
    v: datos.get('v') ?? '',
    pago: datos.get('pago') ?? 'clabe',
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
  const versionActual = versionPreciosLanding(precios);
  if (!mismaVersionLanding(valores.v, versionActual)) {
    return {
      error: 'El esquema de la solicitud se actualizó. Vuelve al cotizador e inicia de nuevo.',
    };
  }

  const { relojesCotizador } = inteclokPricing;
  const relojes = enteroEnRango(valores.relojes, relojesCotizador.min, relojesCotizador.max);
  const activaciones = enteroEnRango(valores.mios, 0, relojesCotizador.max);
  const compraPedido = valores.compra === '1';
  const equipos = await equiposDeParam(valores.equipos);
  const telefono = formatearTelefono({
    pais: valores.telefonoPais,
    area: valores.telefonoArea,
    numero: valores.telefonoNumero,
  });

  const asunto = `${CONCEPTO} · ${valores.nombreComercial}`;
  const texto = [
    CONCEPTO,
    `Empresa: ${valores.nombreComercial}`,
    `Versión esquema: ${versionActual}`,
    `Oferta: ${contrato.nombre}`,
    contrato.descripcion,
    '',
    'Incluye:',
    ...contrato.incluye.map((item) => `· ${item}`),
    '',
    'Solicitud',
    `Empleados a contratar: ${valores.empleados}`,
    `Dispositivos ADMS o tabletas: ${relojes}`,
    `Dispositivos propios: ${activaciones}`,
    `Equipos: ${compraPedido ? 'compra sobre pedido' : 'propios del cliente'}`,
    ...(equipos.lineas.length > 0
      ? [
          '',
          'Equipos apartados',
          ...equipos.lineas.map((linea) => `· ${linea.modelo} × ${linea.cantidad}`),
        ]
      : []),
    '',
    'El monto del servicio se define en el Contrato Empresarial. Esta solicitud no publica precios.',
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
    'El cliente aceptó las políticas de uso y solicitar el Contrato Empresarial.',
  ].join('\n');

  const token = await leerToken();
  if (equipos.lineas.length > 0 && !token) {
    return { error: 'El apartado venció. Vuelve a cotizar los equipos.' };
  }
  const baja =
    token && equipos.lineas.length > 0
      ? await darDeBaja(
          token,
          equipos.lineas.map((linea) => ({ id: linea.id, cantidad: linea.cantidad })),
        )
      : { ok: true as const, lineas: [] as { id: string; cantidad: number }[] };
  if (!baja.ok) return { error: baja.error };

  try {
    await enviarCorreo(AVISO, asunto, texto);
  } catch {
    if (token && baja.lineas.length > 0) await reponerApartado(token, baja.lineas);
    return { error: 'No se pudo enviar la solicitud. Inténtalo de nuevo en unos minutos.' };
  }

  redirect(`/landing/contratar?enviada=1&plan=${CODIGO_CONTRATO_EMPRESARIAL}`);
}
