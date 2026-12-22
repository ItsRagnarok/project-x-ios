import { router } from 'expo-router'
import { Text, View } from 'react-native'
import { api } from '../../lib/api'
import { formatDate, formatLei, monthName } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { C } from '../../theme'
import { List, ListRow } from '../kit'
import { IncomingPayouts } from '../supplier'
import { Amount, Card, ErrorNote, Loading, Muted, NeonBar, Screen, SectionTitle, s } from '../ui'

/** Acasă la furnizor: cât are de încasat luna asta și clienții lui. */
export function SupplierHome({ supplierId }: { supplierId: string }) {
  const view = useData(`supplier_view:${supplierId}`, () => api.supplierView(supplierId))
  const summary = useData(`supplier_summary:${supplierId}`, () => api.supplierSummary(supplierId))
  const refresh = () => { void view.refresh(); void summary.reload() }

  const v = view.data
  if (!v) return <Screen><ErrorNote>{view.error}</ErrorNote>{!view.error && <Loading />}</Screen>

  const owner = v.supplier.is_owner
  const carried = owner ? 0 : summary.data?.carried_bani ?? 0
  const total = v.month.total_bani + carried
  const got = owner ? v.month.paid_by_clients_bani : v.month.received_bani + (summary.data?.carried_received_bani ?? 0)
  const pct = total ? (got / total) * 100 : 0
  const clients = new Set(v.rows.map((r) => r.client_id)).size
  const upcoming = v.rows.filter((r) => r.next_billing).sort((a, b) => a.next_billing!.localeCompare(b.next_billing!)).slice(0, 5)

  return (
    <Screen onRefresh={refresh} refreshing={view.refreshing}>
      <IncomingPayouts supplierId={supplierId} payouts={v.payouts} onChange={refresh} />
      <Card dark onPress={owner ? undefined : () => router.push('/bani')} style={{ gap: 14 }}>
        <Text style={{ color: C.darkMuted, fontSize: 14 }}>{owner ? 'Venit' : 'De încasat'} în {monthName(v.month_start)}</Text>
        <Amount bani={total} dark />
        <NeonBar pct={pct} />
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          <Text style={{ color: C.darkMuted, fontSize: 13 }}>
            <Text style={{ color: C.accent, fontWeight: '700' }}>{Math.round(Math.min(100, pct))}%</Text> · {owner ? 'încasat' : 'primit'} {formatLei(got)}
          </Text>
          <Text style={{ color: C.darkMuted, fontSize: 13 }}>
            {!owner && v.month.sent_bani > 0 ? `Trimis, de confirmat: ${formatLei(v.month.sent_bani)}` : `Rămas: ${formatLei(Math.max(0, total - got))}`}
          </Text>
        </View>
        {carried > 0 && <Text style={{ color: C.darkMuted, fontSize: 12 }}>Include {formatLei(carried)} rămași din lunile trecute.</Text>}
      </Card>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[{ label: 'Clienți', value: clients }, { label: 'Servicii active', value: v.rows.length }].map((x) => (
          <Card key={x.label} style={{ flex: 1, alignItems: 'center', paddingVertical: 20, gap: 6 }}>
            <Text style={{ fontSize: 30, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] }}>{x.value}</Text>
            <Muted>{x.label}</Muted>
          </Card>
        ))}
      </View>

      <SectionTitle>Urmează la facturare</SectionTitle>
      {upcoming.length === 0 && <Card><Muted>Nimic programat deocamdată.</Muted></Card>}
      {upcoming.length > 0 && (
        <List>
          {upcoming.map((r, i) => (
            <ListRow key={r.subscription_id} first={i === 0} title={r.client_name} subtitle={`${r.service_name} · ${formatDate(r.next_billing)}`}
              right={<Text style={s.strong}>{formatLei(r.share_bani)}</Text>} />
          ))}
        </List>
      )}
    </Screen>
  )
}
