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
  CREATE TABLE IF NOT EXISTS productos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    clave varchar(40) NOT NULL UNIQUE,
    modelo varchar(120) NOT NULL,
    descripcion text,
    overview text,
    cantidad integer NOT NULL DEFAULT 0,
    precio numeric(10, 2) NOT NULL DEFAULT 0.00,
    moneda char(3) NOT NULL DEFAULT 'MXN',
    foto_mime varchar(40),
    foto_bytes bytea,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
`);

console.log('Migración productos aplicada.');
await sql.end({ timeout: 5 });
