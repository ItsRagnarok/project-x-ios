import { Stack } from 'expo-router'
import { Platform } from 'react-native'
import { C } from '../theme'

/** Stiva unui tab: titlu mare iOS care se micșorează la derulare, cu efect de sticlă. */
export function TabStack({ index, title }: { index: string; title: string }) {
  return (
    <Stack
      screenOptions={{
        headerLargeTitle: true,
        headerTransparent: Platform.OS === 'ios',
        headerBlurEffect: 'systemMaterial',
        headerLargeStyle: { backgroundColor: 'transparent' },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerTintColor: C.ink,
        contentStyle: { backgroundColor: C.ground },
      }}
    >
      <Stack.Screen name={index} options={{ title }} />
    </Stack>
  )
}
