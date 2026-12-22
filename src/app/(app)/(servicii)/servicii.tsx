import { isAdminRole, useAuth } from '../../../auth/AuthProvider'
import { AdminServices } from '../../../components/admin/AdminServices'
import { ClientServices } from '../../../components/client'

export default function Servicii() {
  const { actor } = useAuth()
  if (isAdminRole(actor?.role)) return <AdminServices />
  if (actor?.client_id) return <ClientServices clientId={actor.client_id} />
  return null
}
