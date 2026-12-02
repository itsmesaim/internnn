import { rosterCsv } from '@/lib/csv'
import { parseMonth } from '@/lib/page-data'
import { loadData, loadRoster } from '@/lib/repo'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const period = parseMonth(new URL(request.url).searchParams.get('month') ?? undefined)
  const [{ data }, saved] = await Promise.all([
    loadData(period.month, period.year),
    loadRoster(period.month, period.year),
  ])
  if (!saved) return new Response('No roster for this month yet.', { status: 404 })
  return new Response(rosterCsv(data, saved.roster), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="roster-${period.value}.csv"`,
    },
  })
}
