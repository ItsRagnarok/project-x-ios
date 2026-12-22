import type { ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { isAdminRole, useAuth } from '../auth/AuthProvider'
import { profitOf } from '../components/home/AdminHome'
import { ErrorNote, Loading, Muted, s } from '../components/ui'
import { api, type MoneyItem, type MonthJob } from '../lib/api'
import { formatDate, formatLei, monthName, todayISO } from '../lib/shared'
import { useData } from '../lib/useData'
import { C } from '../theme'

/** Fereastra de sub cardul negru: de la cine vin banii luna asta (ca pe site). */
export default function Bani() {
  const { actor } = useAuth()
  const month = monthName(todayISO())
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 28, gap: 18 }}>
      <Text style={{ fontSize: 22, fontWeight: '600', letterSpacing: -0.4, color: C.ink }} accessibilityRole="header">
        {isAdminRole(actor?.role) ? `Încasări în ${month}` : `De la cine vin banii în ${month}`}
      </Text>
      {isAdminRole(actor?.role) ? <AdminItems /> : actor?.supplier_id ? <SupplierItems supplierId={actor.supplier_id} /> : null}
    </ScrollView>
  )
}

type Tone = 'ok' | 'wait' | 'todo' | 'late' | 'later'
const TONE: Record<Tone, { bg: string; fg: string; dot: string }> = {
  ok: { bg: C.accent, fg: C.ink, dot: '#9BD12F' },
  wait: { bg: '#FFF3C4', fg: '#7A5A00', dot: '#E5B000' },
  todo: { bg: '#E4EEFF', fg: '#1F4FB8', dot: '#1F4FB8' },
  late: { bg: C.lateBg, fg: '#8A1C12', dot: C.late },
  later: { bg: C.soft, fg: C.muted, dot: C.faint },
}

function Totals({ parts }: { parts: { label: string; bani: number; tone: Tone }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {parts.filter((p) => p.bani > 0).map((p) => (
        <View key={p.label} style={{ backgroundColor: TONE[p.tone].bg, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ color: TONE[p.tone].fg, fontSize: 13, fontWeight: '600' }}>{p.label}: {formatLei(p.bani)}</Text>
        </View>
      ))}
    </View>
  )
}

function Group({ title, tone, total, note, children }: { title: string; tone: Tone; total: number; note: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={s.row}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: TONE[tone].dot }} />
          <Text style={[s.strong, { flexShrink: 1 }]}>{title}</Text>
        </View>
        <Text style={s.strong}>{formatLei(total)}</Text>
      </View>
      <Muted>{note}</Muted>
      <View style={{ backgroundColor: C.white, borderRadius: 16, overflow: 'hidden' }}>{children}</View>
    </View>
  )
}

function Row({ client, detail, amount, sub, first }: { client: string; detail: string; amount: number; sub?: string; first: boolean }) {
  return (
    <View style={[s.row, { padding: 14, alignItems: 'flex-start', borderTopWidth: first ? 0 : 1, borderTopColor: C.soft }]}>
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text style={s.strong}>{client}</Text>
        <Muted>{detail}</Muted>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={s.strong}>{formatLei(amount)}</Text>
        {sub ? <Text style={{ fontSize: 12, color: C.muted }}>{sub}</Text> : null}
      </View>
    </View>
  )
}

const SUPPLIER_GROUPS: { status: MoneyItem['status']; title: string; short: string; tone: Tone; note: string }[] = [
  { status: 'primit', short: 'Primit', title: 'Ai primit', tone: 'ok', note: 'Ai confirmat că banii au ajuns la tine.' },
  { status: 'trimis', short: 'Trimis', title: 'Trimiși, de confirmat', tone: 'wait', note: 'Administratorul i-a trimis. Confirmă pe Acasă când îi vezi în cont.' },
  { status: 'de_trimis', short: 'De primit', title: 'Clientul a plătit, urmează să-i primești', tone: 'todo', note: 'Banii sunt încasați de la client; administratorul ți-i trimite.' },
  { status: 'asteapta_client', short: 'Clientul n-a plătit', title: 'Clientul încă n-a plătit', tone: 'late', note: 'Factura e emisă; îi primești după ce plătește clientul.' },
  { status: 'urmeaza', short: 'Mai târziu', title: 'Se facturează mai târziu luna asta', tone: 'later', note: 'Factura clientului încă nu s-a emis.' },
]

