// Pure data shapes for the scheduler. String unions match the Prisma enums.
// Dates are 'YYYY-MM-DD' strings so time zones can never shift a day.

export type CalendarType = 'ALL_DAYS' | 'HOLIDAYS_OFF' | 'SUNDAYS_AND_HOLIDAYS_OFF'
export type LeaveType = 'PLANNED' | 'COMP_OFF' | 'UNAVAILABLE'
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type EntryStatus = 'WORKING' | 'WEEKLY_OFF' | 'LEAVE' | 'COMP_OFF' | 'HOLIDAY'
export type AssignmentRole = 'PRIMARY' | 'BACKUP'
export type IssueSeverity = 'ERROR' | 'WARNING'

export type IssueCode =
  | 'UNDERSTAFFED'
  | 'WORKING_ON_LEAVE'
  | 'BRAND_LIMIT'
  | 'NO_WEEKLY_OFF'
  | 'INVALID_COVER'
  | 'PREFERRED_OFF_MISSED'
  | 'OFF_MOVED'
  | 'CONSECUTIVE_DAYS'
  | 'BACKUP_USED'

export interface Issue {
  severity: IssueSeverity
  code: IssueCode
  date: string
  brandId?: string
  processId?: string
  employeeId?: string
  message: string
  suggestions: string[]
}

export interface Entry {
  employeeId: string
  date: string
  status: EntryStatus
  manual: boolean
}

export interface Cover {
  employeeId: string
  date: string
  processId: string
  manual: boolean
}

export interface Roster {
  month: number // 1-12
  year: number
  entries: Entry[]
  covers: Cover[]
}

export interface RosterOutput extends Roster {
  issues: Issue[]
}

export interface EmployeeInput {
  id: string
  name: string
  email: string
  podId: string
  weeklyOffDay: number // 0 = Sunday
  preferredOffDay: number | null
  maxBrandsPerDay: number
  active: boolean
}

export interface BrandInput {
  id: string
  name: string
  podId: string
}

export interface ProcessInput {
  id: string
  brandId: string
  type: string
  calendar: CalendarType
  minStaff: number[] // 7 values, index 0 = Sunday
}

export interface AssignmentInput {
  employeeId: string
  processId: string
  role: AssignmentRole
}

export interface LeaveInput {
  employeeId: string
  date: string
  type: LeaveType
  status: LeaveStatus
}

export interface HolidayInput {
  date: string
  name: string
}

export interface ValidationInput {
  employees: EmployeeInput[]
  brands: BrandInput[]
  processes: ProcessInput[]
  assignments: AssignmentInput[]
  leaves: LeaveInput[]
  holidays: HolidayInput[]
  /** Entries from the previous month, for the consecutive-days warning. */
  history?: Entry[]
}
