// Выбор одного "следующего шага" из всех квестов
export type Energy = 'low' | 'mid' | 'high'

export type Candidate = {
  stepId: string
  stepTitle: string
  instruction: string | null
  minutes: number | null
  energy: Energy
  skipCount: number
  questId: string
  questTitle: string
  sphere: string | null
  urgent: boolean
  isFocus: boolean
  goalTitle: string | null
  why: string | null
  trigger: string | null
  stuckDays: number
  done: number
  total: number
}

export function pickNext(cands: Candidate[], opts: { energy?: Energy; lastSphere?: string | null; exclude?: string[] }) {
  const pool = cands.filter((c) => !opts.exclude?.includes(c.stepId))
  if (!pool.length) return null

  const scored = pool.map((c) => {
    let s = 0
    if (c.urgent) s += 100                                   // срочное — первым
    if (opts.energy === 'low') {                             // устал — лёгкое и короткое
      if (c.energy === 'high') s -= 80
      if (c.energy === 'mid') s -= 25
      if ((c.minutes ?? 15) <= 10) s += 15
    } else if (opts.energy === 'high') {
      if (c.energy === 'high') s += 15
    }
    if (c.isFocus) s += 30                                   // фокус-цели чаще
    if (c.stuckDays >= 3) s += 15                            // зависшие всплывают
    if (opts.lastSphere && c.sphere === opts.lastSphere) s -= 50 // чередуем сферы
    s -= c.skipCount * 10                                    // часто пропускаемое — реже
    s += Math.random() * 12                                  // немного разнообразия
    return { c, s }
  })
  scored.sort((a, b) => b.s - a.s)
  return scored[0].c
}
