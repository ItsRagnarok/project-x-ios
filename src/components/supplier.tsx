import { useEffect, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { useAuth } from '../auth/AuthProvider'
import { api, type Cycle, type Payout } from '../lib/api'
import { formatDate, formatDateTime, formatLei, isFromPastMonth, monthPlan, stagePresets } from '../lib/shared'
import { useRun } from '../lib/useRun'
import { C } from '../theme'
import { Pill, Sheet } from './kit'
import { Button, ErrorNote, Input, Muted, s, tap } from './ui'

const methodLabel = (m: Payout['method']) => (m === 'numerar' ? 'Numerar' : 'Transfer bancar')

/** „Administratorul ți-a trimis X lei”: „Am primit banii” sau „Încă nu i-am primit”. */
export function IncomingPayouts({ supplierId, payouts, onChange }: { supplierId: string; payouts: Payout[]; onChange: () => void }) {
  const { me } = useAuth()
  const r = useRun()
  const [thanks, setThanks] = useState<Payout | null>(null)
  const open = payouts.filter((p) => p.status !== 'primit')
  // doar furnizorul însuși confirmă
  const canAnswer = me?.supplier_id === supplierId

  const answer = (p: Payout, received: boolean) => r.run(async () => {
    const updated = await api.respondPayout(p.id, received)
    void api.notifyPayout([p.id], 'response')
    if (received) setThanks(updated)
    onChange()
  })

  if (open.length === 0 && !thanks) return null
  return (
    <View style={{ gap: 12 }}>
      {thanks && (
        <View style={{ backgroundColor: C.white, borderRadius: 18, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' }} accessibilityRole="alert">
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontWeight: '700' }}>✓</Text></View>
          <View style={{ flexShrink: 1 }}>
            <Text style={s.strong}>Confirmat. Mulțumim!</Text>
            <Muted>Ai confirmat {formatLei(thanks.amount_bani)} la {formatDateTime(thanks.responded_at)}.</Muted>
          </View>
        </View>
      )}
      {open.map((p) => (
        <View key={p.id} style={{ backgroundColor: p.status === 'neprimit' ? C.white : '#EEF6D3', borderRadius: 24, padding: 18, gap: 10, borderWidth: p.status === 'neprimit' ? 1 : 0, borderColor: '#F3C5C0' }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: C.ink, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ color: C.accent, fontSize: 12, fontWeight: '600' }}>Plată trimisă de {p.sender_name || 'administrator'}</Text>
          </View>
          <Text style={{ fontSize: 36, fontWeight: '600', letterSpacing: -1, color: C.ink }}>{formatLei(p.amount_bani)}</Text>
          <Text style={{ fontSize: 14, color: '#4A4A46' }}>{methodLabel(p.method)} · trimis {formatDateTime(p.sent_at)}{p.note ? ` · ${p.note}` : ''}</Text>
          {p.items.length > 0 && (
            <View style={{ backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 14 }}>
              {p.items.map((it, i) => (
                <View key={i} style={[s.row, { paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.soft }]}>
                  <Muted style={{ flexShrink: 1 }}>{it.client_name} · {it.service_name}</Muted>
                  <Text style={{ flexShrink: 0, fontWeight: '600', color: C.ink }}>{formatLei(it.share_bani)}</Text>
                </View>
              ))}
            </View>
          )}
          {p.status === 'neprimit' && <Pill kind="late">Ai spus că n-ai primit · {formatDateTime(p.responded_at)}</Pill>}
          <ErrorNote>{r.error}</ErrorNote>
          {canAnswer ? (
            <View style={{ gap: 4 }}>
              <Button title={p.status === 'neprimit' ? 'I-am primit între timp' : 'Am primit banii'} busy={r.busy} onPress={() => void answer(p, true)} />
              {p.status === 'trimis' && <Button kind="plain" title="Încă nu i-am primit" disabled={r.busy} onPress={() => void answer(p, false)} />}
            </View>
          ) : <Muted>Previzualizare: aici furnizorul apasă „Am primit banii”.</Muted>}
        </View>
      ))}
    </View>
  )
}

