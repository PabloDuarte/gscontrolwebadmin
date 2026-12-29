import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { ConfirmSubmit } from '@/components/confirm-submit';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { TBody, TD, TH, THead, TR, Table } from '@/components/ui/table';
import { esUuidEmpresa, obtenerEmpresa } from '@/lib/consultas';
import {
  ETIQUETA_PERIODICIDAD,
  TONO_EMPRESA,
  TONO_SUSCRIPCION,
  capitalizar,
  type EstadoEmpresa,
  type EstadoSuscripcion,
  type Periodicidad,
} from '@/lib/dominio';
import { calcularVigencia, esSuscripcionVigente } from '@/lib/suscripciones';
import { formatearPrecioInput } from '@/lib/moneda-input';
import { formatearFecha, formatearMoneda } from '@/lib/utils';
import {
  cancelarSuscripcion,
  eliminarEmpresa,
  enviarContrato,
  facturarContrato,
  guardarPrecioContrato,
} from '../actions';
import { EmpresaForm } from '../empresa-form';
import { SuscripcionForm } from './suscripcion-form';

export const dynamic = 'force-dynamic';

const AVISO_COBRO: Record<string, string> = {
  enviado: 'Factura registrada y cobro enviado al correo de contacto.',
  reenviado: 'Esa póliza ya estaba facturada. Reenviamos el cobro al correo de contacto.',
  'sin-correo': 'La empresa no tiene correo de contacto.',
  'correo-fallo': 'La factura quedó registrada, pero el correo no se pudo enviar.',
  'no-fijo': 'Solo los planes de precio fijo se facturan por correo. Esencial y Pro se cobran por Stripe.',
  'no-vigente': 'Solo se factura una suscripción vigente.',
  'precio-guardado': 'Precio, límite de empleados y relojes ADMS actualizados.',
  'limites-invalidos': 'Indica al menos 1 empleado y una cantidad de relojes ADMS válida (0 o más).',
  'precio-invalido': 'El precio no es válido.',
  'contrato-enviado': 'Contrato enviado al correo de contacto para que lo regresen firmado.',
  'sin-archivo':
    'Todavía no está el archivo del contrato. Cuando lo tengas, colócalo en contratos/contrato-empresarial.pdf.',
};

