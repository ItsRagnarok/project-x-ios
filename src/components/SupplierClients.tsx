import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { api } from '../lib/api'
import { formatDate, formatLei, perCycle, relativeAgo } from '../lib/shared'
import { useData } from '../lib/useData'
import { C } from '../theme'
import { Bar } from './kit'
import { ProgressSheet, type ProgressTarget } from './supplier'
import { Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s, tap } from './ui'

/** Clienții furnizorului, cu fiecare lucrare: apeși pe ea și actualizezi stadiul. */
export function SupplierClients({ supplierId }: { supplierId: string }) {
  const view = useData(`supplier_view:${supplierId}`, () => api.supplierView(supplierId))
  const notes = useData('work_notes:all', () => api.workNotes(null))
  const [editing, setEditing] = useState<ProgressTarget | null>(null)
  const v = view.data
  if (!v) return <Screen><ErrorNote>{view.error}</ErrorNote>{!view.error && <Loading />}</Screen>

  // pe client: numele, apoi lucrările lui
  const groups = new Map<string, { name: string; rows: typeof v.rows }>()
  for (const r of v.rows) {
    const g = groups.get(r.client_id) ?? { name: r.client_name, rows: [] }
    g.rows.push(r)
    groups.set(r.client_id, g)
  }

  return (
    <Screen onRefresh={() => { void view.refresh(); void notes.reload() }} refreshing={view.refreshing}>
      {groups.size === 0 && <Card><Muted>Niciun client încă.</Muted></Card>}
      {[...groups.entries()].map(([id, g]) => (
        <View key={id} style={{ gap: 8 }}>
          <SectionTitle aside={`${g.rows.length} ${g.rows.length === 1 ? 'serviciu' : 'servicii'}`}>{g.name}</SectionTitle>
          {g.rows.map((r) => {
            const n = notes.data?.[r.subscription_id]
            return (
              <Pressable key={r.subscription_id} accessibilityRole="button" accessibilityHint="Actualizează stadiul lucrării"
                onPress={() => {
                  tap()
                  setEditing({ id: r.subscription_id, title: `${r.client_name} · ${r.service_name}`, progress: r.progress, stage: r.stage, cycle: r.cycle, serviceName: r.service_name, updatedAt: r.progress_updated_at, done_text: n?.done_text, next_text: n?.next_text })
                }}
                style={({ pressed }) => [{ backgroundColor: C.white, borderRadius: 20, padding: 16, gap: 10 }, pressed && { opacity: 0.85 }]}>
                <View style={s.row}>
                  <Text style={[s.strong, { flexShrink: 1 }]}>{r.service_name}</Text>
                  <Text style={s.strong}>{formatLei(r.share_bani)}<Text style={{ fontSize: 12, fontWeight: '400', color: C.muted }}> {perCycle(r.cycle)}</Text></Text>
                </View>
                {r.partners ? <Muted>Lucrezi cu {r.partners}</Muted> : null}
                <View style={[s.row, { alignItems: 'center' }]}>
                  <Muted style={{ flexShrink: 1 }}>{r.stage || 'Urmează să înceapă'}</Muted>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: C.ink }}>{r.progress >= 100 ? 'gata' : `${r.progress}%`}</Text>
                </View>
                <Bar value={r.progress} />
                <View style={s.row}>
                  <Muted>Actualizat {relativeAgo(r.progress_updated_at)}</Muted>
                  <Muted>Facturare: <Text style={{ color: C.ink, fontWeight: '600' }}>{r.next_billing ? formatDate(r.next_billing) : r.cycle === 'o_data' ? 'facturat' : '—'}</Text></Muted>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink }}>Actualizează stadiul ›</Text>
              </Pressable>
            )
          })}
        </View>
      ))}
      <ProgressSheet target={editing} onClose={() => setEditing(null)} onSaved={() => { void view.reload(); void notes.reload() }} />
    </Screen>
  )
}
