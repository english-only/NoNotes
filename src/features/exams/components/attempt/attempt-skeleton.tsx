export function AttemptSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-8 w-52 animate-pulse rounded-md bg-muted/60" />
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="space-y-3">
          {[0, 1, 2].map((row) => (
            <div className="h-44 animate-pulse rounded-xl border border-border/60 bg-muted/25" key={row} />
          ))}
        </div>
        <div className="hidden h-64 animate-pulse rounded-xl border border-border/60 bg-muted/25 lg:block" />
      </div>
      <span className="sr-only" role="status">
        Loading the paper…
      </span>
    </div>
  );
}
