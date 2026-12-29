'use server';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, desc, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/auth';
import { inteclokPricing } from '@/config/inteclokPricing';
import { db } from '@/lib/db/control';
import { empresas, invoicesCfdi, planes, suscripciones } from '@/lib/db/schema';
import { esUuidEmpresa } from '@/lib/consultas';
import { enviarCorreo } from '@/lib/correo';
import {
  ESTADOS_EMPRESA,
  ETIQUETA_PERIODICIDAD,
  MESES_POR_PERIODICIDAD,
  PERIODICIDADES,
  type Periodicidad,
} from '@/lib/dominio';
import { intentarTimbrar, MODOS_FACTURACION } from '@/lib/facturama';
import { parsearPrecioInput } from '@/lib/moneda-input';
import { formatearFecha, formatearMoneda } from '@/lib/utils';
import {
  formatearTelefono,
  normalizarRfc,
  validarTelefonoPartes,
} from '@/lib/empresa';
import { esSuscripcionVigente } from '@/lib/suscripciones';
import { cerrarSuscripcionesVencidas } from '@/lib/suscripciones-vencimiento';
import {
  leerLogoEmpresa,
  rutaLogoEmpresa,
  rutaLogoOscuroEmpresa,
  validarLogo,
} from '@/lib/uploads';

export type EstadoFormulario = {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
  /** Valores de texto del FormData para rehidratar el formulario tras un error. */
  valores?: Record<string, string>;
};

async function exigirSesion() {
  const sesion = await auth();
  if (!sesion?.user) throw new Error('Sesión no válida');
}

const uuid = z.string().uuid('Identificador no válido');

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const esquemaEmpresa = z.object({
  nombreComercial: z
    .string()
    .trim()
    .min(2, 'Requerido')
    .max(150)
    .transform((v) => v.toUpperCase()),
  razonSocial: opcional(200).transform((v) => (v ? v.toUpperCase() : null)),
  rfc: z
    .string()
    .trim()
    .min(12, 'RFC o ID fiscal requerido')
    .max(13, 'Máximo 13 caracteres')
    .transform(normalizarRfc)
    .refine((v) => /^[A-Z0-9Ñ&]{8,13}$/.test(v), 'RFC / ID fiscal no válido'),
  contactoNombre: opcional(150),
  contactoEmail: z
    .union([z.literal(''), z.email('Correo no válido')])
    .transform((v) => (v ? v : null)),
  estado: z.enum(ESTADOS_EMPRESA),
  fechaAlta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida'),
  notas: opcional(5000),
  regimenFiscal: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{3}$/.test(v), 'Régimen fiscal de 3 dígitos'),
  usoCfdi: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^[A-Z0-9]{3,4}$/.test(v), 'Uso CFDI no válido'),
  codigoPostal: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{5}$/.test(v), 'Código postal de 5 dígitos'),
  facturacionModo: z.enum(MODOS_FACTURACION),
});

function aplanarErrores(error: z.ZodError): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? 'general');
    salida[campo] ??= issue.message;
  }
  return salida;
}

function leer(datos: FormData) {
  const obj: Record<string, string> = {};
  for (const [clave, valor] of datos.entries()) {
    if (typeof valor === 'string') obj[clave] = valor;
  }
  return obj;
}

function conValores(
  crudo: Record<string, string>,
  parcial: Omit<EstadoFormulario, 'valores'>,
): EstadoFormulario {
  const { opencodeApiKey: _llave, quitarLlave: _quitar, ...resto } = crudo;
  return { ...parcial, valores: resto };
}

