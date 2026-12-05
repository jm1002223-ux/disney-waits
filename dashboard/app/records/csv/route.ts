import { PARK_TZ, loadRecords } from '../../lib/records'

// 「記録」ページの CSV ダウンロード:その日の記録を、日本語名・現地時刻に整えて返す(パスワードの内側。proxy.ts が守る)
// Excel で文字化けしないよう、先頭に BOM を付ける
const esc = (v: string | number) => {
  const s = String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const KIND = { ride: 'アトラクション', other: '分析しない項目', unknown: '未登録' } as const

export async function GET(req: Request) {
  const u = new URL(req.url)
  const park = u.searchParams.get('park') ?? ''
  const date = u.searchParams.get('date') ?? ''
  if (!PARK_TZ[park] || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return new Response('park と date を指定してください', { status: 400 })
  const d = await loadRecords(park, date)
  if (!d) return new Response('この日の記録はありません', { status: 404 })

  const lines = [['日付', '現地時刻', 'アトラクション', 'エリア', '分類', '状態', '待ち時間(分)', 'Queue-Times ID'].join(',')]
  d.times.forEach((t, i) => {
    for (const r of d.rides) {
      const w = r.waits[i]
      if (w === -1) continue
      lines.push([date, t, r.name, r.land, KIND[r.kind], w === null ? '休止' : '営業中', w === null ? '' : w, r.id].map(esc).join(','))
    }
  })
  return new Response('﻿' + lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${park}_${date}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
