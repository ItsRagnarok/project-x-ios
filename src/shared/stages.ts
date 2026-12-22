import type { Cycle } from './types'

/** Stadiile tipice pe fiecare fel de serviciu (comune: site și aplicația de telefon). */
export type Preset = { stage: string; progress: number; tip?: string }
const P = (rows: [string, number, string?][]): Preset[] => rows.map(([stage, progress, tip]) => ({ stage, progress, tip }))

// fiecare stadiu are și un sfat scurt: ce înseamnă concret și ce să nu uiți
const PRESETS = {
  seo: P([
    ['Urmează să înceapă', 0],
    ['Audit SEO tehnic', 10, 'Verifică indexarea în Search Console, erorile 404, viteza pe mobil, sitemap-ul și robots.txt.'],
    ['Cercetare cuvinte cheie', 20, 'Alege 10–20 de cuvinte cheie cu volum bun și concurență mică; notează pagina potrivită pentru fiecare.'],
    ['Optimizare on-page (titluri, meta, structură)', 40, 'Titluri și descrieri meta unice, un singur H1 pe pagină, texte alternative la imagini, linkuri interne.'],
    ['Conținut nou / articole', 55, 'Măcar 1–2 articole sau pagini noi pe cuvintele cheie alese.'],
    ['Link building', 70, 'Caută linkuri din site-uri relevante (parteneri, directoare locale, articole de presă).'],
    ['Monitorizare poziții și Search Console', 85, 'Compară pozițiile și click-urile cu luna trecută; notează ce a crescut și ce a scăzut.'],
    ['Raport lunar trimis', 100, 'Trimite clientului un raport scurt: ce ai făcut, rezultate, ce urmează luna viitoare.'],
  ]),
  mentenantaWeb: P([
    ['Urmează să înceapă', 0],
    ['Backup și verificare securitate', 15, 'Backup complet (fișiere și bază de date) păstrat în afara serverului; verifică SSL-ul, conturile de admin și scanează de malware.'],
    ['Actualizări (platformă, teme, module)', 35, 'Actualizează platforma, tema și modulele după backup, apoi verifică paginile principale și coșul.'],
    ['Verificare viteză și erori', 55, 'Testează viteza pe mobil (PageSpeed), linkurile rupte și erorile din consolă; repară ce e urgent.'],
    ['Modificări cerute de client', 75, 'Rezolvă cererile clientului din luna asta și confirmă-le cu el.'],
    ['Monitorizare funcționare (uptime)', 90, 'Verifică dacă site-ul a fost căzut luna asta, formularele de contact și e-mailurile trimise.'],
    ['Luna încheiată, raport trimis', 100, 'Trimite raportul lunii: backup, actualizări, ce s-a reparat, recomandări.'],
  ]),
  implementareWeb: P([
    ['Urmează să înceapă', 0], ['Brief și strategie', 5], ['Structură și wireframe', 15], ['Design (UI)', 30],
    ['Dezvoltare front-end', 45], ['Funcționalități și back-end', 60], ['Produse, conținut și plăți', 70],
    ['Testare (desktop, mobil, viteză)', 85], ['Lansare (domeniu, SSL, SEO de bază)', 95], ['Predat clientului', 100],
  ]),
  implementarePlatforma: P([
    ['Urmează să înceapă', 0], ['Analiza nevoilor și a fluxurilor', 10], ['Arhitectură și bază de date', 20],
    ['Design interfață', 30], ['Dezvoltare module', 55], ['Integrări (plăți, e-mail, API)', 70],
    ['Import date și configurare', 80], ['Testare cu utilizatorii', 90], ['Lansare și instruire', 100],
  ]),
  mentenantaPlatforma: P([
    ['Urmează să înceapă', 0],
    ['Monitorizare și backup', 15, 'Backup la baza de date și verifică dacă backup-urile automate chiar rulează; uită-te prin jurnalele de erori.'],
    ['Remediere erori', 35, 'Rezolvă erorile găsite și pe cele raportate de utilizatori, începând cu cele care blochează lucrul.'],
    ['Actualizări de securitate', 50, 'Actualizează pachetele și dependențele cu probleme de securitate; verifică accesul și parolele.'],
    ['Îmbunătățiri / funcții noi', 75, 'Lucrează la îmbunătățirile cerute de client, câte una pe rând, testate înainte de publicare.'],
    ['Suport utilizatori', 90, 'Răspunde la întrebările utilizatorilor și notează ce se repetă: acolo trebuie îmbunătățit ceva.'],
    ['Luna încheiată, raport trimis', 100, 'Trimite raportul lunii: erori rezolvate, actualizări, ce s-a adăugat, ce propui pentru luna viitoare.'],
  ]),
  social: P([
    ['Urmează să înceapă', 0],
    ['Strategie și calendar de conținut', 15, 'Stabilește temele lunii și calendarul postărilor (zile, formate, campanii).'],
    ['Creare conținut (design, texte)', 45, 'Pregătește postările din calendar, cu texte și vizualuri gata de aprobat.'],
    ['Aprobare client', 65, 'Trimite clientului tot pachetul o dată, ca să nu întârzie publicarea.'],
    ['Programare și publicare', 85, 'Programează postările și răspunde la comentarii și mesaje.'],
    ['Luna încheiată, raport trimis', 100, 'Raport cu urmăritori, reach și cele mai bune postări ale lunii.'],
  ]),
  socialFilmari: P([
    ['Urmează să înceapă', 0],
    ['Strategie și calendar de conținut', 10, 'Stabilește temele lunii și ce clipuri se filmează.'],
    ['Scenarii / scripturi', 25, 'Scrie scripturile și trimite-le la aprobare înainte de filmare.'],
    ['Filmare', 40, 'Filmează tot materialul lunii într-o zi sau două, după listă.'],
    ['Editare video și design', 60, 'Editează clipurile și pregătește copertele și textele.'],
    ['Aprobare client', 75, 'Trimite clientului clipurile o dată, cu calendarul de publicare.'],
    ['Programare și publicare', 90, 'Programează clipurile și răspunde la comentarii și mesaje.'],
    ['Luna încheiată, raport trimis', 100, 'Raport cu vizualizări, urmăritori noi și cele mai bune clipuri.'],
  ]),
  email: P([
    ['Urmează să înceapă', 0],
    ['Segmentare listă', 15, 'Curăță lista (adrese invalide, dezabonați) și împarte-o pe grupuri.'],
    ['Calendar campanii', 30, 'Stabilește ce campanii pleacă luna asta și în ce zile.'],
    ['Design și text', 50, 'Scrie subiectul, textul și pregătește designul pentru fiecare campanie.'],
    ['Testare și aprobare', 65, 'Trimite-ți un test pe telefon și pe calculator, apoi cere aprobarea clientului.'],
    ['Trimis', 80, 'Trimite campaniile la ora la care lista deschide cel mai des.'],
    ['Raport (deschideri, click-uri)', 100, 'Raport cu deschideri, click-uri, vânzări și ce merge mai bine.'],
  ]),
  reclame: P([
    ['Urmează să înceapă', 0],
    ['Audit cont și pixel / tracking', 10, 'Verifică pixelul, conversiile și plata contului de reclame.'],
    ['Strategie și public țintă', 25, 'Stabilește bugetul, obiectivul și publicurile pentru luna asta.'],
    ['Creative (texte, vizuale)', 45, 'Pregătește 2–3 variante de reclamă ca să le poți compara.'],
    ['Campanii lansate', 60, 'Lansează campaniile și verifică după 24 de ore că rulează și se cheltuie bugetul.'],
    ['Optimizare buget și rezultate', 80, 'Oprește reclamele slabe și mută bugetul pe cele care aduc rezultate.'],
    ['Luna încheiată, raport trimis', 100, 'Raport cu bani cheltuiți, rezultate, cost pe rezultat și ce schimbi luna viitoare.'],
  ]),
  proiect: P([
    ['Urmează să înceapă', 0], ['Strângem informațiile', 10], ['Concept / propunere', 25], ['În lucru', 50],
    ['Trimis spre aprobare', 75], ['Ultimele modificări', 90], ['Finalizat', 100],
  ]),
  lunar: P([
    ['Urmează să înceapă', 0],
    ['Planificăm luna', 20, 'Stabilește cu clientul ce se face luna asta.'],
    ['Pregătim materialele', 45, 'Pregătește tot ce e nevoie și trimite la aprobare.'],
    ['Publicat / campanie activă', 70, 'Publică sau pornește ce s-a aprobat.'],
    ['Raport în lucru', 90, 'Strânge cifrele lunii.'],
    ['Luna încheiată, raport trimis', 100, 'Trimite raportul lunii.'],
  ]),
}

/** Alege stadiile după numele serviciului (și dacă e o dată sau lunar). */
export function stagePresets(cycle: Cycle | undefined, serviceName = ''): Preset[] {
  const n = serviceName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const platform = /crm|platform/.test(n)
  if (/seo/.test(n)) return PRESETS.seo
  if (/mentenant/.test(n)) return platform ? PRESETS.mentenantaPlatforma : PRESETS.mentenantaWeb
  if (/implementare|website|site|magazin|shop/.test(n)) return platform ? PRESETS.implementarePlatforma : PRESETS.implementareWeb
  if (platform) return cycle === 'o_data' ? PRESETS.implementarePlatforma : PRESETS.mentenantaPlatforma
  if (/email|newsletter/.test(n)) return PRESETS.email
  if (/reclam|ads|campanii/.test(n)) return PRESETS.reclame
  if (/organic|smm|social|faceless|continut/.test(n)) return /cu filmari/.test(n) ? PRESETS.socialFilmari : PRESETS.social
  return cycle === 'o_data' ? PRESETS.proiect : PRESETS.lunar
}
