import { useEffect, useState } from 'react'
import { Alert, Linking, Switch, Text, View } from 'react-native'
import { isAdminRole, useAuth } from '../../../auth/AuthProvider'
import { Choice, List, ListRow, Pill, Sheet } from '../../../components/kit'
import { Button, Card, ErrorNote, Input, Loading, Muted, Screen, SectionTitle, s } from '../../../components/ui'
import { api, type MemberRow, type Role } from '../../../lib/api'
import { biometricAvailable, biometricLabel, lockEnabled, setLockEnabled, unlock } from '../../../lib/lock'
import { useData } from '../../../lib/useData'
import { useRun } from '../../../lib/useRun'
import { C } from '../../../theme'

const ROLE: Record<string, string> = { admin: 'Administrator', furnizor: 'Furnizor', client: 'Client' }
const PRIVACY = 'https://project-x.electrofield.ro/confidentialitate'

export default function Account() {
  const { me, actor, demo, startDemo, signOut } = useAuth()
  const del = useRun()
  if (!actor || !me) return null
  const admin = isAdminRole(me.role)

  return (
    <Screen>
      {demo && (
        <Card style={{ gap: 10 }}>
          <Text style={s.strong}>Cont demo · date inventate</Text>
          <Choice value={demo} onChange={(r) => void startDemo(r)} options={[{ value: 'client', label: 'Client' }, { value: 'furnizor', label: 'Furnizor' }, { value: 'admin', label: 'Administrator' }]} />
          <Muted>Alege cum vezi aplicația. Nimic din ce modifici aici nu se salvează.</Muted>
        </Card>
      )}
      <Card style={{ gap: 4 }}>
        <Text style={[s.strong, { fontSize: 18 }]}>{me.display_name || actor.name}</Text>
        <Muted>{me.email}</Muted>
        <Muted>{ROLE[me.role] ?? ROLE.admin}</Muted>
      </Card>

      <FaceIdRow />

      {admin && <Accounts />}

      <SectionTitle>Altele</SectionTitle>
      <List>
        <ListRow first title="Politica de confidențialitate" onPress={() => void Linking.openURL(PRIVACY)} />
        <ListRow title="Ieși din cont" onPress={() =>
          Alert.alert('Ieși din cont?', 'Ca să intri din nou îți trimitem un cod pe mail.', [
            { text: 'Anulează', style: 'cancel' },
            { text: 'Ieși', style: 'destructive', onPress: () => void signOut() },
          ])} />
        {!admin && (
          <ListRow title="Șterge contul" subtitle="Ștergi accesul tău în aplicație" onPress={() =>
            Alert.alert('Ștergi contul?', 'Nu mai poți intra în aplicație cu adresa asta. Facturile și lucrările firmei rămân la administrator, cum cere legea. Nu se poate anula.', [
              { text: 'Anulează', style: 'cancel' },
              { text: 'Șterge contul', style: 'destructive', onPress: () => void del.run(async () => { await api.deleteMyAccount(); await signOut() }) },
            ])} />
        )}
      </List>
      <ErrorNote>{del.error}</ErrorNote>
    </Screen>
  )
}

function FaceIdRow() {
  const [ok, setOk] = useState(false)
  const [on, setOn] = useState(false)
  const [label, setLabel] = useState('Face ID')
  useEffect(() => {
    void (async () => {
      setOk(await biometricAvailable())
      setOn(await lockEnabled())
      setLabel(await biometricLabel())
    })()
  }, [])
  if (!ok) return null
  return (
    <Card style={[s.row, { alignItems: 'center' }]}>
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text style={s.strong}>Deschide cu {label}</Text>
        <Muted>Cere {label} când deschizi aplicația.</Muted>
      </View>
      <Switch value={on} trackColor={{ true: C.ink }} accessibilityLabel={`Deschide cu ${label}`}
        onValueChange={async (v) => { if (await unlock()) { setOn(v); void setLockEnabled(v) } }} />
    </Card>
  )
}

