import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { completeStep, signOut, captureInbox, splitStuckStep } from './actions'
import { skipStep } from './actions2'
import { SubmitButton } from '@/components/SubmitButton'
import { Nav } from '@/components/Nav'
import { pickNext, type Candidate, type Energy } from '@/lib/picker'
import { ENERGY_LABEL, input } from '@/lib/ui'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Row = {
  id: string
  title: string
  trigger_if: string | null
  sphere: string | null
  urgent: boolean | null
  last_progress_at: string
  goals: { title: string; why: string | null; sphere: string | null; is_focus: boolean | null } | null
  steps: { id: string; title: string; instruction: string | null; minutes: number | null; energy: Energy; position: number; done_at: string | null; skip_count: number }[]
}

export default async function Home({ searchParams }: {
  searchParams: { done?: string; ok?: string; error?: string; e?: string; skip?: string }
}) {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('quests')
    .select('id, title, trigger_if, sphere, urgent, last_progress_at, goals(title, why, sphere, is_focus), steps(id, title, instruction, minutes, energy, position, done_at, skip_count)')
    .eq('status', 'active')

  const { data: lastDone } = await supabase
    .from('steps')
    .select('quests(sphere, goals(sphere))')
    .not('done_at', 'is', null)
    .order('done_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const ld = lastDone as unknown as { quests: { sphere: string | null; goals: { sphere: string | null } | null } | null } | null
  const lastSphere = ld?.quests?.sphere ?? ld?.quests?.goals?.sphere ?? null

  const quests = (data ?? []) as unknown as Row[]
  const cands: Candidate[] = []
  for (const q of quests) {
    const steps = [...q.steps].sort((a, b) => a.position - b.position)
    const next = steps.find((s) => !s.done_at)
    if (!next) continue
    cands.push({
      stepId: next.id, stepTitle: next.title, instruction: next.instruction, minutes: next.minutes,
      energy: next.energy, skipCount: next.skip_count ?? 0,
      questId: q.id, questTitle: q.title, sphere: q.sphere ?? q.goals?.sphere ?? null,
      urgent: !!q.urgent, isFocus: !!q.goals?.is_focus, goalTitle: q.goals?.title ?? null, why: q.goals?.why ?? null,
      trigger: q.trigger_if,
      stuckDays: (Date.now() - new Date(q.last_progress_at).getTime()) / 86400000,
      done: steps.filter((s) => s.done_at).length, total: steps.length,
    })
  }

  const energy = (['low', 'mid', 'high'].includes(searchParams.e ?? '') ? searchParams.e : undefined) as Energy | undefined
  const skipped = (searchParams.skip ?? '').split(',').filter(Boolean)
  let pick = pickNext(cands, { energy, lastSphere, exclude: skipped })
  if (!pick && skipped.length) pick = pickNext(cands, { energy, lastSphere }) // всё пропустил — начинаем круг заново
  const eq = energy ? `?e=${energy}` : ''

  return (
    <div>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Следующий шаг</h1>
        <Link href="/new" className="rounded-full bg-yellow-400 px-4 py-2 text-sm font-semibold text-zinc-950">+ Квест</Link>
      </header>
      <Nav active="/" />

      <form action={captureInbox} className="mb-4 flex gap-2">
        <input name="text" required placeholder="Что случилось? Например: сломалась машина" className={`min-w-0 flex-1 ${input}`} />
        <SubmitButton pendingText="…" className="rounded-xl bg-yellow-400 px-4 font-bold text-zinc-950">→</SubmitButton>
      </form>

      <div className="mb-5 flex items-center gap-2 text-sm">
        <span className="text-zinc-500">Сил сейчас:</span>
        {(['low', 'mid', 'high'] as const).map((e) => (
          <Link key={e} href={energy === e ? '/' : `/?e=${e}`}
            className={`rounded-full px-3 py-1 ${energy === e ? 'bg-sky-400 font-semibold text-zinc-950' : 'bg-zinc-900 text-zinc-400'}`}>
            {e === 'low' ? 'мало' : e === 'mid' ? 'норм' : 'много'}
          </Link>
        ))}
      </div>

      {error && <p className="mb-4 rounded-xl bg-red-950 p-3 text-sm text-red-300">Ошибка базы: {error.message}</p>}
      {searchParams.error === '1' && <p className="mb-4 text-sm text-red-400">Не удалось сохранить в базу</p>}
      {searchParams.error === 'ai' && <p className="mb-4 text-sm text-red-400">ИИ не ответил, попробуй ещё раз</p>}

      {searchParams.done && (
        <div className="mb-5 animate-pulse rounded-2xl border border-yellow-400/40 bg-yellow-400/10 p-4 text-center">
          <div className="text-3xl">✦</div>
          <div className="mt-1 font-semibold text-yellow-300">Квест выполнен</div>
          <div className="text-sm text-zinc-300">{searchParams.done}</div>
        </div>
      )}
      {searchParams.ok && !searchParams.done && (
        <div className="mb-3 text-center text-sm font-semibold text-yellow-300">✦ Шаг закрыт. Следующий:</div>
      )}

      {pick ? (
        <div className="rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            {pick.urgent && <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-red-300">срочно</span>}
            {pick.sphere && <span className="rounded-full bg-zinc-800 px-2 py-0.5">{pick.sphere}</span>}
            <span>~{pick.minutes ?? 15} мин</span>
            <span>{ENERGY_LABEL[pick.energy]}</span>
          </div>

          <div className="flex items-start gap-3">
            <span className="text-4xl font-black leading-none text-yellow-400">!</span>
            <div>
              <div className="text-xl font-bold leading-snug">{pick.stepTitle}</div>
              {pick.instruction && <p className="mt-2 text-zinc-300">{pick.instruction}</p>}
            </div>
          </div>

          <Link href={`/quest/${pick.questId}`} className="mt-4 block text-sm text-zinc-500">
            Квест: <span className="text-zinc-300">{pick.questTitle}</span> · {pick.done}/{pick.total}
            {pick.goalTitle && <> · Цель: {pick.goalTitle}</>}
          </Link>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-yellow-400" style={{ width: `${Math.round((pick.done / Math.max(pick.total, 1)) * 100)}%` }} />
          </div>
          {pick.trigger && <div className="mt-3 text-xs text-sky-300">Когда: {pick.trigger}</div>}

          <form action={completeStep} className="mt-5">
            <input type="hidden" name="stepId" value={pick.stepId} />
            <input type="hidden" name="questId" value={pick.questId} />
            <input type="hidden" name="questTitle" value={pick.questTitle} />
            <input type="hidden" name="back" value={`/${eq}`} />
            <SubmitButton pendingText="✦" className="w-full rounded-2xl bg-yellow-400 py-4 text-lg font-bold text-zinc-950 active:scale-[0.98]">
              Выполнено
            </SubmitButton>
          </form>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <form action={skipStep}>
              <input type="hidden" name="stepId" value={pick.stepId} />
              <input type="hidden" name="skipped" value={skipped.join(',')} />
              <input type="hidden" name="e" value={energy ?? ''} />
              <SubmitButton pendingText="…" className="w-full rounded-xl bg-zinc-800 py-2.5 text-sm">Другой</SubmitButton>
            </form>
            <form action={splitStuckStep}>
              <input type="hidden" name="stepId" value={pick.stepId} />
              <input type="hidden" name="questId" value={pick.questId} />
              <SubmitButton pendingText="Дроблю…" className="w-full rounded-xl bg-zinc-800 py-2.5 text-sm">Застрял</SubmitButton>
            </form>
          </div>

          {pick.skipCount >= 3 && (
            <Link href={`/quest/${pick.questId}`} className="mt-3 block rounded-xl bg-yellow-400/10 p-3 text-center text-sm text-yellow-300">
              Пропускаешь уже {pick.skipCount}-й раз. Перестроить квест под себя?
            </Link>
          )}

          {pick.why && (
            <details className="mt-4">
              <summary className="cursor-pointer text-xs text-zinc-500">Зачем мне это</summary>
              <p className="mt-1 text-sm italic text-zinc-300">{pick.why}</p>
            </details>
          )}
        </div>
      ) : (
        <div className="mt-10 text-center text-zinc-500">
          <p>Нет активных шагов.</p>
          <p className="mt-2 text-sm">Напиши, что случилось, или разбери старые планы во вкладке «Разбор».</p>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-zinc-500">
        <Link href="/quests" className="underline">Активных квестов: {cands.length}</Link>
      </p>

      <form action={signOut} className="mt-12 text-center">
        <button className="text-xs text-zinc-600">Выйти</button>
      </form>
    </div>
  )
}
