import AsyncStorage from '@react-native-async-storage/async-storage'
import { todayISO } from './shared'
import type { AdminOverview, CatalogService, ClientRow, ClientView, Cycle, Invoice, Me, MemberRow, MoneyItem, MonthJob, Payout, PayoutOpenItem, PayoutsOverview, RequestRow, SupplierRow, SupplierSummary, SupplierView } from '../shared/types'

/**
 * Contul demo (pentru verificarea Apple și pentru prezentări).
 * Toate datele sunt inventate și stau doar în memoria telefonului: în modul demo
 * nimic nu ajunge la baza de date, iar la repornire totul revine ca la început.
 * Codul nu e secret: nu deschide niciun cont real.
 */
export const DEMO_EMAIL = 'demo@electrofield.ro'
export const DEMO_CODE = '246810'
export type DemoRole = 'admin' | 'furnizor' | 'client'

const KEY = 'px-demo'
let role: DemoRole | null = null
let db: Db | null = null

export const demoActive = () => role !== null
export async function restoreDemo(): Promise<DemoRole | null> {
  const v = await AsyncStorage.getItem(KEY).catch(() => null)
  role = v === 'admin' || v === 'furnizor' || v === 'client' ? v : null
  return role
}
export function setDemo(r: DemoRole | null) {
  role = r
  if (!r) db = null
  void (r ? AsyncStorage.setItem(KEY, r) : AsyncStorage.removeItem(KEY)).catch(() => {})
}

interface Service { id: string; name: string; description: string; supplier: string; price: number; share: number; cycle: Cycle; offered: boolean; shares?: { supplier_id: string; share_bani: number }[]; pick?: boolean }
interface Sub { id: string; client: string; service: string; start: string; next: string | null; progress: number; stage: string; updated: string; done: string; todo: string; ended?: string }
interface Inv extends Omit<Invoice, 'status' | 'days_late' | 'service_name' | 'amount_bani'> { sub: string; payout: string | null }
interface Pay extends Omit<Payout, 'items' | 'supplier_name'> { invoices: string[] }
interface Db {
  clients: { id: string; name: string; contact: string; phone: string; email: string; seen: boolean }[]
  suppliers: { id: string; name: string; specialty: string }[]
  services: Service[]; subs: Sub[]; invoices: Inv[]; payouts: Pay[]; requests: { id: string; client: string; service: string; status: RequestRow['status']; at: string }[]
  members: MemberRow[]
}

const day = (iso: string, add: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + add); return d.toISOString().slice(0, 10) }
const monthLater = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10)
}
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0)
let seq = 100
const id = (p: string) => `${p}${++seq}`

