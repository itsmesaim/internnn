import type { Impact } from '@/lib/changes'
import { processLabel } from '@/lib/rules'
import type { Cover, Issue, ValidationInput } from '@/types'

export function ImpactPanel({ result, data }: { result: Impact; data: ValidationInput }) {
  const cover = (c: Cover) => {
    const person = data.employees.find((e) => e.id === c.employeeId)?.name
    return `${person} covers ${processLabel(data, c.processId)}`
  }
  const issue = (i: Issue) => (
    <>
      {i.message}
      {i.suggestions.length > 0 && (
        <span className="block text-muted">{i.suggestions.join('. ')}</span>
      )}
    </>
  )
  const list = (title: string, items: React.ReactNode[], color = '') =>
    items.length > 0 && (
      <div>
        <h3 className={`font-semibold ${color}`}>{title}</h3>
        <ul className="ml-5 list-disc">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </div>
    )

  return (
    <section
      className="space-y-3 rounded-xl border border-line bg-white p-5 text-sm shadow-sm"
      aria-label="Impact"
    >
      <h2 className="text-base font-semibold">
        After this change the month has {result.errorsAfter} errors
      </h2>
      {list('New errors', result.newErrors.map(issue), 'text-gap')}
      {list('Resolved errors', result.resolvedErrors.map(issue))}
      {list('Backups added', result.addedCovers.map(cover))}
      {list('Backups removed', result.removedCovers.map(cover))}
      {result.newErrors.length +
        result.resolvedErrors.length +
        result.addedCovers.length +
        result.removedCovers.length ===
        0 && <p className="text-muted">Coverage does not change.</p>}
    </section>
  )
}
