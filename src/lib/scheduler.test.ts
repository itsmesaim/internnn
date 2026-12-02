import { describe, expect, it } from 'vitest'
import type {
  AssignmentRole,
  CalendarType,
  EmployeeInput,
  ProcessInput,
  RosterOutput,
  ValidationInput,
} from '@/types'
import { brandsOn, monthDates } from './rules'
import { generateRoster } from './scheduler'
import { demoData } from './seed-data'

// January 2027: the 1st is a Friday, the 3rd a Sunday, the 12th a Tuesday.
const person = (id: string, over: Partial<EmployeeInput> = {}): EmployeeInput => ({
  id,
  name: id,
  email: `${id}@example.com`,
  podId: 'pod',
  weeklyOffDay: 0,
  preferredOffDay: null,
  maxBrandsPerDay: 2,
  active: true,
  ...over,
})

const proc = (id: string, calendar: CalendarType = 'ALL_DAYS', staff = 1): ProcessInput => ({
  id,
  brandId: `brand-${id}`,
  type: 'CS',
  calendar,
  minStaff: Array(7).fill(staff),
})

const assign = (employeeId: string, processId: string, role: AssignmentRole = 'PRIMARY') => ({
  employeeId,
  processId,
  role,
})

const leave = (employeeId: string, date: string) => ({
  employeeId,
  date,
  type: 'PLANNED' as const,
  status: 'APPROVED' as const,
})

const input = (over: Partial<ValidationInput>): ValidationInput => ({
  employees: [],
  brands: (over.processes ?? []).map((p) => ({ id: p.brandId, name: p.brandId, podId: 'pod' })),
  processes: [],
  assignments: [],
  leaves: [],
  holidays: [],
  ...over,
})

const run = (data: ValidationInput) => generateRoster(data, 1, 2027)
const errors = (r: RosterOutput) =>
  r.issues.filter((i) => i.severity === 'ERROR').map((i) => [i.code, i.processId, i.date])
const status = (r: RosterOutput, id: string, date: string) =>
  r.entries.find((e) => e.employeeId === id && e.date === date)?.status
const coversOn = (r: RosterOutput, date: string) =>
  r.covers.filter((c) => c.date === date).map((c) => [c.employeeId, c.processId])

