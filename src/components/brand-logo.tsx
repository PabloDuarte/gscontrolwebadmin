import { cn } from '@/lib/utils';

export function BrandLogo({
  className,
  priority,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/inteclok-logo.png"
      alt="Inteclok"
      width={249}
      height={60}
      className={cn('h-8 w-auto max-w-full rounded-md bg-white object-contain object-left', className)}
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
  lg: 'h-12 w-52',
} as const;

export function LogoEmpresa({
  src,
  alt,
  className,
  tamano = 'sm',
}: {
  src?: string | null;
  alt: string;
  className?: string;
  tamano?: keyof typeof TAMANO_EMPRESA;
}) {
  const contenedor = cn(
    'flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm dark:bg-white',
    TAMANO_EMPRESA[tamano],
    className,
  );

  if (!src) {
    return (
      <span className={cn(contenedor, 'text-xs font-medium text-muted-foreground')} aria-hidden>
        {alt.slice(0, 1).toUpperCase()}
      </span>
    );
  }

  return (
    <span className={contenedor}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-full w-full object-contain p-1.5" />
    </span>
  );
}