export default async function EmpresaDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cobro?: string }>;
}) {
  await connection();
  const { id } = await params;
  const { cobro } = await searchParams;
  if (!esUuidEmpresa(id)) notFound();

  const datos = await obtenerEmpresa(id);
  if (!datos) notFound();

  const { empresa, suscripciones, planes } = datos;
  const enCurso = suscripciones.find((s) => esSuscripcionVigente(s)) ?? null;
  const historial = suscripciones.filter((s) => !enCurso || s.id !== enCurso.id);
  const ultima = enCurso ? null : (suscripciones[0] ?? null);
  const nombrePlan = (s: (typeof suscripciones)[number]) =>
    s.planNombre || planes.find((p) => p.id === s.planId)?.nombre || String(s.planId);
  const vigencia = enCurso ? calcularVigencia(enCurso.fechaFin, enCurso.estado) : null;
  const planEnCurso = enCurso ? planes.find((p) => p.id === enCurso.planId) : null;
  const esPrecioFijo = planEnCurso?.modeloCobro === 'fijo';
  const esContrato = planEnCurso?.codigo === 'contrato-empresarial';
  const avisoCobro = cobro ? AVISO_COBRO[cobro] : null;

  return (
    <>
      <PageHeader
        titulo={empresa.nombreComercial}
        descripcion={[
          empresa.rfc,
          `empresa_id ${empresa.id}`,
          enCurso ? `Plan ${nombrePlan(enCurso)} hasta ${formatearFecha(enCurso.fechaFin)}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        acciones={
          <Badge tono={TONO_EMPRESA[empresa.estado as EstadoEmpresa]}>
            {capitalizar(empresa.estado)}
          </Badge>
        }
      />

      <EmpresaForm
        key={empresa.id}
        empresa={{
          id: empresa.id,
          codigo: empresa.codigo,
          nombreComercial: empresa.nombreComercial,
          razonSocial: empresa.razonSocial,
          rfc: empresa.rfc ?? '',
          contactoNombre: empresa.contactoNombre,
          contactoEmail: empresa.contactoEmail,
          contactoTelefono: empresa.contactoTelefono,
          estado: empresa.estado,
          fechaAlta: empresa.fechaAlta,
          logoPath: empresa.logoPath,
          logoOscuroPath: empresa.logoOscuroPath,
          notas: empresa.notas,
          regimenFiscal: empresa.regimenFiscal,
          usoCfdi: empresa.usoCfdi,
          codigoPostal: empresa.codigoPostal,
          facturacionModo: empresa.facturacionModo,
        }}
      />

      <Card>
        {enCurso ? (
          <CardHeader className="sticky top-4 z-20 flex-row items-start justify-between gap-4 space-y-0 rounded-3xl bg-white/95 shadow-apple backdrop-blur-xl dark:bg-[#161617]/95">
            <div className="space-y-1.5">
              <CardTitle>Suscripción / Licenciamiento</CardTitle>
              <CardDescription>
                {vigencia
                  ? `${vigencia.etiqueta}. Vigente hasta ${formatearFecha(enCurso.fechaFin)}. El periodo lo marcan inicio y fin.`
                  : null}
              </CardDescription>
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-2">
              {esContrato ? (
                <form action={enviarContrato}>
                  <input type="hidden" name="empresaId" value={empresa.id} />
                  <input type="hidden" name="suscripcionId" value={enCurso.id} />
                  <ConfirmSubmit
                    variant="outline"
                    mensaje="¿Enviar el contrato al correo de contacto para que lo regresen firmado?"
                  >
                    Enviar contrato
                  </ConfirmSubmit>
                </form>
              ) : null}
              {esPrecioFijo ? (
                <form action={facturarContrato}>
                  <input type="hidden" name="empresaId" value={empresa.id} />
                  <input type="hidden" name="suscripcionId" value={enCurso.id} />
                  <ConfirmSubmit
                    variant="outline"
                    mensaje="¿Facturar esta póliza y enviar el cobro al correo de contacto? No se cobra por Stripe."
                  >
                    Facturar y enviar
                  </ConfirmSubmit>
                </form>
              ) : null}
              <form action={cancelarSuscripcion}>
                <input type="hidden" name="empresaId" value={empresa.id} />
                <input type="hidden" name="suscripcionId" value={enCurso.id} />
                <ConfirmSubmit mensaje="¿Cancelar esta suscripción vigente? Quedará en el historial y podrás crear un ciclo nuevo.">
                  Cancelar suscripción
                </ConfirmSubmit>
              </form>
            </div>
          </CardHeader>
        ) : null}
        <CardContent>
          {avisoCobro ? (
            <p className="mb-4 rounded-2xl bg-black/[0.03] px-3.5 py-2.5 text-sm dark:bg-white/[0.04]">
              {avisoCobro}
            </p>
          ) : null}
          {enCurso ? (
            <div className="space-y-5">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Plan
                  </dt>
                  <dd className="mt-1 text-sm font-medium">{nombrePlan(enCurso)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Estado
                  </dt>
                  <dd className="mt-1">
                    <Badge tono={TONO_SUSCRIPCION[enCurso.estado as EstadoSuscripcion]}>
                      {capitalizar(enCurso.estado)}
                    </Badge>
                    {vigencia ? (
                      <Badge tono={vigencia.tono} className="ml-2">
                        {vigencia.etiqueta}
                      </Badge>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Periodo
                  </dt>
                  <dd className="mt-1 text-sm">
                    {formatearFecha(enCurso.fechaInicio)} — {formatearFecha(enCurso.fechaFin)}
                  </dd>
                </div>
                {enCurso.cupoEmpleados != null && !esContrato ? (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Cupo
                    </dt>
                    <dd className="mt-1 text-sm">
                      {enCurso.cupoEmpleados} empleados · {enCurso.maxAdmsDevices} relojes ADMS
                    </dd>
                  </div>
                ) : null}
                {esPrecioFijo ? (
                  <div className="sm:col-span-2">
                    <form action={guardarPrecioContrato} className="grid gap-4 sm:grid-cols-2">
                      <input type="hidden" name="empresaId" value={empresa.id} />
                      <input type="hidden" name="suscripcionId" value={enCurso.id} />
                      <div>
                        <label
                          htmlFor="cupoEmpleados"
                          className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                        >
                          Empleados
                        </label>
                        <Input
                          id="cupoEmpleados"
                          name="cupoEmpleados"
                          type="number"
                          min="1"
                          step="1"
                          defaultValue={enCurso.cupoEmpleados ?? ''}
                          className="mt-1 h-9 max-w-[10rem]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="maxAdmsDevices"
                          className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                        >
                          Dispositivos ADMS
                        </label>
                        <Input
                          id="maxAdmsDevices"
                          name="maxAdmsDevices"
                          type="number"
                          min="0"
                          step="1"
                          defaultValue={enCurso.maxAdmsDevices}
                          className="mt-1 h-9 max-w-[10rem]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="precioContrato"
                          className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                        >
                          Precio
                        </label>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Input
                            id="precioContrato"
                            name="precio"
                            inputMode="decimal"
                            defaultValue={formatearPrecioInput(String(enCurso.precio), enCurso.moneda)}
                            className="h-9 max-w-[12rem]"
                          />
                          <span className="text-sm text-muted-foreground">
                            {enCurso.moneda} · {ETIQUETA_PERIODICIDAD[enCurso.periodicidad as Periodicidad]}
                          </span>
                          <button type="submit" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
                            Guardar
                          </button>
                        </div>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          Precio, empleados y dispositivos ADMS son de esta empresa. No se cobra por Stripe; se factura y se envía a{' '}
                          {empresa.contactoEmail || 'el correo de contacto, que aún no está capturado'}.
                        </span>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Referencia de cobro
                    </dt>
                    <dd className="mt-1 text-sm">
                      {formatearMoneda(enCurso.precio, enCurso.moneda)} ·{' '}
                      {ETIQUETA_PERIODICIDAD[enCurso.periodicidad as Periodicidad]}
                    </dd>
                  </div>
                )}
                {enCurso.notas ? (
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Notas
                    </dt>
                    <dd className="mt-1 text-sm text-muted-foreground">{enCurso.notas}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ) : (
            <SuscripcionForm
              key={empresa.id}
              empresaId={empresa.id}
              esPrimeraSuscripcion={suscripciones.length === 0}
              descripcion={
                ultima
                  ? 'La suscripción anterior ya no está vigente. Define inicio y fin. Si es por empleado, el precio sale del catálogo. Si es contrato, el monto se captura aquí.'
                  : 'Primera suscripción del licenciamiento. Define inicio y fin. Si el plan es de prueba, el estado inicial se marca automáticamente.'
              }
              planes={planes.map((p) => ({
                id: p.id,
                nombre: p.nombre,
                precio: p.precio,
                moneda: p.moneda,
                periodicidad: p.periodicidad as Periodicidad,
                esPrueba: p.esPrueba,
                modeloCobro: p.modeloCobro,
                precioPorEmpleado: p.precioPorEmpleado,
              }))}
            />
          )}
        </CardContent>
      </Card>

      {historial.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Historial</CardTitle>
            <CardDescription>Suscripciones anteriores de esta empresa.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <THead>
                <TR>
                  <TH>Plan</TH>
                  <TH>Estado</TH>
                  <TH>Periodo</TH>
                  <TH>Referencia</TH>
                  <TH>Vigencia</TH>
                </TR>
              </THead>
              <TBody>
                {historial.map((s) => {
                  const v = calcularVigencia(s.fechaFin, s.estado);
                  return (
                    <TR key={s.id}>
                      <TD>{nombrePlan(s)}</TD>
                      <TD>
                        <Badge tono={TONO_SUSCRIPCION[s.estado as EstadoSuscripcion]}>
                          {capitalizar(s.estado)}
                        </Badge>
                      </TD>
                      <TD className="text-muted-foreground">
                        {formatearFecha(s.fechaInicio)} — {formatearFecha(s.fechaFin)}
                      </TD>
                      <TD>{formatearMoneda(s.precio, s.moneda)}</TD>
                      <TD>
                        <Badge tono={v.tono}>{v.etiqueta}</Badge>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-destructive/20">
        <CardHeader>
          <CardTitle>Eliminar empresa</CardTitle>
          <CardDescription>
            También borra sus suscripciones. Esta acción no se puede deshacer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={eliminarEmpresa}>
            <input type="hidden" name="id" value={empresa.id} />
            <ConfirmSubmit mensaje="¿Eliminar esta empresa y todos sus datos de control?">
              Eliminar empresa
            </ConfirmSubmit>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
