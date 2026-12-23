import { useEffect, useState } from 'react'
import { Alert, Pressable, Switch, Text, View } from 'react-native'
import { api, type CatalogService, type Cycle, type SupplierRow } from '../../lib/api'
import { baniToInput, formatLei, parseLeiToBani, perCycle, todayISO } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { useRun } from '../../lib/useRun'
import { C } from '../../theme'
import { Choice, DateField, List, Sheet } from '../kit'
import { Button, Card, ErrorNote, Input, Loading, Muted, s, tap } from '../ui'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const emailProps = { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false } as const

/** „40” din 1.000 / 2.500 lei (cu cel mult 2 zecimale). */
function pctOf(bani: number | null | undefined, price: number | null | undefined): string {
  if (bani == null || !price) return ''
  return String(Math.round((bani / price) * 10000) / 100).replace('.', ',')
}
function parsePct(v: string): number | null {
  const n = Number(v.trim().replace(',', '.'))
  return v.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null
}

// ---------- piese ----------
function CheckRow({ on, title, subtitle, right, first, disabled, onPress }: { on: boolean; title: string; subtitle?: string; right?: string; first?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled }} disabled={disabled} onPress={() => { tap(); onPress() }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: first ? 0 : 1, borderTopColor: C.soft, opacity: disabled ? 0.45 : 1 }}>
      <View style={{ width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : C.white, borderWidth: on ? 0 : 1.5, borderColor: '#CFCFCA' }}>
        {on ? <Text style={{ color: C.accent, fontWeight: '700', fontSize: 14 }}>✓</Text> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.strong}>{title}</Text>
        {subtitle ? <Muted>{subtitle}</Muted> : null}
      </View>
      {right ? <Text style={s.strong}>{right}</Text> : null}
    </Pressable>
  )
}

function SwitchRow({ value, onChange, title, hint }: { value: boolean; onChange: (v: boolean) => void; title: string; hint?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderRadius: 16, padding: 14 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.strong}>{title}</Text>
        {hint ? <Muted>{hint}</Muted> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.ink }} accessibilityLabel={title} />
    </View>
  )
}

