// Tipurile JSON-ului întors de funcțiile din baza de date.
// ---------- Tipuri (oglinda JSON-ului întors de funcțiile din baza de date) ----------
export type Role = 'admin' | 'furnizor' | 'client'
export type Cycle = 'lunar' | 'anual' | 'o_data'
export type InvoiceStatus = 'platita' | 'de_plata' | 'restanta'

export interface Me {
  id: string
  email: string
  role: Role
  display_name: string
  client_id: string | null
  supplier_id: string | null
  client_name: string | null
  supplier_name: string | null
}

export interface AdminOverview {
  today: string
  month_start: string
  collected_bani: number
  collected_prev_month_bani: number
  expected_bani: number
  supplier_payments_bani: number
  owner_income_bani: number
  profit_bani: number
  suppliers: { id: string; name: string; amount_bani: number }[]
  overdue_total_bani: number
  overdue: { client_id: string; client_name: string; amount_bani: number; invoices: number; days_late: number; has_reason: boolean }[]
  pending_requests: number
}

export interface ClientRow {
  id: string
  name: string
  contact_name: string
  phone: string
  email: string | null
  services: number
  monthly_bani: number
  next_billing: string | null
  overdue_bani: number
  days_late: number | null
  has_reason: boolean | null
  in_progress: boolean
  invited_at: string | null
  has_logged_in: boolean
  services_detail: { service: string; team: string }[]
}

export interface Invoice {
  id: string
  number: string
  service_name: string
  amount_bani: number
  issue_date: string
  due_date: string
  paid_at: string | null
  status: InvoiceStatus
  days_late: number
  delay_reason: string | null
  delay_reason_at: string | null
  admin_note: string | null
  /** Clientul a anunțat „Am plătit” (cu codul tranzacției și/sau dovada). */
  client_paid_at: string | null
  client_paid_code: string | null
  client_paid_proof: string | null
  /** Factura (PDF) încărcată de administrator. */
  file_path: string | null
  file_name: string | null
}

export interface ClientView {
  client: { id: string; name: string; contact_name: string; phone: string; email: string | null; invited_at?: string | null; has_logged_in?: boolean | null }
  subscriptions: {
    id: string
    service_id: string
    service_name: string
    /** echipa care lucrează; doar pentru administrator (clientul primește null) */
    supplier_name: string | null
    price_bani: number
    cycle: Cycle
    start_date: string
    next_billing: string | null
    ended_at: string | null
    progress: number
    stage: string
    progress_updated_at: string
  }[]
  available_services: { id: string; name: string; description: string; price_bani: number; cycle: Cycle; requested: boolean }[]
  invoices: Invoice[]
  overdue: { count: number; amount_bani: number; days_late: number }
}

export interface SupplierRow {
  id: string
  name: string
  specialty: string
  phone: string
  email: string | null
  is_owner: boolean
  clients: number
  services: number
  month_bani: number
}

export interface SupplierView {
  supplier: { id: string; name: string; specialty: string; phone: string; email: string | null; is_owner: boolean }
  month_start: string
  month: { total_bani: number; paid_by_clients_bani: number; pending_bani: number; received_bani: number; sent_bani: number }
  payouts: Payout[]
  rows: {
    subscription_id: string
    client_id: string
    client_name: string
    service_name: string
    cycle: Cycle
    share_bani: number
    later_share_bani: number
    price_bani: number | null
    next_billing: string | null
    ended_at: string | null
    progress: number
    stage: string
    progress_updated_at: string
    client_late: boolean | null
    partners: string | null
    is_new: boolean
    start_date: string
  }[]
  services: { id: string; name: string; description: string; cycle: Cycle; share_bani: number; active: boolean; price_bani: number | null; partners: string | null }[]
}

/** Un serviciu încheiat la un client (ex. tranșa 1 a unei implementări). */
export interface FinishedWork {
  id: string
  service_id: string
  service_name: string
  cycle: Cycle
  price_bani: number
  start_date: string
  ended_at: string
  progress: number
  stage: string
  supplier_name: string
}

/** O facturare din luna curentă (emisă sau programată), cu părțile furnizorilor. */
export interface MonthJob {
  subscription_id: string
  client_id: string
  client_name: string
  service_id: string
  service_name: string
  cycle: Cycle
  bill_date: string
  amount_bani: number
  paid: boolean
  shares: { supplier_id: string; name: string; is_owner: boolean; bani: number }[]
}

export interface SupplierSummary { carried_bani: number; carried_received_bani: number; history: { month: string; total_bani: number }[] }

export interface WorkUpdate { progress: number; stage: string; done_text: string; next_text: string; author_name: string; created_at: string }
export type WorkNotes = Record<string, { done_text: string; next_text: string; by: string; history: WorkUpdate[] }>

/** O plată de la firmă către un furnizor: trimisă de administrator, confirmată de furnizor. */
export interface Payout {
  id: string
  supplier_id: string
  supplier_name: string
  amount_bani: number
  method: 'transfer' | 'numerar'
  sent_at: string
  note: string
  sender_name: string
  status: 'trimis' | 'primit' | 'neprimit'
  responded_at: string | null
  /** Trimisă înainte ca toți clienții să plătească. */
  advance?: boolean
  items: { client_name: string; service_name: string; share_bani: number }[]
}

/** O parte de plătit furnizorului dintr-o factură (se poate bifa la plată). */
/** O parte din banii furnizorului din luna asta (sau rămasă din lunile trecute) și unde e. */
export interface MoneyItem {
  client_name: string
  service_name: string
  share_bani: number
  bill_date: string
  /** din lunile trecute */
  carried: boolean
  status: 'primit' | 'trimis' | 'de_trimis' | 'asteapta_client' | 'urmeaza'
}

export interface PayoutOpenItem {
  supplier_id: string; invoice_id: string; client_name: string; service_name: string
  period_start: string; share_bani: number; client_paid: boolean
}

export interface PayoutsOverview {
  month_start: string
  due_bani: number
  /** Părțile din facturi emise, încă neplătite de clienți. */
  waiting_bani: number
  sent_month_bani: number
  received_month_bani: number
  suppliers: { id: string; name: string; due_bani: number; items: Payout['items']; waiting_bani: number; waiting_clients: string[]; waiting_items?: Payout['items'] }[]
  payouts: Payout[]
}

export interface RequestRow {
  id: string
  status: 'noua' | 'aprobata' | 'respinsa'
  created_at: string
  client_id: string
  client_name: string
  service_id: string
  service_name: string
  price_bani: number
  cycle: Cycle
  supplier_name: string
}

export interface ServiceShare { supplier_id: string; supplier_name?: string; is_owner?: boolean; share_bani: number }

export interface CatalogService {
  id: string
  name: string
  description: string
  supplier_id: string
  supplier_name: string
  price_bani: number
  share_bani: number
  cycle: Cycle
  active: boolean
  shares: ServiceShare[]
  /** Lucrează unul dintre furnizori, ales la fiecare client. */
  pick_one: boolean
  profit_bani: number
  subscriptions: number
}

export interface MemberRow {
  id: string
  email: string
  role: Role
  display_name: string
  client_id: string | null
  supplier_id: string | null
  client_name: string | null
  supplier_name: string | null
  has_logged_in: boolean
}
