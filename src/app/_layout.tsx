import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { AuthProvider, useAuth } from '../auth/AuthProvider'
import { Lock } from '../components/Lock'
import { usePush } from '../lib/push'
import { C } from '../theme'

void SplashScreen.preventAutoHideAsync()

function Root() {
  const { session, me, demo, loading } = useAuth()
  const signedIn = Boolean((session || demo) && me)

  usePush(signedIn && !demo)
  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync()
  }, [loading])
  if (loading) return null

  const stack = (
    <>
      <StatusBar style={signedIn ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.ground } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" options={{ statusBarStyle: 'dark' }} />
          {/* „De la cine vin banii”: fereastră care urcă de jos, ca pe site */}
          <Stack.Screen
            name="bani"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.6, 1],
              sheetGrabberVisible: true,
              sheetCornerRadius: 28,
              contentStyle: { backgroundColor: C.ground },
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ statusBarStyle: 'light' }} />
        </Stack.Protected>
      </Stack>
    </>
  )
  return signedIn ? <Lock>{stack}</Lock> : stack
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  )
}
