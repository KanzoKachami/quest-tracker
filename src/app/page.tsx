import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { completeStep, signOut } from './actions'

export const dynamic = 'force-dynamic'

type Step = {
  id: string
  title: string
  instruction: string | null
  minutes: number | null
  position: number
  done_at: string | null
}

type Quest = {
  id: string
  title: string
  trigger_if: string | null
  goals: { title: string; why: string | null } | null
  steps: Step[]
}

export default async function Home({ searchParams }: { searchParams: { done?: string } }) {
  const supabase = createClient()
  const { data } = await supabase
    .from('quests')
    .select('id, title, trigger_if, goals(title, why), steps(id, title, instruction, minutes, position, done_at)')
    .eq('status', 'active')
    .order('position')
    .order('created_at')

  const quests = (data ?? []) as unknown as Quest[]
  const nearest = quests.slice(0, 3)
  const rest = quests.slice(3)

  return (
    <div>
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Квесты</h1>
        <Link href="/new" className="rounded-full bg-yellow-400 px-4 py-2 text-sm font-semibold text-zinc-950">
          + Квест
        </Link>
      </header>

      {searchParams.done && (
        <div className="mb-6 animate-pulse rounded-2xl border border-yellow-400/40 bg-yellow-400/10 p-4 text-center">
          <div className="text-3xl">✦</div>
          <div className="mt-1 font-semibold text-yellow-300">Квест выполнен</div>
          <div className="text-sm text-zinc-300">{searchParams.done}</div>
        </div>
      )}

      {quests.length === 0 && (
        <p className="mt-16 text-center text-zinc-500">Нет активных квестов. Добавь первый.</p>
      )}

      <div className="space-y-4">
        {nearest.map((q) => <QuestCard key={q.id} quest={q} />)}
      </div>

      {rest.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm text-zinc-400">Остальные квесты ({rest.length})</summary>
          <div className="mt-4 space-y-4">
            {rest.map((q) => <QuestCard key={q.id} quest={q} />)}
          </div>
        </details>
      )}

      <form action={signOut} className="mt-16 text-center">
        <button className="text-xs text-zinc-600">Выйти</button>
      </form>
    </div>
  )
}

function QuestCard({ quest }: { quest: Quest }) {
  const steps = [...quest.steps].sort((a, b) => a.position - b.position)
  const done = steps.filter((s) => s.done_at).length
  const next = steps.find((s) => !s.done_at)
  const pct = steps.length ? Math.round((done / steps.length) * 100) : 0

  return (
    <div className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
      <div className="flex items-start gap-3">
        <span className="text-2xl font-black leading-none text-yellow-400">?</span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{quest.title}</div>
          {quest.goals && <div className="text-xs text-zinc-500">Цель: {quest.goals.title}</div>}
        </div>
        <span className="text-xs text-zinc-500">{done}/{steps.length}</span>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div className="h-full bg-yellow-400" style={{ width: `${pct}%` }} />
      </div>

      {quest.trigger_if && (
        <div className="mt-3 text-xs text-sky-300">Когда: {quest.trigger_if}</div>
      )}

      {next ? (
        <div className="mt-3 rounded-xl bg-zinc-950 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-medium">{next.title}</div>
            {next.minutes ? <div className="shrink-0 text-xs text-zinc-500">~{next.minutes} мин</div> : null}
          </div>
          {next.instruction && <div className="mt-1 text-sm text-zinc-400">{next.instruction}</div>}
          <form action={completeStep} className="mt-3">
            <input type="hidden" name="stepId" value={next.id} />
            <input type="hidden" name="questId" value={quest.id} />
            <input type="hidden" name="questTitle" value={quest.title} />
            <button className="w-full rounded-xl bg-yellow-400 py-2.5 font-semibold text-zinc-950 active:scale-[0.98]">
              Выполнено
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-3 text-sm text-zinc-500">Нет шагов — добавь их при создании квеста</div>
      )}

      {quest.goals?.why && (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-zinc-500">Зачем мне это</summary>
          <p className="mt-1 text-sm italic text-zinc-300">{quest.goals.why}</p>
        </details>
      )}
    </div>
  )
}