export async function guardarEmpresa(
  _previo: EstadoFormulario | undefined,
  datos: FormData,
): Promise<EstadoFormulario> {
  await exigirSesion();

  const crudo = leer(datos);
  const idCrudo = crudo.id?.trim();
  const id = idCrudo && esUuidEmpresa(idCrudo) ? idCrudo : null;
  const esAlta = !id;

  const empresaAnalizada = esquemaEmpresa.safeParse(crudo);

  const erroresTel = validarTelefonoPartes({
    pais: crudo.telefonoPais ?? '',
    area: crudo.telefonoArea ?? '',
    numero: crudo.telefonoNumero ?? '',
  });

  if (!empresaAnalizada.success || erroresTel) {
    const errores: Record<string, string> = {
      ...(empresaAnalizada.success ? {} : aplanarErrores(empresaAnalizada.error)),
    };
    if (erroresTel) {
      if (erroresTel.pais) errores.telefonoPais = erroresTel.pais;
      if (erroresTel.area) errores.telefonoArea = erroresTel.area;
      if (erroresTel.numero) errores.telefonoNumero = erroresTel.numero;
    }
    return conValores(crudo, { errores });
  }

  const valores = empresaAnalizada.data;

  const contactoTelefono = formatearTelefono({
    pais: crudo.telefonoPais ?? '',
    area: crudo.telefonoArea ?? '',
    numero: crudo.telefonoNumero ?? '',
  });

  const archivoLogo = datos.get('logo');
  const logo = archivoLogo instanceof File ? archivoLogo : null;
  const archivoLogoOscuro = datos.get('logoOscuro');
  const logoOscuro = archivoLogoOscuro instanceof File ? archivoLogoOscuro : null;
  const errorLogo = validarLogo(logo, esAlta, 'logo');
  if (errorLogo) {
    return conValores(crudo, { errores: { logo: errorLogo.mensaje } });
  }
  const errorLogoOscuro = validarLogo(logoOscuro, esAlta, 'logoOscuro');
  if (errorLogoOscuro) {
    return conValores(crudo, { errores: { logoOscuro: errorLogoOscuro.mensaje } });
  }

  const [duplicadoRfc] = await db
    .select({ id: empresas.id })
    .from(empresas)
    .where(
      id
        ? and(eq(empresas.rfc, valores.rfc), ne(empresas.id, id))
        : eq(empresas.rfc, valores.rfc),
    )
    .limit(1);
  if (duplicadoRfc) {
    return conValores(crudo, {
      errores: { rfc: 'Ya existe una empresa con este RFC / ID fiscal' },
    });
  }

  let empresaId = id;

  try {
    const codigo = valores.rfc;
    const logoLeido = logo && logo.size > 0 ? await leerLogoEmpresa(logo) : null;
    const logoOscuroLeido =
      logoOscuro && logoOscuro.size > 0 ? await leerLogoEmpresa(logoOscuro) : null;

    const ficha = {
      ...valores,
      codigo,
      contactoTelefono,
      ...(logoLeido ? { logoMime: logoLeido.mime, logoBytes: logoLeido.bytes } : {}),
      ...(logoOscuroLeido
        ? { logoOscuroMime: logoOscuroLeido.mime, logoOscuroBytes: logoOscuroLeido.bytes }
        : {}),
    };

    if (empresaId) {
      await db
        .update(empresas)
        .set({
          ...ficha,
          ...(logoLeido ? { logoPath: rutaLogoEmpresa(empresaId) } : {}),
          ...(logoOscuroLeido ? { logoOscuroPath: rutaLogoOscuroEmpresa(empresaId) } : {}),
        })
        .where(eq(empresas.id, empresaId));
    } else {
      empresaId = crypto.randomUUID();
      await db.insert(empresas).values({
        ...ficha,
        id: empresaId,
        ...(logoLeido ? { logoPath: rutaLogoEmpresa(empresaId) } : {}),
        ...(logoOscuroLeido ? { logoOscuroPath: rutaLogoOscuroEmpresa(empresaId) } : {}),
      });
    }
  } catch (error) {
    return conValores(crudo, { mensaje: mensajeDeError(error) });
  }

  revalidatePath('/admin/empresas');
  revalidatePath('/');
  revalidatePath(`/admin/empresas/${empresaId}`);
  redirect('/admin/empresas');
}

export async function eliminarEmpresa(datos: FormData) {
  await exigirSesion();
  const id = String(datos.get('id') ?? '');
  if (esUuidEmpresa(id)) {
    await db.delete(empresas).where(eq(empresas.id, id));
  }
  revalidatePath('/admin/empresas');
  revalidatePath('/');
  redirect('/admin/empresas');
}

const esquemaSuscripcion = z.object({
  empresaId: uuid,
  planId: uuid,
  fechaInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida'),
  fechaFin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha no válida'),
  precio: z.coerce.number().min(0),
  moneda: z.string().trim().length(3),
  periodicidad: z.enum(PERIODICIDADES),
  renovacionAutomatica: z.coerce.boolean(),
  notas: opcional(5000),
});

