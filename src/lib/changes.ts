// Changes to an existing roster. Only the affected date is recomputed. Pure.
import type { Cover, Entry, EntryStatus, Issue, Roster, ValidationInput } from '@/types'
import { approvedLeave, entryMap, key, monthDates, requiredStaff, staffOn } from './rules'
import { baseStatus, coverDay } from './scheduler'
import { validate } from './validator'

export interface CellEdit {
  employeeId: string
  date: string
  status: EntryStatus
  /** Process this person should cover that day. Empty keeps covers automatic. */
  coverProcessId?: string
}

/**
 * Keep covers that are still valid and needed, then fill new shortfalls from backups.
 * Weekly offs of other people are never moved here.
 */
function refreshCovers(data: ValidationInput, roster: Roster, date: string): Cover[] {
  const entries = entryMap(roster.entries)
  const assigned = (c: Cover) =>
    data.assignments.some((a) => a.employeeId === c.employeeId && a.processId === c.processId)
  let kept = roster.covers.filter(
    (c) =>
      c.date === date &&
      (c.manual || (assigned(c) && entries.get(key(c.employeeId, date))?.status === 'WORKING')),
  )
  for (const cover of kept.filter((c) => !c.manual)) {
    const process = data.processes.find((p) => p.id === cover.processId)
    const others = kept.filter((c) => c !== cover)
    if (
      process &&
      staffOn(data, entries, others, process.id, date).size >= requiredStaff(data, process, date)
    ) {
      kept = others
    }
  }
  const load = new Map<string, number>()
  for (const c of roster.covers) load.set(c.employeeId, (load.get(c.employeeId) ?? 0) + 1)
  const added = coverDay(data, entries, kept, date, load).covers
  return [...roster.covers.filter((c) => c.date !== date), ...kept, ...added]
}

function withEntry(roster: Roster, entry: Entry): Roster {
  const others = roster.entries.filter(
    (e) => e.employeeId !== entry.employeeId || e.date !== entry.date,
  )
  return { ...roster, entries: [...others, entry] }
}

export function applyEdit(data: ValidationInput, roster: Roster, edit: CellEdit): Roster {
  const { employeeId, date, status, coverProcessId } = edit
  let next = withEntry(roster, { employeeId, date, status, manual: true })
  // A person who is not working cannot keep a cover. A chosen cover replaces their others.
  next = {
    ...next,
    covers: next.covers.filter(
      (c) =>
        c.employeeId !== employeeId || c.date !== date || (status === 'WORKING' && !coverProcessId),
    ),
  }
  if (status === 'WORKING' && coverProcessId) {
    next.covers.push({ employeeId, date, processId: coverProcessId, manual: true })
  }
  return { ...next, covers: refreshCovers(data, next, date) }
}

/** `data` must already contain the new leave decision. Manual entries are kept. */
export function applyLeaveChange(
  data: ValidationInput,
  roster: Roster,
  employeeId: string,
  date: string,
): Roster {
  const entry = roster.entries.find((e) => e.employeeId === employeeId && e.date === date)
  if (!entry) return roster
  const wasLeave = entry.status === 'LEAVE' || entry.status === 'COMP_OFF'
  let next = roster
  if (!entry.manual && (approvedLeave(data, employeeId, date) || wasLeave)) {
    next = withEntry(roster, { ...entry, status: baseStatus(data, employeeId, date) })
  }
  return { ...next, covers: refreshCovers(data, next, date) }
}

export interface Impact {
  newErrors: Issue[]
  resolvedErrors: Issue[]
  addedCovers: Cover[]
  removedCovers: Cover[]
  errorsAfter: number
}

export function impact(
  before: { data: ValidationInput; roster: Roster },
  after: { data: ValidationInput; roster: Roster },
): Impact {
  const errors = (s: typeof before) =>
    validate(s.data, s.roster).filter((i) => i.severity === 'ERROR')
  const id = (i: Issue) => [i.code, i.date, i.processId, i.employeeId].join('|')
  const coverId = (c: Cover) => [c.employeeId, c.date, c.processId].join('|')
  const old = errors(before)
  const now = errors(after)
  const oldIds = new Set(old.map(id))
  const nowIds = new Set(now.map(id))
  const oldCovers = new Set(before.roster.covers.map(coverId))
  const nowCovers = new Set(after.roster.covers.map(coverId))
  return {
    newErrors: now.filter((i) => !oldIds.has(id(i))),
    resolvedErrors: old.filter((i) => !nowIds.has(id(i))),
    addedCovers: after.roster.covers.filter((c) => !oldCovers.has(coverId(c))),
    removedCovers: before.roster.covers.filter((c) => !nowCovers.has(coverId(c))),
    errorsAfter: now.length,
  }
}

/**
 * Bring a roster in line with changed rules, assignments or holidays.
 * Weekly offs, leave decisions and manual edits stay as they are.
 */
export function applyRuleChanges(data: ValidationInput, roster: Roster): Roster {
  const dates = monthDates(roster.month, roster.year)
  const existing = entryMap(roster.entries)
  const entries: Entry[] = []
  for (const person of data.employees) {
    for (const date of dates) {
      const old = existing.get(key(person.id, date))
      if (!person.active && !old?.manual) continue
      if (old && (old.manual || old.status === 'WEEKLY_OFF')) entries.push(old)
      else {
        const status = baseStatus(data, person.id, date)
        entries.push({ employeeId: person.id, date, status, manual: false })
      }
    }
  }
  let next: Roster = { ...roster, entries }
  for (const date of dates) next = { ...next, covers: refreshCovers(data, next, date) }
  return next
}

/** What "Update roster" would change. All zero means the roster matches the current rules. */
export function pendingUpdate(data: ValidationInput, roster: Roster) {
  const next = applyRuleChanges(data, roster)
  const days = (r: Roster) => new Set(r.entries.map((e) => `${e.employeeId}|${e.date}|${e.status}`))
  const covers = (r: Roster) =>
    new Set(r.covers.map((c) => `${c.employeeId}|${c.date}|${c.processId}`))
  const missing = (a: Set<string>, b: Set<string>) => Array.from(a).filter((x) => !b.has(x)).length
  return {
    days: missing(days(next), days(roster)),
    coversAdded: missing(covers(next), covers(roster)),
    coversRemoved: missing(covers(roster), covers(next)),
  }
}
