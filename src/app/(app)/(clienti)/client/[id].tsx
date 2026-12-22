import { Stack, useLocalSearchParams } from 'expo-router'
import { Alert, Linking, Text, View } from 'react-native'
import { Bar } from '../../../../components/kit'
import { InvoiceCard } from '../../../../components/money'
import { Button, Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s } from '../../../../components/ui'
import { api } from '../../../../lib/api'
import { formatDate, formatDateTime, formatLei, perCycle, todayISO } from '../../../../lib/shared'
import { useData } from '../../../../lib/useData'
import { useRun } from '../../../../lib/useRun'
import { C } from '../../../../theme'

/** Administratorul: un client — servicii (cine lucrează), facturi (marchează plătită), invitația. */
export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const view = useData(`client_view:${id}`, () => api.clientView(id))
  const invite = useRun()
  const v = view.data
  const reload = () => void view.reload()

  if (!v) return <Screen><Stack.Screen options={{ title: '' }} /><ErrorNote>{view.error}</ErrorNote>{!view.error && <Loading />}</Screen>
  const today = todayISO()
  const subs = v.subscriptions.filter((x) => !x.ended_at || x.ended_at >= today)
  const unpaid = v.invoices.filter((i) => i.status !== 'platita')
  const paid = v.invoices.filter((i) => i.status === 'platita').slice(0, 12)

  return (
    <Screen onRefresh={() => void view.refresh()} refreshing={view.refreshing}>
      <Stack.Screen options={{ title: v.client.name }} />
      <Card style={{ gap: 8 }}>
        {v.client.contact_name ? <Text style={s.strong}>{v.client.contact_name}</Text> : null}
        {v.client.phone ? <Text style={{ color: C.ink, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(`tel:${v.client.phone.replace(/\s/g, '')}`)}>{v.client.phone}</Text> : null}
        {v.client.email ? <Text style={{ color: C.ink, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(`mailto:${v.client.email}`)}>{v.client.email}</Text> : null}
        {v.client.has_logged_in ? <Muted>Și-a deschis contul.</Muted> : v.client.email ? (
          <>
            <Muted>{v.client.invited_at ? `Invitat ${formatDateTime(v.client.invited_at)} · nu a intrat încă` : 'Nu are încă invitație.'}</Muted>
            <ErrorNote>{invite.error}</ErrorNote>
            <Button kind="plain" busy={invite.busy} title={v.client.invited_at ? 'Retrimite invitația' : 'Trimite invitația'}
              onPress={() => void invite.run(async () => {
                const r = await api.sendInvite(v.client.id)
                Alert.alert('Invitație trimisă', `Am trimis mailul la ${r.to}.`)
              }, reload)} />
          </>
        ) : null}
      </Card>

      {v.overdue.count > 0 && (
        <Card style={{ backgroundColor: C.lateBg, gap: 2 }}>
          <Text style={[s.strong, { color: C.lateText }]}>Restant: {formatLei(v.overdue.amount_bani)}</Text>
          <Muted>{v.overdue.count} {v.overdue.count === 1 ? 'factură' : 'facturi'} · {v.overdue.days_late} zile</Muted>
        </Card>
      )}

      <SectionTitle aside={String(subs.length)}>Servicii</SectionTitle>
      {subs.length === 0 && <Card><Muted>Niciun serviciu activ.</Muted></Card>}
      {subs.map((x) => (
        <Card key={x.id} style={{ gap: 8 }}>
          <View style={s.row}>
            <Text style={[s.strong, { flexShrink: 1 }]}>{x.service_name}</Text>
            <Text style={s.strong}>{formatLei(x.price_bani)}<Text style={{ fontSize: 12, fontWeight: '400', color: C.muted }}> {perCycle(x.cycle)}</Text></Text>
          </View>
          {x.supplier_name ? <Muted>Lucrează: {x.supplier_name}</Muted> : null}
          <Bar value={x.progress} />
          <View style={s.row}>
            <Muted style={{ flexShrink: 1 }}>{x.stage || 'Urmează să înceapă'}</Muted>
            <Muted>{x.next_billing ? `factură ${formatDate(x.next_billing)}` : ''}</Muted>
          </View>
        </Card>
      ))}

      <SectionTitle aside={unpaid.length ? formatLei(unpaid.reduce((a, i) => a + i.amount_bani, 0)) : undefined}>De plată</SectionTitle>
      {unpaid.length === 0 && <Card><Muted>Totul e plătit.</Muted></Card>}
      {unpaid.map((i) => <InvoiceCard key={i.id} inv={i} mode="admin" clientId={v.client.id} onChange={reload} />)}
      {paid.length > 0 && <SectionTitle>Plătite</SectionTitle>}
      {paid.map((i) => <InvoiceCard key={i.id} inv={i} mode="admin" clientId={v.client.id} onChange={reload} />)}
      <Muted>Clienții noi, serviciile și prețurile se modifică din site (project-x.electrofield.ro).</Muted>
    </Screen>
  )
}
