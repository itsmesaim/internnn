import type { Issue, ProcessInput, Roster, ValidationInput } from '@/types'
import {
  addDays,
  approvedLeave,
  brandsOn,
  entryMap,
  isWorking,
  key,
  monthDates,
  monthWeeks,
  requiredStaff,
  staffOn,
  weekday,
} from './rules'

export function validate(data: ValidationInput, roster: Roster): Issue[] {
  const issues: Issue[] = []
  const entries = entryMap(roster.entries)
  const history = entryMap(data.history ?? [])
  const dates = monthDates(roster.month, roster.year)
  const people = data.employees.filter((e) => e.active).sort((a, b) => a.id.localeCompare(b.id))
  const nameOf = (id: string) => data.employees.find((e) => e.id === id)?.name ?? id
  const error = (issue: Omit<Issue, 'severity' | 'suggestions'>, suggestions: string[] = []) =>
    issues.push({ ...issue, severity: 'ERROR', suggestions })
  const warn = (issue: Omit<Issue, 'severity' | 'suggestions'>) =>
    issues.push({ ...issue, severity: 'WARNING', suggestions: [] })

  // Why a backup can or cannot help with this process on this date.
  function backupOptions(process: ProcessInput, date: string): string[] {
    const backups = data.assignments.filter(
      (a) => a.processId === process.id && a.role === 'BACKUP',
    )
    if (backups.length === 0) return ['No backup is assigned to this process. Assign one.']
    return backups.map(({ employeeId }) => {
      const name = nameOf(employeeId)
      if (approvedLeave(data, employeeId, date)) return `${name}: on approved leave`
      const status = entries.get(key(employeeId, date))?.status
      if (status !== 'WORKING') return `${name}: not working (${status ?? 'no entry'})`
      const limit = data.employees.find((e) => e.id === employeeId)?.maxBrandsPerDay ?? 0
      const brands = brandsOn(data, employeeId, date, roster.covers)
      if (!brands.has(process.brandId) && brands.size >= limit) return `${name}: at brand limit`
      return `${name}: available to cover`
    })
  }

  // Hard: minimum staffing.
  for (const process of data.processes) {
    const brand = data.brands.find((b) => b.id === process.brandId)
    for (const date of dates) {
      const required = requiredStaff(data, process, date)
      const actual = staffOn(data, entries, roster.covers, process.id, date).size
      if (actual >= required) continue
      const away = data.assignments
        .filter((a) => a.processId === process.id && a.role === 'PRIMARY')
        .filter((a) => !isWorking(entries, a.employeeId, date))
        .map((a) => {
          const leave = approvedLeave(data, a.employeeId, date)
          const status = entries.get(key(a.employeeId, date))?.status
          return `${nameOf(a.employeeId)} is ${leave ? 'on approved leave' : `off (${status})`}`
        })
      error(
        {
          code: 'UNDERSTAFFED',
          date,
          brandId: process.brandId,
          processId: process.id,
          message: `${brand?.name} ${process.type} needs ${required} on ${date}, has ${actual}${
            away.length ? `: ${away.join(', ')}` : ''
          }`,
        },
        backupOptions(process, date),
      )
    }
  }

  // Hard: covers must come from a working, assigned employee.
  for (const cover of roster.covers) {
    const assigned = data.assignments.some(
      (a) => a.employeeId === cover.employeeId && a.processId === cover.processId,
    )
    if (assigned && isWorking(entries, cover.employeeId, cover.date)) continue
    error({
      code: 'INVALID_COVER',
      date: cover.date,
      employeeId: cover.employeeId,
      processId: cover.processId,
      message: `${nameOf(cover.employeeId)} cannot cover on ${cover.date}: ${
        assigned ? 'not working' : 'not assigned to the process'
      }`,
    })
  }

  for (const person of people) {
    const base = { employeeId: person.id }

    // Hard: leave and brand limit.
    for (const date of dates) {
      if (!isWorking(entries, person.id, date)) continue
      if (approvedLeave(data, person.id, date)) {
        error({
          ...base,
          code: 'WORKING_ON_LEAVE',
          date,
          message: `${person.name} is scheduled on approved leave on ${date}`,
        })
      }
      const count = brandsOn(data, person.id, date, roster.covers).size
      if (count > person.maxBrandsPerDay) {
        error({
          ...base,
          code: 'BRAND_LIMIT',
          date,
          message: `${person.name} has ${count} brands on ${date}, limit ${person.maxBrandsPerDay}`,
        })
      }
    }

    // Hard: one day off per full week. Soft: where that weekly off landed.
    for (const week of monthWeeks(roster.month, roster.year)) {
      if (week.length === 7 && week.every((d) => isWorking(entries, person.id, d))) {
        error({
          ...base,
          code: 'NO_WEEKLY_OFF',
          date: week[0],
          message: `${person.name} has no day off in the week of ${week[0]}`,
        })
      }
      const preferred = person.preferredOffDay
      for (const date of week) {
        if (entries.get(key(person.id, date))?.status !== 'WEEKLY_OFF') continue
        const day = weekday(date)
        if (preferred !== null && day !== preferred) {
          warn({
            ...base,
            code: 'PREFERRED_OFF_MISSED',
            date,
            message: `${person.name} did not get the preferred off day (week of ${week[0]})`,
          })
        }
        if (day !== person.weeklyOffDay && day !== preferred) {
          warn({
            ...base,
            code: 'OFF_MOVED',
            date,
            message: `${person.name}'s weekly off moved to ${date}`,
          })
        }
      }
    }

    // Soft: more than 6 working days in a row, including the previous month.
    let streak = 0
    for (let d = addDays(dates[0], -1); history.get(key(person.id, d))?.status === 'WORKING';) {
      streak++
      d = addDays(d, -1)
    }
    for (const date of dates) {
      streak = isWorking(entries, person.id, date) ? streak + 1 : 0
      if (streak === 7) {
        warn({
          ...base,
          code: 'CONSECUTIVE_DAYS',
          date,
          message: `${person.name} works more than 6 days in a row (from ${addDays(date, -6)})`,
        })
      }
    }
  }

  for (const cover of roster.covers) {
    const process = data.processes.find((p) => p.id === cover.processId)
    const brand = data.brands.find((b) => b.id === process?.brandId)
    warn({
      code: 'BACKUP_USED',
      date: cover.date,
      employeeId: cover.employeeId,
      processId: cover.processId,
      message: `${nameOf(cover.employeeId)} covers ${brand?.name} ${process?.type} on ${cover.date}`,
    })
  }

  return issues
}