export async function guardarSuscripcion(
  _previo: EstadoFormulario | undefined,
  datos: FormData,
): Promise<EstadoFormulario> {
  await exigirSesion();

  const crudo = leer(datos);
  const analisis = esquemaSuscripcion.safeParse({
    ...crudo,
    fechaInicio: crudo.fechaInicio?.trim(),
    fechaFin: crudo.fechaFin?.trim(),
    renovacionAutomatica: false,
  });

  if (!analisis.success) {
    return { errores: aplanarErrores(analisis.error) };
  }

  const valores = analisis.data;
  if (valores.fechaFin < valores.fechaInicio) {
    return { errores: { fechaFin: 'Debe ser posterior al inicio' } };
  }

  try {
    await cerrarSuscripcionesVencidas(valores.empresaId);

    const [empresa] = await db
      .select({ id: empresas.id })
      .from(empresas)
      .where(eq(empresas.id, valores.empresaId))
      .limit(1);
    if (!empresa) return { mensaje: 'La empresa no existe.' };

    const filas = await db
      .select()
      .from(suscripciones)
      .where(eq(suscripciones.empresaId, valores.empresaId));

    if (filas.some((s) => esSuscripcionVigente(s))) {
      return {
        mensaje:
          'Hay una suscripción vigente; no se puede dar de alta otra hasta que venza o la canceles.',
      };
    }

    const [plan] = await db
      .select({
        nombre: planes.nombre,
        codigo: planes.codigo,
        esPrueba: planes.esPrueba,
        modeloCobro: planes.modeloCobro,
        precioPorEmpleado: planes.precioPorEmpleado,
      })
      .from(planes)
      .where(eq(planes.id, valores.planId))
      .limit(1);
    if (!plan) return { errores: { planId: 'El plan no existe' } };

    const cupo = Number(crudo.cupoEmpleados);
    const adms = Number(crudo.maxAdmsDevices ?? 0);
    if (!Number.isInteger(cupo) || cupo < 1) {
      return { errores: { cupoEmpleados: 'Indica al menos 1 empleado' } };
    }
    if (!Number.isInteger(adms) || adms < 0) {
      return { errores: { maxAdmsDevices: 'Cantidad de relojes no válida' } };
    }

    let precio = valores.precio;
    const cupoEmpleados = cupo;
    const maxAdmsDevices = adms;

    if (plan.modeloCobro === 'por_empleado') {
      const unitario = Number(plan.precioPorEmpleado ?? 0);
      if (!Number.isFinite(unitario) || unitario < 0) {
        return { errores: { planId: 'El plan no tiene precio por empleado' } };
      }
      const meses = MESES_POR_PERIODICIDAD[valores.periodicidad];
      precio = unitario * cupo * meses;
    }

    const esPrimera = filas.length === 0;
    const estado = plan.esPrueba && esPrimera ? ('prueba' as const) : ('activa' as const);

    await db.transaction(async (tx) => {
      await tx.insert(suscripciones).values({
        ...valores,
        estado,
        precio: precio.toFixed(2),
        planNombre: plan.nombre,
        planCodigo: plan.codigo,
        cupoEmpleados,
        maxAdmsDevices,
      });
      await tx
        .update(empresas)
        .set({
          planCodigo: plan.codigo,
          maxEmpleados: cupoEmpleados,
          maxAdmsDevices,
        })
        .where(eq(empresas.id, valores.empresaId));
    });
  } catch (error) {
    return { mensaje: mensajeDeError(error) };
  }

  revalidatePath(`/admin/empresas/${valores.empresaId}`);
  revalidatePath('/admin/empresas');
  revalidatePath('/');
  return {
    ok: true,
    mensaje: 'Suscripción creada. El ciclo anterior, si lo había, queda en el historial.',
  };
}

export async function cancelarSuscripcion(datos: FormData): Promise<void> {
  await exigirSesion();

  const empresaId = String(datos.get('empresaId') ?? '');
  const suscripcionId = String(datos.get('suscripcionId') ?? '');
  if (!esUuidEmpresa(empresaId) || !uuid.safeParse(suscripcionId).success) {
    throw new Error('Datos no válidos');
  }

  await cerrarSuscripcionesVencidas(empresaId);

  const [fila] = await db
    .select()
    .from(suscripciones)
    .where(and(eq(suscripciones.id, suscripcionId), eq(suscripciones.empresaId, empresaId)))
    .limit(1);

  if (!fila) throw new Error('Suscripción no encontrada');
  if (!esSuscripcionVigente(fila)) {
    throw new Error('Solo se puede cancelar una suscripción vigente');
  }

  await db
    .update(suscripciones)
    .set({ estado: 'cancelada' })
    .where(eq(suscripciones.id, suscripcionId));

  revalidatePath(`/admin/empresas/${empresaId}`);
  revalidatePath('/admin/empresas');
  revalidatePath('/');
}

