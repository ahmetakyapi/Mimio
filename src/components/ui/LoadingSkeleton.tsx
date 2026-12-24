/** Uygulama paketi inerken görünen iskelet; gerçek kabuğun ölçülerini taşır. */
export function AppLoadingSkeleton() {
  return (
    <div className="app" role="status" aria-label="Yükleniyor">
      <aside className="side" aria-hidden="true">
        <span className="skeleton mb-4 h-9 w-28" />
        {Array.from({ length: 8 }, (_, i) => <span key={i} className="skeleton mb-1.5 h-7 w-full" />)}
      </aside>
      <div className="paper" aria-hidden="true">
        <div className="page">
          <span className="skeleton block h-8 w-52" />
          <span className="skeleton mt-3 block h-4 w-72 max-w-full" />
          <span className="skeleton mt-8 block h-64 w-full" />
          {Array.from({ length: 4 }, (_, i) => <span key={i} className="skeleton mt-4 block h-9 w-full" />)}
        </div>
      </div>
    </div>
  );
}
