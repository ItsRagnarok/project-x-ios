import { demoActive, demoRpc } from './demo'
import { supabase } from './supabase'
import type { AdminOverview, CatalogService, ClientRow, ClientView, Cycle, FinishedWork, Me, MemberRow, MoneyItem, MonthJob, Payout, PayoutOpenItem, PayoutsOverview, RequestRow, Role, ServiceShare, SupplierRow, SupplierSummary, SupplierView, WorkNotes } from '../shared/types'

export type * from '../shared/types'

export class ApiError extends Error {}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  // contul demo: date inventate, doar în telefon
  if (demoActive()) return JSON.parse(JSON.stringify(demoRpc(fn, args) ?? null)) as T
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new ApiError(friendlyError(error.message))
  return data as T
}

function friendlyError(message: string): string {
  if (/Failed to fetch|Network request failed/i.test(message)) return 'Nu e internet. Încearcă din nou.'
  if (/JWT|not authenticated/i.test(message)) return 'Sesiunea a expirat. Intră din nou în cont.'
  return message
}

export const api = {
  me: () => rpc<Me | null>('me'),
  adminOverview: () => rpc<AdminOverview>('admin_overview'),
  monthJobs: () => rpc<MonthJob[]>('month_jobs'),
  clientView: (clientId: string) => rpc<ClientView>('client_view', { p_client: clientId }),
  supplierView: (supplierId: string) => rpc<SupplierView>('supplier_view', { p_supplier: supplierId }),
  supplierSummary: (supplierId: string) => rpc<SupplierSummary>('supplier_summary', { p_supplier: supplierId, p_months: 12 }),
  supplierMoneyItems: (supplierId: string) => rpc<MoneyItem[]>('supplier_money_items', { p_supplier: supplierId }),
  touchPresence: () => rpc<void>('touch_presence'),
  registerPushToken: (token: string, platform: string) => rpc<void>('register_push_token', { p_token: token, p_platform: platform }),
  unregisterPushToken: (token: string) => rpc<void>('unregister_push_token', { p_token: token }),
  /** „Șterge contul”: accesul celui logat dispare; datele firmei rămân. */
  deleteMyAccount: () => rpc<void>('delete_my_account'),

  // ---------- furnizor ----------
  respondPayout: (payoutId: string, received: boolean) => rpc<Payout>('respond_payout', { p_payout: payoutId, p_received: received }),
  updateProgress: (subId: string, progress: number, stage: string, done = '', next = '') =>
    rpc<void>('update_progress', { p_sub: subId, p_progress: progress, p_stage: stage, p_done: done, p_next: next }),
  workNotes: (clientId: string | null) => rpc<WorkNotes>('work_notes', { p_client: clientId }),

  // ---------- client ----------
  requestService: (serviceId: string) => rpc<void>('request_service', { p_service: serviceId }),
  reportPayment: (invoiceId: string, code: string, proofPath: string | null) =>
    rpc<void>('client_report_payment', { p_invoice: invoiceId, p_code: code || null, p_proof: proofPath }),
  clearClientPayment: (invoiceId: string) => rpc<void>('clear_client_payment', { p_invoice: invoiceId }),
  setDelayReason: (invoiceId: string, text: string) => rpc<void>('set_delay_reason', { p_invoice: invoiceId, p_text: text }),
  setAdminNote: (invoiceId: string, text: string) => rpc<void>('set_admin_note', { p_invoice: invoiceId, p_text: text }),

  // ---------- administrator ----------
  clientsList: () => rpc<ClientRow[]>('clients_list'),
  suppliersList: () => rpc<SupplierRow[]>('suppliers_list'),
  clientFinished: (clientId: string) => rpc<FinishedWork[]>('client_finished', { p_client: clientId }),
  requestsList: () => rpc<RequestRow[]>('requests_list'),
  resolveRequest: (requestId: string, approve: boolean) => rpc<void>('resolve_request', { p_request: requestId, p_approve: approve }),
  servicesCatalog: () => rpc<CatalogService[]>('services_catalog'),
  membersList: () => rpc<MemberRow[]>('members_list'),
  addMember: (a: { email: string; role: Role; display_name: string; client_id: string | null; supplier_id: string | null }) =>
    rpc<string>('add_member', { p_email: a.email, p_role: a.role, p_display_name: a.display_name, p_client: a.client_id, p_supplier: a.supplier_id }),
  saveClient: (a: { id: string | null; name: string; contact_name: string; phone: string; email: string }) =>
    rpc<string>('save_client', { p_id: a.id, p_name: a.name, p_contact_name: a.contact_name, p_phone: a.phone, p_email: a.email }),
  deleteClient: (clientId: string) => rpc<void>('delete_client', { p_client: clientId }),
  saveSupplier: (a: { id: string | null; name: string; specialty: string; phone: string; email: string; is_owner: boolean }) =>
    rpc<string>('save_supplier', { p_id: a.id, p_name: a.name, p_specialty: a.specialty, p_phone: a.phone, p_email: a.email, p_is_owner: a.is_owner }),
  saveService: (a: { id: string | null; name: string; description: string; price_bani: number; cycle: Cycle; active: boolean; shares: ServiceShare[]; pick_one: boolean }) =>
    rpc<string>('save_service', {
      p_id: a.id, p_name: a.name, p_description: a.description, p_price_bani: a.price_bani, p_cycle: a.cycle, p_active: a.active,
      p_shares: a.shares.map((x) => ({ supplier_id: x.supplier_id, share_bani: x.share_bani })), p_pick_one: a.pick_one,
    }),
  addSubscription: (clientId: string, serviceId: string, start: string, terms?: { price_bani: number | null; share_bani: number | null; first_share_bani: number | null }, supplierId?: string | null) =>
    rpc<string>('add_subscription', {
      p_client: clientId, p_service: serviceId, p_start: start, p_price_bani: terms?.price_bani ?? null, p_share_bani: terms?.share_bani ?? null,
      p_first_share_bani: terms?.first_share_bani ?? null, p_supplier: supplierId ?? null,
    }),
  endSubscription: (subId: string, end: string) => rpc<void>('end_subscription', { p_sub: subId, p_end: end }),
  setInvoiceFile: (invoiceId: string, path: string, name: string) => rpc<void>('set_invoice_file', { p_invoice: invoiceId, p_path: path, p_name: name }),
  removeMember: (memberId: string) => rpc<void>('remove_member', { p_member: memberId }),
  markPaid: (invoiceId: string, paidAt: string) => rpc<void>('mark_invoice_paid', { p_invoice: invoiceId, p_paid_at: paidAt }),
  unmarkPaid: (invoiceId: string) => rpc<void>('unmark_invoice_paid', { p_invoice: invoiceId }),
  payoutsOverview: () => rpc<PayoutsOverview>('payouts_overview'),
  payoutOpenItems: () => rpc<PayoutOpenItem[]>('payout_open_items'),
  sendPayouts: (items: { supplier_id: string; amount_bani: number; invoice_ids?: string[] }[], method: Payout['method'], sentAt: string, note: string, advance = false) =>
    rpc<string[]>('send_payouts', { p_items: items, p_method: method, p_sent_at: sentAt, p_note: note, p_advance: advance }),
  cancelPayout: (payoutId: string) => rpc<void>('cancel_payout', { p_payout: payoutId }),

  // ---------- mailuri (funcții Supabase) ----------
  /** Nu blochează: dacă mailul nu pleacă, plata rămâne salvată. */
  notifyPayout: async (payoutIds: string[], event: 'sent' | 'response'): Promise<string | null> => {
    if (demoActive()) return null
    const { error } = await supabase.functions.invoke('notify-payout', { body: { payout_ids: payoutIds, event } })
    return error ? 'Notificarea pe mail nu a plecat.' : null
  },
  sendInvite: async (clientId: string): Promise<{ to: string; invited_at: string }> => {
    if (demoActive()) return { to: 'client@example.com (demo)', invited_at: new Date().toISOString() }
    const { data, error } = await supabase.functions.invoke('send-invite', { body: { client_id: clientId } })
    if (error) {
      let message = 'Invitația nu a putut fi trimisă.'
      try {
        const body = await (error as { context?: Response }).context?.json()
        if (body?.error) message = body.error
      } catch { /* rămâne mesajul general */ }
      throw new ApiError(message)
    }
    return data
  },

  // ---------- fișiere (spațiul privat „documents”) ----------
  /** Încarcă o poză/un PDF de pe telefon (uri local) la <client>/<factura>/<nume>. */
  uploadDocument: async (path: string, uri: string, contentType: string) => {
    if (demoActive()) return path
    const body = await (await fetch(uri)).arrayBuffer()
    const { error } = await supabase.storage.from('documents').upload(path, body, { upsert: false, contentType })
    if (error) throw new ApiError(/size|large/i.test(error.message) ? 'Fișierul e prea mare (cel mult 10 MB).' : /mime|type/i.test(error.message) ? 'Fișierul trebuie să fie PDF sau imagine.' : `Fișierul nu s-a încărcat: ${error.message}`)
    return path
  },
  /** Link temporar (10 minute) ca să deschizi un fișier. */
  documentUrl: async (path: string) => {
    if (demoActive()) throw new ApiError('În contul demo nu sunt fișiere.')
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(path, 600)
    if (error || !data) throw new ApiError('Fișierul nu poate fi deschis.')
    return data.signedUrl
  },
}
