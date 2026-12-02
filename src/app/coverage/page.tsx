import { Header } from '@/components/header'
import { loadPage, type SearchParams } from '@/lib/page-data'
import { entryMap, monthDates, requiredStaff, staffOn, weekday } from '@/lib/rules'

export const dynamic = 'force-dynamic'

export default async function CoveragePage({ searchParams }: { searchParams: SearchParams }) {
  const { period, data, saved, issues } = await loadPage(searchParams)
  const dates = monthDates(period.month, period.year)
  const entries = entryMap(saved?.roster.entries ?? [])
  const brandName = new Map(data.brands.map((b) => [b.id, b.name]))

  return (
    <main className="p-4">
      <Header
        path="/coverage"
        month={period.value}
        status={saved?.status}
        errors={issues.filter((i) => i.severity === 'ERROR').length}
        warnings={issues.filter((i) => i.severity === 'WARNING').length}
      />
      {!saved ? (
        <p className="text-gray-600">No roster for this month yet. Select Generate roster.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-gray-600">
            Cells show actual/required staff. Red is a gap. A dot means the process does not operate.
            Hover for names.
          </p>
          <div className="max-h-[70vh] overflow-auto border">
            <table className="border-collapse text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-20 bg-white p-2 text-left">Brand / process</th>
                  {dates.map((d) => (
                    <th key={d} className="sticky top-0 z-10 min-w-9 border bg-white p-1">
                      {Number(d.slice(8))}
                      <div className="font-normal text-gray-500">{'SMTWTFS'[weekday(d)]}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.processes.map((p) => (
                  <tr key={p.id}>
                    <th className="sticky left-0 whitespace-nowrap border bg-white px-2 text-left">
                      {brandName.get(p.brandId)} {p.type}
                    </th>
                    {dates.map((d) => {
                      const required = requiredStaff(data, p, d)
                      const staff = staffOn(data, entries, saved.roster.covers, p.id, d)
                      const names = data.employees.filter((e) => staff.has(e.id)).map((e) => e.name)
                      const color =
                        required === 0
                          ? 'text-gray-400'
                          : staff.size < required
                            ? 'bg-red-500 font-semibold text-white'
                            : 'bg-green-50 text-green-900'
                      return (
                        <td key={d} title={names.join(', ')} className={`border text-center ${color}`}>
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
