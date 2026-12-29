'use client';

import { useActionState, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useFormStatus } from 'react-dom';
import Link from 'next/link';
import { AlertCircle, Check, Copy, Mail } from 'lucide-react';
import { LogoEmpresa } from '@/components/brand-logo';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DateSelect, Field, Input, Select, Textarea } from '@/components/ui/field';
import { ESTADOS_EMPRESA, capitalizar } from '@/lib/dominio';
import { parsearTelefono } from '@/lib/empresa';
import { enviarLlaveTenant, guardarEmpresa, type EstadoFormulario } from './actions';

function CampoCopiable({
  label,
  htmlFor,
  valor,
  name,
}: {
  label: string;
  htmlFor: string;
  valor: string;
  name?: string;
}) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1500);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <Field label={label} htmlFor={htmlFor}>
      <div className="flex gap-2">
        <Input id={htmlFor} name={name} value={valor} readOnly className="font-mono text-sm" />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 px-2.5"
          onClick={copiar}
          aria-label={`Copiar ${label}`}
          title={copiado ? 'Copiado' : 'Copiar'}
        >
          {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
        </Button>
      </div>
    </Field>
  );
}

export type EmpresaVisible = {
  id: string;
  codigo: string;
  nombreComercial: string;
  razonSocial: string | null;
  rfc: string | null;
  contactoNombre: string | null;
  contactoEmail: string | null;
  contactoTelefono: string | null;
  estado: string;
  fechaAlta: string;
  logoPath: string | null;
  logoOscuroPath: string | null;
  notas: string | null;
  regimenFiscal: string | null;
  usoCfdi: string | null;
  codigoPostal: string | null;
  facturacionModo: string;
};

type Campos = Record<string, string>;

function Guardar() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Guardando…' : 'Guardar'}
    </Button>
  );
}

function EnviarLlave({ deshabilitado }: { deshabilitado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" size="sm" disabled={deshabilitado || pending}>
      <Mail className="size-4" />
      {pending ? 'Enviando…' : 'Enviar por correo al admin'}
    </Button>
  );
}

function camposIniciales(empresa: EmpresaVisible | undefined): Campos {
  const hoy = new Date().toISOString().slice(0, 10);
  const telefono = parsearTelefono(empresa?.contactoTelefono);
  return {
    nombreComercial: (empresa?.nombreComercial ?? '').toUpperCase(),
    rfc: (empresa?.rfc ?? '').toUpperCase(),
    razonSocial: (empresa?.razonSocial ?? '').toUpperCase(),
    estado: empresa?.estado ?? 'activo',
    fechaAlta: empresa?.fechaAlta ?? hoy,
    contactoNombre: empresa?.contactoNombre ?? '',
    contactoEmail: empresa?.contactoEmail ?? '',
    telefonoPais: telefono.pais,
    telefonoArea: telefono.area,
    telefonoNumero: telefono.numero,
    notas: empresa?.notas ?? '',
    regimenFiscal: empresa?.regimenFiscal ?? '',
    usoCfdi: empresa?.usoCfdi ?? '',
    codigoPostal: empresa?.codigoPostal ?? '',
    facturacionModo: empresa?.facturacionModo ?? 'asistido',
  };
}

