import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/Nav'
import { SPHERES } from '@/lib/quest-ai'
import { input } from '@/lib/ui'
import { updateGoal, deleteGoal } from '../actions2'
import { createGoal } from '../actions'

export const dynamic = 'force-dynamic'

const LEVEL = { dream: '🌙 Мечты', goal: '🎯 Цели' } as const

export default async function GoalsPage() {
  const supabase = createClient()
  const { data } = await supabase.from('goals')
    .select('id, title, why, sphere, level, is_focus, status, quests(id, status)')
    .order('is_focus', { ascending: false }).order('created_at')
  const goals = (data ?? []) as { id: string; title: string; why: string | null; sphere: string | null; level: 'dream' | 'goal'; is_focus: boolean | null; status: string; quests: { id: string; status: string }[] }[]

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Цели</h1>
      <Nav active="/goals" />
      <p className="mb-5 text-sm text-zinc-500">Фокус — 1–2 цели, их шаги будут выпадать чаще. ★ = фокус.</p>

      {(['goal', 'dream'] as const).map((lvl) => {
        const list = goals.filter((g) => (g.level ?? 'goal') === lvl && g.status !== 'done')
        return (
          <section key={lvl} className="mb-8">
            <h2 className="mb-2 font-semibold">{LEVEL[lvl]} · {list.length}</h2>
            <div className="space-y-2">
              {list.map((g) => (
                <details key={g.id} className="rounded-xl bg-zinc-900 p-3 ring-1 ring-zinc-800">
                  <summary className="cursor-pointer">
                    {g.is_focus && <span className="mr-1 text-yellow-400">★</span>}{g.title}
                    <span className="ml-2 text-xs text-zinc-500">{g.sphere ?? ''} · квестов: {g.quests.filter((q) => q.status === 'active').length}</span>
                  </summary>
                  <form action={updateGoal} className="mt-3 space-y-2">
                    <input type="hidden" name="id" value={g.id} />
                    <input name="title" defaultValue={g.title} className={input} />
                    <textarea name="why" defaultValue={g.why ?? ''} rows={2} placeholder="Зачем мне это" className={input} />
                    <div className="grid grid-cols-3 gap-2">
                      <select name="sphere" defaultValue={g.sphere ?? ''} className={input}>
                        <option value="">Сфера</option>
                        {SPHERES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <select name="level" defaultValue={g.level ?? 'goal'} className={input}>
                        <option value="goal">Цель</option><option value="dream">Мечта</option>
                      </select>
                      <select name="status" defaultValue={g.status} className={input}>
                        <option value="active">Активна</option><option value="parked">Потом</option><option value="done">Достигнута</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="focus" defaultChecked={!!g.is_focus} /> В фокусе</label>
                    <button className="w-full rounded-xl bg-zinc-800 py-2 text-sm">Сохранить</button>
                  </form>
                  <form action={deleteGoal} className="mt-2">
                    <input type="hidden" name="id" value={g.id} />
                    <button className="w-full rounded-xl bg-red-950 py-2 text-sm text-red-300">Удалить</button>
                  </form>
                </details>
              ))}
            </div>
          </section>
        )
      })}

      <h2 className="mb-2 font-semibold">Новая цель</h2>
      <form action={createGoal} className="space-y-2">
        <input name="title" required placeholder="Минус 10 кг" className={input} />
        <textarea name="why" rows={2} placeholder="Зачем мне это — своими словами" className={input} />
        <button className="w-full rounded-xl bg-zinc-800 py-3 font-semibold">Добавить</button>
      </form>
    </div>
  )
}
