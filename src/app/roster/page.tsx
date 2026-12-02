import { Header } from '@/components/header'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { entryMap, key, monthDates, weekday } from '@/lib/rules'
import type { EntryStatus } from '@/types'

export const dynamic = 'force-dynamic'

const CELL: Record<EntryStatus, [string, string]> = {
  WORKING: ['W', 'bg-green-50 text-green-900'],
  WEEKLY_OFF: ['WO', 'bg-gray-200 text-gray-700'],
  LEAVE: ['L', 'bg-red-200 text-red-900'],
  COMP_OFF: ['CO', 'bg-purple-200 text-purple-900'],
  HOLIDAY: ['H', 'bg-blue-200 text-blue-900'],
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
    <select
      name={name}
      aria-label={label}
      defaultValue={value}
      className="rounded border px-2 py-1"
    >
      <option value="">All {label}</option>
      {options.map(([id, text]) => (
        <option key={id} value={id}>
          {text}
        </option>
      ))}
    </select>
  )

  return (
    <main className="p-4">
      <Header
        path="/roster"
        month={period.value}
        status={saved?.status}
        errors={issues.filter((i) => i.severity === 'ERROR').length}
        warnings={issues.filter((i) => i.severity === 'WARNING').length}
      />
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
        <button className="rounded border px-3 py-1">Filter</button>
      </form>

      {!saved ? (
        <p className="text-gray-600">No roster for this month yet. Select Generate roster.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-gray-600">
            W working · WO weekly off · L leave · CO comp-off · H holiday · +n backup cover
          </p>
          <div className="max-h-[70vh] overflow-auto border">
            <table className="border-collapse text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-20 bg-white p-2 text-left">Employee</th>
                  {dates.map((d) => (
                    <th key={d} className="sticky top-0 z-10 min-w-8 border bg-white p-1">
                      {Number(d.slice(8))}
                      <div className="font-normal text-gray-500">{'SMTWTFS'[weekday(d)]}</div>
                    </th>
                  ))}
                  <th className="sticky top-0 border bg-white p-1">Days worked</th>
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
                      <th className="sticky left-0 whitespace-nowrap border bg-white px-2 text-left">
                        {person.name}
                        <span className="ml-2 font-normal text-gray-500">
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
                          <td key={d} title={title} className={`border text-center ${color}`}>
                            {text}
                            {covers.length > 0 && <sup>+{covers.length}</sup>}
                          </td>
                        )
                      })}
                      <td className="border text-center">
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
