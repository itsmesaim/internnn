'use client'

import { useFormStatus } from 'react-dom'

export function SubmitButton({ label, busy }: { label: string; busy: string }) {
  const { pending } = useFormStatus()
  return (
    <button className="button-main disabled:opacity-60" disabled={pending}>
      {pending ? busy : label}
    </button>
  )
}
