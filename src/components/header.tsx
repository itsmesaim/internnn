import Link from 'next/link'
import { generateRosterAction } from '@/app/actions'
import type { Issue } from '@/types'
import { MonthStrip } from './month-strip'
import { SubmitButton } from './submit-button'

const TABS = [
  ['/roster', 'Roster'],
  ['/coverage', 'Coverage'],
  ['/issues', 'Issues'],
]

export function Header(props: { path: string; month: string; status?: string; issues: Issue[] }) {
  const errors = props.issues.filter((i) => i.severity === 'ERROR').length
  const warnings = props.issues.length - errors
  const title = new Date(`${props.month}-01T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  return (
    <header className="mb-5 space-y-4">
      <nav className="-mx-4 flex gap-1 border-b border-line px-4 text-sm sm:-mx-6 sm:px-6">
        {TABS.map(([href, label]) => (
          <Link
            key={href}
            href={`${href}?month=${props.month}`}
            aria-current={props.path === href ? 'page' : undefined}
            className={`border-b-2 px-3 py-3 font-medium ${
              props.path === href ? 'border-brand text-ink' : 'border-transparent text-muted'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted">
            {!props.status ? (
              'No roster yet'
            ) : (
              <>
                {props.status === 'DRAFT' ? 'Draft' : 'Published'},{' '}
                <span className={errors ? 'font-semibold text-gap' : ''}>
                  {errors} {errors === 1 ? 'error' : 'errors'}
                </span>
                , <span className="text-caution">{warnings} warnings</span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <form method="get" action={props.path} className="flex gap-2">
            <input
              type="month"
              name="month"
              aria-label="Month"
              defaultValue={props.month}
              className="field"
            />
            <button className="button">Open month</button>
          </form>
          <form action={generateRosterAction}>
            <input type="hidden" name="month" value={props.month} />
            <SubmitButton
              label={props.status ? 'Regenerate roster' : 'Generate roster'}
              busy="Generating roster"
            />
          </form>
        </div>
      </div>

      {props.status && <MonthStrip month={props.month} issues={props.issues} />}
    </header>
  )
}
