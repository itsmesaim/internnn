import Link from 'next/link'
import { ENTITIES } from '@/lib/setup-fields'

export function SetupNav({ current }: { current?: string }) {
  const links = [
    ...Object.entries(ENTITIES).map(([id, e]) => [`/setup/${id}`, e.title, id]),
    ['/leaves', 'Leaves', 'leaves'],
  ]
  return (
    <nav className="mb-5 flex flex-wrap gap-2 text-sm" aria-label="Setup">
      {links.map(([href, label, id]) => (
        <Link
          key={href}
          href={href}
          aria-current={current === id ? 'page' : undefined}
          className={current === id ? 'button-main' : 'button'}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
