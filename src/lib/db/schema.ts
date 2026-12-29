import {
  boolean,
  char,
  date,
  index,
  integer,
  uniqueIndex,
  numeric,
  customType,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  ESTADOS_EMPRESA,
  ESTADOS_PLAN,
  ESTADOS_SUSCRIPCION,
  PERIODICIDADES,
} from '../dominio';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
  fromDriver(value: unknown): Buffer {
    if (Buffer.isBuffer(value)) return value;
    if (value instanceof Uint8Array) return Buffer.from(value);
    throw new Error('logo_bytes no legible');
  },
});

export const estadoEmpresaEnum = pgEnum('estado_empresa', ESTADOS_EMPRESA);
export const estadoPlanEnum = pgEnum('estado_plan', ESTADOS_PLAN);
export const estadoSuscripcionEnum = pgEnum('estado_suscripcion', ESTADOS_SUSCRIPCION);
export const periodicidadEnum = pgEnum('periodicidad', PERIODICIDADES);

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow()
    .$onUpdateFn(() => new Date()),
};

/** Cuentas de INTECONAYC. Se crean desde el seed, no hay alta publica. */
export const usuariosAdmin = pgTable('usuarios_admin', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 190 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  nombre: varchar('nombre', { length: 150 }).notNull(),
  activo: boolean('activo').notNull().default(true),
  ultimoAcceso: timestamp('ultimo_acceso', { withTimezone: true, mode: 'date' }),
  tokenRecuperacion: varchar('token_recuperacion', { length: 64 }),
  tokenExpira: timestamp('token_expira', { withTimezone: true, mode: 'date' }),
  ...timestamps,
});

/** Tenant raíz: la llave `id` es la que irá en `empresa_id` del producto. */
export const empresas = pgTable(
  'empresas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    codigo: varchar('codigo', { length: 40 }).notNull().unique(),
    nombreComercial: varchar('nombre_comercial', { length: 150 }).notNull(),
    razonSocial: varchar('razon_social', { length: 200 }),
    rfc: varchar('rfc', { length: 13 }).notNull().unique(),
    contactoNombre: varchar('contacto_nombre', { length: 150 }),
    contactoEmail: varchar('contacto_email', { length: 190 }),
    contactoTelefono: varchar('contacto_telefono', { length: 40 }),
    estado: estadoEmpresaEnum('estado').notNull().default('activo'),
    fechaAlta: date('fecha_alta', { mode: 'string' }).notNull(),
    logoPath: varchar('logo_path', { length: 255 }),
    logoMime: varchar('logo_mime', { length: 40 }),
    logoBytes: bytea('logo_bytes'),
    /** Wordmark para fondos claros. */
    logoOscuroPath: varchar('logo_oscuro_path', { length: 255 }),
    logoOscuroMime: varchar('logo_oscuro_mime', { length: 40 }),
    logoOscuroBytes: bytea('logo_oscuro_bytes'),
    notas: text('notas'),
    /** Código del plan vigente (`esencial`, `pro` u otro). Lo copia la suscripción activa. */
    planCodigo: varchar('plan_codigo', { length: 40 }),
    /** Cupo contratado: activos e inactivos (resguardo). Eliminar borra registros. No es por instalaciones PWA. */
    maxEmpleados: integer('max_empleados'),
    /** Unidades de reloj físico Push/ADMS habilitadas. 0 = ninguna. */
    maxAdmsDevices: integer('max_adms_devices').notNull().default(0),
    /** OpenCode BYOK cifrada (AES-256-GCM). Nunca se muestra en claro. */
    opencodeApiKeyCifrada: text('opencode_api_key_cifrada'),
    regimenFiscal: varchar('regimen_fiscal', { length: 3 }),
    usoCfdi: varchar('uso_cfdi', { length: 4 }),
    codigoPostal: varchar('codigo_postal', { length: 5 }),
    stripeCustomerId: varchar('stripe_customer_id', { length: 80 }),
    facturacionModo: varchar('facturacion_modo', { length: 20 }).notNull().default('asistido'),
    ...timestamps,
  },
  (t) => [index('idx_empresas_estado').on(t.estado)],
);

export const planes = pgTable('planes', {
  id: uuid('id').primaryKey().defaultRandom(),
  codigo: varchar('codigo', { length: 40 }).notNull().unique(),
  nombre: varchar('nombre', { length: 120 }).notNull(),
  descripcion: text('descripcion'),
  precio: numeric('precio', { precision: 10, scale: 2 }).notNull().default('0.00'),
  moneda: char('moneda', { length: 3 }).notNull().default('MXN'),
  periodicidad: periodicidadEnum('periodicidad').notNull().default('mensual'),
  maxEmpleados: integer('max_empleados'),
  maxDispositivos: integer('max_dispositivos'),
  maxUsuarios: integer('max_usuarios'),
  /** Si es true, la primera suscripción con este plan se guarda en estado prueba. */
  esPrueba: boolean('es_prueba').notNull().default(false),
  /** `fijo` = precio × meses. `por_empleado` = cupo × precio_por_empleado × meses. */
  modeloCobro: varchar('modelo_cobro', { length: 20 }).notNull().default('fijo'),
  precioPorEmpleado: numeric('precio_por_empleado', { precision: 10, scale: 2 }),
  /** Cupo mínimo contratable en landing/cotizador. El precio base aplica desde aquí. */
  minEmpleados: integer('min_empleados').notNull().default(5),
  /** % de descuento por volumen (empleados activos e inactivos). */
  descuentoDesde5: numeric('descuento_desde_5', { precision: 5, scale: 2 }).notNull().default('0.00'),
  descuentoDesde10: numeric('descuento_desde_10', { precision: 5, scale: 2 }).notNull().default('0.00'),
  descuentoDesde25: numeric('descuento_desde_25', { precision: 5, scale: 2 }).notNull().default('15.00'),
  descuentoDesde50: numeric('descuento_desde_50', { precision: 5, scale: 2 }).notNull().default('20.00'),
  descuentoDesde100: numeric('descuento_desde_100', { precision: 5, scale: 2 }).notNull().default('25.00'),
  estado: estadoPlanEnum('estado').notNull().default('activo'),
  ...timestamps,
});

