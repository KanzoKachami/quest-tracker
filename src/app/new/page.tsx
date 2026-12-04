import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { createGoal, createQuest } from '../actions'

export const dynamic = 'force-dynamic'

const input = 'w-full rounded-xl bg-zinc-900 px-4 py-3 outline-none ring-1 ring-zinc-800 focus:ring-yellow-400'

export default async function NewPage() {
  const supabase = createClient()
  const { data: goals } = await supabase
    .from('goals')
    .select('id, title')
    .eq('status', 'active')
    .order('created_at')

  return (
    <div>
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Новый квест</h1>
        <Link href="/" className="text-sm text-zinc-400">Назад</Link>
      </header>

      <form action={createQuest} className="space-y-3">
        <input name="title" required placeholder="Квест: Поставить добор" className={input} />
        <select name="goalId" className={input} defaultValue="">
          <option value="">Без цели</option>
          {(goals ?? []).map((g) => (
            <option key={g.id} value={g.id}>{g.title}</option>
          ))}
        </select>
        <input name="trigger" placeholder="Когда: После утреннего кофе" className={input} />
        <textarea
          name="steps"
          rows={6}
          placeholder={'Шаги, по одному на строку:\nЗамерить проём | рулеткой ширину стены за коробкой | 5\nВыбрать добор | 15\nКупить добор'}
          className={input}
        />
        <p className="text-xs text-zinc-500">Формат: Шаг | инструкция | минуты. Инструкция и минуты необязательны.</p>
        <button className="w-full rounded-xl bg-yellow-400 py-3 font-semibold text-zinc-950">Создать квест</button>
      </form>

      <div className="my-10 border-t border-zinc-800" />

      <h2 className="mb-3 text-lg font-semibold">Новая цель</h2>
      <form action={createGoal} className="space-y-3">
        <input name="title" required placeholder="Цель: Минус 10 кг" className={input} />
        <textarea name="why" rows={3} placeholder="Зачем мне это — своими словами" className={input} />
        <button className="w-full rounded-xl bg-zinc-800 py-3 font-semibold">Добавить цель</button>
      </form>
    </div>
  )
}
