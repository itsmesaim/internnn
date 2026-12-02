import { Header } from '@/components/header'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { entryMap, key, monthDates, weekday } from '@/lib/rules'
import type { EntryStatus } from '@/types'

export const dynamic = 'force-dynamic'

const CELL: Record<EntryStatus, [string, string]> = {
  WORKING: ['W', 'text-muted'],
  WEEKLY_OFF: ['WO', 'bg-line font-semibold text-ink'],
  LEAVE: ['L', 'bg-[#f6d5cf] font-semibold text-[#7a1f12]'],
  COMP_OFF: ['CO', 'bg-[#e6dcf2] font-semibold text-[#47257a]'],
  HOLIDAY: ['H', 'bg-[#d3e6f7] font-semibold text-[#0f4472]'],
}

export default async function RosterPage({ searchParams }: { searchParams: SearchParams }) {
  const { period, data, pods, saved, issues } = await loadPage(searchParams)
  const { pod = '', brand = '', process = '', employee = '' } = searchParams
  const dates = monthDates(period.month, period.year)
  const entries = entryMap(saved?.roster.entries ?? [])
  const brandName = new Map(data.brands.map((b) => [b.id, b.name]))
  const processTypes = Array.from(new Set(data.processes.map((p) => p.type))).sort()

  const processIds = new Set(
    data.processes
      .filter((p) => (!brand || p.brandId === brand) && (!process || p.type === process))
      .map((p) => p.id),
  )
  const people = data.employees.filter(
    (e) =>
      e.active &&
      (!pod || e.podId === pod) &&
      (!employee || e.id === employee) &&
      ((!brand && !process) ||
        data.assignments.some((a) => a.employeeId === e.id && processIds.has(a.processId))),
  )

  const select = (name: string, label: string, value: string, options: [string, string][]) => (
    <select name={name} aria-label={label} defaultValue={value} className="field">
      <option value="">All {label}</option>
      {options.map(([id, text]) => (
        <option key={id} value={id}>
          {text}
        </option>
      ))}
    </select>
  )

  return (
    <main className="px-4 pb-8 sm:px-6">
      <Header path="/roster" month={period.value} status={saved?.status} issues={issues} />
      <form method="get" className="mb-3 flex flex-wrap gap-2 text-sm">
        <input type="hidden" name="month" value={period.value} />
        {select(
          'pod',
          'pods',
          pod,
          pods.map((p) => [p.id, p.name]),
        )}
        {select(
          'brand',
          'brands',
          brand,
          data.brands.map((b) => [b.id, b.name]),
        )}
        {select(
          'process',
          'processes',
          process,
          processTypes.map((t) => [t, t]),
        )}
        {select(
          'employee',
          'employees',
          employee,
          data.employees.map((e) => [e.id, e.name]),
        )}
        <button className="button">Apply filters</button>
      </form>

      {!saved ? (
        <p className="text-muted">No roster for this month yet. Select Generate roster.</p>
      ) : (
        <>
          <ul className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {Object.entries(CELL).map(([name, [short, color]]) => (
              <li key={name} className="flex items-center gap-1">
                <span className={`w-7 rounded-sm text-center ${color}`}>{short}</span>
                {name.toLowerCase().replace('_', ' ')}
              </li>
            ))}
            <li>+1 means covering another process (hover to see which)</li>
          </ul>
          <div className="board">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  {dates.map((d) => (
                    <th key={d} className={weekday(d) === 0 ? 'rest' : ''}>
                      {Number(d.slice(8))}
                      <div className="font-normal text-muted">{'SMTWTFS'[weekday(d)]}</div>
                    </th>
                  ))}
                  <th>Days worked</th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => {
                  const brands = Array.from(
                    new Set(
                      data.assignments
                        .filter((a) => a.employeeId === person.id && a.role === 'PRIMARY')
                        .map(
                          (a) => data.processes.find((p) => p.id === a.processId)?.brandId ?? '',
                        ),
                    ),
                  )
                  return (
                    <tr key={person.id}>
                      <th>
                        {person.name}
                        <span className="ml-2 font-normal text-muted">
                          {brands.map((id) => brandName.get(id)).join(', ') || 'backup'}
                        </span>
                      </th>
                      {dates.map((d) => {
                        const entry = entries.get(key(person.id, d))
                        const covers = saved.roster.covers.filter(
                          (c) => c.employeeId === person.id && c.date === d,
                        )
                        const [text, color] = entry ? CELL[entry.status] : ['-', '']
                        const title = covers
                          .map((c) => {
                            const p = data.processes.find((x) => x.id === c.processId)
                            return `Covers ${brandName.get(p?.brandId ?? '')} ${p?.type}`
                          })
                          .join('\n')
                        return (
                          <td key={d} title={title} className={color}>
                            {text}
                            {covers.length > 0 && <sup>+{covers.length}</sup>}
                          </td>
                        )
                      })}
                      <td>
                        {
                          dates.filter((d) => entries.get(key(person.id, d))?.status === 'WORKING')
                            .length
                        }
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  )
}
