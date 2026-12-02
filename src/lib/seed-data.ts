// Fictional demo data for January 2027. Pure, so tests can check it without a database.
import type {
  AssignmentInput,
  BrandInput,
  CalendarType,
  EmployeeInput,
  LeaveInput,
  ProcessInput,
  ValidationInput,
} from '@/types'

export const DEMO_MONTH = 1
export const DEMO_YEAR = 2027

const NAMES = (
  'Asha Rohit Priya Amit Neha Vikram Sunita Rajesh Kavita Deepak Anjali Sanjay ' +
  'Meera Arjun Pooja Rahul Shreya Manish Divya Karan Ritu Aakash Simran Nitin ' +
  'Preeti Gaurav Ankita Varun Isha Tarun Radhika Siddharth Maya Aditya Nisha Rohan'
).split(' ')

const BRANDS = (
  'Aarna Bloomly Cocoa Dunes Ember Fable Glint Harbor Indigo Juniper Kindle Lumen ' +
  'Mosaic Nectar Orchid Pebble Quill Raven Saffron Tandem Umber Velvet Willow Yarrow Zephyr'
).split(' ')

const pad = (n: number) => String(n).padStart(2, '0')
const emp = (n: number) => `emp-${pad(n)}`
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i)

export const PODS = [1, 2, 3, 4].map((n) => ({
  id: `pod-${n}`,
  name: ['North', 'South', 'East', 'West'][n - 1] + ' Pod',
  leadId: emp(32 + n),
}))

// Employees 1-20 own one brand each, 21-32 share five brands, 33-36 lead the pods.
const MULTI_MEMBERS = [range(21, 23), range(24, 26), range(27, 28), range(29, 30), range(31, 32)]
const MULTI_POD = [1, 2, 3, 4, 4]

function podOf(n: number): number {
  if (n <= 20) return Math.ceil(n / 5)
  if (n >= 33) return n - 32
  return MULTI_POD[MULTI_MEMBERS.findIndex((team) => team.includes(n))]
}

export function demoData(): ValidationInput {
  const employees: EmployeeInput[] = range(1, 36).map((n) => ({
    id: emp(n),
    name: NAMES[n - 1],
    email: `${NAMES[n - 1].toLowerCase()}@example.com`,
    podId: `pod-${podOf(n)}`,
    weeklyOffDay: n % 7,
    preferredOffDay: n % 6 === 0 ? 6 : null,
    maxBrandsPerDay: 2,
    active: true,
  }))

  const brands: BrandInput[] = BRANDS.map((name, i) => ({
    id: `brand-${pad(i + 1)}`,
    name,
    podId: `pod-${i < 20 ? Math.floor(i / 5) + 1 : MULTI_POD[i - 20]}`,
  }))

  const processes: ProcessInput[] = []
  const assignments: AssignmentInput[] = []

  function addProcess(
    brand: number,
    type: string,
    calendar: CalendarType,
    primaries: number[],
    backups: number[],
    minStaff = [1, 1, 1, 1, 1, 1, 1],
  ) {
    const id = `proc-${pad(brand)}-${type}`
    processes.push({ id, brandId: `brand-${pad(brand)}`, type, calendar, minStaff })
    for (const n of primaries) {
      assignments.push({ employeeId: emp(n), processId: id, role: 'PRIMARY' })
    }
    for (const n of backups.filter((b) => !primaries.includes(b))) {
      assignments.push({ employeeId: emp(n), processId: id, role: 'BACKUP' })
    }
  }

  // Lead first, then the multi-brand team of the same pod.
  const bench = (pod: number) => [32 + pod, ...range(21, 32).filter((n) => podOf(n) === pod)]

  const calendars: CalendarType[] = ['ALL_DAYS', 'HOLIDAYS_OFF', 'SUNDAYS_AND_HOLIDAYS_OFF']
  for (const n of range(1, 20)) {
    // Brand 20 has no backup: the deliberate unresolvable gap.
    const backups = n === 20 ? [] : bench(podOf(n))
    const calendar = n === 20 ? 'SUNDAYS_AND_HOLIDAYS_OFF' : calendars[n % 3]
    addProcess(n, 'CS', calendar, [n], backups)
    if (n % 2 === 0) addProcess(n, 'NDR', calendar, [n], backups)
  }
  employees[19].weeklyOffDay = 0

  // 21: 7-day CS next to a Sunday-off ACC.
  addProcess(21, 'CS', 'ALL_DAYS', [21, 22], bench(1))
  addProcess(21, 'ACC', 'SUNDAYS_AND_HOLIDAYS_OFF', [23], bench(1))
  // 22: higher weekend staffing.
  addProcess(22, 'CS', 'ALL_DAYS', [24, 25], bench(2), [2, 1, 1, 1, 1, 1, 2])
  addProcess(22, 'NDR', 'HOLIDAYS_OFF', [26], bench(2))
  // 23: two people required on one shared process.
  addProcess(23, 'CS', 'SUNDAYS_AND_HOLIDAYS_OFF', [27, 28], bench(3), [2, 2, 2, 2, 2, 2, 2])
  addProcess(24, 'CS', 'HOLIDAYS_OFF', [29], bench(4))
  addProcess(24, 'RETENTION', 'HOLIDAYS_OFF', [30], bench(4))
  addProcess(25, 'ACC', 'ALL_DAYS', [31], bench(4))
  addProcess(25, 'NDR', 'ALL_DAYS', [32], bench(4))

  const leave = (n: number, day: number): LeaveInput => ({
    employeeId: emp(n),
    date: `2027-01-${pad(day)}`,
    type: 'PLANNED',
    status: 'APPROVED',
  })

  return {
    employees,
    brands,
    processes,
    assignments,
    // Employee 20 on Tuesday 12 Jan is the unresolvable gap. The others are coverable.
    leaves: [leave(20, 12), leave(1, 7), leave(6, 19), leave(21, 21)],
    holidays: [
      { date: '2027-01-01', name: 'New Year' },
      { date: '2027-01-14', name: 'Harvest Festival' },
      { date: '2027-01-26', name: 'Republic Day' },
    ],
  }
}
