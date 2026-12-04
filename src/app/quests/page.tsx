import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/Nav'

export const dynamic = 'force-dynamic'

type Q = { id: string; title: string; sphere: string | null; urgent: boolean | null; status: string; goals: { title: string; sphere: string | null } | null; steps: { done_at: string | null }[] }

export default async function QuestsPage({ searchParams }: { searchParams: { s?: string } }) {
  const supabase = createClient()
  const status = searchParams.s === 'parked' ? 'parked' : searchParams.s === 'done' ? 'done' : 'active'
  const { data } = await supabase.from('quests')
    .select('id, title, sphere, urgent, status, goals(title, sphere), steps(done_at)')
    .eq('status', status).order('urgent', { ascending: false }).order('created_at', { ascending: false })
  const quests = (data ?? []) as unknown as Q[]

  const groups = new Map<string, Q[]>()
  for (const q of quests) {
    const k = q.sphere ?? q.goals?.sphere ?? 'Без сферы'
    groups.set(k, [...(groups.get(k) ?? []), q])
  }

  return (
    <div>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Квесты</h1>
        <Link href="/new" className="rounded-full bg-yellow-400 px-4 py-2 text-sm font-semibold text-zinc-950">+ Квест</Link>
      </header>
      <Nav active="/quests" />
      <div className="mb-5 flex gap-2 text-sm">
        {[['active', 'Активные'], ['parked', 'Потом'], ['done', 'Выполненные']].map(([k, l]) => (
          <Link key={k} href={k === 'active' ? '/quests' : `/quests?s=${k}`}
            className={`rounded-full px-3 py-1 ${status === k ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-900 text-zinc-400'}`}>{l}</Link>
        ))}
      </div>
      {quests.length === 0 && <p className="text-center text-zinc-500">Пусто</p>}
      {[...groups.entries()].map(([sphere, list]) => (
        <section key={sphere} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">{sphere} · {list.length}</h2>
          <div className="space-y-2">
            {list.map((q) => {
              const done = q.steps.filter((s) => s.done_at).length
              return (
                <Link key={q.id} href={`/quest/${q.id}`} className="flex items-center gap-3 rounded-xl bg-zinc-900 p-3 ring-1 ring-zinc-800">
                  <span className="text-lg font-black text-yellow-400">{status === 'done' ? '✓' : '?'}</span>
                  <span className="min-w-0 flex-1 truncate">{q.urgent && <span className="mr-1 text-red-400">●</span>}{q.title}</span>
                  <span className="text-xs text-zinc-500">{done}/{q.steps.length}</span>
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
