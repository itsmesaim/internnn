// Shared loader for the three roster pages.
import { pendingUpdate } from './changes'
import { DEMO_MONTH, DEMO_YEAR } from './seed-data'
import { loadData, loadRoster } from './repo'
import { validate } from './validator'

export type SearchParams = Record<string, string | undefined>

export function parseMonth(value?: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? '')
  const year = match ? Number(match[1]) : DEMO_YEAR
  const month = match ? Number(match[2]) : DEMO_MONTH
  return { month, year, value: `${year}-${String(month).padStart(2, '0')}` }
}

export async function loadPage(params: SearchParams) {
  const period = parseMonth(params.month)
  const [{ data, pods }, saved] = await Promise.all([
    loadData(period.month, period.year),
    loadRoster(period.month, period.year),
  ])
  // Issues are computed on read, so they always match the current rules.
  const issues = saved ? validate(data, saved.roster) : []
  const pending = saved ? pendingUpdate(data, saved.roster) : null
  return { period, data, pods, saved, issues, pending }
}
