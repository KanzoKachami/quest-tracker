import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/Nav'
import { SubmitButton } from '@/components/SubmitButton'
import { input, btnPrimary, btnGhost } from '@/lib/ui'
import { saveResources, fillResourcesFromChronicle } from '../actions2'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function ProfilePage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const supabase = createClient()
  const { data } = await supabase.from('settings').select('resources').maybeSingle()

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Профиль ресурсов</h1>
      <Nav active="/profile" />
      <p className="mb-4 text-sm text-zinc-400">
        ИИ учитывает это в каждом квесте: что умеешь сам, какие есть инструменты, кто может помочь, какие ограничения.
      </p>
      {searchParams.saved && <p className="mb-3 text-sm text-green-400">Сохранено</p>}
      {searchParams.error === 'empty' && <p className="mb-3 text-sm text-red-400">Летопись пустая — сначала <Link href="/import" className="underline">импортируй</Link></p>}
      {searchParams.error === 'ai' && <p className="mb-3 text-sm text-red-400">ИИ не ответил, попробуй ещё раз</p>}

      <form action={saveResources} className="space-y-3">
        <textarea name="resources" rows={14} defaultValue={data?.resources ?? ''} className={input}
          placeholder={'- Машину чиню сам: подвеска, охлаждение, масла\n- Ремонт: полы, шпаклёвка, электрика по мелочи\n- Есть: перфоратор, болгарка, штроборез\n- Друг Егор — запчасти\n- Бюджет на ремонт авто: минимальный'} />
        <button className={btnPrimary}>Сохранить</button>
      </form>

      <form action={fillResourcesFromChronicle} className="mt-3">
        <SubmitButton pendingText="ИИ читает летопись…" className={btnGhost}>Заполнить по летописи (ИИ)</SubmitButton>
      </form>
      <p className="mt-2 text-xs text-zinc-500">Заполнит по твоим выполненным делам и перезапишет поле. Потом поправь руками.</p>
    </div>
  )
}
