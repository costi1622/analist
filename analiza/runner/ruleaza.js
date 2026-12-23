// © 2026 Constantin Enache. Toate drepturile rezervate. Fără licență: vezi LICENSE.
// Punctul de intrare pentru GitHub Actions: `node runner/ruleaza.js`.
// Stocarea e chiar repo-ul, CRIPTAT: date/*.enc (AES-256-GCM cu DATA_KEY).
// În clar rămân doar:
//   date/stare.json          starea conexiunilor (fără sume), pentru ecranul de pornire
//   date/cheie-publica.pem   cheia publică a telefonului (publică prin natura ei)
//   date/inflatie.json       rata publică Eurostat pentru România, actualizată separat
// Criptat, în plus: date/raport-intrare.enc = ponderi și semnale pentru raportul de dimineață (din 0.49; înainte era în clar).
// date/utilizator.enc = starea comună a dispozitivelor (jurnal, plan bifat, lecții, decizii), vezi stare.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ruleaza, pushInfo } from './analiza.js';
import { avertizariPortofoliu, curataTinteProprii, curataPensie } from './engine.js';
import { aplicaPush, trimite } from './notificari.js';
import { pazaRetea } from './paza.js';
import { cheieDate, cripteaza, decripteaza, PEM_OK } from './seif.js';
import { imbinaStare, modulRularii } from './stare.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'date');
fs.mkdirSync(DIR, { recursive: true });
const scrie = (f, t) => fs.writeFileSync(path.join(DIR, f), t);
const citeste = f => { try { return fs.readFileSync(path.join(DIR, f), 'utf8'); } catch { return null; } };
const env = process.env;
// Modul vine din butoanele aplicației: acceptăm doar valorile cunoscute; orice altceva devine analiza obișnuită.
if (!['zi', 'test', 'intraday', 'profil', 'pushtest', 'sync'].includes(env.MOD)) env.MOD = 'zi';
// Profilul trimis de aplicație: limită de mărime, ca să nu poată umple memoria.
if (env.PROFIL_NOU && env.PROFIL_NOU.length > 20000) { console.log('::warning::Profil prea mare; ignorat.'); env.PROFIL_NOU = ''; }
if (env.STARE_NOUA && env.STARE_NOUA.length > 65000) { console.log('::warning::Starea trimisă e prea mare; ignorată.'); env.STARE_NOUA = ''; }

let cheie;
try { cheie = await cheieDate(env.DATA_KEY); }
catch (e) {
  scrie('stare.json', JSON.stringify({ generat: new Date().toISOString(), erori: [e.message], conexiuni: { seif: { stare: 'lipsa', mesaj: 'Adaugă secretul DATA_KEY: cheia de date generată în aplicație.' } } }, null, 1));
  console.log(`::error::${e.message}`); process.exit(1);
}

const FIS = { snapshot: 'snapshot.enc', istoric: 'istoric.enc', intraday: 'intraday.enc', realizat: 'realizat.enc', jurnalNotif: 'notificari.enc' }; // restul -> cache.enc
const dec = async f => { const t = citeste(f); return t ? decripteaza(cheie, t) : null; };
let cache = {};
try { cache = JSON.parse(await dec('cache.enc') || '{}'); }
catch { console.log('::error::Datele existente nu se pot decripta cu DATA_KEY actuală. A fost schimbată cheia?'); process.exit(1); }

// v0.49: datele trimise din aplicație (profil, stare, cheie) poartă în textul criptat scopul și ora trimiterii.
// Inputurile unei rulări apar în jurnalul ei din GitHub: cine are acces la Actions le-ar putea retrimite mai târziu (un profil vechi,
// cheia unui telefon vechi). Acum o copie e refuzată dacă are alt scop, are peste 6 ore sau nu e mai nouă decât ultima acceptată.
// Formatul vechi (fără oră) mai e primit doar până la primul mesaj nou: apoi aplicația e la zi și nu mai are de ce să-l trimită.
class InputRefuzat extends Error {}
async function citesteInput(scop, s) {
  const txt = await decripteaza(cheie, s); // aruncă dacă nu e criptat cu DATA_KEY
  let o = null; try { o = JSON.parse(txt); } catch {}
  const ult = cache.inputT && typeof cache.inputT === 'object' ? cache.inputT : {};
  if (!o || typeof o !== 'object' || typeof o._t !== 'string') {
    if (Object.keys(ult).length) throw new InputRefuzat('format vechi, fără oră');
    return scop === 'cheie' ? txt : o;
  }
  if (o._scop !== scop) throw new InputRefuzat(`trimis pentru „${String(o._scop).slice(0, 12)}”, nu pentru „${scop}”`);
  const t = Date.parse(o._t);
  if (!Number.isFinite(t) || t < Date.now() - 6 * 3600e3 || t > Date.now() + 30 * 60e3) throw new InputRefuzat('ora trimiterii e în afara ferestrei de 6 ore');
  if (ult[scop] && o._t <= ult[scop]) throw new InputRefuzat('copie a unui mesaj deja folosit');
  cache.inputT = { ...ult, [scop]: o._t };
  if (scop === 'cheie') return typeof o.pem === 'string' ? o.pem : null;
  const { _scop, _t, ...rest } = o; return rest;
}
const motivInput = e => e instanceof InputRefuzat ? e.message : 'nu e criptat cu cheia de date';

