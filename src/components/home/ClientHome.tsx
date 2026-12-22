import { Text, View } from 'react-native'
import { api } from '../../lib/api'
import { formatDate, formatLei, perCycle, todayISO } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { C } from '../../theme'
import { Amount, Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s } from '../ui'

/** Acasă la client: costul lunar și serviciile active (fără numele echipei). */
export function ClientHome({ clientId }: { clientId: string }) {
  const view = useData(`client_view:${clientId}`, () => api.clientView(clientId))
  const v = view.data
  if (!v) return <Screen><ErrorNote>{view.error}</ErrorNote>{!view.error && <Loading />}</Screen>

  const today = todayISO()
  const subs = v.subscriptions.filter((x) => !x.ended_at || x.ended_at >= today)
  const monthly = subs.filter((x) => x.cycle === 'lunar').reduce((a, x) => a + x.price_bani, 0)

  return (
    <Screen onRefresh={() => void view.refresh()} refreshing={view.refreshing}>
      {v.overdue.count > 0 && (
        <Card style={{ backgroundColor: C.lateBg, gap: 4 }}>
          <Text style={[s.strong, { color: C.lateText }]}>Ai {formatLei(v.overdue.amount_bani)} de plată</Text>
          <Muted style={{ color: C.lateText }}>{v.overdue.count === 1 ? 'O factură a trecut' : `${v.overdue.count} facturi au trecut`} de scadență.</Muted>
        </Card>
      )}

      <Card dark style={{ gap: 12 }}>
        <Text style={{ color: C.darkMuted, fontSize: 14 }}>Cost lunar</Text>
        <Amount bani={monthly} dark />
        <Text style={{ color: C.darkMuted, fontSize: 13 }}>{subs.length} {subs.length === 1 ? 'serviciu activ' : 'servicii active'}</Text>
      </Card>

      <SectionTitle>Serviciile tale</SectionTitle>
      {subs.length === 0 && <Card><Muted>Niciun serviciu activ.</Muted></Card>}
      {subs.map((x) => (
        <Card key={x.id} style={{ gap: 10 }}>
          <View style={s.row}>
            <Text style={[s.strong, { flexShrink: 1 }]}>{x.service_name}</Text>
            <Text style={s.strong}>{formatLei(x.price_bani)}<Text style={{ fontSize: 12, fontWeight: '400', color: C.muted }}> {perCycle(x.cycle)}</Text></Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent, borderWidth: 1, borderColor: '#9BD12F' }} />
            <Muted>Ai un reprezentant dedicat</Muted>
          </View>
          <View style={s.row}>
            <Muted style={{ flexShrink: 1 }}>{x.stage || 'În lucru'}</Muted>
            {x.next_billing ? <Muted>Următoarea plată: <Text style={{ color: C.ink, fontWeight: '600' }}>{formatDate(x.next_billing)}</Text></Muted> : null}
          </View>
        </Card>
      ))}
    </Screen>
  )
}
