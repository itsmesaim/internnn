// Deterministic monthly roster generation. Pure: no database, no clock, no randomness.
import type { Cover, Entry, EntryStatus, RosterOutput, ValidationInput } from '@/types'
import {
  approvedLeave,
  brandsOn,
  entryMap,
  isWorking,
  key,
  monthDates,
  monthWeeks,
  primaryProcesses,
  operates,
  requiredStaff,
  staffOn,
  weekday,
} from './rules'
import { validate } from './validator'

/** Manual edits to keep exactly as they are. */
export interface Locked {
  entries: Entry[]
  covers: Cover[]
}

/**
 * Fill shortfalls on one date from backups.
 * Greedy, fewest backups first. This can miss a valid matching when backups are
 * very tight (the gap is then reported, never hidden). Use bipartite matching if that happens.
 */
export function coverDay(
  data: ValidationInput,
  entries: Map<string, Entry>,
  locked: Cover[],
  date: string,
  load: Map<string, number>,
): { covers: Cover[]; shortfall: number } {
  const covers = locked.filter((c) => c.date === date)
  const added: Cover[] = []
  let shortfall = 0
  const backupsOf = (processId: string) =>
    data.assignments.filter((a) => a.processId === processId && a.role === 'BACKUP')
  const processes = [...data.processes].sort(
    (a, b) => backupsOf(a.id).length - backupsOf(b.id).length || a.id.localeCompare(b.id),
  )

  for (const process of processes) {
    const staff = staffOn(data, entries, covers, process.id, date)
    let missing = requiredStaff(data, process, date) - staff.size
    if (missing <= 0) continue

    const podId = data.brands.find((b) => b.id === process.brandId)?.podId
    const candidates = backupsOf(process.id)
      .flatMap((a) => data.employees.filter((e) => e.id === a.employeeId && e.active))
      .filter((e) => !staff.has(e.id) && isWorking(entries, e.id, date))
      .sort(
        (a, b) =>
          Number(b.podId === podId) - Number(a.podId === podId) ||
          (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0) ||
          a.id.localeCompare(b.id),
      )

    for (const person of candidates) {
      if (missing === 0) break
      const brands = brandsOn(data, person.id, date, covers).add(process.brandId)
      if (brands.size > person.maxBrandsPerDay) continue
      const cover = { employeeId: person.id, date, processId: process.id, manual: false }
      covers.push(cover)
      added.push(cover)
      missing--
    }
    shortfall += missing
  }
  return { covers: added, shortfall }
}

/** Status before weekly offs: leave, comp-off, holiday or working. */
export function baseStatus(data: ValidationInput, employeeId: string, date: string): EntryStatus {
  const leave = approvedLeave(data, employeeId, date)
  if (leave) return leave.type === 'COMP_OFF' ? 'COMP_OFF' : 'LEAVE'
  // Pure backups (no primary process) stay working, so 365-day brands can be covered.
  const own = primaryProcesses(data, employeeId)
  const holiday = data.holidays.some((h) => h.date === date)
  return holiday && own.length > 0 && !own.some((p) => operates(data, p, date))
    ? 'HOLIDAY'
    : 'WORKING'
}

export function generateRoster(
  data: ValidationInput,
  month: number,
  year: number,
  locked: Locked = { entries: [], covers: [] },
): RosterOutput {
  const dates = monthDates(month, year)
  const people = data.employees.filter((e) => e.active).sort((a, b) => a.id.localeCompare(b.id))
  const manual = entryMap(locked.entries)
  const entries = new Map<string, Entry>()

  // 1. Leave, comp-off and non-operating holidays. Everything else starts as WORKING.
  for (const person of people) {
    for (const date of dates) {
      const id = key(person.id, date)
      const status = baseStatus(data, person.id, date)
      entries.set(id, manual.get(id) ?? { employeeId: person.id, date, status, manual: false })
    }
  }

  // 2. One weekly off per person per week, never breaking coverage if another day works.
  const noLoad = new Map<string, number>()
  const shortfallOn = (date: string) =>
    coverDay(data, entries, locked.covers, date, noLoad).shortfall

  function isSafe(employeeId: string, date: string): boolean {
    const id = key(employeeId, date)
    const current = entries.get(id)!
    const before = shortfallOn(date)
    entries.set(id, { ...current, status: 'WEEKLY_OFF' })
    const after = shortfallOn(date)
    entries.set(id, current)
    return after <= before
  }

  for (const week of monthWeeks(month, year)) {
    const needsOff = people.filter(
      (p) => !week.some((d) => manual.get(key(p.id, d))?.status === 'WEEKLY_OFF'),
    )
    const open = (id: string) =>
      week.filter((d) => isWorking(entries, id, d) && !manual.has(key(id, d)))
    // Most constrained first: fewest days that keep coverage.
    const safeDays = new Map(
      needsOff.map((p) => [p.id, open(p.id).filter((d) => isSafe(p.id, d)).length]),
    )
    needsOff.sort((a, b) => safeDays.get(a.id)! - safeDays.get(b.id)! || a.id.localeCompare(b.id))

    for (const person of needsOff) {
      const days = open(person.id)
      const onDay = (n: number | null) => days.filter((d) => weekday(d) === n)
      let chosen: string | undefined
      if (week.length < 7) {
        chosen = onDay(person.weeklyOffDay)[0]
      } else {
        const ordered = [
          ...new Set([...onDay(person.preferredOffDay), ...onDay(person.weeklyOffDay), ...days]),
        ]
        // No safe day: give the off anyway and let the validator report the gap.
        chosen = ordered.find((d) => isSafe(person.id, d)) ?? ordered[0]
      }
      if (chosen) entries.get(key(person.id, chosen))!.status = 'WEEKLY_OFF'
    }
  }

  // 3 and 4. Backups cover what is left. Remaining gaps are reported, never hidden.
  const covers: Cover[] = [...locked.covers]
  const load = new Map<string, number>()
  for (const date of dates) {
    for (const cover of coverDay(data, entries, locked.covers, date, load).covers) {
      covers.push(cover)
      load.set(cover.employeeId, (load.get(cover.employeeId) ?? 0) + 1)
    }
  }

  const roster = { month, year, entries: [...entries.values()], covers }
  return { ...roster, issues: validate(data, roster) }
}
