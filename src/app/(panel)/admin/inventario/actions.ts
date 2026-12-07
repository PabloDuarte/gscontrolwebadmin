'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/auth';
import { db } from '@/lib/db/control';
import { productos } from '@/lib/db/schema';
import { leerLogoEmpresa, validarFoto } from '@/lib/uploads';

export type EstadoFormulario = {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
};

async function exigirSesion() {
  const sesion = await auth();
  if (!sesion?.user) throw new Error('Sesión no válida');
}

const esquema = z.object({
  clave: z
    .string()
    .trim()
    .min(2, 'Mínimo 2 caracteres')
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Sólo letras, números, guion y guion bajo')
    .transform((v) => v.toUpperCase()),
  modelo: z.string().trim().min(1, 'Requerido').max(120),
  descripcion: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .transform((v) => (v ? v : null)),
  overview: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : null)),
  cantidad: z.coerce.number().int('Debe ser un entero').min(0, 'Mínimo 0'),
  precio: z.coerce.number().min(0, 'Mínimo 0').transform((v) => v.toFixed(2)),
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

export async function guardarProducto(
  _previo: EstadoFormulario | undefined,
  datos: FormData,
): Promise<EstadoFormulario> {
  await exigirSesion();

  const crudo = leer(datos);
  const analisis = esquema.safeParse(crudo);
  if (!analisis.success) {
    return { errores: aplanarErrores(analisis.error) };
  }

  const archivo = datos.get('foto');
  const foto = archivo instanceof File && archivo.size > 0 ? archivo : null;
  const errorFoto = validarFoto(foto, false);
  if (errorFoto) return { errores: { foto: errorFoto.mensaje } };

  const idCrudo = crudo.id?.trim();
  const id = idCrudo && /^[0-9a-f-]{36}$/i.test(idCrudo) ? idCrudo : null;
  const fotoLeida = foto ? await leerLogoEmpresa(foto) : null;
  const valores = {
    ...analisis.data,
    moneda: 'MXN',
    ...(fotoLeida ? { fotoMime: fotoLeida.mime, fotoBytes: fotoLeida.bytes } : {}),
  };

  try {
    if (id) {
      const [actual] = await db
        .select({ id: productos.id })
        .from(productos)
        .where(eq(productos.id, id))
        .limit(1);
      if (!actual) return { mensaje: 'El producto no existe.' };
      await db.update(productos).set(valores).where(eq(productos.id, id));
    } else {
      await db.insert(productos).values(valores);
    }
  } catch (error) {
    const texto = error instanceof Error ? error.message : String(error);
    if (
      texto.includes('23505') ||
      texto.includes('unique constraint') ||
      texto.includes('Duplicate entry')
    ) {
      return { mensaje: 'Ya existe un producto con esa clave.' };
    }
    return { mensaje: texto };
  }

  revalidatePath('/admin/inventario');
  redirect('/admin/inventario');
}