// Cheia publică a telefonului (pentru raport), trimisă de aplicație la „Conectează și testează”. Din 0.38 vine criptată cu DATA_KEY:
// cine are doar un token GitHub (de exemplu cel din cron-job.org) nu poate înlocui cheia ca să primească el rapoartele.
if (env.CHEIE_PUBLICA) {
  let pem = null, motiv = 'nu e criptată cu cheia de date sau nu are formatul așteptat';
  try { pem = await citesteInput('cheie', env.CHEIE_PUBLICA); } catch (e) { if (e instanceof InputRefuzat) motiv = e.message; }
  if (pem && PEM_OK.test(pem)) scrie('cheie-publica.pem', pem.trim() + '\n');
  else console.log(`::warning::Cheia publică primită a fost ignorată: ${motiv}.`);
}
const store = {
  async get(k) { return k==='inflatiePublica' ? citeste('inflatie.json') : FIS[k] ? dec(FIS[k]) : (cache[k] ?? null); },
  async put(k, v) { if (FIS[k]) scrie(FIS[k], await cripteaza(cheie, v)); else cache[k] = v; },
};

let confirmareProfil = null;
// Profilul trimis din aplicație (orizont + suma lunară, alertele) și abonamentul la notificări, criptate cu DATA_KEY.
// Cele două părți se verifică separat: un profil lipsă sau greșit nu oprește abonamentul, și invers.
if (env.PROFIL_NOU) {
  let p = null;
  try { p = await citesteInput('profil', env.PROFIL_NOU); } catch (e) { console.log(`::warning::Profilul primit din aplicație a fost ignorat: ${motivInput(e)}.`); }
  if (p && p.push !== undefined) {
    cache.push = JSON.stringify(aplicaPush(cache.push, p.push, new Date().toISOString().slice(0, 10)));
    console.log('Notificări: preferințe actualizate din aplicație.');
  }
  if (p && p.anTinta !== undefined) try {
    if (typeof p.confirmare === 'string' && /^[a-f0-9-]{36}$/i.test(p.confirmare)) confirmareProfil = { id: p.confirmare, ok: false };
    const an = new Date().getUTCFullYear();
    if (!(Number.isInteger(p.anTinta) && p.anTinta > an && p.anTinta <= an + 50 && Number.isFinite(p.suma) && p.suma >= 10 && p.suma <= 100000)) throw new Error('valori în afara limitelor');
    const alerte = (Array.isArray(p.alerte) ? p.alerte : []).filter(a => a && /^[A-Z0-9.]{1,12}$/.test(a.s) && ['sub', 'peste'].includes(a.d) && Number.isFinite(a.p) && a.p > 0 && a.p < 1e7).slice(0, 30)
      .map(a => ({ s: a.s, d: a.d, p: +a.p }));
    const { ETF_CATALOG, ACTIUNI_CATALOG, FONDURI_LARGI } = await import('./config.js');
    const tintaETF = Number.isInteger(p.tintaETF) && p.tintaETF >= 0 && p.tintaETF <= 100 ? p.tintaETF : null;
    const alese = (Array.isArray(p.alese) ? p.alese : []).filter(k => ETF_CATALOG[k] || ACTIUNI_CATALOG[k]).slice(0, 10);
    const impartire = p.impartire === 'tinte' ? 'tinte' : 'echilibrat';
    let vechi; try { if (p.tinteProprii == null && cache.profil) vechi = JSON.parse(cache.profil); } catch {}
    const tinteProprii = p.tinteProprii ?? vechi?.tinteProprii, pensie = curataPensie(p.pensie);
    cache.profil = JSON.stringify({ anTinta: p.anTinta, suma: Math.round(p.suma), alerte, ...(tintaETF != null ? { tintaETF } : {}), alese, impartire,
      ...(FONDURI_LARGI.includes(p.reper) ? { reper: p.reper } : {}), ...(FONDURI_LARGI.includes(p.etfBaza) ? { etfBaza: p.etfBaza } : {}), ...(pensie ? { pensie } : {}),
      ...(tinteProprii !== undefined ? { tinteProprii: curataTinteProprii(tinteProprii) } : {}) });
    if (confirmareProfil) {
      confirmareProfil.ok = true;
      if (p.tinteProprii != null) confirmareProfil.tinteProprii = true;
    }
    console.log('Profil actualizat din aplicație.');
  } catch (e) { console.log(`::warning::Profilul primit din aplicație a fost ignorat: ${e.message}`); }
}

