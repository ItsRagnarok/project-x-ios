import { useState } from 'react'
import { Alert, Text, View } from 'react-native'
import { api, type ClientView } from '../lib/api'
import { formatLei, perCycle, todayISO } from '../lib/shared'
import { useData } from '../lib/useData'
import { useRun } from '../lib/useRun'
import { C } from '../theme'
import { Bar, Pill } from './kit'
import { InvoiceCard } from './money'
import { Button, Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s } from './ui'

/** Serviciile clientului: ce are activ (cu stadiul) și ce mai poate cere („Poți adăuga”). */
export function ClientServices({ clientId }: { clientId: string }) {
  const view = useData(`client_view:${clientId}`, () => api.clientView(clientId))
  const v = view.data
  if (!v) return <Screen><ErrorNote>{view.error}</ErrorNote>{!view.error && <Loading />}</Screen>
  const today = todayISO()
  const subs = v.subscriptions.filter((x) => !x.ended_at || x.ended_at >= today)

  return (
    <Screen onRefresh={() => void view.refresh()} refreshing={view.refreshing}>
      <SectionTitle aside={`${subs.length} active`}>Ce ai activ</SectionTitle>
      {subs.length === 0 && <Card><Muted>Niciun serviciu activ.</Muted></Card>}
      {subs.map((x) => (
        <Card key={x.id} style={{ gap: 10 }}>
          <View style={s.row}>
            <Text style={[s.strong, { flexShrink: 1 }]}>{x.service_name}</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: C.ink }}>{x.progress >= 100 ? 'gata' : `${x.progress}%`}</Text>
          </View>
          <Bar value={x.progress} />
          <Muted>{x.stage || 'Urmează să înceapă'}</Muted>
        </Card>
      ))}
      <Available view={v} onChange={() => void view.reload()} />
    </Screen>
  )
}

function Available({ view, onChange }: { view: ClientView; onChange: () => void }) {
  const r = useRun()
  const [sent, setSent] = useState<string | null>(null)
  if (view.available_services.length === 0) return null
  return (
    <>
      <SectionTitle>Poți adăuga</SectionTitle>
      <ErrorNote>{r.error}</ErrorNote>
      {view.available_services.map((a) => (
        <Card key={a.id} style={{ gap: 10 }}>
          <View style={s.row}>
            <Text style={[s.strong, { flexShrink: 1 }]}>{a.name}</Text>
            <Text style={s.strong}>{formatLei(a.price_bani)}<Text style={{ fontSize: 12, fontWeight: '400', color: C.muted }}> {perCycle(a.cycle)}</Text></Text>
          </View>
          {a.description ? <Muted>{a.description}</Muted> : null}
          {a.requested || sent === a.id ? <Pill kind="ask">Cerere trimisă · așteaptă confirmarea</Pill> : (
            <Button kind="plain" title="Vreau și asta" disabled={r.busy} onPress={() =>
              Alert.alert(`Ceri „${a.name}”?`, 'Administratorul te contactează ca să confirme.', [
                { text: 'Nu', style: 'cancel' },
                { text: 'Da, trimite', onPress: () => void r.run(() => api.requestService(a.id), () => { setSent(a.id); onChange() }) },
              ])} />
          )}
        </Card>
      ))}
    </>
  )
}

/** Facturile clientului: de plată sus, apoi cele plătite. */
export function ClientInvoices({ clientId }: { clientId: string }) {
  const view = useData(`client_view:${clientId}`, () => api.clientView(clientId))
  const v = view.data
  if (!v) return <Screen><ErrorNote>{view.error}</ErrorNote>{!view.error && <Loading />}</Screen>
  const unpaid = v.invoices.filter((i) => i.status !== 'platita')
  const paid = v.invoices.filter((i) => i.status === 'platita')
  const reload = () => void view.reload()
  return (
    <Screen onRefresh={() => void view.refresh()} refreshing={view.refreshing}>
      <Card dark style={{ gap: 6 }}>
        <Text style={{ color: C.darkMuted, fontSize: 14 }}>De plată</Text>
        <Text style={{ color: C.white, fontSize: 34, fontWeight: '600', letterSpacing: -1 }}>{formatLei(unpaid.reduce((a, i) => a + i.amount_bani, 0))}</Text>
        <Text style={{ color: C.darkMuted, fontSize: 13 }}>{unpaid.length ? `${unpaid.length} ${unpaid.length === 1 ? 'factură' : 'facturi'}` : 'Totul e plătit.'}</Text>
      </Card>
      {unpaid.map((i) => <InvoiceCard key={i.id} inv={i} mode="client" clientId={clientId} onChange={reload} />)}
      {paid.length > 0 && <SectionTitle aside={String(paid.length)}>Plătite</SectionTitle>}
      {paid.map((i) => <InvoiceCard key={i.id} inv={i} mode="client" clientId={clientId} onChange={reload} />)}
    </Screen>
  )
}