function SupplierItems({ supplierId }: { supplierId: string }) {
  const items = useData(`supplier_money_items:${supplierId}`, () => api.supplierMoneyItems(supplierId))
  const sum = (xs: MoneyItem[]) => xs.reduce((a, x) => a + x.share_bani, 0)
  if (items.error) return <ErrorNote>{items.error}</ErrorNote>
  if (!items.data) return <Loading />
  const data = items.data
  if (data.length === 0) return <Muted>Nimic de încasat luna asta.</Muted>
  return (
    <>
      <Totals parts={SUPPLIER_GROUPS.map((g) => ({ label: g.short, bani: sum(data.filter((x) => x.status === g.status)), tone: g.tone }))} />
      {SUPPLIER_GROUPS.map((g) => {
        const xs = data.filter((x) => x.status === g.status)
        if (xs.length === 0) return null
        return (
          <Group key={g.status} title={g.title} tone={g.tone} total={sum(xs)} note={g.note}>
            {xs.map((x, i) => (
              <Row key={i} first={i === 0} client={x.client_name} detail={x.service_name} amount={x.share_bani}
                sub={x.carried ? `din ${formatDate(x.bill_date)}` : g.status === 'urmeaza' ? `pe ${formatDate(x.bill_date)}` : undefined} />
            ))}
          </Group>
        )
      })}
    </>
  )
}

function byClient(jobs: MonthJob[]) {
  const m = new Map<string, { client: string; amount: number; profit: number; services: string[]; dates: string[] }>()
  for (const j of jobs) {
    const g = m.get(j.client_id) ?? { client: j.client_name, amount: 0, profit: 0, services: [], dates: [] }
    g.amount += j.amount_bani
    g.profit += profitOf(j)
    g.services.push(j.service_name)
    g.dates.push(j.bill_date)
    m.set(j.client_id, g)
  }
  return [...m.values()].sort((a, b) => b.amount - a.amount)
}

function AdminItems() {
  const jobs = useData('month_jobs', api.monthJobs)
  if (jobs.error) return <ErrorNote>{jobs.error}</ErrorNote>
  if (!jobs.data) return <Loading />
  const all = jobs.data
  if (all.length === 0) return <Muted>Nicio factură luna asta.</Muted>
  const today = todayISO()
  const paid = byClient(all.filter((j) => j.paid))
  const due = byClient(all.filter((j) => !j.paid && j.bill_date <= today))
  const later = byClient(all.filter((j) => !j.paid && j.bill_date > today))
  const tot = (xs: ReturnType<typeof byClient>) => xs.reduce((a, x) => a + x.amount, 0)
  const prof = (xs: ReturnType<typeof byClient>) => xs.reduce((a, x) => a + x.profit, 0)
  const groups = [
    { title: 'Ai încasat de la', tone: 'ok' as Tone, rows: paid, note: 'Facturi marcate plătite luna asta.', dated: false },
    { title: 'Mai ai de încasat de la', tone: 'late' as Tone, rows: due, note: 'Facturi emise, încă neplătite.', dated: false },
    { title: 'Se facturează mai târziu', tone: 'later' as Tone, rows: later, note: 'Facturile lor se emit mai încolo luna asta.', dated: true },
  ]
  return (
    <>
      <Totals parts={[
        { label: 'Încasat', bani: tot(paid), tone: 'ok' },
        { label: 'De încasat', bani: tot(due), tone: 'late' },
        { label: 'Mai târziu', bani: tot(later), tone: 'later' },
      ]} />
      <Muted>Sumele sunt cât plătește clientul; dedesubt, cât îți rămâne ție după furnizori.</Muted>
      {groups.map((g) => g.rows.length > 0 && (
        <Group key={g.title} title={g.title} tone={g.tone} total={tot(g.rows)} note={`${g.note} Profitul tău: ${formatLei(prof(g.rows))}.`}>
          {g.rows.map((r, i) => (
            <Row key={r.client} first={i === 0} client={r.client}
              detail={g.dated ? r.services.map((x, k) => `${x} (${formatDate(r.dates[k])})`).join(', ') : r.services.join(', ')}
              amount={r.amount} sub={`îți rămân ${formatLei(r.profit)}`} />
          ))}
        </Group>
      ))}
    </>
  )
}
