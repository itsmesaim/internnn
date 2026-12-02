import { generateRosterAction, publishRosterAction, updateForRulesAction } from '@/app/actions'
import type { Issue } from '@/types'
import { MonthStrip } from './month-strip'
import { SubmitButton } from './submit-button'
import { Tabs } from './tabs'

export function Header(props: {
  path: string
  month: string
  status?: string
  issues: Issue[]
  pending: { days: number; coversAdded: number; coversRemoved: number } | null
}) {
  const { pending } = props
  const errors = props.issues.filter((i) => i.severity === 'ERROR').length
  const warnings = props.issues.length - errors
  const title = new Date(`${props.month}-01T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  return (
    <header className="mb-5 space-y-4">
      <Tabs current={props.path} month={props.month} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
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
          {props.status === 'DRAFT' && (
            <form action={publishRosterAction}>
              <input type="hidden" name="month" value={props.month} />
              <button
                className="button disabled:cursor-not-allowed disabled:opacity-50"
                disabled={errors > 0}
                title={errors > 0 ? 'Resolve all errors before publishing' : undefined}
              >
                Publish
              </button>
            </form>
          )}
        </div>
      </div>

      {pending && pending.days + pending.coversAdded + pending.coversRemoved > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-caution bg-[#fff6e0] px-5 py-3"
        >
          <div className="text-sm">
            <p className="text-base font-semibold">This roster is out of date</p>
            <p>
              Rules, assignments or holidays changed. Updating changes {pending.days} day entries,
              adds {pending.coversAdded} backup covers and removes {pending.coversRemoved}. Weekly
              offs and manual edits stay.
            </p>
          </div>
          <form action={updateForRulesAction}>
            <input type="hidden" name="month" value={props.month} />
            <SubmitButton label="Update roster" busy="Updating roster" />
          </form>
        </div>
      )}

      {props.status && (
        <div className="text-right text-sm">
          <a href={`/export?month=${props.month}`} className="text-brand underline">
            Export CSV
          </a>
        </div>
      )}

      {props.status && <MonthStrip month={props.month} issues={props.issues} />}
    </header>
  )
}
