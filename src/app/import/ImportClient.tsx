'use client'
import { useState } from 'react'
import { importChronicle, importTriage, type ImportItem } from '../actions2'

type TrelloCard = { name: string; idList: string; closed: boolean; desc?: string; idChecklists?: string[]; dateLastActivity?: string; due?: string | null; dueComplete?: boolean }
type Trello = { name: string; lists: { id: string; name: string; closed: boolean }[]; cards: TrelloCard[]; checklists?: { id: string; checkItems: { name: string; state: string }[] }[] }

export function ImportClient() {
  const [board, setBoard] = useState<{ name: string; items: ImportItem[] } | null>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      const d = JSON.parse(await f.text()) as Trello
      const lists = new Map(d.lists.map((l) => [l.id, l]))
      const cl = new Map((d.checklists ?? []).map((c) => [c.id, c]))
      const items = d.cards
        .filter((c) => !c.closed && !lists.get(c.idList)?.closed)
        .map((c) => ({
          title: c.name.trim(),
          list: lists.get(c.idList)?.name ?? '',
          details: [
            c.desc ?? '',
            ...(c.idChecklists ?? []).flatMap((id) => (cl.get(id)?.checkItems ?? []).map((x) => `${x.state === 'complete' ? '✓' : '•'} ${x.name}`)),
          ].filter(Boolean).join('\n'),
          date: c.dateLastActivity ?? c.due ?? '',
        }))
      setBoard({ name: d.name, items })
      setStatus('')
    } catch {
      setStatus('Не получилось прочитать файл. Нужен JSON-экспорт доски Trello.')
    }
  }

  async function run(kind: 'chronicle' | 'triage') {
    if (!board) return
    setBusy(true)
    setStatus(kind === 'chronicle' ? 'ИИ раскладывает дела по сферам… до минуты' : 'Загружаю…')
    const r = kind === 'chronicle' ? await importChronicle(board.items) : await importTriage(board.items)
    setStatus(r.message)
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      <input type="file" accept=".json,application/json" onChange={onFile}
        className="block w-full text-sm text-zinc-400 file:mr-3 file:rounded-xl file:border-0 file:bg-zinc-800 file:px-4 file:py-2 file:text-zinc-100" />
      {board && (
        <div className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
          <div className="font-semibold">Доска «{board.name}»: {board.items.length} карточек</div>
          <p className="mt-1 text-sm text-zinc-400">Что это за доска?</p>
          <div className="mt-3 grid gap-2">
            <button disabled={busy} onClick={() => run('chronicle')} className="rounded-xl bg-green-900 py-3 text-green-100 disabled:opacity-50">
              Выполненное → в летопись
            </button>
            <button disabled={busy} onClick={() => run('triage')} className="rounded-xl bg-yellow-400 py-3 font-semibold text-zinc-950 disabled:opacity-50">
              Планы → на разбор
            </button>
          </div>
        </div>
      )}
      {status && <p className="text-sm text-zinc-300">{status}</p>}
    </div>
  )
}
