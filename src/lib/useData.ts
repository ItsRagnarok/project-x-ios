import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { AppState } from 'react-native'

/** Ultimele date primite, ca ecranul să apară instant când revii pe el. */
const cache = new Map<string, unknown>()
export const clearDataCache = () => cache.clear()

export function useData<T>(key: string | null, load: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(() => (key ? (cache.get(key) as T | undefined) : undefined))
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const loadRef = useRef(load)
  loadRef.current = load

  const reload = useCallback(async () => {
    if (!key) return
    try {
      const v = await loadRef.current()
      cache.set(key, v)
      setData(v)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [key])

  /** Tras în jos pe ecran: reîncarcă și arată rotița. */
  const refresh = useCallback(async () => {
    setRefreshing(true)
    await reload()
    setRefreshing(false)
  }, [reload])

  // date proaspete de fiecare dată când ecranul apare sau aplicația revine în față
  useFocusEffect(useCallback(() => {
    void reload()
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void reload() })
    return () => sub.remove()
  }, [reload]))

  return { data, error, reload, refresh, refreshing }
}
