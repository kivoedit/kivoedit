/** Shown while an app page loads on the server (projects, editor, billing): the same shapes the page will have. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-48 animate-pulse rounded-2xl bg-night-4/70" />
      <div className="mt-3 h-4 w-28 animate-pulse rounded-full bg-night-4/70" />
      <div className="mt-8 flex gap-2">
        <div className="h-11 w-72 max-w-full animate-pulse rounded-full bg-night-4/70" />
        <div className="hidden h-9 w-20 animate-pulse rounded-full bg-night-4/70 sm:block" />
      </div>
      <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i}>
            <div className="aspect-[9/14] animate-pulse rounded-[20px] bg-night-4/70" style={{ animationDelay: `${i * 60}ms` }} />
            <div className="mt-3 h-3.5 w-3/4 animate-pulse rounded-full bg-night-4/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
