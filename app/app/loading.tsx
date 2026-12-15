/** Shown while an app page loads on the server (projects, editor, billing): the same shapes the page will have. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10" aria-busy="true" aria-label="Loading">
      <div className="ke-skel h-10 w-56 rounded-2xl" />
      <div className="ke-skel mt-3 h-4 w-32 rounded-full" />
      <div className="mt-8 flex gap-2">
        <div className="ke-skel h-11 w-72 max-w-full rounded-full" />
        <div className="ke-skel hidden h-9 w-20 rounded-full sm:block" />
        <div className="ke-skel hidden h-9 w-24 rounded-full sm:block" />
      </div>
      <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i}>
            <div className="ke-skel aspect-[9/14] rounded-[22px]" />
            <div className="ke-skel mt-3 h-3.5 w-3/4 rounded-full" />
            <div className="ke-skel mt-2 h-3 w-1/3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
