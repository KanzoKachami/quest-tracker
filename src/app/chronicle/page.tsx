import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/Nav'

export const dynamic = 'force-dynamic'

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']

export default async function ChroniclePage() {
  const supabase = createClient()
  const { data } = await supabase.from('chronicle').select('id, title, sphere, done_on').order('done_on', { ascending: false }).limit(2000)
  const rows = data ?? []

  const byMonth = new Map<string, typeof rows>()
  for (const r of rows) {
    const k = r.done_on.slice(0, 7)
    byMonth.set(k, [...(byMonth.get(k) ?? []), r])
  }
  const spheres = new Map<string, number>()
  for (const r of rows) spheres.set(r.sphere ?? '—', (spheres.get(r.sphere ?? '—') ?? 0) + 1)

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Летопись</h1>
      <Nav active="/chronicle" />

      <div className="mb-6 rounded-2xl bg-zinc-900 p-4 text-center ring-1 ring-zinc-800">
        <div className="text-4xl font-black text-yellow-400">{rows.length}</div>
        <div className="text-sm text-zinc-400">квестов выполнено</div>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-xs">
          {[...spheres.entries()].sort((a, b) => b[1] - a[1]).map(([s, n]) => (
            <span key={s} className="rounded-full bg-zinc-800 px-2 py-0.5 text-zinc-300">{s} {n}</span>
          ))}
        </div>
      </div>

      {rows.length === 0 && (
        <p className="text-center text-zinc-500">Пока пусто. <Link href="/import" className="underline">Импортировать из Trello</Link></p>
      )}

      {[...byMonth.entries()].map(([ym, list]) => (
        <details key={ym} className="mb-2 rounded-xl bg-zinc-900 p-3 ring-1 ring-zinc-800">
          <summary className="cursor-pointer font-semibold">
            {MONTHS[Number(ym.slice(5, 7)) - 1]} {ym.slice(0, 4)} <span className="ml-1 text-yellow-400">✦ {list.length}</span>
          </summary>
          <ul className="mt-2 space-y-1 text-sm text-zinc-300">
            {list.map((r) => <li key={r.id}>✓ {r.title} {r.sphere && <span className="text-xs text-zinc-500">· {r.sphere}</span>}</li>)}
          </ul>
        </details>
      ))}

      <p className="mt-6 text-center text-sm"><Link href="/import" className="text-zinc-500 underline">Импорт из Trello</Link></p>
    </div>
  )
}
