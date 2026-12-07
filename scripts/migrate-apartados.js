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
  CREATE TABLE IF NOT EXISTS apartados (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    token varchar(64) NOT NULL,
    producto_id uuid NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    cantidad integer NOT NULL,
    expira_en timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX IF NOT EXISTS apartados_token_producto ON apartados (token, producto_id);
  CREATE INDEX IF NOT EXISTS apartados_expira ON apartados (expira_en);
`);

console.log('Migración apartados aplicada.');
await sql.end({ timeout: 5 });
