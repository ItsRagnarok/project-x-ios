import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { router, type Href } from 'expo-router'
import { useEffect } from 'react'
import { Platform } from 'react-native'
import { api } from './api'

const TOKEN = 'px-push-token'

if (Platform.OS !== 'web') {
  // și cu aplicația deschisă, notificarea apare sus
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  })
}

/** Cere voie (o singură dată, iOS ține minte) și leagă telefonul de contul logat. */
async function register() {
  if (Platform.OS === 'web' || !Device.isDevice) return
  // id-ul proiectului apare după „eas init”; fără el nu există notificări
  const projectId = Constants.easConfig?.projectId ?? (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId
  if (!projectId) return
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Notificări', importance: Notifications.AndroidImportance.HIGH })
  }
  let { status } = await Notifications.getPermissionsAsync()
  if (status === 'undetermined') status = (await Notifications.requestPermissionsAsync()).status
  if (status !== 'granted') return
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId })
  await api.registerPushToken(data, Platform.OS)
  await AsyncStorage.setItem(TOKEN, data)
}

/** La ieșirea din cont: telefonul nu mai primește notificările contului. */
export async function forgetPush() {
  const token = await AsyncStorage.getItem(TOKEN).catch(() => null)
  if (!token) return
  await api.unregisterPushToken(token).catch(() => {})
  await AsyncStorage.removeItem(TOKEN).catch(() => {})
}

/** Doar paginile noastre: notificarea nu poate deschide altceva. */
const PAGES = /^\/($|plati$|facturi$|servicii$|client\/[0-9a-f-]{36}$)/
function openFrom(r: Notifications.NotificationResponse | null) {
  const url = r?.notification.request.content.data?.url
  if (typeof url === 'string' && PAGES.test(url)) router.push(url as Href)
}

/** Pornește notificările cât ești logat; apăsarea pe una deschide ecranul ei. */
export function usePush(active: boolean) {
  useEffect(() => {
    if (!active || Platform.OS === 'web') return
    register().catch(() => {})
    openFrom(Notifications.getLastNotificationResponse())
    Notifications.clearLastNotificationResponse()
    const sub = Notifications.addNotificationResponseReceivedListener(openFrom)
    return () => sub.remove()
  }, [active])
}
