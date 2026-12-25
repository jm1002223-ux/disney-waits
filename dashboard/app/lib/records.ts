// 「記録」ページ用:集めた記録そのもの(data/<park>/<現地日付>.csv)を GitHub の公開ファイルから読み、見やすい形に直す。
// 名前の日本語訳は rides.json。ファイルのダウンロードは付けない(画面で見るだけ)
const REPO = process.env.DASHBOARD_REPO_RAW ?? 'https://raw.githubusercontent.com/jm1002223-ux/disney-waits/main'

export const PARK_TZ: Record<string, string> = {
  DL: 'America/Los_Angeles', DCA: 'America/Los_Angeles', TDL: 'Asia/Tokyo', TDS: 'Asia/Tokyo',
}

export type RecordRide = {
  id: number
  name: string // 日本語名(rides.json に無ければ記録の英語名)
  land: string
  kind: 'ride' | 'other' | 'unknown' // ride=分析するアトラクション / other=分析しない登録済み項目 / unknown=未登録
  waits: (number | null)[] // times と同じ並び。null=休止、undefined相当の記録なしは -1
}
export type DayRecords = { park: string; date: string; times: string[]; rides: RecordRide[]; rows: number }

type RidesJson = Record<string, Record<string, { queue_times_id?: number; name: string }>>

async function getText(url: string) {
  // 開くたびに読み直す。?t= は GitHub 側の数分の保存をよけるため(1分単位)
  const r = await fetch(`${url}?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" })
  return r.ok ? r.text() : null
}

// カンマや " を含む名前に対応した、1行ずつのCSV読み取り
function parseLine(line: string) {
  const out: string[] = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (c === '"') q = false
      else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out
}

export async function loadRecords(park: string, date: string): Promise<DayRecords | null> {
  const [csv, ridesText] = await Promise.all([getText(`${REPO}/data/${park}/${date}.csv`), getText(`${REPO}/rides.json`)])
  if (!csv) return null
  const rj: RidesJson = ridesText ? JSON.parse(ridesText) : {}
  const names = new Map<number, { name: string; kind: RecordRide['kind'] }>()
  for (const r of Object.values(rj[park] ?? {})) if (r.queue_times_id) names.set(r.queue_times_id, { name: r.name, kind: 'ride' })
  const na = (rj as unknown as { _not_analyzed?: RidesJson })._not_analyzed?.[park] ?? {}
  for (const r of Object.values(na)) if (r.queue_times_id) names.set(r.queue_times_id, { name: r.name, kind: 'other' })

  const fmt = new Intl.DateTimeFormat('ja-JP', { timeZone: PARK_TZ[park], hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const lines = csv.split(/\r?\n/).filter(Boolean)
  const head = parseLine(lines[0])
  const col = (k: string) => head.indexOf(k)
  const [iT, iId, iName, iLand, iOpen, iWait] = ['fetched_utc', 'ride_id', 'ride_name', 'land', 'is_open', 'wait_time'].map(col)

  const timeIdx = new Map<string, number>()
  const times: string[] = []
  const rides = new Map<number, RecordRide>()
  const cells: [number, number, number | null][] = []
  for (const line of lines.slice(1)) {
    const f = parseLine(line)
    const t = f[iT]
    if (!timeIdx.has(t)) { timeIdx.set(t, times.length); times.push(fmt.format(new Date(t))) }
    const id = Number(f[iId])
    if (!rides.has(id)) {
      const m = names.get(id)
      rides.set(id, { id, name: m?.name ?? f[iName], land: f[iLand], kind: m?.kind ?? 'unknown', waits: [] })
    }
    const open = f[iOpen] === '1' || f[iOpen] === 'True' || f[iOpen] === 'true'
    cells.push([id, timeIdx.get(t)!, open ? Number(f[iWait]) : null])
  }
  for (const r of rides.values()) r.waits = Array(times.length).fill(-1)
  for (const [id, ti, w] of cells) rides.get(id)!.waits[ti] = w
  return { park, date, times, rides: [...rides.values()], rows: lines.length - 1 }
}
