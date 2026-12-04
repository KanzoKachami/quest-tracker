'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getResources } from './actions'
import {
  rebuildQuest, triageCard, classifySpheres, resourcesFromChronicle, type AiStep,
} from '@/lib/quest-ai'

const ENERGIES = ['low', 'mid', 'high']
const cleanSteps = (steps: AiStep[], questId: string, startPos: number) =>
  (steps ?? []).map((s, i) => ({
    quest_id: questId,
    title: s.title,
    instruction: s.instruction || null,
    minutes: Number(s.minutes) || 15,
    energy: ENERGIES.includes(s.energy) ? s.energy : 'mid',
    position: startPos + i,
    created_by: 'ai',
  }))

// ---------- Фокус-карточка ----------
export async function skipStep(formData: FormData) {
  const supabase = createClient()
  const stepId = String(formData.get('stepId'))
  const skipped = String(formData.get('skipped') ?? '')
  const e = String(formData.get('e') ?? '')
  const { data } = await supabase.from('steps').select('skip_count').eq('id', stepId).single()
  await supabase.from('steps').update({ skip_count: (data?.skip_count ?? 0) + 1 }).eq('id', stepId)
  const list = [...skipped.split(',').filter(Boolean), stepId].slice(-10).join(',')
  redirect(`/?skip=${list}${e ? `&e=${e}` : ''}`)
}

// ---------- Редактирование квеста ----------
export async function updateQuest(formData: FormData) {
  const supabase = createClient()
  const id = String(formData.get('id'))
  await supabase.from('quests').update({
    title: String(formData.get('title') ?? '').trim(),
    trigger_if: String(formData.get('trigger') ?? '').trim() || null,
    sphere: String(formData.get('sphere') ?? '') || null,
    urgent: formData.get('urgent') === 'on',
    goal_id: String(formData.get('goalId') ?? '') || null,
  }).eq('id', id)
  revalidatePath(`/quest/${id}`)
  redirect(`/quest/${id}?saved=1`)
}

export async function deleteQuest(formData: FormData) {
  const supabase = createClient()
  await supabase.from('quests').delete().eq('id', String(formData.get('id')))
  revalidatePath('/')
  redirect('/quests')
}

export async function setQuestStatus(formData: FormData) {
  const supabase = createClient()
  const id = String(formData.get('id'))
  const status = String(formData.get('status'))
  await supabase.from('quests').update({ status }).eq('id', id)
  revalidatePath('/')
  redirect(`/quest/${id}`)
}

export async function updateStep(formData: FormData) {
  const supabase = createClient()
  const questId = String(formData.get('questId'))
  await supabase.from('steps').update({
    title: String(formData.get('title') ?? '').trim(),
    instruction: String(formData.get('instruction') ?? '').trim() || null,
    minutes: Number(formData.get('minutes')) || 15,
    energy: String(formData.get('energy') ?? 'mid'),
  }).eq('id', String(formData.get('stepId')))
  redirect(`/quest/${questId}`)
}

export async function deleteStep(formData: FormData) {
  const supabase = createClient()
  await supabase.from('steps').delete().eq('id', String(formData.get('stepId')))
  redirect(`/quest/${String(formData.get('questId'))}`)
}

export async function moveStep(formData: FormData) {
  const supabase = createClient()
  const questId = String(formData.get('questId'))
  const stepId = String(formData.get('stepId'))
  const dir = Number(formData.get('dir'))
  const { data: steps } = await supabase.from('steps').select('id, position').eq('quest_id', questId).order('position')
  const list = steps ?? []
  const i = list.findIndex((s) => s.id === stepId)
  const j = i + dir
  if (i >= 0 && j >= 0 && j < list.length) {
    // переписываем позиции подряд, меняя двух соседей местами
    const ids = list.map((s) => s.id)
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    for (let k = 0; k < ids.length; k++) await supabase.from('steps').update({ position: k }).eq('id', ids[k])
  }
  redirect(`/quest/${questId}`)
}

export async function addStep(formData: FormData) {
  const supabase = createClient()
  const questId = String(formData.get('questId'))
  const title = String(formData.get('title') ?? '').trim()
  if (title) {
    const { data: last } = await supabase.from('steps').select('position').eq('quest_id', questId)
      .order('position', { ascending: false }).limit(1).maybeSingle()
    await supabase.from('steps').insert({
      quest_id: questId, title, position: (last?.position ?? -1) + 1, created_by: 'user',
      minutes: Number(formData.get('minutes')) || 15,
    })
    await supabase.from('quests').update({ status: 'active' }).eq('id', questId)
  }
  redirect(`/quest/${questId}`)
}

// "Перестроить": удаляем невыполненные шаги, ИИ пишет новые с учётом комментария
export async function rebuild(formData: FormData) {
  const supabase = createClient()
  const questId = String(formData.get('questId'))
  const comment = String(formData.get('comment') ?? '').trim()
  if (!comment) redirect(`/quest/${questId}`)

  const { data: quest } = await supabase.from('quests').select('title').eq('id', questId).single()
  const { data: steps } = await supabase.from('steps').select('id, title, position, done_at').eq('quest_id', questId).order('position')
  if (!quest) redirect('/quests')
  const done = (steps ?? []).filter((s) => s.done_at)

  let ai
  try {
    ai = await rebuildQuest(quest.title, done.map((s) => s.title), comment, await getResources())
  } catch (e) {
    console.error(e)
    redirect(`/quest/${questId}?error=ai`)
  }
  const fresh = (ai.steps ?? []).slice(0, 8)
  if (!fresh.length) redirect(`/quest/${questId}?error=ai`)

  const undoneIds = (steps ?? []).filter((s) => !s.done_at).map((s) => s.id)
  if (undoneIds.length) await supabase.from('steps').delete().in('id', undoneIds)
  await supabase.from('steps').insert(cleanSteps(fresh, questId, done.length))
  await supabase.from('quests').update({ status: 'active', last_progress_at: new Date().toISOString() }).eq('id', questId)
  revalidatePath('/')
  redirect(`/quest/${questId}?rebuilt=1`)
}

