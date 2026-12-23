import { router } from 'expo-router'
import { useState } from 'react'
import { Text, TextInput, View } from 'react-native'
import { api } from '../../lib/api'
import { formatDate, formatLei } from '../../lib/shared'
import { useData } from '../../lib/useData'
import { C } from '../../theme'
import { List, ListRow, Pill } from '../kit'
import { NewClientSheet } from './forms'
import { Button, Card, ErrorNote, Loading, Muted, Screen, SectionTitle, s } from '../ui'

/** Administratorul: toți clienții. Restanțele sus, apoi restul în ordine alfabetică. */
export function AdminClients() {
  const list = useData('clients_list', api.clientsList)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const rows = list.data
  if (!rows) return <Screen><ErrorNote>{list.error}</ErrorNote>{!list.error && <Loading />}</Screen>

  const needle = q.trim().toLowerCase()
  const shown = rows.filter((c) => !needle || `${c.name} ${c.contact_name}`.toLowerCase().includes(needle))
  const late = shown.filter((c) => c.overdue_bani > 0)
  const rest = shown.filter((c) => c.overdue_bani <= 0).sort((a, b) => a.name.localeCompare(b.name, 'ro'))
  const open = (id: string) => router.push({ pathname: '/client/[id]', params: { id } })
  const monthly = rows.reduce((a, c) => a + c.monthly_bani, 0)

  return (
    <Screen onRefresh={() => void list.refresh()} refreshing={list.refreshing}>
      <Button title="Client nou" onPress={() => setAdding(true)} />
      <TextInput value={q} onChangeText={setQ} placeholder="Caută client" placeholderTextColor={C.faint} clearButtonMode="while-editing"
        accessibilityLabel="Caută client" style={[s.input, { backgroundColor: C.white }]} />
      {!needle && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1, gap: 4 }}><Muted>Clienți</Muted><Text style={{ fontSize: 26, fontWeight: '600', color: C.ink }}>{rows.length}</Text></Card>
          <Card style={{ flex: 1, gap: 4 }}><Muted>Pe lună</Muted><Text style={{ fontSize: 20, fontWeight: '600', color: C.ink }}>{formatLei(monthly)}</Text></Card>
        </View>
      )}
      {late.length > 0 && (
        <>
          <SectionTitle aside={formatLei(late.reduce((a, c) => a + c.overdue_bani, 0))}>Restanțe</SectionTitle>
          <List>
            {late.map((c, i) => (
              <ListRow key={c.id} first={i === 0} title={c.name} onPress={() => open(c.id)}
                subtitle={`${c.days_late ?? 0} ${c.days_late === 1 ? 'zi' : 'zile'} întârziere${c.has_reason ? ' · a scris motivul' : ''}`}
                right={<Text style={{ fontWeight: '600', color: C.lateText }}>{formatLei(c.overdue_bani)}</Text>} />
            ))}
          </List>
        </>
      )}
      <SectionTitle aside={String(rest.length)}>{late.length ? 'La zi' : 'Toți clienții'}</SectionTitle>
      {rest.length === 0 && <Card><Muted>{needle ? 'Niciun client găsit.' : 'Niciun client încă.'}</Muted></Card>}
      {rest.length > 0 && (
        <List>
          {rest.map((c, i) => (
            <ListRow key={c.id} first={i === 0} title={c.name} onPress={() => open(c.id)}
              subtitle={`${c.services} ${c.services === 1 ? 'serviciu' : 'servicii'}${c.next_billing ? ` · factură ${formatDate(c.next_billing)}` : ''}`}
              right={!c.has_logged_in && c.invited_at ? <Pill kind="wait">invitat</Pill> : <Text style={s.strong}>{formatLei(c.monthly_bani)}</Text>} />
          ))}
        </List>
      )}
      <NewClientSheet open={adding} onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); void list.reload(); open(id) }} />
    </Screen>
  )
}