/** Precio fijo: no pasa por Stripe. Registra el CFDI y lo manda al correo de contacto. */
export async function facturarContrato(datos: FormData) {
  await exigirSesion();
  const empresaId = String(datos.get('empresaId') ?? '');
  const suscripcionId = String(datos.get('suscripcionId') ?? '');
  const destino = (codigo: string): never => {
    redirect(`/admin/empresas/${empresaId}?cobro=${codigo}`);
  };
  if (!esUuidEmpresa(empresaId) || !uuid.safeParse(suscripcionId).success) {
    throw new Error('Datos no válidos');
  }

  const [fila] = await db
    .select({
      suscripcion: suscripciones,
      modeloCobro: planes.modeloCobro,
      contactoEmail: empresas.contactoEmail,
      rfc: empresas.rfc,
      razonSocial: empresas.razonSocial,
      nombreComercial: empresas.nombreComercial,
      regimenFiscal: empresas.regimenFiscal,
      usoCfdi: empresas.usoCfdi,
      codigoPostal: empresas.codigoPostal,
      facturacionModo: empresas.facturacionModo,
    })
    .from(suscripciones)
    .innerJoin(planes, eq(planes.id, suscripciones.planId))
    .innerJoin(empresas, eq(empresas.id, suscripciones.empresaId))
    .where(and(eq(suscripciones.id, suscripcionId), eq(suscripciones.empresaId, empresaId)))
    .limit(1);

  if (!fila || fila.modeloCobro !== 'fijo') destino('no-fijo');
  if (!esSuscripcionVigente(fila.suscripcion)) destino('no-vigente');
  const correo = fila.contactoEmail?.trim() ?? '';
  if (!correo) destino('sin-correo');

  const subtotalC = Math.round(Number(fila.suscripcion.precio) * 100);
  const ivaC = Math.round(subtotalC * inteclokPricing.ivaTasa);
  const totalC = subtotalC + ivaC;
  const subtotal = (subtotalC / 100).toFixed(2);
  const iva = (ivaC / 100).toFixed(2);
  const total = (totalC / 100).toFixed(2);
  const razon = (fila.razonSocial || fila.nombreComercial).slice(0, 200);

  const [existente] = await db
    .select()
    .from(invoicesCfdi)
    .where(and(eq(invoicesCfdi.suscripcionId, suscripcionId), eq(invoicesCfdi.empresaId, empresaId)))
    .orderBy(desc(invoicesCfdi.createdAt))
    .limit(1);

  let factura = existente ?? null;
  const reenvio = Boolean(factura);
  if (!factura) {
    const timbrado = await intentarTimbrar(
      {
        rfc: fila.rfc,
        razonSocial: razon,
        regimenFiscal: fila.regimenFiscal,
        usoCfdi: fila.usoCfdi,
        codigoPostal: fila.codigoPostal,
        subtotal,
        iva,
        total,
        moneda: fila.suscripcion.moneda.trim(),
      },
      fila.facturacionModo,
    );
    const [creada] = await db
      .insert(invoicesCfdi)
      .values({
        empresaId,
        suscripcionId,
        facturamaId: timbrado.facturamaId,
        uuidFiscal: timbrado.uuidFiscal,
        rfc: fila.rfc,
        razonSocial: razon,
        regimenFiscal: fila.regimenFiscal,
        usoCfdi: fila.usoCfdi,
        codigoPostal: fila.codigoPostal,
        subtotal,
        iva,
        total,
        moneda: fila.suscripcion.moneda.trim(),
        estado: timbrado.facturamaId ? 'timbrada' : 'pendiente',
        modo: timbrado.modo,
      })
      .returning();
    factura = creada;
  }

  const periodicidad = fila.suscripcion.periodicidad as Periodicidad;
  const etiqueta = ETIQUETA_PERIODICIDAD[periodicidad] ?? fila.suscripcion.periodicidad;
  const notaFiscal = factura?.uuidFiscal
    ? `CFDI: ${factura.uuidFiscal}`
    : 'La factura queda registrada para su cobro.';

  try {
    await enviarCorreo(
      correo,
      `Cobro de ${fila.suscripcion.planNombre} · ${fila.nombreComercial}`,
      [
        fila.nombreComercial,
        '',
        `Te enviamos el cobro de tu póliza ${fila.suscripcion.planNombre} (${etiqueta}).`,
        'Este contrato no se cobra con tarjeta.',
        '',
        `Periodo: ${formatearFecha(fila.suscripcion.fechaInicio)} al ${formatearFecha(fila.suscripcion.fechaFin)}`,
        `Subtotal: ${formatearMoneda(subtotal, fila.suscripcion.moneda)}`,
        `IVA ${Math.round(inteclokPricing.ivaTasa * 100)}%: ${formatearMoneda(iva, fila.suscripcion.moneda)}`,
        `Total a pagar: ${formatearMoneda(total, fila.suscripcion.moneda)}`,
        '',
        `RFC: ${fila.rfc}`,
        `Razón social: ${razon}`,
        notaFiscal,
      ].join('\n'),
    );
  } catch {
    destino('correo-fallo');
  }

  revalidatePath(`/admin/empresas/${empresaId}`);
  destino(reenvio ? 'reenviado' : 'enviado');
}

