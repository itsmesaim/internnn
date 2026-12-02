import Link from 'next/link'
import { monthDates, weekday } from '@/lib/rules'
import type { Issue } from '@/types'

/** One block per day. A red block is a day with a coverage error. */
export function MonthStrip({ month, issues }: { month: string; issues: Issue[] }) {
  const [year, number] = month.split('-').map(Number)
  const errors = new Map<string, number>()
  for (const issue of issues) {
    if (issue.severity === 'ERROR') errors.set(issue.date, (errors.get(issue.date) ?? 0) + 1)
  }

  return (
    <ol className="flex gap-0.5" aria-label="Errors by day">
      {monthDates(number, year).map((date) => {
        const count = errors.get(date) ?? 0
        const label = `${date}: ${count === 0 ? 'no errors' : `${count} errors`}`
        const color = count
          ? 'bg-gap text-white'
          : weekday(date) === 0
            ? 'bg-line text-ink'
            : 'bg-mist text-muted'
        return (
          <li key={date} className="min-w-0 flex-1">
            <Link
              href={`/issues?month=${month}`}
              title={label}
              aria-label={label}
              className={`block rounded-sm py-2 text-center font-narrow text-xs ${color}`}
            >
              {Number(date.slice(8))}
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