/** Butoane rotunde din care alegi unul. */
function Chips({ options, value, onChange }: { options: { id: string; label: string; extra?: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.id === value
        return (
          <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tap(); onChange(o.id) }}
            style={{ minHeight: 40, justifyContent: 'center', borderRadius: 99, paddingHorizontal: 14, backgroundColor: on ? C.ink : C.white, borderWidth: 1, borderColor: on ? C.ink : C.line }}>
            <Text style={{ fontWeight: '600', color: on ? C.white : C.ink }}>{o.label}{o.extra ? <Text style={{ fontWeight: '400', color: on ? C.accent : C.muted }}>  {o.extra}</Text> : null}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
const workerOptions = (x: CatalogService) => x.shares.map((sh) => ({ id: sh.supplier_id, label: sh.supplier_name ?? '', extra: formatLei(sh.share_bani) }))
const whoWorks = (x: CatalogService) => x.shares.map((sh) => (sh.is_owner ? 'fără furnizor' : sh.supplier_name)).join(x.pick_one ? ' sau ' : ' și ')

// ---------- client nou ----------
const EMPTY = { name: '', contact_name: '', phone: '', email: '' }

/** Client nou, ca pe site: 1. datele lui; 2. serviciile, cu cât plătește și cât îți rămâne. */
export function NewClientSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (clientId: string) => void }) {
  const catalog = useData(open ? 'services_catalog' : null, api.servicesCatalog)
  const [step, setStep] = useState<1 | 2>(1)
  const [d, setD] = useState(EMPTY)
  const [invite, setInvite] = useState(true)
  const [picked, setPicked] = useState<string[]>([])
  const [workers, setWorkers] = useState<Record<string, string>>({})
  const [start, setStart] = useState(todayISO())
  const r = useRun()
  useEffect(() => {
    if (!open) return
    setStep(1); setD(EMPTY); setInvite(true); setPicked([]); setWorkers({}); setStart(todayISO()); r.setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const options = (catalog.data ?? []).filter((x) => x.active)
  const chosen = options.filter((x) => picked.includes(x.id))
  const total = (c: Cycle) => chosen.filter((x) => x.cycle === c).reduce((a, x) => a + x.price_bani, 0)
  const shareOf = (x: CatalogService) => {
    const paid = x.shares.filter((sh) => !sh.is_owner)
    if (!x.pick_one) return paid.reduce((a, sh) => a + sh.share_bani, 0)
    return paid.find((sh) => sh.supplier_id === workers[x.id])?.share_bani ?? Math.max(0, ...paid.map((sh) => sh.share_bani))
  }
  const first = chosen.reduce((a, x) => a + x.price_bani, 0)
  const payouts = chosen.reduce((a, x) => a + shareOf(x), 0)
  // firma e opțională: fără ea, clientul apare cu numele persoanei de contact
  const name = d.name.trim() || d.contact_name.trim()
  const email = d.email.trim()

  function next() {
    if (!name) return r.setError('Scrie numele firmei sau al persoanei de contact.')
    if (email && !EMAIL.test(email)) return r.setError('Adresa de e-mail nu e validă.')
    if (invite && !email) return r.setError('Pentru invitație e nevoie de adresa de e-mail.')
    r.setError(null)
    setStep(2)
  }

  async function finish() {
    const missing = chosen.find((x) => x.pick_one && !workers[x.id])
    if (missing) return r.setError(`Alege cine lucrează la „${missing.name}”.`)
    let id = ''
    let problem: [string, string] | null = null
    await r.run(async () => {
      id = await api.saveClient({ id: null, ...d, name })
      // de aici clientul există: orice problemă o spunem, dar nu-l mai adăugăm o dată
      try {
        for (const x of chosen) await api.addSubscription(id, x.id, start, undefined, x.pick_one ? workers[x.id] : null)
      } catch (e) {
        problem = ['Clientul e adăugat, dar nu toate serviciile', `${e instanceof Error ? e.message : String(e)} Verifică serviciile din pagina clientului. Invitația nu a plecat încă.`]
        return
      }
      if (invite && email) {
        try { await api.sendInvite(id) } catch (e) { problem = ['Clientul e adăugat, dar invitația nu a plecat', e instanceof Error ? e.message : String(e)] }
      }
    })
    if (!id) return
    onDone(id)
    // după ce fereastra s-a închis, altfel iPhone-ul nu mai arată mesajul
    if (problem) setTimeout(() => Alert.alert(problem![0], problem![1]), 700)
  }

  return (
    <Sheet open={open} title={step === 1 ? 'Client nou' : `Ce primește ${name}`} onClose={onClose}>
      {step === 1 ? (
        <>
          <Input label="Nume firmă (opțional)" value={d.name} onChangeText={(v) => setD({ ...d, name: v })} placeholder="ex. Cafeneaua Luna SRL" />
          <Input label="Persoană de contact" value={d.contact_name} onChangeText={(v) => setD({ ...d, contact_name: v })} />
          <Input label="Telefon" value={d.phone} onChangeText={(v) => setD({ ...d, phone: v })} keyboardType="phone-pad" />
          <Input label="E-mail pentru logare" value={d.email} onChangeText={(v) => setD({ ...d, email: v })} placeholder="nume@firma.ro" {...emailProps} />
          <SwitchRow value={invite} onChange={setInvite} title="Trimite invitația" hint="Primește un mail după ce îl adaugi. Intră doar cu un cod de 6 cifre, fără parolă." />
          <ErrorNote>{r.error}</ErrorNote>
          <Button title="Mai departe: serviciile" onPress={next} />
        </>
      ) : (
        <>
          {!catalog.data ? (catalog.error ? <ErrorNote>{catalog.error}</ErrorNote> : <Loading />) : options.length === 0 ? <Muted>Nu există încă servicii. Le adaugi din „Servicii”.</Muted> : (
            <List>
              {options.map((x, i) => {
                const on = picked.includes(x.id)
                return <CheckRow key={x.id} first={i === 0} on={on} title={x.name} subtitle={whoWorks(x)} right={`${formatLei(x.price_bani)} ${perCycle(x.cycle)}`}
                  onPress={() => setPicked(on ? picked.filter((p) => p !== x.id) : [...picked, x.id])} />
              })}
            </List>
          )}
          {chosen.filter((x) => x.pick_one).map((x) => (
            <View key={x.id} style={{ gap: 8 }}>
              <Text style={s.label}>Cine lucrează la „{x.name}”?</Text>
              <Chips options={workerOptions(x)} value={workers[x.id] ?? ''} onChange={(w) => setWorkers({ ...workers, [x.id]: w })} />
            </View>
          ))}
          <DateField label="Începe pe" value={start} onChange={setStart} />
          <Card dark style={{ gap: 10 }}>
            {total('lunar') > 0 || first === 0 ? <Sum label="Clientul plătește pe lună" value={total('lunar')} /> : null}
            {total('anual') > 0 ? <Sum label="Clientul plătește pe an" value={total('anual')} /> : null}
            {total('o_data') > 0 ? <Sum label="O singură dată" value={total('o_data')} /> : null}
            <Sum label="La furnizori (prima factură)" value={payouts} />
            <View style={{ height: 1, backgroundColor: C.darkTrack }} />
            <Sum big label="Îți rămân, prima factură" value={first - payouts} />
          </Card>
          <Muted>Prețul special pentru un client îl pui din pagina lui, la „Adaugă un serviciu”.</Muted>
          <ErrorNote>{r.error}</ErrorNote>
          <Button title={r.busy ? 'Se salvează…' : invite ? 'Adaugă și trimite invitația' : 'Adaugă clientul'} busy={r.busy} disabled={!catalog.data} onPress={() => void finish()} />
          <Button kind="plain" title="Înapoi" disabled={r.busy} onPress={() => { r.setError(null); setStep(1) }} />
        </>
      )}
    </Sheet>
  )
}
function Sum({ label, value, big }: { label: string; value: number; big?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={{ color: big ? C.white : C.darkMuted, fontSize: big ? 15 : 14, flexShrink: 1 }}>{label}</Text>
      <Text style={{ color: big ? C.accent : C.white, fontSize: big ? 22 : 15, fontWeight: '600' }}>{formatLei(value)}</Text>
    </View>
  )
}

export interface ClientDraft { id: string; name: string; contact_name: string; phone: string; email: string }
/** Datele unui client existent. */
export function EditClientSheet({ open, initial, onClose, onSaved }: { open: boolean; initial: ClientDraft; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState(initial)
  const r = useRun()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) { setD(initial); r.setError(null) } }, [open])
  return (
    <Sheet open={open} title="Editează clientul" onClose={onClose}>
      <Input label="Nume firmă" value={d.name} onChangeText={(v) => setD({ ...d, name: v })} />
      <Input label="Persoană de contact" value={d.contact_name} onChangeText={(v) => setD({ ...d, contact_name: v })} />
      <Input label="Telefon" value={d.phone} onChangeText={(v) => setD({ ...d, phone: v })} keyboardType="phone-pad" />
      <Input label="E-mail pentru logare" value={d.email} onChangeText={(v) => setD({ ...d, email: v })} {...emailProps} />
      <Muted>Clientul intră în cont cu adresa asta și un cod primit pe mail.</Muted>
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : 'Salvează'} busy={r.busy} onPress={() => {
        const name = d.name.trim() || d.contact_name.trim()
        if (!name) return r.setError('Scrie numele firmei sau al persoanei de contact.')
        if (d.email.trim() && !EMAIL.test(d.email.trim())) return r.setError('Adresa de e-mail nu e validă.')
        void r.run(() => api.saveClient({ ...d, name }), () => { onClose(); onSaved() })
      }} />
    </Sheet>
  )
}

