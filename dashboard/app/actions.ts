'use server'

import { revalidatePath } from 'next/cache'

// 「最新に更新」ボタン:5分待たずに、GitHub の集計(summary/)を読み直す。
// 集計そのものは Actions が1時間おきに作る。ここでは保存済みの表示を捨てるだけ
export async function refreshData() {
  revalidatePath('/', 'layout')
}
