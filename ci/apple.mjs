// Verifică cheia App Store Connect, înregistrează id-ul aplicației (cu notificări) și caută aplicația.
// Cheia vine din GitHub → Settings → Secrets; nu se scrie nicăieri și nu apare în jurnal.
import { sign, createPrivateKey } from 'node:crypto'
import { appendFileSync } from 'node:fs'

const BUNDLE = 'ro.electrofield.projectx'
const { ASC_KEY_ID: kid, ASC_ISSUER_ID: iss, ASC_KEY_P8: p8, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env
const out = (k, v) => GITHUB_OUTPUT && appendFileSync(GITHUB_OUTPUT, `${k}=${v}\n`)
const say = (t) => { console.log(t); if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${t}\n\n`) }
const stop = (t) => { say(`❌ ${t}`); out('ready', 'false'); process.exit(1) }

const missing = Object.entries({ ASC_KEY_ID: kid, ASC_ISSUER_ID: iss, ASC_KEY_P8: p8 }).filter(([, v]) => !v?.trim()).map(([k]) => k)
if (missing.length) stop(`Lipsesc din Settings → Secrets → Actions: ${missing.join(', ')}`)

const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')
let token
try {
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'ES256', kid: kid.trim(), typ: 'JWT' })}.${b64({ iss: iss.trim(), iat: now, exp: now + 900, aud: 'appstoreconnect-v1' })}`
  token = `${body}.${sign('sha256', Buffer.from(body), { key: createPrivateKey(p8.trim() + '\n'), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
} catch {
  stop('ASC_KEY_P8 nu e bun: trebuie tot textul din fișierul .p8, cu rândurile BEGIN și END.')
}

async function asc(path, body) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify({ data: body }),
  })
  const j = await r.json().catch(() => ({}))
  if (r.status === 401) stop('Apple nu acceptă cheia. Verifică ASC_KEY_ID și ASC_ISSUER_ID.')
  if (!r.ok) stop(`Apple a răspuns ${r.status}: ${(j.errors ?? []).map((e) => e.detail).join(' ')}`)
  return j.data
}

let bundle = (await asc(`bundleIds?filter[identifier]=${BUNDLE}&limit=50`)).find((b) => b.attributes.identifier === BUNDLE)
if (!bundle) {
  bundle = await asc('bundleIds', { type: 'bundleIds', attributes: { identifier: BUNDLE, name: 'Project X', platform: 'IOS' } })
  say(`✅ Am înregistrat ${BUNDLE} la Apple.`)
}
const caps = await asc(`bundleIds/${bundle.id}/bundleIdCapabilities`)
if (!caps.some((c) => c.attributes.capabilityType === 'PUSH_NOTIFICATIONS')) {
  await asc('bundleIdCapabilities', { type: 'bundleIdCapabilities', attributes: { capabilityType: 'PUSH_NOTIFICATIONS' }, relationships: { bundleId: { data: { type: 'bundleIds', id: bundle.id } } } })
}
out('team', bundle.attributes.seedId)

// doar numărăm certificatele, ca să știm dacă limita e atinsă (numele nu se afișează: jurnalul e public)
const certs = await asc('certificates?limit=200')
const kinds = certs.map((c) => `${c.attributes.certificateType} până la ${c.attributes.expirationDate?.slice(0, 10)}`)
say(`Certificate în cont: ${certs.length}${certs.length ? ` (${kinds.join('; ')})` : ''}`)

const app = (await asc(`apps?filter[bundleId]=${BUNDLE}`)).find((a) => a.attributes.bundleId === BUNDLE)
if (!app) stop(`Cheia e bună. Mai trebuie creată aplicația: appstoreconnect.apple.com → Apps → + → New App → Bundle ID „${BUNDLE}”. Apoi pornește din nou.`)
if (process.env.CE === 'stare') {
  const builds = await asc(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=5&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption`)
  if (!builds.length) say('Nicio versiune vizibilă încă: Apple o procesează.')
  for (const b of builds) {
    const beta = await asc(`builds/${b.id}/buildBetaDetail`)
    say(`Versiunea ${b.attributes.version}: ${b.attributes.processingState}, intern ${beta?.attributes.internalBuildState}, extern ${beta?.attributes.externalBuildState}, urcată ${b.attributes.uploadedDate}`)
  }
  const groups = await asc(`apps/${app.id}/betaGroups?fields[betaGroups]=isInternalGroup,hasAccessToAllBuilds`)
  say(`Grupuri de testeri: ${groups.length} (${groups.map((g) => `${g.attributes.isInternalGroup ? 'intern' : 'extern'}${g.attributes.hasAccessToAllBuilds ? ', primește tot' : ''}`).join('; ')})`)
  out('ready', 'false')
  process.exit(0)
}
say(`✅ Totul e legat: ${app.attributes.name}. Pornește construcția pentru TestFlight.`)
out('ready', 'true')