// ---------- serviciile unui client ----------
/** Adaugă un serviciu la un client, la prețul din catalog sau la un preț special. */
export function AddSubscriptionSheet({ open, clientId, activeServiceIds, initialServiceId, onClose, onSaved }: {
  open: boolean; clientId: string; activeServiceIds: string[]; initialServiceId?: string; onClose: () => void; onSaved: () => void
}) {
  const catalog = useData(open ? 'services_catalog' : null, api.servicesCatalog)
  const [pick, setPick] = useState('')
  const [worker, setWorker] = useState('')
  const [start, setStart] = useState(todayISO())
  const [custom, setCustom] = useState(false)
  const [price, setPrice] = useState('')
  const [share, setShare] = useState('')
  const [firstShare, setFirstShare] = useState('')
  const r = useRun()
  useEffect(() => {
    if (!open) return
    setPick(initialServiceId ?? ''); setWorker(''); setStart(todayISO()); setCustom(false); setPrice(''); setShare(''); setFirstShare(''); r.setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  // cele lunare/anuale pe care le are deja nu se pot dubla; cele „o dată” da (încă o tranșă)
  const has = (x: CatalogService) => activeServiceIds.includes(x.id)
  const blocked = (x: CatalogService) => has(x) && x.cycle !== 'o_data'
  const options = (catalog.data ?? []).filter((x) => x.active)
  const chosen = options.find((x) => x.id === pick && !blocked(x))
  // la mai mulți furnizori care lucrează împreună, împărțirea se schimbă doar din catalog
  const oneWorker = !!chosen && (chosen.pick_one || chosen.shares.length <= 1)
  const billing = chosen?.cycle === 'lunar' ? `Se facturează pe ${Number(start.slice(8, 10))} ale fiecărei luni.` : chosen?.cycle === 'anual' ? 'Se facturează o dată pe an, la data asta.' : chosen ? 'Se facturează o singură dată.' : ''

  function save() {
    if (!chosen) return r.setError('Alege serviciul.')
    if (chosen.pick_one && !worker) return r.setError('Alege cine lucrează la acest client.')
    let terms: Parameters<typeof api.addSubscription>[3]
    if (custom) {
      const read = (v: string) => (v.trim() ? parseLeiToBani(v) : null)
      const all = oneWorker ? [price, share, chosen.cycle === 'o_data' ? '' : firstShare] : [price, '', '']
      if (all.some((v) => v.trim() && read(v) == null)) return r.setError('O sumă nu e un număr valid (ex: 2500 sau 2500,50).')
      terms = { price_bani: read(all[0]), share_bani: read(all[1]), first_share_bani: read(all[2]) }
    }
    void r.run(() => api.addSubscription(clientId, chosen.id, start, terms, chosen.pick_one ? worker : null), () => { onClose(); onSaved() })
  }

  return (
    <Sheet open={open} title="Adaugă un serviciu" onClose={onClose}>
      {!catalog.data ? (catalog.error ? <ErrorNote>{catalog.error}</ErrorNote> : <Loading />) : (
        <List>
          {options.map((x, i) => (
            <CheckRow key={x.id} first={i === 0} on={pick === x.id && !blocked(x)} disabled={blocked(x)} title={x.name}
              subtitle={`${whoWorks(x)}${blocked(x) ? ' · are deja' : has(x) ? ' · încă o tranșă' : ''}`}
              right={`${formatLei(x.price_bani)} ${perCycle(x.cycle)}`} onPress={() => { setPick(x.id); setWorker('') }} />
          ))}
        </List>
      )}
      {chosen?.pick_one && (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Cine lucrează la acest client</Text>
          <Chips options={workerOptions(chosen)} value={worker} onChange={setWorker} />
        </View>
      )}
      <DateField label="Data de început" value={start} onChange={setStart} />
      <Muted>{billing ? `${billing} ` : ''}Facturile se emit doar de azi încolo, nu pentru lunile trecute.</Muted>
      <SwitchRow value={custom} onChange={setCustom} title="Preț special pentru clientul ăsta" />
      {custom && (
        <>
          <Input label="Cât plătește clientul (lei)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder={chosen ? baniToInput(chosen.price_bani) : ''} />
          {oneWorker && <Input label="Partea furnizorului (lei)" value={share} onChangeText={setShare} keyboardType="decimal-pad"
            placeholder={baniToInput(chosen?.pick_one ? chosen.shares.find((x) => x.supplier_id === worker)?.share_bani : chosen?.share_bani)} />}
          {oneWorker && chosen.cycle !== 'o_data' && <Input label="Partea furnizorului doar pe prima factură (lei)" value={firstShare} onChangeText={setFirstShare} keyboardType="decimal-pad" placeholder="lasă gol dacă e la fel" />}
          <Muted>Câmpurile goale iau valoarea din catalog.</Muted>
        </>
      )}
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : 'Adaugă serviciul'} busy={r.busy} disabled={!catalog.data} onPress={save} />
    </Sheet>
  )
}

/** Oprește un serviciu: după ultima zi nu se mai emit facturi. */
export function EndSubscriptionSheet({ sub, onClose, onSaved }: { sub: { id: string; name: string } | null; onClose: () => void; onSaved: () => void }) {
  const [end, setEnd] = useState(todayISO())
  const r = useRun()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (sub) { setEnd(todayISO()); r.setError(null) } }, [sub?.id])
  return (
    <Sheet open={!!sub} title="Oprește serviciul" onClose={onClose}>
      <Text style={s.strong}>{sub?.name}</Text>
      <DateField label="Ultima zi" value={end} onChange={setEnd} />
      <Muted>După data asta nu se mai emit facturi. Facturile deja emise rămân.</Muted>
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : 'Oprește serviciul'} busy={r.busy} onPress={() => void r.run(() => api.endSubscription(sub!.id, end), () => { onClose(); onSaved() })} />
    </Sheet>
  )
}

