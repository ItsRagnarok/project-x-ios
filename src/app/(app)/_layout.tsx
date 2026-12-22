import { NativeTabs } from 'expo-router/native-tabs'
import { isAdminRole, useAuth } from '../../auth/AuthProvider'
import { C } from '../../theme'

// Aplicația pornește pe „Acasă”.
export const unstable_settings = { initialRouteName: '(home)' }

/**
 * Bara de jos, nativă iOS (cu efectul de sticlă pe iOS 26). Fiecare rol vede alte taburi:
 * Administrator: Acasă · Clienți · Plăți · Servicii · Cont
 * furnizor: Acasă · Clienți · Cont
 * client: Acasă · Servicii · Facturi · Cont
 */
export default function AppTabs() {
  const { actor } = useAuth()
  const admin = isAdminRole(actor?.role)
  const supplier = actor?.role === 'furnizor'
  const client = actor?.role === 'client'

  return (
    <NativeTabs tintColor={C.ink}>
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Label>Acasă</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} drawable="ic_menu_today" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(clienti)" hidden={!(admin || supplier)}>
        <NativeTabs.Trigger.Label>Clienți</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} drawable="ic_menu_allfriends" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(plati)" hidden={!admin}>
        <NativeTabs.Trigger.Label>Plăți</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'arrow.up.right.circle', selected: 'arrow.up.right.circle.fill' }} drawable="ic_menu_send" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(servicii)" hidden={!(admin || client)}>
        <NativeTabs.Trigger.Label>Servicii</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} drawable="ic_menu_agenda" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(facturi)" hidden={!client}>
        <NativeTabs.Trigger.Label>Facturi</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'doc.text', selected: 'doc.text.fill' }} drawable="ic_menu_edit" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(account)">
        <NativeTabs.Trigger.Label>Cont</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} drawable="ic_menu_myplaces" />
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
