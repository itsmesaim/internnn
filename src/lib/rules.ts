// Date helpers and the rules shared by the scheduler and the validator.
import type { Cover, Entry, EntryStatus, ProcessInput, ValidationInput } from '@/types'

const DAY_MS = 86_400_000

export const iso = (date: Date) => date.toISOString().slice(0, 10)
export const day = (date: string) => new Date(`${date}T00:00:00Z`)

/** "Brand CS", the way a process is named everywhere. */
export function processLabel(data: ValidationInput, processId: string): string {
  const process = data.processes.find((p) => p.id === processId)
  const brand = data.brands.find((b) => b.id === process?.brandId)
  return `${brand?.name} ${process?.type}`
}

export const STATUS_NAMES: Record<EntryStatus, string> = {
  WORKING: 'Working',
  WEEKLY_OFF: 'Weekly off',
  LEAVE: 'Leave',
  COMP_OFF: 'Comp off',
  HOLIDAY: 'Holiday',
}

export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

export function monthDates(month: number, year: number): string[] {
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  return Array.from({ length: count }, (_, i) => addDays(first, i))
}

/** Month dates grouped into Monday-Sunday weeks. Edge weeks can be shorter than 7. */
export function monthWeeks(month: number, year: number): string[][] {
  const weeks: string[][] = []
  for (const date of monthDates(month, year)) {
    if (weeks.length === 0 || weekday(date) === 1) weeks.push([])
    weeks[weeks.length - 1].push(date)
  }
  return weeks
}

export const key = (employeeId: string, date: string) => `${employeeId}|${date}`

export const entryMap = (entries: Entry[]) =>
  new Map(entries.map((e) => [key(e.employeeId, e.date), e]))

export function operates(data: ValidationInput, process: ProcessInput, date: string): boolean {
  if (process.calendar === 'ALL_DAYS') return true
  if (data.holidays.some((h) => h.date === date)) return false
  return process.calendar === 'HOLIDAYS_OFF' || weekday(date) !== 0
}

export const requiredStaff = (data: ValidationInput, process: ProcessInput, date: string) =>
  operates(data, process, date) ? process.minStaff[weekday(date)] : 0

export const approvedLeave = (data: ValidationInput, employeeId: string, date: string) =>
  data.leaves.find((l) => l.employeeId === employeeId && l.date === date && l.status === 'APPROVED')

export const primaryProcesses = (data: ValidationInput, employeeId: string) =>
  data.processes.filter((p) =>
    data.assignments.some(
      (a) => a.employeeId === employeeId && a.processId === p.id && a.role === 'PRIMARY',
    ),
  )

/** Brands a working employee handles that day: own operating processes plus covers. */
export function brandsOn(
  data: ValidationInput,
  employeeId: string,
  date: string,
  covers: Cover[],
): Set<string> {
  const brands = new Set(
    primaryProcesses(data, employeeId)
      .filter((p) => operates(data, p, date))
      .map((p) => p.brandId),
  )
  for (const cover of covers) {
    if (cover.employeeId !== employeeId || cover.date !== date) continue
    const process = data.processes.find((p) => p.id === cover.processId)
    if (process) brands.add(process.brandId)
  }
  return brands
}

export const isWorking = (entries: Map<string, Entry>, employeeId: string, date: string) =>
  entries.get(key(employeeId, date))?.status === 'WORKING'

/** Employees counted on a process that day: working primaries and working backup covers. */
export function staffOn(
  data: ValidationInput,
  entries: Map<string, Entry>,
  covers: Cover[],
  processId: string,
  date: string,
): Set<string> {
  const staff = new Set<string>()
  for (const a of data.assignments) {
    if (a.processId !== processId || !isWorking(entries, a.employeeId, date)) continue
    const covering = covers.some(
      (c) => c.employeeId === a.employeeId && c.processId === processId && c.date === date,
    )
    if (a.role === 'PRIMARY' || covering) staff.add(a.employeeId)
  }
  return staff
}
