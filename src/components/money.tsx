import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { Alert, Image, Pressable, Text, View } from 'react-native'
import { api, type Invoice } from '../lib/api'
import { dayInRomania, formatDate, formatDateTime, formatLei, todayISO } from '../lib/shared'
import { useRun } from '../lib/useRun'
import { C } from '../theme'
import { DateField, Pill, Sheet } from './kit'
import { Button, ErrorNote, Input, Muted, s, tap } from './ui'

/** Deschide un fișier privat (factura PDF, dovada plății) cu un link valabil 10 minute. */
async function openDocument(path: string) {
  try {
    await WebBrowser.openBrowserAsync(await api.documentUrl(path))
  } catch (e) {
    Alert.alert('Fișierul nu poate fi deschis', e instanceof Error ? e.message : String(e))
  }
}

export function StatusPill({ status }: { status: Invoice['status'] }) {
  if (status === 'platita') return <Pill kind="wait">plătită</Pill>
  if (status === 'de_plata') return <Pill kind="info">de plată</Pill>
  return <Pill kind="late">restantă</Pill>
}

/** O factură, cu butoanele potrivite pentru client sau pentru administrator. */
export function InvoiceCard({ inv, mode, clientId, onChange }: { inv: Invoice; mode: 'client' | 'admin'; clientId: string; onChange: () => void }) {
  const late = inv.status === 'restanta'
  return (
    <View style={{ backgroundColor: late ? '#FFF6F5' : C.white, borderRadius: 20, padding: 16, gap: 12, borderWidth: late ? 1 : 0, borderColor: '#F3C5C0' }}>
      <View style={[s.row, { alignItems: 'flex-start' }]}>
        <View style={{ flexShrink: 1, gap: 2 }}>
          <Text style={s.strong}>{inv.service_name}</Text>
          <Text style={{ fontSize: 13, color: late ? C.lateText : C.muted }}>
            {inv.status === 'platita' && `Plătită pe ${formatDate(inv.paid_at)}`}
            {inv.status === 'de_plata' && `Scadentă pe ${formatDate(inv.due_date)}`}
            {late && `Restantă din ${formatDate(inv.due_date)} · ${inv.days_late} ${inv.days_late === 1 ? 'zi' : 'zile'}`}
          </Text>
          <Text style={{ fontSize: 12, color: C.faint }}>{inv.number} · emisă {formatDate(inv.issue_date)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={s.strong}>{formatLei(inv.amount_bani)}</Text>
          <StatusPill status={inv.status} />
        </View>
      </View>

      {inv.file_path ? <Button kind="plain" title="Deschide factura (PDF)" onPress={() => void openDocument(inv.file_path!)} /> : null}

      {mode === 'client' && inv.status !== 'platita' && (inv.client_paid_at ? (
        <View style={{ backgroundColor: '#F1EDFF', borderRadius: 14, padding: 12, gap: 2 }}>
          <Text style={s.strong}>Ai anunțat plata pe {formatDateTime(inv.client_paid_at)}</Text>
          <Muted>{inv.client_paid_code ? `Cod: ${inv.client_paid_code}` : 'Cu dovadă atașată'} · așteaptă confirmarea</Muted>
        </View>
      ) : <ReportPayment inv={inv} clientId={clientId} onDone={onChange} />)}
      {mode === 'client' && late && <DelayReason inv={inv} onSaved={onChange} />}

      {mode === 'admin' && inv.status !== 'platita' && inv.client_paid_at && <PaymentClaim inv={inv} onDone={onChange} />}
      {mode === 'admin' && late && (
        <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 12, gap: 2 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: C.muted }}>Motivul clientului</Text>
          <Text style={{ fontSize: 14, color: inv.delay_reason ? C.ink : C.muted }}>{inv.delay_reason ? `„${inv.delay_reason}”` : 'N-a scris încă nimic.'}</Text>
        </View>
      )}
      {mode === 'admin' && inv.status !== 'platita' && <MarkPaid inv={inv} onDone={onChange} />}
      {mode === 'admin' && <UploadInvoice inv={inv} clientId={clientId} onDone={onChange} />}
      {mode === 'admin' && inv.status === 'platita' && <UnmarkPaid inv={inv} onDone={onChange} />}
    </View>
  )
}

