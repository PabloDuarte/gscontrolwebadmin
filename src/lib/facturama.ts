export const MODOS_FACTURACION = ['asistido', 'automatico'] as const;
export type ModoFacturacion = (typeof MODOS_FACTURACION)[number];

export type SolicitudCfdi = {
  rfc: string;
  razonSocial: string;
  regimenFiscal: string | null;
  usoCfdi: string | null;
  codigoPostal: string | null;
  subtotal: string;
  iva: string;
  total: string;
  moneda: string;
};

export type ResultadoTimbrado = {
  modo: ModoFacturacion;
  facturamaId: string | null;
  uuidFiscal: string | null;
  omitido: boolean;
};

export function resolverModoFacturacion(modoEmpresa: string | null | undefined): ModoFacturacion {
  if (modoEmpresa === 'automatico' || modoEmpresa === 'asistido') return modoEmpresa;
  return process.env.FACTURAMA_MODE === 'automatico' ? 'automatico' : 'asistido';
}

function datosFiscalesCompletos(solicitud: SolicitudCfdi) {
  return Boolean(
    solicitud.rfc &&
      solicitud.razonSocial &&
      solicitud.regimenFiscal &&
      solicitud.usoCfdi &&
      solicitud.codigoPostal,
  );
}

/**
 * Timbrado CFDI 4.0. En modo asistido, o sin usuario/contraseña, no llama a la API.
 * La URL por defecto es el sandbox de Facturama.
 */
export async function intentarTimbrar(solicitud: SolicitudCfdi, modoEmpresa?: string | null): Promise<ResultadoTimbrado> {
  const modo = resolverModoFacturacion(modoEmpresa);
  const usuario = process.env.FACTURAMA_USER;
  const password = process.env.FACTURAMA_PASSWORD;
  if (modo !== 'automatico' || !usuario || !password || !datosFiscalesCompletos(solicitud)) {
    return { modo, facturamaId: null, uuidFiscal: null, omitido: true };
  }

  const base = (process.env.FACTURAMA_URL ?? 'https://apisandbox.facturama.mx').replace(/\/$/, '');
  const subtotal = Number(solicitud.subtotal);
  const iva = Number(solicitud.iva);
  const total = Number(solicitud.total);
  const cuerpo = {
    CfdiType: 'I',
    PaymentForm: '03',
    PaymentMethod: 'PUE',
    ExpeditionPlace: solicitud.codigoPostal,
    Receiver: {
      Rfc: solicitud.rfc,
      Name: solicitud.razonSocial,
      CfdiUse: solicitud.usoCfdi,
      FiscalRegime: solicitud.regimenFiscal,
      TaxZipCode: solicitud.codigoPostal,
    },
    Items: [
      {
        ProductCode: '81112500',
        Description: 'Suscripción Inteclok',
        UnitCode: 'E48',
        Quantity: 1,
        UnitPrice: subtotal,
        Subtotal: subtotal,
        TaxObject: '02',
        Taxes: [
          {
            Total: iva,
            Name: 'IVA',
            Base: subtotal,
            Rate: 0.16,
            IsRetention: false,
          },
        ],
        Total: total,
      },
    ],
  };

  try {
    const respuesta = await fetch(`${base}/api-lite/3/cfdis`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${usuario}:${password}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cuerpo),
    });
    if (!respuesta.ok) {
      return { modo, facturamaId: null, uuidFiscal: null, omitido: true };
    }
    const json = (await respuesta.json()) as { Id?: string; Complement?: { TaxStamp?: { Uuid?: string } } };
    return {
      modo,
      facturamaId: json.Id ?? null,
      uuidFiscal: json.Complement?.TaxStamp?.Uuid ?? null,
      omitido: false,
    };
  } catch {
    return { modo, facturamaId: null, uuidFiscal: null, omitido: true };
  }
}
