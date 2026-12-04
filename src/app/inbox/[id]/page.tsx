import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { answerInbox } from '../../actions'
import { SubmitButton } from '@/components/SubmitButton'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function InboxPage({ params, searchParams }: {
  params: { id: string }
  searchParams: { error?: string }
}) {
  const supabase = createClient()
  const { data: item } = await supabase.from('inbox').select('id, text, questions').eq('id', params.id).single()
  if (!item) return <p className="text-zinc-400">Не найдено. <Link href="/" className="underline">Назад</Link></p>
  const questions: string[] = item.questions ?? []

  return (
    <div>
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Уточним</h1>
        <Link href="/" className="text-sm text-zinc-400">Назад</Link>
      </header>
      <p className="mb-6 rounded-xl bg-zinc-900 p-3 text-zinc-300">«{item.text}»</p>
      <form action={answerInbox} className="space-y-4">
        <input type="hidden" name="id" value={item.id} />
        {questions.map((q, i) => (
          <label key={i} className="block">
            <span className="mb-1 block font-medium">{q}</span>
            <textarea name={`a${i}`} rows={2}
              className="w-full rounded-xl bg-zinc-900 px-4 py-3 outline-none ring-1 ring-zinc-800 focus:ring-yellow-400" />
          </label>
        ))}
        {searchParams.error && <p className="text-sm text-red-400">ИИ не ответил, попробуй ещё раз</p>}
        <SubmitButton pendingText="Собираю квест…"
          className="w-full rounded-xl bg-yellow-400 py-3 font-semibold text-zinc-950">
          Собрать квест
        </SubmitButton>
      </form>
    </div>
  )
}