/** Clientul: „Am plătit”, cu codul tranzacției și/sau o poză cu dovada. */
function ReportPayment({ inv, clientId, onDone }: { inv: Invoice; clientId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null)
  const r = useRun()

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 })
    if (!res.canceled) setPhoto(res.assets[0])
  }

  return (
    <>
      <Button title="Am plătit" onPress={() => { setOpen(true); setCode(''); setPhoto(null); r.setError(null) }} />
      <Sheet open={open} title="Ai plătit factura?" onClose={() => setOpen(false)}>
        <View style={[s.row, { backgroundColor: C.white, borderRadius: 14, padding: 14 }]}>
          <Muted style={{ flexShrink: 1 }}>{inv.service_name} · {inv.number}</Muted>
          <Text style={s.strong}>{formatLei(inv.amount_bani)}</Text>
        </View>
        <Input label="Codul tranzacției" value={code} onChangeText={setCode} maxLength={120} placeholder="ex. OP 4521 sau referința plății" autoCapitalize="characters" />
        <Muted>Îl găsești în aplicația băncii, la detaliile plății.</Muted>
        <Text style={s.label}>Dovada plății (opțional)</Text>
        {photo ? (
          <Pressable onPress={() => void pick()} accessibilityLabel="Schimbă poza">
            <Image source={{ uri: photo.uri }} style={{ width: '100%', height: 220, borderRadius: 14, backgroundColor: C.soft }} resizeMode="contain" />
          </Pressable>
        ) : <Button kind="plain" title="Alege o poză cu plata" onPress={() => void pick()} />}
        <Muted>Administratorul verifică plata și o confirmă. Până atunci factura rămâne „de plată”.</Muted>
        <ErrorNote>{r.error}</ErrorNote>
        <Button title={r.busy ? 'Se trimite…' : 'Trimite'} busy={r.busy} onPress={() => {
          if (!code.trim() && !photo) return r.setError('Scrie codul tranzacției sau atașează dovada plății.')
          void r.run(async () => {
            const type = photo?.mimeType ?? 'image/jpeg'
            const proof = photo ? await api.uploadDocument(`${clientId}/${inv.id}/dovada-${Date.now()}.${type.split('/')[1] ?? 'jpg'}`, photo.uri, type) : null
            await api.reportPayment(inv.id, code.trim(), proof)
          }, () => { setOpen(false); onDone() })
        }} />
      </Sheet>
    </>
  )
}

function DelayReason({ inv, onSaved }: { inv: Invoice; onSaved: () => void }) {
  const [editing, setEditing] = useState(!inv.delay_reason)
  const [text, setText] = useState(inv.delay_reason ?? '')
  const r = useRun()
  if (!editing) return (
    <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 12, gap: 4 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: C.muted }}>Motivul tău</Text>
      <Text style={{ fontSize: 14, color: C.ink }}>„{inv.delay_reason}”</Text>
      <Pressable onPress={() => { tap(); setEditing(true) }} hitSlop={8}><Text style={{ fontSize: 14, fontWeight: '500', textDecorationLine: 'underline', color: C.ink }}>Modifică</Text></Pressable>
    </View>
  )
  return (
    <View style={{ gap: 8 }}>
      <Input label="De ce întârzie plata?" value={text} onChangeText={setText} maxLength={500} placeholder="ex: plătesc pe 15" />
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se trimite…' : 'Trimite motivul'} busy={r.busy} onPress={() => {
        if (!text.trim()) return r.setError('Scrie pe scurt de ce întârzie plata.')
        void r.run(() => api.setDelayReason(inv.id, text), () => { setEditing(false); onSaved() })
      }} />
    </View>
  )
}

/** Administratorul: clientul a anunțat plata → „Confirmă plata” sau „N-a ajuns”. */
function PaymentClaim({ inv, onDone }: { inv: Invoice; onDone: () => void }) {
  const r = useRun()
  const day = dayInRomania(inv.client_paid_at!)
  return (
    <View style={{ backgroundColor: '#F1EDFF', borderRadius: 14, padding: 12, gap: 8, borderWidth: 2, borderColor: C.ask }}>
      <Text style={s.strong}>Clientul a anunțat plata · {formatDateTime(inv.client_paid_at)}</Text>
      {inv.client_paid_code ? <Text style={{ color: C.ink }}>Cod tranzacție: <Text style={{ fontWeight: '700' }}>{inv.client_paid_code}</Text></Text> : null}
      {inv.client_paid_proof ? <Button kind="plain" title="Vezi dovada" onPress={() => void openDocument(inv.client_paid_proof!)} /> : null}
      <ErrorNote>{r.error}</ErrorNote>
      <Button title="Confirmă plata" busy={r.busy} onPress={() => void r.run(() => api.markPaid(inv.id, day > todayISO() ? todayISO() : day), onDone)} />
      <Button kind="plain" title="N-a ajuns" disabled={r.busy} onPress={() => void r.run(() => api.clearClientPayment(inv.id), onDone)} />
    </View>
  )
}

