import { useState } from 'react'
import { Alert, Text, View } from 'react-native'
import { api, type CatalogService, type RequestRow, type SupplierRow } from '../../lib/api'
import { formatDateTime, formatLei, perCycle } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { useRun } from '../../lib/useRun'
import { C } from '../../theme'
import { List, ListRow, Pill } from '../kit'
import { AddSubscriptionSheet, ServiceSheet, SupplierSheet } from './forms'
import { Button, Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s } from '../ui'

/** Administratorul: cererile noi ale clienților (sus) și lista de servicii cu cine ia cât. */
export function AdminServices() {
  const catalog = useData('services_catalog', api.servicesCatalog)
  const requests = useData('requests_list', api.requestsList)
  const suppliers = useData('suppliers_list', api.suppliersList)
  const r = useRun()
  const [service, setService] = useState<CatalogService | 'nou' | null>(null)
  const [supplier, setSupplier] = useState<SupplierRow | 'nou' | null>(null)
  const [asked, setAsked] = useState<RequestRow | null>(null)
  const list = catalog.data
  if (!list) return <Screen><ErrorNote>{catalog.error}</ErrorNote>{!catalog.error && <Loading />}</Screen>
  const fresh = (requests.data ?? []).filter((x) => x.status === 'noua')
  const active = list.filter((x) => x.active).sort((a, b) => a.name.localeCompare(b.name, 'ro'))
  // pachetele făcute pentru un singur client nu se oferă tuturor, dar li se poate schimba prețul
  const special = list.filter((x) => !x.active && x.subscriptions > 0).sort((a, b) => a.name.localeCompare(b.name, 'ro'))
  const people = (suppliers.data ?? []).filter((x) => !x.is_owner)
  const refresh = () => { void catalog.refresh(); void requests.reload(); void suppliers.reload() }

  // unde lucrează unul dintre mai mulți furnizori, îl alegi înainte să aprobi
  const approve = (q: RequestRow) => (list.find((x) => x.id === q.service_id)?.pick_one ? setAsked(q) : resolve(q.id, true, q.service_name))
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
              <Button title="Aprobă" disabled={r.busy} onPress={() => approve(q)} />
              <Button kind="plain" title="Respinge" disabled={r.busy} onPress={() => resolve(q.id, false, q.service_name)} />
            </View>
          ))}
        </>
      )}
      <SectionTitle aside={String(active.length)}>Servicii</SectionTitle>
      <Button title="Serviciu nou" onPress={() => setService('nou')} />
      {active.map((x) => (
        <Card key={x.id} style={{ gap: 8 }} onPress={() => setService(x)}>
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
      <Muted>Apasă pe un serviciu ca să-i schimbi prețul sau împărțirea.</Muted>

      {special.length > 0 && (
        <>
          <SectionTitle aside={String(special.length)}>Pentru un singur client</SectionTitle>
          <List>
            {special.map((x, i) => <ListRow key={x.id} first={i === 0} title={x.name} subtitle={x.shares.map((sh) => sh.supplier_name).join(', ')} onPress={() => setService(x)}
              right={<Text style={s.strong}>{formatLei(x.price_bani)}</Text>} />)}
          </List>
        </>
      )}

      <SectionTitle aside={suppliers.data ? String(people.length) : undefined}>Furnizori</SectionTitle>
      <ErrorNote>{suppliers.error}</ErrorNote>
      {people.length > 0 && (
        <List>
          {people.map((x, i) => <ListRow key={x.id} first={i === 0} title={x.name} onPress={() => setSupplier(x)}
            subtitle={[x.specialty, `${x.clients} ${x.clients === 1 ? 'client' : 'clienți'}`].filter(Boolean).join(' · ')} />)}
        </List>
      )}
      <Button kind="plain" title="Furnizor nou" onPress={() => setSupplier('nou')} />

      <ServiceSheet open={!!service} service={service === 'nou' ? null : service} onClose={() => setService(null)} onSaved={() => void catalog.reload()} />
      <SupplierSheet open={!!supplier} supplier={supplier === 'nou' ? null : supplier} onClose={() => setSupplier(null)} onSaved={() => { void suppliers.reload(); void catalog.reload() }} />
      <AddSubscriptionSheet open={!!asked} clientId={asked?.client_id ?? ''} initialServiceId={asked?.service_id} activeServiceIds={[]}
        onClose={() => setAsked(null)} onSaved={() => { void catalog.reload(); void requests.reload() }} />
    </Screen>
  )
}