function seed(): Db {
  const t = todayISO()
  const ago = (n: number) => day(t, -n)
  const services: Service[] = [
    { id: 'v1', name: 'SEO', description: 'Optimizare și articole lunare', supplier: 'f1', price: 200000, share: 140000, cycle: 'lunar', offered: true },
    { id: 'v2', name: 'Google Ads', description: 'Campanii și raport lunar', supplier: 'f1', price: 150000, share: 100000, cycle: 'lunar', offered: true },
    { id: 'v3', name: 'Social media', description: '12 postări pe lună', supplier: 'f2', price: 180000, share: 120000, cycle: 'lunar', offered: true },
    { id: 'v4', name: 'Website de prezentare', description: 'Design și implementare', supplier: 'f1', price: 400000, share: 300000, cycle: 'o_data', offered: true },
    { id: 'v5', name: 'Email marketing', description: '4 campanii pe lună', supplier: 'f2', price: 120000, share: 80000, cycle: 'lunar', offered: true },
  ]
  const sub = (sid: string, client: string, service: string, last: string, progress: number, stage: string): Sub =>
    ({ id: sid, client, service, start: last, next: services.find((x) => x.id === service)!.cycle === 'lunar' ? monthLater(last) : null, progress, stage, updated: `${ago(1)}T09:00:00Z`, done: '', todo: '' })
  const inv = (iid: string, n: number, s: string, issue: string, paid: string | null, payout: string | null = null, extra: Partial<Inv> = {}): Inv =>
    ({ id: iid, number: `DEMO-${String(n).padStart(4, '0')}`, sub: s, issue_date: issue, due_date: day(issue, 10), paid_at: paid, delay_reason: null, delay_reason_at: null, admin_note: null, client_paid_at: null, client_paid_code: null, client_paid_proof: null, file_path: null, file_name: null, payout, ...extra })
  const member = (mid: string, email: string, r: 'furnizor' | 'client', name: string, seen: boolean, ref: string): MemberRow =>
    ({ id: mid, email, role: r, display_name: '', client_id: r === 'client' ? ref : null, supplier_id: r === 'furnizor' ? ref : null, client_name: r === 'client' ? name : null, supplier_name: r === 'furnizor' ? name : null, has_logged_in: seen })
  return {
    clients: [
      { id: 'c1', name: 'Cafeneaua Demo', contact: 'Ioana Exemplu', phone: '0700 000 001', email: 'client@example.com', seen: true },
      { id: 'c2', name: 'Atelier Exemplu', contact: 'Radu Exemplu', phone: '0700 000 002', email: 'atelier@example.com', seen: true },
      { id: 'c3', name: 'Florăria Test', contact: 'Maria Exemplu', phone: '0700 000 003', email: 'florarie@example.com', seen: false },
    ],
    suppliers: [{ id: 'f1', name: 'Alex Demo', specialty: 'Web și SEO' }, { id: 'f2', name: 'Dana Demo', specialty: 'Social media' }],
    services,
    subs: [
      sub('a1', 'c1', 'v1', ago(4), 45, 'Conținut nou / articole'),
      sub('a2', 'c1', 'v3', ago(16), 65, 'Aprobare client'),
      sub('a3', 'c2', 'v2', ago(6), 30, 'Campanii pornite'),
      sub('a4', 'c2', 'v4', ago(12), 80, 'Testare'),
      sub('a5', 'c3', 'v5', ago(2), 0, 'Urmează să înceapă'),
    ],
    invoices: [
      inv('i1', 1, 'a1', ago(34), ago(30), 'p1'),
      inv('i2', 2, 'a1', ago(4), null),
      inv('i3', 3, 'a2', ago(16), null),
      inv('i4', 4, 'a3', ago(6), ago(3)),
      inv('i5', 5, 'a4', ago(12), ago(9), 'p2'),
      inv('i6', 6, 'a5', ago(2), null, null, { client_paid_at: `${ago(1)}T10:00:00Z`, client_paid_code: 'OP 1024' }),
    ],
    payouts: [
      { id: 'p1', supplier_id: 'f1', amount_bani: 140000, method: 'transfer', sent_at: `${ago(28)}T09:00:00Z`, note: '', sender_name: 'Administrator Demo', status: 'primit', responded_at: `${ago(28)}T12:00:00Z`, invoices: ['i1'] },
      { id: 'p2', supplier_id: 'f1', amount_bani: 300000, method: 'transfer', sent_at: `${ago(1)}T09:00:00Z`, note: 'Website de prezentare', sender_name: 'Administrator Demo', status: 'trimis', responded_at: null, invoices: ['i5'] },
    ],
    requests: [{ id: 'r1', client: 'c1', service: 'v2', status: 'noua', at: `${ago(1)}T11:00:00Z` }],
    members: [
      member('m1', 'furnizor@example.com', 'furnizor', 'Alex Demo', true, 'f1'), member('m2', 'social@example.com', 'furnizor', 'Dana Demo', true, 'f2'),
      member('m3', 'client@example.com', 'client', 'Cafeneaua Demo', true, 'c1'), member('m4', 'florarie@example.com', 'client', 'Florăria Test', false, 'c3'),
    ],
  }
}

