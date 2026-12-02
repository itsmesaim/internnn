import Link from 'next/link'
import { saveEditAction } from '@/app/actions'
import { ImpactPanel } from '@/components/impact-panel'
import { STATUS_STYLE } from '@/components/status-style'
import { SubmitButton } from '@/components/submit-button'
import { Tabs } from '@/components/tabs'
import { impact } from '@/lib/changes'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { EDIT_STATUSES, previewEdit } from '@/lib/preview'
import {
  entryMap,
  key,
  monthWeeks,
  processLabel,
  requiredStaff,
  staffOn,
  STATUS_NAMES,
  weekday,
} from '@/lib/rules'
import { WEEKDAYS } from '@/lib/setup-fields'
import type { EntryStatus } from '@/types'

export const dynamic = 'force-dynamic'

const CARD = 'rounded-xl border border-line bg-white p-5 shadow-sm'

export default async function EditPage(props: { searchParams: Promise<SearchParams> }) {
  const { employee = '', date = '', status, cover = '' } = await props.searchParams
  const month = date.slice(0, 7)
  const { period, data, pods, saved } = await loadPage({ month })
  const person = data.employees.find((e) => e.id === employee)
  const entries = entryMap(saved?.roster.entries ?? [])
  const entry = entries.get(key(employee, date))

  if (!saved || !person || !entry) {
    return (
      <main className="px-4 pb-8 sm:px-6">
        <Tabs current="/roster" month={month} />
        <p className="mt-5">
          That roster cell does not exist.{' '}
          <Link href="/roster" className="text-brand underline">
            Open the roster
          </Link>
        </p>
      </main>
    )
  }

  const change = status
    ? await previewEdit({
        employeeId: employee,
        date,
        status: status as EntryStatus,
        coverProcessId: cover || undefined,
      })
    : null
  const week = monthWeeks(period.month, period.year).find((w) => w.includes(date)) ?? []
  const assignments = data.assignments.filter((a) => a.employeeId === employee)
  const coverable = assignments.filter((a) => a.role === 'BACKUP')
  const covering = saved.roster.covers.filter((c) => c.employeeId === employee && c.date === date)
  // The processes this decision can affect: their own, plus any they cover that day.
  const affected = data.processes.filter(
    (p) =>
      assignments.some((a) => a.processId === p.id && a.role === 'PRIMARY') ||
      covering.some((c) => c.processId === p.id),
  )
  const longDate = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })

  return (
    <main className="px-4 pb-10 sm:px-6">
      <Tabs current="/roster" month={month} />
      <div className="mx-auto mt-6 max-w-5xl space-y-5">
        <Link href={`/roster?month=${month}`} className="text-sm text-brand underline">
          Back to roster
        </Link>

        <div className="flex flex-wrap items-center gap-4">
          <span
            aria-hidden
            className="grid h-14 w-14 place-items-center rounded-full bg-brand text-xl font-semibold text-white"
          >
            {person.name.slice(0, 1)}
          </span>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{person.name}</h1>
            <p className="text-muted">
              {pods.find((p) => p.id === person.podId)?.name}, usual weekly off{' '}
              {WEEKDAYS[person.weeklyOffDay]}
            </p>
          </div>
        </div>

        <ol className="grid grid-cols-7 gap-1.5" aria-label="This week">
          {week.map((d) => {
            const current = entries.get(key(person.id, d))?.status
            const [short, color] = current ? STATUS_STYLE[current] : ['-', '']
            return (
              <li key={d}>
                <Link
                  href={`/edit?employee=${person.id}&date=${d}`}
                  aria-current={d === date ? 'date' : undefined}
                  className={`block rounded-lg border bg-white p-2 text-center ${
                    d === date ? 'border-brand ring-2 ring-brand' : 'border-line hover:border-brand'
                  }`}
                >
                  <span className="block text-xs text-muted">
                    {WEEKDAYS[weekday(d)].slice(0, 3)} {Number(d.slice(8))}
                  </span>
                  <span className={`mt-1 block rounded-md py-1 text-sm ${color}`}>{short}</span>
                </Link>
              </li>
            )
          })}
        </ol>

        <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-5">
            <section className={CARD}>
              <h2 className="text-lg font-semibold">{longDate}</h2>
              <p className="mb-4 text-sm text-muted">
                Currently {STATUS_NAMES[entry.status].toLowerCase()}
                {entry.manual && ', set by hand'}
              </p>
              <form method="get" className="space-y-4 text-sm">
                <input type="hidden" name="employee" value={employee} />
                <input type="hidden" name="date" value={date} />
                <fieldset>
                  <legend className="mb-2 font-medium">Change to</legend>
                  <div className="flex flex-wrap gap-2">
                    {EDIT_STATUSES.map((s) => (
                      <label
                        key={s}
                        className="cursor-pointer rounded-lg border border-line px-3 py-2 font-medium has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"
                      >
                        <input
                          type="radio"
                          name="status"
                          value={s}
                          defaultChecked={s === (status ?? entry.status)}
                          className="sr-only"
                        />
                        {STATUS_NAMES[s]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {coverable.length > 0 && (
                  <label className="grid max-w-xs gap-1 font-medium">
                    Cover (when working)
                    <select name="cover" defaultValue={cover} className="field font-normal">
                      <option value="">Automatic</option>
                      {coverable.map((a) => (
                        <option key={a.processId} value={a.processId}>
                          {processLabel(data, a.processId)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button className="button-main">Preview change</button>
              </form>
            </section>

            {change && (
              <section className="space-y-3">
                <ImpactPanel result={impact(change.before, change.after)} data={data} />
                <form action={saveEditAction} className="text-sm">
                  <input type="hidden" name="employee" value={employee} />
                  <input type="hidden" name="date" value={date} />
                  <input type="hidden" name="status" value={status} />
                  <input type="hidden" name="cover" value={cover} />
                  <SubmitButton label="Save change" busy="Saving change" />
                  {saved.status === 'PUBLISHED' && (
                    <p className="mt-1 text-caution">
                      Saving returns the published roster to draft.
                    </p>
                  )}
                </form>
              </section>
            )}
          </div>

          <aside className={CARD}>
            <h2 className="mb-3 text-lg font-semibold">Coverage that day</h2>
            {affected.length === 0 && (
              <p className="text-sm text-muted">
                {person.name} owns no process and is not covering one on this day.
              </p>
            )}
            <ul className="divide-y divide-line text-sm">
              {affected.map((p) => {
                const staff = staffOn(data, entries, saved.roster.covers, p.id, date)
                const required = requiredStaff(data, p, date)
                const names = data.employees.filter((e) => staff.has(e.id)).map((e) => e.name)
                return (
                  <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium">{processLabel(data, p.id)}</p>
                      <p className="text-muted">{names.join(', ') || 'Nobody working'}</p>
                    </div>
                    <span
                      className={`whitespace-nowrap rounded-full px-2.5 py-0.5 font-medium ${
                        required === 0
                          ? 'bg-mist text-muted'
                          : staff.size < required
                            ? 'bg-gap text-white'
                            : 'bg-[#dcefe3] text-[#14532d]'
                      }`}
                    >
                      {required === 0 ? 'Closed' : `${staff.size} of ${required}`}
                    </span>
                  </li>
                )
              })}
            </ul>
          </aside>
        </div>
      </div>
    </main>
  )
}
