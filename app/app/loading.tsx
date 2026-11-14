/** Shown while an app page loads on the server (projects, editor, billing). */
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8" aria-busy="true" aria-label="Loading">
      <div className="h-12 w-64 animate-pulse rounded-2xl bg-white/[0.05]" />
      <div className="mt-3 h-4 w-40 animate-pulse rounded-full bg-white/[0.04]" />
      <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="aspect-[9/16] animate-pulse rounded-2xl bg-white/[0.04]" style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    </div>
  );
}
