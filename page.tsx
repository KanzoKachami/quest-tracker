import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { completeStep, signOut, captureInbox, splitStuckStep } from './actions'
import { SubmitButton } from '@/components/SubmitButton'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const ENERGY = { low: '🔋 легко', mid: '🔋🔋 средне', high: '🔋🔋🔋 тяжело' } as const
const STUCK_DAYS = 3

type Step = {
  id: string
  title: string
  instruction: string | null
  minutes: number | null
  energy: 'low' | 'mid' | 'high'
  position: number
  done_at: string | null
}

type Quest = {
  id: string
  title: string
  trigger_if: string | null
  sphere: string | null
  urgent: boolean | null
  last_progress_at: string
  goals: { title: string; why: string | null } | null
  steps: Step[]
}

export default async function Home({ searchParams }: { searchParams: { done?: string; error?: string } }) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('quests')
    .select('id, title, trigger_if, sphere, urgent, last_progress_at, goals(title, why), steps(id, title, instruction, minutes, energy, position, done_at)')
    .eq('status', 'active')
    .order('urgent', { ascending: false })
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

      <form action={captureInbox} className="mb-6 flex gap-2">
        <input name="text" required placeholder="Что случилось? Например: сломалась машина"
          className="min-w-0 flex-1 rounded-xl bg-zinc-900 px-4 py-3 outline-none ring-1 ring-zinc-800 focus:ring-yellow-400" />
        <SubmitButton pendingText="…" className="rounded-xl bg-yellow-400 px-4 font-bold text-zinc-950">→</SubmitButton>
      </form>

      {error && (
        <p className="mb-4 rounded-xl bg-red-950 p-3 text-sm text-red-300">Ошибка базы: {error.message}</p>
      )}
      {searchParams.error === '1' && (
        <p className="mb-4 text-sm text-red-400">Не удалось сохранить в базу</p>
      )}

      {searchParams.error === 'ai' && (
        <p className="mb-4 text-sm text-red-400">ИИ не ответил, попробуй ещё раз</p>
      )}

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
  const stuck = Date.now() - new Date(quest.last_progress_at).getTime() > STUCK_DAYS * 86400000

  return (
    <div className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
      <div className="flex items-start gap-3">
        <span className="text-2xl font-black leading-none text-yellow-400">?</span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{quest.title}</div>
          <div className="text-xs text-zinc-500">
            {quest.urgent && <span className="mr-2 text-red-400">● срочно</span>}
            {quest.goals ? `Цель: ${quest.goals.title}` : quest.sphere}
          </div>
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
            <div className="shrink-0 text-xs text-zinc-500">
              {next.minutes ? `~${next.minutes} мин` : ''} · {ENERGY[next.energy] ?? ''}
            </div>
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
          <form action={splitStuckStep} className="mt-2">
            <input type="hidden" name="stepId" value={next.id} />
            <input type="hidden" name="questId" value={quest.id} />
            <SubmitButton pendingText="Дроблю шаг…"
              className={`w-full rounded-xl py-2 text-sm ${stuck ? 'bg-zinc-800 text-yellow-300' : 'text-zinc-500'}`}>
              {stuck ? 'Висит больше 3 дней — разбить мельче?' : 'Застрял — разбей мельче'}
            </SubmitButton>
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
