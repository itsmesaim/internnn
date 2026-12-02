import { Header } from '@/components/header'
import { loadPage, type SearchParams } from '@/lib/page-data'
import type { Issue } from '@/types'

export const dynamic = 'force-dynamic'

function IssueList({ title, issues }: { title: string; issues: Issue[] }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-base font-semibold">
        {title} ({issues.length})
      </h2>
      {issues.length === 0 && <p className="text-sm text-muted">None.</p>}
      <ul className="max-w-3xl divide-y divide-line border-y border-line">
        {issues.map((issue, i) => (
          <li key={i} className="py-2 text-sm">
            <div>
              <span className={issue.severity === 'ERROR' ? 'font-semibold text-gap' : ''}>
                {issue.message}
              </span>
            </div>
            {issue.suggestions.length > 0 && (
              <ul className="ml-5 mt-1 list-disc text-muted">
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

export default async function IssuesPage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams
  const { period, saved, issues, pending } = await loadPage(searchParams)
  const sorted = [...issues].sort((a, b) => a.date.localeCompare(b.date))
  const errors = sorted.filter((i) => i.severity === 'ERROR')
  const warnings = sorted.filter((i) => i.severity === 'WARNING')

  return (
    <main className="px-4 pb-8 sm:px-6">
      <Header
        path="/issues"
        month={period.value}
        status={saved?.status}
        issues={issues}
        pending={pending}
      />
      {!saved ? (
        <p className="text-muted">No roster for this month yet. Select Generate roster.</p>
      ) : (
        <>
          <IssueList title="Errors (block publishing)" issues={errors} />
          <IssueList title="Warnings" issues={warnings} />
        </>
      )}
    </main>
  )
}
