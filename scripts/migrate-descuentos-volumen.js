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
    ADD COLUMN IF NOT EXISTS descuento_desde_5 numeric(5, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS descuento_desde_25 numeric(5, 2) NOT NULL DEFAULT 15.00,
    ADD COLUMN IF NOT EXISTS descuento_desde_100 numeric(5, 2) NOT NULL DEFAULT 25.00;
`);

await sql.unsafe(`
  UPDATE planes
  SET descuento_desde_50 = 20.00
  WHERE descuento_desde_50 IS NULL OR descuento_desde_50 = 0;
`);

console.log('Migración descuentos por volumen (5/25/100) aplicada.');
await sql.end({ timeout: 5 });
