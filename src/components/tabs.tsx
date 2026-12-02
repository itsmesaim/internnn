import Link from 'next/link'

const TABS = [
  ['/roster', 'Roster'],
  ['/coverage', 'Coverage'],
  ['/issues', 'Issues'],
  ['/leaves', 'Leaves'],
  ['/setup', 'Setup'],
]

/** Top bar shared by every screen. */
export function Tabs({ current, month }: { current?: string; month?: string }) {
  return (
    <nav
      aria-label="Main"
      className="-mx-4 flex items-center gap-1 overflow-x-auto bg-ink px-4 py-2 text-sm sm:-mx-6 sm:px-6"
    >
      <Link href="/" className="mr-4 whitespace-nowrap font-semibold text-white">
        Roster Management
      </Link>
      {TABS.map(([href, label]) => (
        <Link
          key={href}
          href={month ? `${href}?month=${month}` : href}
          aria-current={current === href ? 'page' : undefined}
          className={`rounded-md px-3 py-1.5 font-medium ${
            current === href ? 'bg-white text-ink' : 'text-white/75 hover:bg-white/10'
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
