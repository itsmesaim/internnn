import { DayHeads } from '@/components/day-heads'
import { Header } from '@/components/header'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { entryMap, monthDates, processLabel, requiredStaff, staffOn } from '@/lib/rules'

export const dynamic = 'force-dynamic'

export default async function CoveragePage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams
  const { period, data, saved, issues, pending } = await loadPage(searchParams)
  const dates = monthDates(period.month, period.year)
  const entries = entryMap(saved?.roster.entries ?? [])

  return (
    <main className="px-4 pb-8 sm:px-6">
      <Header
        path="/coverage"
        month={period.value}
        status={saved?.status}
        issues={issues}
        pending={pending}
      />
      {!saved ? (
        <p className="text-muted">No roster for this month yet. Select Generate roster.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-muted">
            Cells show actual/required staff. Red is a gap. A dot means the process does not
            operate. Hover for names.
          </p>
          <div className="board">
            <table>
              <thead>
                <tr>
                  <th>Brand / process</th>
                  <DayHeads dates={dates} />
                </tr>
              </thead>
              <tbody>
                {data.processes.map((p) => (
                  <tr key={p.id}>
                    <th>{processLabel(data, p.id)}</th>
                    {dates.map((d) => {
                      const required = requiredStaff(data, p, d)
                      const staff = staffOn(data, entries, saved.roster.covers, p.id, d)
                      const names = data.employees.filter((e) => staff.has(e.id)).map((e) => e.name)
                      const color =
                        required === 0
                          ? 'text-muted'
                          : staff.size < required
                            ? 'bg-gap font-semibold text-white'
                            : ''
                      return (
                        <td key={d} title={names.join(', ')} className={color}>
                          {required === 0 ? '·' : `${staff.size}/${required}`}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  )
}
