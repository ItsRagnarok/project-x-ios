import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, Linking, Text, View } from 'react-native'
import { AddSubscriptionSheet, EditClientSheet, EndSubscriptionSheet } from '../../../../components/admin/forms'
import { Bar } from '../../../../components/kit'
import { InvoiceCard } from '../../../../components/money'
import { Button, Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s } from '../../../../components/ui'
import { api } from '../../../../lib/api'
import { formatDate, formatDateTime, formatLei, perCycle, todayISO } from '../../../../lib/shared'
import { clearDataCache, useData } from '../../../../lib/useData'
import { useRun } from '../../../../lib/useRun'
import { C } from '../../../../theme'

/** Administratorul: un client — servicii (cine lucrează), facturi (marchează plătită), invitația. */
export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const view = useData(`client_view:${id}`, () => api.clientView(id))
  const invite = useRun()
  const del = useRun()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [ending, setEnding] = useState<{ id: string; name: string } | null>(null)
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
        <Button kind="plain" title="Editează datele" onPress={() => setEditing(true)} />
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
          {x.ended_at ? <Muted>Se oprește pe {formatDate(x.ended_at)}.</Muted> : (
            <Text accessibilityRole="button" onPress={() => setEnding({ id: x.id, name: x.service_name })} style={{ alignSelf: 'flex-start', paddingVertical: 4, fontSize: 13, color: C.muted, textDecorationLine: 'underline' }}>Oprește serviciul</Text>
          )}
        </Card>
      ))}
      <Button title="Adaugă un serviciu" onPress={() => setAdding(true)} />

      <SectionTitle aside={unpaid.length ? formatLei(unpaid.reduce((a, i) => a + i.amount_bani, 0)) : undefined}>De plată</SectionTitle>
      {unpaid.length === 0 && <Card><Muted>Totul e plătit.</Muted></Card>}
      {unpaid.map((i) => <InvoiceCard key={i.id} inv={i} mode="admin" clientId={v.client.id} onChange={reload} />)}
      {paid.length > 0 && <SectionTitle>Plătite</SectionTitle>}
      {paid.map((i) => <InvoiceCard key={i.id} inv={i} mode="admin" clientId={v.client.id} onChange={reload} />)}
      <ErrorNote>{del.error}</ErrorNote>
      <Text accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 10, color: C.lateText, fontWeight: '500', textDecorationLine: 'underline' }}
        onPress={() => { if (!del.busy) Alert.alert(`Ștergi clientul ${v.client.name}?`, 'Serviciile se opresc, nu se mai emite nicio factură, iar contul lui nu mai funcționează. Banii deja încasați rămân în istoric.', [
          { text: 'Nu', style: 'cancel' },
          { text: 'Șterge clientul', style: 'destructive', onPress: () => void del.run(() => api.deleteClient(v.client.id), () => { clearDataCache(); router.back() }) },
        ]) }}>Șterge clientul</Text>

      <EditClientSheet open={editing} onClose={() => setEditing(false)} onSaved={reload}
        initial={{ id: v.client.id, name: v.client.name, contact_name: v.client.contact_name, phone: v.client.phone, email: v.client.email ?? '' }} />
      <AddSubscriptionSheet open={adding} clientId={v.client.id} activeServiceIds={subs.map((x) => x.service_id)} onClose={() => setAdding(false)} onSaved={reload} />
      <EndSubscriptionSheet sub={ending} onClose={() => setEnding(null)} onSaved={reload} />
    </Screen>
  )
}