// ---------- catalogul de servicii ----------
interface Row { supplier_id: string; amount: string; pct: string; /** suma exactă, ca trecerea lei ↔ procente să nu rotunjească */ exact?: number | null }
const NEW_ROW: Row = { supplier_id: '', amount: '', pct: '' }

/** Serviciu nou sau editat: prețul, cine lucrează și cât primește fiecare. `service` null = serviciu nou. */
export function ServiceSheet({ open, service, onClose, onSaved }: { open: boolean; service: CatalogService | null; onClose: () => void; onSaved: () => void }) {
  const suppliers = useData(open ? 'suppliers_list' : null, api.suppliersList)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cycle, setCycle] = useState<Cycle>('lunar')
  const [active, setActive] = useState(true)
  const [price, setPrice] = useState('')
  const [rows, setRows] = useState<Row[]>([NEW_ROW])
  const [pick, setPick] = useState(false)
  const [mode, setMode] = useState<'lei' | 'pct'>('lei')
  const r = useRun()
  useEffect(() => {
    if (!open) return
    setName(service?.name ?? ''); setDescription(service?.description ?? ''); setCycle(service?.cycle ?? 'lunar'); setActive(service?.active ?? true)
    setPrice(baniToInput(service?.price_bani)); setPick(service?.pick_one ?? false); setMode('lei'); r.setError(null)
    setRows(service?.shares.length ? service.shares.map((x) => ({ supplier_id: x.supplier_id, amount: baniToInput(x.share_bani), pct: pctOf(x.share_bani, service.price_bani) })) : [NEW_ROW])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const all = suppliers.data ?? []
  const isOwner = (id: string) => all.find((x) => x.id === id)?.is_owner ?? false
  const priceBani = parseLeiToBani(price)
  const onlyOwner = rows.length === 1 && isOwner(rows[0].supplier_id)
  const baniOf = (x: Row) => {
    if (onlyOwner) return priceBani
    if (mode === 'lei') return parseLeiToBani(x.amount)
    if (x.exact != null) return x.exact
    const p = parsePct(x.pct)
    return p == null || priceBani == null ? null : Math.round((priceBani * p) / 100)
  }
  const parsed = rows.map((x) => ({ ...x, bani: baniOf(x) }))
  const pickOne = pick && rows.length > 1
  const toSuppliers = parsed.map((x) => (isOwner(x.supplier_id) ? 0 : x.bani ?? 0))
  // la „lucrează unul dintre ei” contează o singură parte (cea mai mare), nu suma lor
  const paidOut = pickOne ? Math.max(0, ...toSuppliers) : toSuppliers.reduce((a, x) => a + x, 0)
  const keep = priceBani != null ? priceBani - paidOut : null
  const setRow = (i: number, patch: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const switchMode = (m: 'lei' | 'pct') => {
    if (m === mode) return
    setRows(parsed.map((x) => ({ supplier_id: x.supplier_id, amount: x.bani != null ? baniToInput(x.bani) : x.amount, pct: x.bani != null ? pctOf(x.bani, priceBani) : x.pct, exact: x.bani })))
    setMode(m)
  }

  function save() {
    if (!name.trim()) return r.setError('Scrie numele serviciului.')
    if (priceBani == null) return r.setError('Prețul nu e un număr valid (ex: 350 sau 350,50).')
    if (parsed.some((x) => !x.supplier_id)) return r.setError('Alege furnizorul.')
    if (new Set(parsed.map((x) => x.supplier_id)).size !== parsed.length) return r.setError('Același furnizor apare de două ori.')
    if (parsed.some((x) => x.bani == null)) return r.setError(mode === 'pct' ? 'Un procent nu e valid (între 0 și 100).' : 'Suma furnizorului nu e un număr valid.')
    if (paidOut > priceBani) return r.setError('Plățile către furnizori depășesc prețul.')
    const shares = parsed.map((x) => ({ supplier_id: x.supplier_id, share_bani: x.bani as number }))
    void r.run(() => api.saveService({ id: service?.id ?? null, name, description, price_bani: priceBani, cycle, active, shares, pick_one: pickOne }), () => { onClose(); onSaved() })
  }

  return (
    <Sheet open={open} title={service ? 'Editează serviciul' : 'Serviciu nou'} onClose={onClose}>
      <Input label="Nume serviciu" value={name} onChangeText={setName} />
      <Input label="Descriere scurtă" value={description} onChangeText={setDescription} />
      <Muted>Clienții văd descrierea. Nu scrie numele furnizorilor sau ale altor clienți.</Muted>
      <Choice value={cycle} onChange={setCycle} options={[{ value: 'lunar', label: 'Lunar' }, { value: 'o_data', label: 'O dată' }, { value: 'anual', label: 'Anual' }]} />
      <Input label={`Prețul pentru client (lei ${perCycle(cycle)})`} value={price} keyboardType="decimal-pad" placeholder="2500"
        onChangeText={(v) => { setPrice(v); if (mode === 'pct') setRows(rows.map((x) => ({ ...x, exact: null }))) }} />

      <Text style={s.label}>Cine lucrează și cât primește</Text>
      {!onlyOwner && <Choice value={mode} onChange={switchMode} options={[{ value: 'lei', label: 'În lei' }, { value: 'pct', label: 'În procente' }]} />}
      {!suppliers.data && (suppliers.error ? <ErrorNote>{suppliers.error}</ErrorNote> : <Loading />)}
      {suppliers.data && rows.map((x, i) => {
        const bani = parsed[i].bani
        return (
          <View key={i} style={{ backgroundColor: C.soft, borderRadius: 18, padding: 14, gap: 12 }}>
            <Chips value={x.supplier_id} onChange={(id) => setRow(i, { supplier_id: id })}
              options={all.map((o: SupplierRow) => ({ id: o.id, label: o.is_owner ? 'Fără furnizor' : o.name }))} />
            {onlyOwner ? <Muted>Rămâne tot la tine.</Muted> : (
              <Input label={mode === 'pct' ? 'Procent din preț (%)' : 'Primește (lei)'} value={mode === 'pct' ? x.pct : x.amount} keyboardType="decimal-pad"
                onChangeText={(v) => setRow(i, mode === 'pct' ? { pct: v, exact: null } : { amount: v })} />
            )}
            {!onlyOwner && bani != null && priceBani ? <Muted>{mode === 'pct' ? `= ${formatLei(bani)} ${perCycle(cycle)}` : `= ${pctOf(bani, priceBani)}% din preț`}</Muted> : null}
            {rows.length > 1 && <Text accessibilityRole="button" onPress={() => { tap(); setRows(rows.filter((_, j) => j !== i)) }} style={{ color: C.lateText, fontWeight: '500' }}>Scoate furnizorul</Text>}
          </View>
        )
      })}
      <Button kind="plain" title="Încă un furnizor" onPress={() => setRows([...rows, NEW_ROW])} />
      {rows.length > 1 && <SwitchRow value={pick} onChange={setPick} title="Lucrează unul dintre ei" hint="Îl alegi la fiecare client. Altfel lucrează toți și fiecare își ia partea." />}
      {keep != null && (
        <View style={[s.row, { alignItems: 'center', backgroundColor: keep < 0 ? C.lateBg : '#EEF6D3', borderRadius: 16, padding: 14 }]}>
          <Text style={s.strong}>Îți rămân</Text>
          <Text style={{ fontSize: 20, fontWeight: '600', color: keep < 0 ? C.lateText : C.ink }}>{formatLei(keep)}</Text>
        </View>
      )}
      <SwitchRow value={active} onChange={setActive} title="Se oferă tuturor clienților" hint="Oprește la pachetele făcute pentru un singur client. Cine îl are deja îl păstrează." />
      <Muted>Facturile deja emise rămân cum au fost. Prețul nou se aplică de la următoarea facturare.</Muted>
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : service ? 'Salvează' : 'Adaugă serviciul'} busy={r.busy} disabled={!suppliers.data} onPress={save} />
    </Sheet>
  )
}

/** Furnizor nou sau editat. `supplier` null = furnizor nou. */
export function SupplierSheet({ open, supplier, onClose, onSaved }: { open: boolean; supplier: SupplierRow | null; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState({ name: '', specialty: '', phone: '', email: '' })
  const r = useRun()
  useEffect(() => {
    if (open) { setD({ name: supplier?.name ?? '', specialty: supplier?.specialty ?? '', phone: supplier?.phone ?? '', email: supplier?.email ?? '' }); r.setError(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return (
    <Sheet open={open} title={supplier ? 'Editează furnizorul' : 'Furnizor nou'} onClose={onClose}>
      <Input label="Nume" value={d.name} onChangeText={(v) => setD({ ...d, name: v })} />
      <Input label="Ce face" value={d.specialty} onChangeText={(v) => setD({ ...d, specialty: v })} placeholder="ex. Web și SEO" />
      <Input label="Telefon" value={d.phone} onChangeText={(v) => setD({ ...d, phone: v })} keyboardType="phone-pad" />
      <Input label="E-mail pentru logare" value={d.email} onChangeText={(v) => setD({ ...d, email: v })} {...emailProps} />
      <Muted>Cu adresa asta intră în aplicație. Lasă gol dacă nu vrei să aibă cont încă.</Muted>
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : supplier ? 'Salvează' : 'Adaugă furnizorul'} busy={r.busy} onPress={() => {
        if (!d.name.trim()) return r.setError('Scrie numele furnizorului.')
        if (d.email.trim() && !EMAIL.test(d.email.trim())) return r.setError('Adresa de e-mail nu e validă.')
        void r.run(() => api.saveSupplier({ id: supplier?.id ?? null, ...d, is_owner: supplier?.is_owner ?? false }), () => { onClose(); onSaved() })
      }} />
    </Sheet>
  )
}
