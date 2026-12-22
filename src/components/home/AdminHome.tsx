import { router } from 'expo-router'
import { Text, View } from 'react-native'
import { api, type MonthJob } from '../../lib/api'
import { formatLei } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { C } from '../../theme'
import { Amount, Card, ErrorNote, Loading, Muted, NeonBar, Screen, SectionTitle, s } from '../ui'

/** Profitul tău dintr-o lucrare: ce rămâne după furnizori (la serviciile proprii, tot). */
export const profitOf = (j: MonthJob) => j.amount_bani - j.shares.filter((x) => !x.is_owner).reduce((a, x) => a + x.bani, 0)

/** Acasă la administrator: cât a încasat luna asta și cine întârzie. */
export function AdminHome() {
  const overview = useData('admin_overview', api.adminOverview)
  const jobs = useData('month_jobs', api.monthJobs)
  const refresh = () => { void overview.refresh(); void jobs.reload() }

  const d = overview.data
  if (!d) return <Screen><ErrorNote>{overview.error}</ErrorNote>{!overview.error && <Loading />}</Screen>

  const all = jobs.data ?? []
  const expected = jobs.data ? all.reduce((a, j) => a + profitOf(j), 0) : d.profit_bani
  const collected = all.filter((j) => j.paid).reduce((a, j) => a + profitOf(j), 0)
  const pct = expected > 0 ? (collected / expected) * 100 : 0

  return (
    <Screen onRefresh={refresh} refreshing={overview.refreshing}>
      <Card dark onPress={() => router.push('/bani')} style={{ gap: 14 }}>
        <View>
          <Text style={{ color: C.darkMuted, fontSize: 14 }}>Total încasat luna curentă</Text>
          <Text style={{ color: C.darkMuted, fontSize: 12 }}>profitul tău, după furnizori</Text>
        </View>
        <Amount bani={collected} dark />
        <NeonBar pct={pct} />
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          <Text style={{ color: C.darkMuted, fontSize: 13 }}><Text style={{ color: C.accent, fontWeight: '700' }}>{Math.round(Math.min(100, pct))}%</Text> încasat</Text>
          <Text style={{ color: C.darkMuted, fontSize: 13 }}>din <Text style={{ color: C.white, fontWeight: '700' }}>{formatLei(expected)}</Text></Text>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card style={{ flex: 1, gap: 6 }}>
          <Muted>Încasat de la clienți</Muted>
          <Amount bani={d.collected_bani} size="md" />
        </Card>
        <Card style={{ flex: 1, gap: 6 }}>
          <Muted>De dat furnizorilor</Muted>
          <Amount bani={d.supplier_payments_bani} size="md" />
        </Card>
      </View>

      <SectionTitle aside={d.overdue.length ? formatLei(d.overdue_total_bani) : undefined}>Restanțe</SectionTitle>
      {d.overdue.length === 0 && <Card><Muted>Nimeni nu întârzie cu plata.</Muted></Card>}
      {d.overdue.map((o) => (
        <Card key={o.client_id} style={{ gap: 6 }} onPress={() => router.push({ pathname: '/client/[id]', params: { id: o.client_id } })}>
          <View style={s.row}>
            <Text style={[s.strong, { flexShrink: 1 }]}>{o.client_name}</Text>
            <Text style={[s.strong, { color: C.lateText }]}>{formatLei(o.amount_bani)}</Text>
          </View>
          <Muted>{o.invoices === 1 ? 'O factură' : `${o.invoices} facturi`} · {o.days_late} {o.days_late === 1 ? 'zi' : 'zile'} întârziere</Muted>
        </Card>
      ))}

      {d.pending_requests > 0 && (
        <Card style={{ backgroundColor: '#F1EDFF' }} onPress={() => router.push('/servicii')}>
          <Text style={[s.strong, { color: C.ask }]}>{d.pending_requests === 1 ? 'O cerere nouă de serviciu' : `${d.pending_requests} cereri noi de servicii`}</Text>
        </Card>
      )}
    </Screen>
  )
}
