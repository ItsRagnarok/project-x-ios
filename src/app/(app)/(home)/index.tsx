import { isAdminRole, useAuth } from '../../../auth/AuthProvider'
import { AdminHome } from '../../../components/home/AdminHome'
import { ClientHome } from '../../../components/home/ClientHome'
import { SupplierHome } from '../../../components/home/SupplierHome'
import { Muted, Screen } from '../../../components/ui'

export default function Home() {
  const { actor } = useAuth()
  if (!actor) return null
  if (isAdminRole(actor.role)) return <AdminHome />
  if (actor.role === 'client' && actor.client_id) return <ClientHome clientId={actor.client_id} />
  if (actor.role === 'furnizor' && actor.supplier_id) return <SupplierHome supplierId={actor.supplier_id} />
  return <Screen><Muted>Contul tău nu e legat încă de un client sau de un furnizor. Scrie-i administratorului.</Muted></Screen>
}
