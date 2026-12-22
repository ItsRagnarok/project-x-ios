import * as Haptics from 'expo-haptics'
import type { ReactNode } from 'react'
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native'
import { formatLeiNumber } from '../lib/shared'
import { C, R } from '../theme'

/** O mică vibrație la apăsare (doar pe telefon). */
export const tap = () => { if (Platform.OS !== 'web') void Haptics.selectionAsync() }

/** Ecran care se derulează, cu titlu mare iOS și „trage în jos ca să reîncarci”. */
export function Screen({ children, onRefresh, refreshing = false }: { children: ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.ground }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={s.screen}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
    >
      {children}
    </ScrollView>
  )
}

export function Card({ children, style, dark, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; dark?: boolean; onPress?: () => void }) {
  const base = [s.card, dark && s.cardDark, style]
  if (!onPress) return <View style={base}>{children}</View>
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { tap(); onPress() }}
      style={({ pressed }) => [...base, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}
    >
      {children}
    </Pressable>
  )
}

/** Suma mare: cifra apăsat, „lei” mai mic. */
export function Amount({ bani, size = 'xl', dark }: { bani: number; size?: 'xl' | 'lg' | 'md'; dark?: boolean }) {
  const fs = size === 'xl' ? 44 : size === 'lg' ? 30 : 20
  return (
    <Text style={{ color: dark ? C.white : C.ink, fontSize: fs, fontWeight: '600', letterSpacing: -fs * 0.03, fontVariant: ['tabular-nums'] }}>
      {formatLeiNumber(bani)}
      <Text style={{ fontSize: fs * 0.42, fontWeight: '500', color: dark ? C.darkMuted : C.muted }}> lei</Text>
    </Text>
  )
}

/** Bara verde de pe cardul negru: cât s-a încasat din total. */
export function NeonBar({ pct }: { pct: number }) {
  const w = Math.max(0, Math.min(100, pct))
  return (
    <View style={s.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(w) }}>
      <View style={[s.fill, { width: `${w}%` }]} />
    </View>
  )
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: string }) {
  return (
    <View style={s.sectionTitle}>
      <Text style={s.sectionText} accessibilityRole="header">{children}</Text>
      {aside ? <Text style={s.aside}>{aside}</Text> : null}
    </View>
  )
}

export function Button({ title, onPress, busy, disabled, kind = 'dark' }: { title: string; onPress: () => void; busy?: boolean; disabled?: boolean; kind?: 'dark' | 'plain' }) {
  const off = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={() => { tap(); onPress() }}
      style={({ pressed }) => [s.btn, kind === 'plain' && s.btnPlain, (pressed || off) && { opacity: 0.6 }]}
    >
      {busy ? <ActivityIndicator color={kind === 'dark' ? C.white : C.ink} /> : <Text style={[s.btnText, kind === 'plain' && { color: C.ink }]}>{title}</Text>}
    </Pressable>
  )
}

export function Input(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.faint} {...rest} accessibilityLabel={label} style={[s.input, style]} />
    </View>
  )
}

export function ErrorNote({ children }: { children: string | null | undefined }) {
  if (!children) return null
  return <Text style={s.error} accessibilityRole="alert">{children}</Text>
}

export function Loading() {
  return <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator color={C.muted} /></View>
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<import('react-native').TextStyle> }) {
  return <Text style={[{ fontSize: 13, color: C.muted }, style]}>{children}</Text>
}

export const s = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 48, gap: 14 },
  card: { backgroundColor: C.white, borderRadius: R.card, padding: 16, borderCurve: 'continuous' },
  cardDark: { backgroundColor: C.ink, borderRadius: R.big, padding: 22 },
  track: { height: 8, borderRadius: 99, backgroundColor: C.darkTrack, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 99, backgroundColor: C.accent },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8, paddingHorizontal: 4 },
  sectionText: { fontSize: 20, fontWeight: '600', letterSpacing: -0.3, color: C.ink },
  aside: { fontSize: 13, color: C.muted },
  btn: { minHeight: 52, borderRadius: 16, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnPlain: { backgroundColor: 'rgba(17,17,17,0.06)' },
  btnText: { color: C.white, fontSize: 16, fontWeight: '600' },
  label: { fontSize: 14, fontWeight: '500', color: C.ink },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 14, fontSize: 17, color: C.ink },
  error: { color: C.lateText, fontSize: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  strong: { fontSize: 15, fontWeight: '600', color: C.ink },
})