// ---------- Цели ----------
export async function updateGoal(formData: FormData) {
  const supabase = createClient()
  const id = String(formData.get('id'))
  await supabase.from('goals').update({
    title: String(formData.get('title') ?? '').trim(),
    why: String(formData.get('why') ?? '').trim() || null,
    sphere: String(formData.get('sphere') ?? '') || null,
    level: String(formData.get('level') ?? 'goal'),
    is_focus: formData.get('focus') === 'on',
    status: String(formData.get('status') ?? 'active'),
  }).eq('id', id)
  revalidatePath('/goals')
  redirect('/goals')
}

export async function deleteGoal(formData: FormData) {
  const supabase = createClient()
  await supabase.from('goals').delete().eq('id', String(formData.get('id')))
  revalidatePath('/goals')
  redirect('/goals')
}

// ---------- Импорт из Trello ----------
export type ImportItem = { title: string; list: string; details: string; date: string }

export async function importChronicle(items: ImportItem[]) {
  const supabase = createClient()
  const rows: { title: string; sphere: string | null; done_on: string; source: string }[] = []
  for (let i = 0; i < items.length; i += 80) {
    const chunk = items.slice(i, i + 80)
    let spheres: string[] = []
    try {
      spheres = (await classifySpheres(chunk.map((c) => c.title))).spheres ?? []
    } catch (e) {
      console.error(e)
    }
    chunk.forEach((c, k) => rows.push({
      title: c.title.slice(0, 300),
      sphere: spheres[k] ?? null,
      done_on: (c.date || new Date().toISOString()).slice(0, 10),
      source: 'trello',
    }))
  }
  const { error } = await supabase.from('chronicle').upsert(rows, { onConflict: 'user_id,title,done_on', ignoreDuplicates: true })
  if (error) return { ok: false, message: error.message }
  revalidatePath('/chronicle')
  return { ok: true, message: `В летопись добавлено: ${rows.length}` }
}

export async function importTriage(items: ImportItem[]) {
  const supabase = createClient()
  const rows = items.map((c, i) => ({
    title: c.title.slice(0, 300),
    list_name: c.list,
    details: c.details.slice(0, 1500) || null,
    position: i,
  }))
  const { error } = await supabase.from('triage').insert(rows)
  if (error) return { ok: false, message: error.message }
  revalidatePath('/triage')
  return { ok: true, message: `На разбор добавлено: ${rows.length}` }
}

// ---------- Разбор карточек ----------
export async function triageDecide(formData: FormData) {
  const supabase = createClient()
  const id = String(formData.get('id'))
  const decision = String(formData.get('decision'))
  const { data: card } = await supabase.from('triage').select('title, details, list_name').eq('id', id).single()
  if (!card) redirect('/triage')

  if (decision === 'done') {
    await supabase.from('chronicle').upsert(
      { title: card.title, sphere: card.list_name, done_on: new Date().toISOString().slice(0, 10), source: 'triage' },
      { onConflict: 'user_id,title,done_on', ignoreDuplicates: true }
    )
    await supabase.from('triage').update({ status: 'done' }).eq('id', id)
  } else if (decision === 'drop' || decision === 'later') {
    await supabase.from('triage').update({ status: decision === 'drop' ? 'dropped' : 'later' }).eq('id', id)
  } else if (decision === 'keep') {
    let r
    try {
      r = await triageCard(card.title, card.details ?? '', await getResources())
    } catch (e) {
      console.error(e)
      redirect('/triage?error=ai')
    }
    if (r.level === 'quest') {
      const { data: q } = await supabase.from('quests').insert({
        title: r.title || card.title, sphere: r.sphere, urgent: !!r.urgent, trigger_if: r.trigger || null,
      }).select('id').single()
      if (q && r.steps?.length) await supabase.from('steps').insert(cleanSteps(r.steps, q.id, 0))
    } else {
      await supabase.from('goals').insert({ title: r.title || card.title, sphere: r.sphere, level: r.level })
    }
    await supabase.from('triage').update({ status: 'kept' }).eq('id', id)
  }
  revalidatePath('/triage')
  redirect('/triage')
}

// ---------- Профиль ресурсов ----------
export async function saveResources(formData: FormData) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  await supabase.from('settings').upsert({ user_id: user!.id, resources: String(formData.get('resources') ?? '').trim() || null })
  revalidatePath('/profile')
  redirect('/profile?saved=1')
}

export async function fillResourcesFromChronicle() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: rows } = await supabase.from('chronicle').select('title').order('done_on', { ascending: false }).limit(400)
  if (!rows?.length) redirect('/profile?error=empty')
  let text = ''
  try {
    text = (await resourcesFromChronicle(rows.map((r) => r.title))).text ?? ''
  } catch (e) {
    console.error(e)
    redirect('/profile?error=ai')
  }
  await supabase.from('settings').upsert({ user_id: user!.id, resources: text })
  revalidatePath('/profile')
  redirect('/profile?saved=1')
}