/** El monto del Contrato Empresarial vive en la suscripción, no en el catálogo. */
export async function guardarPrecioContrato(datos: FormData) {
  await exigirSesion();
  const empresaId = String(datos.get('empresaId') ?? '');
  const suscripcionId = String(datos.get('suscripcionId') ?? '');
  const destino = (codigo: string): never => {
    redirect(`/admin/empresas/${empresaId}?cobro=${codigo}`);
  };
  if (!esUuidEmpresa(empresaId) || !uuid.safeParse(suscripcionId).success) {
    throw new Error('Datos no válidos');
  }

  const precioIngresado = parsearPrecioInput(String(datos.get('precio') ?? ''));
  const cupo = Number(datos.get('cupoEmpleados'));
  const adms = Number(datos.get('maxAdmsDevices'));
  if (precioIngresado === null) {
    destino('precio-invalido');
    return;
  }
  const precio = precioIngresado;
  if (!Number.isInteger(cupo) || cupo < 1 || !Number.isInteger(adms) || adms < 0) {
    destino('limites-invalidos');
  }

  const [fila] = await db
    .select({ modeloCobro: planes.modeloCobro, estado: suscripciones.estado, fechaFin: suscripciones.fechaFin })
    .from(suscripciones)
    .innerJoin(planes, eq(planes.id, suscripciones.planId))
    .where(and(eq(suscripciones.id, suscripcionId), eq(suscripciones.empresaId, empresaId)))
    .limit(1);

  if (!fila || fila.modeloCobro !== 'fijo') destino('no-fijo');
  if (!esSuscripcionVigente(fila)) destino('no-vigente');

  await db.transaction(async (tx) => {
    await tx
      .update(suscripciones)
      .set({ precio: precio.toFixed(2), cupoEmpleados: cupo, maxAdmsDevices: adms })
      .where(eq(suscripciones.id, suscripcionId));
    await tx
      .update(empresas)
      .set({ maxEmpleados: cupo, maxAdmsDevices: adms })
      .where(eq(empresas.id, empresaId));
  });

  revalidatePath(`/admin/empresas/${empresaId}`);
  revalidatePath('/admin/empresas');
  destino('precio-guardado');
}

const ARCHIVOS_CONTRATO = ['contrato-empresarial.pdf', 'contrato-empresarial.docx'] as const;

