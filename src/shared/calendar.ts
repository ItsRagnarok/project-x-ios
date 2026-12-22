import { todayISO } from './format'

/**
 * Calendarul lunii pentru serviciile lunare: lucrul merge „de la 1 la 1”,
 * iar cei 100% de progres se împart pe zilele lunii. Pe 4 decembrie
 * (ziua 4 din 31) ar trebui să fii pe la 13%.
 */
export interface MonthPlan {
  /** prima zi a lunii, 'YYYY-MM-DD' */
  start: string
  /** 1 a lunii următoare: aici se încheie luna */
  end: string
  /** a câta zi din lună e azi (1…31) */
  day: number
  days: number
  /** cât progres ar trebui să fie făcut până la finalul zilei de azi */
  expected: number
  /** ziua până la care ar trebui atins un anumit procent */
  dateFor: (pct: number) => string
}

const pad = (n: number) => String(n).padStart(2, '0')

export function monthPlan(today: string = todayISO()): MonthPlan {
  const [y, m, d] = today.slice(0, 10).split('-').map(Number)
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const start = `${y}-${pad(m)}-01`
  const end = m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`
  return {
    start, end, day: d, days,
    expected: Math.min(100, Math.round((d / days) * 100)),
    dateFor: (pct) => `${y}-${pad(m)}-${pad(Math.min(days, Math.max(1, Math.ceil((pct / 100) * days))))}`,
  }
}

/** Progresul salvat într-o lună trecută nu mai contează: luna nouă pornește de la 0. */
export function isFromPastMonth(updatedAt: string | null | undefined, plan: MonthPlan = monthPlan()): boolean {
  if (!updatedAt) return false
  // ora României: o actualizare de pe 30 nov la 23:30 rămâne în noiembrie
  const day = new Date(updatedAt).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' })
  return day < plan.start
}

/** Cât de bine merge față de calendar: în urmă, la zi sau înainte. */
export function paceOf(progress: number, expected: number): { kind: 'behind' | 'ok' | 'ahead'; diff: number } {
  const diff = progress - expected
  if (diff <= -10) return { kind: 'behind', diff }
  if (diff >= 10) return { kind: 'ahead', diff }
  return { kind: 'ok', diff }
}