if (confirmareProfil) {
  scrie('cache.enc', await cripteaza(cheie, JSON.stringify(cache)));
  const confirmari = JSON.parse(await dec('profil-confirmari.enc') || '[]');
  scrie('profil-confirmari.enc', await cripteaza(cheie, JSON.stringify([...confirmari, confirmareProfil].slice(-20))));
}

// Starea comună a dispozitivelor: diferența trimisă de un dispozitiv se îmbină cu ce există (câștigă schimbarea cea mai nouă).
if (env.STARE_NOUA) {
  let d = null; try { d = await citesteInput('stare', env.STARE_NOUA); } catch (e) { console.log(`::warning::Starea trimisă a fost ignorată: ${motivInput(e)}.`); }
  if (d) { let v = null; try { v = JSON.parse(await dec('utilizator.enc') || 'null'); } catch {}
    scrie('utilizator.enc', await cripteaza(cheie, JSON.stringify(imbinaStare(v, d)))); console.log('Starea comună a dispozitivelor a fost actualizată.'); }
}
if (env.MOD === 'sync') { if (env.PROFIL_NOU || env.STARE_NOUA || env.CHEIE_PUBLICA) scrie('cache.enc', await cripteaza(cheie, JSON.stringify(cache))); console.log('Sincronizare salvată.'); process.exit(0); }

// O singură sarcină în cron-job.org (la fiecare 30 de minute, 9:15–23:45): prima rulare programată de după închiderea bursei US
// (23:00, ora României) devine analiza completă a zilei. Una pe zi: dacă a mai fost una în ultimele 3 ore, o rulare programată
// completă (de exemplu cea de rezervă din GitHub, 21:30 UTC) nu se mai repetă.
const PROGRAMAT = env.PROGRAMAT === '1' || env.GITHUB_EVENT_NAME === 'schedule';
const oraRo = (() => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return +p.hour; })();
const modReal = modulRularii({ mod: env.MOD, programat: PROGRAMAT, ora: oraRo, ultimaZi: cache.ultimaZi });
if (modReal === 'nimic') { console.log('Analiza completă a zilei a rulat deja. Nimic de făcut.'); process.exit(0); }
if (modReal !== env.MOD) { env.MOD = modReal; env.SCANARE = '1'; console.log('Rularea de după închidere: analiza completă a zilei.'); }
// pentru pasul „Anunță dacă analiza a eșuat”: doar analiza completă anunță (o rulare intraday se reia singură peste 30 de minute)
try { if (env.RUNNER_TEMP) fs.writeFileSync(path.join(env.RUNNER_TEMP, 'analist-mod'), env.MOD); } catch {}

// Starea fișierului stare.json, păstrând ce era (o rulare scurtă nu șterge conexiunile).
const stareVeche = () => { try { return JSON.parse(citeste('stare.json') || '{}'); } catch { return {}; } };
// La activarea, testul sau oprirea notificărilor din aplicație, conexiunea „push” din stare.json se actualizează imediat
// (înainte rămânea „Nu sunt activate” până la analiza de seară).
const stareCuPush = async (extra = {}) => { const v = stareVeche(), info = await pushInfo(env, store);
  const push = info.abonati ? { stare: 'ok', mesaj: `Active pe ${info.abonati === 1 ? 'un telefon' : info.abonati + ' telefoane'}${info.discret ? ', discrete' : ''}.` }
    : { stare: 'lipsa', mesaj: 'Nu sunt activate. Setări → Notificări → Activează pe acest telefon.' };
  return JSON.stringify({ ...v, conexiuni: { ...(v.conexiuni || {}), push }, push: { ...info, ...extra } }, null, 1); };

// Testul notificărilor, pornit din aplicație: salvează abonamentul, trimite un mesaj și se oprește. Fără cereri la brokeri.
if (env.MOD === 'pushtest') {
  const elibereaza = pazaRetea([], []); // și aici pleacă cereri doar spre serviciile permise
  let ok = false;
  try { ok = await trimite(env, store, `test:${Date.now()}`, 'Analist e conectat', 'Notificările merg. Te anunț când văd o ocazie, o mișcare mare sau un semnal nou.', 4, '#azi'); }
  finally { elibereaza(); }
  scrie('cache.enc', await cripteaza(cheie, JSON.stringify(cache)));
  scrie('stare.json', await stareCuPush({ test: { cand: new Date().toISOString(), ok } }));
  console.log(ok ? 'Notificarea de test a fost trimisă.' : '::warning::Notificarea de test nu a putut fi trimisă.');
  process.exit(0);
}

