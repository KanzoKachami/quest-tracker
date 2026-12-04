'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { questFromText, splitStep, type AiQuest } from '@/lib/quest-ai'
import type { SupabaseClient } from '@supabase/supabase-js'

// Вход по email + пароль (magic link на iPhone откроется в Safari, а не в приложении)
export async function signIn(formData: FormData) {
  const supabase = createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email')),
    password: String(formData.get('password')),
  })
  if (error) redirect('/login?error=1')
  redirect('/')
}

export async function signOut() {
  const supabase = createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

// Отметить шаг выполненным. Если шагов не осталось — квест закрыт.
export async function completeStep(formData: FormData) {
  const supabase = createClient()
  const stepId = String(formData.get('stepId'))
  const questId = String(formData.get('questId'))
  const questTitle = String(formData.get('questTitle'))
  const now = new Date().toISOString()

  await supabase.from('steps').update({ done_at: now }).eq('id', stepId)

  const { count } = await supabase
    .from('steps')
    .select('id', { count: 'exact', head: true })
    .eq('quest_id', questId)
    .is('done_at', null)

  const questDone = count === 0
  await supabase
    .from('quests')
    .update(questDone ? { last_progress_at: now, status: 'done', done_at: now } : { last_progress_at: now })
    .eq('id', questId)

  // в летопись — закрытый квест
  if (questDone) {
    const { data: q } = await supabase.from('quests').select('sphere').eq('id', questId).single()
    await supabase.from('chronicle').upsert(
      { title: questTitle, sphere: q?.sphere ?? null, done_on: now.slice(0, 10), source: 'app' },
      { onConflict: 'user_id,title,done_on', ignoreDuplicates: true }
    )
  }
  revalidatePath('/')
  const back = String(formData.get('back') ?? '/')
  const sep = back.includes('?') ? '&' : '?'
  redirect(questDone ? `${back}${sep}done=${encodeURIComponent(questTitle)}` : `${back}${sep}ok=1`)
}

export async function createGoal(formData: FormData) {
  const supabase = createClient()
  const title = String(formData.get('title') ?? '').trim()
  if (!title) redirect('/new')
  await supabase.from('goals').insert({
    title,
    why: String(formData.get('why') ?? '').trim() || null,
  })
  revalidatePath('/new')
  redirect('/new')
}

// Создать квест. Шаги — по одному на строку (позже их будет писать ИИ).
export async function createQuest(formData: FormData) {
  const supabase = createClient()
  const title = String(formData.get('title') ?? '').trim()
  if (!title) redirect('/new')

  const goalId = String(formData.get('goalId') ?? '')
  const { data: quest, error } = await supabase
    .from('quests')
    .insert({
      title,
      goal_id: goalId || null,
      trigger_if: String(formData.get('trigger') ?? '').trim() || null,
    })
    .select('id')
    .single()
  if (error || !quest) redirect('/new?error=1')

  const lines = String(formData.get('steps') ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

  if (lines.length) {
    await supabase.from('steps').insert(
      lines.map((line, i) => {
        // формат строки: "Шаг | инструкция | минуты" (инструкция и минуты необязательны)
        const [stepTitle, instruction, minutes] = line.split('|').map((p) => p.trim())
        return {
          quest_id: quest.id,
          title: stepTitle,
          instruction: instruction || null,
          minutes: Number(minutes) || 15,
          position: i,
          created_by: 'user',
        }
      })
    )
  }

  revalidatePath('/')
  redirect('/')
}

// ================= Этап 2: входящие + ИИ =================

export async function getResources() {
  const supabase = createClient()
  const { data } = await supabase.from('settings').select('resources').maybeSingle()
  return (data?.resources as string | null) ?? null
}

async function saveAiQuest(supabase: SupabaseClient, q: AiQuest) {
  const { data: quest } = await supabase
    .from('quests')
    .insert({
      title: q.title,
      sphere: q.sphere,
      urgent: !!q.urgent,
      trigger_if: q.trigger || null,
    })
    .select('id')
    .single()
  if (!quest) return null
  await supabase.from('steps').insert(
    (q.steps ?? []).map((s, i) => ({
      quest_id: quest.id,
      title: s.title,
      instruction: s.instruction || null,
      minutes: Number(s.minutes) || 15,
      energy: ['low', 'mid', 'high'].includes(s.energy) ? s.energy : 'mid',
      position: i,
      created_by: 'ai',
    }))
  )
  return quest.id as string
}

// "Что случилось?" → вопросы или сразу квест
export async function captureInbox(formData: FormData) {
  const supabase = createClient()
  const text = String(formData.get('text') ?? '').trim()
  if (!text) redirect('/')

  const { data: item } = await supabase.from('inbox').insert({ text }).select('id').single()
  if (!item) redirect('/?error=1')

  let ai
  try {
    ai = await questFromText(text, undefined, false, await getResources())
  } catch (e) {
    console.error(e)
    redirect('/?error=ai')
  }

  if (ai.kind === 'questions' && ai.questions?.length) {
    await supabase.from('inbox').update({ status: 'clarifying', questions: ai.questions.slice(0, 2) }).eq('id', item.id)
    redirect(`/inbox/${item.id}`)
  }

  const questId = await saveAiQuest(supabase, ai as AiQuest)
  await supabase.from('inbox').update({ status: 'done', quest_id: questId }).eq('id', item.id)
  revalidatePath('/')
  redirect('/')
}

// Ответы на уточняющие вопросы → квест
export async function answerInbox(formData: FormData) {
  const supabase = createClient()
  const id = String(formData.get('id'))
  const { data: item } = await supabase.from('inbox').select('text, questions').eq('id', id).single()
  if (!item) redirect('/')

  const questions: string[] = item.questions ?? []
  const qa = questions.map((q, i) => ({ question: q, answer: String(formData.get(`a${i}`) ?? '').trim() || 'не знаю' }))

  let ai
  try {
    ai = await questFromText(item.text, qa, true, await getResources())
  } catch (e) {
    console.error(e)
    redirect(`/inbox/${id}?error=ai`)
  }

  const questId = ai.kind === 'quest' ? await saveAiQuest(supabase, ai) : null
  await supabase.from('inbox').update({ status: 'done', answers: qa, quest_id: questId }).eq('id', id)
  revalidatePath('/')
  redirect('/')
}

// "Застрял" → текущий шаг дробится на шаги поменьше
export async function splitStuckStep(formData: FormData) {
  const supabase = createClient()
  const stepId = String(formData.get('stepId'))
  const questId = String(formData.get('questId'))

  const { data: step } = await supabase.from('steps').select('title, instruction, position').eq('id', stepId).single()
  const { data: quest } = await supabase.from('quests').select('title').eq('id', questId).single()
  if (!step || !quest) redirect('/')

  let ai
  try {
    ai = await splitStep(quest.title, step.title, step.instruction, await getResources())
  } catch (e) {
    console.error(e)
    redirect('/?error=ai')
  }
  const newSteps = (ai.steps ?? []).slice(0, 4)
  if (!newSteps.length) redirect('/')

  // сдвигаем следующие шаги, чтобы освободить место
  const { data: later } = await supabase
    .from('steps').select('id, position').eq('quest_id', questId).gt('position', step.position)
  for (const s of later ?? []) {
    await supabase.from('steps').update({ position: s.position + newSteps.length }).eq('id', s.id)
  }

  await supabase.from('steps').insert(
    newSteps.map((s, i) => ({
      quest_id: questId,
      title: s.title,
      instruction: s.instruction || null,
      minutes: Number(s.minutes) || 5,
      energy: ['low', 'mid', 'high'].includes(s.energy) ? s.energy : 'low',
      position: step.position + i,
      created_by: 'ai',
    }))
  )
  // старый шаг больше не нужен — его заменили мелкие
  await supabase.from('steps').delete().eq('id', stepId)
  await supabase.from('quests').update({ last_progress_at: new Date().toISOString() }).eq('id', questId)

  revalidatePath('/')
  redirect('/')
}
