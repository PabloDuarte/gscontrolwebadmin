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
    ADD COLUMN IF NOT EXISTS modelo_cobro varchar(20) NOT NULL DEFAULT 'fijo',
    ADD COLUMN IF NOT EXISTS precio_por_empleado numeric(10, 2);

  ALTER TABLE empresas
    ADD COLUMN IF NOT EXISTS plan_codigo varchar(40),
    ADD COLUMN IF NOT EXISTS max_empleados integer,
    ADD COLUMN IF NOT EXISTS max_adms_devices integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS opencode_api_key_cifrada text,
    ADD COLUMN IF NOT EXISTS regimen_fiscal varchar(3),
    ADD COLUMN IF NOT EXISTS uso_cfdi varchar(4),
    ADD COLUMN IF NOT EXISTS codigo_postal varchar(5),
    ADD COLUMN IF NOT EXISTS stripe_customer_id varchar(80),
    ADD COLUMN IF NOT EXISTS facturacion_modo varchar(20) NOT NULL DEFAULT 'asistido';

  ALTER TABLE suscripciones
    ADD COLUMN IF NOT EXISTS cupo_empleados integer,
    ADD COLUMN IF NOT EXISTS max_adms_devices integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS stripe_subscription_id varchar(80);

  CREATE TABLE IF NOT EXISTS invoices_cfdi (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    empresa_id uuid NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    suscripcion_id uuid REFERENCES suscripciones(id) ON DELETE SET NULL,
    stripe_invoice_id varchar(80),
    facturama_id varchar(80),
    uuid_fiscal varchar(36),
    rfc varchar(13) NOT NULL,
    razon_social varchar(200) NOT NULL,
    regimen_fiscal varchar(3),
    uso_cfdi varchar(4),
    codigo_postal varchar(5),
    subtotal numeric(12, 2) NOT NULL DEFAULT 0,
    iva numeric(12, 2) NOT NULL DEFAULT 0,
    total numeric(12, 2) NOT NULL DEFAULT 0,
    moneda char(3) NOT NULL DEFAULT 'MXN',
    estado varchar(20) NOT NULL DEFAULT 'pendiente',
    modo varchar(20) NOT NULL DEFAULT 'asistido',
    created_at timestamptz NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS idx_invoices_cfdi_empresa ON invoices_cfdi (empresa_id);
  CREATE INDEX IF NOT EXISTS idx_invoices_cfdi_stripe ON invoices_cfdi (stripe_invoice_id);
`);

console.log('Migración Inteclok aplicada.');
await sql.end({ timeout: 5 });
