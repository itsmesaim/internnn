'use server'

import { timingSafeEqual } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { formText } from '@/lib/form'
import { seedDatabase } from '@/lib/seed-db'
import { loadOptions, removeRow, saveRow } from '@/lib/setup-db'
import { isEntity, parseForm } from '@/lib/setup-fields'

function explain(error: unknown): string {
  const code = (error as { code?: string }).code
  if (code === 'P2002')
    return 'That already exists. Emails, holiday dates and assignments are unique.'
  if (code) return 'The database rejected this change. Reload the page and try again.'
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export async function setupAction(form: FormData) {
  const entity = formText(form, 'entity')
  if (!isEntity(entity)) redirect('/setup')
  let message = ''
  try {
    const id = formText(form, 'id')
    if (formText(form, 'intent') === 'remove') await removeRow(entity, id)
    else {
      const row = parseForm(entity, (name) => formText(form, name), await loadOptions())
      await saveRow(entity, id, row)
    }
    // Rules changed, so published rosters need to be checked and published again.
    await db.roster.updateMany({ data: { status: 'DRAFT' } })
  } catch (error) {
    message = explain(error)
  }
  revalidatePath('/', 'layout')
  const query = new URLSearchParams(message ? { error: message } : { saved: '1' })
  redirect(`/setup/${entity}?${query}`)
}

export async function resetDemoAction(form: FormData) {
  const expected = process.env.RESET_DEMO_PASSWORD
  const given = Buffer.from(formText(form, 'password'))
  // Refuse when no real password is configured.
  const allowed =
    !!expected &&
    expected !== 'changeme' &&
    given.length === Buffer.from(expected).length &&
    timingSafeEqual(given, Buffer.from(expected))
  if (!allowed) redirect('/setup?reset=refused')
  await seedDatabase(db)
  revalidatePath('/', 'layout')
  redirect('/setup?reset=done')
}
