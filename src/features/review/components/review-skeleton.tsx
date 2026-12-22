/** Loading reserves the final layout: same column, same card height. */
export function ReviewSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading your review queue"
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
      role="status"
    >
      <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/3 animate-pulse rounded-full bg-saffron/60" />
      </div>
      <div className="flex items-center justify-between">
        <div className="h-4 w-28 animate-pulse rounded bg-muted" />
        <div className="h-4 w-16 animate-pulse rounded bg-muted" />
      </div>
      <div className="min-h-[22rem] animate-pulse rounded-xl border border-border/70 bg-card/40" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            className="h-16 animate-pulse rounded-xl border border-border/70 bg-card/40"
            key={index}
          />
        ))}
      </div>
      <span className="sr-only">Loading your review queue</span>
    </div>
  );
}
