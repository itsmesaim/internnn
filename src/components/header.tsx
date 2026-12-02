import Link from 'next/link'
import { generateRosterAction } from '@/app/actions'

const TABS = [
  ['/roster', 'Roster'],
  ['/coverage', 'Coverage'],
  ['/issues', 'Issues'],
]

export function Header(props: {
  path: string
  month: string
  status?: string
  errors: number
  warnings: number
}) {
  return (
    <header className="mb-4 space-y-3">
      <h1 className="text-xl font-semibold">Smart Roster Management</h1>
      <nav className="flex gap-4 border-b text-sm">
        {TABS.map(([href, label]) => (
          <Link
            key={href}
            href={`${href}?month=${props.month}`}
            className={`pb-2 ${props.path === href ? 'border-b-2 border-black font-medium' : 'text-gray-500'}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <form method="get" action={props.path} className="flex gap-2">
          <input
            type="month"
            name="month"
            aria-label="Month"
            defaultValue={props.month}
            className="rounded border px-2 py-1"
          />
          <button className="rounded border px-3 py-1">Open month</button>
        </form>
        <form action={generateRosterAction}>
          <input type="hidden" name="month" value={props.month} />
          <button className="rounded bg-black px-3 py-1 text-white">
            {props.status ? 'Regenerate (keeps manual edits)' : 'Generate roster'}
          </button>
        </form>
        {props.status && (
          <>
            <span className="rounded bg-gray-100 px-2 py-1">{props.status}</span>
            <span className="rounded bg-red-100 px-2 py-1 text-red-800">{props.errors} errors</span>
            <span className="rounded bg-amber-100 px-2 py-1 text-amber-800">
              {props.warnings} warnings
            </span>
          </>
        )}
      </div>
    </header>
  )
}
