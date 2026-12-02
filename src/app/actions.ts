'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { formText } from '@/lib/form'
import { parseMonth } from '@/lib/page-data'
import { previewEdit, previewLeave } from '@/lib/preview'
import { generateAndSave, publishRoster, saveDate, updateForRules } from '@/lib/repo'
import { addDays, day, iso } from '@/lib/rules'
import type { EntryStatus, LeaveStatus, LeaveType } from '@/types'

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

export async function generateRosterAction(form: FormData) {
  const { month, year } = parseMonth(formText(form, 'month'))
  await generateAndSave(month, year)
  revalidatePath('/', 'layout')
}

export async function updateForRulesAction(form: FormData) {
  const { month, year } = parseMonth(formText(form, 'month'))
  await updateForRules(month, year)
  revalidatePath('/', 'layout')
}

export async function publishRosterAction(form: FormData) {
  const { month, year } = parseMonth(formText(form, 'month'))
  await publishRoster(month, year)
  revalidatePath('/', 'layout')
}

export async function saveEditAction(form: FormData) {
  const date = formText(form, 'date')
  const change = await previewEdit({
    employeeId: formText(form, 'employee'),
    date,
    status: formText(form, 'status') as EntryStatus,
    coverProcessId: formText(form, 'cover') || undefined,
  })
  if (!change) throw new Error('This change is not valid. Reload the roster and try again.')
  await saveDate(change.rosterId, change.after.roster, date)
  revalidatePath('/', 'layout')
  redirect(`/roster?month=${date.slice(0, 7)}`)
}

export async function decideLeaveAction(form: FormData) {
  const status = formText(form, 'status') as LeaveStatus
  const change = await previewLeave(formText(form, 'leave'), status)
  if (!change) throw new Error('This leave request no longer exists.')
  await db.leave.update({ where: { id: change.leave.id }, data: { status } })
  if (change.rosterId && change.after) {
    const changed = JSON.stringify(change.after.roster) !== JSON.stringify(change.before!.roster)
    if (changed) await saveDate(change.rosterId, change.after.roster, change.date)
  }
  revalidatePath('/', 'layout')
  redirect(`/leaves?month=${change.date.slice(0, 7)}`)
}

/** New requests start as pending and do not touch the roster until approved. */
export async function addLeaveAction(form: FormData) {
  const employeeId = formText(form, 'employee')
  const type = formText(form, 'type') as LeaveType
  const from = formText(form, 'from')
  const to = formText(form, 'to') || from
  const valid =
    isDate(from) &&
    isDate(to) &&
    from <= to &&
    to <= addDays(from, 30) &&
    ['PLANNED', 'COMP_OFF', 'UNAVAILABLE'].includes(type) &&
    (await db.employee.count({ where: { id: employeeId } })) === 1
  if (!valid) throw new Error('Choose an employee and a date range of 31 days or less.')

  const taken = new Set(
    (await db.leave.findMany({ where: { employeeId, status: { not: 'REJECTED' } } })).map((l) =>
      iso(l.date),
    ),
  )
  const dates: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) if (!taken.has(d)) dates.push(d)
  await db.leave.createMany({
    data: dates.map((d) => ({ employeeId, type, date: day(d) })),
  })
  revalidatePath('/', 'layout')
  redirect(`/leaves?month=${from.slice(0, 7)}`)
}
