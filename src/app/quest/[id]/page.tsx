import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { SPHERES } from '@/lib/quest-ai'
import { input, btnPrimary, ENERGY_LABEL } from '@/lib/ui'
import { SubmitButton } from '@/components/SubmitButton'
import {
  updateQuest, deleteQuest, setQuestStatus, updateStep, deleteStep, moveStep, addStep, rebuild,
} from '../../actions2'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function QuestPage({ params, searchParams }: {
  params: { id: string }
  searchParams: { saved?: string; rebuilt?: string; error?: string }
}) {
  const supabase = createClient()
  const { data: q } = await supabase.from('quests')
    .select('id, title, trigger_if, sphere, urgent, status, goal_id, steps(id, title, instruction, minutes, energy, position, done_at)')
    .eq('id', params.id).single()
  const { data: goals } = await supabase.from('goals').select('id, title').order('created_at')
  if (!q) return <p className="text-zinc-400">Квест не найден. <Link href="/quests" className="underline">Назад</Link></p>

  const steps = [...(q.steps ?? [])].sort((a, b) => a.position - b.position)

  return (
    <div>
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold">Квест</h1>
        <Link href="/quests" className="text-sm text-zinc-400">← Все квесты</Link>
      </header>

      {searchParams.saved && <p className="mb-3 text-sm text-green-400">Сохранено</p>}
      {searchParams.rebuilt && <p className="mb-3 text-sm text-yellow-300">✦ Квест перестроен</p>}
      {searchParams.error === 'ai' && <p className="mb-3 text-sm text-red-400">ИИ не ответил, попробуй ещё раз</p>}

      <form action={updateQuest} className="space-y-3">
        <input type="hidden" name="id" value={q.id} />
        <input name="title" defaultValue={q.title} className={input} />
        <input name="trigger" defaultValue={q.trigger_if ?? ''} placeholder="Когда: после работы" className={input} />
        <div className="grid grid-cols-2 gap-2">
          <select name="sphere" defaultValue={q.sphere ?? ''} className={input}>
            <option value="">Сфера</option>
            {SPHERES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select name="goalId" defaultValue={q.goal_id ?? ''} className={input}>
            <option value="">Без цели</option>
            {(goals ?? []).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="urgent" defaultChecked={!!q.urgent} /> Срочно</label>
        <button className={btnPrimary}>Сохранить</button>
      </form>

      <h2 className="mb-3 mt-8 font-semibold">Шаги</h2>
      <div className="space-y-2">
        {steps.map((s, i) => (
          <details key={s.id} className={`rounded-xl bg-zinc-900 p-3 ring-1 ring-zinc-800 ${s.done_at ? 'opacity-50' : ''}`}>
            <summary className="cursor-pointer">
              <span className="mr-2">{s.done_at ? '✓' : `${i + 1}.`}</span>{s.title}
              <span className="ml-2 text-xs text-zinc-500">~{s.minutes} мин · {ENERGY_LABEL[s.energy]}</span>
            </summary>
            <form action={updateStep} className="mt-3 space-y-2">
              <input type="hidden" name="stepId" value={s.id} />
              <input type="hidden" name="questId" value={q.id} />
              <input name="title" defaultValue={s.title} className={input} />
              <textarea name="instruction" defaultValue={s.instruction ?? ''} rows={2} placeholder="Как сделать" className={input} />
              <div className="grid grid-cols-2 gap-2">
                <input name="minutes" type="number" defaultValue={s.minutes ?? 15} className={input} />
                <select name="energy" defaultValue={s.energy} className={input}>
                  <option value="low">легко</option><option value="mid">средне</option><option value="high">тяжело</option>
                </select>
              </div>
              <button className="w-full rounded-xl bg-zinc-800 py-2 text-sm">Сохранить шаг</button>
            </form>
            <div className="mt-2 grid grid-cols-3 gap-2 text-sm">
              <form action={moveStep}><input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="questId" value={q.id} /><input type="hidden" name="dir" value="-1" /><button className="w-full rounded-lg bg-zinc-800 py-1.5">↑</button></form>
              <form action={moveStep}><input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="questId" value={q.id} /><input type="hidden" name="dir" value="1" /><button className="w-full rounded-lg bg-zinc-800 py-1.5">↓</button></form>
              <form action={deleteStep}><input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="questId" value={q.id} /><button className="w-full rounded-lg bg-red-950 py-1.5 text-red-300">Удалить</button></form>
            </div>
          </details>
        ))}
      </div>

      <form action={addStep} className="mt-3 flex gap-2">
        <input type="hidden" name="questId" value={q.id} />
        <input name="title" placeholder="Новый шаг" className={`min-w-0 flex-1 ${input}`} />
        <button className="rounded-xl bg-zinc-800 px-4">+</button>
      </form>

      <h2 className="mb-2 mt-8 font-semibold">Перестроить под себя</h2>
      <form action={rebuild} className="space-y-2">
        <input type="hidden" name="questId" value={q.id} />
        <textarea name="comment" rows={3} required className={input}
          placeholder="Например: денег на сервис нет, хочу сам. Есть друг-механик. Нужна деталь б/у." />
        <SubmitButton pendingText="Перестраиваю…" className={btnPrimary}>Перестроить оставшиеся шаги</SubmitButton>
      </form>

      <div className="mt-10 grid grid-cols-2 gap-2">
        <form action={setQuestStatus}>
          <input type="hidden" name="id" value={q.id} />
          <input type="hidden" name="status" value={q.status === 'parked' ? 'active' : 'parked'} />
          <button className="w-full rounded-xl bg-zinc-800 py-3 text-sm">{q.status === 'parked' ? 'Вернуть в активные' : 'Отложить на потом'}</button>
        </form>
        <form action={deleteQuest}>
          <input type="hidden" name="id" value={q.id} />
          <button className="w-full rounded-xl bg-red-950 py-3 text-sm text-red-300">Удалить квест</button>
        </form>
      </div>
    </div>
  )
}
