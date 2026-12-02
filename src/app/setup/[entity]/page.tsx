import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SetupNav } from '@/components/setup-nav'
import { Tabs } from '@/components/tabs'
import { SubmitButton } from '@/components/submit-button'
import type { SearchParams } from '@/lib/page-data'
import { listRows, loadOptions } from '@/lib/setup-db'
import { ENTITIES, isEntity, type Entity, type Field, type Options } from '@/lib/setup-fields'
import { setupAction } from '../actions'

export const dynamic = 'force-dynamic'

const choices = (field: Field, options: Options) =>
  typeof field.options === 'string' ? options[field.options] : (field.options ?? [])

function RowForm(props: { entity: Entity; options: Options; row?: Record<string, unknown> }) {
  const { entity, options, row } = props
  return (
    <form action={setupAction} className="flex flex-wrap items-end gap-2 py-2">
      <input type="hidden" name="entity" value={entity} />
      <input type="hidden" name="id" value={String(row?.id ?? '')} />
      {ENTITIES[entity].fields.map((field) => {
        const value = String(row?.[field.name] ?? '')
        if (field.kind === 'checkbox') {
          return (
            <label key={field.name} className="flex items-center gap-1 py-1.5">
              <input
                type="checkbox"
                name={field.name}
                defaultChecked={row ? !!row[field.name] : true}
              />
              {field.label}
            </label>
          )
        }
        return (
          <label key={field.name} className="grid gap-1">
            {field.label}
            {field.kind === 'select' ? (
              <select name={field.name} defaultValue={value} className="field">
                {field.optional && <option value="">None</option>}
                {choices(field, options).map(([id, text]) => (
                  <option key={id} value={id}>
                    {text}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={field.kind}
                name={field.name}
                defaultValue={
                  value ||
                  (field.kind === 'number' ? (field.name === 'maxBrandsPerDay' ? '2' : '1') : '')
                }
                min={field.min}
                max={field.max}
                required={!field.optional}
                className={`field ${field.kind === 'number' ? 'w-20' : ''}`}
              />
            )}
          </label>
        )
      })}
      <SubmitButton label={row ? 'Save' : 'Add'} busy="Saving" />
      {row && (
        <details className="py-1.5">
          <summary className="cursor-pointer text-gap">Remove</summary>
          <button name="intent" value="remove" className="button mt-1 text-gap">
            Confirm removal
          </button>
        </details>
      )}
    </form>
  )
}

export default async function EntityPage(props: {
  params: Promise<{ entity: string }>
  searchParams: Promise<SearchParams>
}) {
  const { entity } = await props.params
  if (!isEntity(entity)) notFound()
  const { q = '', error, saved } = await props.searchParams
  const [rows, options] = await Promise.all([listRows(entity), loadOptions()])
  const { title, fields } = ENTITIES[entity]

  // A readable one-line summary of a row, also used by the search box.
  const summary = (row: Record<string, unknown>) =>
    fields
      .filter((f) => !f.name.startsWith('minStaff') && f.kind !== 'checkbox' && f.kind !== 'number')
      .map((f) => {
        const value = String(row[f.name] ?? '')
        return f.kind === 'select'
          ? (choices(f, options).find(([id]) => id === value)?.[1] ?? '')
          : value
      })
      .filter(Boolean)
      .join(', ') + (row.active === false ? ' (inactive)' : '')
  const shown = rows.filter((r) => summary(r).toLowerCase().includes(q.toLowerCase()))

  return (
    <main className="px-4 pb-8 text-sm sm:px-6">
      <Tabs current="/setup" />
      <h1 className="mb-3 mt-5 text-2xl font-semibold tracking-tight">{title}</h1>
      <SetupNav current={entity} />
      <p role="status" className={error ? 'mb-3 font-semibold text-gap' : 'mb-3'}>
        {error ??
          (saved && (
            <>
              Saved.{' '}
              <Link href="/roster" className="text-brand underline">
                Open the roster to apply it
              </Link>
            </>
          ))}
      </p>

      <h2 className="text-base font-semibold">Add</h2>
      <RowForm entity={entity} options={options} />

      <form method="get" className="my-4 flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          aria-label={`Search ${title}`}
          placeholder="Search"
          className="field"
        />
        <button className="button">Search</button>
      </form>

      <p className="mb-1 text-muted">
        {shown.length} of {rows.length}. Select a row to edit it.
      </p>
      <ul className="divide-y divide-line border-y border-line">
        {shown.map((row) => (
          <li key={String(row.id)}>
            <details>
              <summary className="cursor-pointer py-2">{summary(row)}</summary>
              <RowForm entity={entity} options={options} row={row} />
            </details>
          </li>
        ))}
      </ul>
    </main>
  )
}
