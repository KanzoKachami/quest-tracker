'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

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
    .update(questDone ? { last_progress_at: now, status: 'done' } : { last_progress_at: now })
    .eq('id', questId)

  revalidatePath('/')
  if (questDone) redirect(`/?done=${encodeURIComponent(questTitle)}`)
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
