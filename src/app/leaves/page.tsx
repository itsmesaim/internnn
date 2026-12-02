import Link from 'next/link'
import { addLeaveAction, decideLeaveAction } from '@/app/actions'
import { Header } from '@/components/header'
import { ImpactPanel } from '@/components/impact-panel'
import { SubmitButton } from '@/components/submit-button'
import { impact } from '@/lib/changes'
import { db } from '@/lib/db'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { previewLeave } from '@/lib/preview'
import { iso, monthDates } from '@/lib/rules'
import type { LeaveStatus } from '@/types'

export const dynamic = 'force-dynamic'

const VERB: Record<LeaveStatus, string> = {
  APPROVED: 'Approve',
  REJECTED: 'Reject',
  PENDING: 'Move to pending',
}

export default async function LeavesPage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams
  const { period, data, saved, issues, pending } = await loadPage(searchParams)
  const dates = monthDates(period.month, period.year)
  const leaves = await db.leave.findMany({
    where: { date: { gte: new Date(dates[0]), lte: new Date(dates[dates.length - 1]) } },
    orderBy: [{ date: 'asc' }, { employeeId: 'asc' }],
  })
  const nameOf = new Map(data.employees.map((e) => [e.id, e.name]))
  const { leave = '', to } = searchParams
  const change = leave && to ? await previewLeave(leave, to as LeaveStatus) : null

  return (
    <main className="px-4 pb-8 sm:px-6">
      <Header
        path="/leaves"
        month={period.value}
        status={saved?.status}
        issues={issues}
        pending={pending}
      />

      {change && (
        <div className="mb-5 max-w-2xl space-y-2">
          <h2 className="text-base font-semibold">
            {VERB[to as LeaveStatus]} leave: {nameOf.get(change.leave.employeeId)} on {change.date}
          </h2>
          {change.before && change.after ? (
            <ImpactPanel result={impact(change.before, change.after)} data={change.after.data} />
          ) : (
            <p className="text-sm text-muted">No roster for this month yet.</p>
          )}
          <form action={decideLeaveAction} className="flex items-center gap-3 text-sm">
            <input type="hidden" name="leave" value={leave} />
            <input type="hidden" name="status" value={to} />
            <SubmitButton label="Confirm" busy="Saving" />
            <Link href={`/leaves?month=${period.value}`} className="text-brand underline">
              Cancel
            </Link>
          </form>
        </div>
      )}

      <form action={addLeaveAction} className="mb-5 flex flex-wrap items-end gap-2 text-sm">
        <label className="grid gap-1">
          Employee
          <select name="employee" required className="field">
            {data.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Type
          <select name="type" className="field">
            <option value="PLANNED">planned leave</option>
            <option value="COMP_OFF">comp off</option>
            <option value="UNAVAILABLE">unavailable</option>
          </select>
        </label>
        <label className="grid gap-1">
          From
          <input type="date" name="from" required defaultValue={dates[0]} className="field" />
        </label>
        <label className="grid gap-1">
          To (optional)
          <input type="date" name="to" className="field" />
        </label>
        <SubmitButton label="Add request" busy="Adding request" />
      </form>

      {leaves.length === 0 ? (
        <p className="text-muted">No leave requests this month.</p>
      ) : (
        <ul className="max-w-3xl divide-y divide-line border-y border-line text-sm">
          {leaves.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="w-28 tabular-nums">{iso(l.date)}</span>
              <span className="w-28 font-medium">{nameOf.get(l.employeeId)}</span>
              <span className="w-28 text-muted">{l.type.toLowerCase().replace('_', ' ')}</span>
              <span className="w-24">{l.status.toLowerCase()}</span>
              {(['APPROVED', 'REJECTED'] as const)
                .filter((s) => s !== l.status)
                .map((s) => (
                  <Link
                    key={s}
                    href={`/leaves?month=${period.value}&leave=${l.id}&to=${s}`}
                    className="text-brand underline"
                  >
                    {VERB[s]}
                  </Link>
                ))}
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
