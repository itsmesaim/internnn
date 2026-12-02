import { describe, expect, it } from 'vitest'
import { applyRuleChanges, pendingUpdate } from './changes'
import { csvCell, rosterCsv } from './csv'
import { generateRoster } from './scheduler'
import { demoData } from './seed-data'
import { parseForm, type Options } from './setup-fields'
import { validate } from './validator'

const options: Options = {
  pods: [['pod', 'Pod']],
  employees: [],
  brands: [['b', 'B']],
  processes: [],
}
const form = (values: Record<string, string>) => (name: string) => values[name] ?? ''

describe('setup forms', () => {
  const process = {
    brandId: 'b',
    type: 'CS',
    calendar: 'ALL_DAYS',
    ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [`minStaff${i}`, String(i)])),
  }

  it('builds the weekday staffing array', () => {
    expect(parseForm('processes', form(process), options).minStaff).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('rejects bad numbers and unknown choices', () => {
    expect(() => parseForm('processes', form({ ...process, minStaff2: '-1' }), options)).toThrow(
      'Staff Tue',
    )
    expect(() => parseForm('brands', form({ name: 'X', podId: 'nope' }), options)).toThrow('Pod')
  })
})

describe('csv', () => {
  it('neutralises formulas and escapes quotes', () => {
    expect(csvCell('=1+1')).toBe(`"'=1+1"`)
    expect(csvCell('a "b"')).toBe('"a ""b"""')
  })

  it('has a header and one row per employee', () => {
    const data = demoData()
    const lines = rosterCsv(data, generateRoster(data, 1, 2027)).split('\r\n')
    expect(lines).toHaveLength(37)
    expect(lines[0].split(',')).toHaveLength(33)
  })
})

describe('rule changes', () => {
  const data = demoData()
  const roster = generateRoster(data, 1, 2027)

  it('changes nothing when no rule changed', () => {
    const next = applyRuleChanges(data, roster)
    const sorted = (rows: object[]) => rows.map((r) => JSON.stringify(r)).sort()
    expect(sorted(next.entries)).toEqual(sorted(roster.entries))
    expect(sorted(next.covers)).toEqual(sorted(roster.covers))
  })

  it('flags a roster as out of date only after a relevant change', () => {
    expect(pendingUpdate(data, roster)).toEqual({ days: 0, coversAdded: 0, coversRemoved: 0 })
    const holidays = [...data.holidays, { date: '2027-01-20', name: 'New holiday' }]
    expect(pendingUpdate({ ...data, holidays }, roster).days).toBeGreaterThan(0)
  })

  it('resolves the gap once a backup is assigned, keeping weekly offs', () => {
    const fixed = {
      ...data,
      assignments: [
        ...data.assignments,
        { employeeId: 'emp-36', processId: 'proc-20-CS', role: 'BACKUP' as const },
        { employeeId: 'emp-36', processId: 'proc-20-NDR', role: 'BACKUP' as const },
      ],
    }
    const next = applyRuleChanges(fixed, roster)
    const offs = (r: typeof roster | typeof next) =>
      r.entries.filter((e) => e.status === 'WEEKLY_OFF').length
    expect(offs(next)).toBe(offs(roster))
    expect(validate(fixed, next).filter((i) => i.severity === 'ERROR')).toEqual([])
  })
})
