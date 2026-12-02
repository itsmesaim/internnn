// What can be configured, and validation of everything submitted from the setup forms. Pure.

export type Entity = 'employees' | 'pods' | 'brands' | 'processes' | 'assignments' | 'holidays'

export type Options = Record<'pods' | 'employees' | 'brands' | 'processes', [string, string][]>

export interface Field {
  name: string
  label: string
  kind: 'text' | 'email' | 'date' | 'number' | 'select' | 'checkbox'
  options?: keyof Options | [string, string][]
  optional?: boolean
  min?: number
  max?: number
}

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]
const DAY_OPTIONS = WEEKDAYS.map((d, i): [string, string] => [String(i), d])
const same = (values: string[]) => values.map((v): [string, string] => [v, v])

export const ENTITIES: Record<Entity, { title: string; fields: Field[] }> = {
  employees: {
    title: 'Employees',
    fields: [
      { name: 'name', label: 'Name', kind: 'text' },
      { name: 'email', label: 'Email', kind: 'email' },
      { name: 'podId', label: 'Pod', kind: 'select', options: 'pods' },
      { name: 'weeklyOffDay', label: 'Weekly off', kind: 'select', options: DAY_OPTIONS },
      {
        name: 'preferredOffDay',
        label: 'Preferred off',
        kind: 'select',
        options: DAY_OPTIONS,
        optional: true,
      },
      { name: 'maxBrandsPerDay', label: 'Max brands a day', kind: 'number', min: 1, max: 20 },
      { name: 'active', label: 'Active', kind: 'checkbox' },
    ],
  },
  pods: {
    title: 'Pods',
    fields: [
      { name: 'name', label: 'Name', kind: 'text' },
      { name: 'leadId', label: 'Lead', kind: 'select', options: 'employees', optional: true },
    ],
  },
  brands: {
    title: 'Brands',
    fields: [
      { name: 'name', label: 'Name', kind: 'text' },
      { name: 'podId', label: 'Pod', kind: 'select', options: 'pods' },
    ],
  },
  processes: {
    title: 'Processes and rules',
    fields: [
      { name: 'brandId', label: 'Brand', kind: 'select', options: 'brands' },
      {
        name: 'type',
        label: 'Process',
        kind: 'select',
        options: same(['CS', 'ACC', 'RETENTION', 'NDR', 'OTHER']),
      },
      {
        name: 'calendar',
        label: 'Operates',
        kind: 'select',
        options: [
          ['ALL_DAYS', 'every day'],
          ['HOLIDAYS_OFF', 'daily, holidays off'],
          ['SUNDAYS_AND_HOLIDAYS_OFF', 'Sundays and holidays off'],
        ],
      },
      ...WEEKDAYS.map((day, i): Field => ({
        name: `minStaff${i}`,
        label: `Staff ${day.slice(0, 3)}`,
        kind: 'number',
        min: 0,
        max: 50,
      })),
    ],
  },
  assignments: {
    title: 'Assignments',
    fields: [
      { name: 'employeeId', label: 'Employee', kind: 'select', options: 'employees' },
      { name: 'processId', label: 'Process', kind: 'select', options: 'processes' },
      { name: 'role', label: 'Role', kind: 'select', options: same(['PRIMARY', 'BACKUP']) },
    ],
  },
  holidays: {
    title: 'Holidays',
    fields: [
      { name: 'date', label: 'Date', kind: 'date' },
      { name: 'name', label: 'Name', kind: 'text' },
    ],
  },
}

export const isEntity = (value: string): value is Entity =>
  Object.prototype.hasOwnProperty.call(ENTITIES, value)

/** Turn form values into a database row, or throw a message the manager can act on. */
export function parseForm(
  entity: Entity,
  get: (name: string) => string,
  options: Options,
): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  for (const field of ENTITIES[entity].fields) {
    const value = get(field.name).trim()
    if (field.kind === 'checkbox') {
      row[field.name] = value === 'on'
      continue
    }
    if (!value) {
      if (!field.optional) throw new Error(`${field.label} is required.`)
      row[field.name] = null
      continue
    }
    if (field.kind === 'number') {
      const n = Number(value)
      if (!Number.isInteger(n) || n < field.min! || n > field.max!) {
        throw new Error(`${field.label} must be a whole number from ${field.min} to ${field.max}.`)
      }
      row[field.name] = n
    } else if (field.kind === 'select') {
      const allowed = typeof field.options === 'string' ? options[field.options] : field.options!
      if (!allowed.some(([id]) => id === value)) throw new Error(`Choose a valid ${field.label}.`)
      row[field.name] = field.name.endsWith('OffDay') ? Number(value) : value
    } else if (field.kind === 'date') {
      const date = new Date(`${value}T00:00:00Z`)
      if (Number.isNaN(date.getTime())) throw new Error(`${field.label} is not a valid date.`)
      row[field.name] = date
    } else {
      if (value.length > 100) throw new Error(`${field.label} is too long.`)
      if (field.kind === 'email' && !/^\S+@\S+\.\S+$/.test(value)) {
        throw new Error('Enter a valid email address.')
      }
      row[field.name] = value
    }
  }
  if (entity === 'processes') {
    row.minStaff = WEEKDAYS.map((_, i) => row[`minStaff${i}`])
    WEEKDAYS.forEach((_, i) => delete row[`minStaff${i}`])
  }
  return row
}