type Args = Record<string, any>

/** Răspunde în locul bazei de date, cu aceleași forme de date. */
export function demoRpc(fn: string, a: Args = {}): unknown {
  const d = (db ??= seed())
  const t = todayISO()
  const m0 = monthStart(t)
  const inMonth = (iso: string | null) => !!iso && iso.slice(0, 7) === t.slice(0, 7)
  const client = (x: string) => d.clients.find((c) => c.id === x)!
  const supplier = (x: string) => d.suppliers.find((c) => c.id === x)!
  const service = (x: string) => d.services.find((c) => c.id === x)!
  const subOf = (i: Inv) => d.subs.find((x) => x.id === i.sub)!
  const svcOf = (i: Inv) => service(subOf(i).service)
  const late = (i: Inv) => !i.paid_at && i.due_date < t
  const invoice = (x: string) => d.invoices.find((i) => i.id === x)!
  const toInvoice = ({ sub: _s, payout: _p, ...i }: Inv): Invoice => {
    const src = invoice(i.id)
    return { ...i, service_name: svcOf(src).name, amount_bani: svcOf(src).price, status: i.paid_at ? 'platita' : late(src) ? 'restanta' : 'de_plata', days_late: late(src) ? daysBetween(i.due_date, t) : 0 }
  }
  const itemOf = (i: Inv) => ({ client_name: client(subOf(i).client).name, service_name: svcOf(i).name, share_bani: svcOf(i).share })
  const toPayout = ({ invoices, ...p }: Pay): Payout => ({ ...p, supplier_name: supplier(p.supplier_id).name, items: invoices.map((x) => itemOf(invoice(x))) })
  const payouts = (s?: string) => d.payouts.filter((p) => !s || p.supplier_id === s).sort((x, y) => y.sent_at.localeCompare(x.sent_at)).map(toPayout)
  const ofClient = (c: string) => d.invoices.filter((i) => subOf(i).client === c)
  const overdueOf = (c: string) => ofClient(c).filter(late)

  const money = (s: string): MoneyItem[] => [
    ...d.invoices.filter((i) => svcOf(i).supplier === s && (inMonth(i.issue_date) || !i.payout || d.payouts.find((p) => p.id === i.payout)?.status !== 'primit')).map((i): MoneyItem => {
      const p = d.payouts.find((x) => x.id === i.payout)
      return { ...itemOf(i), bill_date: i.issue_date, carried: !inMonth(i.issue_date), status: p ? (p.status === 'primit' ? 'primit' : 'trimis') : i.paid_at ? 'de_trimis' : 'asteapta_client' }
    }),
    ...d.subs.filter((x) => service(x.service).supplier === s && inMonth(x.next)).map((x): MoneyItem =>
      ({ client_name: client(x.client).name, service_name: service(x.service).name, share_bani: service(x.service).share, bill_date: x.next!, carried: false, status: 'urmeaza' })),
  ]
  const jobs = (): MonthJob[] => {
    const job = (x: Sub, date: string, paid: boolean): MonthJob => {
      const v = service(x.service)
      return { subscription_id: x.id, client_id: x.client, client_name: client(x.client).name, service_id: v.id, service_name: v.name, cycle: v.cycle, bill_date: date, amount_bani: v.price, paid, shares: [{ supplier_id: v.supplier, name: supplier(v.supplier).name, is_owner: false, bani: v.share }] }
    }
    return [...d.invoices.filter((i) => inMonth(i.issue_date)).map((i) => job(subOf(i), i.issue_date, !!i.paid_at)), ...d.subs.filter((x) => inMonth(x.next)).map((x) => job(x, x.next!, false))]
  }

  /** Serviciu nou la un client: factura se emite din prima zi, ca în baza de date. */
  const subscribe = (c: string, s: string, start: string) => {
    const cycle = service(s).cycle, sid = id('a')
    let next: string | null = start
    const step = () => (cycle === 'o_data' ? null : cycle === 'lunar' ? monthLater(next!) : day(next!, 365))
    while (next && next < t && cycle !== 'o_data') next = step()
    d.subs.push({ id: sid, client: c, service: s, start, next, progress: 0, stage: 'Urmează să înceapă', updated: new Date().toISOString(), done: '', todo: '' })
    if (next === t || (next && next < t)) {
      d.invoices.push({ id: id('i'), number: `DEMO-${String(d.invoices.length + 1).padStart(4, '0')}`, sub: sid, issue_date: t, due_date: day(t, 10), paid_at: null, delay_reason: null, delay_reason_at: null, admin_note: null, client_paid_at: null, client_paid_code: null, client_paid_proof: null, file_path: null, file_name: null, payout: null })
      d.subs[d.subs.length - 1].next = step()
    }
    return sid
  }

  switch (fn) {
    case 'me': {
      const base = { id: 'demo', email: DEMO_EMAIL, client_id: null, supplier_id: null, client_name: null, supplier_name: null }
      if (role === 'client') return { ...base, role, display_name: client('c1').contact, client_id: 'c1', client_name: client('c1').name } satisfies Me
      if (role === 'furnizor') return { ...base, role, display_name: supplier('f1').name, supplier_id: 'f1', supplier_name: supplier('f1').name } satisfies Me
      return { ...base, role: 'admin', display_name: 'Administrator Demo' } satisfies Me
    }
    case 'admin_overview': {
      const all = jobs()
      const collected = sum(d.invoices.filter((i) => inMonth(i.paid_at)), (i) => svcOf(i).price)
      const expected = sum(all, (j) => j.amount_bani), out = sum(all, (j) => j.shares[0].bani)
      const overdue = d.clients.filter((c) => overdueOf(c.id).length).map((c) => {
        const x = overdueOf(c.id)
        return { client_id: c.id, client_name: c.name, amount_bani: sum(x, (i) => svcOf(i).price), invoices: x.length, days_late: Math.max(...x.map((i) => daysBetween(i.due_date, t))), has_reason: x.some((i) => i.delay_reason) }
      })
      return { today: t, month_start: m0, collected_bani: collected, collected_prev_month_bani: 0, expected_bani: expected, supplier_payments_bani: out, owner_income_bani: 0, profit_bani: expected - out,
        suppliers: d.suppliers.map((s) => ({ id: s.id, name: s.name, amount_bani: sum(all.filter((j) => j.shares[0].supplier_id === s.id), (j) => j.shares[0].bani) })),
        overdue_total_bani: sum(overdue, (o) => o.amount_bani), overdue, pending_requests: d.requests.filter((r) => r.status === 'noua').length } satisfies AdminOverview
    }
    case 'month_jobs': return jobs()
    case 'client_view': {
      const c = client(a.p_client), x = overdueOf(c.id), mine = d.subs.filter((s) => s.client === c.id && !(s.ended && s.ended < t))
      return {
        client: { id: c.id, name: c.name, contact_name: c.contact, phone: c.phone, email: c.email, invited_at: null, has_logged_in: c.seen },
        subscriptions: mine.map((s) => { const v = service(s.service); return { id: s.id, service_id: v.id, service_name: v.name, supplier_name: role === 'client' ? null : supplier(v.supplier).name, price_bani: v.price, cycle: v.cycle, start_date: s.start, next_billing: s.next, ended_at: s.ended ?? null, progress: s.progress, stage: s.stage, progress_updated_at: s.updated } }),
        available_services: d.services.filter((v) => v.offered && !mine.some((s) => s.service === v.id)).map((v) => ({ id: v.id, name: v.name, description: v.description, price_bani: v.price, cycle: v.cycle, requested: d.requests.some((r) => r.client === c.id && r.service === v.id && r.status === 'noua') })),
        invoices: ofClient(c.id).sort((p, q) => q.issue_date.localeCompare(p.issue_date)).map(toInvoice),
        overdue: { count: x.length, amount_bani: sum(x, (i) => svcOf(i).price), days_late: x.length ? Math.max(...x.map((i) => daysBetween(i.due_date, t))) : 0 },
      } satisfies ClientView
    }
    case 'supplier_view': {
      const s = supplier(a.p_supplier), items = money(s.id).filter((x) => !x.carried)
      const by = (...st: MoneyItem['status'][]) => sum(items.filter((x) => st.includes(x.status)), (x) => x.share_bani)
      const total = sum(items, (x) => x.share_bani), received = by('primit')
      return {
        supplier: { ...s, phone: '', email: null, is_owner: false }, month_start: m0,
        month: { total_bani: total, paid_by_clients_bani: by('primit', 'trimis', 'de_trimis'), pending_bani: total - received, received_bani: received, sent_bani: by('trimis') },
        payouts: payouts(s.id),
        rows: d.subs.filter((x) => service(x.service).supplier === s.id).map((x) => { const v = service(x.service); return { subscription_id: x.id, client_id: x.client, client_name: client(x.client).name, service_name: v.name, cycle: v.cycle, share_bani: v.share, later_share_bani: v.share, price_bani: null, next_billing: x.next, ended_at: x.ended ?? null, progress: x.progress, stage: x.stage, progress_updated_at: x.updated, client_late: null, partners: null, is_new: false, start_date: x.start } }),
        services: [],
      } satisfies SupplierView
    }
    case 'supplier_summary': {
      const c = money(a.p_supplier).filter((x) => x.carried)
      return { carried_bani: sum(c, (x) => x.share_bani), carried_received_bani: sum(c.filter((x) => x.status === 'primit'), (x) => x.share_bani), history: [] } satisfies SupplierSummary
    }
    case 'supplier_money_items': return money(a.p_supplier)
    case 'work_notes': return Object.fromEntries(d.subs.map((x) => [x.id, { done_text: x.done, next_text: x.todo, by: '', history: [] }]))
    case 'clients_list': return d.clients.map((c): ClientRow => {
      const subs = d.subs.filter((s) => s.client === c.id), x = overdueOf(c.id)
      return { id: c.id, name: c.name, contact_name: c.contact, phone: c.phone, email: c.email, services: subs.length, monthly_bani: sum(subs.filter((s) => s.next), (s) => service(s.service).price), next_billing: subs.map((s) => s.next).filter((n): n is string => !!n).sort()[0] ?? null,
        overdue_bani: sum(x, (i) => svcOf(i).price), days_late: x.length ? Math.max(...x.map((i) => daysBetween(i.due_date, t))) : null, has_reason: x.some((i) => i.delay_reason), in_progress: subs.some((s) => s.progress < 100), invited_at: c.seen ? null : `${t}T08:00:00Z`, has_logged_in: c.seen, services_detail: [] }
    })
    case 'suppliers_list': return d.suppliers.map((s): SupplierRow => {
      const subs = d.subs.filter((x) => service(x.service).supplier === s.id)
      return { ...s, phone: '', email: null, is_owner: false, clients: new Set(subs.map((x) => x.client)).size, services: subs.length, month_bani: sum(money(s.id), (x) => x.share_bani) }
    })
    case 'client_finished': return []
    case 'requests_list': return d.requests.map((r): RequestRow => { const v = service(r.service); return { id: r.id, status: r.status, created_at: r.at, client_id: r.client, client_name: client(r.client).name, service_id: v.id, service_name: v.name, price_bani: v.price, cycle: v.cycle, supplier_name: supplier(v.supplier).name } })
    case 'services_catalog': return d.services.map((v): CatalogService => ({ id: v.id, name: v.name, description: v.description, supplier_id: v.supplier, supplier_name: supplier(v.supplier).name, price_bani: v.price, share_bani: v.share, cycle: v.cycle, active: v.offered, shares: (v.shares ?? [{ supplier_id: v.supplier, share_bani: v.share }]).map((x) => ({ ...x, supplier_name: supplier(x.supplier_id).name })), pick_one: v.pick ?? false, profit_bani: v.price - v.share, subscriptions: d.subs.filter((s) => s.service === v.id).length }))
    case 'members_list': return [...d.members]
    case 'payouts_overview': {
      const open = d.invoices.filter((i) => !i.payout)
      const list = d.suppliers.map((s) => {
        const mine = open.filter((i) => svcOf(i).supplier === s.id), due = mine.filter((i) => i.paid_at), wait = mine.filter((i) => !i.paid_at)
        return { id: s.id, name: s.name, due_bani: sum(due, (i) => svcOf(i).share), items: due.map(itemOf), waiting_bani: sum(wait, (i) => svcOf(i).share), waiting_clients: wait.map((i) => itemOf(i).client_name), waiting_items: wait.map(itemOf) }
      })
      const sent = d.payouts.filter((p) => inMonth(p.sent_at.slice(0, 10)))
      return { month_start: m0, due_bani: sum(list, (s) => s.due_bani), waiting_bani: sum(list, (s) => s.waiting_bani), sent_month_bani: sum(sent, (p) => p.amount_bani), received_month_bani: sum(sent.filter((p) => p.status === 'primit'), (p) => p.amount_bani), suppliers: list, payouts: payouts() } satisfies PayoutsOverview
    }
    case 'payout_open_items': return d.invoices.filter((i) => !i.payout).map((i): PayoutOpenItem => ({ supplier_id: svcOf(i).supplier, invoice_id: i.id, ...itemOf(i), period_start: i.issue_date, client_paid: !!i.paid_at }))

    // ---------- modificări (doar în memorie) ----------
    case 'respond_payout': {
      const p = d.payouts.find((x) => x.id === a.p_payout)!
      p.status = a.p_received ? 'primit' : 'neprimit'; p.responded_at = new Date().toISOString()
      return toPayout(p)
    }
    case 'update_progress': Object.assign(d.subs.find((x) => x.id === a.p_sub)!, { progress: a.p_progress, stage: a.p_stage, done: a.p_done, todo: a.p_next, updated: new Date().toISOString() }); return null
    case 'request_service': d.requests.push({ id: id('r'), client: 'c1', service: a.p_service, status: 'noua', at: new Date().toISOString() }); return null
    case 'client_report_payment': Object.assign(invoice(a.p_invoice), { client_paid_at: new Date().toISOString(), client_paid_code: a.p_code }); return null
    case 'clear_client_payment': Object.assign(invoice(a.p_invoice), { client_paid_at: null, client_paid_code: null }); return null
    case 'set_delay_reason': Object.assign(invoice(a.p_invoice), { delay_reason: a.p_text, delay_reason_at: new Date().toISOString() }); return null
    case 'set_admin_note': invoice(a.p_invoice).admin_note = a.p_text; return null
    case 'mark_invoice_paid': invoice(a.p_invoice).paid_at = a.p_paid_at; return null
    case 'unmark_invoice_paid': invoice(a.p_invoice).paid_at = null; return null
    case 'resolve_request': {
      const r = d.requests.find((x) => x.id === a.p_request)!
      r.status = a.p_approve ? 'aprobata' : 'respinsa'
      if (a.p_approve) subscribe(r.client, r.service, t)
      return null
    }
    case 'send_payouts': return (a.p_items as { supplier_id: string; amount_bani: number; invoice_ids?: string[] }[]).map((x) => {
      const pid = id('p')
      d.payouts.push({ id: pid, supplier_id: x.supplier_id, amount_bani: x.amount_bani, method: a.p_method, sent_at: new Date().toISOString(), note: a.p_note, sender_name: 'Administrator Demo', status: 'trimis', responded_at: null, invoices: x.invoice_ids ?? [] })
      for (const i of x.invoice_ids ?? []) invoice(i).payout = pid
      return pid
    })
    case 'cancel_payout': d.payouts = d.payouts.filter((p) => p.id !== a.p_payout); for (const i of d.invoices) if (i.payout === a.p_payout) i.payout = null; return null
    case 'add_member': {
      const mid = id('m')
      d.members.push({ id: mid, email: a.p_email, role: a.p_role, display_name: a.p_display_name, client_id: a.p_client, supplier_id: a.p_supplier, client_name: a.p_client ? client(a.p_client).name : null, supplier_name: a.p_supplier ? supplier(a.p_supplier).name : null, has_logged_in: false })
      return mid
    }
    case 'save_client': {
      const v = { name: a.p_name, contact: a.p_contact_name, phone: a.p_phone, email: a.p_email }
      if (a.p_id) { Object.assign(client(a.p_id), v); return a.p_id }
      const cid = id('c')
      d.clients.push({ id: cid, ...v, seen: false })
      return cid
    }
    case 'delete_client': {
      const subs = new Set(d.subs.filter((x) => x.client === a.p_client).map((x) => x.id))
      const gone = new Set(d.invoices.filter((i) => subs.has(i.sub)).map((i) => i.id))
      d.payouts = d.payouts.filter((p) => !p.invoices.some((i) => gone.has(i)))
      d.invoices = d.invoices.filter((i) => !gone.has(i.id)); d.subs = d.subs.filter((x) => !subs.has(x.id))
      d.requests = d.requests.filter((r) => r.client !== a.p_client); d.members = d.members.filter((m) => m.client_id !== a.p_client); d.clients = d.clients.filter((c) => c.id !== a.p_client)
      return null
    }
    case 'save_supplier': {
      const v = { name: a.p_name, specialty: a.p_specialty }
      if (a.p_id) { Object.assign(supplier(a.p_id), v); return a.p_id }
      const fid = id('f')
      d.suppliers.push({ id: fid, ...v })
      return fid
    }
    case 'save_service': {
      const shares = [...a.p_shares].sort((x, y) => y.share_bani - x.share_bani)
      const v = { name: a.p_name, description: a.p_description, supplier: shares[0].supplier_id, price: a.p_price_bani, share: a.p_pick_one ? shares[0].share_bani : sum(shares, (x) => x.share_bani), cycle: a.p_cycle, offered: a.p_active, shares: a.p_shares, pick: a.p_pick_one }
      if (a.p_id) { Object.assign(service(a.p_id), v); return a.p_id }
      const vid = id('v')
      d.services.push({ id: vid, ...v })
      return vid
    }
    case 'add_subscription': {
      let sid = a.p_service
      // preț special: un pachet doar pentru clientul ăsta
      if (a.p_price_bani != null || a.p_share_bani != null) {
        const v = service(sid)
        sid = id('v')
        d.services.push({ ...v, id: sid, offered: false, price: a.p_price_bani ?? v.price, share: a.p_share_bani ?? v.share, shares: undefined, pick: false, supplier: a.p_supplier ?? v.supplier })
      }
      const r = d.requests.find((x) => x.client === a.p_client && x.service === a.p_service && x.status === 'noua')
      if (r) r.status = 'aprobata'
      return subscribe(a.p_client, sid, a.p_start)
    }
    case 'end_subscription': Object.assign(d.subs.find((x) => x.id === a.p_sub)!, { ended: a.p_end, next: null }); return null
    case 'set_invoice_file': Object.assign(invoice(a.p_invoice), { file_path: a.p_path, file_name: a.p_name }); return null
    case 'remove_member': d.members = d.members.filter((m) => m.id !== a.p_member); return null
    default: return null
  }
}
