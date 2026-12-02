import { weekday } from '@/lib/rules'

/** One column heading per date, with Sundays shaded. */
export function DayHeads({ dates, errors }: { dates: string[]; errors?: Set<string> }) {
  return dates.map((d) => (
    <th key={d} className={errors?.has(d) ? 'gap-day' : weekday(d) === 0 ? 'rest' : ''}>
      {Number(d.slice(8))}
      <div className="font-normal text-muted">{'SMTWTFS'[weekday(d)]}</div>
    </th>
  ))
}