export function EmpresaForm({ empresa }: { empresa?: EmpresaVisible }) {
  const logoRef = useRef<File | null>(null);
  const logoOscuroRef = useRef<File | null>(null);
  const [vistaClaro, setVistaClaro] = useState<string | null>(empresa?.logoPath ?? null);
  const [vistaOscuro, setVistaOscuro] = useState<string | null>(empresa?.logoOscuroPath ?? null);
  const [campos, setCampos] = useState<Campos>(() => camposIniciales(empresa));

  const [estado, accion] = useActionState<EstadoFormulario | undefined, FormData>(
    async (previo, datos) => {
      const logoEnForm = datos.get('logo');
      const logoVacio = !(logoEnForm instanceof File) || logoEnForm.size === 0;
      if (logoRef.current && logoVacio) {
        datos.set('logo', logoRef.current);
      }
      const logoOscuroEnForm = datos.get('logoOscuro');
      const logoOscuroVacio = !(logoOscuroEnForm instanceof File) || logoOscuroEnForm.size === 0;
      if (logoOscuroRef.current && logoOscuroVacio) {
        datos.set('logoOscuro', logoOscuroRef.current);
      }
      return guardarEmpresa(previo, datos);
    },
    undefined,
  );
  const [avisoLlave, enviarLlave] = useActionState<EstadoFormulario | undefined, FormData>(
    enviarLlaveTenant,
    undefined,
  );

  const error = (campo: string) => estado?.errores?.[campo];

  const setCampo =
    (nombre: string) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setCampos((prev) => ({ ...prev, [nombre]: e.target.value }));
    };
  const setCampoMayus =
    (nombre: string) =>
    (e: ChangeEvent<HTMLInputElement>) => {
      setCampos((prev) => ({ ...prev, [nombre]: e.target.value.toUpperCase() }));
    };

  useEffect(() => {
    if (!estado?.errores) return;
    const primero = Object.keys(estado.errores)[0];
    if (!primero) return;
    const el = document.getElementById(primero);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if ('focus' in el) (el as HTMLElement).focus();
    }
  }, [estado?.errores]);

  useEffect(() => {
    if (!estado?.valores) return;
    setCampos((prev) => ({ ...prev, ...estado.valores }));
  }, [estado?.valores]);

  const correoAdmin = (empresa?.contactoEmail ?? campos.contactoEmail ?? '').trim();

  return (
    <div className="space-y-6">
      {empresa ? (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div className="space-y-1.5">
              <CardTitle>Llave de tenant (Supabase)</CardTitle>
              <CardDescription>
                Usa este UUID como <code className="text-xs">empresa_id</code> en tablas con RLS. El
                código es legible para operación interna.
              </CardDescription>
            </div>
            <form action={enviarLlave} className="shrink-0">
              <input type="hidden" name="empresaId" value={empresa.id} />
              <EnviarLlave deshabilitado={!correoAdmin} />
            </form>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <CampoCopiable
              label="empresa_id"
              htmlFor="empresaId"
              name="empresaIdDisplay"
              valor={empresa.id}
            />
            <CampoCopiable label="Código" htmlFor="codigoDisplay" valor={empresa.codigo} />
            <p className="text-xs text-muted-foreground sm:col-span-2">
              {correoAdmin
                ? `Se envía a ${correoAdmin} (correo de contacto / admin de la empresa).`
                : 'Captura el correo de contacto abajo para poder enviar la llave.'}
            </p>
            {avisoLlave?.mensaje ? (
              <p
                className={`sm:col-span-2 text-sm ${avisoLlave.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}`}
              >
                {avisoLlave.mensaje}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <form action={accion} className="space-y-6">
      {empresa ? <input type="hidden" name="id" value={empresa.id} /> : null}

      <Card>
        <CardHeader className="sticky top-4 z-20 flex-row items-start justify-between gap-4 space-y-0 rounded-3xl bg-white/95 shadow-apple backdrop-blur-xl dark:bg-[#161617]/95">
          <div className="space-y-1.5">
            <CardTitle>Datos de la empresa</CardTitle>
            <CardDescription>
              Particulares del cliente. El RFC / ID fiscal es el identificador único.
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Guardar />
            <Link href="/admin/empresas" className={buttonVariants({ variant: 'ghost' })}>
              Cancelar
            </Link>
          </div>
        </CardHeader>
        {estado?.mensaje && !estado.ok ? (
          <p className="mx-6 mb-4 flex items-center gap-2 rounded-2xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {estado.mensaje}
          </p>
        ) : null}
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre comercial" htmlFor="nombreComercial" error={error('nombreComercial')}>
            <Input
              id="nombreComercial"
              name="nombreComercial"
              value={campos.nombreComercial}
              onChange={setCampoMayus('nombreComercial')}
              className="uppercase"
              required
            />
          </Field>

          <Field
            label="RFC / ID fiscal"
            htmlFor="rfc"
            error={error('rfc')}
            hint="Identificador único del cliente. No se puede repetir."
          >
            <Input
              id="rfc"
              name="rfc"
              value={campos.rfc}
              onChange={setCampoMayus('rfc')}
              required
              maxLength={13}
              className="uppercase"
            />
          </Field>

          <Field label="Razón social" htmlFor="razonSocial" error={error('razonSocial')}>
            <Input
              id="razonSocial"
              name="razonSocial"
              value={campos.razonSocial}
              onChange={setCampoMayus('razonSocial')}
              className="uppercase"
            />
          </Field>

          <Field label="Estado" htmlFor="estado" error={error('estado')}>
            <Select
              id="estado"
              name="estado"
              value={campos.estado}
              onChange={setCampo('estado')}
            >
              {ESTADOS_EMPRESA.map((e) => (
                <option key={e} value={e}>
                  {capitalizar(e)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Fecha de alta" htmlFor="fechaAlta" error={error('fechaAlta')}>
            <DateSelect
              id="fechaAlta"
              name="fechaAlta"
              value={campos.fechaAlta}
              onChange={(fechaAlta) => setCampos((prev) => ({ ...prev, fechaAlta }))}
              required
            />
          </Field>

          <Field label="Contacto" htmlFor="contactoNombre" error={error('contactoNombre')}>
            <Input
              id="contactoNombre"
              name="contactoNombre"
              value={campos.contactoNombre}
              onChange={setCampo('contactoNombre')}
            />
          </Field>

          <Field label="Correo de contacto" htmlFor="contactoEmail" error={error('contactoEmail')}>
            <Input
              id="contactoEmail"
              name="contactoEmail"
              type="email"
              value={campos.contactoEmail}
              onChange={setCampo('contactoEmail')}
            />
          </Field>

          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-medium">Teléfono</p>
            <div className="grid grid-cols-[5rem_5rem_1fr] gap-2">
              <Field label="País" htmlFor="telefonoPais" error={error('telefonoPais')}>
                <Input
                  id="telefonoPais"
                  name="telefonoPais"
                  inputMode="numeric"
                  maxLength={3}
                  placeholder="52"
                  value={campos.telefonoPais}
                  onChange={setCampo('telefonoPais')}
                />
              </Field>
              <Field label="Área" htmlFor="telefonoArea" error={error('telefonoArea')}>
                <Input
                  id="telefonoArea"
                  name="telefonoArea"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="33"
                  value={campos.telefonoArea}
                  onChange={setCampo('telefonoArea')}
                />
              </Field>
              <Field label="Número" htmlFor="telefonoNumero" error={error('telefonoNumero')}>
                <Input
                  id="telefonoNumero"
                  name="telefonoNumero"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12345678"
                  value={campos.telefonoNumero}
                  onChange={setCampo('telefonoNumero')}
                />
              </Field>
            </div>
          </div>

          <div className="sm:col-span-2 space-y-3">
            <div>
              <p className="text-sm font-medium">Logos</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Sube dos wordmarks independientes: uno para modo claro y otro para modo oscuro. PNG,
                JPG, WEBP o SVG, máximo 2 MB cada uno.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Modo claro" htmlFor="logo" error={error('logo')}>
                <div className="space-y-2">
                  <LogoEmpresa
                    src={vistaClaro}
                    alt={campos.nombreComercial || empresa?.nombreComercial || 'Logo claro'}
                    tamano="lg"
                    fondo="claro"
                  />
                  <Input
                    id="logo"
                    name="logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="h-auto py-2"
                    onChange={(e) => {
                      const archivo = e.target.files?.[0] ?? null;
                      logoRef.current = archivo;
                      setVistaClaro(
                        archivo ? URL.createObjectURL(archivo) : (empresa?.logoPath ?? null),
                      );
                    }}
                  />
                </div>
              </Field>
              <Field label="Modo oscuro" htmlFor="logoOscuro" error={error('logoOscuro')}>
                <div className="space-y-2">
                  <LogoEmpresa
                    srcOscuro={vistaOscuro}
                    alt={campos.nombreComercial || empresa?.nombreComercial || 'Logo oscuro'}
                    tamano="lg"
                    fondo="oscuro"
                  />
                  <Input
                    id="logoOscuro"
                    name="logoOscuro"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="h-auto py-2"
                    onChange={(e) => {
                      const archivo = e.target.files?.[0] ?? null;
                      logoOscuroRef.current = archivo;
                      setVistaOscuro(
                        archivo ? URL.createObjectURL(archivo) : (empresa?.logoOscuroPath ?? null),
                      );
                    }}
                  />
                </div>
              </Field>
            </div>
          </div>

          <Field
            label="Régimen fiscal"
            htmlFor="regimenFiscal"
            error={error('regimenFiscal')}
            hint="3 dígitos SAT. Se usa en el CFDI."
          >
            <Input
              id="regimenFiscal"
              name="regimenFiscal"
              inputMode="numeric"
              maxLength={3}
              value={campos.regimenFiscal}
              onChange={setCampo('regimenFiscal')}
            />
          </Field>

          <Field label="Uso CFDI" htmlFor="usoCfdi" error={error('usoCfdi')} hint="Ej. G03 o CP01">
            <Input
              id="usoCfdi"
              name="usoCfdi"
              maxLength={4}
              value={campos.usoCfdi}
              onChange={setCampoMayus('usoCfdi')}
              className="uppercase"
            />
          </Field>

          <Field label="Código postal" htmlFor="codigoPostal" error={error('codigoPostal')}>
            <Input
              id="codigoPostal"
              name="codigoPostal"
              inputMode="numeric"
              maxLength={5}
              value={campos.codigoPostal}
              onChange={setCampo('codigoPostal')}
            />
          </Field>

          <Field
            label="Facturación"
            htmlFor="facturacionModo"
            error={error('facturacionModo')}
            hint="Asistido solo registra el CFDI. Automático timbra si hay credenciales de Facturama."
          >
            <Select
              id="facturacionModo"
              name="facturacionModo"
              value={campos.facturacionModo}
              onChange={setCampo('facturacionModo')}
            >
              <option value="asistido">Asistido</option>
              <option value="automatico">Automático</option>
            </Select>
          </Field>

          <Field label="Notas" htmlFor="notas" className="sm:col-span-2" error={error('notas')}>
            <Textarea
              id="notas"
              name="notas"
              value={campos.notas}
              onChange={setCampo('notas')}
            />
          </Field>
        </CardContent>
      </Card>
      </form>
    </div>
  );
}
