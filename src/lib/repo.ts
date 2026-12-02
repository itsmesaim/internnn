// Database access. Converts Prisma rows to the pure shapes the scheduler uses.
import type { Roster, ValidationInput } from '@/types'
import { db } from './db'
import { monthDates } from './rules'
import { generateRoster } from './scheduler'

const iso = (date: Date) => date.toISOString().slice(0, 10)
const day = (date: string) => new Date(`${date}T00:00:00Z`)

export async function loadData(month: number, year: number) {
  const previous = month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year }
  const [pods, employees, brands, processes, assignments, leaves, holidays, history] =
    await Promise.all([
      db.pod.findMany({ orderBy: { id: 'asc' } }),
      db.employee.findMany({ orderBy: { id: 'asc' } }),
      db.brand.findMany({ orderBy: { id: 'asc' } }),
      db.process.findMany({ orderBy: { id: 'asc' } }),
      db.assignment.findMany({ orderBy: [{ employeeId: 'asc' }, { processId: 'asc' }] }),
      db.leave.findMany(),
      db.holiday.findMany(),
      db.rosterEntry.findMany({ where: { roster: previous } }),
    ])
  const data: ValidationInput = {
    employees,
    brands,
    processes,
    assignments,
    leaves: leaves.map((l) => ({ ...l, date: iso(l.date) })),
    holidays: holidays.map((h) => ({ ...h, date: iso(h.date) })),
    history: history.map((e) => ({ ...e, date: iso(e.date) })),
  }
  return { data, pods }
}

export async function loadRoster(month: number, year: number) {
  const row = await db.roster.findUnique({
    where: { month_year: { month, year } },
    include: { entries: true, covers: true },
  })
  // An empty roster row means nothing has been generated yet.
  if (!row || row.entries.length === 0) return null
  const roster: Roster = {
    month,
    year,
    entries: row.entries.map((e) => ({
      employeeId: e.employeeId,
      date: iso(e.date),
      status: e.status,
      manual: e.manual,
    })),
    covers: row.covers.map((c) => ({
      employeeId: c.employeeId,
      date: iso(c.date),
      processId: c.processId,
      manual: c.manual,
    })),
  }
  return { id: row.id, status: row.status, roster }
}

/** Generate and save a month. Manual edits are kept. The result is always a draft. */
export async function generateAndSave(month: number, year: number) {
  const [{ data }, existing] = await Promise.all([loadData(month, year), loadRoster(month, year)])
  const dates = new Set(monthDates(month, year))
  const roster = generateRoster(data, month, year, {
    entries: existing?.roster.entries.filter((e) => e.manual && dates.has(e.date)) ?? [],
    covers: existing?.roster.covers.filter((c) => c.manual && dates.has(c.date)) ?? [],
  })

  await db.$transaction(
    async (tx) => {
      const { id } = await tx.roster.upsert({
        where: { month_year: { month, year } },
        create: { month, year },
        update: { status: 'DRAFT' },
      })
      await tx.rosterEntry.deleteMany({ where: { rosterId: id } })
      await tx.cover.deleteMany({ where: { rosterId: id } })
      await tx.rosterEntry.createMany({
        data: roster.entries.map((e) => ({ ...e, rosterId: id, date: day(e.date) })),
      })
      await tx.cover.createMany({
        data: roster.covers.map((c) => ({ ...c, rosterId: id, date: day(c.date) })),
      })
    },
    { maxWait: 10_000, timeout: 60_000 },
  )
}