// Doar salvarea profilului (de exemplu o alertă nouă): fără analiză, fără cereri la brokeri.
if (env.MOD === 'profil') { scrie('cache.enc', await cripteaza(cheie, JSON.stringify(cache))); scrie('stare.json', await stareCuPush()); console.log('Profil salvat.'); process.exit(0); }

const snap = await ruleaza(env, store);
const complet = !snap.pastrat && (snap.pozitii.length > 0 || snap.golConfirmat);
// doar o analiză completă de după închidere contează ca „analiza zilei” (una pornită de mână la prânz nu înlocuiește rularea de seară)
if (snap.mod !== 'intraday' && env.MOD === 'zi' && (PROGRAMAT || oraRo >= 23 || oraRo < 6) && complet) cache.ultimaZi = new Date().toISOString();
scrie('cache.enc', await cripteaza(cheie, JSON.stringify(cache)));

// Fără sume: doar ce trebuie pentru diagnostic și pentru raport.
if (snap.mod !== 'intraday') {
  scrie('stare.json', JSON.stringify({ generat: new Date().toISOString(), versiune: snap.versiune, conexiuni: snap.conexiuni || {}, erori: snap.erori || [], push: snap.push || await pushInfo(env, store) }, null, 1));
  // v0.49: criptat cu DATA_KEY (raport.yml îl decriptează în GitHub Actions); varianta veche, în clar, se șterge
  if (complet) { scrie('raport-intrare.enc', await cripteaza(cheie, JSON.stringify(intrareRaport(snap), null, 1))); fs.rmSync(path.join(DIR, 'raport-intrare.json'), { force: true }); }
}
export function intrareRaport(s) {
  return {
    generat: s.generat, azi: s.azi, teme: s.teme, valute: s.valute, schimbari: s.schimbari || [],
    avertizari: s.totalRON > 0 ? avertizariPortofoliu({list:s.pozitii.filter(p=>!p.virtual), teme:s.teme, total:s.totalRON}, s.profil, {faraSuma:true}) : [],
    paza: s.paza ? { global: s.paza.global, simboluri: s.paza.simboluri } : null,
    incomplet: !!s.incomplet,
    etfP: s.pozitii.filter(p=>p.etf&&!p.virtual).reduce((a,p)=>a+p.pondere,0),
    tintaETF: s.profil?.tintaETF ?? null, plafonPozitie: s.profil?.maxActiune ?? null, plafonSector: s.profil?.maxTema ?? null,
    planLunii: (() => { const k = s.profil?.contributieTipica, pl = s.planuri?.[k] || []; return pl.map(l => ({ symbol: l.symbol, ponderePct: +(l.suma / k * 100).toFixed(1) })); })(),
    orizontAni: s.profil?.orizontAni ?? null,
    pozitii: s.pozitii.filter(p=>!p.virtual).map(p => ({ symbol: p.symbol, nume: p.name, tema: p.tema, etf: !!p.etf, pondere: +p.pondere.toFixed(1), tinta: +(p.tinta ?? 0).toFixed(1),
      semnal: p.eticheta, motive: p.motive, atentie: p.atentie, oportunitate: p.oportunitate, rezultate: p.rezultate, deVerificat: !!p.deVerificat,
      ind: p.ind ? { data:p.ind.data, r1z: p.ind.r1z, r1l: p.ind.r1l, r3l: p.ind.r3l, rsi: p.ind.rsi, pesteMedia200: p.ind.sma200 ? p.ind.pret > p.ind.sma200 : null } : null })),
  };
}

// Jurnalul rulării, fără sume (jurnalele Actions sunt păstrate de GitHub).
if (snap.mod === 'intraday') console.log(`Intraday: ${snap.pozitii.length} prețuri verificate`);
else {
  console.log(`Analist ${snap.versiune}: ${snap.pozitii.length} poziții`);
  for (const [k, c] of Object.entries(snap.conexiuni || {})) console.log(`  [${c.stare}] ${k}`);
}
for (const e of snap.erori) console.log(`::warning::${e.replace(/[\d.,]+\s*(lei|USD|EUR|\$)/g, '… $1')}`);
if (snap.mod !== 'intraday' && !complet) { console.log(snap.incomplet ? '::error::Datele brokerilor sunt incomplete. Detalii în aplicație, la Setări.' : '::error::Nicio poziție citită. Detalii în aplicație, la Setări.'); process.exitCode = 1; }
