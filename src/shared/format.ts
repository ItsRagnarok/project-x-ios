/** Banii vin din baza de date în BANI (integer). 1 leu = 100 bani. */
const lei = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

export function formatLei(bani: number | null | undefined): string {
  return `${lei.format((bani ?? 0) / 100)} lei`
}

/** Doar numărul, fără „lei” (pentru cifrele mari, unde „lei” e scris mai mic). */
export function formatLeiNumber(bani: number | null | undefined): string {
  return lei.format((bani ?? 0) / 100)
}

/**
 * „350”, „350,50”, „1.200”, „1 200,5” → bani. Întoarce null dacă nu e un număr valid.
 * Punctul e considerat separator de mii dacă e urmat de exact 3 cifre (stil românesc).
 */
export function parseLeiToBani(input: string): number | null {
  let s = input.trim().replace(/\s/g, '').replace(/lei$/i, '')
  if (!s) return null
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '')
  s = s.replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const [whole, frac = ''] = s.split('.')
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'))
}

export function baniToInput(bani: number | null | undefined): string {
  if (bani == null) return ''
  return (bani / 100).toString().replace('.', ',')
}

const MONTHS = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.']
const MONTHS_LONG = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']

/** „8 dec.” (anul apare doar dacă nu e anul curent). Primește yyyy-mm-dd. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  const thisYear = Number(todayISO().slice(0, 4))
  return `${d} ${MONTHS[m - 1]}${y !== thisYear ? ` ${y}` : ''}`
}

export function monthName(iso: string | null | undefined): string {
  if (!iso) return ''
  return MONTHS_LONG[Number(iso.slice(5, 7)) - 1]
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Toate datele și orele din platformă sunt pe ora României, oriunde ar fi telefonul. */
export const TZ = 'Europe/Bucharest'
const isoDayRo = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
const timeRo = new Intl.DateTimeFormat('ro-RO', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Ziua (yyyy-mm-dd) unui moment, pe ora României. */
export function dayInRomania(at: Date | string = new Date()): string {
  return isoDayRo.format(typeof at === 'string' ? new Date(at) : at)
}

/** Data de azi, pe ora României (yyyy-mm-dd). */
export function todayISO(): string {
  return dayInRomania()
}

/** Momentul de acum pe ora României, pentru câmpuri de tip dată + oră: 'YYYY-MM-DDTHH:mm'. */
export function nowRomaniaInput(): string {
  return `${todayISO()}T${timeRo.format(new Date())}`
}

/** „3 dec., 14:32” pe ora României (pentru momente exacte: trimis, primit, confirmat). */
export function formatDateTime(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return '—'
  const d = new Date(isoDateTime)
  return `${formatDate(dayInRomania(d))}, ${timeRo.format(d)}`
}

/** „/lună”, „/an”, „o dată”. */
export function perCycle(cycle: 'lunar' | 'anual' | 'o_data'): string {
  return cycle === 'lunar' ? '/lună' : cycle === 'anual' ? '/an' : 'o dată'
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^\p{Lu}/u.test(w))
  const picked = (words.length ? words : name.split(/\s+/)).slice(0, 2)
  return picked.map((w) => w[0]).join('').toUpperCase()
}

export function relativeAgo(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return ''
  // zile calendaristice pe ora României, nu „24 de ore în urmă”
  const days = Math.round((Date.parse(todayISO()) - Date.parse(dayInRomania(isoDateTime))) / 86_400_000)
  if (days <= 0) return 'azi'
  if (days === 1) return 'ieri'
  return `acum ${days} zile`
}
