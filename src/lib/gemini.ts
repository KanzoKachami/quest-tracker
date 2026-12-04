import { GoogleGenAI } from '@google/genai'

// Тот же способ, что в Finance OS: официальный SDK понимает любой формат ключа (AIza…, AQ.…)
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite'

export async function askGemini<T>(system: string, prompt: string): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY не задан в Vercel')

  const ai = new GoogleGenAI({ apiKey })
  const MAX_ATTEMPTS = 3

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: { systemInstruction: system, responseMimeType: 'application/json', temperature: 0.4 },
      })
      return JSON.parse(res.text ?? '{}') as T
    } catch (e) {
      const raw = e instanceof Error ? e.message : String(e)
      const overloaded = raw.includes('503') || raw.includes('UNAVAILABLE') || raw.toLowerCase().includes('high demand')
      // 503 — временная перегрузка у Google, пробуем ещё раз с паузой
      if (overloaded && attempt < MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, attempt * 1500))
        continue
      }
      throw e
    }
  }
}
