// Create, update and remove configuration rows.
import type { Prisma } from '@prisma/client'
import { db } from './db'
import { iso } from './rules'
import type { Entity, Options } from './setup-fields'

export async function loadOptions(): Promise<Options> {
  const [pods, employees, brands, processes] = await Promise.all([
    db.pod.findMany({ orderBy: { name: 'asc' } }),
    db.employee.findMany({ orderBy: { name: 'asc' } }),
    db.brand.findMany({ orderBy: { name: 'asc' } }),
    db.process.findMany({ include: { brand: true }, orderBy: [{ brand: { name: 'asc' } }] }),
  ])
  const named = (rows: { id: string; name: string }[]) =>
    rows.map((r): [string, string] => [r.id, r.name])
  return {
    pods: named(pods),
    employees: named(employees),
    brands: named(brands),
    processes: processes.map((p) => [p.id, `${p.brand.name} ${p.type}`]),
  }
}

/** Rows as form values, keyed by field name. */
export async function listRows(entity: Entity): Promise<Record<string, unknown>[]> {
  switch (entity) {
    case 'employees':
      return db.employee.findMany({ orderBy: { name: 'asc' } })
    case 'pods':
      return db.pod.findMany({ orderBy: { name: 'asc' } })
    case 'brands':
      return db.brand.findMany({ orderBy: { name: 'asc' } })
    case 'processes':
      return (await db.process.findMany({ orderBy: [{ brandId: 'asc' }, { type: 'asc' }] })).map(
        (p) => ({ ...p, ...Object.fromEntries(p.minStaff.map((n, i) => [`minStaff${i}`, n])) }),
      )
    case 'assignments':
      return db.assignment.findMany({ orderBy: [{ employeeId: 'asc' }, { processId: 'asc' }] })
    case 'holidays':
      return (await db.holiday.findMany({ orderBy: { date: 'asc' } })).map((h) => ({
        ...h,
        date: iso(h.date),
      }))
  }
}

export async function saveRow(entity: Entity, id: string, row: Record<string, unknown>) {
  // `row` was built field by field by parseForm, so its shape matches the entity.
  const data = row as never
  const where = { id }
  switch (entity) {
    case 'employees':
      return id ? db.employee.update({ where, data }) : db.employee.create({ data })
    case 'pods':
      return id ? db.pod.update({ where, data }) : db.pod.create({ data })
    case 'brands':
      return id ? db.brand.update({ where, data }) : db.brand.create({ data })
    case 'processes':
      return id ? db.process.update({ where, data }) : db.process.create({ data })
    case 'assignments':
      return id ? db.assignment.update({ where, data }) : db.assignment.create({ data })
    case 'holidays':
      return id ? db.holiday.update({ where, data }) : db.holiday.create({ data })
  }
}

async function removeProcesses(tx: Prisma.TransactionClient, ids: string[]) {
  await tx.cover.deleteMany({ where: { processId: { in: ids } } })
  await tx.assignment.deleteMany({ where: { processId: { in: ids } } })
  await tx.process.deleteMany({ where: { id: { in: ids } } })
}

export async function removeRow(entity: Entity, id: string) {
  const where = { id }
  await db.$transaction(async (tx) => {
    switch (entity) {
      case 'employees': {
        // Roster history is kept, so such employees are deactivated instead of deleted.
        if (await tx.rosterEntry.count({ where: { employeeId: id } })) {
          throw new Error('This employee is on a roster. Untick Active instead of removing.')
        }
        await tx.assignment.deleteMany({ where: { employeeId: id } })
        await tx.leave.deleteMany({ where: { employeeId: id } })
        await tx.pod.updateMany({ where: { leadId: id }, data: { leadId: null } })
        await tx.employee.delete({ where })
        break
      }
      case 'pods': {
        const used =
          (await tx.employee.count({ where: { podId: id } })) +
          (await tx.brand.count({ where: { podId: id } }))
        if (used) throw new Error('Move this pod’s employees and brands to another pod first.')
        await tx.pod.delete({ where })
        break
      }
      case 'brands': {
        const processes = await tx.process.findMany({ where: { brandId: id } })
        await removeProcesses(
          tx,
          processes.map((p) => p.id),
        )
        await tx.brand.delete({ where })
        break
      }
      case 'processes':
        await removeProcesses(tx, [id])
        break
      case 'assignments':
        await tx.assignment.delete({ where })
        break
      case 'holidays':
        await tx.holiday.delete({ where })
        break
    }
  })
}