export interface ProgressTarget { id: string; title: string; progress: number; stage: string; cycle: Cycle; serviceName: string; updatedAt?: string; done_text?: string; next_text?: string }

/** „Stadiul lucrării”: alegi stadiul (mută și procentul), scrii ce s-a făcut și ce urmează. */
export function ProgressSheet({ target, onClose, onSaved }: { target: ProgressTarget | null; onClose: () => void; onSaved: () => void }) {
  const [progress, setProgress] = useState(0)
  const [stage, setStage] = useState('')
  const [done, setDone] = useState('')
  const [next, setNext] = useState('')
  const r = useRun()

  useEffect(() => {
    if (!target) return
    // serviciu lunar actualizat ultima oară luna trecută: luna nouă pornește de la 0
    const fresh = target.cycle === 'lunar' && isFromPastMonth(target.updatedAt)
    setProgress(fresh ? 0 : target.progress)
    setStage(fresh ? 'Urmează să înceapă' : target.stage)
    setDone(target.done_text ?? '')
    setNext(target.next_text ?? '')
    r.setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id])

  const presets = stagePresets(target?.cycle, target?.serviceName ?? '')
  const plan = target?.cycle === 'lunar' ? monthPlan() : null
  const step = (d: number) => { tap(); setProgress((p) => Math.max(0, Math.min(100, p + d))) }

  return (
    <Sheet open={!!target} title="Stadiul lucrării" onClose={onClose}>
      <Muted>{target?.title}</Muted>
      {plan && <Muted>Azi e ziua {plan.day} din {plan.days}: ar trebui să fii pe la {Math.round(plan.expected)}%.</Muted>}

      <Text style={s.label}>Alege stadiul</Text>
      <View style={{ backgroundColor: C.white, borderRadius: 16, overflow: 'hidden' }}>
        {presets.map((p, i) => {
          const on = p.stage === stage
          return (
            <Pressable key={p.stage} accessibilityRole="radio" accessibilityState={{ checked: on }}
              onPress={() => { tap(); setStage(p.stage); setProgress(p.progress) }}
              style={[s.row, { padding: 14, alignItems: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: C.soft, backgroundColor: on ? '#EEF6D3' : C.white }]}>
              <View style={{ flexShrink: 1, gap: 2 }}>
                <Text style={{ fontSize: 15, fontWeight: on ? '600' : '400', color: C.ink }}>{p.stage}</Text>
                {plan && p.progress > 0 ? <Muted>până pe {formatDate(plan.dateFor(p.progress))}</Muted> : null}
              </View>
              <Text style={{ fontSize: 13, color: C.muted, fontVariant: ['tabular-nums'] }}>{p.progress}%{on ? '  ✓' : ''}</Text>
            </Pressable>
          )
        })}
      </View>

      <View style={[s.row, { alignItems: 'center' }]}>
        <Text style={s.label}>Progres: {progress >= 100 ? 'gata' : `${progress}%`}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[-5, 5].map((d) => (
            <Pressable key={d} onPress={() => step(d)} accessibilityRole="button" accessibilityLabel={d < 0 ? 'Scade 5%' : 'Crește 5%'}
              style={{ width: 44, height: 36, borderRadius: 10, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 18, fontWeight: '600', color: C.ink }}>{d < 0 ? '−' : '+'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Input label="Stadiu (îl vede și clientul)" value={stage} onChangeText={setStage} maxLength={300} placeholder="ex: Design aprobat" />
      <Field label="Ce s-a făcut" value={done} onChange={setDone} placeholder="ex: Am terminat paginile de produs" />
      <Field label="Ce urmează" value={next} onChange={setNext} placeholder="ex: Plățile online, apoi testarea" />
      <Muted>„Ce s-a făcut” și „Ce urmează” le vede administratorul (nu și clientul).</Muted>
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : 'Salvează'} busy={r.busy}
        onPress={() => void r.run(() => api.updateProgress(target!.id, progress, stage, done, next), () => { onClose(); onSaved() })} />
    </Sheet>
  )
}

/** Câmp de text pe mai multe rânduri. */
export function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput multiline value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.faint} maxLength={1000}
        accessibilityLabel={label}
        style={[s.input, { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' }]} />
    </View>
  )
}
