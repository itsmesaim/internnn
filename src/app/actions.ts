'use server'

import { revalidatePath } from 'next/cache'
import { parseMonth } from '@/lib/page-data'
import { generateAndSave } from '@/lib/repo'

export async function generateRosterAction(form: FormData) {
  const { month, year } = parseMonth(String(form.get('month') ?? ''))
  await generateAndSave(month, year)
  revalidatePath('/', 'layout')
}
