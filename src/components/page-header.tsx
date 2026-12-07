export function PageHeader({
  titulo,
  descripcion,
  acciones,
  imagen,
  juntoAlTitulo,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: React.ReactNode;
  imagen?: React.ReactNode;
  juntoAlTitulo?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div className="flex min-w-0 items-start gap-4">
        {imagen}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{titulo}</h1>
            {juntoAlTitulo}
          </div>
          {descripcion ? (
            <p className="text-base text-muted-foreground">{descripcion}</p>
          ) : null}
        </div>
      </div>
      {acciones ? <div className="flex shrink-0 items-center gap-2">{acciones}</div> : null}
    </div>
  );
}
