import { useState } from 'react'

/** O acțiune (salvează, trimite…) cu „se lucrează” și mesaj de eroare. */
export function useRun() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function run(fn: () => Promise<unknown>, then?: () => void) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      then?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}
