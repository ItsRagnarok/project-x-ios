import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import { C } from '../theme'
import { s, tap } from './ui'

/**
 * Fereastră nativă iOS care urcă de jos (pageSheet): se închide trăgând în jos
 * sau din „Anulează”. Pe Android e un ecran întreg.
 */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.ground }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8, gap: 12 }}>
          <Text style={{ fontSize: 20, fontWeight: '600', color: C.ink, flexShrink: 1 }} accessibilityRole="header">{title}</Text>
          <Pressable hitSlop={12} onPress={() => { tap(); onClose() }} accessibilityRole="button">
            <Text style={{ fontSize: 16, color: C.muted, fontWeight: '500' }}>Anulează</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/** Bara subțire de progres (pe fond deschis). */
export function Bar({ value }: { value: number }) {
  const w = Math.max(0, Math.min(100, value))
  return (
    <View style={{ height: 6, borderRadius: 99, backgroundColor: C.soft, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: w }}>
      <View style={{ height: 6, width: `${w}%`, borderRadius: 99, backgroundColor: w >= 100 ? '#9BD12F' : C.ink }} />
    </View>
  )
}

type PillKind = 'ok' | 'wait' | 'late' | 'info' | 'ask'
const PILL: Record<PillKind, { bg: string; fg: string }> = {
  ok: { bg: '#EEF6D3', fg: '#3F5A00' },
  wait: { bg: C.soft, fg: '#4A4A46' },
  late: { bg: C.lateBg, fg: '#8A1C12' },
  info: { bg: '#E4EEFF', fg: '#1F4FB8' },
  ask: { bg: '#F1EDFF', fg: C.ask },
}
export function Pill({ kind, children }: { kind: PillKind; children: ReactNode }) {
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: PILL[kind].bg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: PILL[kind].fg, fontSize: 12, fontWeight: '600' }}>{children}</Text>
    </View>
  )
}

/** Un rând dintr-o listă (cu săgeată când se poate apăsa). */
export function ListRow({ title, subtitle, right, onPress, first }: { title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; first?: boolean }) {
  const inner = (
    <View style={[s.row, { alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: C.soft }]}>
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Text style={s.strong} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 13, color: C.muted }} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {right}
        {onPress ? <Text style={{ fontSize: 20, color: C.faint }}>›</Text> : null}
      </View>
    </View>
  )
  if (!onPress) return inner
  return <Pressable accessibilityRole="button" onPress={() => { tap(); onPress() }} style={({ pressed }) => pressed && { backgroundColor: C.soft }}>{inner}</Pressable>
}

/** Card alb cu rânduri despărțite de linii. */
export function List({ children }: { children: ReactNode }) {
  return <View style={{ backgroundColor: C.white, borderRadius: 18, overflow: 'hidden' }}>{children}</View>
}

/** Butoane de ales (ca un segmented control). */
export function Choice<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.soft, borderRadius: 12, padding: 3 }}>
      {options.map((o) => (
        <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: value === o.value }}
          onPress={() => { tap(); onChange(o.value) }}
          style={{ flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center', backgroundColor: value === o.value ? C.white : 'transparent' }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: value === o.value ? C.ink : C.muted }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}
