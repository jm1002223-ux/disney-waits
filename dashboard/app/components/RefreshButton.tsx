'use client'

import { RotateCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { refreshData } from '../actions'

export function RefreshButton() {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      onClick={() => start(async () => { await refreshData(); router.refresh() })}
      disabled={pending}
      aria-label="最新の集計を読み直す"
      title="最新の集計を読み直す"
      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] sm:text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-60"
    >
      <RotateCw size={12} className={pending ? 'animate-spin' : ''} />
      <span>{pending ? '更新中' : '更新'}</span>
    </button>
  )
}
