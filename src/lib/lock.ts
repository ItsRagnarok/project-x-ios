import AsyncStorage from '@react-native-async-storage/async-storage'
import * as LocalAuthentication from 'expo-local-authentication'
import { Platform } from 'react-native'

/** Face ID / Touch ID la deschiderea aplicației (opțional, se pornește din Cont). */
const KEY = 'px-face-id'

export async function biometricAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())
}
export async function biometricLabel(): Promise<string> {
  if (Platform.OS === 'web') return 'Face ID'
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync()
  return types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID' : Platform.OS === 'ios' ? 'Touch ID' : 'amprenta'
}
export const lockEnabled = async () => (await AsyncStorage.getItem(KEY).catch(() => null)) === '1'
export const setLockEnabled = (on: boolean) => (on ? AsyncStorage.setItem(KEY, '1') : AsyncStorage.removeItem(KEY)).catch(() => {})

export async function unlock(): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Deschide Project X', cancelLabel: 'Anulează' })
  return r.success
}
