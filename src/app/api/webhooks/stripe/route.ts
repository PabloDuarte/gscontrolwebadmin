import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/control';
import { empresas, invoicesCfdi, planes, suscripciones } from '@/lib/db/schema';
import { intentarTimbrar } from '@/lib/facturama';
import { firmasIguales } from '@/lib/secretos';
import { esUuid } from '@/lib/uuid';

export const runtime = 'nodejs';

function firmaValida(payload: string, encabezado: string, secreto: string) {
  const pares = encabezado.split(',').map((parte) => {
    const indice = parte.indexOf('=');
    return [parte.slice(0, indice), parte.slice(indice + 1)] as const;
  });
  const marca = pares.find(([clave]) => clave === 't')?.[1];
  const firmas = pares.filter(([clave]) => clave === 'v1').map(([, valor]) => valor);
  if (!marca || firmas.length === 0) return false;
  const edad = Math.abs(Date.now() / 1000 - Number(marca));
  if (!Number.isFinite(edad) || edad > 300) return false;
  const esperado = createHmac('sha256', secreto).update(`${marca}.${payload}`).digest('hex');
  return firmas.some((firma) => firmasIguales(firma, esperado));
}

function idStripe(valor: unknown) {
  if (typeof valor === 'string' && valor) return valor;
  if (valor && typeof valor === 'object' && 'id' in valor && typeof valor.id === 'string') {
    return valor.id;
  }
  return null;
}

function meta(obj: Record<string, unknown>) {
  const valor = obj.metadata;
  if (!valor || typeof valor !== 'object') return {} as Record<string, unknown>;
  return valor as Record<string, unknown>;
}

function texto(valor: unknown) {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : null;
}

function pesosDesdeCentavos(valor: unknown) {
  const numero = typeof valor === 'number' ? valor : Number(valor);
  if (!Number.isFinite(numero)) return '0.00';
  return (numero / 100).toFixed(2);
}

async function empresaDe(empresaId: string | null, customerId: string | null) {
  if (empresaId && esUuid(empresaId)) {
    const [fila] = await db
      .select({
        id: empresas.id,
        rfc: empresas.rfc,
        razonSocial: empresas.razonSocial,
        nombreComercial: empresas.nombreComercial,
        regimenFiscal: empresas.regimenFiscal,
        usoCfdi: empresas.usoCfdi,
        codigoPostal: empresas.codigoPostal,
        facturacionModo: empresas.facturacionModo,
      })
      .from(empresas)
      .where(eq(empresas.id, empresaId))
      .limit(1);
    if (fila) return fila;
  }
  if (customerId) {
    const [fila] = await db
      .select({
        id: empresas.id,
        rfc: empresas.rfc,
        razonSocial: empresas.razonSocial,
        nombreComercial: empresas.nombreComercial,
        regimenFiscal: empresas.regimenFiscal,
        usoCfdi: empresas.usoCfdi,
        codigoPostal: empresas.codigoPostal,
        facturacionModo: empresas.facturacionModo,
      })
      .from(empresas)
      .where(eq(empresas.stripeCustomerId, customerId))
      .limit(1);
    if (fila) return fila;
  }
  return null;
}

const columnasSuscripcion = {
  id: suscripciones.id,
  estado: suscripciones.estado,
  empresaId: suscripciones.empresaId,
  modeloCobro: planes.modeloCobro,
};

async function suscripcionDe(suscripcionId: string | null, stripeSub: string | null) {
  if (suscripcionId && esUuid(suscripcionId)) {
    const [fila] = await db
      .select(columnasSuscripcion)
      .from(suscripciones)
      .innerJoin(planes, eq(planes.id, suscripciones.planId))
      .where(eq(suscripciones.id, suscripcionId))
      .limit(1);
    if (fila) return fila;
  }
  if (stripeSub) {
    const [fila] = await db
      .select(columnasSuscripcion)
      .from(suscripciones)
      .innerJoin(planes, eq(planes.id, suscripciones.planId))
      .where(eq(suscripciones.stripeSubscriptionId, stripeSub))
      .limit(1);
    if (fila) return fila;
  }
  return null;
}

