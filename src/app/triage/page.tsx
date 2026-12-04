import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/Nav'
import { SubmitButton } from '@/components/SubmitButton'
import { triageDecide } from '../actions2'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function TriagePage({ searchParams }: { searchParams: { error?: string } }) {
  const supabase = createClient()
  const { data: all } = await supabase.from('triage').select('status')
  const total = all?.length ?? 0
  const left = all?.filter((r) => r.status === 'pending').length ?? 0
  const later = all?.filter((r) => r.status === 'later').length ?? 0
  const { data: card } = await supabase.from('triage').select('id, title, list_name, details')
    .eq('status', 'pending').order('position').limit(1).maybeSingle()
  const doneCount = total - left

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Разбор планов</h1>
      <Nav active="/triage" />

      {total === 0 ? (
        <p className="text-center text-zinc-500">Нечего разбирать. <Link href="/import" className="underline">Загрузить доску Trello</Link></p>
      ) : (
        <>
          <div className="mb-1 flex justify-between text-sm text-zinc-400">
            <span>Зачистка зоны</span><span>{doneCount} из {total}</span>
          </div>
          <div className="mb-6 h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-yellow-400" style={{ width: `${Math.round((doneCount / total) * 100)}%` }} />
          </div>

          {searchParams.error === 'ai' && <p className="mb-3 text-sm text-red-400">ИИ не ответил, попробуй ещё раз</p>}

          {card ? (
            <div className="rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
              {card.list_name && <div className="mb-2 text-xs text-zinc-500">{card.list_name}</div>}
              <div className="text-xl font-bold">{card.title}</div>
              {card.details && <p className="mt-2 whitespace-pre-line text-sm text-zinc-400">{card.details}</p>}
              <form action={triageDecide} className="mt-5 grid grid-cols-2 gap-2">
                <input type="hidden" name="id" value={card.id} />
                <SubmitButton name="decision" value="keep" pendingText="ИИ разбирает…" className="col-span-2 rounded-2xl bg-yellow-400 py-4 font-bold text-zinc-950">
                  Актуально → в квесты
                </SubmitButton>
                <SubmitButton name="decision" value="done" pendingText="…" className="rounded-xl bg-green-900 py-3 text-green-200">Уже сделано</SubmitButton>
                <SubmitButton name="decision" value="later" pendingText="…" className="rounded-xl bg-zinc-800 py-3">Потом</SubmitButton>
                <SubmitButton name="decision" value="drop" pendingText="…" className="col-span-2 rounded-xl bg-zinc-950 py-3 text-zinc-500 ring-1 ring-zinc-800">Неактуально</SubmitButton>
              </form>
            </div>
          ) : (
            <div className="rounded-3xl border border-yellow-400/40 bg-yellow-400/10 p-6 text-center">
              <div className="text-4xl">✦</div>
              <div className="mt-2 font-bold text-yellow-300">Зона зачищена</div>
              <p className="mt-2 text-sm text-zinc-300">Теперь выбери 1–2 фокус-цели во вкладке <Link href="/goals" className="underline">Цели</Link>.</p>
            </div>
          )}
          {later > 0 && <p className="mt-4 text-center text-xs text-zinc-500">Отложено «на потом»: {later}</p>}
        </>
      )}
    </div>
  )
}
