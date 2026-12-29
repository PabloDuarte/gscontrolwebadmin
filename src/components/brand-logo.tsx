import { cn } from '@/lib/utils';

export function BrandLogo({
  className,
  priority,
  sobreOscuro = false,
}: {
  className?: string;
  priority?: boolean;
  /** Wordmark blanco para fondos negros (panel, login). */
  sobreOscuro?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={sobreOscuro ? '/brand/inteclok-logo-dark.png' : '/brand/inteclok-logo.png'}
      alt="Inteclok"
      width={249}
      height={60}
      className={cn(
        'h-8 w-auto max-w-full object-contain object-left',
        sobreOscuro ? 'rounded-none bg-transparent' : 'rounded-md bg-white',
        className,
      )}
      {...(priority ? { fetchPriority: 'high' as const } : {})}
    />
  );
}

export function BrandIcon({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/inteclok-icon.png"
      alt=""
      width={550}
      height={545}
      className={cn('size-8 rounded-lg object-cover', className)}
    />
  );
}

const TAMANO_EMPRESA = {
  sm: 'h-8 w-36',
  md: 'h-10 w-44',
  lg: 'h-14 w-60',
} as const;

function CajaLogo({
  src,
  alt,
  tamano,
  className,
  tono,
}: {
  src?: string | null;
  alt: string;
  tamano: keyof typeof TAMANO_EMPRESA;
  className?: string;
  tono: 'claro' | 'oscuro';
}) {
  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-sm',
        TAMANO_EMPRESA[tamano],
        tono === 'oscuro' ? 'bg-[#0b1020] ring-1 ring-white/15' : 'bg-white',
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="absolute inset-0 size-full object-cover object-center" />
      ) : (
        <span
          className={cn(
            'text-xs font-medium',
            tono === 'oscuro' ? 'text-white/50' : 'text-muted-foreground',
          )}
          aria-hidden
        >
          {alt.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}

export function LogoEmpresa({
  src,
  srcOscuro,
  alt,
  className,
  tamano = 'sm',
  fondo = 'auto',
}: {
  src?: string | null;
  /** Logo independiente para modo oscuro. */
  srcOscuro?: string | null;
  alt: string;
  className?: string;
  tamano?: keyof typeof TAMANO_EMPRESA;
  /** `auto` respeta el tema; `claro`/`oscuro` muestra solo esa vista. */
  fondo?: 'auto' | 'claro' | 'oscuro';
}) {
  if (fondo === 'claro') {
    return <CajaLogo src={src} alt={alt} tamano={tamano} className={className} tono="claro" />;
  }
  if (fondo === 'oscuro') {
    return (
      <CajaLogo src={srcOscuro ?? src} alt={alt} tamano={tamano} className={className} tono="oscuro" />
    );
  }

  return (
    <>
      <CajaLogo
        src={src}
        alt={alt}
        tamano={tamano}
        className={cn('dark:hidden', className)}
        tono="claro"
      />
      <CajaLogo
        src={srcOscuro ?? src}
        alt={alt}
        tamano={tamano}
        className={cn('hidden dark:flex', className)}
        tono="oscuro"
      />
    </>
  );
}
