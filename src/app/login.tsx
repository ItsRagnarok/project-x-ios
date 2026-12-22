import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, ErrorNote, Input, tap } from '../components/ui'
import { useAuth } from '../auth/AuthProvider'
import { DEMO_CODE, DEMO_EMAIL } from '../lib/demo'
import { supabase } from '../lib/supabase'
import { C } from '../theme'

/**
 * Logare fără parolă, ca pe site: adresa → cod de 6 cifre pe mail → intri.
 * Doar adresele adăugate de administrator pot intra (verificat în baza de date).
 */
export default function Login() {
  const insets = useSafeAreaInsets()
  const { startDemo } = useAuth()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function sendCode() {
    const clean = email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return setError('Scrie o adresă de e-mail validă.')
    if (clean === DEMO_EMAIL) { setEmail(clean); setCode(''); setError(null); return setStep('code') }
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: true } })
    setBusy(false)
    if (error) return setError(loginError(error.message, error.status))
    setEmail(clean)
    setCode('')
    setStep('code')
  }

  async function verify() {
    const token = code.replace(/\D/g, '')
    if (token.length < 6) return setError('Codul are 6 cifre.')
    if (email === DEMO_EMAIL) return token === DEMO_CODE ? void startDemo('client') : setError('Codul e greșit.')
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
    setBusy(false)
    if (error) setError(/expired|invalid/i.test(error.message) ? 'Codul e greșit sau a expirat. Cere unul nou.' : error.message)
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.black }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[st.top, { paddingTop: insets.top + 24 }]}>
        <View style={st.mark}><Text style={st.markX}>X</Text></View>
        <Text style={st.brand}>Project X</Text>
      </View>

      <View style={[st.sheet, { paddingBottom: Math.max(28, insets.bottom + 12) }]}>
        <View style={{ gap: 8 }}>
          <Text style={st.title} accessibilityRole="header">{step === 'email' ? 'Intră în cont' : 'Scrie codul din mail'}</Text>
          <Text style={st.sub}>
            {step === 'email' ? 'Îți trimitem un cod de 6 cifre pe e-mail. Fără parolă.' : email === DEMO_EMAIL ? 'Cont demo: scrie codul primit de la noi.' : `Ți-am trimis un cod pe ${email}. Verifică și în Spam.`}
          </Text>
        </View>

        {step === 'email' ? (
          <>
            <Input
              label="Adresa de e-mail"
              value={email}
              onChangeText={setEmail}
              placeholder="nume@firma.ro"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={() => void sendCode()}
            />
            <ErrorNote>{error}</ErrorNote>
            <Button title={busy ? 'Se trimite…' : 'Trimite codul'} busy={busy} onPress={() => void sendCode()} />
            <Text style={st.note}>Contul ți-l face administratorul platformei.</Text>
          </>
        ) : (
          <>
            <Input
              label="Codul de confirmare"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 10))}
              placeholder="123456"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              autoFocus
              // fără letterSpacing: iOS refolosește căsuța și rărește literele și în alte câmpuri
              style={{ textAlign: 'center', fontSize: 26, fontVariant: ['tabular-nums'] }}
              onSubmitEditing={() => void verify()}
            />
            <ErrorNote>{error}</ErrorNote>
            <Button title={busy ? 'Se verifică…' : 'Intră'} busy={busy} onPress={() => void verify()} />
            <View style={st.links}>
              <Pressable hitSlop={10} onPress={() => { tap(); setStep('email'); setError(null) }}>
                <Text style={st.linkMuted}>Altă adresă</Text>
              </Pressable>
              <Pressable hitSlop={10} disabled={busy} onPress={() => void sendCode()}>
                <Text style={st.link}>Trimite alt cod</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  )
}

function loginError(message: string, status?: number): string {
  if (/Database error|NO_ACCOUNT|saving new user|Signups not allowed/i.test(message))
    return 'Adresa asta nu are cont. Cere-i administratorului să te adauge.'
  if (status === 429 || /rate limit|security purposes/i.test(message))
    return 'Ai cerut prea multe coduri. Așteaptă un minut și încearcă din nou.'
  return message
}

const st = StyleSheet.create({
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: 20 },
  mark: { width: 96, height: 96, borderRadius: 28, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  markX: { fontSize: 52, fontWeight: '700', color: C.black, letterSpacing: -2 },
  brand: { color: C.white, fontSize: 32, fontWeight: '600', letterSpacing: -1 },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 28, gap: 16, borderCurve: 'continuous' },
  title: { fontSize: 28, fontWeight: '600', letterSpacing: -0.6, color: C.ink },
  sub: { fontSize: 15, color: C.muted, lineHeight: 21 },
  note: { fontSize: 13, color: C.faint },
  links: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  linkMuted: { fontSize: 15, fontWeight: '500', color: C.muted },
  link: { fontSize: 15, fontWeight: '500', color: C.ink, textDecorationLine: 'underline' },
})
