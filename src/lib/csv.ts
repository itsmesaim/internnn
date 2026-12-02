import type { Roster, ValidationInput } from '@/types'
import { entryMap, key, monthDates, processLabel } from './rules'

/** Quote every cell, and stop spreadsheet apps from running a value as a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

/** One row per employee, one column per day. Backup covers follow the status. */
export function rosterCsv(data: ValidationInput, roster: Roster): string {
  const dates = monthDates(roster.month, roster.year)
  const entries = entryMap(roster.entries)
  const rows = data.employees
    .filter((e) => dates.some((d) => entries.has(key(e.id, d))))
    .map((e) => [
      e.name,
      e.email,
      ...dates.map((d) => {
        const covers = roster.covers
          .filter((c) => c.employeeId === e.id && c.date === d)
          .map((c) => processLabel(data, c.processId))
        const status = entries.get(key(e.id, d))?.status ?? ''
        return covers.length ? `${status} (covers ${covers.join('; ')})` : status
      }),
    ])
  return [['Employee', 'Email', ...dates], ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')
}
