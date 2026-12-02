import { SetupNav } from '@/components/setup-nav'
import { Tabs } from '@/components/tabs'
import { SubmitButton } from '@/components/submit-button'
import type { SearchParams } from '@/lib/page-data'
import { resetDemoAction } from './actions'

export default async function SetupPage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams
  return (
    <main className="px-4 pb-8 sm:px-6">
      <Tabs current="/setup" />
      <h1 className="mb-3 mt-5 text-2xl font-semibold tracking-tight">Setup</h1>
      <SetupNav />
      <p className="mb-8 max-w-xl text-sm text-muted">
        Choose what to change. After a change, open the roster. If it is out of date, it shows an
        Update roster button.
      </p>

      <h2 className="text-base font-semibold">Reset demo data</h2>
      <p className="mb-2 max-w-xl text-sm text-muted">
        Deletes everything, including rosters, and loads the sample data again.
      </p>
      <form action={resetDemoAction} className="flex flex-wrap gap-2 text-sm">
        <input
          type="password"
          name="password"
          required
          aria-label="Reset password"
          placeholder="Reset password"
          className="field"
        />
        <SubmitButton label="Reset demo data" busy="Resetting" />
      </form>
      <p role="status" className="mt-2 text-sm">
        {searchParams.reset === 'done' && 'Demo data was reset.'}
        {searchParams.reset === 'refused' && (
          <span className="text-gap">
            Not reset. Check the password. The server needs RESET_DEMO_PASSWORD set.
          </span>
        )}
      </p>
    </main>
  )
}
