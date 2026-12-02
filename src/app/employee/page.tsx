import Link from 'next/link'
import { Tabs } from '@/components/tabs'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { entryMap, key, monthDates, processLabel, STATUS_NAMES, weekday } from '@/lib/rules'
import { WEEKDAYS } from '@/lib/setup-fields'

export const dynamic = 'force-dynamic'

export default async function EmployeePage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams
  const { period, data, saved } = await loadPage(searchParams)
  const person = data.employees.find((e) => e.id === searchParams.id)
  const back = (
    <Link href={`/roster?month=${period.value}`} className="text-brand underline">
      Back to roster
    </Link>
  )
  if (!person || !saved) {
    return (
      <main className="p-6 text-sm">
        <p className="mb-2">No roster found for this employee and month.</p>
        {back}
      </main>
    )
  }

  const entries = entryMap(saved.roster.entries)
  const dates = monthDates(period.month, period.year)
  const count = (status: string) =>
    dates.filter((d) => entries.get(key(person.id, d))?.status === status).length

  return (
    <main className="px-4 pb-8 sm:px-6">
      <Tabs current="/roster" month={period.value} />
      <div className="mt-5 max-w-2xl space-y-4 text-sm">
        {back}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{person.name}</h1>
          <p className="text-muted">
            {Object.entries(STATUS_NAMES)
              .map(([status, name]) => `${name.toLowerCase()} ${count(status)}`)
              .join(', ')}
          </p>
          <p className="mt-1">
            {data.assignments
              .filter((a) => a.employeeId === person.id)
              .map((a) => `${processLabel(data, a.processId)} (${a.role.toLowerCase()})`)
              .join(', ') || 'No assignments'}
          </p>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {dates.map((date) => {
            const status = entries.get(key(person.id, date))?.status
            const holiday = data.holidays.find((h) => h.date === date)?.name
            const covers = saved.roster.covers
              .filter((c) => c.employeeId === person.id && c.date === date)
              .map((c) => processLabel(data, c.processId))
            return (
              <li key={date} className="flex gap-3 py-1.5">
                <span className="w-40 tabular-nums">
                  {date} {WEEKDAYS[weekday(date)].slice(0, 3)}
                </span>
                <span className={`w-24 ${status === 'WORKING' ? '' : 'font-semibold'}`}>
                  {status ? STATUS_NAMES[status] : 'Not rostered'}
                </span>
                <span className="text-muted">
                  {[holiday, covers.length && `covers ${covers.join(', ')}`]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </main>
  )
}
