import { Alert, Text, View } from 'react-native'
import { api } from '../../lib/api'
import { formatDateTime, formatLei, perCycle } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { useRun } from '../../lib/useRun'
import { C } from '../../theme'
import { Pill } from '../kit'
import { Button, Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s } from '../ui'

/** Administratorul: cererile noi ale clienților (sus) și lista de servicii cu cine ia cât. */
export function AdminServices() {
  const catalog = useData('services_catalog', api.servicesCatalog)
  const requests = useData('requests_list', api.requestsList)
  const r = useRun()
  const list = catalog.data
  if (!list) return <Screen><ErrorNote>{catalog.error}</ErrorNote>{!catalog.error && <Loading />}</Screen>
  const fresh = (requests.data ?? []).filter((x) => x.status === 'noua')
  const active = list.filter((x) => x.active).sort((a, b) => a.name.localeCompare(b.name, 'ro'))
  const refresh = () => { void catalog.refresh(); void requests.reload() }

  const resolve = (id: string, approve: boolean, label: string) => Alert.alert(approve ? `Aprobi „${label}”?` : `Respingi „${label}”?`,
    approve ? 'Serviciul se adaugă la client și intră la facturare.' : 'Clientul vede că cererea nu a fost aprobată.', [
      { text: 'Nu', style: 'cancel' },
      { text: approve ? 'Aprobă' : 'Respinge', style: approve ? 'default' : 'destructive', onPress: () => void r.run(() => api.resolveRequest(id, approve), refresh) },
    ])

  return (
    <Screen onRefresh={refresh} refreshing={catalog.refreshing}>
      {fresh.length > 0 && (
        <>
          <SectionTitle aside={String(fresh.length)}>Cereri noi</SectionTitle>
          <ErrorNote>{r.error}</ErrorNote>
          {fresh.map((q) => (
            <View key={q.id} style={{ backgroundColor: '#F1EDFF', borderRadius: 20, padding: 16, gap: 8, borderWidth: 2, borderColor: C.ask }}>
              <Text style={s.strong}>{q.client_name} vrea {q.service_name}</Text>
              <Muted>{formatLei(q.price_bani)} {perCycle(q.cycle)} · lucrează {q.supplier_name} · {formatDateTime(q.created_at)}</Muted>
              <Button title="Aprobă" disabled={r.busy} onPress={() => resolve(q.id, true, q.service_name)} />
              <Button kind="plain" title="Respinge" disabled={r.busy} onPress={() => resolve(q.id, false, q.service_name)} />
            </View>
          ))}
        </>
      )}
      <SectionTitle aside={String(active.length)}>Servicii</SectionTitle>
      {active.map((x) => (
        <Card key={x.id} style={{ gap: 8 }}>
          <View style={s.row}>
            <Text style={[s.strong, { flexShrink: 1 }]}>{x.name}</Text>
            <Text style={s.strong}>{formatLei(x.price_bani)}<Text style={{ fontSize: 12, fontWeight: '400', color: C.muted }}> {perCycle(x.cycle)}</Text></Text>
          </View>
          {x.shares.map((sh, i) => (
            <View key={i} style={s.row}>
              <Muted>{x.pick_one ? `${sh.supplier_name} (unul la client)` : sh.supplier_name}</Muted>
              <Muted>{formatLei(sh.share_bani)}</Muted>
            </View>
          ))}
          <View style={[s.row, { alignItems: 'center' }]}>
            <Pill kind="ok">Îți rămân {formatLei(x.profit_bani)}</Pill>
            <Muted>{x.subscriptions} {x.subscriptions === 1 ? 'client' : 'clienți'}</Muted>
          </View>
        </Card>
      ))}
      <Muted>Servicii noi și prețuri se modifică din site.</Muted>
    </Screen>
  )
}
