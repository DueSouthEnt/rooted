export default function FlowersLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-4 w-28 rounded bg-muted" />
      <div className="h-10 w-64 max-w-full rounded bg-muted" />
      <div className="h-24 rounded-2xl border border-border bg-card" />
      <div className="h-64 rounded-2xl border border-border bg-card" />
    </div>
  );
}
