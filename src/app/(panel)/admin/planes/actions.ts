'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db/control';
import { planes, suscripciones } from '@/lib/db/schema';
import { ESTADOS_PLAN, PERIODICIDADES } from '@/lib/dominio';

export type EstadoFormulario = {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
};

async function exigirSesion() {
  const sesion = await auth();
  if (!sesion?.user) throw new Error('Sesión no válida');
}

const enteroOpcional = z.preprocess(
  (v) => (v === undefined || v === null ? '' : v),
  z
    .union([z.literal(''), z.coerce.number().int().min(1, 'Mínimo 1')])
    .transform((v) => (v === '' ? null : v)),
);

const esquemaPlan = z.object({
  codigo: z
    .string()
    .trim()
    .min(2, 'Mínimo 2 caracteres')
    .max(40)
    .regex(/^[a-z0-9_-]+$/, 'Sólo minúsculas, números, guion y guion bajo'),
  nombre: z.string().trim().min(2, 'Requerido').max(120),
  descripcion: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .transform((v) => (v ? v : null)),
  moneda: z.string().trim().length(3),
  periodicidad: z.enum(PERIODICIDADES),
  maxEmpleados: enteroOpcional,
  maxDispositivos: enteroOpcional,
  maxUsuarios: enteroOpcional,
  minEmpleados: z.coerce
    .number()
    .int()
    .min(5, 'Mínimo 5')
    .refine((n) => n % 5 === 0, 'Debe ir de 5 en 5')
    .optional()
    .default(5),
  descuentoDesde5: z.coerce.number().min(0).max(100).optional().default(0),
  descuentoDesde10: z.coerce.number().min(0).max(100).optional().default(0),
  descuentoDesde25: z.coerce.number().min(0).max(100).optional().default(15),
  descuentoDesde50: z.coerce.number().min(0).max(100).optional().default(20),
  descuentoDesde100: z.coerce.number().min(0).max(100).optional().default(25),
  esPrueba: z.coerce.boolean(),
  modeloCobro: z.enum(['fijo', 'por_empleado']),
  precioPorEmpleado: z.preprocess(
    (v) => (v === undefined || v === null ? '' : v),
    z
      .union([z.literal(''), z.coerce.number().min(0)])
      .transform((v) => (v === '' ? null : v.toFixed(2))),
  ),
  estado: z.enum(ESTADOS_PLAN),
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

export async function guardarPlan(
  _previo: EstadoFormulario | undefined,
  datos: FormData,
): Promise<EstadoFormulario> {
  await exigirSesion();

  const crudo = leer(datos);
  const analisis = esquemaPlan.safeParse({
    ...crudo,
    esPrueba: crudo.esPrueba === 'on',
  });

  if (!analisis.success) {
    return { errores: aplanarErrores(analisis.error) };
  }

  if (analisis.data.modeloCobro === 'por_empleado' && !analisis.data.precioPorEmpleado) {
    return { errores: { precioPorEmpleado: 'Indica el precio por empleado' } };
  }

  const {
    descuentoDesde5,
    descuentoDesde10,
    descuentoDesde25,
    descuentoDesde50,
    descuentoDesde100,
  } = analisis.data;
  if (descuentoDesde10 < descuentoDesde5) {
    return { errores: { descuentoDesde10: 'Debe ser mayor o igual al descuento desde 5.' } };
  }
  if (descuentoDesde25 < descuentoDesde10) {
    return { errores: { descuentoDesde25: 'Debe ser mayor o igual al descuento desde 10.' } };
  }
  if (descuentoDesde50 < descuentoDesde25) {
    return { errores: { descuentoDesde50: 'Debe ser mayor o igual al descuento desde 25.' } };
  }
  if (descuentoDesde100 < descuentoDesde50) {
    return { errores: { descuentoDesde100: 'Debe ser mayor o igual al descuento desde 50.' } };
  }

  const valores = {
    ...analisis.data,
    precio: '0.00',
    precioPorEmpleado:
      analisis.data.modeloCobro === 'por_empleado' ? analisis.data.precioPorEmpleado : null,
    descuentoDesde5: descuentoDesde5.toFixed(2),
    descuentoDesde10: descuentoDesde10.toFixed(2),
    descuentoDesde25: descuentoDesde25.toFixed(2),
    descuentoDesde50: descuentoDesde50.toFixed(2),
    descuentoDesde100: descuentoDesde100.toFixed(2),
  };
  const idCrudo = crudo.id?.trim();
  const id =
    idCrudo && /^[0-9a-f-]{36}$/i.test(idCrudo) ? idCrudo : null;

  try {
    if (id) {
      const [actual] = await db
        .select({ codigo: planes.codigo })
        .from(planes)
        .where(eq(planes.id, id))
        .limit(1);
      if (!actual) return { mensaje: 'El plan no existe.' };

      await db.transaction(async (tx) => {
        await tx.update(planes).set(valores).where(eq(planes.id, id));
        if (actual.codigo !== valores.codigo) {
          await tx
            .update(suscripciones)
            .set({ planCodigo: valores.codigo })
            .where(or(eq(suscripciones.planId, id), eq(suscripciones.planCodigo, actual.codigo)));
        }
      });
    } else {
      await db.insert(planes).values(valores);
    }
  } catch (error) {
    const texto = error instanceof Error ? error.message : String(error);
    if (
      texto.includes('23505') ||
      texto.includes('unique constraint') ||
      texto.includes('Duplicate entry')
    ) {
      return { mensaje: 'Ya existe un plan con ese código.' };
    }
    return { mensaje: texto };
  }

  revalidatePath('/admin/planes');
  revalidatePath('/admin/empresas');
  revalidatePath('/admin');
  revalidatePath('/landing');
  revalidatePath('/landing/contratar');
  redirect('/admin/planes');
}
