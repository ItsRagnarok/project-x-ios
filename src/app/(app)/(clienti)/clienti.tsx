import { isAdminRole, useAuth } from '../../../auth/AuthProvider'
import { AdminClients } from '../../../components/admin/AdminClients'
import { SupplierClients } from '../../../components/SupplierClients'

export default function Clienti() {
  const { actor } = useAuth()
  if (!actor) return null
  if (isAdminRole(actor.role)) return <AdminClients />
  if (actor.supplier_id) return <SupplierClients supplierId={actor.supplier_id} />
  return null
}