describe('scheduler', () => {
  const pair = (leaves = [leave('owner', '2027-01-12')]) =>
    input({
      employees: [person('owner'), person('backup', { weeklyOffDay: 6 })],
      processes: [proc('a')],
      assignments: [assign('owner', 'a'), assign('backup', 'a', 'BACKUP')],
      leaves,
    })

  it('lets the backup cover a single owner on leave', () => {
    const roster = run(pair())
    expect(status(roster, 'owner', '2027-01-12')).toBe('LEAVE')
    expect(coversOn(roster, '2027-01-12')).toEqual([['backup', 'a']])
    expect(errors(roster)).toEqual([])
  })

  it('ignores leave that is not approved', () => {
    const data = pair()
    data.leaves[0].status = 'PENDING'
    expect(status(run(data), 'owner', '2027-01-12')).toBe('WORKING')
  })

  it('reports a gap with its cause when there is no backup', () => {
    const roster = run(
      input({
        employees: [person('owner')],
        processes: [proc('a', 'SUNDAYS_AND_HOLIDAYS_OFF')],
        assignments: [assign('owner', 'a')],
        leaves: [leave('owner', '2027-01-12')],
      }),
    )
    expect(errors(roster)).toEqual([['UNDERSTAFFED', 'a', '2027-01-12']])
    const issue = roster.issues.find((i) => i.code === 'UNDERSTAFFED')!
    expect(issue.message).toContain('owner is on approved leave')
    expect(issue.suggestions[0]).toContain('No backup is assigned')
  })

  it('keeps coverage when one of three is on leave', () => {
    const ids = ['e1', 'e2', 'e3']
    const roster = run(
      input({
        employees: ids.map((id, i) => person(id, { weeklyOffDay: i })),
        processes: [proc('a')],
        assignments: ids.map((id) => assign(id, 'a')),
        leaves: [leave('e1', '2027-01-12')],
      }),
    )
    expect(errors(roster)).toEqual([])
  })

  it('applies each calendar on a Sunday and a holiday', () => {
    const calendars: CalendarType[] = ['ALL_DAYS', 'HOLIDAYS_OFF', 'SUNDAYS_AND_HOLIDAYS_OFF']
    // Nobody can work on the 3rd (Sunday) or the 14th (holiday), so gaps show who operates.
    const data = input({
      employees: calendars.map((c) => person(c)),
      processes: calendars.map((c) => proc(c, c)),
      assignments: calendars.map((c) => assign(c, c)),
      leaves: calendars.flatMap((c) => [leave(c, '2027-01-03'), leave(c, '2027-01-14')]),
      holidays: [{ date: '2027-01-14', name: 'Holiday' }],
    })
    const gaps = (date: string) =>
      run(data)
        .issues.filter((i) => i.code === 'UNDERSTAFFED' && i.date === date)
        .map((i) => i.processId)
        .sort()
    expect(gaps('2027-01-03')).toEqual(['ALL_DAYS', 'HOLIDAYS_OFF'])
    expect(gaps('2027-01-14')).toEqual(['ALL_DAYS'])
  })

  it('never exceeds maxBrandsPerDay when covering', () => {
    const data = input({
      employees: [person('o1'), person('o2'), person('backup', { weeklyOffDay: 6 })],
      processes: [proc('a'), proc('b'), proc('c')],
      assignments: [
        assign('o1', 'a'),
        assign('o2', 'b'),
        assign('backup', 'c'),
        assign('backup', 'a', 'BACKUP'),
        assign('backup', 'b', 'BACKUP'),
      ],
      leaves: [leave('o1', '2027-01-12'), leave('o2', '2027-01-12')],
    })
    const roster = run(data)
    expect(brandsOn(data, 'backup', '2027-01-12', roster.covers).size).toBe(2)
    expect(errors(roster).filter((e) => e[2] === '2027-01-12')).toEqual([
      ['UNDERSTAFFED', 'b', '2027-01-12'],
    ])
  })

  it('puts required coverage before the preferred off day', () => {
    const roster = run(
      input({
        employees: [
          person('e1', { preferredOffDay: 0, weeklyOffDay: 1 }),
          person('e2', { preferredOffDay: 0, weeklyOffDay: 1 }),
        ],
        processes: [proc('a')],
        assignments: [assign('e1', 'a'), assign('e2', 'a')],
      }),
    )
    expect(errors(roster)).toEqual([])
    const offOnSunday = ['e1', 'e2'].filter(
      (id) => status(roster, id, '2027-01-10') === 'WEEKLY_OFF',
    )
    expect(offOnSunday).toHaveLength(1)
    expect(roster.issues.some((i) => i.code === 'PREFERRED_OFF_MISSED')).toBe(true)
  })

  it('keeps a manual entry on recompute and reports the broken rule', () => {
    const manual = {
      employeeId: 'owner',
      date: '2027-01-12',
      status: 'WORKING' as const,
      manual: true,
    }
    const roster = generateRoster(pair(), 1, 2027, { entries: [manual], covers: [] })
    expect(roster.entries.find((e) => e.manual)).toEqual(manual)
    expect(errors(roster)).toEqual([['WORKING_ON_LEAVE', undefined, '2027-01-12']])
  })

  it('is deterministic', () => {
    expect(run(demoData())).toEqual(run(demoData()))
  })
})

describe('demo data', () => {
  const data = demoData()
  const roster = run(data)

  it('has 36 employees, 25 brands and 20 single-owner brands', () => {
    expect(data.employees).toHaveLength(36)
    expect(data.brands).toHaveLength(25)
    const owners = data.brands.map(
      (b) =>
        new Set(
          data.assignments
            .filter(
              (a) =>
                a.role === 'PRIMARY' &&
                data.processes.find((p) => p.id === a.processId)?.brandId === b.id,
            )
            .map((a) => a.employeeId),
        ).size,
    )
    expect(owners.filter((n) => n === 1)).toHaveLength(20)
    expect(owners.filter((n) => n === 2 || n === 3)).toHaveLength(5)
  })

  it('gives every employee an entry for every day', () => {
    expect(roster.entries).toHaveLength(36 * monthDates(1, 2027).length)
  })

  it('has only the deliberate gap', () => {
    expect(errors(roster)).toEqual([
      ['UNDERSTAFFED', 'proc-20-CS', '2027-01-12'],
      ['UNDERSTAFFED', 'proc-20-NDR', '2027-01-12'],
    ])
  })
})
