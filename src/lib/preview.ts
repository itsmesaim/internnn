// Builds the before and after of a change. Used by both the preview pages and the save actions.
import type { EntryStatus, LeaveStatus, ValidationInput } from '@/types'
import { applyEdit, applyLeaveChange, type CellEdit } from './changes'
import { db } from './db'
import { parseMonth } from './page-data'
import { loadData, loadRoster } from './repo'
import { iso, STATUS_NAMES } from './rules'

export const EDIT_STATUSES = Object.keys(STATUS_NAMES) as EntryStatus[]

export async function previewEdit(edit: CellEdit) {
  const { month, year } = parseMonth(edit.date.slice(0, 7))
  const [{ data }, saved] = await Promise.all([loadData(month, year), loadRoster(month, year)])
  const entry = saved?.roster.entries.find(
    (e) => e.employeeId === edit.employeeId && e.date === edit.date,
  )
  const assigned =
    !edit.coverProcessId ||
    data.assignments.some(
      (a) => a.employeeId === edit.employeeId && a.processId === edit.coverProcessId,
    )
  if (!saved || !entry || !assigned || !EDIT_STATUSES.includes(edit.status)) return null
  return {
    rosterId: saved.id,
    before: { data, roster: saved.roster },
    after: { data, roster: applyEdit(data, saved.roster, edit) },
  }
}

export async function previewLeave(leaveId: string, status: LeaveStatus) {
  const leave = await db.leave.findUnique({ where: { id: leaveId } })
  if (!leave || !['APPROVED', 'REJECTED', 'PENDING'].includes(status)) return null
  const date = iso(leave.date)
  const { month, year } = parseMonth(date.slice(0, 7))
  const [{ data }, saved] = await Promise.all([loadData(month, year), loadRoster(month, year)])

  // The same data with this one decision applied.
  const others = data.leaves.filter((l) => (l as { id?: string }).id !== leaveId)
  const next: ValidationInput = {
    ...data,
    leaves: [...others, { employeeId: leave.employeeId, date, type: leave.type, status }],
  }
  return {
    leave,
    date,
    rosterId: saved?.id,
    before: saved && { data, roster: saved.roster },
    after: saved && {
      data: next,
      roster: applyLeaveChange(next, saved.roster, leave.employeeId, date),
    },
  }
}
