import Link from 'next/link'
import { Tabs } from '@/components/tabs'

const SCREENS = [
  ['/roster', 'Roster', 'Generate a month, edit any day, publish and export.'],
  ['/coverage', 'Coverage', 'Required against actual staff for every brand and process.'],
  ['/issues', 'Issues', 'What blocks publishing, why, and who could cover.'],
  ['/leaves', 'Leaves', 'Add requests and see the effect before approving.'],
  ['/setup', 'Setup', 'Employees, pods, brands, rules, assignments and holidays.'],
]

export default function Home() {
  return (
    <main className="px-4 pb-10 sm:px-6">
      <Tabs />
      <div className="mx-auto mt-10 max-w-4xl">
        <h1 className="max-w-xl text-4xl font-semibold leading-tight tracking-tight">
          See who covers every brand, every day of the month.
        </h1>
        <p className="mt-3 max-w-xl text-muted">
          Plan weekly offs and leave without leaving a client uncovered. Gaps show up before the
          roster goes out.
        </p>
        <Link href="/roster" className="button-main mt-6 inline-block px-5 py-2.5">
          Open the roster
        </Link>

        <ul className="mt-10 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {SCREENS.map(([href, name, text]) => (
            <li key={href}>
              <Link href={href} className="flex flex-wrap gap-x-6 px-5 py-4 hover:bg-mist">
                <span className="w-28 font-semibold text-brand">{name}</span>
                <span className="text-muted">{text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
