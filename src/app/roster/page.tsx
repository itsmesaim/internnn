import Link from 'next/link'
import { DayHeads } from '@/components/day-heads'
import { STATUS_STYLE } from '@/components/status-style'
import { Header } from '@/components/header'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { entryMap, key, monthDates, processLabel } from '@/lib/rules'

export const dynamic = 'force-dynamic'

export default async function RosterPage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams
  const { period, data, pods, saved, issues, pending } = await loadPage(searchParams)
  const { pod = '', brand = '', process = '', employee = '' } = searchParams
  const dates = monthDates(period.month, period.year)
  const entries = entryMap(saved?.roster.entries ?? [])
  const brandName = new Map(data.brands.map((b) => [b.id, b.name]))
  const processTypes = Array.from(new Set(data.processes.map((p) => p.type))).sort()

  // Each error points at the cells that cause it: the person named, or the owners who are away.
  const errors = issues
    .filter((i) => i.severity === 'ERROR')
    .map((issue) => {
      const who = issue.employeeId
        ? [issue.employeeId]
        : data.assignments
            .filter((a) => a.processId === issue.processId && a.role === 'PRIMARY')
            .map((a) => a.employeeId)
            .filter((id) => entries.get(key(id, issue.date))?.status !== 'WORKING')
      return { issue, cells: who.map((id) => key(id, issue.date)) }
    })
  const problems = new Set(errors.flatMap((e) => e.cells))
  const errorDates = new Set(errors.map((e) => e.issue.date))
  const cellId = (cell: string) => `cell-${cell.replace('|', '-')}`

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
      <Header
        path="/roster"
        month={period.value}
        status={saved?.status}
        issues={issues}
        pending={pending}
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
        <button className="button">Apply filters</button>
      </form>

      {!saved ? (
        <p className="text-muted">No roster for this month yet. Select Generate roster.</p>
      ) : (
        <>
          {errors.length > 0 && (
            <section
              aria-label="Errors"
              className="mb-4 rounded-xl border border-gap bg-[#fdf0ee] px-4 py-3 text-sm"
            >
              <h2 className="font-semibold text-gap">Fix these before publishing</h2>
              <ul className="mt-1 max-h-32 overflow-auto">
                {errors.map(({ issue, cells }, i) => (
                  <li key={i} className="flex flex-wrap gap-x-4 py-0.5">
                    <span>{issue.message}</span>
                    {cells[0] && (
                      <>
                        <a href={`#${cellId(cells[0])}`} className="text-brand underline">
                          Show in grid
                        </a>
                        <Link
                          href={`/edit?employee=${cells[0].split('|')[0]}&date=${issue.date}`}
                          className="text-brand underline"
                        >
                          Open day
                        </Link>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ul className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {Object.entries(STATUS_STYLE).map(([name, [short, color]]) => (
              <li key={name} className="flex items-center gap-1">
                <span className={`w-7 rounded-sm text-center ${color}`}>{short}</span>
                {name.toLowerCase().replace('_', ' ')}
              </li>
            ))}
            <li>+1 means covering another process (hover to see which)</li>
            <li>Underlined cells were set by hand. Select a cell to edit it.</li>
          </ul>
          <div className="board">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <DayHeads dates={dates} errors={errorDates} />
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
                        <Link
                          href={`/employee?id=${person.id}&month=${period.value}`}
                          prefetch={false}
                          className="hover:underline"
                        >
                          {person.name}
                        </Link>
                        <span className="ml-2 font-normal text-muted">
                          {brands.map((id) => brandName.get(id)).join(', ') || 'backup'}
                        </span>
                      </th>
                      {dates.map((d) => {
                        const entry = entries.get(key(person.id, d))
                        const covers = saved.roster.covers.filter(
                          (c) => c.employeeId === person.id && c.date === d,
                        )
                        const [text, color] = entry ? STATUS_STYLE[entry.status] : ['-', '']
                        const title = covers
                          .map((c) => `Covers ${processLabel(data, c.processId)}`)
                          .join('\n')
                        const problem = problems.has(key(person.id, d))
                        return (
                          <td
                            key={d}
                            id={problem ? cellId(key(person.id, d)) : undefined}
                            title={problem ? 'This causes a coverage error' : title}
                            className={problem ? 'problem' : color}
                          >
                            {entry ? (
                              <Link
                                href={`/edit?employee=${person.id}&date=${d}`}
                                prefetch={false}
                                aria-label={`Edit ${person.name} on ${d}`}
                                className={`block leading-8 ${entry.manual ? 'underline decoration-2' : ''}`}
                              >
                                {text}
                                {covers.length > 0 && <sup>+{covers.length}</sup>}
                              </Link>
                            ) : (
                              text
                            )}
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
