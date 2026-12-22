import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { api, type Payout, type PayoutOpenItem, type PayoutsOverview } from '../../lib/api'
import { formatDateTime, formatLei, monthName, nowRomaniaInput } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { useRun } from '../../lib/useRun'
import { C } from '../../theme'
import { Choice, Pill, Sheet } from '../kit'
import { Amount, Button, Card, ErrorNote, Input, Loading, Muted, Screen, SectionTitle, s, tap } from '../ui'

type Supplier = PayoutsOverview['suppliers'][number]

function mergeItems(items: Payout['items']): Payout['items'] {
  const m = new Map<string, Payout['items'][number]>()
  for (const it of items) {
    const k = `${it.client_name}|${it.service_name}`
    const prev = m.get(k)
    m.set(k, prev ? { ...prev, share_bani: prev.share_bani + it.share_bani } : { ...it })
  }
  return [...m.values()].sort((a, b) => a.client_name.localeCompare(b.client_name, 'ro'))
}

function PayoutPill({ p }: { p: Payout }) {
  if (p.status === 'primit') return <Pill kind="ok">✓ Primit · {formatDateTime(p.responded_at)}</Pill>
  if (p.status === 'neprimit') return <Pill kind="late">Zice că n-a primit · {formatDateTime(p.responded_at)}</Pill>
  return <Pill kind="wait">Trimis {formatDateTime(p.sent_at)} · așteaptă să confirme</Pill>
}

/**
 * Plăți către furnizori: administratorul bifează cui a trimis banii → „Marchează trimis”.
 * Furnizorul confirmă „Am primit” în aplicația lui.
 */
export function AdminPayouts() {
  const data = useData('payouts_overview', api.payoutsOverview)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const d = data.data
  if (!d) return <Screen><ErrorNote>{data.error}</ErrorNote>{!data.error && <Loading />}</Screen>

  // ca pe site: tot ce e emis e de trimis (și ce n-au plătit încă clienții)
  const suppliers: Supplier[] = d.suppliers.map((x) => ({ ...x, due_bani: x.due_bani + x.waiting_bani, items: mergeItems([...x.items, ...(x.waiting_items ?? [])]) }))
  const totalDue = d.due_bani + d.waiting_bani
  const chosen = suppliers.filter((x) => selected.has(x.id) && x.due_bani > 0)
  const toggle = (id: string) => { tap(); const n = new Set(selected); if (n.has(id)) n.delete(id); else n.add(id); setSelected(n) }

  return (
    <Screen onRefresh={() => void data.refresh()} refreshing={data.refreshing}>
      <Card dark style={{ gap: 10 }}>
        <Text style={{ color: C.darkMuted, fontSize: 14 }}>De trimis în {monthName(d.month_start)}</Text>
        <Amount bani={totalDue} dark />
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          <Text style={{ color: C.darkMuted, fontSize: 13 }}>Trimis luna asta: <Text style={{ color: C.white, fontWeight: '600' }}>{formatLei(d.sent_month_bani)}</Text></Text>
          <Text style={{ color: C.darkMuted, fontSize: 13 }}>Confirmat: <Text style={{ color: C.accent, fontWeight: '600' }}>{formatLei(d.received_month_bani)}</Text></Text>
        </View>
      </Card>

      {notice && <Card><Text style={s.strong}>✓ {notice}</Text></Card>}
      <Muted>{totalDue ? 'Bifează cui ai trimis banii, apoi „Marchează trimis”.' : 'Nimic de trimis acum. Sumele apar când se emit facturile clienților.'}</Muted>

      {suppliers.map((x) => {
        const on = selected.has(x.id)
        const history = d.payouts.filter((p) => p.supplier_id === x.id).slice(0, 3)
        return (
          <Pressable key={x.id} disabled={x.due_bani <= 0} onPress={() => toggle(x.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: x.due_bani <= 0 }}
            style={{ backgroundColor: C.white, borderRadius: 20, padding: 16, gap: 10, borderWidth: 2, borderColor: on ? C.ink : 'transparent' }}>
            <View style={[s.row, { alignItems: 'center' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
                {x.due_bani > 0 && (
                  <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C.ink, backgroundColor: on ? C.ink : C.white, alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <Text style={{ color: C.accent, fontWeight: '800', fontSize: 13 }}>✓</Text> : null}
                  </View>
                )}
                <Text style={s.strong}>{x.name}</Text>
              </View>
              <Text style={[s.strong, { color: x.due_bani > 0 ? C.ink : C.muted }]}>{x.due_bani > 0 ? formatLei(x.due_bani) : 'la zi'}</Text>
            </View>
            {x.items.map((it, i) => (
              <View key={i} style={s.row}>
                <Muted style={{ flexShrink: 1 }}>{it.client_name} · {it.service_name}</Muted>
                <Muted>{formatLei(it.share_bani)}</Muted>
              </View>
            ))}
            {history.map((p) => <PayoutHistoryRow key={p.id} p={p} onChange={() => void data.reload()} />)}
          </Pressable>
        )
      })}

      {chosen.length > 0 && (
        <Button title={`Marchează trimis · ${formatLei(chosen.reduce((a, x) => a + x.due_bani, 0))}`} onPress={() => setSending(true)} />
      )}

      <SendSheet open={sending} suppliers={chosen} onClose={() => setSending(false)}
        onDone={(msg) => { setSending(false); setSelected(new Set()); setNotice(msg); void data.reload() }} />
    </Screen>
  )
}

function PayoutHistoryRow({ p, onChange }: { p: Payout; onChange: () => void }) {
  const r = useRun()
  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: C.soft, paddingTop: 10 }}>
      <View style={s.row}>
        <Muted>{formatLei(p.amount_bani)}</Muted>
        {p.status === 'trimis' && (
          <Pressable hitSlop={8} onPress={() => Alert.alert('Anulezi plata?', `${formatLei(p.amount_bani)} redevin de trimis.`, [
            { text: 'Nu', style: 'cancel' },
            { text: 'Da, anulează', style: 'destructive', onPress: () => void r.run(() => api.cancelPayout(p.id), onChange) },
          ])}><Text style={{ fontSize: 13, color: C.muted, textDecorationLine: 'underline' }}>Anulează</Text></Pressable>
        )}
      </View>
      <PayoutPill p={p} />
      <ErrorNote>{r.error}</ErrorNote>
    </View>
  )
}