/** Administratorul: cine are cont în aplicație. */
function Accounts() {
  const list = useData('members_list', api.membersList)
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<MemberRow | null>(null)
  const r = useRun()
  const rows = (list.data ?? []).filter((m) => ROLE[m.role])

  return (
    <>
      <SectionTitle aside={list.data ? String(rows.length) : undefined}>Conturi</SectionTitle>
      {!list.data ? (list.error ? <ErrorNote>{list.error}</ErrorNote> : <Loading />) : (
        <List>
          {rows.map((m, i) => (
            <ListRow key={m.id} first={i === 0} title={m.client_name ?? m.supplier_name ?? m.display_name ?? m.email}
              subtitle={`${ROLE[m.role]} · ${m.email}`} onPress={() => setOpen(m)}
              right={m.has_logged_in ? undefined : <Pill kind="wait">n-a intrat</Pill>} />
          ))}
        </List>
      )}
      <Button kind="plain" title="Adaugă un cont" onPress={() => setAdding(true)} />

      <Sheet open={!!open} title={open ? open.client_name ?? open.supplier_name ?? open.email : ''} onClose={() => setOpen(null)}>
        {open && (
          <>
            <Card style={{ gap: 4 }}>
              <Text style={s.strong}>{open.email}</Text>
              <Muted>{ROLE[open.role]}{open.display_name ? ` · ${open.display_name}` : ''}</Muted>
              <Muted>{open.has_logged_in ? 'A intrat în aplicație.' : 'Nu a intrat încă.'}</Muted>
            </Card>
            <ErrorNote>{r.error}</ErrorNote>
            {open.role !== 'admin' && (
              <Button kind="plain" title="Scoate accesul" busy={r.busy} onPress={() =>
                Alert.alert('Scoți accesul?', `${open.email} nu mai poate intra. Datele firmei rămân.`, [
                  { text: 'Nu', style: 'cancel' },
                  { text: 'Scoate', style: 'destructive', onPress: () => void r.run(() => api.removeMember(open.id), () => { setOpen(null); void list.reload() }) },
                ])} />
            )}
          </>
        )}
      </Sheet>
      <AddMember open={adding} onClose={() => setAdding(false)} onDone={() => { setAdding(false); void list.reload() }} />
    </>
  )
}

function AddMember({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const clients = useData(open ? 'clients_list' : null, api.clientsList)
  const suppliers = useData(open ? 'suppliers_list' : null, api.suppliersList)
  const [role, setRole] = useState<Extract<Role, 'client' | 'furnizor'>>('client')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [pick, setPick] = useState<string | null>(null)
  const r = useRun()
  const options = role === 'client'
    ? (clients.data ?? []).map((c) => ({ id: c.id, name: c.name }))
    : (suppliers.data ?? []).filter((x) => !x.is_owner).map((x) => ({ id: x.id, name: x.name }))

  return (
    <Sheet open={open} title="Adaugă un cont" onClose={onClose}>
      <Choice value={role} onChange={(v) => { setRole(v); setPick(null) }} options={[{ value: 'client', label: 'Client' }, { value: 'furnizor', label: 'Furnizor' }]} />
      <Input label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" />
      <Input label="Nume (opțional)" value={name} onChangeText={setName} />
      <Text style={s.label}>{role === 'client' ? 'Pentru clientul' : 'Furnizorul'}</Text>
      <List>
        {options.map((o, i) => (
          <ListRow key={o.id} first={i === 0} title={o.name} onPress={() => setPick(o.id)}
            right={pick === o.id ? <Text style={{ fontWeight: '700', color: C.ink }}>✓</Text> : undefined} />
        ))}
      </List>
      <Muted>Persoana intră cu adresa de e-mail și un cod primit pe mail. Nu are nevoie de parolă.</Muted>
      <ErrorNote>{r.error}</ErrorNote>
      <Button title={r.busy ? 'Se salvează…' : 'Adaugă'} busy={r.busy} onPress={() => {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return r.setError('Scrie o adresă de e-mail validă.')
        if (!pick) return r.setError(role === 'client' ? 'Alege clientul.' : 'Alege furnizorul.')
        void r.run(() => api.addMember({ email: email.trim(), role, display_name: name.trim(), client_id: role === 'client' ? pick : null, supplier_id: role === 'furnizor' ? pick : null }),
          () => { setEmail(''); setName(''); setPick(null); onDone() })
      }} />
    </Sheet>
  )
}
