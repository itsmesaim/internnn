import { Header } from '@/components/header'
import { loadPage, type SearchParams } from '@/lib/page-data'
import type { Issue } from '@/types'

export const dynamic = 'force-dynamic'

function IssueList({ title, issues }: { title: string; issues: Issue[] }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 font-semibold">
        {title} ({issues.length})
      </h2>
      {issues.length === 0 && <p className="text-sm text-gray-600">None.</p>}
      <ul className="space-y-2">
        {issues.map((issue, i) => (
          <li
            key={i}
            className={`rounded border-l-4 bg-gray-50 p-2 text-sm ${
              issue.severity === 'ERROR' ? 'border-red-500' : 'border-amber-400'
            }`}
          >
            <div>
              <span className="mr-2 font-mono text-xs text-gray-500">{issue.code}</span>
              {issue.message}
            </div>
            {issue.suggestions.length > 0 && (
              <ul className="ml-5 mt-1 list-disc text-gray-600">
                {issue.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default async function IssuesPage({ searchParams }: { searchParams: SearchParams }) {
  const { period, saved, issues } = await loadPage(searchParams)
  const sorted = [...issues].sort((a, b) => a.date.localeCompare(b.date))
  const errors = sorted.filter((i) => i.severity === 'ERROR')
  const warnings = sorted.filter((i) => i.severity === 'WARNING')

  return (
    <main className="max-w-4xl p-4">
      <Header
        path="/issues"
        month={period.value}
        status={saved?.status}
        errors={errors.length}
        warnings={warnings.length}
      />
      {!saved ? (
        <p className="text-gray-600">No roster for this month yet. Select Generate roster.</p>
      ) : (
        <>
          <IssueList title="Errors (block publishing)" issues={errors} />
          <IssueList title="Warnings" issues={warnings} />
        </>
      )}
    </main>
  )
}
