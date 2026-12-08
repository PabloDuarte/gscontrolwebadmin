import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { inteclokPricing } from '../src/config/inteclokPricing';
import { planes, usuariosAdmin } from '../src/lib/db/schema';

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('Define DATABASE_URL en .env antes de sembrar.');
}

const client = postgres(url, {
  prepare: false,
  max: 1,
  ssl: url.includes('supabase') ? 'require' : undefined,
});
const db = drizzle(client);

const email = (process.env.ADMIN_EMAIL ?? 'pablo.duarte@intecontrol.com').toLowerCase();
const nombre = process.env.ADMIN_NOMBRE ?? 'Pablo Duarte';
const password = process.env.ADMIN_PASSWORD;

if (!password) {
  throw new Error('Define ADMIN_PASSWORD en .env antes de sembrar el administrador.');
}

const minEmpleados = inteclokPricing.empleadosCotizador.min;

const planesInteclok = Object.values(inteclokPricing.planes).map((plan) => ({
  codigo: plan.codigo,
  nombre: plan.nombre,
  descripcion: plan.descripcion,
  precio: plan.precioPorEmpleadoMxn.toFixed(2),
  precioPorEmpleado: plan.precioPorEmpleadoMxn.toFixed(2),
  modeloCobro: 'por_empleado' as const,
  moneda: inteclokPricing.moneda,
  periodicidad: 'mensual' as const,
  maxEmpleados: null,
  maxDispositivos: null,
  maxUsuarios: null,
  minEmpleados,
  descuentoDesde5: '0.00',
  descuentoDesde10: '0.00',
  descuentoDesde25: '15.00',
  descuentoDesde50: '20.00',
  descuentoDesde100: '25.00',
  esPrueba: false,
  estado: 'activo' as const,
}));

const esencial = inteclokPricing.planes.esencial;
const planPrueba = {
  codigo: 'esencial-prueba',
  nombre: 'Esencial prueba',
  descripcion: esencial.descripcion,
  precio: '0.00',
  precioPorEmpleado: '0.00',
  modeloCobro: 'por_empleado' as const,
  moneda: inteclokPricing.moneda,
  periodicidad: 'mensual' as const,
  maxEmpleados: null,
  maxDispositivos: null,
  maxUsuarios: null,
  minEmpleados,
  descuentoDesde5: '0.00',
  descuentoDesde10: '0.00',
  descuentoDesde25: '15.00',
  descuentoDesde50: '20.00',
  descuentoDesde100: '25.00',
  esPrueba: true,
  estado: 'activo' as const,
};

const contrato = inteclokPricing.contratoEmpresarial;
const planContrato = {
  codigo: contrato.codigo,
  nombre: contrato.nombre,
  descripcion: contrato.descripcion,
  precio: '0.00',
  precioPorEmpleado: null,
  modeloCobro: 'fijo' as const,
  moneda: inteclokPricing.moneda,
  periodicidad: 'semestral' as const,
  maxEmpleados: null,
  maxDispositivos: null,
  maxUsuarios: null,
  minEmpleados,
  descuentoDesde5: '0.00',
  descuentoDesde10: '0.00',
  descuentoDesde25: '15.00',
  descuentoDesde50: '20.00',
  descuentoDesde100: '25.00',
  esPrueba: false,
  estado: 'activo' as const,
};

for (const plan of [...planesInteclok, planPrueba, planContrato]) {
  const [existe] = await db.select({ id: planes.id }).from(planes).where(eq(planes.codigo, plan.codigo));
  if (existe) {
    console.log(`Plan ${plan.codigo} ya existe; no se modifica.`);
    continue;
  }
  await db.insert(planes).values(plan);
  console.log(`Plan ${plan.codigo} creado.`);
}

const [admin] = await db
  .select({ id: usuariosAdmin.id })
  .from(usuariosAdmin)
  .where(eq(usuariosAdmin.email, email));

const passwordHash = await bcrypt.hash(password, 12);

if (admin) {
  await db
    .update(usuariosAdmin)
    .set({ nombre, passwordHash, activo: true })
    .where(eq(usuariosAdmin.id, admin.id));
  console.log(`Administrador ${email} actualizado.`);
} else {
  await db.insert(usuariosAdmin).values({ email, nombre, passwordHash, activo: true });
  console.log(`Administrador ${email} creado.`);
}

await client.end({ timeout: 5 });
