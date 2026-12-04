import { askGemini } from './gemini'

export const SPHERES = ['Работа', 'Деньги', 'Тело', 'Семья', 'Отношения', 'Развитие', 'Отдых', 'Быт'] as const

export type AiStep = { title: string; instruction: string; minutes: number; energy: 'low' | 'mid' | 'high' }
export type AiQuest = {
  kind: 'quest'
  title: string
  sphere: string
  urgent: boolean
  trigger: string
  steps: AiStep[]
}
export type AiQuestions = { kind: 'questions'; questions: string[] }

const QUEST_RULES = `Ты — квестодатель в личном трекере задач в стиле World of Warcraft.
Пользователь буксует, когда задача неясная и надо самому планировать. Твоя работа — снять с него планирование:
после тебя он должен просто выполнять шаги, не думая.

Правила квеста:
- title: короткое название квеста, 2–5 слов.
- sphere: одна из: ${SPHERES.join(', ')}.
- urgent: true, только если есть реальная срочность (поломка, дедлайн, здоровье, деньги горят).
- trigger: когда делать первый шаг, в формате "если-то": "Сегодня после работы", "Завтра после утреннего кофе".
- steps: 3–7 шагов. Каждый начинается с глагола (замерить, позвонить, найти, купить...).
  Первый шаг — самый маленький, до 10 минут, чтобы начать было легко.
  instruction — 1–2 предложения: как конкретно это сделать, где, что сказать/спросить.
  minutes — сколько минут займёт. energy — сколько сил нужно: low / mid / high.
Пиши по-русски, просто, без воды.`

// Из текста входящих: либо уточняющие вопросы, либо готовый квест
export async function questFromText(
  text: string,
  qa?: { question: string; answer: string }[],
  forceQuest = false
): Promise<AiQuest | AiQuestions> {
  const system = `${QUEST_RULES}

Если без уточнений нельзя написать конкретные первые шаги — верни до 2 коротких вопросов:
{"kind":"questions","questions":["..."]}
Иначе верни квест:
{"kind":"quest","title":"...","sphere":"...","urgent":false,"trigger":"...","steps":[{"title":"...","instruction":"...","minutes":10,"energy":"low"}]}
${forceQuest ? 'Вопросы больше задавать НЕЛЬЗЯ — верни только квест.' : ''}`

  const prompt = qa?.length
    ? `Задача: ${text}\n\nУточнения:\n${qa.map((x) => `- ${x.question} → ${x.answer}`).join('\n')}`
    : `Задача: ${text}`

  return askGemini<AiQuest | AiQuestions>(system, prompt)
}

// Застрял на шаге — дробим его на 2–4 шага поменьше
export async function splitStep(questTitle: string, stepTitle: string, instruction: string | null) {
  const system = `${QUEST_RULES}

Пользователь застрял на шаге — значит шаг слишком большой или неясный.
Разбей его на 2–4 шага поменьше. Первый — до 5 минут.
Верни: {"steps":[{"title":"...","instruction":"...","minutes":5,"energy":"low"}]}`
  const prompt = `Квест: ${questTitle}\nШаг, на котором застрял: ${stepTitle}${instruction ? `\nИнструкция была: ${instruction}` : ''}`
  return askGemini<{ steps: AiStep[] }>(system, prompt)
}
