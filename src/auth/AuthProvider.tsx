import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { api, type Me } from '../lib/api'
import { restoreDemo, setDemo, type DemoRole } from '../lib/demo'
import { forgetPush } from '../lib/push'
import { supabase } from '../lib/supabase'
import { clearDataCache } from '../lib/useData'

/** Cine folosește aplicația. */
export interface Actor {
  role: Me['role']
  client_id: string | null
  supplier_id: string | null
  name: string
  email: string
}

interface AuthState {
  session: Session | null
  me: Me | null
  actor: Actor | null
  /** Contul demo (date inventate, fără server); null = cont real. */
  demo: DemoRole | null
  startDemo: (r: DemoRole) => Promise<void>
  loading: boolean
  error: string | null
  signOut: () => Promise<void>
  refreshMe: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

/** Ca pe site: rămâi logat 7 zile de la ultima logare cu cod. */
const SESSION_DAYS = 7
const ROLES: string[] = ['admin', 'furnizor', 'client']
const LOGIN_AT = 'px-login-at'
const ME_KEY = 'px-me'

async function readLoginAt(): Promise<number | null> {
  const v = Number(await AsyncStorage.getItem(LOGIN_AT).catch(() => null))
  return Number.isFinite(v) && v > 0 ? v : null
}
const writeLoginAt = (v: number | null) =>
  (v ? AsyncStorage.setItem(LOGIN_AT, String(v)) : AsyncStorage.removeItem(LOGIN_AT)).catch(() => {})

async function readMe(uid: string): Promise<Me | null> {
  try {
    const raw = await AsyncStorage.getItem(ME_KEY)
    const v = raw ? (JSON.parse(raw) as { uid: string; me: Me }) : null
    return v && v.uid === uid ? v.me : null
  } catch {
    return null
  }
}
const writeMe = (uid: string | null, me: Me | null) =>
  (uid && me ? AsyncStorage.setItem(ME_KEY, JSON.stringify({ uid, me })) : AsyncStorage.removeItem(ME_KEY)).catch(() => {})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [demo, setDemoState] = useState<DemoRole | null>(null)

  const refreshMe = useCallback(async () => {
    try {
      const m = await api.me()
      const { data } = await supabase.auth.getSession()
      setMe(m)
      void writeMe(data.session?.user.id ?? null, m)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      const d = await restoreDemo()
      if (d) {
        setMe(await api.me())
        setDemoState(d)
        setLoading(false)
        return
      }
      const { data } = await supabase.auth.getSession()
      if (!active) return
      const at = await readLoginAt()
      if (data.session && at && Date.now() - at > SESSION_DAYS * 86_400_000) {
        await writeLoginAt(null)
        await supabase.auth.signOut()
        setLoading(false)
        return
      }
      if (data.session && !at) void writeLoginAt(Date.now())
      setSession(data.session)
      const cached = data.session ? await readMe(data.session.user.id) : null
      if (cached) {
        // pornim imediat cu contul ținut minte; îl verificăm în fundal
        setMe(cached)
        setLoading(false)
        void refreshMe()
        return
      }
      if (data.session) await refreshMe()
      setLoading(false)
    })()

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN') {
        void writeLoginAt(Date.now())
        setLoading(true)
        void refreshMe().finally(() => setLoading(false))
      }
      if (event === 'SIGNED_OUT') {
        void writeLoginAt(null)
        void writeMe(null, null)
        clearDataCache()
        setMe(null)
      }
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [refreshMe])

  // „sunt aici”: la fiecare minut cât aplicația e deschisă
  useEffect(() => {
    if (!me || !ROLES.includes(me.role)) return
    const ping = () => { if (AppState.currentState === 'active') api.touchPresence().catch(() => {}) }
    ping()
    const timer = setInterval(ping, 60_000)
    const sub = AppState.addEventListener('change', ping)
    return () => { clearInterval(timer); sub.remove() }
  }, [me])

  const startDemo = useCallback(async (r: DemoRole) => {
    setDemo(r)
    clearDataCache()
    setMe(await api.me())
    setDemoState(r)
  }, [])

  const actor = useMemo<Actor | null>(() => {
    if (!me) return null
    return {
      role: me.role,
      client_id: me.client_id,
      supplier_id: me.supplier_id,
      name: me.display_name || me.client_name || me.supplier_name || me.email,
      email: me.email,
    }
  }, [me])

  const signOut = useCallback(async () => {
    if (demo) {
      setDemo(null)
      setDemoState(null)
      clearDataCache()
      setMe(null)
      return
    }
    await forgetPush()
    clearDataCache()
    await writeMe(null, null)
    await supabase.auth.signOut()
  }, [demo])

  return <Ctx.Provider value={{ session, me, actor, demo, startDemo, loading, error, signOut, refreshMe }}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth în afara AuthProvider')
  return v
}

export const isAdminRole = (r: Me['role'] | undefined) => !!r && r !== 'furnizor' && r !== 'client'