/** „Ai trimis banii?”: serviciile bifate, cum ai trimis, o notă. */
function SendSheet({ open, suppliers, onClose, onDone }: { open: boolean; suppliers: Supplier[]; onClose: () => void; onDone: (msg: string) => void }) {
  const openItems = useData(open ? 'payout_open_items' : null, api.payoutOpenItems)
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [method, setMethod] = useState<Payout['method']>('transfer')
  const [note, setNote] = useState('')
  const r = useRun()
  const keyOf = (x: PayoutOpenItem) => `${x.supplier_id}|${x.invoice_id}`
  const itemsOf = (id: string) => (openItems.data ?? []).filter((x) => x.supplier_id === id)
  const pickedOf = (id: string) => itemsOf(id).filter((x) => !skipped.has(keyOf(x)))
  const subtotal = (id: string) => pickedOf(id).reduce((a, x) => a + x.share_bani, 0)
  const paying = suppliers.filter((x) => subtotal(x.id) > 0)
  const total = suppliers.reduce((a, x) => a + subtotal(x.id), 0)

  return (
    <Sheet open={open} title="Ai trimis banii?" onClose={onClose}>
      <Muted>Bifează serviciile pe care le plătești acum. Ce nu bifezi rămâne de plătit. Furnizorul confirmă când vede banii.</Muted>
      {!openItems.data ? <Loading /> : suppliers.map((x) => (
        <View key={x.id} style={{ backgroundColor: C.white, borderRadius: 16, padding: 14, gap: 8 }}>
          <View style={s.row}><Text style={s.strong}>{x.name}</Text><Text style={s.strong}>{formatLei(subtotal(x.id))}</Text></View>
          {itemsOf(x.id).map((it) => {
            const on = !skipped.has(keyOf(it))
            return (
              <Pressable key={keyOf(it)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                onPress={() => { tap(); const n = new Set(skipped); if (on) n.add(keyOf(it)); else n.delete(keyOf(it)); setSkipped(n) }}
                style={[s.row, { alignItems: 'center', paddingVertical: 4 }]}>
                <Text style={{ flexShrink: 1, fontSize: 14, color: on ? C.ink : C.faint }}>{on ? '☑︎' : '☐'}  {it.client_name} · {it.service_name}{it.client_paid ? '' : ' (clientul n-a plătit)'}</Text>
                <Text style={{ fontSize: 14, flexShrink: 0, color: on ? C.ink : C.faint }}>{formatLei(it.share_bani)}</Text>
              </Pressable>
            )
          })}
        </View>
      ))}
      <Text style={s.label}>Cum ai trimis</Text>
      <Choice value={method} onChange={setMethod} options={[{ value: 'transfer', label: 'Transfer bancar' }, { value: 'numerar', label: 'Numerar' }]} />
      <Input label="Notă (opțional)" value={note} onChangeText={setNote} maxLength={300} placeholder="ex: plata pentru decembrie" />
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : `Marchează trimis · ${formatLei(total)}`} busy={r.busy} disabled={paying.length === 0}
        onPress={() => void r.run(async () => {
          const ids = await api.sendPayouts(
            paying.map((x) => ({ supplier_id: x.id, amount_bani: subtotal(x.id), invoice_ids: pickedOf(x.id).map((i) => i.invoice_id) })),
            method, nowRomaniaInput(), note, true)
          const mail = await api.notifyPayout(ids, 'sent')
          onDone(`Marcat trimis: ${formatLei(total)} către ${paying.map((x) => x.name).join(', ')}.${mail ? ' Mailul nu a plecat, dar furnizorul vede plata în aplicație.' : ' I-am anunțat pe mail.'}`)
        })} />
      <Muted>Se salvează ora de acum ca moment al trimiterii.</Muted>
    </Sheet>
  )
}
