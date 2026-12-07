import 'dotenv/config';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Falta DATABASE_URL');
  process.exit(1);
}

const sql = postgres(url, {
  prepare: false,
  max: 1,
  ssl: url.includes('supabase') ? 'require' : undefined,
});

await sql.unsafe(`
  ALTER TABLE planes
    ADD COLUMN IF NOT EXISTS min_empleados integer NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS descuento_desde_10 numeric(5, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS descuento_desde_50 numeric(5, 2) NOT NULL DEFAULT 0.00;
`);

console.log('Migración descuentos por empleados aplicada.');
await sql.end({ timeout: 5 });
