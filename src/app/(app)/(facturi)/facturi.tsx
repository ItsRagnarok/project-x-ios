import { useAuth } from '../../../auth/AuthProvider'
import { ClientInvoices } from '../../../components/client'

export default function Facturi() {
  const { actor } = useAuth()
  return actor?.client_id ? <ClientInvoices clientId={actor.client_id} /> : null
}
