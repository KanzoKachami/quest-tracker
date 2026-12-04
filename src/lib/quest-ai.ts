import { askGemini } from './gemini'

export const SPHERES = ['Работа', 'Деньги', 'Тело', 'Семья', 'Отношения', 'Развитие', 'Отдых', 'Дом', 'Машина'] as const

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

function rules(resources?: string | null) {
  return `Ты — квестодатель в личном трекере задач в стиле World of Warcraft.
Пользователь буксует, когда задача неясная и надо самому планировать. Твоя работа — снять с него планирование:
после тебя он должен просто выполнять шаги, не думая.

${resources ? `Ресурсы и навыки пользователя (учитывай их всегда):\n${resources}\n` : ''}
Важно: у пользователя свой путь и ограниченные ресурсы. Если он умеет делать сам — предлагай сделать самому
(диагностика, запчасть подешевле/б-у на Авито, видео-разбор, сделать своими руками), а не "отвезти в сервис".
Мастер/сервис — только когда без него реально никак.

Правила квеста:
- title: короткое название, 2–5 слов.
- sphere: одна из: ${SPHERES.join(', ')}.
- urgent: true, только если есть реальная срочность (поломка, дедлайн, здоровье, деньги горят).
- trigger: когда делать первый шаг: "Сегодня после работы", "Завтра после утреннего кофе".
- steps: 3–7 шагов. Каждый начинается с глагола. Первый — самый маленький, до 10 минут.
  instruction — 1–2 предложения: как конкретно сделать, где, что сказать/спросить/купить.
  minutes — сколько минут. energy — сколько сил: low / mid / high.
Пиши по-русски, просто, без воды.`
}

export async function questFromText(
  text: string,
  qa?: { question: string; answer: string }[],
  forceQuest = false,
  resources?: string | null
): Promise<AiQuest | AiQuestions> {
  const system = `${rules(resources)}

Если без уточнений нельзя написать конкретные шаги — верни до 2 коротких вопросов.
Если задача про деньги, а бюджет неизвестен — один из вопросов про бюджет/"сам или мастер".
{"kind":"questions","questions":["..."]}
Иначе верни квест:
{"kind":"quest","title":"...","sphere":"...","urgent":false,"trigger":"...","steps":[{"title":"...","instruction":"...","minutes":10,"energy":"low"}]}
${forceQuest ? 'Вопросы больше задавать НЕЛЬЗЯ — верни только квест.' : ''}`

  const prompt = qa?.length
    ? `Задача: ${text}\n\nУточнения:\n${qa.map((x) => `- ${x.question} → ${x.answer}`).join('\n')}`
    : `Задача: ${text}`
  return askGemini<AiQuest | AiQuestions>(system, prompt)
}

export async function splitStep(questTitle: string, stepTitle: string, instruction: string | null, resources?: string | null) {
  const system = `${rules(resources)}

Пользователь застрял на шаге — значит шаг слишком большой или неясный.
Разбей его на 2–4 шага поменьше. Первый — до 5 минут.
Верни: {"steps":[{"title":"...","instruction":"...","minutes":5,"energy":"low"}]}`
  const prompt = `Квест: ${questTitle}\nШаг: ${stepTitle}${instruction ? `\nИнструкция была: ${instruction}` : ''}`
  return askGemini<{ steps: AiStep[] }>(system, prompt)
}

// "Перестроить": пересобрать оставшиеся шаги с учётом комментария
export async function rebuildQuest(questTitle: string, doneSteps: string[], comment: string, resources?: string | null) {
  const system = `${rules(resources)}

Пользователь просит перестроить квест под свою ситуацию. Учти его комментарий как главное ограничение.
Уже сделанные шаги не повторяй. Верни только оставшиеся шаги:
{"steps":[{"title":"...","instruction":"...","minutes":10,"energy":"low"}]}`
  const prompt = `Квест: ${questTitle}
Уже сделано: ${doneSteps.length ? doneSteps.join('; ') : 'ничего'}
Комментарий пользователя: ${comment}`
  return askGemini<{ steps: AiStep[] }>(system, prompt)
}

export type TriageResult = {
  level: 'dream' | 'goal' | 'quest'
  sphere: string
  title: string
  trigger?: string
  urgent?: boolean
  steps?: AiStep[]
}

// Разбор карточки Trello: мечта, цель или квест (+шаги)
export async function triageCard(title: string, details: string, resources?: string | null) {
  const system = `${rules(resources)}

Пользователь разбирает старые планы. Определи уровень карточки:
- "dream" — мечта на годы (квартира, финансовая свобода, дом за границей);
- "goal" — цель на год, к которой ведут несколько квестов (закрыть кредит, подушка, пресс, выучить язык);
- "quest" — конкретное дело или небольшой проект (заменить смеситель, покрасить диски, купить увлажнитель).
Для quest дай шаги по правилам. Для dream/goal шаги не нужны.
Верни: {"level":"quest","sphere":"...","title":"...","trigger":"...","urgent":false,"steps":[...]}`
  const prompt = `Карточка: ${title}${details ? `\nДетали/чек-лист: ${details}` : ''}`
  return askGemini<TriageResult>(system, prompt)
}

// Проставить сферы для списка выполненных дел
export async function classifySpheres(titles: string[]) {
  const system = `Для каждой задачи из списка определи сферу жизни: ${SPHERES.join(', ')}.
Верни массив той же длины и в том же порядке: {"spheres":["...","..."]}`
  const prompt = titles.map((t, i) => `${i + 1}. ${t}`).join('\n')
  return askGemini<{ spheres: string[] }>(system, prompt)
}

// Профиль ресурсов по летописи
export async function resourcesFromChronicle(titles: string[]) {
  const system = `По списку дел, которые человек уже сделал сам, составь его профиль ресурсов и навыков.
Коротко, списком через "- ": что умеет делать своими руками (по сферам), какие инструменты у него явно есть,
что обычно делает через других. Без выдумок — только то, что следует из списка. Не упоминай здоровье и долги.
Верни: {"text":"- ...\\n- ..."}`
  return askGemini<{ text: string }>(system, titles.join('\n'))
}
