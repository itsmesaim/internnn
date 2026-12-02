export default function Loading() {
  return (
    <main className="px-4 py-6 sm:px-6" role="status">
      <p className="mb-4 text-sm text-muted">Loading roster data</p>
      <div className="animate-pulse space-y-3 motion-reduce:animate-none">
        <div className="h-10 w-64 rounded-md bg-line" />
        <div className="h-9 rounded-md bg-line" />
        <div className="h-96 rounded-xl bg-mist" />
      </div>
    </main>
  )
}
