'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Card, Segmented, md, rampColor } from './ui'
import type { DayRecords, RecordRide } from '../lib/records'

const WEEK = ['日', '月', '火', '水', '木', '金', '土']
const wd = (d: string) => WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]
const CUTS = [5, 15, 25, 35, 50, 70, 90]

type Sort = 'wait' | 'land'

// 1つの記録(待ち時間)の表示。null=休止、-1=その回の記録なし
function Wait({ v }: { v: number | null }) {
  if (v === -1) return <span className="text-zinc-600">–</span>
  if (v === null) return <span className="text-[11px] text-zinc-500">休止</span>
  return <span className="font-semibold tabular-nums text-zinc-100">{v}<span className="ml-0.5 text-[10px] font-normal text-zinc-500">分</span></span>
}

function Timeline({ ride, times, at, onPick }: { ride: RecordRide; times: string[]; at: number; onPick: (i: number) => void }) {
  const open = ride.waits.filter((w): w is number => w !== null && w >= 0)
  const closed = ride.waits.filter(w => w === null).length
  const max = open.length ? Math.max(...open) : null
  const min = open.length ? Math.min(...open) : null
  return (
    <div className="space-y-2 px-1 pb-3 pt-1">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400">
        <span>最大 <b className="text-zinc-200">{max ?? '-'}分</b></span>
        <span>最小 <b className="text-zinc-200">{min ?? '-'}分</b></span>
        <span>休止の記録 <b className="text-zinc-200">{closed}回</b>/{times.length}回</span>
      </div>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-8 lg:grid-cols-12">
        {ride.waits.map((w, i) => (
          <button key={i} type="button" onClick={() => onPick(i)}
            className={`rounded-md px-1 py-1 text-center leading-tight ${i === at ? 'ring-2 ring-teal-300' : ''}`}
            style={{ background: w !== null && w >= 0 ? rampColor(w, CUTS) : '#18181b' }}>
            <div className="text-[10px] text-zinc-300/80 tabular-nums">{times[i]}</div>
            <div className={`text-xs tabular-nums ${w !== null && w >= 50 ? 'text-zinc-950 font-semibold' : 'text-zinc-100'}`}>
              {w === -1 ? '–' : w === null ? '休' : w}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

function RideRows({ rides, at, times, openId, setOpenId, setAt }: {
  rides: RecordRide[]; at: number; times: string[]; openId: number | null; setOpenId: (id: number | null) => void; setAt: (i: number) => void
}) {
  return (
    <ul className="divide-y divide-zinc-800/70">
      {rides.map(r => {
        const on = openId === r.id
        return (
          <li key={r.id}>
            <button type="button" onClick={() => setOpenId(on ? null : r.id)} aria-expanded={on}
              className="flex w-full items-center justify-between gap-3 px-1 py-2 text-left hover:bg-white/[0.03]">
              <span className="min-w-0">
                <span className="block truncate text-sm text-zinc-200">
                  {r.name}
                  {r.kind === 'unknown' && <span className="ml-1.5 rounded bg-amber-500/15 px-1 text-[10px] text-amber-300">未登録</span>}
                </span>
                <span className="block truncate text-[11px] text-zinc-500">{r.land}</span>
              </span>
              <span className="shrink-0"><Wait v={r.waits[at]} /></span>
            </button>
            {on && <Timeline ride={r} times={times} at={at} onPick={setAt} />}
          </li>
        )
      })}
    </ul>
  )
}

export function Records({ park, parkName, parks, dates, date, data }: {
  park: string; parkName: string; parks: string[]; dates: string[]; date: string; data: DayRecords | null
}) {
  const last = data ? data.times.length - 1 : 0
  const [at, setAt] = useState(last)
  const [sort, setSort] = useState<Sort>('wait')
  const [openId, setOpenId] = useState<number | null>(null)
  const [showOther, setShowOther] = useState(false)
  const tzLabel = park === 'TDL' || park === 'TDS' ? '日本時間' : '太平洋時間'

  const { main, other, openCount } = useMemo(() => {
    if (!data) return { main: [], other: [], openCount: 0 }
    const key = (r: RecordRide) => r.waits[at]
    const byWait = (a: RecordRide, b: RecordRide) => {
      const va = key(a), vb = key(b)
      const rank = (v: number | null) => (v === null ? -1 : v === -1 ? -2 : v)
      return rank(vb) - rank(va) || a.name.localeCompare(b.name, 'ja')
    }
    const byLand = (a: RecordRide, b: RecordRide) => a.land.localeCompare(b.land) || a.name.localeCompare(b.name, 'ja')
    const cmp = sort === 'wait' ? byWait : byLand
    const main = data.rides.filter(r => r.kind !== 'other').sort(cmp)
    const other = data.rides.filter(r => r.kind === 'other').sort(cmp)
    const openCount = main.filter(r => r.kind === 'ride' && typeof key(r) === 'number' && key(r)! >= 0).length
    return { main, other, openCount }
  }, [data, at, sort])

  const step = (d: number) => setAt(i => Math.min(last, Math.max(0, i + d)))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">記録:{parkName}</h1>
          <p className="mt-1 text-xs text-zinc-500">集めた待ち時間をそのまま表示(約5分おき)。時刻は現地({tzLabel})</p>
        </div>
        <div className="inline-flex flex-wrap rounded-xl border border-zinc-800 bg-zinc-900/60 p-0.5">
          {parks.map(p => (
            <Link key={p} href={`/records?park=${p}`} aria-current={p === park ? 'page' : undefined}
              className={`px-3 py-1 text-xs rounded-lg ${p === park ? 'bg-teal-500/15 text-teal-300' : 'text-zinc-400 hover:text-zinc-200'}`}>{p}</Link>
          ))}
        </div>
      </div>

      {/* 日付(新しい順、横にスクロール) */}
      <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="日付">
        {dates.map(d => (
          <Link key={d} href={`/records?park=${park}&date=${d}`} aria-current={d === date ? 'page' : undefined}
            className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs tabular-nums ${d === date ? 'border-teal-500/40 bg-teal-500/10 text-teal-300' : 'border-zinc-800 text-zinc-400 hover:border-zinc-700'}`}>
            {md(d)}({wd(d)})
          </Link>
        ))}
      </nav>

      {!data || !data.times.length ? (
        <div className="rounded-2xl border border-zinc-800/60 bg-zinc-900/30 px-5 py-12 text-center text-sm text-zinc-400">
          {date ? `${md(date)} の記録はまだありません(閉園中は記録しません)` : '記録がありません'}
        </div>
      ) : (
        <>
          {/* 時刻の選択 */}
          <div className="sticky top-[calc(env(safe-area-inset-top,0px)+3.5rem)] z-30 -mx-4 border-b border-white/[0.06] bg-[#0d1f17]/90 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:rounded-2xl sm:border">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => step(-1)} disabled={at === 0} aria-label="前の記録"
                className="rounded-lg border border-white/10 p-1.5 text-zinc-300 disabled:opacity-40"><ChevronLeft size={16} /></button>
              <div className="min-w-0 flex-1 text-center">
                <div className="text-lg font-bold tabular-nums text-white">{data.times[at]}</div>
                <div className="text-[11px] text-zinc-500">{md(date)}の{at + 1}回目/{data.times.length}回 ・ 営業中 {openCount}件</div>
              </div>
              <button type="button" onClick={() => step(1)} disabled={at === last} aria-label="次の記録"
                className="rounded-lg border border-white/10 p-1.5 text-zinc-300 disabled:opacity-40"><ChevronRight size={16} /></button>
            </div>
            <input type="range" min={0} max={last} value={at} onChange={e => setAt(Number(e.target.value))}
              aria-label="時刻" className="mt-2 w-full accent-teal-400" />
            <div className="flex justify-between text-[10px] text-zinc-500 tabular-nums">
              <span>{data.times[0]}</span>
              <button type="button" onClick={() => setAt(last)} className="text-teal-400">最新へ</button>
              <span>{data.times[last]}</span>
            </div>
          </div>

          <Card title={`アトラクション(${main.length}件)`} note={<Segmented value={sort} options={[['wait', '待ち時間順'], ['land', 'エリア順']]} onChange={setSort} />}>
            <p className="-mt-2 text-[11px] text-zinc-500">行を押すと、その日の記録がすべて出ます(マスを押すとその時刻へ)</p>
            <RideRows rides={main} at={at} times={data.times} openId={openId} setOpenId={setOpenId} setAt={setAt} />
          </Card>

          {other.length > 0 && (
            <Card title={`分析しない項目(${other.length}件)`} note={
              <button type="button" onClick={() => setShowOther(v => !v)} className="text-teal-400">{showOther ? '閉じる' : '表示する'}</button>}>
              <p className="-mt-2 text-[11px] text-zinc-500">鉄道の駅・ショー・体験・シングルライダーの列など</p>
              {showOther && <RideRows rides={other} at={at} times={data.times} openId={openId} setOpenId={setOpenId} setAt={setAt} />}
            </Card>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <a href={`/records/csv?park=${park}&date=${date}`} download
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-xs text-teal-300 hover:bg-teal-500/15">
              <Download size={14} aria-hidden />{md(date)}の記録をCSVでダウンロード
            </a>
            <span className="text-[11px] text-zinc-500">日本語名・現地時刻に整えた形。Powered by Queue-Times.com。手元で見る用(ほかへ配らない)</span>
          </div>

          <ul className="space-y-1 text-[11px] text-zinc-500">
            <li>・公式アプリの表示待ち時間で、実際の待ちより長めに出やすい。「休止」は営業していない表示(閉園中・シス調)</li>
            <li>・ホーンテッドマンションの「13分」は、ほぼ待ちなしの意味(13にちなんだ演出)</li>
            <li>・閉園直後の1回や深夜の記録も、届いたまま載せています(分析では外しています)</li>
            <li>・この日の記録 {data.rows.toLocaleString()}件</li>
          </ul>
        </>
      )}
    </div>
  )
}
