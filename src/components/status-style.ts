import type { EntryStatus } from '@/types'

/** Short code and colours for each status, shared by the roster and the edit screen. */
export const STATUS_STYLE: Record<EntryStatus, [string, string]> = {
  WORKING: ['W', 'text-muted'],
  WEEKLY_OFF: ['WO', 'bg-line font-semibold text-ink'],
  LEAVE: ['L', 'bg-[#f6d5cf] font-semibold text-[#7a1f12]'],
  COMP_OFF: ['CO', 'bg-[#e6dcf2] font-semibold text-[#47257a]'],
  HOLIDAY: ['H', 'bg-[#d3e6f7] font-semibold text-[#0f4472]'],
}
