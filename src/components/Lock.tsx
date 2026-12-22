import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState, Text, View } from 'react-native'
import { lockEnabled, unlock } from '../lib/lock'
import { C } from '../theme'
import { Button } from './ui'

/** Dacă e pornit Face ID: ecran negru până treci de el (la pornire și după 5 minute în fundal). */
export function Lock({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState<boolean | null>(null)
  const away = useRef<number | null>(null)

  async function tryUnlock() {
    if (await unlock()) setLocked(false)
  }

  useEffect(() => {
    void lockEnabled().then((on) => { setLocked(on); if (on) void tryUnlock() })
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') away.current = Date.now()
      if (st === 'active' && away.current && Date.now() - away.current > 5 * 60_000) {
        away.current = null
        void lockEnabled().then((on) => { if (on) { setLocked(true); void tryUnlock() } })
      }
    })
    return () => sub.remove()
  }, [])

  if (locked === null) return null
  if (!locked) return <>{children}</>
  return (
    <View style={{ flex: 1, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 24 }}>
      <Text style={{ color: C.white, fontSize: 28, fontWeight: '700' }}>Project <Text style={{ color: C.accent }}>X</Text></Text>
      <View style={{ alignSelf: 'stretch' }}><Button title="Deblochează" onPress={() => void tryUnlock()} /></View>
    </View>
  )
}
