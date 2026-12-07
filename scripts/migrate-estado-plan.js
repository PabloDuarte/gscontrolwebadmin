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
  DO $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_plan') THEN
      CREATE TYPE estado_plan AS ENUM ('activo', 'inactivo', 'cancelado');
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'planes' AND column_name = 'estado'
    ) THEN
      ALTER TABLE planes ADD COLUMN estado estado_plan;
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'planes' AND column_name = 'activo'
    ) THEN
      UPDATE planes
      SET estado = CASE
        WHEN activo THEN 'activo'::estado_plan
        ELSE 'inactivo'::estado_plan
      END
      WHERE estado IS NULL;
      ALTER TABLE planes DROP COLUMN activo;
    END IF;

    UPDATE planes SET estado = 'activo' WHERE estado IS NULL;
    ALTER TABLE planes ALTER COLUMN estado SET DEFAULT 'activo';
    ALTER TABLE planes ALTER COLUMN estado SET NOT NULL;
  END $$;
`);

console.log('Migración estado_plan aplicada.');
await sql.end({ timeout: 5 });
