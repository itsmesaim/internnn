// Wipes every table and loads the demo data. Used by prisma/seed.ts and the demo reset.
import type { PrismaClient } from '@prisma/client'
import { PODS, demoData } from './seed-data'

export async function seedDatabase(db: PrismaClient): Promise<void> {
  const data = demoData()
  const day = (date: string) => new Date(`${date}T00:00:00Z`)

  await db.$transaction(
    async (tx) => {
      await tx.cover.deleteMany()
      await tx.rosterEntry.deleteMany()
      await tx.roster.deleteMany()
      await tx.leave.deleteMany()
      await tx.holiday.deleteMany()
      await tx.assignment.deleteMany()
      await tx.process.deleteMany()
      await tx.brand.deleteMany()
      await tx.pod.updateMany({ data: { leadId: null } })
      await tx.employee.deleteMany()
      await tx.pod.deleteMany()

      // Pods and employees reference each other, so leads are set last.
      await tx.pod.createMany({ data: PODS.map(({ id, name }) => ({ id, name })) })
      await tx.employee.createMany({ data: data.employees })
      for (const pod of PODS) {
        await tx.pod.update({ where: { id: pod.id }, data: { leadId: pod.leadId } })
      }
      await tx.brand.createMany({ data: data.brands })
      await tx.process.createMany({ data: data.processes })
      await tx.assignment.createMany({ data: data.assignments })
      await tx.leave.createMany({
        data: data.leaves.map((l) => ({ ...l, date: day(l.date) })),
      })
      await tx.holiday.createMany({
        data: data.holidays.map((h) => ({ ...h, date: day(h.date) })),
      })
    },
    { maxWait: 10_000, timeout: 60_000 },
  )
}
