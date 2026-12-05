import Link from 'next/link'
import { AppShell } from '../components/AppShell'
import { Records } from '../components/Records'
import { loadPark } from '../lib/load'
import { PARK_TZ, loadRecords } from '../lib/records'
import type { ParkData } from '../lib/types'

export const metadata = { title: '記録 | Disney Waits' }

const PARKS = ['DL', 'DCA', 'TDL', 'TDS']

// from〜to の日付を新しい順に
function dateRange(from: string, to: string) {
  const out: string[] = []
  const d = new Date(`${to}T00:00:00Z`), end = new Date(`${from}T00:00:00Z`)
  while (d >= end) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() - 1) }
  return out
}

export default async function Page({ searchParams }: { searchParams: Promise<{ park?: string; date?: string }> }) {
  const sp = await searchParams
  const summaries = (await Promise.all(PARKS.map(loadPark))).filter((p): p is ParkData => p !== null)
  const park = PARKS.includes(sp.park ?? '') ? sp.park! : 'DL'
  const s = summaries.find(p => p.park === park)
  // 集計(1時間おき)より先に現地の日付が変わったときも、今日を選べるようにする
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: PARK_TZ[park] }).format(new Date())
  const dates = s ? dateRange(s.range.from, today > s.range.to ? today : s.range.to) : []
  let date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : dates[0]
  let data = date ? await loadRecords(park, date) : null
  // 日付を指定せず、今日がまだ開園前なら、記録のある最後の日を出す
  if (!sp.date && !data && s && date !== s.range.to) { date = s.range.to; data = await loadRecords(park, date) }
  const updatedAt = summaries.map(p => p.generated_at).sort().at(-1)

  return (
    <AppShell updatedAt={updatedAt}>
      <div className="mb-4">
        <Link href="/" className="text-xs text-teal-400 hover:text-teal-300">← 分析に戻る</Link>
      </div>
      <Records key={`${park}-${date}`} park={park} parkName={s?.park_name ?? park} parks={PARKS} dates={dates} date={date ?? ''} data={data} />
    </AppShell>
  )
}