/** Productos y relojes disponibles de entrega. */
export const productos = pgTable('productos', {
  id: uuid('id').primaryKey().defaultRandom(),
  clave: varchar('clave', { length: 40 }).notNull().unique(),
  modelo: varchar('modelo', { length: 120 }).notNull(),
  descripcion: text('descripcion'),
  overview: text('overview'),
  cantidad: integer('cantidad').notNull().default(0),
  precio: numeric('precio', { precision: 10, scale: 2 }).notNull().default('0.00'),
  moneda: char('moneda', { length: 3 }).notNull().default('MXN'),
  fotoMime: varchar('foto_mime', { length: 40 }),
  fotoBytes: bytea('foto_bytes'),
  ...timestamps,
});

/** Existencia retenida desde el cotizador. Vence a las 2 horas si no se contrata. */
export const apartados = pgTable(
  'apartados',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    token: varchar('token', { length: 64 }).notNull(),
    productoId: uuid('producto_id')
      .notNull()
      .references(() => productos.id, { onDelete: 'cascade' }),
    cantidad: integer('cantidad').notNull(),
    expiraEn: timestamp('expira_en', { withTimezone: true, mode: 'date' }).notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('apartados_token_producto').on(t.token, t.productoId),
    index('apartados_expira').on(t.expiraEn),
  ],
);

export const suscripciones = pgTable(
  'suscripciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    planId: uuid('plan_id')
      .notNull()
      .references(() => planes.id),
    planNombre: varchar('plan_nombre', { length: 120 }).notNull().default(''),
    planCodigo: varchar('plan_codigo', { length: 40 }),
    estado: estadoSuscripcionEnum('estado').notNull().default('activa'),
    fechaInicio: date('fecha_inicio', { mode: 'string' }).notNull(),
    fechaFin: date('fecha_fin', { mode: 'string' }).notNull(),
    precio: numeric('precio', { precision: 10, scale: 2 }).notNull().default('0.00'),
    moneda: char('moneda', { length: 3 }).notNull().default('MXN'),
    periodicidad: periodicidadEnum('periodicidad').notNull().default('mensual'),
    renovacionAutomatica: boolean('renovacion_automatica').notNull().default(false),
    /** Empleados contratados cuando el plan cobra por empleado. */
    cupoEmpleados: integer('cupo_empleados'),
    maxAdmsDevices: integer('max_adms_devices').notNull().default(0),
    stripeSubscriptionId: varchar('stripe_subscription_id', { length: 80 }),
    notas: text('notas'),
    ...timestamps,
  },
  (t) => [
    index('idx_suscripciones_empresa').on(t.empresaId),
    index('idx_suscripciones_fin').on(t.fechaFin),
  ],
);

/** CFDI 4.0 ligado a un cobro. El timbrado automático solo corre si hay credenciales. */
export const invoicesCfdi = pgTable(
  'invoices_cfdi',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    suscripcionId: uuid('suscripcion_id').references(() => suscripciones.id, {
      onDelete: 'set null',
    }),
    stripeInvoiceId: varchar('stripe_invoice_id', { length: 80 }),
    facturamaId: varchar('facturama_id', { length: 80 }),
    uuidFiscal: varchar('uuid_fiscal', { length: 36 }),
    rfc: varchar('rfc', { length: 13 }).notNull(),
    razonSocial: varchar('razon_social', { length: 200 }).notNull(),
    regimenFiscal: varchar('regimen_fiscal', { length: 3 }),
    usoCfdi: varchar('uso_cfdi', { length: 4 }),
    codigoPostal: varchar('codigo_postal', { length: 5 }),
    subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull().default('0.00'),
    iva: numeric('iva', { precision: 12, scale: 2 }).notNull().default('0.00'),
    total: numeric('total', { precision: 12, scale: 2 }).notNull().default('0.00'),
    moneda: char('moneda', { length: 3 }).notNull().default('MXN'),
    estado: varchar('estado', { length: 20 }).notNull().default('pendiente'),
    modo: varchar('modo', { length: 20 }).notNull().default('asistido'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_invoices_cfdi_empresa').on(t.empresaId),
    index('idx_invoices_cfdi_stripe').on(t.stripeInvoiceId),
  ],
);

export type Empresa = typeof empresas.$inferSelect;
export type Plan = typeof planes.$inferSelect;
export type Producto = typeof productos.$inferSelect;
export type Suscripcion = typeof suscripciones.$inferSelect;
export type InvoiceCfdi = typeof invoicesCfdi.$inferSelect;
export type UsuarioAdmin = typeof usuariosAdmin.$inferSelect;