/** Administratorul: „Marchează plătită” cu data plății (azi, ieri sau altă zi). */
function MarkPaid({ inv, onDone }: { inv: Invoice; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(todayISO())
  const r = useRun()
  const yesterday = dayInRomania(new Date(Date.now() - 86_400_000))
  return (
    <>
      <Button title="Marchează plătită" onPress={() => { setOpen(true); setDate(todayISO()); r.setError(null) }} />
      <Sheet open={open} title="Marchează factura plătită" onClose={() => setOpen(false)}>
        <View style={[s.row, { backgroundColor: C.white, borderRadius: 14, padding: 14 }]}>
          <Muted style={{ flexShrink: 1 }}>{inv.service_name} · {inv.number}</Muted>
          <Text style={s.strong}>{formatLei(inv.amount_bani)}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[{ d: todayISO(), l: 'Azi' }, { d: yesterday, l: 'Ieri' }].map((x) => (
            <Pressable key={x.l} onPress={() => { tap(); setDate(x.d) }} accessibilityRole="button" accessibilityState={{ selected: date === x.d }}
              style={{ flex: 1, padding: 12, borderRadius: 12, alignItems: 'center', backgroundColor: date === x.d ? C.ink : C.white }}>
              <Text style={{ fontWeight: '600', color: date === x.d ? C.white : C.ink }}>{x.l}</Text>
            </Pressable>
          ))}
        </View>
        <DateField label="Data plății" value={date} onChange={setDate} />
        <Muted>Contează la „Total încasat” în luna acestei date.</Muted>
        <ErrorNote>{r.error}</ErrorNote>
        <Button title={r.busy ? 'Se salvează…' : `Confirm plata de ${formatLei(inv.amount_bani)}`} busy={r.busy} onPress={() => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayISO()) return r.setError('Scrie o dată validă, cel mult azi.')
          void r.run(() => api.markPaid(inv.id, date), () => { setOpen(false); onDone() })
        }} />
      </Sheet>
    </>
  )
}

/** Administratorul pune factura (PDF sau poză) din „Fișiere”; clientul o poate deschide. */
function UploadInvoice({ inv, clientId, onDone }: { inv: Invoice; clientId: string; onDone: () => void }) {
  const r = useRun()
  async function pick() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true })
    if (res.canceled) return
    const f = res.assets[0]
    const ext = (f.name.match(/\.([a-z0-9]{1,5})$/i)?.[1] ?? 'pdf').toLowerCase()
    const path = await api.uploadDocument(`${clientId}/${inv.id}/factura-${Date.now()}.${ext}`, f.uri, f.mimeType ?? 'application/pdf')
    await api.setInvoiceFile(inv.id, path, f.name)
    onDone()
  }
  return (
    <>
      <ErrorNote>{r.error}</ErrorNote>
      <Button kind="plain" title={inv.file_path ? 'Înlocuiește factura' : 'Încarcă factura (PDF)'} busy={r.busy} onPress={() => void r.run(pick)} />
    </>
  )
}

function UnmarkPaid({ inv, onDone }: { inv: Invoice; onDone: () => void }) {
  const r = useRun()
  return (
    <>
      <ErrorNote>{r.error}</ErrorNote>
      <Pressable hitSlop={8} onPress={() => Alert.alert('Anulezi plata?', `${inv.number} redevine neplătită.`, [
        { text: 'Nu', style: 'cancel' },
        { text: 'Da, anulează', style: 'destructive', onPress: () => void r.run(() => api.unmarkPaid(inv.id), onDone) },
      ])}>
        <Text style={{ fontSize: 13, color: C.muted, textDecorationLine: 'underline' }}>Anulează plata</Text>
      </Pressable>
    </>
  )
}