export async function POST(request: Request) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secreto) {
    return Response.json({ error: 'Falta STRIPE_WEBHOOK_SECRET' }, { status: 500 });
  }

  const payload = await request.text();
  const encabezado = request.headers.get('stripe-signature');
  if (!encabezado || !firmaValida(payload, encabezado, secreto)) {
    return Response.json({ error: 'Firma no válida' }, { status: 400 });
  }

  let evento: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    evento = JSON.parse(payload) as typeof evento;
  } catch {
    return Response.json({ error: 'JSON no válido' }, { status: 400 });
  }

  const tipo = evento.type ?? '';
  const obj = evento.data?.object;
  if (!obj) return Response.json({ received: true });

  const datos = meta(obj);
  const customerId = idStripe(obj.customer);
  const stripeSub = idStripe(obj.subscription);
  const empresaId = texto(datos.empresa_id);
  const suscripcionId = texto(datos.suscripcion_id);

  if (tipo === 'checkout.session.completed') {
    const suscripcionContrato = await suscripcionDe(suscripcionId, stripeSub);
    if (suscripcionContrato?.modeloCobro === 'fijo') return Response.json({ received: true });
    const empresa = await empresaDe(empresaId, customerId);
    if (empresa && customerId) {
      await db
        .update(empresas)
        .set({ stripeCustomerId: customerId })
        .where(eq(empresas.id, empresa.id));
    }
    if (suscripcionContrato && stripeSub) {
      await db
        .update(suscripciones)
        .set({
          stripeSubscriptionId: stripeSub,
          ...(suscripcionContrato.estado === 'vencida' ? { estado: 'activa' as const } : {}),
        })
        .where(eq(suscripciones.id, suscripcionContrato.id));
    }
    return Response.json({ received: true });
  }

  if (tipo === 'customer.subscription.deleted') {
    const stripeSubId = texto(obj.id) ?? stripeSub;
    const suscripcion = await suscripcionDe(suscripcionId, stripeSubId);
    if (suscripcion?.modeloCobro === 'fijo') return Response.json({ received: true });
    if (suscripcion) {
      await db
        .update(suscripciones)
        .set({ estado: 'cancelada' })
        .where(eq(suscripciones.id, suscripcion.id));
    }
    return Response.json({ received: true });
  }

  if (tipo === 'invoice.paid' || tipo === 'invoice.payment_failed') {
    const invoiceId = texto(obj.id);
    const empresa = await empresaDe(empresaId, customerId);
    const suscripcion = await suscripcionDe(suscripcionId, stripeSub);
    if (suscripcion?.modeloCobro === 'fijo') return Response.json({ received: true });
    if (!invoiceId || !empresa) return Response.json({ received: true });

    const [existente] = await db
      .select({ id: invoicesCfdi.id })
      .from(invoicesCfdi)
      .where(eq(invoicesCfdi.stripeInvoiceId, invoiceId))
      .limit(1);
    if (existente) return Response.json({ received: true });

    const subtotalCentavos = obj.subtotal;
    const totalCentavos = obj.total;
    const ivaCentavos =
      typeof obj.tax === 'number'
        ? obj.tax
        : Number(totalCentavos) - Number(subtotalCentavos);
    const subtotal = pesosDesdeCentavos(subtotalCentavos);
    const iva = pesosDesdeCentavos(ivaCentavos);
    const total = pesosDesdeCentavos(totalCentavos);
    const pagada = tipo === 'invoice.paid';

    let facturamaId: string | null = null;
    let uuidFiscal: string | null = null;
    let modo = empresa.facturacionModo || 'asistido';
    let estadoFactura = pagada ? 'pendiente' : 'pago_fallido';

    if (pagada) {
      const timbrado = await intentarTimbrar(
        {
          rfc: empresa.rfc,
          razonSocial: empresa.razonSocial || empresa.nombreComercial,
          regimenFiscal: empresa.regimenFiscal,
          usoCfdi: empresa.usoCfdi,
          codigoPostal: empresa.codigoPostal,
          subtotal,
          iva,
          total,
          moneda: 'MXN',
        },
        empresa.facturacionModo,
      );
      modo = timbrado.modo;
      facturamaId = timbrado.facturamaId;
      uuidFiscal = timbrado.uuidFiscal;
      if (facturamaId) estadoFactura = 'timbrada';
    }

    await db.insert(invoicesCfdi).values({
      empresaId: empresa.id,
      suscripcionId: suscripcion?.id ?? null,
      stripeInvoiceId: invoiceId,
      facturamaId,
      uuidFiscal,
      rfc: empresa.rfc,
      razonSocial: (empresa.razonSocial || empresa.nombreComercial).slice(0, 200),
      regimenFiscal: empresa.regimenFiscal,
      usoCfdi: empresa.usoCfdi,
      codigoPostal: empresa.codigoPostal,
      subtotal,
      iva,
      total,
      moneda: 'MXN',
      estado: estadoFactura,
      modo,
    });

    if (pagada && suscripcion && suscripcion.estado !== 'cancelada' && suscripcion.estado !== 'prueba') {
      await db
        .update(suscripciones)
        .set({ estado: 'activa', ...(stripeSub ? { stripeSubscriptionId: stripeSub } : {}) })
        .where(eq(suscripciones.id, suscripcion.id));
    } else if (pagada && suscripcion && stripeSub) {
      await db
        .update(suscripciones)
        .set({ stripeSubscriptionId: stripeSub })
        .where(eq(suscripciones.id, suscripcion.id));
    }

    return Response.json({ received: true });
  }

  return Response.json({ received: true });
}
