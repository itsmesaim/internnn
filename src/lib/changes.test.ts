import { describe, expect, it } from 'vitest'
import type { EmployeeInput, ValidationInput } from '@/types'
import { applyEdit, applyLeaveChange, impact } from './changes'
import { generateRoster } from './scheduler'

const person = (id: string, weeklyOffDay: number): EmployeeInput => ({
  id,
  name: id,
  email: `${id}@example.com`,
  podId: 'pod',
  weeklyOffDay,
  preferredOffDay: null,
  maxBrandsPerDay: 2,
  active: true,
})

const data: ValidationInput = {
  employees: [person('owner', 0), person('backup', 6)],
  brands: [{ id: 'b', name: 'Brand', podId: 'pod' }],
  processes: [
    { id: 'p', brandId: 'b', type: 'CS', calendar: 'ALL_DAYS', minStaff: Array(7).fill(1) },
  ],
  assignments: [
    { employeeId: 'owner', processId: 'p', role: 'PRIMARY' },
    { employeeId: 'backup', processId: 'p', role: 'BACKUP' },
  ],
  leaves: [],
  holidays: [],
}
const date = '2027-01-12' // Tuesday
const withLeave: ValidationInput = {
  ...data,
  leaves: [{ employeeId: 'owner', date, type: 'PLANNED', status: 'APPROVED' }],
}
const base = generateRoster(data, 1, 2027)
const coversOn = (r: typeof base | ReturnType<typeof applyEdit>) =>
  r.covers.filter((c) => c.date === date).map((c) => c.employeeId)
const otherDays = <T extends { date: string }>(rows: T[]) =>
  rows
    .filter((r) => r.date !== date)
    .map((r) => JSON.stringify(r))
    .sort()

describe('changes', () => {
  it('approving leave brings in the backup and leaves other days alone', () => {
    const next = applyLeaveChange(withLeave, base, 'owner', date)
    expect(next.entries.find((e) => e.employeeId === 'owner' && e.date === date)?.status).toBe(
      'LEAVE',
    )
    expect(coversOn(next)).toEqual(['backup'])
    expect(otherDays(next.entries)).toEqual(otherDays(base.entries))
    expect(otherDays(next.covers)).toEqual(otherDays(base.covers))
  })

  it('cancelling leave restores work and removes the unneeded cover', () => {
    const onLeave = applyLeaveChange(withLeave, base, 'owner', date)
    const next = applyLeaveChange(data, onLeave, 'owner', date)
    expect(next.entries.find((e) => e.employeeId === 'owner' && e.date === date)?.status).toBe(
      'WORKING',
    )
    expect(coversOn(next)).toEqual([])
  })

  it('keeps a manual entry when leave is approved, and reports it', () => {
    const edited = applyEdit(data, base, { employeeId: 'owner', date, status: 'WORKING' })
    const next = applyLeaveChange(withLeave, edited, 'owner', date)
    expect(next.entries.find((e) => e.manual)?.status).toBe('WORKING')
    expect(
      impact({ data, roster: edited }, { data: withLeave, roster: next }).newErrors.map(
        (i) => i.code,
      ),
    ).toEqual(['WORKING_ON_LEAVE'])
  })

  it('shows the gap when both owner and backup are taken off', () => {
    const first = applyEdit(data, base, { employeeId: 'owner', date, status: 'WEEKLY_OFF' })
    expect(coversOn(first)).toEqual(['backup'])
    const second = applyEdit(data, first, { employeeId: 'backup', date, status: 'WEEKLY_OFF' })
    expect(coversOn(second)).toEqual([])
    const result = impact({ data, roster: first }, { data, roster: second })
    expect(result.newErrors.map((i) => [i.code, i.date])).toEqual([['UNDERSTAFFED', date]])
  })
})