/** Envía el contrato para que el cliente lo regrese firmado. El archivo se coloca después. */
export async function enviarContrato(datos: FormData) {
  await exigirSesion();
  const empresaId = String(datos.get('empresaId') ?? '');
  const suscripcionId = String(datos.get('suscripcionId') ?? '');
  const destino = (codigo: string): never => {
    redirect(`/admin/empresas/${empresaId}?cobro=${codigo}`);
  };
  if (!esUuidEmpresa(empresaId) || !uuid.safeParse(suscripcionId).success) {
    throw new Error('Datos no válidos');
  }

  const [fila] = await db
    .select({
      suscripcion: suscripciones,
      codigo: planes.codigo,
      contactoEmail: empresas.contactoEmail,
      nombreComercial: empresas.nombreComercial,
    })
    .from(suscripciones)
    .innerJoin(planes, eq(planes.id, suscripciones.planId))
    .innerJoin(empresas, eq(empresas.id, suscripciones.empresaId))
    .where(and(eq(suscripciones.id, suscripcionId), eq(suscripciones.empresaId, empresaId)))
    .limit(1);

  if (!fila || fila.codigo !== 'contrato-empresarial') destino('no-fijo');
  if (!esSuscripcionVigente(fila.suscripcion)) destino('no-vigente');
  const correo = fila.contactoEmail?.trim() ?? '';
  if (!correo) destino('sin-correo');

  let adjunto: { filename: string; content: Buffer } | undefined;
  for (const nombre of ARCHIVOS_CONTRATO) {
    try {
      adjunto = {
        filename: nombre,
        content: await readFile(path.join(process.cwd(), 'contratos', nombre)),
      };
      break;
    } catch {
      adjunto = undefined;
    }
  }
  if (!adjunto) destino('sin-archivo');

  const periodicidad = fila.suscripcion.periodicidad as Periodicidad;
  const etiqueta = ETIQUETA_PERIODICIDAD[periodicidad] ?? fila.suscripcion.periodicidad;
  try {
    await enviarCorreo(
      correo,
      `Contrato de servicios · ${fila.nombreComercial}`,
      [
        fila.nombreComercial,
        '',
        'Te enviamos el contrato de servicios de Inteclok.',
        'Revíslo, fírmalo y reenvíalo a este mismo correo.',
        '',
        `Precio pactado: ${formatearMoneda(fila.suscripcion.precio, fila.suscripcion.moneda)} · ${etiqueta}`,
        `Periodo: ${formatearFecha(fila.suscripcion.fechaInicio)} al ${formatearFecha(fila.suscripcion.fechaFin)}`,
      ].join('\n'),
      adjunto,
    );
  } catch {
    destino('correo-fallo');
  }

  revalidatePath(`/admin/empresas/${empresaId}`);
  destino('contrato-enviado');
}

/** Envía empresa_id y código al correo de contacto (admin de la empresa). */
export async function enviarLlaveTenant(
  _previo: EstadoFormulario | undefined,
  datos: FormData,
): Promise<EstadoFormulario> {
  await exigirSesion();
  const empresaId = String(datos.get('empresaId') ?? '');
  if (!esUuidEmpresa(empresaId)) {
    return { mensaje: 'Empresa no válida.' };
  }

  const [fila] = await db
    .select({
      id: empresas.id,
      codigo: empresas.codigo,
      nombreComercial: empresas.nombreComercial,
      contactoEmail: empresas.contactoEmail,
      contactoNombre: empresas.contactoNombre,
    })
    .from(empresas)
    .where(eq(empresas.id, empresaId))
    .limit(1);

  if (!fila) return { mensaje: 'La empresa no existe.' };
  const correo = fila.contactoEmail?.trim() ?? '';
  if (!correo) {
    return { mensaje: 'Captura el correo de contacto de la empresa antes de enviar la llave.' };
  }

  const saludo = fila.contactoNombre?.trim()
    ? `Hola ${fila.contactoNombre.trim()},`
    : 'Hola,';
  try {
    await enviarCorreo(
      correo,
      `Llave de tenant Inteclok · ${fila.nombreComercial}`,
      [
        saludo,
        '',
        `Te enviamos la llave de tenant de ${fila.nombreComercial} para Inteclok / Supabase.`,
        '',
        `empresa_id: ${fila.id}`,
        `Código: ${fila.codigo}`,
        '',
        'Usa el empresa_id en tablas con RLS. El código es para operación interna.',
        '',
        'Inteclok · Intecontrol',
      ].join('\n'),
    );
  } catch {
    return { mensaje: 'No se pudo enviar el correo. Revisa SMTP e inténtalo de nuevo.' };
  }

  return { ok: true, mensaje: `Llave enviada a ${correo}.` };
}

function mensajeDeError(error: unknown) {
  const texto = error instanceof Error ? error.message : String(error);
  if (
    texto.includes('23505') ||
    texto.includes('unique constraint') ||
    texto.includes('Duplicate entry')
  ) {
    if (texto.includes('rfc') || texto.includes('codigo')) {
      return 'Ya existe una empresa con este RFC / ID fiscal.';
    }
    return 'Ya existe un registro con esos datos.';
  }
  return texto;
}
