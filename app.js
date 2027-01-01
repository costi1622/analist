// Analist: logica aplicației. Separată de index.html ca politica de securitate (CSP) să interzică orice cod inline.
// © 2026 Constantin Enache. Toate drepturile rezervate. Fără licență pentru terți: copierea, publicarea sau modificarea
// fără acordul scris al autorului sunt interzise (Legea nr. 8/1996 privind dreptul de autor și drepturile conexe).
if (window.ANALIST_COPIE) throw new Error('Copie neautorizată a aplicației Analist');
const APP_VER = '0.88.1';
const DUPA_SPLASH = []; // vezi dupaSplash()
// v0.41: notificările directe din aplicația Android. La pornire, aplicația Analist pune în adresă „#nativ=…”: tokenul Firebase
// (adresa telefonului la Google) și cheia publică a telefonului. Le păstrăm doar dacă pagina e deschisă chiar de aplicația Analist
// (Chrome trece „android-app://ro.costi.analist” ca sursă), apoi scoatem ancora din adresă. Analizei pleacă abia când apeși tu
// „Direct din aplicație” în Setări → Notificări, criptat cu DATA_KEY.
const NATIV_TOK = t => typeof t === 'string' && t.length >= 100 && t.length <= 4096 && /^[A-Za-z0-9:_-]+$/.test(t);
const NATIV_CHEIE = k => typeof k === 'string' && /^B[A-Za-z0-9_-]{86}$/.test(k); // 65 de octeți, 04 | X | Y
(() => { try { const h = location.hash; if (!h.startsWith('#nativ=')) return;
  history.replaceState(null, '', location.pathname + location.search);
  localStorage.setItem('analist_nativ_sursa', document.referrer || '(gol)');
  if (!/^android-app:\/\/ro\.costi\.analist\/?$/.test(document.referrer)) return;
  const b = atob(h.slice(7).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((h.length - 7 + 3) % 4));
  const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
  if (NATIV_TOK(j.t) && NATIV_CHEIE(j.k)) localStorage.setItem('analist_nativ', JSON.stringify({ t: j.t, k: j.k }));
} catch (e) {} })();
const nativ = () => { try { const x = JSON.parse(localStorage.getItem('analist_nativ') || 'null'); return x && NATIV_TOK(x.t) && NATIV_CHEIE(x.k) ? x : null; } catch { return null; } };
const KEY = 'analist_v1'; // localStorage e comun cu Nivelo pe același domeniu: chei separate
const ETI = {adauga:'Adaugă',pastreaza:'Păstrează',nu_adauga:'Nu mai adăuga',asteapta:'Așteaptă',verifica:'Verifică acțiunea',reechilibreaza:'Reechilibrează'};
const ORD = {uita:0,cumpara:1,reducere:2,las:3};
// Ce vezi pe ecran: 3 stări. Motorul rămâne cu cele 6 semnale; explicația exactă e în fișa acțiunii.
const SEM = {cumpara:'Cumpără luna asta', reducere:'La reducere', las:'Las-o', uita:'Verifică poziția'};
const SEMC = {cumpara:'--adauga', reducere:'--opor', las:'--pastreaza', uita:'--verifica'};
const sumaPlan = () => P().contributieTipica;
const inPlan = sym => SNAP && planDateComplete() ? progresPlanLunar().ramas.find(l=>l.symbol===sym) : undefined;
// v0.45: „Verifică poziția” avea trei motive diferite sub aceeași etichetă roșie. Acum eticheta spune motivul:
// „Peste plafon” (ocupă mult peste plafon: nu mai cumperi), „Scade cu sectorul” (sub nivelul de alertă, dar cât sectorul),
// „Verifică poziția” (problema pare a companiei). Logica rămâne aceeași (sem = 'uita' pentru toate trei).
const semFel = p => sem(p)!=='uita' ? sem(p) : p.semnal==='reechilibreaza' ? 'mare' : p.cauza==='sector' ? 'sector' : p.cauza==='piata' ? 'piata' : 'uita';
const SEM2 = {mare:'Peste plafon', sector:'Scade cu sectorul', piata:'Scade cu piața'}, SEMC2 = {mare:'--reechilibreaza', sector:'--asteapta', piata:'--asteapta'};
const chipP = p => { const f = semFel(p); return `<button class="chip" style="color:var(${semCol(p)})" data-c="${A('termen',f)}">${semTxt(p)}</button>`; };
const semTxt = p => { const f = semFel(p); return SEM2[f] || SEM[f]; }, semCol = p => { const f = semFel(p); return SEMC2[f] || SEMC[f]; };
// motivul pe scurt, pe card, doar pentru pozițiile care cer atenție
function motivScurt(p){
  const f = semFel(p); if (!['mare','sector','piata','uita'].includes(f)) return '';
  const g = SNAP?.pozitii?.find(x=>x.symbol===p.symbol) || p;
  if (f==='mare') return `${nf(g.pondere,1)}% din tot portofoliul, plafonul e ${P().maxActiune}%: nu mai cumpăra`;
  if (f==='sector') return 'sub nivelul de alertă, cam cât sectorul ei';
  if (f==='piata') return `sub nivelul de alertă, cam cât piața (${p.refNume||RP()})`;
  if (!p.ind?.subProtectie) return 'trendul și cifrele companiei s-au stricat';
  // v0.45.1: cu ce s-a comparat: sectorul (dacă are cel puțin 2 companii în portofoliu sau în idei) sau VWCE
  const fata = /^sectorul/.test(p.refNume||'') ? 'sectorul ei' : `piața (${p.refNume||RP()})`;
  return p.refRel!=null ? `sub nivelul de alertă, pe 3 luni cu ${nf(Math.abs(p.refRel),0)} puncte sub ${fata}` : 'sub nivelul de alertă';
}
// v0.48.1: „La reducere” doar când sectorul mai are loc. Cu sectorul peste plafon, eticheta urmează semnalul (ca în Plan).
const sem = p => p.reducere && !p.reducere.sectorPeste ? 'reducere' : ['verifica','reechilibreaza'].includes(p.semnal) ? 'uita' : inPlan(p.symbol) ? 'cumpara' : 'las';
// Verdictul într-o propoziție, pentru fișa acțiunii.
// „La reducere” (v0.22): a scăzut mult, dar ca sectorul sau piața, iar firma arată bine. Se cumpără în trei tranșe.
// Tranșa = o treime din cât lipsește până la ținta ei, cel mult o treime din suma lunară, rotunjită la 10 lei.
function transeReducere(p){ const pr=P(), T=SNAP.totalRON, s=pr.contributieTipica, lipsa=Math.max(0,(p.tinta-p.pondere)/100*(T+s));
  const t = Math.round(Math.min(lipsa, s)/3/10)*10; return Math.max(t, Math.min(pr.transaMinima, lipsa)); }
function textReducere(p){
  const r = p.reducere, mon = p.moneda||'', z = r.refNume, cmp = `Pe 3 luni: ${sg(r.r3l,1)}%, față de ${sg(r.ref3l,1)}% pentru ${z}.`;
  const baza = `A scăzut ${nf(r.scadere,1)}% față de maximul pe un an. ${cmp} Scăderea vine de la piață, nu de la companie, iar cifrele firmei arată bine.`;
  if (r.sectorPeste) return `${baza} Doar informativ: sectorul ${r.tema} are deja ${nf(r.tp,0)}%, peste plafonul de ${P().maxTema}%, așa că banii noi merg în altă parte. Dacă vrei totuși să cumperi, ridică plafonul din Plan.`;
  const t = transeReducere(p), st = r.etapa==='stabilizat';
  return `${baza} Poate fi o oportunitate, cumpărată în trei tranșe de câte ~${t} lei: ${st?'tranșele 1 și 2 acum':'tranșa 1 acum'}${st?' (prețul a trecut deja de media de 20 de zile)':`, a doua când prețul trece de ${nf(r.sma20)} ${mon} (media de 20 de zile: nu mai scade)`}, a treia când trece de ${nf(r.sma200)} ${mon} (media de 200 de zile: trendul s-a întors). Banii vin din suma lunară, nu în plus.`;
}
function verdict(p){
  if (p.deVerificat) return `Date de verificat: ${SNAP.paza?.motiv||'mișcare neobișnuită'} Semnalele pentru ea au fost oprite azi.`;
  const l = inPlan(p.symbol);
  if (p.reducere && !p.reducere.sectorPeste) return textReducere(p);
  if (sem(p)==='uita') return p.atentie[0] || 'Verifică dacă motivul pentru care o ții mai e valabil.';
  if (p.reducere) return textReducere(p);
  const oz = intraValid() ? INTRA.pozitii.find(x=>x.symbol===p.symbol)?.oportunitate : null;
  if (oz) return `★ Azi: ${oz}${l?` E în planul lunii: ${l.suma} ${de(l.suma)}lei la ${l.broker}.`:''}`;
  if (l) return `E în planul lunii: ${l.suma} ${de(l.suma)}lei la ${l.broker}.${p.oportunitate?' Prețul e mai mic decât de obicei.':''}`;
  return ({ adauga:'Ar merita bani noi, dar luna asta au prioritate pozițiile mai departe de țintă.',
    pastreaza: (()=>{ try { return ['nu','asteapta'].includes(verdictPentru(p.symbol)?.nivel); } catch { return false; } })() ? 'Păstrezi ce ai, nu e nimic de vândut. Nu cumpăra mai mult acum: vezi mai jos de ce.' : 'Totul e în regulă. Păstrezi ce ai, nu e nimic de făcut.',
    nu_adauga:p.atentie[0] || 'Are deja destul loc în portofoliu. Banii noi merg în altă parte.',
    asteapta:p.atentie[0] || 'Momentul nu e bun pentru cumpărat. Revino peste câteva săptămâni.' })[p.semnal] || '';
}
const ACT = {cumparat:'Am cumpărat',vandut:'Am vândut',ignorat:'Am ignorat semnalul',altceva:'Notă'};
const TABS = ['azi','plan','analiza','noutati','invata'];
let LOADED=false;
// Unde se păstrează datele pe acest dispozitiv. În sesiunea fără urme (calculator comun sau de la muncă) totul stă doar în memorie:
// nimic nu se scrie pe disc și nu se atinge seiful altcuiva de pe același calculator. Închizi tabul și nu mai rămâne nimic.
const LS = { mem:null,
  getItem(k){ return this.mem ? (this.mem.has(k) ? this.mem.get(k) : null) : localStorage.getItem(k); },
  setItem(k,v){ if (this.mem) this.mem.set(k, String(v)); else localStorage.setItem(k, v); },
  removeItem(k){ if (this.mem) this.mem.delete(k); else localStorage.removeItem(k); } };
const SESIUNE = () => !!LS.mem;
const S_IMPLICIT = () => ({repo:'costi1622/analist-date',suma:null,tema:'auto',cont:'toate',planFacut:'',luniFacute:[],sort:'semnal',privat:false,stiut:false,pasi:{}});
let S = S_IMPLICIT(), SNAP=null, RAP=null, INTRA=null, IST=null, VIEW='azi', J=[], OFFLINE=false;
let RITM_SELECTAT = '';
try { S = Object.assign(S, JSON.parse(LS.getItem(KEY)||'{}')); } catch(e){}
// Moștenire din versiunile fără parolă: nimic sensibil nu rămâne în clar.
if (S.token || S.topic) { delete S.token; delete S.topic; LS.setItem(KEY, JSON.stringify(S)); }
['_jurnal','_cache'].forEach(k=>LS.removeItem(KEY+k));
const saveRaw = () => { try { LS.setItem(KEY, JSON.stringify(S)); } catch(e){} }; // setări fără secrete (temă, sortare, suma)
const save = () => { saveRaw(); syncDetecteaza(); };
const saveJ = () => { if(!V){ toast('Aplicația e blocată.'); return false; } V.jurnal=J; salveazaSeif(); syncDetecteaza(); return true; };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Acțiuni fără cod inline (CSP fără 'unsafe-inline'): elementele poartă data-c / data-in / data-ch / data-kd / data-tg / data-er
// cu un tablou JSON [numeFuncție, ...argumente]. Rulează DOAR funcțiile din lista albă CMD; argumentele sunt date, nu cod.
const A = (fn, ...a) => esc(JSON.stringify([fn, ...a]));
const nf = (x, d=2) => x==null||isNaN(x) ? '–' : x.toLocaleString('ro-RO',{minimumFractionDigits:d,maximumFractionDigits:d});
const de = n => { const a=Math.floor(Math.abs(n)), k=a%100; return a>=20&&(k===0||k>=20)?'de ':''; };
const lei = (x,d=2) => (S.privat?'•••':nf(x,d))+' lei';
const sgL = (x,d=2) => S.privat ? '•••' : sg(x,d); // sume cu semn (lei)
// v0.69.1: zoom-ul e permis; cât pagina e mărită, glisarea între taburi și tragerea pentru reîncărcare nu pornesc
const zoomat = () => (window.visualViewport?.scale || 1) > 1.02;
const vib = () => { try { navigator.vibrate?.(8); } catch(e){} };
const sg = (x,d=2) => x==null||isNaN(x) ? '–' : (x>0?'+':x<0?'−':'')+nf(Math.abs(x),d);
const cls = x => x>0?'pos':x<0?'neg':'';
const chip = s => `<button class="chip" style="color:var(${SEMC[s]})" data-c="${A('termen',s)}">${SEM[s]}</button>`;
const toast = m => { const t=$('toast'); t.textContent=m; t.classList.add('on'); clearTimeout(toast.h); toast.h=setTimeout(()=>t.classList.remove('on'),3000); };
// ===== Seiful de pe telefon =====
// Tokenul, cheia de date, cheia privată a raportului și jurnalul stau criptate cu parola ta
// (PBKDF2-SHA256, 600.000 de iterații → AES-256-GCM). Fără parolă, nimic nu se poate citi:
// nici de cineva cu telefonul în mână, nici de alte pagini de pe același domeniu (Nivelo etc.).
let V = null, VK = null, DK = null, PRIV = null, STARE = null; // seiful deschis, cheia lui, cheia de date, cheia privată
const ITER = 600000, SEIF = KEY+'_seif';
const are_seif = () => !!LS.getItem(SEIF);
const live = () => !!(V && V.token);
const b64e = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const b64d = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
const b64url = u => b64e(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64url = s => b64d(s.replace(/-/g,'+').replace(/_/g,'/') + '==='.slice((s.length+3)%4));
async function cheieParola(pw, sare, iter){
  const baza = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', salt:sare, iterations:iter, hash:'SHA-256'}, baza, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
}
// Seiful v2: conținutul e criptat cu o cheie-master aleatorie (MK). MK e „împachetată” de două ori:
// cu cheia din parolă și, opțional, cu cheia dată de amprentă (WebAuthn PRF, rămâne în cipul telefonului).
let MK = null; // octeții cheii-master, doar în memorie, cât timp aplicația e deblocată
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const citesteSeif = () => { try { return JSON.parse(LS.getItem(SEIF)); } catch(e) { return null; } };
const aes = (raw, u=['encrypt','decrypt']) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, u);
async function impacheteaza(k, raw){ const iv=rnd(12); return {iv:b64e(iv), ct:b64e(await crypto.subtle.encrypt({name:'AES-GCM',iv}, k, raw))}; }
async function despacheteaza(k, o){ return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(o.iv)}, k, b64d(o.ct))); }
async function salveazaSeif(){
  if (!VK || SESIUNE()) return; // sesiunea fără urme nu salvează nimic
  const o = citesteSeif(), iv = rnd(12);
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, VK, new TextEncoder().encode(JSON.stringify(V)));
  LS.setItem(SEIF, JSON.stringify({...o, iv:b64e(iv), ct:b64e(ct)}));
}
// ===== Puterea parolei (S4) =====
// Minimum 12 caractere. Scorul estimează câte încercări i-ar trebui cuiva care are o copie a seifului (600.000 de iterații PBKDF2 pe încercare).
const PAROLA_MIN = 12;
const PAROLE_SLABE = ['parola','password','qwerty','azerty','123456','abcdef','analist','iloveyou','admin','letmein','bucuresti','romania','costi','trading','etoro','bursa'];
function putereParola(pw){
  pw = String(pw||''); const L = [...pw].length; if (!L) return {n:0, t:''};
  let set = 0; if (/[a-z]/.test(pw)) set+=26; if (/[A-Z]/.test(pw)) set+=26; if (/\d/.test(pw)) set+=10; if (/[^a-zA-Z0-9]/.test(pw)) set+=33;
  const unice = new Set(pw.toLowerCase()).size;
  let bits = Math.min(L, unice*2.5) * Math.log2(Math.max(set,10));
  const mic = pw.toLowerCase().replace(/[0@]/g,'o').replace(/[1!]/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/\$/g,'s');
  if (PAROLE_SLABE.some(w=>mic.includes(w))) bits -= 30;
  if (/(19|20)\d\d/.test(pw)) bits -= 10;
  if (/(.)\1{2,}/.test(pw)) bits -= 10;
  if (/(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/i.test(pw)) bits -= 12;
  if (/^\d+$/.test(pw)) bits = Math.min(bits, 40);
  const n = L < PAROLA_MIN ? 1 : bits < 50 ? 1 : bits < 65 ? 2 : bits < 85 ? 3 : 4;
  const t = L < PAROLA_MIN ? `Prea scurtă: ${L} din minimum ${PAROLA_MIN} caractere.` : ['','Slabă: ușor de ghicit. Adaugă cuvinte sau caractere variate.','Acceptabilă. Mai lungă ar fi mai sigură.','Bună.','Foarte bună.'][n];
  return {n, t};
}
const parolaAcceptata = pw => putereParola(pw).n >= 2;
const fortaHTML = id => `<div class="forta" id="${id}" data-n="0"><i></i><i></i><i></i><i></i></div><div class="fortat" id="${id}t"></div>`;
function arataForta(v, id){ const r=putereParola(v), el=$(id); if(!el) return; el.dataset.n=r.n; $(id+'t').textContent=r.t; }
let PAROLA_SCURTA = false; // doar în memorie, pe durata sesiunii: parola de deblocare are sub 12 caractere

async function creeazaSeif(pw, continut){
  const sare = rnd(16); MK = rnd(32); VK = await aes(MK); V = continut;
  LS.setItem(SEIF, JSON.stringify({v:2, iter:ITER, sare:b64e(sare), w: await impacheteaza(await cheieParola(pw, sare, ITER), MK)}));
  await salveazaSeif(); await pregatesteChei();
}
async function deschideCuMK(raw){
  const o = citesteSeif(), k = await aes(raw);
  const txt = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(o.iv)}, k, b64d(o.ct));
  MK = raw; VK = k; V = JSON.parse(new TextDecoder().decode(txt)); J = V.jurnal || []; await pregatesteChei();
}
async function deschideSeif(pw){
  const o = citesteSeif(), k = await cheieParola(pw, b64d(o.sare), o.iter);
  if (o.v !== 2) { // seif v1 (0.12): conținutul era criptat direct cu cheia din parolă; se mută pe v2
    const txt = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(o.iv)}, k, b64d(o.ct)); // aruncă eroare la parolă greșită
    await creeazaSeif(pw, JSON.parse(new TextDecoder().decode(txt))); J = V.jurnal || []; return;
  }
  await deschideCuMK(await despacheteaza(k, o.w)); // aruncă eroare la parolă greșită
}
async function pregatesteChei(){
  DK = await crypto.subtle.importKey('raw', unb64url(V.dataKey), 'AES-GCM', false, ['encrypt','decrypt']);
  PRIV = V.priv ? await crypto.subtle.importKey('jwk', V.priv, {name:'RSA-OAEP', hash:'SHA-256'}, false, ['decrypt']) : null;
}
// ---- Amprenta: WebAuthn cu extensia PRF. Telefonul derivă o cheie secretă doar după amprentă. ----
async function prfAmprenta(id, sare){
  const r = await navigator.credentials.get({publicKey:{challenge:rnd(32), rpId:location.hostname, allowCredentials:[{type:'public-key', id:b64d(id)}], userVerification:'required', timeout:60000, extensions:{prf:{eval:{first:b64d(sare)}}}}});
  const out = r?.getClientExtensionResults?.().prf?.results?.first;
  if (!out) throw new Error('fara-prf'); return new Uint8Array(out);
}
async function areAmprenta(){ try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch(e) { return false; } }
async function activeazaAmprenta(){
  if (!MK) return;
  if (!await areAmprenta()) { toast('Telefonul nu oferă deblocare cu amprentă în browser.'); return; }
  try {
    const sare = rnd(32);
    const c = await navigator.credentials.create({publicKey:{challenge:rnd(32), rp:{name:'Analist', id:location.hostname}, user:{id:rnd(16), name:'Analist', displayName:'Analist'},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}], authenticatorSelection:{authenticatorAttachment:'platform', residentKey:'preferred', userVerification:'required'},
      timeout:60000, extensions:{prf:{eval:{first:sare}}}}});
    const ext = c.getClientExtensionResults?.() || {};
    if (ext.prf?.enabled === false) throw new Error('fara-prf');
    const id = b64e(c.rawId);
    const raw = ext.prf?.results?.first ? new Uint8Array(ext.prf.results.first) : await prfAmprenta(id, b64e(sare));
    const o = citesteSeif(); o.bio = {id, sare:b64e(sare), ...await impacheteaza(await aes(raw), MK)};
    LS.setItem(SEIF, JSON.stringify(o)); vib(); toast('Gata. De acum deblochezi cu amprenta.'); render();
  } catch(e) {
    toast(e.message==='fara-prf' ? 'Telefonul sau browserul nu suportă încă cheile derivate din amprentă. Actualizează Chrome și Google Play Services.' : e.name==='NotAllowedError' ? 'Ai anulat.' : 'Nu s-a putut activa: '+e.message);
  }
}
function dezactiveazaAmprenta(){ const o=citesteSeif(); delete o.bio; LS.setItem(SEIF, JSON.stringify(o)); toast('Deblocarea cu amprentă e oprită.'); render(); }
let BIO_BUSY = false;
async function deblocheazaAmprenta(auto){
  const o = citesteSeif(); if (!o?.bio || BIO_BUSY || V) return; BIO_BUSY = true;
  try { const raw = await prfAmprenta(o.bio.id, o.bio.sare); await deschideCuMK(await despacheteaza(await aes(raw), o.bio)); vib(); await dupaDeblocare(); }
  catch(e) { if (!auto) toast(e.name==='NotAllowedError' ? 'Amprenta nu a fost confirmată. Folosește parola.' : 'Nu s-a putut debloca cu amprenta. Folosește parola.'); }
  finally { BIO_BUSY = false; }
}
async function dupaDeblocare(){ S.esec={n:0,pana:0}; save(); await dinCache(); LOADED=true; stare(); VIEW='azi'; render(); reincarca().then(()=>pretProaspat()); }
async function encDate(text){ const iv=rnd(12); return JSON.stringify({v:1, alg:'A256GCM', iv:b64e(iv), ct:b64e(await crypto.subtle.encrypt({name:'AES-GCM', iv}, DK, new TextEncoder().encode(text)))}); }
// v0.70: ce trimite aplicația analizei (profil, stare, cheie) poartă în textul criptat scopul și ora. Analiza 0.49 refuză o copie
// luată din jurnalele GitHub și retrimisă mai târziu (alt scop, peste 6 ore, sau nu mai nouă decât ultima primită).
async function encInput(scop, o){ return encDate(JSON.stringify({ ...o, _scop:scop, _t:new Date().toISOString() })); }
async function decDate(t){ if(!t) return null; const o=JSON.parse(t); return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(o.iv)}, DK, b64d(o.ct))); }
async function decRaport(t){
  if(!t||!PRIV) return null; const o=JSON.parse(t);
  const raw = await crypto.subtle.decrypt({name:'RSA-OAEP'}, PRIV, b64d(o.k));
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(o.iv)}, k, b64d(o.ct)));
}
async function perecheRaport(){
  const kp = await crypto.subtle.generateKey({name:'RSA-OAEP', modulusLength:3072, publicExponent:new Uint8Array([1,0,1]), hash:'SHA-256'}, true, ['encrypt','decrypt']);
  const spki = b64e(await crypto.subtle.exportKey('spki', kp.publicKey));
  return { priv: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: `-----BEGIN PUBLIC KEY-----\n${spki.match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----` };
}
let RAP_STARE = '';
function blocheaza(){
  RAP_STARE = ''; vAzi.t0 = 0; povInchide();
  RITM_SELECTAT = '';
  if (SESIUNE()) { document.body.classList.add('ascuns'); location.reload(); return; } // sesiunea fără urme: se închide de tot, nu rămâne nimic
  vBlocat.incercat = false; SYNC_AMP = null; SYNC_JA = null; clearTimeout(SYNC_T); V=null; VK=null; MK=null; DK=null; PRIV=null; J=[]; SNAP=null; RAP=null; INTRA=null; IST=null; STARE=null; NOTIF=null;
  ['sheet','sheet2'].forEach(id=>$(id).classList.remove('on')); ['veil','veil2'].forEach(id=>$(id).classList.remove('on')); document.documentElement.classList.remove('blocat'); ED = null;
  stare(); render();
}
// Încercări greșite: după 3, așteptare crescătoare (5 s, 10 s, 20 s… maximum 5 minute).
// O singură deblocare odată (Enter apăsat de două ori, sau amprenta și parola în același timp, nu trebuie să se calce pe picioare).
// O eroare DUPĂ ce seiful s-a deschis (date, rețea) nu mai e raportată ca „parolă greșită” și nu crește contorul de încercări.
let DEBLOCARE = false;
async function deblocheaza(){
  if (DEBLOCARE || V) return;
  const e = S.esec || {n:0, pana:0}; if (Date.now() < e.pana) { toast(`Așteaptă ${Math.ceil((e.pana-Date.now())/1000)} s.`); return; }
  const pw = $('pw')?.value; if (!pw) return;
  DEBLOCARE = true; $('bdeb').disabled = true; $('bdeb').textContent = 'Se deschide…';
  try { await deschideSeif(pw); }
  catch(err) { DEBLOCARE = false; e.n++; if (e.n>=3) e.pana = Date.now() + Math.min(5000*Math.pow(2,e.n-3), 300000); S.esec=e; save(); vib(); render(); toast(e.n>=3?`Parolă greșită. Următoarea încercare peste ${Math.ceil((e.pana-Date.now())/1000)} s.`:'Parolă greșită.'); return; }
  PAROLA_SCURTA = [...pw].length < PAROLA_MIN; vib();
  try { await dupaDeblocare(); }
  catch(err) { console.error(err); toast('Seiful e deschis, dar datele nu s-au putut încărca: ' + (err?.message||err)); LOADED=true; render(); }
  finally { DEBLOCARE = false; }
}
// v0.74: sigla nouă: o planetă cu inel, iar marginea din față a inelului e o linie de bursă care se termină în luna aurie.
// Animată: inelul se desenează o dată, halo-ul respiră, luna strălucește. Vectorială: clară la orice rezoluție.
let LOGO_N = 0;
const LOGO_INEL_F = 'M29.5 132.5 L44 140 L56 128 L70 138 L86 126 L82.4 135.2 L86.9 133.9 L91.5 132.5 L96.1 131.0 L100.7 129.4 L105.3 127.7 L109.9 125.9 L114.4 124.0 L118.9 122.0 L123.3 119.9 L127.6 117.8 L131.8 115.6 L135.9 113.3 L139.8 111.1 L143.5 108.7 L147.0 106.4 L150.4 104.1 L153.5 101.7 L156.5 99.4 L159.1 97.1 L161.6 94.8 L163.7 92.5 L165.6 90.3 L167.3 88.2 L168.6 86.1 L169.7 84.1 L170.4 82.2 L170.9 80.4 L171.0 78.7 L170.9 77.0 L170.5 75.5', LOGO_INEL_S = 'M170.5 75.5 L169.5 73.9 L168.2 72.4 L166.4 71.1 L164.2 70.0 L161.7 69.2 L158.7 68.5 L155.4 68.1 L151.7 67.9 L147.7 67.9 L143.5 68.1 L138.9 68.6 L134.1 69.3 L129.2 70.2 L124.0 71.2 L118.7 72.5 L113.2 74.0 L107.7 75.7 L102.1 77.6 L96.6 79.6 L91.0 81.7 L85.5 84.0 L80.1 86.5 L74.8 89.0 L69.7 91.6 L64.7 94.3 L60.0 97.1 L55.5 99.9 L51.3 102.7 L47.4 105.6 L43.8 108.4 L40.6 111.2 L37.7 114.0 L35.2 116.6 L33.1 119.3 L31.5 121.8 L30.2 124.2 L29.4 126.5 L29.0 128.6 L29.0 130.6 L29.5 132.5';
const LOGO = (c='', anim=true, fundal=true) => { const k='L'+(LOGO_N++), rep = anim===true ? 'indefinite' : String(anim);
  return `<svg class="logo ${c}" viewBox="0 0 200 200" aria-hidden="true"><defs>
  <radialGradient id="${k}b" cx=".3" cy=".2" r="1"><stop offset="0" stop-color="#3b2a86"/><stop offset=".55" stop-color="#140f33"/><stop offset="1" stop-color="#06070f"/></radialGradient>
  <radialGradient id="${k}p" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f3efff"/><stop offset=".45" stop-color="#9a8cff"/><stop offset="1" stop-color="#2a1d6b"/></radialGradient>
  <radialGradient id="${k}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7c5cff" stop-opacity=".6"/><stop offset="1" stop-color="#7c5cff" stop-opacity="0"/></radialGradient>
  <linearGradient id="${k}l" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#5aa2ff"/><stop offset=".55" stop-color="#b9a8ff"/><stop offset="1" stop-color="#ffd08f"/></linearGradient></defs>
  ${fundal?`<rect width="200" height="200" rx="46" fill="url(#${k}b)"/><g fill="#fff"><circle cx="30" cy="42" r="1.8" opacity=".7"/><circle cx="158" cy="34" r="1.4" opacity=".6"/><circle cx="42" cy="168" r="1.4" opacity=".5"/><circle cx="168" cy="158" r="1.6" opacity=".55"/></g>`:''}
  <circle cx="100" cy="104" r="60" fill="url(#${k}h)">${anim?`<animate attributeName="r" values="56;66;56" dur="4s" repeatCount="${rep}"/>`:''}</circle>
  <path class="li-s" pathLength="1" d="${LOGO_INEL_S}" fill="none" stroke="url(#${k}l)" stroke-width="5" stroke-linecap="round" opacity=".45"/>
  <circle class="li-p" cx="100" cy="104" r="36" fill="url(#${k}p)"/>
  <path class="li-f" pathLength="1" d="${LOGO_INEL_F}" fill="none" stroke="url(#${k}l)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <circle class="li-l" cx="170.5" cy="75.5" r="10" fill="#ffd08f">${anim?`<animate attributeName="r" values="9;11.5;9" dur="2.6s" repeatCount="${rep}"/>`:''}</circle>
  </svg>`; };
// ===== v0.31: sigla vie din antet și iconițele din bara de jos =====
// Sigla din antet: fundalul, soarele și inelele stau desenate o singură dată (SVG); planetele, halo-ul și sclipirile sunt straturi
// HTML animate doar prin transform și opacitate, pe care le mișcă placa video. Antetul nu se redesenează deloc.
const LOGO_VIU = () => '<span class="lv insigna" aria-hidden="true"><img src="icon.svg" alt="" width="64" height="64"></span>';
const logoRuleaza = on => document.querySelectorAll('#blogo .lv, #v .lv').forEach(e => e.classList.toggle('rul', !!on));

// Iconițele din bara de jos: fiecare are o animație proprie când devine activă (casa se construiește, graficul urcă,
// orbita se rotește, toca e aruncată în aer), plus o lumină care respiră în spatele tabului activ.
const NAVI = {
  azi: `<path class="f" d="M5.5 10.4 12 5.2l6.5 5.2v9.1h-13z"/><path class="ul" d="M10 19.5v-4a2 2 0 0 1 4 0v4z"/>
    <path class="w" pathLength="1" d="M5.5 10v9.5h13V10"/><path class="r" d="M3 11.4 12 4.2l9 7.2"/><path class="u" d="M10 19.5v-4a2 2 0 0 1 4 0v4"/>
    <circle class="s" cx="19" cy="4.4" r="1.7"/>`,
  plan: `<rect class="f b1" x="4.6" y="15" width="3.2" height="4.5" rx="1"/><rect class="f b2" x="10.4" y="12.6" width="3.2" height="6.9" rx="1"/><rect class="f b3" x="16.2" y="10" width="3.2" height="9.5" rx="1"/>
    <path class="g" d="M3 20.5h18"/><path class="l" pathLength="1" d="M3.5 15.5 9 11l3.5 2.5 8-7.5"/><path class="a" d="M16 6h4.5v4.5"/>
    <circle class="s" cx="3.5" cy="15.5" r="1.7"/>`,
  analiza: `<circle class="f" cx="12" cy="12" r="5.6"/><g class="o"><ellipse cx="12" cy="12" rx="9.6" ry="4" transform="rotate(-25 12 12)"/></g>
    <circle class="c" cx="12" cy="12" r="3.2"/><g class="m"><circle class="s" cx="20.4" cy="7.8" r="1.8"/></g>`,
  noutati: `<g class="b"><path class="f" d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z"/><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z"/><path d="M12 3.2V5"/></g>
    <path class="c" d="M10 20.6a2 2 0 0 0 4 0"/><path class="k k1" d="M3.6 13.6a8.5 8.5 0 0 1 0-5.2"/><path class="k k2" d="M20.4 8.4a8.5 8.5 0 0 1 0 5.2"/>
    <circle class="s" cx="18.4" cy="4.6" r="1.6"/>`,
  invata: `<g class="h"><path class="f" d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6V16c1.6 1.5 3.4 2.2 5.5 2.2s3.9-.7 5.5-2.2v-4.4"/>
    <g class="t"><path d="M21.5 9.5v5"/><circle class="s" cx="21.5" cy="16.2" r="1.6"/></g></g>
    <path class="k k1" d="M4.5 2.6v2.4M3.3 3.8h2.4"/><path class="k k2" d="M17.8 1.6v1.8M16.9 2.5h1.8"/>` };
const navIc = n => NAVI[n] ? `<svg class="ico nvi ${n}" viewBox="0 0 24 24" aria-hidden="true">${NAVI[n]}</svg>` : ic(n);
const AMPRENTA = `<svg viewBox="0 0 24 24"><path d="M12 11v3a8 8 0 0 1-1.5 4.7"/><path d="M8.5 9.5A3.5 3.5 0 0 1 15.5 11v2a12 12 0 0 1-.6 3.8"/><path d="M5.6 7.6A7 7 0 0 1 19 11v1.5"/><path d="M5 12v1a11 11 0 0 0 1.3 5.2"/><path d="M8.5 13a14 14 0 0 1-.4 3.6"/><path d="M18.6 16.5a17 17 0 0 1-.9 3"/><path d="M8 4.2A9 9 0 0 1 20.5 7"/></svg>`;
// v0.74: salutul de pe ecranul de deblocare, după ora din București și starea bursei
function salut(){ const h = +new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Bucharest',hour:'numeric',hourCycle:'h23'}).format(new Date());
  return h < 5 ? 'Noapte bună' : h < 11 ? 'Bună dimineața' : h < 18 ? 'Bună ziua' : 'Bună seara'; }
function salutSub(){ try { if (typeof bursaDeschisa === 'function' && bursaDeschisa()) return 'Bursa e deschisă. Hai să vedem cum stai.'; } catch(e) {}
  const z = new Date().getDay(); return z === 0 || z === 6 ? 'Bursa e închisă azi. Portofoliul tău te așteaptă.' : 'Analistul tău personal pe bursă.'; }
// v0.76.1: după pauza impusă de parolele greșite, câmpul și butonul se reactivează singure (înainte rămâneau blocate până la
// redeschiderea aplicației), iar butonul numără secundele rămase.
function pauzaParola(){
  clearTimeout(pauzaParola.t); const e = S.esec || {};
  if (V || !$('pw')) return;
  const ramas = (e.pana || 0) - Date.now();
  if (ramas <= 0) { if ($('pw').disabled) { $('pw').disabled = false; $('bdeb').disabled = false; $('bdeb').textContent = 'Deblochează'; $('pw').focus?.(); } return; }
  $('bdeb').textContent = `Mai încearcă peste ${Math.ceil(ramas/1000)} s`;
  pauzaParola.t = setTimeout(pauzaParola, Math.min(1000, ramas % 1000 || 1000) + 20);
}
function vBlocat(){
  const e = S.esec || {n:0}, astept = Date.now() < (e.pana||0), bio = !!citesteSeif()?.bio;
  if (astept) setTimeout(pauzaParola, 0);
  if (bio && !vBlocat.incercat) { vBlocat.incercat = true; dupaSplash(()=>deblocheazaAmprenta(true)); } // amprenta se cere imediat ce pleacă ecranul de pornire (nu peste el)
  return `<div class="lockbg" aria-hidden="true"><i class="neb n1"></i><i class="neb n2"></i><span class="lorb"><span class="lo o1"><b></b></span><span class="lo o2"><b></b></span><span class="lo o3"><b></b></span></span><i class="cad c1"></i><i class="cad c2"></i><i class="cad c3"></i></div>
  <div class="lockscene"><div class="lockworld" aria-hidden="true"><i></i><b></b></div><div class="lockw">
    <div class="lklogo">${LOGO('lkdraw', true)}</div>
    <h1 class="lksalut">${esc(salut())}${S.nume?`, ${esc(S.nume)}`:''}.</h1>
    <div class="sub lksub" style="margin-bottom:24px">${esc(salutSub())}</div>
    ${bio?`<button class="bio" id="bbio" data-c="${A('deblocheazaAmprenta')}">${AMPRENTA}Deblochează cu amprenta</button><div class="sub" style="margin:-4px 0 12px">sau cu parola</div>`:''}
    <input id="pw" type="password" autocomplete="current-password" placeholder="Parola" data-kd="${A('enterDeblocheaza','$ev')}" ${astept?'disabled':''}>
    <button class="btn ${bio?'ghost':''}" id="bdeb" data-c="${A('deblocheaza')}" ${astept?'disabled':''}>${astept?`Mai încearcă peste ${Math.ceil((e.pana-Date.now())/1000)} s`:'Deblochează'}</button>
    ${e.n?`<div class="sub" style="margin-top:12px">Încercări greșite: ${e.n}</div>`:''}
    <button class="link" style="margin-top:28px;color:var(--mut);font-size:var(--t2)" data-c="${A('uitatParola')}">Ai uitat parola?</button>
    <footer style="margin-top:24px">${versiuneHTML()}</footer>
    ${ePCdisp()?`<button class="link altcont" data-c="${A('conectCalcFoaie',true)}">${S.nume?`Nu ești ${esc(S.nume)}? `:'Alt cont? '}Deschide-l pe al tău, fără să salvezi nimic</button>`:''}</div></div>`;
}
function uitatParola(){
  openSheet(`${capFoaie('lacat','Ai uitat parola?','','--warn')}
  <div class="sub" style="font-size:var(--t2);line-height:1.6;margin-bottom:12px">Parola nu se poate recupera: nu e salvată nicăieri. Poți șterge seiful de pe acest telefon și reconecta aplicația de la zero.<br><br>Datele din GitHub rămân criptate și nu se pierd. Le recuperezi dacă ai cheia de date salvată (în managerul de parole), la Pornire → „Am deja o cheie de date”. Fără ea, analizele vechi nu mai pot fi citite, dar următoarele rulări pornesc de la zero cu o cheie nouă.</div>
  <div class="sub" style="font-size:var(--t2);line-height:1.6;margin:-4px 0 12px">Dacă ai o copie de rezervă a seifului făcută cu o parolă pe care ți-o amintești, șterge seiful și restaureaz-o la Pornire.</div><button class="btn red" data-c="${A('stergeSeif')}">Șterge seiful de pe telefon</button><button class="btn ghost" data-c="${A('closeSheet')}">Renunță</button>`);
}
function stergeSeif(){ [SEIF, KEY+'_files', KEY+'_pornire'].forEach(k=>LS.removeItem(k)); S.esec={n:0,pana:0}; save(); FIS={}; closeSheet(); blocheaza(); }
// Blocare automată: după 2 minute în fundal. Conținutul se ascunde imediat, ca să nu apară în lista de aplicații recente.
let ASCUNS_LA = 0;
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) { ASCUNS_LA = Date.now(); document.body.classList.add('ascuns'); }
  else { document.body.classList.remove('ascuns'); if (V && Date.now()-ASCUNS_LA > 120000) blocheaza(); }
});
// Și cu aplicația deschisă: fără nicio atingere 10 minute, se blochează singură.
let ULTIMA_ATINGERE = Date.now();
// v0.74.1: cât derulezi, animațiile de decor (cerul de pe Acasă, sferele) stau pe loc: placa video are tot timpul pentru derulare
{ let tDer = 0; addEventListener('scroll', () => { const h = document.documentElement; if (!h.classList.contains('deruleaza')) h.classList.add('deruleaza'); clearTimeout(tDer); tDer = setTimeout(() => h.classList.remove('deruleaza'), 220); }, { passive: true }); }
['pointerdown','keydown','scroll','touchstart'].forEach(e=>addEventListener(e,()=>{ ULTIMA_ATINGERE=Date.now(); },{passive:true,capture:true}));
setInterval(()=>{ if (V && !RULEAZA && Date.now()-ULTIMA_ATINGERE > (SESIUNE() ? 300000 : 600000)) { blocheaza(); toast(`Blocat după ${SESIUNE() ? 5 : 10} minute fără activitate.`); } }, 30000);
addEventListener('pagehide',()=>document.body.classList.add('ascuns'));
// Sesiunea fără urme nu se întoarce din istoricul browserului (butonul Înapoi păstrează pagina în memorie): se reîncarcă goală.
addEventListener('pageshow', e => { if (e.persisted && SESIUNE()) location.reload(); });
const dataRo = iso => iso ? new Date(iso).toLocaleString('ro-RO',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : '–';
const ziRo = (iso,an=true) => iso ? new Date(iso+'T12:00:00').toLocaleDateString('ro-RO',an?{day:'numeric',month:'short',year:'numeric'}:{day:'numeric',month:'short'}) : '–';
const P = () => SNAP?.profil || {tintaETF:60,maxActiune:10,maxTema:25,contributieMin:350,contributieMax:350,contributieTipica:350,orizontAni:10,anTinta:new Date().getFullYear()+10,treapta:'lung',brokerPreferat:'Trading 212'};
// v0.82: reperul cu care s-a comparat ultima analiză (se alege în profil; până la analiza următoare rămâne cel vechi).
const RP = () => { const k = SNAP?.etfRef?.s; return /^[A-Z0-9]{3,6}$/.test(k||'') ? k : 'VWCE'; };
// v0.47: valorile variabilelor CSS se țin minte până se schimbă tema. Citite în timpul unei redesenări, fiecare
// getComputedStyle obliga browserul să recalculeze stilurile întregii pagini (~100 ms pe telefon, la ecranul Plan).
const CSSV = new Map(); const TEMA_MQ = matchMedia('(prefers-color-scheme: dark)'); TEMA_MQ.addEventListener?.('change', () => CSSV.clear());
const cssv = n => { if (!CSSV.has(n)) CSSV.set(n, getComputedStyle(document.documentElement).getPropertyValue(n).trim()); return CSSV.get(n); };
function aplicaTema(){ CSSV.clear(); const r=document.documentElement; if(S.tema==='auto') delete r.dataset.theme; else r.dataset.theme=S.tema; r.classList.toggle('fx-redus', S.fx==='redus'); }
aplicaTema();

// ===== Glosar: explicații scurte pentru termeni și semnale =====
const GLOS = {
  harta:['Harta zilei','Fiecare dreptunghi e o poziție. Mărimea arată cât din portofoliu ocupă, culoarea arată mișcarea zilei: verde crește, roșu scade, gri stă pe loc (sub 0,3%). Cu cât culoarea e mai intensă, cu atât mișcarea e mai mare. Atinge un dreptunghi ca să deschizi acțiunea.'],
  orbita:['Galaxia ta','Portofoliul tău ca un sistem solar, în mijlocul unei galaxii. Soarele e ETF-ul de bază: crește odată cu ponderea ETF-urilor și ajunge la cercul punctat când atingi ținta (cercul devine verde). Orbitele sunt sectoarele; o orbită roșie înseamnă că sectorul a trecut de plafonul tău. Planetele sunt acțiunile, fiecare cu numele ei: suprafața planetei e proporțională cu banii din ea, deci când investești într-o acțiune, planeta ei crește. Un inel înseamnă că acțiunea trece de plafonul pe acțiune. Fiecare sector are o familie de planete (giganți gazoși, planete ca Saturn, Neptun, Pământul sau Marte), iar în sector fiecare acțiune arată altfel. Lunile sunt dividendele: câte una pentru fiecare plată pe an (luna aurie: plată luna asta sau luna viitoare). O acțiune cumpărată de curând, care încă nu ți-a plătit, primește lunile estimate după bursă (SUA: 4 pe an, Europa: 1). Companiile care nu plătesc dividende (de exemplu AMD sau Take-Two) n-au luni. RSI-ul îl vezi când atingi planeta, în rândul de sub galaxie; pe planetă apare o aură doar la extreme: portocalie peste 70 (a urcat repede), albastră sub 30 (a scăzut repede). Aura roșie care pulsează înseamnă că prețul e sub nivelul de alertă. O stea căzătoare marchează o creștere de poziție detectată în cont. Glisează lateral ca s-o rotești. Cu mouse-ul poți schimba și înclinarea. Atinge o planetă sau simbolul ei pentru detalii, apoi încă o dată pentru fișă. „Concentrare” evidențiază pozițiile și sectoarele peste plafoane. Galaxia din spate este ilustrația hărții.','O acțiune cu 25% din portofoliu e o planetă mare, cu inel; una cu 2% e o planetă mică. Dacă pui încă o dată banii din ea, suprafața i se dublează.','pondere tema rsi dividende'],
  proiectie:['Unde poți ajunge','Compari randamente anuale ipotetice de 4%, 6% și 8%, în banii de azi (cu inflație de 3% pe an), aceleași ca la „Pensia mea”. Evoluția recentă a portofoliului nu schimbă automat ipoteza pe termen lung. Linia punctată arată doar capitalul de pornire și ce depui.'],
  agitatie:['Cât de mult se mișcă portofoliul','Agitația (volatilitatea) arată cât urcă și coboară valoarea într-un an obișnuit, calculată din prețurile ultimelor până la 12 luni, cu ponderile de azi. reperul tău e reperul. Cea mai mare scădere e de la un vârf la minimul de după. O lună proastă apare cam o dată la 20 de luni. Testele de stres arată cât ai pierde în scenarii plauzibile. Scăderile de felul ăsta sunt normale pe termen lung. Întrebarea e dacă le-ai privi liniștit, fără să vinzi.'],
  castigAcum:['Câștig pe pozițiile deschise','Cât au câștigat sau pierdut, în lei, pozițiile pe care le ai acum: valoarea de azi minus cât ai plătit pe ele. La eToro, ce ai plătit în dolari e socotit cu cursul BNR din ziua fiecărei cumpărări. Nu e câștigul tău total: nu intră ce ai pierdut sau câștigat pe pozițiile închise, comisioanele (la eToro, 1 $ la fiecare deschidere și închidere), dividendele și cursul real la care ți-ai schimbat lei în dolari. Câștigul tău total e în Analiză → Bilanțul banilor: ce ai depus față de cât valorează azi conturile.'],
  castigPoz:['De unde vine câștigul','Câștigul sau pierderea în lei a fiecărei poziții, de când o ai. Așa vezi care alegeri au contat cu adevărat, nu doar procentual: 50% pe o poziție mică poate valora mai puțin decât 10% pe una mare.'],
  alocare:['Alocare: acum și ținta','În Plan, inelul exterior e ținta și cel interior e împărțirea de acum, pe ETF și sectoare; se schimbă pe loc când muți glisoarele. În Analiză, bara de sus arată cum e împărțit portofoliul azi, pe ETF și sectoare. Bara de jos arată împărțirea țintă, după orizontul tău. Plafoanele pe sector și pe acțiune se schimbă din Plan → Profilul tău. Ajungi la țintă din depuneri, fără să vinzi.'],
  corelatie:['Ce se mișcă împreună','Corelația arată cât de des două acțiuni urcă și coboară în aceleași săptămâni: 1 înseamnă identic, 0 independent, sub 0 invers. „Diversificarea reală” arată câte poziții cu adevărat diferite ai: zece acțiuni care se mișcă la fel valorează cât o singură poziție. Se calculează din randamentele pe câte 5 zile de bursă din ultimul an: pe zile, acțiunile europene (închise la 18:30) și cele americane (închise la 23:00, ora României) ar părea mai puțin legate decât sunt. Diversificarea reală înseamnă poziții care nu cad toate odată.'],
  xirr:['Randament pe banii investiți','XIRR ține cont de data și suma fiecărei cumpărări, vânzări și plăți de dividende. Pentru un istoric sub un an vezi variația pe perioada disponibilă. Randamentul în lei este nominal. Comparația cu reperul tău simulează aceleași fluxuri la prețurile de închidere disponibile și cursul istoric.'],
  costuri:['Costurile','Ce plătești ca să investești: comisionul valutar la Trading 212 (0,15% la fiecare cumpărare în altă monedă decât leul), costul anual al ETF-ului (TER 0,14% pentru VWCE, din iulie 2026, scăzut direct din prețul lui) și estimarea pentru depunerile tale lunare. eToro nu raportează prin API comisioanele de conversie la depunere. Pe 10 ani, 0,5% pe an în plus înseamnă aproximativ 5% din valoarea finală.'],
  dividende:['Dividendele','Partea din profit pe care unele companii o plătesc acționarilor, de obicei trimestrial. Estimarea anuală vine din randamentul anunțat al fiecărei acțiuni. VWCE nu plătește dividende: le reinvestește singur, deci câștigul apare în prețul lui. La brokerii străini, dividendele se declară în Declarația Unică; impozitul reținut în SUA se scade din cel datorat în România.'],
  ter:['TER: costul anual al ETF-ului','Total Expense Ratio: cât la sută pe an ia administratorul fondului. Nu-l plătești separat: se scade zilnic, puțin câte puțin, din prețul ETF-ului. VWCE are 0,14% pe an: la 10.000 de lei, 14 lei pe an.'],
  etfrec:['Ideile noi de investit','Două liste: ETF-uri potrivite cu ce ai deja și acțiuni mari din sectoarele care îți lipsesc. La fiecare vezi de ce apare, argumentele pro și contra și cât ai pune. „Da” o pune în planul lunar și în jurnal, „Nu” o ascunde. Le poți anula oricând. Nu e consultanță financiară: decizia e a ta.'],
  portofoliu:['Ce acțiuni pot primi bani','Vezi ce acțiuni primesc bani în planul lunii și de ce nu primesc celelalte. Cele cu același motiv stau împreună: atinge rândul ca să le vezi.'],
  isin:['ISIN','Codul unic al unui titlu, același în toată lumea (de exemplu IE00BK5BQT80 pentru VWCE). Simbolul diferă de la bursă la bursă, ISIN-ul nu: caută după el în aplicația brokerului.'],
  ucits:['UCITS','Regulile europene pentru fonduri. Un ETF UCITS e reglementat în UE, se poate cumpăra de la brokerii europeni și are protecții pentru investitori. ETF-urile americane (de exemplu VOO) de obicei nu sunt disponibile pentru români.'],
  acc:['Acumulare (Acc)','ETF-ul își reinvestește singur dividendele primite de la companii. Nu primești bani în cont și nu ai dividende de declarat: câștigul apare în preț și se impozitează doar când vinzi.'],
  compus:['Dobânda compusă','Câștigul produce, la rândul lui, câștig. La 7% pe an, 10.000 de lei devin 19.700 în 10 ani și 38.700 în 20 de ani, fără nicio depunere în plus.'],
  dca:['Investiția lunară (DCA)','Cumperi aceeași sumă la intervale fixe, oricare ar fi prețul. Iei automat mai multe unități când e ieftin și mai puține când e scump, fără să încerci să ghicești momentul.'],
  w8ben:['Formularul W-8BEN','Declarația prin care spui fiscului american că ești rezident în România. Cu el, SUA rețin 10% din dividende în loc de 30%. La Trading 212 și eToro se completează de obicei la deschiderea contului.'],
  urgenta:['Fondul de urgență','Bani puși deoparte pentru neprevăzut, de obicei cheltuielile pe 3–6 luni, într-un loc sigur și disponibil oricând. Te scutește să vinzi investiții la momentul prost.'],
  rsi:['RSI','Indice de la 0 la 100 care arată cât de repede s-a mișcat prețul în ultimele ~3 săptămâni. Peste 70: a urcat foarte repede, de obicei urmează o pauză. Sub 30: a scăzut foarte repede. Nu spune nimic despre calitatea companiei.'],
  m200:['Media de 200 de zile','Prețul mediu pe ultimele 200 de zile de bursă (~10 luni). Când prețul e peste ea, trendul pe termen lung e în sus. E cel mai folosit filtru de trend.'],
  m50:['Media de 50 de zile','Prețul mediu pe ultimele 50 de zile de bursă (~2,5 luni). Când trece peste media de 200, trendul se întărește. Când coboară sub ea, slăbește.'],
  macd:['MACD','Compară o medie rapidă a prețului cu una lentă. Când „se întoarce în sus”, impulsul s-a schimbat în bine. E un semnal de termen scurt: doar context, nu motiv să cumperi.'],
  atr:['Mișcarea zilnică medie (ATR)','Cât urcă sau coboară de obicei acțiunea într-o zi, în procente. O acțiune cu 3% pe zi e de trei ori mai agitată decât una cu 1%. Folosită ca să nu te alarmeze mișcările normale.'],
  pe:['P/E','Prețul acțiunii împărțit la profitul pe acțiune din ultimul an: cât plătești pentru 1 leu de profit. Peste 60 e scump, sub 15 e ieftin, dar o companie care crește repede poate merita un P/E mare.'],
  prot:['Nivel de alertă','Un prag sub care merită să te uiți la acțiune, ca un stop-loss pe care îl verifici tu, nu brokerul. Se calculează ca maximul ultimelor 6 luni minus cel mai mare dintre 5 mișcări zilnice medii și 15%. Peste el, scăderile sunt zgomot normal. Sub el, merită să verifici dacă motivul pentru care o ții mai e valabil. Nu e un ordin de vânzare.'],
  pondere:['Pondere și țintă','Ponderea: cât la sută din tot portofoliul (ambele conturi) ocupă poziția. Ținta: cât ar trebui să ocupe după planul tău. Linia albă de pe bară e ținta.'],
  nucleu:['ETF de bază și acțiuni alese','ETF-ul de bază e un fond global care urmează toată piața: crește odată cu economia lumii, cu risc mic de surprize. Restul sunt acțiunile alese de tine: aici ai șansa să bați piața, dar și riscul. Recomandarea depinde de orizontul tău: 60% pentru 10 ani sau mai mult, mai mult când orizontul e mai scurt. Ținta o poți alege și singur, din Plan → Profilul tău.'],
  moneda:['Riscul valutar','Acțiunile americane sunt în dolari. Când dolarul scade față de leu, valoarea lor în lei scade, chiar dacă prețul în dolari nu s-a schimbat. Pe termen lung efectul se mai echilibrează, dar o expunere de peste 60% într-o singură monedă străină adaugă un risc pe care nu-l controlezi.'],
  tema:['Sector','Domeniul de activitate al companiei: tehnologie, sănătate, energie și așa mai departe. Acțiunile din același sector urcă și scad de obicei împreună, pentru că depind de aceleași lucruri (de exemplu investițiile în AI). Zece acțiuni din același sector nu înseamnă diversificare.'],
  fantoma:['„Totul în reperul tău”','Un portofoliu imaginar care primește exact aceleași depuneri ca tine, dar le pune pe toate în reperul tău. Dacă al tău e peste, alegerile tale au adăugat valoare. Dacă e sub, varianta simplă ar fi fost mai bună. Câștigul dintr-o vânzare pe care îl reinvestești nu e socotit bani noi, ca să nu primească și varianta reperul tău meritul alegerilor tale.'],
  pp:['Puncte procentuale (pp)','Diferența simplă dintre două procente: 12% față de 8% înseamnă 4 pp.'],
  analisti:['Consensul analiștilor','Ce recomandă analiștii băncilor de investiții care urmăresc compania: cumpărare, păstrare sau vânzare. Util ca termometru, nu ca adevăr.'],
  impozit:['Impozit 16%','La brokerii străini (Trading 212, eToro) declari singur câștigul net din vânzări în Declarația Unică, până pe 25 mai anul următor, și plătești 16%. Pierderile din același an se scad din câștiguri. Doar vânzările contează, nu ce ții.'],
  adauga:['Adaugă','Poziția e sub ținta ta și nimic nu spune „așteaptă”. E candidată pentru banii din luna asta. Planul lunar alege dintre acestea.'],
  pastreaza:['Păstrează','Totul e în regulă: ții ce ai și nu e nevoie să faci nimic.'],
  nu_adauga:['Nu mai adăuga','Poziția sau sectorul ei e deja peste plafon. Nu vinzi, doar nu mai pui bani noi aici.'],
  asteapta:['Așteaptă','Poziția e sub țintă, dar momentul nu e bun: urmează rezultatele trimestriale sau prețul a urcat foarte repede. Revino peste câteva săptămâni.'],
  verifica:['Verifică acțiunea','Prețul a coborât sub nivelul de alertă sau și trendul, și fundamentalele s-au deteriorat. Nu e un ordin de vânzare: citește știrile și întreabă-te dacă motivul pentru care ai cumpărat mai e valabil.'],
  reechilibreaza:['Reechilibrează','Poziția a crescut peste dublul plafonului. Varianta fără impozit: nu mai adaugi și o diluează depunerile. Vânzarea parțială grăbește lucrurile, dar câștigul se impozitează cu 16%.'],
  cumpara:['Cumpără luna asta','Acțiunea e în planul tău pentru luna asta. Planul alege cel mult 2 cumpărări: întâi oportunitățile, apoi pozițiile cele mai departe de țintă. Suma exactă e în fișa ei și în tabul Plan.'],
  reducere:['La reducere','Acțiunea a scăzut mult față de maximul pe un an (cel puțin 15%, sau mai mult la acțiunile agitate), dar cam cât sectorul ei sau piața, iar veniturile și analiștii arată tot bine. Asta o deosebește de o capcană: când scade doar compania, de obicei are un motiv. Se cumpără în trei tranșe: una acum, una când prețul nu mai scade (trece de media de 20 de zile), una când trendul s-a întors (trece de media de 200). Dacă sectorul e peste plafon, e doar informativ.'],
  scoridee:['Scorul unei idei','Din 100, cu aceleași criterii pentru orice companie: trendul (25), cum a mers față de reperul tău pe un an (15), profitabilitatea (20), creșterea veniturilor (15), evaluarea P/E (10), analiștii (15). Se raportează la criteriile pentru care există date; steluța înseamnă date incomplete (de obicei la companiile europene, fără fundamentale gratuite). Scorul decide ordinea ideilor și cât pui la prima cumpărare: 20%, 35% sau 50% din suma lunară, mai puțin dacă prețul e agitat.'],
  las:['Las-o','Nu e nimic de făcut acum. Poate fi în regulă, poate are deja destul loc în portofoliu sau poate e momentul prost pentru cumpărat. Motivul exact e în fișa acțiunii.'],
  mare:['Peste plafon','Acțiunea ocupă mult mai mult din portofoliu decât plafonul tău pe o singură poziție (de peste 2 ori). Nu e o problemă a companiei: doar nu mai cumpăra din ea. Varianta fără impozit e să lași depunerile noi să-i scadă ponderea.'],
  piata:['Scade cu piața','A coborât sub nivelul de alertă, dar pe 3 luni a mers cam ca piața (reperul tău): nu are în portofoliu destui „vecini” de sector cu care să fie comparată, iar scăderea vine din piață, nu din companie. Nu e un ordin de vânzare.'],
  sector:['Scade cu sectorul','A coborât sub nivelul de alertă, dar pe 3 luni a mers cam ca sectorul ei: scade tot sectorul, nu doar compania. Nu e un ordin de vânzare. Întrebarea e dacă vrei atâția bani într-un singur sector.'],
  uita:['Verifică poziția','Ceva s-a schimbat și merită 5 minute: prețul a coborât sub nivelul de alertă, trendul și fundamentalele s-au stricat, sau acțiunea a crescut mult peste locul pe care i l-ai dat. Nu e un ordin de vânzare: citește motivul din fișă.'],
  opor:['Oportunitate ★','O acțiune pe care oricum o adaugi a scăzut temporar (RSI sub 35 sau minus 10% față de maximul pe 3 luni), dar trendul lung și fundamentalele sunt în regulă. Un preț mai bun pentru o cumpărare planificată.'],
  // ----- v0.48: termenii de bază, pentru oricine începe. [titlu, explicație, exemplu, vezi și] -----
  actiune:['Acțiune','O bucată mică dintr-o companie. Dacă firma câștigă mai mult în timp, acțiunea tinde să valoreze mai mult, iar unele companii împart o parte din profit ca dividend. Dacă firma merge prost, acțiunea poate scădea mult, chiar până aproape de zero.','Ai 2 acțiuni Apple: deții o fărâmă din Apple, cu tot ce înseamnă asta, bune și rele.','etf diversificare dividende'],
  etf:['ETF','Un fond care se cumpără la bursă ca o acțiune, dar care ține în el un coș întreg de acțiuni (sau obligațiuni). Cumperi o singură bucată și deții, de fapt, câte puțin din sute sau mii de companii. E cel mai simplu mod de a te diversifica și are costuri mici.','VWCE ține peste 3.000 de companii din toată lumea. O singură unitate de VWCE e ca și cum ai avea câte o fărâmă din fiecare.','indice ter acc ucits diversificare'],
  indice:['Indice bursier','O listă de companii alese după o regulă, folosită ca termometru al pieței. Nu-l poți cumpăra direct, dar poți cumpăra un ETF care îl copiază.','S&P 500 = cele mai mari 500 de companii din SUA. MSCI World = companiile mari și mijlocii din țările dezvoltate.','etf'],
  obligatiune:['Obligațiune','Un împrumut pe care îl dai unui stat sau unei firme. Primești o dobândă fixă și banii înapoi la scadență. E mai liniștită decât o acțiune, dar și câștigă de obicei mai puțin pe termen lung.','Titlurile de stat românești (Tezaur, Fidelis) sunt obligațiuni: împrumuți statul pe 1–5 ani și primești o dobândă cunoscută dinainte.','titluri dobanda risc'],
  titluri:['Titluri de stat (Tezaur, Fidelis)','Obligațiuni emise de statul român pentru populație. Dobânda e fixă și cunoscută de la început, iar riscul e mic. Tezaur se cumpără la poștă sau online, Fidelis prin bancă sau broker și se poate vinde la bursă. Condițiile (dobândă, scutiri de impozit) se schimbă la fiecare emisiune, deci citește prospectul.','Pentru bani de care ai nevoie în 1–3 ani, titlurile de stat sunt de obicei mai potrivite decât acțiunile.','obligatiune urgenta orizont'],
  bursa:['Bursa','Piața unde se cumpără și se vând acțiuni, ETF-uri și obligațiuni. Prețul se formează din ce oferă cumpărătorii și ce cer vânzătorii, secundă de secundă, cât timp bursa e deschisă.','Bursa de la New York e deschisă cam între 16:30 și 23:00, ora României. În afara orelor, prețurile din aplicație stau pe loc.','broker ordin lichiditate'],
  broker:['Broker','Firma prin care cumperi și vinzi la bursă. Ține acțiunile pe numele tău, separat de banii ei. Trading 212, eToro și XTB sunt brokeri. Brokerii din străinătate nu rețin impozitul pentru tine, așa că îl declari singur.','Dacă brokerul dă faliment, acțiunile tale nu sunt ale lui și ar trebui să-ți revină. Pentru numerar există o schemă de garantare, cu plafon.','comision impozit w8ben'],
  ordin:['Ordin la piață și ordin limită','Ordinul e cererea ta către broker. „La piață” cumpără imediat, la prețul din acel moment. „Limită” cumpără doar dacă prețul ajunge la cel ales de tine, altfel așteaptă.','Pentru o investiție lunară într-un ETF mare, ordinul la piață, când bursa e deschisă, e simplu și suficient.','spread lichiditate'],
  fractiune:['Fracțiune de acțiune','O parte dintr-o acțiune. Trading 212 și eToro îți permit să cumperi de 50 de lei dintr-o acțiune care costă 2.000, așa că poți investi sume mici în orice companie.','Cu 100 de lei cumperi 0,2 dintr-o acțiune de 500 de lei.','actiune broker'],
  portofoliu_g:['Portofoliu','Tot ce ai investit, la un loc: acțiuni, ETF-uri, obligațiuni și numerar la broker. Contează cum arată împreună, nu doar fiecare bucată separat.','O acțiune care scade 20% contează puțin dacă e 3% din portofoliu și mult dacă e 40%.','pondere diversificare alocare'],
  randament:['Randament','Cât ai câștigat (sau pierdut) față de cât ai pus, în procente. Ca să compari corect, se exprimă de obicei pe an. Aplicația îl calculează ținând cont de când ai depus fiecare sumă.','Ai pus 1.000 de lei, acum ai 1.100: randament 10%. Dacă asta a durat 2 ani, e cam 4,9% pe an.','xirr randreal compus'],
  randreal:['Randament real','Randamentul după ce scazi inflația. Arată cât a crescut, de fapt, puterea ta de cumpărare.','Portofoliul a câștigat 8% într-un an, iar prețurile au crescut cu 5%: randamentul real e cam 3%.','inflatie randament'],
  inflatie:['Inflația','Cât cresc prețurile, în medie, într-un an. Banii care stau nemișcați pierd din putere: cu aceeași sumă cumperi mai puțin. Investițiile au rost doar dacă, pe termen lung, cresc mai repede decât inflația.','Cu inflație de 5%, 1.000 de lei de azi cumpără peste un an cât 952 de lei azi.','randreal dobanda'],
  dobanda:['Dobânda','Prețul banilor: ce primești când împrumuți bani (depozit, obligațiuni) sau ce plătești când împrumuți tu. Când dobânzile cresc, acțiunile au de obicei o perioadă mai grea, pentru că banii pot câștiga și fără risc.','Un depozit cu 5% pe an, cu inflație de 6%, te lasă tot puțin mai sărac.','inflatie compus obligatiune'],
  nerealizat:['Câștig sau pierdere „pe hârtie”','Diferența dintre valoarea de azi și cât ai plătit, pentru ce n-ai vândut încă. Nu e definitiv: se schimbă zilnic și nu se impozitează până nu vinzi.','Ai cumpărat la 100, acum e 80: ai o pierdere pe hârtie de 20%. Dacă revine la 110 și abia atunci vinzi, ai câștigat 10%.','realizat impozit'],
  realizat:['Câștig sau pierdere realizată','Rezultatul unei vânzări: diferența dintre cât ai primit și cât te-a costat. Pe câștigul net al anului plătești impozit, iar pierderile din același an se scad din câștiguri.','Vinzi cu 300 de lei peste cost și ai altă vânzare cu 100 de lei pierdere: declari un câștig net de 200 de lei.','nerealizat impozit'],
  pierdere:['Pierderea și scăderile','Orice investiție în acțiuni trece prin scăderi. Piața globală a avut ani cu minus 20–30% și, istoric, și-a revenit după luni sau ani. Pierderea devine definitivă doar dacă vinzi la minim. De aceea banii investiți în acțiuni ar trebui să fie bani de care nu ai nevoie în următorii 5 ani sau mai mult.','În 2020, piețele au scăzut cu circa o treime în câteva săptămâni și și-au revenit în câteva luni. În 2008 a durat câțiva ani.','corectie orizont urgenta drawdown'],
  drawdown:['Scăderea maximă','Cea mai mare cădere de la un vârf până la minimul de după. Arată cât de dureros a fost cel mai rău moment, nu doar media.','Ai ajuns la 10.000 de lei, apoi ai coborât la 7.500 înainte să urci din nou: scăderea maximă e 25%.','pierdere agitatie'],
  corectie:['Corecție și piață în scădere','Corecție = piața scade cu peste 10% față de vârf. Piață în scădere („bear market”) = peste 20%, de obicei pe o perioadă mai lungă. Piață în creștere („bull market”) = perioada lungă de urcare. Toate sunt normale în viața unei investiții pe termen lung.','Corecțiile vin, în medie, cam o dată la un an sau doi. Nu se pot prevedea bine.','pierdere timing'],
  agitatie_g:['Volatilitatea','Cât de mult și de des urcă și coboară un preț. Volatilitate mare înseamnă mișcări bruște, în ambele direcții. Nu e același lucru cu pierderea, dar îți pune răbdarea la încercare.','O acțiune de tehnologie mică poate mișca 5% într-o zi. Un ETF global mișcă de obicei sub 1%.','agitatie risc drawdown'],
  risc:['Riscul','Șansa ca rezultatul să fie altul decât te aștepți, inclusiv să pierzi bani. În general, ce poate aduce mai mult are și risc mai mare. Riscul scade prin diversificare și printr-un orizont lung, nu dispare.','Toți banii într-o singură acțiune: risc mare. Același ban într-un ETF global, ținut 15 ani: risc mult mai mic.','diversificare orizont agitatie'],
  diversificare:['Diversificarea','Să nu pui toate ouăle în același coș: bani în multe companii, sectoare și țări, ca o problemă într-un loc să nu-ți strice tot portofoliul.','Dacă o companie din 3.000 dă faliment, ETF-ul global aproape nu simte. Dacă e singura ta acțiune, pierzi tot.','etf risc corelatie pondere'],
  orizont:['Orizontul de timp','Peste cât timp vei avea nevoie de bani. Cu cât e mai lung, cu atât poți suporta mai multe scăderi pe drum, pentru că ai timp să aștepți revenirea.','Bani pentru un avans de casă peste 2 ani: depozit sau titluri de stat. Bani pentru pensie peste 25 de ani: în mare parte acțiuni.','risc urgenta proiectie'],
  capitalizare:['Capitalizarea','Cât valorează o companie la bursă: prețul unei acțiuni înmulțit cu numărul de acțiuni. Arată cât de mare e firma în ochii pieței.','Companiile cu capitalizare de peste 200 de miliarde de dolari se numesc „mega cap”: Apple, Microsoft, Nvidia.','pe actiune'],
  eps:['Profitul pe acțiune (EPS)','Profitul companiei împărțit la numărul de acțiuni. Când crește de la un an la altul, firma câștigă mai mult pentru fiecare acționar. Stă la baza raportului P/E.','Profit 10 miliarde, 1 miliard de acțiuni: EPS 10. La un preț de 200, P/E e 20.','pe'],
  divrand:['Randamentul dividendului','Dividendele pe un an împărțite la prețul acțiunii. Un randament foarte mare poate însemna că prețul a căzut din motive serioase, nu neapărat o afacere.','Acțiune de 100 de lei, dividende de 3 lei pe an: randamentul dividendului e 3%.','dividende acc'],
  comision:['Comisioanele','Ce plătești brokerului sau fondului. Pot fi pe tranzacție, la schimbul valutar, la retragere sau anual (TER-ul ETF-ului). Par mici, dar se adună și scad dobânda compusă.','O taxă de 1% pe an, pe 30 de ani, poate lua o parte vizibilă din valoarea finală.','ter spread curs costuri'],
  spread:['Spread','Diferența dintre prețul la care poți cumpăra și cel la care poți vinde în același moment. E un cost ascuns la fiecare tranzacție. E mic la ETF-urile mari și la orele obișnuite de bursă, mai mare la deschidere, seara târziu sau la acțiuni mici.','Cumperi la 100,10 și, dacă ai vinde imediat, ai primi 99,90: spread de 0,2%.','ordin lichiditate comision'],
  curs:['Cursul valutar','Prețul unei monede în altă monedă. Când cumperi o acțiune americană, plătești în dolari. Dacă dolarul scade față de leu, investiția ta valorează mai puțin în lei, chiar dacă acțiunea a stat pe loc. Aplicația folosește cursul BNR pentru impozit.','Acțiunea crește 10% în dolari, dar dolarul scade 5% față de leu: în lei ai cam 4,5%.','moneda comision'],
  pretmediu:['Prețul mediu de cumpărare','Media prețurilor plătite pentru toate bucățile dintr-o poziție, ponderată cu cantitățile. De la el se calculează câștigul sau pierderea.','Cumperi 1 bucată la 100 și 1 la 80: prețul mediu e 90. Dacă acum e 95, ești pe plus 5,6%.','nerealizat dca'],
  lichiditate:['Lichiditatea','Cât de repede poți transforma o investiție în bani, fără să pierzi din preț. Acțiunile mari și ETF-urile mari sunt foarte lichide. Un apartament, mult mai puțin.','Vinzi un ETF mare în câteva secunde, în orele de bursă. Banii ajung la broker în 1–2 zile.','spread urgenta'],
  fond:['Fond de investiții','Un coș de investiții administrat de o firmă, în care pui bani alături de alți investitori. ETF-ul e un fond care se tranzacționează la bursă. Fondurile mutuale de la bănci sunt tot fonduri, dar adesea au costuri anuale mai mari.','Un fond mutual cu 2% pe an față de un ETF cu 0,2%: diferența, pe 20 de ani, poate fi o parte importantă din câștig.','etf ter comision'],
  rebal:['Reechilibrarea','Readuci portofoliul la proporțiile alese, după ce unele părți au crescut mai mult decât altele. Cel mai ieftin: pui depunerile noi în ce a rămas în urmă, fără să vinzi (vânzarea se impozitează).','Ținta e 70% ETF și 30% acțiuni. Acțiunile au urcat la 40%: câteva luni pui banii doar în ETF.','pondere alocare dca'],
  timing:['Sincronizarea pieței','Încercarea de a cumpăra exact la minim și de a vinde exact la maxim. Aproape nimeni nu reușește constant. Investiția lunară, indiferent de știri, scutește de această presiune.','Cine a ratat cele mai bune 10 zile de bursă dintr-un deceniu a avut, istoric, un randament mult mai mic. Multe dintre ele au venit imediat după zile foarte proaste.','dca corectie'],
  numerar:['Numerarul la broker','Banii depuși, dar încă necheltuiți. Nu cresc odată cu piața. Unii brokeri plătesc o dobândă pe ei, cu condiții care se schimbă des.','Ai depus 500 de lei și ai cumpărat de 450: 50 de lei stau ca numerar.','broker urgenta'],
};
// Grupele dicționarului. Restul termenilor explică ecrane din aplicație.
const GLOS_ASCUNSE = ['adauga','pastreaza','nu_adauga','asteapta','verifica','reechilibreaza','cumpara','las','uita','reducere'];
const GLOS_ANALIZA = ['rsi','m200','m50','macd','atr','pe','eps','analisti','agitatie','corelatie','xirr','scoridee','prot','capitalizare','divrand','drawdown'];
const GLOS_APP = ['harta','orbita','proiectie','alocare','etfrec','portofoliu','pondere','nucleu','fantoma','pp','mare','piata','sector','opor'];
const glosGrup = k => GLOS_ANALIZA.includes(k) ? 'analiza' : GLOS_APP.includes(k) ? 'app' : 'baza';
// Din dicționar (sau din „Vezi și”) termenul înlocuiește foaia deschisă și are drum înapoi la listă.
function termen(k, din){ const g=GLOS[k]; if(!g) return; const vezi = (g[3]||'').split(' ').filter(x=>GLOS[x] && x!==k);
  (din ? foaie : openSheet)(`${capFoaie('carte', g[0], 'Ce înseamnă')}<p style="color:var(--ink2);font-size:var(--t3);line-height:1.6;margin:0 0 16px">${esc(g[1])}</p>
    ${g[2]?`<div class="glex"><span class="lbl">Pe exemplu</span><p>${esc(g[2])}</p></div>`:''}
    ${vezi.length?`<div class="lbl" style="margin:16px 0 8px">Vezi și</div><div class="glvezi">${vezi.map(x=>`<button class="glch" data-c="${A('termen',x,'d')}">${esc(GLOS[x][0])}</button>`).join('')}</div>`:''}
    ${din?`<button class="btn ghost" style="margin-top:16px" data-c="${A('glosar','inapoi')}">‹ Înapoi la dicționar</button>`:''}
    <button class="btn ghost" style="margin-top:${din?8:16}px" data-c="${A('closeSheet')}">Am înțeles</button>`); }
const q = k => `<button class="q" aria-label="Ce înseamnă?" data-c="${A('termen',k)}">?</button>`;
// Leagă termenii cunoscuți din textele motorului (textul e deja escapat).
const TL = [[/RSI/,'rsi'],[/media de 200 de zile|Media de 200/i,'m200'],[/[Mm]edia de 50 de zile/,'m50'],[/MACD/,'macd'],[/P\/E/,'pe'],[/nivelul de alertă|nivel de alertă/i,'prot'],[/Analiștii/,'analisti'],[/16%/,'impozit'],[/[Ss]ectorul(?= „)/,'tema']];
const link = s => { let h=esc(s); for(const [re,k] of TL) h=h.replace(re,m=>`<button class="term" data-c="${A('termen',k)}">${m}</button>`); return h; };

// ===== Date: repo privat prin API-ul GitHub =====
const GH = 'https://api.github.com/repos/';
const ghErr = s => s===401?'Token GitHub greșit sau expirat.':s===403?'Tokenul nu are permisiunea necesară.':s===404?'Nu găsesc repo-ul sau fișierul.':'GitHub: HTTP '+s;
async function gh(path, opt={}) {
  if (V?.pc && V.pc.acces !== 'complet' && opt.method && opt.method !== 'GET') throw new Error('Pe acest calculator, Analist doar citește. Fă asta de pe telefon.');
  const r = await fetch(GH+S.repo+path, {...opt, cache:'no-store', headers:{Authorization:'Bearer '+(opt.token||V?.token||''), Accept:opt.raw?'application/vnd.github.raw':'application/vnd.github+json', ...(opt.body?{'Content-Type':'application/json'}:{}), ...(opt.etag?{'If-None-Match':opt.etag}:{})}});
  if (opt.optional && r.status===404) return null;
  if (r.status===304) return {neschimbat:true};
  if (!r.ok) throw new Error(ghErr(r.status));
  if (opt.etag!==undefined) return {text:await r.text(), etag:r.headers.get('ETag')};
  return opt.raw ? r.text() : (r.status===204 ? null : r.json());
}
// Fișierele din repo, păstrate local cu ETag: dacă nu s-au schimbat, GitHub răspunde 304 și nu se descarcă nimic.
let FIS = {}; try { FIS = JSON.parse(LS.getItem(KEY+'_files')||'{}'); } catch(e){ FIS={}; }
const saveFIS = () => { try { LS.setItem(KEY+'_files', JSON.stringify(FIS)); } catch(e){} };
const FIS_RAPORT = 'rapoarte/ultimul.enc';
const FIS_INFLATIE = 'date/inflatie.json';
async function citesteFisier(path){
  const c = FIS[path], r = await gh('/contents/'+path, {raw:true, optional:true, etag:c?.etag||''});
  if (r===null) return {text:null, schimbat:!!c};
  if (r.neschimbat) {
    if (!c) throw new Error('Fișierul nu este disponibil în cache.');
    return {...c, schimbat:false};
  }
  return {etag:r.etag, text:r.text, schimbat:true};
}
function retineFisier(path, r){
  if (!r.schimbat) return;
  if (r.text === null) delete FIS[path]; else FIS[path] = {etag:r.etag, text:r.text};
}
async function fisier(path){
  const sesiune = V, repo = S.repo, r = await citesteFisier(path);
  if (V === sesiune && S.repo === repo) retineFisier(path, r);
  return r;
}
const J_ = t => { try { return t ? JSON.parse(t) : null; } catch(e){ return null; } };
// Fișierele din repo sunt criptate; se decriptează doar în memorie, cât timp aplicația e deblocată.
async function dinCache(raportCitit){
  if (!DK) return;
  const sesiune = V, repo = S.repo;
  const d = async f => { try { return J_(await decDate(FIS[f]?.text)); } catch(e) { return null; } };
  const [, snap, intra, ist, rap, notif, utilizator] = await Promise.all([
    motor().catch(()=>null), d('date/snapshot.enc'), d('date/intraday.enc'), d('date/istoric.enc'),
    raportCitit === undefined ? decRaport(FIS[FIS_RAPORT]?.text).catch(()=>null) : raportCitit,
    d('date/notificari.enc'), d('date/utilizator.enc'), citestePrimite()
  ]);
  if (V !== sesiune || S.repo !== repo) return;
  [SNAP, INTRA, IST, RAP, NOTIF] = [snap, intra, ist, rap?.trim() ? rap : null, notif];
  STARE = J_(FIS['date/stare.json']?.text);
  if (!SYNC_AMP) syncInit();
  try { if (utilizator) syncAplica(utilizator); } catch(e) {}
  aplicaProfil(); pregatesteCulori(); setTimeout(pazaAuto, 0);
}
// ===== Motorul (exact același cod care rulează în GitHub Actions) și profilul tău =====
let M = null, ED = null; // ED = profilul în curs de editare (previzualizare, nesalvat)
const motor = () => M ? Promise.resolve(M) : import('./analiza/runner/engine.js').then(m => (M = m));
const anAzi = () => new Date().getFullYear();
function profilUser(){
  const p = SNAP?.profil, tinteProprii = p?.tinteProprii;
  if (V?.profil) return { ...V.profil, tinteProprii: V.profil.tinteProprii ?? tinteProprii };
  return { ...(p?.pensie ? {pensie:p.pensie} : {}), ...(p?.reper && p.reper!=='VWCE' ? {reper:p.reper} : {}), ...(p?.etfBaza && p.etfBaza!=='VWCE' ? {etfBaza:p.etfBaza} : {}), anTinta: p?.anTinta || anAzi() + (p?.orizontAni || 10), suma: p?.contributieTipica || 350, tintaETF: p?.tintaETFProprie ? p.tintaETF : null, alese: p?.alese || [], impartire: p?.impartire || 'echilibrat', decizii: {}, tinteProprii };
}
// Recalculează țintele, semnalele, planul și avertizările după profil (orizont + sumă), direct pe telefon.
function aplicaProfil(u){
  if (SNAP?.pozitii) SNAP.pozitii = SNAP.pozitii.filter(p => !p.virtual); // pozițiile reale; ETF-urile alese stau separat
  if (!M || !Array.isArray(SNAP?.pozitii)) return;
  u = u || ED || profilUser();
  const azi = ziBucuresti(), pr = M.derivaProfil(u, azi);
  // Planul vede și ETF-urile alese de tine, încă necumpărate (valoare 0), ca să le poată da bani.
  const list = M.cuAlese(SNAP.pozitii, pr.alese);
  for (const v of list.filter(p=>p.virtual)) {
    const c=(SNAP.candidati||[]).find(x=>x.symbol===v.symbol);
    if (c) {
      Object.assign(v,{ind:c.ind,fund:c.fund,rec:c.rec,...(c.logo?{logo:c.logo}:{})});
      v.brokers = [['Trading 212',c.t212],['eToro',c.etoro]].filter(([,disponibil])=>disponibil===true).map(([broker])=>({broker}));
    } else v.brokers = [];
    v.datePlanLipsa = !(c?.ind?.pret>0 && pretRecent(c?.actualizat, azi));
  }
  const t = M.tinte(list, pr); list.forEach(p => p.tinta = t[p.symbol]);
  for (const p of SNAP.pozitii) {
    p.datePlanLipsa = !(p.ind?.pret>0 && pretRecent(p.ind?.data, azi));
  }
  for (const p of list) { try { Object.assign(p, M.evalueaza(p, {ind:p.ind, rec:p.rec, fund:p.fund, rezultate:p.rezultate, ref3l:p.ref3l, refNume:p.refNume}, SNAP.teme, azi, pr)); } catch(e) { if (!p.virtual) throw e; p.semnal = 'adauga'; } }
  SNAP.virtuale = list.filter(p => p.virtual);
  const {ramas} = sumaLuniiVerificata(pr.contributieTipica);
  const admis = planDateComplete();
  SNAP.planuri = { [pr.contributieTipica]: admis && ramas!==null
    ? M.planLunar(list,SNAP.totalRON,ramas,pr).map(l=>M.planExact(l,list,SNAP.fx)) : [] };
  SNAP.avertizari = M.avertizariPortofoliu({list: SNAP.pozitii, teme:SNAP.teme, total:SNAP.totalRON}, pr);
  SNAP.profil = pr;
}
async function salveazaProfil(){
  if (!ED || !V) return; PROF_DESCHIS = false; if (doarCitire()) { ED = null; render(); return; }
  const v = V.profil || {};
  V.profil = { anTinta: ED.anTinta, suma: ED.suma, tintaETF: ED.tintaETF ?? null, alese: ED.alese || v.alese || [], impartire: ED.impartire || v.impartire || 'echilibrat', decizii: ED.decizii || v.decizii || {}, tinteProprii: ED.tinteProprii ?? v.tinteProprii, ...campuriV82({...v, ...ED}), alerte: alerte(), sincronizat: false }; syncDetecteaza(); ED = null; await salveazaSeif();
  aplicaProfil(); vib(); render(); await sincronizeazaProfil();
}
// Profilul ajunge în GitHub criptat cu cheia de date, printr-o rulare a analizei (nu e nevoie de alte permisiuni).
const profilDeTrimis = p => ({ anTinta: p.anTinta, suma: p.suma, tintaETF: p.tintaETF ?? null,
  alese: p.alese || [], impartire: p.impartire || 'echilibrat', alerte: p.alerte || [], tinteProprii: p.tinteProprii, ...campuriV82(p) });
function campuriV82(p){ return { ...(p?.pensie ? { pensie: p.pensie } : {}), ...(p?.reper ? { reper: p.reper } : {}), ...(p?.etfBaza ? { etfBaza: p.etfBaza } : {}) }; }
let PROFIL_TRIMIS = null;
async function sincronizeazaProfil(mod='zi'){
  if (!V?.profil || !DK || ePCcitire()) return;
  const sesiune = V, repo = S.repo, continut = JSON.stringify(profilDeTrimis(V.profil));
  const id = crypto.randomUUID();
  PROFIL_TRIMIS = id;
  const curent = () => V === sesiune && S.repo === repo && PROFIL_TRIMIS === id && V.profil && JSON.stringify(profilDeTrimis(V.profil)) === continut;
  try {
    V.profil.sincronizat = false;
    await salveazaSeif();
    const ct = await encInput('profil', { ...JSON.parse(continut), confirmare: id });
    if (!curent()) return;
    await gh('/actions/workflows/analiza.yml/dispatches', {method:'POST', body:JSON.stringify({ref:'main', inputs:{mod, profil:ct}})});
    if (!curent()) return;
    toast('Profil trimis. Așteaptă confirmarea din GitHub.');
    for (let i = 0; i < 24 && curent(); i++) {
      await new Promise(r => setTimeout(r, 10000));
      if (!curent()) return;
      const r = await fisier('date/profil-confirmari.enc').catch(() => null);
      const lista = r?.text ? await decDate(r.text).then(J_).catch(() => null) : null;
      const confirmare = Array.isArray(lista) && lista.find(x => x.id === id);
      if (!confirmare || !curent()) continue;
      const motorVechi = confirmare.ok === true && V.profil.tinteProprii !== undefined && confirmare.tinteProprii !== true;
      V.profil.sincronizat = confirmare.ok === true && !motorVechi;
      await salveazaSeif();
      toast(motorVechi ? 'Ținte salvate local. Actualizează analiza din Acasă pentru sincronizare.' : confirmare.ok ? 'Profil sincronizat.' : 'GitHub a respins profilul. Verifică valorile și retrimite.');
      return;
    }
    if (curent()) toast('Profilul este salvat local. GitHub încă nu a confirmat sincronizarea.');
  } catch(e) {
    if (curent()) toast(/422/.test(e.message) ? 'Salvat local. Actualizează workflow-ul analiza.yml.' : 'Salvat local. Trimiterea către GitHub a eșuat.');
  } finally {
    if (PROFIL_TRIMIS === id) { PROFIL_TRIMIS = null; if (V === sesiune) render(); }
  }
}


let ULTIM = 0, TRANZ = '', ANIM = true; // ANIM: totalul se animă doar când sosesc date noi
// Bursa e deschisă (zi lucrătoare, 10:00–23:00 ora României: Europa de la 10, SUA până la 23). Sărbătorile nu contează:
// o cerere de prețuri într-o zi fără bursă doar confirmă prețurile de ieri.
function bursaDeschisa(d = new Date()){
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone:'Europe/Bucharest', weekday:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(d).map(x=>[x.type,x.value]));
  const m = +p.hour*60 + +p.minute; return !['Sat','Sun'].includes(p.weekday) && m >= 600 && m < 1380;
}
function varstaDate(){ const g = intraValid() ? INTRA.generat : SNAP?.generat; return g ? Date.now() - Date.parse(g) : Infinity; }
// „Actualizează”: aduce ce a scris analiza din GitHub; dacă nu e nimic nou, iar bursa e deschisă și prețurile au peste 20 de minute,
// cere chiar acum o analiză scurtă (prețurile de acum, ~40 de secunde). Seara și în weekend, spune de când sunt datele.
async function actualizeaza(){
  if (RULEAZA || !live()) { await reincarca(true); return; }
  const r = await reincarca();
  if (!r || OFFLINE) return;
  if (SNAP?.incomplet) { toast('Un broker este indisponibil. Sunt afișate ultimele date complete.'); return; }
  const mesaj = mesajActualizare(r);
  if (mesaj) { toast(mesaj); return; }
  const v = varstaDate();
  if (!RULEAZA && bursaDeschisa() && v > 20*60e3 && !S.kill && !ePCcitire()) { ruleaza(false, true); return; }
  toast(v < 20*60e3 ? `Datele sunt de acum ${Math.max(1, Math.round(v/60e3))} min. Nimic nou.` : bursaDeschisa() ? 'Nimic nou.' : 'Bursa e închisă. Datele sunt de la ultima analiză.');
}
function mesajActualizare(r){
  if (SNAP?.incomplet) return 'Un broker este indisponibil. Sunt afișate ultimele date complete.';
  if (r.portofoliu) return 'Actualizat.';
  if (r.raport) return 'Raportul de dimineață a fost actualizat.';
  if (RAP_STARE) return RAP_STARE;
  if (r.altele) return 'Datele au fost actualizate.';
  return '';
}
let REINCARCARE = null;
async function reincarca(manual){
  if (!REINCARCARE || REINCARCARE.sesiune !== V || REINCARCARE.repo !== S.repo) {
    const cerere = {sesiune:V, repo:S.repo};
    REINCARCARE = cerere;
    cerere.promisiune = reincarcaDate(cerere).finally(()=>{
      if (REINCARCARE === cerere) { REINCARCARE = null; $('bref').classList.remove('spin'); }
    });
  }
  const r = await REINCARCARE.promisiune;
  if (manual === true && r && !OFFLINE) toast(mesajActualizare(r) || 'Nimic nou de la ultima verificare.');
  return r;
}
function observatieInflatie(x){
  return Number.isFinite(x?.an) && x.an>-100 && /^\d{4}-(0[1-9]|1[0-2])$/.test(x.luna) && x.luna<ziBucuresti().slice(0,7) ? x : null;
}
async function reincarcaDate({sesiune, repo}){
  if (are_seif() && !V) { LOADED=true; stare(); render(); return; } // blocat: nimic de încărcat
  const curent = () => V === sesiune && S.repo === repo, eraOffline = OFFLINE;
  $('bref').classList.add('spin'); OFFLINE=false;
  try {
    if (live()) {
      const principal = 'date/snapshot.enc';
      const fisiere = [principal,FIS_RAPORT,'date/intraday.enc','date/istoric.enc','date/notificari.enc','date/utilizator.enc',FIS_INFLATIE,'date/stare.json'];
      const rez = await Promise.all(fisiere.map(f=>citesteFisier(f).catch(eroare=>({eroare}))));
      if (!curent()) return;
      const [portofoliu, raportNou] = rez;
      const problema = portofoliu.eroare || rez.at(-1).eroare || (FIS[principal] && !portofoliu.text && new Error('Datele portofoliului lipsesc din GitHub.'));
      if (problema) throw problema;
      const portofoliuNou = !!portofoliu.text && (portofoliu.schimbat || !SNAP);
      const date = portofoliuNou ? await decDate(portofoliu.text).then(J_).catch(()=>null) : null;
      if (portofoliuNou && !Array.isArray(date?.pozitii)) throw new Error('Datele portofoliului nu pot fi citite.');
      let rap = RAP, eroareRaport = '', raportAcceptat = false;
      if (raportNou.eroare) eroareRaport = 'Raportul nu a putut fi descărcat.';
      else if (!raportNou.text && FIS[FIS_RAPORT]) eroareRaport = 'Raportul nu mai este disponibil în repo.';
      else if (raportNou.text && (raportNou.schimbat || !rap)) {
        const citit = await decRaport(raportNou.text).catch(()=>null);
        if (citit?.trim()) { rap = citit; raportAcceptat = raportNou.schimbat; }
        else eroareRaport = 'Raportul nu poate fi decriptat sau este gol.';
      }
      if (!curent()) return;
      const stareRaportSchimbata = RAP_STARE !== eroareRaport;
      RAP_STARE = eroareRaport;
      fisiere.forEach((f,i)=>{
        const r = rez[i];
        if (r.eroare || (f===FIS_RAPORT && eroareRaport)) return;
        if (f===FIS_INFLATIE && r.schimbat) {
          const noua = observatieInflatie(J_(r.text)), veche = observatieInflatie(J_(FIS[f]?.text));
          if (!noua || (veche && noua.luna<veche.luna)) { r.schimbat=false; return; }
        }
        retineFisier(f,r);
      });
      saveFIS(); await dinCache(rap);
      if (!curent()) return;
      ULTIM=Date.now(); verificaCod().catch(()=>{}); if (typeof verificaRulari === 'function') setTimeout(()=>verificaRulari().catch(()=>{}), 1500); versiuneSite().then(v=>{ if (curent() && v && analizaNoua() && VIEW==='azi') render(); }).catch(()=>{});
      const altele = rez.slice(2).some(x=>x.schimbat);
      const schimbat = portofoliuNou || raportAcceptat || stareRaportSchimbata || altele || eraOffline || !LOADED;
      LOADED=true; stare(); if (schimbat) { ANIM=true; render(); }
      if (raportAcceptat || stareRaportSchimbata) actualizeazaFoaieRaport();
      ancora(); setTimeout(verificaAbonament, 3000);
      return {portofoliu:portofoliuNou, raport:raportAcceptat, altele};
    }
    // neconectat: nu există date de arătat, doar ecranul Pornire
    SNAP = null; IST = null; RAP = null; INTRA = null; RAP_STARE = '';
  } catch(e) {
    if (!curent()) return;
    if (live() && FIS['date/snapshot.enc']) {
      await dinCache(); if (!curent()) return;
      OFFLINE=true; toast(navigator.onLine ? e.message + ' Sunt afișate ultimele date salvate.' :'Fără conexiune: arăt ultimele date salvate.');
    } else { OFFLINE = !navigator.onLine; if (!OFFLINE) toast(e.message); }
  }
  LOADED=true; stare(); render(); ancora(); setTimeout(verificaAbonament, 3000);
}
addEventListener('offline',()=>{ if (!live()) return; OFFLINE=true; stare(); render(); });
addEventListener('online',()=>{ if (live()) reincarca(); });
// La revenirea în aplicație: verifică dacă au apărut date noi (cererile neschimbate costă doar un 304).
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && live() && Date.now()-ULTIM > 5*60e3) reincarca().then(()=>pretProaspat()); });
// v0.73: cât aplicația stă deschisă în timpul bursei, aduce singură ce a scris analiza (la 5 minute). Cererile întreabă doar „s-a schimbat?”
// (ETag): dacă nu, GitHub nu retrimite nimic. Nu pornește rulări noi: de asta se ocupă cron-job.org și „Actualizează”.
setInterval(()=>{ if (!document.hidden && V && live() && !RULEAZA && !OFFLINE && bursaDeschisa() && Date.now()-ULTIM > 4.5*60e3) reincarca(); }, 60e3);
// v0.44: la deschiderea aplicației, cu bursa deschisă și prețurile mai vechi de 15 minute, cere singură prețurile de acum
// (cel mult o dată la 15 minute, ca să nu consume minute GitHub degeaba). Se poate opri din Setări → Avansat → Analiza automată.
function pretProaspat(){
  if (S.faraAuto || RULEAZA || OFFLINE || !live() || S.kill || ePCcitire() || !SNAP || !bursaDeschisa()) return;
  if (varstaDate() < 15*60e3 || Date.now()-(S.autoPret||0) < 15*60e3) return;
  S.autoPret = Date.now(); save(); ruleaza(false, true);
}
function cand(iso){
  if(!iso) return ''; const m=(Date.now()-Date.parse(iso))/60e3;
  if (m<1) return 'acum'; if (m<60) return `acum ${Math.round(m)} min`; if (m<24*60 && new Date(iso).getDate()===new Date().getDate()) return `azi ${new Date(iso).toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit'})}`;
  if (m<48*60) return `ieri ${new Date(iso).toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit'})}`; return dataRo(iso);
}
const zileVechi = () => SNAP ? (Date.now()-Date.parse(SNAP.generat))/864e5 : 0;
// v0.69: zilele de bursă. Nu se numără sâmbăta, duminica și sărbătorile comune burselor din plan (Xetra, Euronext, NYSE):
// 1 ianuarie, 24–26 și 31 decembrie, Vinerea Mare și a doua zi de Paști (Paștele catolic, după care merg bursele).
const PASTE = an => { const a=an%19, b=Math.floor(an/100), c=an%100, d=Math.floor(b/4), e=b%4, f=Math.floor((b+8)/25), g=Math.floor((b-f+1)/3),
  h=(19*a+b-d-g+15)%30, i=Math.floor(c/4), k=c%4, l=(32+2*e+2*i-h-k)%7, m=Math.floor((a+11*h+22*l)/451), x=h+l-7*m+114;
  return Date.UTC(an, Math.floor(x/31)-1, x%31+1); };
function ziDeBursa(iso){
  const t = Date.parse(iso+'T00:00:00Z'), z = new Date(t).getUTCDay(); if (z===0 || z===6) return false;
  if (['01-01','12-24','12-25','12-26','12-31'].includes(iso.slice(5,10))) return false;
  const p = PASTE(new Date(t).getUTCFullYear()); return t !== p-2*864e5 && t !== p+864e5;
}
// Câte zile de un anumit fel au trecut ÎNTREGI între două date (fără capete). Vineri → marți: o zi de bursă (lunea).
function zileIntre(de, pana, fel){
  let n = 0; const s = Date.parse(pana+'T00:00:00Z');
  for (let t = Date.parse(de+'T00:00:00Z')+864e5; t < s && n < 400; t += 864e5) if (fel(new Date(t).toISOString().slice(0,10))) n++;
  return n;
}
const ziLucratoare = iso => ![0,6].includes(new Date(iso+'T00:00:00Z').getUTCDay());
// Prețul e recent dacă între ziua lui și azi a lipsit cel mult o zi de bursă (ca înainte: vineri → marți e bine, joi → marți nu).
// Până în 0.68 regula număra zile calendaristice (cel mult 4) și scotea VWCE din plan după Crăciun, Anul Nou și Paști.
const pretRecent = (data, azi) => typeof data==='string' && /^\d{4}-\d\d-\d\d/.test(data) && data.slice(0,10) <= azi && zileIntre(data.slice(0,10), azi, ziDeBursa) <= 1;
// Analiza completă rulează în fiecare seară de luni până vineri. Datele sunt vechi când a trecut cel puțin o zi lucrătoare întreagă fără ea.
function dateVechi(){
  if (!SNAP?.generat || SNAP.demo || !Number.isFinite(Date.parse(SNAP.generat))) return null;
  const data = ziBucuresti(new Date(SNAP.generat)), ratate = zileIntre(data, ziBucuresti(), ziLucratoare);
  return ratate >= 1 ? { data, ratate, zile: Math.floor(zileVechi()) } : null;
}
const zileTxt = n => `${n} ${de(n)}${n===1?'zi':'zile'}`;
// Datele vechi și erorile ultimei rulări stau sus pe Acasă, nu sub lista de poziții.
function bandaVechime(){
  if (!live() || !SNAP) return '';
  const av = dateVechi(); let h = '';
  if (av) h += `<div class="al err"><b>Datele sunt din ${esc(ziRo(av.data))}</b>${av.zile>=1?` (de ${zileTxt(av.zile)})`:''}. Analiza de seară a lipsit ${av.ratate===1?'o dată':`${av.ratate} ${de(av.ratate)}seri la rând`}. Verifică în GitHub → Actions dacă rulările au eșuat.</div>`;
  for (const a of SNAP.erori || []) h += `<div class="al err"><b>Problemă la ultima rulare:</b> ${esc(a)}</div>`;
  // v0.76.1: prețurile de azi stau pe loc în timpul bursei (verificările eșuează sau nu mai pornesc)
  const ultim = intraValid() ? INTRA.generat : SNAP.generat;
  if (!av && bursaDeschisa() && varstaDate() > 75*60e3 && RULARI_ZI && ultim) {
    const ora = ziBucuresti(new Date(ultim)) === ziBucuresti() ? `de la ${oraRo(ultim)}` : `din ${esc(cand(ultim))}`;
    if (RULARI_ZI.esuate) h += `<div class="al err"><b>Prețurile sunt ${ora}.</b> ${RULARI_ZI.esuate===1?'Ultima verificare din GitHub a eșuat':`Ultimele ${RULARI_ZI.esuate} verificări din GitHub au eșuat`}, așa că cifrele nu se mai actualizează. <button class="link" data-c="${A('conexiuniFoaie')}">Vezi de ce</button></div>`;
    else if (!RULARI_ZI.ultima || Date.now() - Date.parse(RULARI_ZI.ultima) > 60*60e3) h += `<div class="al warn"><b>Prețurile sunt ${ora}.</b> Nicio verificare n-a mai pornit ${RULARI_ZI.ultima && ziBucuresti(new Date(RULARI_ZI.ultima)) === ziBucuresti() ? `de la ${oraRo(RULARI_ZI.ultima)}` : 'azi'}: GitHub sau cron-job.org nu au rulat-o. <button class="link" data-c="${A('actualizeaza')}">Actualizează acum</button></div>`;
  }
  // v0.77: cursul valutar greșit schimbă imediat valoarea în lei: îl spunem sus
  const cg = verificareProbleme().curs.filter(x => x.tip !== 'vechime');
  if (cg.length) h += `<div class="al err"><b>Cursul valutar pare greșit.</b> ${cg[0].tip==='broker'?`Trading 212 folosește ${nf(cg[0].broker,4)} lei pentru 1 ${cg[0].moneda}, analiza ${nf(cg[0].bnr,4)}.`:cg[0].tip==='etoro'?'Valoarea în lei a unor poziții eToro nu folosește cursul analizei.':'Cursul citit iese din intervalul obișnuit.'} Valorile în lei pot fi greșite. <button class="link" data-c="${A('verificareFoaie')}">Vezi verificarea</button></div>`;
  // v0.76.1: prețuri de azi care par greșite (o divizare, un preț lipsă): poziția rămâne la prețul analizei, dar spunem de ce
  const dub = intraDubioase();
  if (dub.length) h += `<div class="al warn"><b>${dub.length===1?'Un preț de azi pare greșit':'Câteva prețuri de azi par greșite'}:</b> ${dub.map(x=>`${esc(x.symbol)} ${Number.isFinite(x.var) && x.pret > 0 ? sg(x.var,0)+'%' : '(preț lipsă)'}`).join(', ')}. Poate fi o eroare de date sau o divizare a acțiunilor. Până la analiza de seară, ${dub.length===1?'poziția e socotită':'pozițiile sunt socotite'} la prețul de ieri.</div>`;
  return h;
}
// v0.76.1: ce s-a întâmplat cu verificările din timpul zilei, doar când prețurile au peste 75 de minute în timpul bursei
// (o cerere la cel mult 10 minute; tokenul calculatorului „doar citire” nu vede rulările, deci acolo nu întrebăm)
var RULARI_ZI = null;
async function verificaRulari(){
  if (!live() || !V || ePCcitire() || OFFLINE || !bursaDeschisa() || varstaDate() < 75*60e3) { RULARI_ZI = null; return; }
  if (Date.now() - (verificaRulari.t || 0) < 10*60e3) return; verificaRulari.t = Date.now();
  const r = await gh('/actions/workflows/analiza.yml/runs?per_page=6', { optional:true }).catch(() => null); if (!r) return;
  const l = (r.workflow_runs || []).filter(x => x && typeof x.created_at === 'string'); let esuate = 0;
  for (const x of l) { if (x.status !== 'completed') continue; if (x.conclusion === 'success') break; if (x.conclusion === 'failure') esuate++; }
  const nou = { esuate, ultima: l[0]?.created_at || null }, schimbat = JSON.stringify(nou) !== JSON.stringify(RULARI_ZI && { esuate: RULARI_ZI.esuate, ultima: RULARI_ZI.ultima });
  RULARI_ZI = nou; if (schimbat && VIEW === 'azi' && !GO_PEND) render();
}
function stare(){
  const p=$('pill'); p.className='pill'+(OFFLINE?' off':''); p.textContent='Offline';
  document.body.classList.toggle('nolive', !live());
  $('blk').style.display = live() ? '' : 'none';
  const ultim = intraValid() ? INTRA.generat : SNAP?.generat;
  $('stare').textContent = ultim ? cand(ultim) : ''; $('stare').classList.toggle('viu', !!ultim && Date.now()-Date.parse(ultim) < 90*60e3);
  document.querySelector('nav button[data-v=azi]').querySelector('.dot')?.remove();
  bulinaNout();
}
// ===== Tranziții (v0.47: doar animații CSS pe compozitor; View Transitions scos, pentru că oprea ecranul) =====
let ANIM_OPRIT = false;
// v0.47: schimbările în aceeași pagină (contul, sortarea, vederea, modul începător): pagina se redesenează imediat,
// apoi apare cu o scurtă trecere de opacitate (pe compozitor). Fără View Transitions, deci fără poză înghețată.
function redesenLin(fn){ fn(); const v = $('v'); if (!v || miscareRedusa()) return; v.classList.remove('lin'); requestAnimationFrame(()=>{ v.classList.add('lin'); clearTimeout(redesenLin.t); redesenLin.t = setTimeout(()=>v.classList.remove('lin'), 320); }); }
// v0.47: trecerea între ecrane fără „înghețare”. Înainte, View Transitions ținea pe ecran o poză a paginii vechi cât se
// construia cea nouă (100–200 ms pe telefon): asta era micul freeze. Acum: meniul de jos reacționează în același cadru,
// pagina veche pleacă printr-o animație pe compozitor (merge lin chiar dacă firul principal lucrează), pagina nouă se
// construiește în timpul ei și intră tot pe compozitor. Nimic nu așteaptă o poză.
let GO_T = 0, GO_N = 0, GO_PEND = false;
function go(v, dir){ if (ED && v!=='plan') { ED=null; aplicaProfil(); } const i0=TABS.indexOf(VIEW), i1=TABS.indexOf(v), sens = i0<0||i1<0||i0===i1 ? '' : i1>i0 ? 'dr' : 'st'; if(v!==VIEW) vib();
  const n = ++GO_N, schimba = v!==VIEW, el = $('v');
  // 1) meniul: imediat (indicatorul alunecă prin CSS, pe compozitor)
  document.querySelectorAll('nav button').forEach(b=>{ const on=b.dataset.v===v; b.classList.toggle('on',on); b.classList.remove('pop'); if (on) { void b.offsetWidth; b.classList.add('pop'); } }); // animația iconiței pornește din nou la fiecare atingere (meniul e mic: așezarea lui e ieftină)
  $('bset')?.classList.toggle('on', v==='setari'); muta();
  if (!schimba || !sens || ANIM_OPRIT || matchMedia('(prefers-reduced-motion: reduce)').matches || !el) { clearTimeout(GO_T); GO_PEND=false; el?.classList.remove('pleaca','tpdr','tpst'); VIEW=v; render(); scrollTo(0,0); return; }
  // starea aplicației trece imediat pe pagina nouă (notificările, datele care sosesc între timp o văd deja);
  // doar desenul așteaptă sfârșitul animației de plecare: o redesenare cerută între timp se face la schimb
  VIEW = v; GO_PEND = true;
  // 2) pagina veche pleacă (opacitate + deplasare, pe compozitor); între timp se pregătește cea nouă
  el.classList.remove('vine','tvdr','tvst'); el.classList.add('pleaca', sens==='dr'?'tpdr':'tpst');
  clearTimeout(GO_T); const t0 = performance.now();
  // textul paginii noi se construiește cât pleacă cea veche (animația merge pe compozitor), apoi se pune pe ecran
  setTimeout(()=>{ if (n!==GO_N) return; try { render.pre = SNAP ? { v, html: vederi[v]?.() } : null; } catch(e) { render.pre = null; }
    GO_T = setTimeout(()=>{ if (n!==GO_N) return; GO_PEND = false; TRANZ=''; render.vine = sens; render(); scrollTo(0,0); el.classList.remove('pleaca','tpdr','tpst'); }, Math.max(0, 110 - (performance.now()-t0))); }, 0);
}
// Fișa acțiunii: avatarul din listă crește și devine antetul fișei; la închidere se întoarce la locul lui.
// v0.47: fără View Transitions (țineau ecranul pe o poză cât se construia fișa). Foaia urcă prin CSS, iar sigla zboară
// printr-o copie pusă deasupra, animată doar cu transform (pe compozitor): nimic nu se oprește.
const miscareRedusa = () => ANIM_OPRIT || matchMedia('(prefers-reduced-motion: reduce)').matches;
function zborAvatar(din, spre, catre, dur){
  // din: elementul de unde pleacă; spre: elementul unde ajunge. v0.55: ținta se citește la fiecare cadru (foaia încă urcă),
  // iar copia rămâne lipită de ea până când foaia se oprește: sigla nu mai „sare” la final.
  if (!din || !spre || miscareRedusa()) return;
  const r0 = din.getBoundingClientRect(), r1 = spre.getBoundingClientRect();
  if (!r0.width || !r1?.width || r0.bottom < 0 || r0.top > innerHeight) return;
  const c = spre.cloneNode(true), cs = getComputedStyle(spre); c.removeAttribute('id'); if (!spre.classList.contains('av')) Object.assign(c.style, { font:cs.font, color:cs.color, letterSpacing:cs.letterSpacing, whiteSpace:'nowrap' });
  Object.assign(c.style, { position:'fixed', left:'0', top:'0', width:r1.width+'px', height:r1.height+'px', margin:'0', zIndex:'60', pointerEvents:'none', transformOrigin:'0 0', viewTransitionName:'none', willChange:'transform' });
  document.body.appendChild(c); din.style.visibility = 'hidden'; spre.style.visibility = 'hidden';
  const t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 3); let prev = null, stabil = 0, gata = false;
  const fin = () => { if (gata) return; gata = true; c.remove(); din.style.visibility = ''; spre.style.visibility = ''; };
  const pas = now => { if (gata) return; const r = spre.getBoundingClientRect(), t = Math.min(1, (now - t0) / dur), e = ease(t);
    const x = r0.left + (r.left - r0.left) * e, y = r0.top + (r.top - r0.top) * e, k = (r0.width + (r.width - r0.width) * e) / r1.width;
    c.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    if (t >= 1) { stabil = prev && Math.abs(prev.top - r.top) < 0.5 && Math.abs(prev.left - r.left) < 0.5 ? stabil + 1 : 0; if (stabil >= 2 || now - t0 > dur + 600) return fin(); }
    prev = r; requestAnimationFrame(pas); };
  requestAnimationFrame(pas); setTimeout(fin, dur + 900);
}
// v0.57: fișa crește din rândul atins: un panou pornește de pe rând și se întinde până la locul foii, apoi apare conținutul
function crestePanou(r0, sh){
  if (miscareRedusa() || !r0.width || r0.bottom < 0 || r0.top > innerHeight) return;
  sh.classList.add('morf'); const dw = DESK.matches, sw = sh.offsetWidth, shh = sh.offsetHeight; // pe calculator ținta e fereastra din mijloc
  const r1 = dw ? { top:(innerHeight-shh)/2, left:(innerWidth-sw)/2, right:(innerWidth-sw)/2, bottom:(innerHeight-shh)/2 } : { top: innerHeight - shh + (parseFloat(sh.style.getPropertyValue('--jum'))||0) * sh.classList.contains('jum'), left:0, right:0, bottom:0 };
  const m = document.createElement('div'); m.className = 'morf'; m.setAttribute('aria-hidden','true'); $('veil').after(m);
  const ins = (t,r,b,l,k) => `inset(${t}px ${r}px ${b}px ${l}px round ${k}px)`;
  const a = m.animate([{ clipPath: ins(r0.top, innerWidth-r0.right, innerHeight-r0.bottom, r0.left, 16), opacity: .9 },
    { clipPath: ins(Math.max(r1.top,0), r1.right, r1.bottom, r1.left, 24), opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.2,.85,.25,1)', fill: 'forwards' });
  const fin = () => { m.remove(); sh.classList.remove('morf'); };
  a.onfinish = () => { m.animate([{opacity:1},{opacity:0}], {duration:160, fill:'forwards'}).onfinish = fin; }; setTimeout(fin, 900);
}
// v0.57: atingi o planetă din galaxie: un cerc în culoarea ei se mărește peste ecran, iar fișa urcă din el
function zoomPlaneta(x, y, r, col, sym){
  if (miscareRedusa() || S.fx === 'redus') { detaliu(sym); return; }
  const z = document.createElement('div'); z.className = 'zoomp'; z.setAttribute('aria-hidden','true');
  Object.assign(z.style, { left:(x-r)+'px', top:(y-r)+'px', width:2*r+'px', height:2*r+'px', background:`radial-gradient(circle at 35% 30%, #fff8, ${col} 45%, color-mix(in srgb, ${col} 40%, #000) 100%)` });
  document.body.appendChild(z);
  const k = Math.min(4, Math.max(1.5, 78 / r));
  const tx = innerWidth * .53 - x, ty = innerHeight * .42 - y;
  z.animate([{ transform:'scale(1)', opacity:1 }, { transform:`translate(${tx*.55}px,${ty*.55}px) scale(${k})`, opacity:.85, offset:.55 }, { transform:`translate(${tx}px,${ty}px) scale(${k})`, opacity:0 }], { duration:520, easing:'cubic-bezier(.5,0,.3,1)', fill:'forwards' }).onfinish = () => z.remove();
  setTimeout(()=>{ z.remove(); }, 1200); vib(); const pagina = VIEW, sesiune = V;
  setTimeout(()=>{ if (VIEW === pagina && V === sesiune && !SHEET_ON()) detaliu(sym); }, 235);
}
// v0.57: căutare rapidă — scrii „nv” și apare NVDA; caută în pozițiile tale și în ideile noi din catalog
function cautare(){
  openSheet(`<div class="fisa cautf" data-plin><div class="dh"><div class="grab"></div><h2 style="margin:0 0 12px">Caută o acțiune</h2>
    <label class="qbox">${ic('lupa')}<input id="qcauta" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Simbol sau nume, de exemplu nv" aria-label="Simbol sau nume"></label></div>
    <div id="qrez" role="list" aria-live="polite"></div></div>`);
  const q = $('qcauta'); q.addEventListener('input', cautaFiltru); q.addEventListener('keydown', e=>{ if (e.key==='Enter') { e.preventDefault(); $('qrez').querySelector('button')?.click(); } });
  cautaFiltru(); setTimeout(()=>{ try { q.focus({preventScroll:true}); } catch(e){} }, 60);
}
function cautaFiltru(){
  const el = $('qrez'), q = ($('qcauta')?.value||'').trim().toLowerCase(); if (!el) return;
  const potr = (sym, nume) => { if (!q) return 1; const a = sym.toLowerCase(), b = String(nume||'').toLowerCase(); return a.startsWith(q) ? 3 : b.split(/[\s.,-]+/).some(w=>w.startsWith(q)) ? 2 : (a.includes(q) || b.includes(q)) ? 1 : 0; };
  const tale = (SNAP?.pozitii||[]).filter(p=>!p.virtual).map(p=>({p, s:potr(p.symbol, p.name)})).filter(x=>x.s).sort((a,b)=>b.s-a.s || b.p.pondere-a.p.pondere).slice(0, q?8:6);
  const idei = q ? recomandariActiuni().map(r=>({r, s:potr(r.ticker, r.nume)})).filter(x=>x.s && !tale.some(t=>t.p.symbol===x.r.ticker)).sort((a,b)=>b.s-a.s).slice(0,6) : [];
  el.innerHTML = (tale.length ? `<div class="lbl" style="margin:16px 2px 8px">${q?'În portofoliul tău':'Cele mai mari poziții'}</div>` + tale.map(({p})=>`<button class="qr" role="listitem" data-c="${A('cautaAlege',p.symbol)}">${avatar(p,'mic')}<span class="tx"><b>${esc(p.symbol)}</b><small>${esc(p.name||p.tema||'')}</small></span>${mv(MISC(p),1)}</button>`).join('') : '')
    + (idei.length ? `<div class="lbl" style="margin:16px 2px 8px">Idei noi din catalog</div>` + idei.map(({r})=>`<button class="qr" role="listitem" data-c="${A('ideeDeschide',r.ticker)}">${avatar({symbol:r.ticker, tema:r.sector, logo:r.logo},'mic')}<span class="tx"><b>${esc(r.ticker)}</b><small>${esc(r.nume||'')} · ${esc(r.sector||'')}</small></span><span class="eti">idee</span></button>`).join('') : '')
    + (q && !tale.length && !idei.length ? `<div class="sub" style="padding:16px 2px">Nimic pentru „${esc(q)}”. Caută după simbol (NVDA) sau după nume (Nvidia).</div>` : '');
}
function cautaAlege(sym){ vib(); inchideFoaia(true); FOAIE_INLOC = true; detaliu(sym); if (FOAIE_INLOC) { FOAIE_INLOC = false; } }
function ideeDeschide(t){ const r = recomandariActiuni().find(x=>x.ticker===t); if (!r) return; vib(); inchideFoaia(true); FOAIE_INLOC = true;
  openSheet(`<div class="fisa"><div class="dh"><div class="grab"></div><div class="lbl">Idee nouă, nu o ai în portofoliu</div></div>${cardActiune(r)}</div>`); }
// v0.57: apeși lung pe cifra mare și sumele se ascund (sau reapar), cu o estompare scurtă
function privatAnimat(h){ if (!h) { comutaPrivat(); return; } h.classList.add('vel'); setTimeout(()=>{ comutaPrivat(); document.querySelector('.hero.big')?.classList.add('rev'); toast(S.privat ? 'Sume ascunse. Apasă lung din nou ca să le vezi.' : 'Sumele se văd din nou.'); }, miscareRedusa() ? 0 : 180); }
(()=>{ let t=null, x0=0, y0=0, el=null;
  const stop = () => { clearTimeout(t); t=null; el?.classList.remove('apas'); el=null; };
  addEventListener('pointerdown', e => { const h = e.target.closest?.('.hero.big'); if (!h) return; el=h; x0=e.clientX; y0=e.clientY; h.classList.add('apas');
    t = setTimeout(()=>{ const hh=el; stop(); try { navigator.vibrate?.([10,40,18]); } catch(e){} privatAnimat(hh); }, 520); });
  addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX-x0, e.clientY-y0) > 8) stop(); }, {passive:true});
  ['pointerup','pointercancel','scroll'].forEach(n=>addEventListener(n, ()=>{ if (t) stop(); }, {passive:true}));
  addEventListener('contextmenu', e => { if (e.target.closest?.('.hero.big')) e.preventDefault(); });
})();
// v0.59: Esc închide fereastra sau foaia deschisă (întâi pe cea de deasupra)
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented) return;
  if ($('sheet2')?.classList.contains('on') || $('sheet')?.classList.contains('on')) { e.preventDefault(); inchideFoaia(); } });
const tyFoaie = sh => { try { return new DOMMatrixReadOnly(getComputedStyle(sh).transform).m42 || 0; } catch(e) { return 0; } };
function deschideDetaliu(sym, el){
  if (!el || $('sheet').classList.contains('on')) { detaliu(sym); return; }
  const rand = el.closest?.('.misc-c,.pl,.pr,.pf,.card'), val = rand?.querySelector('.position-value strong');
  detaliu(sym);
  const sh = $('sheet'), a = sh.querySelector('.dh .av'); if (!a) return;
  if (rand) crestePanou(rand.getBoundingClientRect(), sh);
  zborAvatar(el, a, () => { const r = a.getBoundingClientRect(), ty = tyFoaie(sh); return { left:r.left, top:r.top-ty, width:r.width, height:r.height }; }, 420);
  // v0.85: și valoarea din rând ajunge în fișă, dacă e aceeași sumă și locul ei se vede
  const vf = val && sh.querySelector('.kpi3 b'); if (vf && vf.textContent.trim()===val.textContent.trim() && vf.getBoundingClientRect().top - tyFoaie(sh) < innerHeight - 90) zborAvatar(val, vf, null, 460);
}
function spatiuJos(){ const n=document.querySelector('nav .in'), hd=document.querySelector('header'); if(n) document.documentElement.style.setProperty('--navh', (n.getBoundingClientRect().height+12)+'px'); if (hd) document.documentElement.style.setProperty('--hh', hd.offsetHeight+'px'); }
// Antetul: iconițe cu numele dedesubt; dacă nu încape, strânge spațiile, ascunde titlul (sigla rămâne), apoi numele.
function antet(){ const h=document.querySelector('header'), r=h?.querySelector('.hrow'); if (!r) return; h.classList.remove('c1','c2','compact'); // v0.55: numele butoanelor revin sub iconițe (cerut de Costi); doar dacă nu încap, rămân iconițele
  for (const c of ['c1','c2','compact']) { if (r.scrollWidth <= r.clientWidth + 1) break; h.classList.add(c); }
  $('bset')?.classList.toggle('on', VIEW==='setari'); }
function muta(){ spatiuJos(); antet(); const b=document.querySelector('nav button.on'), ind=$('ind'); if(!ind) return; if(!b){ ind.style.opacity=0; return; } ind.style.opacity=1;
  if (DESK.matches) { ind.style.width=''; ind.style.height=b.offsetHeight+'px'; ind.style.transform=`translateY(${b.offsetTop}px)`; } // meniul din stânga, pe calculator
  else { ind.style.height=''; ind.style.width=b.offsetWidth+'px'; ind.style.transform=`translateX(${b.offsetLeft}px)`; } }
// Pe ecran lat (calculator): fiecare secțiune devine un panou, iar panourile curg pe două coloane. Cele mari (sumarul, galaxia,
// lista pozițiilor) ocupă toată lățimea. Pe telefon nu se schimbă nimic.
const DESK = matchMedia('(min-width:1100px)');
function panouri(v){
  v.classList.remove('pan2','pan1'); if (!DESK.matches || !live()) return;
  let cur = null;
  for (const el of [...v.children]) { if (el.tagName === 'FOOTER') { cur = null; continue; }
    if (!cur || el.classList.contains('sec')) { cur = document.createElement('section'); cur.className = 'pan'; v.insertBefore(cur, el); } cur.appendChild(el); }
  v.querySelectorAll(':scope > .pan').forEach(p => { if (p.querySelector('.cel-home,.cel-atlas,.hcard,.gxc,.list2,.car,.drum,.pmis')) p.classList.add('lat'); });
  // v0.58: o pagină cu un singur panou (Noutăți) nu mai stă înghesuită în coloana din stânga: ocupă mijlocul, pe o coloană lată
  v.classList.add(v.querySelectorAll(':scope > .pan').length > 1 ? 'pan2' : 'pan1');
}
DESK.addEventListener?.('change', () => { if (V || !are_seif()) render(); });
// Ce versiune rulezi: aplicația (de pe telefon) și analiza (din GitHub), jos pe fiecare ecran.
// v0.73: fișierele aplicației care n-au ajuns pe GitHub Pages (de obicei uitate la urcare). Nu blochează nimic; doar le arată.
async function fisiereLipsa(){
  const el = $('fislipsa'); if (!el || !('caches' in self) || !location.protocol.startsWith('http')) return;
  try {
    const sw = await (await fetch('sw.js', {cache:'no-cache'})).text(), toate = [...sw.matchAll(/'([^']+\.(?:css|js|webp|png|svg|woff2|webmanifest))'/g)].map(m=>m[1]);
    const lipsa = [];
    await Promise.all([...new Set(toate)].map(async u => { const r = await fetch(u, {method:'HEAD', cache:'no-cache'}).catch(()=>null); if (!r?.ok) lipsa.push(u); }));
    if ($('fislipsa')) $('fislipsa').innerHTML = lipsa.length ? `<div class="vps atentie" style="margin-top:8px"><b>Lipsesc ${lipsa.length} ${lipsa.length===1?'fișier':'fișiere'} din repo-ul public</b></div><div class="sub" style="margin-top:6px;line-height:1.55">Urcă-le din arhivă, în același loc: ${lipsa.sort().map(x=>`<code>${esc(x)}</code>`).join(', ')}. Aplicația merge și fără ele, dar cu fonturi sau fundaluri de rezervă.</div>` : '';
  } catch {}
}
const versiuneHTML = () => `<span class="verx num">Aplicația ${APP_VER}${SNAP?.versiune ? ` · analiza ${esc(SNAP.versiune)}${analizaVeche() ? ' (de actualizat)' : SNAP.versiune !== APP_VER ? ' (la zi)' : ''}` : ''}</span>`;
const vederi = { azi:()=>vAzi(), plan:()=>vPlan(), analiza:()=>vAnaliza(), noutati:()=>vNoutati(), invata:()=>vInvata(), setari:()=>vSetari() };
function render(){
  if (GO_PEND) { render.pre = null; return; } // o trecere între pagini e în curs: pagina nouă se desenează la schimb, cu datele de atunci
  const PRE = render.pre; render.pre = null; // HTML pregătit în timpul tranziției (doar pentru pagina cerută)
  ascundeSplash(); $('v').classList.remove('pan2','pan1'); // panourile se refac doar pentru ecranele cu date
  document.documentElement.classList.toggle('inchis', are_seif() && !V); // pe ecranul de blocare, antetul nu are butoane
  document.documentElement.classList.toggle('sesiune', SESIUNE());
  const bk = $('blk')?.querySelector('small'); if (bk) bk.textContent = SESIUNE() ? 'Închide' : 'Blochează';
  const tb = document.querySelector('.brand .bt b'); if (tb) tb.textContent = V && S.nume && (ePC() || ePCdisp()) ? 'Analist · ' + S.nume : 'Analist';
  if (are_seif() && !V) { // ecranul de blocare se poate redesena (pornire, reîncărcare): nu pierdem ce ai apucat să scrii
    const pw0 = $('pw')?.value || '', foc = document.activeElement?.id === 'pw';
    $('v').innerHTML = vBlocat(); if (pw0 && $('pw') && !$('pw').disabled) $('pw').value = pw0;
    if (foc) $('pw')?.focus(); else if(!citesteSeif()?.bio) setTimeout(()=>$('pw')?.focus(),50); return; }
  if (!live()) VIEW='setari';
  if (!SNAP && VIEW!=='setari') { $('v').innerHTML = LOADED ? ecranFaraDate() : skeleton(); opresteIlustratii(); return; }
  $('v').dataset.view = VIEW;
  const v=$('v'), intra = !!TRANZ || !!render.vine || render.ultim !== VIEW; render.ultim = VIEW; v.classList.remove('dr','st'); TRANZ='';
  if (render.vine) { v.classList.remove('vine','tvdr','tvst'); v.classList.add('vine', render.vine==='dr'?'tvdr':'tvst'); const vv = v; setTimeout(()=>vv.classList.remove('vine','tvdr','tvst'), 420); render.vine = ''; }
  if (!intra) v.classList.remove('intra'); // o redesenare (date noi) nu reia animația de intrare
  const inelAnterior = VIEW === 'plan' && !intra ? pozitiiInel(v) : null;
  const ritmAnterior = VIEW === 'azi' && !intra ? v.querySelector('.ritm-orbita') : null;
  const pre = PRE?.v === VIEW && PRE.html != null ? PRE.html : null;
  $('v').innerHTML = (pre ?? vederi[VIEW]()) + `<footer>Semnalele vin din reguli și statistici, nu din predicții. Decizia îți aparține. Nu e consultanță financiară.${versiuneHTML()}</footer>`;
  // v0.47.1: graficele se amână un cadru doar la intrarea pe o pagină nouă (ascuns de animația de intrare). La o redesenare
  // pe aceeași pagină (perioada 1L/3L/6L/1A, contul, date noi) se desenează imediat: altfel graficul clipea un cadru gol.
  if (inelAnterior) animaInelPlan(v, inelAnterior);
  if (ritmAnterior) animaSchimbareRitm(ritmAnterior,v.querySelector('.ritm-orbita'));
  panouri(v); if (intra) graficeDupaCadru(); else { cancelAnimationFrame(GR_RAF); GR_RAF = 0; montaGrafice(); } countUp(); animaOdo(); stareZi(); iconiteSectiuni(); animaAlocare(); opresteIlustratii(v); if (intra) esalon(v); requestAnimationFrame(muta);
  if (VIEW==='azi') { requestAnimationFrame(()=>actualizeazaCarusel($('car'))); festProgram(); }
  if (VIEW === 'noutati') { intraNoutati(); if (intra) filtreVizibile(); } else { if (NOUT_ANT !== null) NOUT_ANT = null; bulinaNout(); }
  if (VIEW==='azi' && incepator() && !S.turVazut && !render.tur) { render.tur = true; tur.t = setTimeout(()=>{ if (VIEW==='azi' && !$('sheet').classList.contains('on')) tur(0); }, 1200); }
}
// v0.57: încărcarea arată conturul paginii (cartonașul mare, „ce ai de făcut”, rândurile), cu o lumină care trece peste ele;
// planetele apar pe rând, ca la galaxie
// v0.75: schița paginii cât se încarcă datele, cu forma noii pagini Acasă (propoziția, cifra mare, două cifre, cine a mișcat ziua,
// ritmul ca bandă) și o lumină care trece peste ea. Așa ecranul nu e gol și nu „sare” când apar datele.
const skeleton = () => `<div class="skg sk75" role="status" aria-label="Se încarcă datele"><div class="skc skh">
    <i class="skl" style="width:78%;height:22px"></i><i class="skl" style="width:56%;height:22px"></i>
    <i class="skl big" style="width:68%;height:52px;margin-top:18px"></i><i class="skl" style="width:34%"></i>
    <span class="skp" style="--d:0ms;--x:80%;--y:16%;--s:42px"></span>
    <div class="sk2"><i></i><i></i></div>
    <i class="skl" style="width:44%;height:18px;margin-top:18px"></i>
    <div class="sk4">${[0,1,2,3].map(k=>`<div><span class="skp in" style="--d:${250+k*110}ms"></span><i class="skl" style="width:70%"></i><i class="skl" style="width:50%"></i></div>`).join('')}</div>
    <div class="skb">${[38,52,44,60,48,70,56,64,72,58,80,96].map((h,k)=>`<i style="height:${h}%;--k:${k}"></i>`).join('')}</div></div>
  ${[0,1,2].map(k=>`<div class="skc skr"><span class="skp in" style="--d:${700+k*140}ms"></span><div style="flex:1"><i class="skl" style="width:${[46,38,52][k]}%"></i><i class="skl" style="width:${[28,34,24][k]}%"></i></div></div>`).join('')}</div>`;
const intraValid = () => INTRA && SNAP && INTRA.generat > SNAP.generat && Number.isFinite(Date.parse(INTRA.generat)) && ziBucuresti(new Date(INTRA.generat)) === ziBucuresti();
function countUp(){
  document.querySelectorAll('[data-count]').forEach(el=>{
    const to=+el.dataset.count; if (!ANIM || matchMedia('(prefers-reduced-motion: reduce)').matches) return; ANIM=false;
    const t0=performance.now(), from=to*0.96, d=650;
    const step=t=>{ const k=Math.min((t-t0)/d,1), e=1-Math.pow(1-k,3); el.firstChild.textContent=nf(from+(to-from)*e); if(k<1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}

// ===== Randamentul real (v0.22): sub un an nu anualizăm =====
// Un randament anual calculat din câteva luni e umflat (+5% în 4 luni ar apărea ca ~+16% pe an). Standardul (GIPS) e să nu
// anualizezi perioade sub un an: arătăm cât ai câștigat efectiv în perioadă, cu aceeași metodă (randamentul pe banii tăi, XIRR).
function randPerioada(anual, dela, asOf){
  const zile = (Date.parse(asOf)-Date.parse(dela))/864e5;
  if (!Number.isFinite(anual) || anual<=-100 || !(zile>0)) return null;
  if (zile >= 365) return { v:anual, an:true, et:'pe an', zile };
  return { v:Math.expm1(Math.log1p(anual/100)*zile/365.25)*100, an:false, et:`din ${lunaRo(dela)}`, zile };
}
function randamentCont(cont = 'toate'){
  const r = SNAP?.randament;
  if (r?.metodologie!==2) return {motiv:'Disponibil după următoarea analiză cu motorul nou.'};
  return (cont==='toate' ? r : r.conturi?.[cont]) || {motiv:'Acest cont nu are date de randament.'};
}
function conturiEvolutie(cont){
  const ev = SNAP?.evolutie, date = ev?.cont || {};
  const asteptate = cont==='toate' ? new Set([
    ...Object.keys(date),
    ...((SNAP?.pozitii||[]).flatMap(p=>(p.brokers||[]).map(b=>b.broker))),
    ...[['t212','Trading 212'],['etoro','eToro']].filter(([k])=>SNAP?.conexiuni?.[k]?.stare==='ok').map(([,b])=>b)
  ]) : new Set([cont]);
  const conturi = [...asteptate].filter(k=>Array.isArray(date[k]?.v) && date[k].v.length===ev?.d?.length);
  return {conturi, partial:conturi.length<asteptate.size};
}
function randamentAfisat(cont = 'toate'){
  const r = randamentCont(cont), x = randPerioada(r.anual,r.dela,r.asOf);
  if (r.complet && x) return {...x, cont, de:r.dela, pana:r.asOf, motiv:'XIRR · execuții și dividende', vwce:randPerioada(r.vwce?.anual,r.dela,r.asOf)};
  // v0.80: cu bilanțul banilor (depunerile reale), randamentul e cel real, nu estimarea din serie. Estimarea (de exemplu +24%)
  // nu vedea pozițiile închise, comisioanele și cursul real al dolarilor; peste tot unde apărea (Acasă, povestea, Analiză), acum e cifra reală.
  { const bl = typeof bilantBani === 'function' ? bilantBani() : null, c = cont === 'toate' ? (bl?.toate ? bl.total : null) : bl?.conturi?.find(z => z.cont === cont && z.complet);
    if (Number.isFinite(c?.anual)) return { v: c.anual, an: true, real: true, et: 'pe an', cont, de: c.dela, pana: ziBucuresti(), motiv: `Real, din depunerile tale · ${c.castig >= 0 ? '+' : '−'}${S.privat ? '•••' : nf(Math.abs(c.castig), 0)} lei` }; }
  const ev = SNAP?.evolutie, pana = ev?.d?.at(-1);
  if (pana && M?.raportPerioada && !SNAP.golConfirmat) {
    const {conturi, partial} = conturiEvolutie(cont);
    const baza = new Date(pana+'T12:00:00Z'); baza.setUTCFullYear(baza.getUTCFullYear()-1);
    const laUnAn = baza.toISOString().slice(0,10);
    const k = ev.d.findIndex((_,i)=>conturi.some(c=>ev.cont[c].v[i]>0));
    const r0 = k===-1 ? null : M.raportPerioada(ev,ev.d[k]>laUnAn?ev.d[k]:laUnAn,pana,conturi);
    if (!partial && Number.isFinite(r0?.rand) && r0.start>0 && Date.parse(pana)-Date.parse(r0.de)>=7*864e5) {
      const an = ev.d[k]<=laUnAn;
      return {v:r0.rand, an, et:an?'ultimele 12 luni':`din ${lunaRo(r0.de)}`, de:r0.peZi.d[0], pana:r0.pana,
        cont:conturi.length===1?conturi[0]:cont, partial, estimat:true, motiv:'Estimare din poziții și fluxuri reconstituite',
        ...(verificaRandament()?.gresite?.some(c=>conturi.includes(c)) ? { deVerificat:true, motiv:'Estimare care nu se potrivește cu costurile brokerului' } : {})};
    }
  }
  if (cont==='toate') {
    const t = randamentCont('Trading 212');
    if (t.complet && randPerioada(t.anual,t.dela,t.asOf)) return {...randamentAfisat('Trading 212'), partial:true};
  }
  return {cont, motiv:r.motiv || 'Perioadă prea scurtă pentru calcul.'};
}
// ===== v0.77: verificarea cifrelor, pe altă cale decât analiza =====
// Randamentul afișat (când există eToro) e o estimare: analiza reconstituie, zi de zi, câte unități aveai și cât ai cumpărat,
// din prețurile de închidere. Aici îl verificăm cu cifrele raportate direct de brokeri: costul plătit și valoarea de azi.
//  1) valoarea de azi din serie = valoarea raportată de broker (altfel lipsesc poziții din serie);
//  2) unde seria începe de la zero (tot istoricul pozițiilor deschise e în ea): câștigul din serie (valoare − bani puși)
//     trebuie să fie câștigul raportat de broker (valoare − cost). O diferență mare înseamnă fluxuri reconstituite greșit.
function sumeBroker(cont){
  let v = 0, c = 0, cost = true;
  for (const p of SNAP?.pozitii || []) { if (p.virtual) continue;
    for (const b of p.brokers || []) { if (cont && b.broker !== cont) continue; v += b.valueRON || 0; if (b.costRON > 0) c += b.costRON; else cost = false; } }
  return { v, c, cost };
}
function verificaRandament(){
  if (!SNAP?.pozitii || SNAP.demo) return null;
  const tot = sumeBroker(), ev = SNAP.evolutie, randuri = [];
  for (const [cont, x] of Object.entries(ev?.cont || {})) {
    if (!Array.isArray(x.v) || x.v.length !== ev.d?.length || !x.v.length) continue;
    const b = sumeBroker(cont), vf = x.v.at(-1), dv = vf - b.v;
    const okV = Math.abs(dv) <= Math.max(5, b.v * .01);
    // v0.78: care poziții lipsesc, probabil: cele fără istoric de prețuri și cele cu alt simbol la broker (GOOG pentru GOOGL),
    // pe care analiza până la 0.49 le lăsa pe dinafară
    const lipsa = okV ? [] : (SNAP.pozitii || []).filter(p => !p.virtual).flatMap(p => (p.brokers || []).filter(x => x.broker === cont && x.valueRON > 0
      && ((x.symbol && x.symbol !== p.symbol) || !(p.serie?.d?.length > 1))).map(x => ({ symbol: x.symbol || p.symbol, lei: x.valueRON })));
    randuri.push({ cont, tip: 'valoare', ok: okV, serie: vf, broker: b.v, dif: dv, lipsa });
    if (x.v[0] < 1 && b.cost && b.c > 0 && Array.isArray(x.f)) {
      const depus = x.f.reduce((a, y) => a + (Number.isFinite(y) ? y : 0), 0), cs = vf - depus, cb = b.v - b.c, d = cs - cb;
      randuri.push({ cont, tip: 'castig', ok: Math.abs(d) <= Math.max(25, b.c * .03), serie: cs, broker: cb, dif: d, depus, cost: b.c });
    } else randuri.push({ cont, tip: 'castig', ok: null, motiv: x.v[0] >= 1 ? 'are poziții cumpărate acum peste un an, înainte de începutul seriei' : 'costul lipsește la unele poziții' });
  }
  return { peBani: tot.c > 0 ? { lei: tot.v - tot.c, pct: (tot.v / tot.c - 1) * 100, cost: tot.c, complet: tot.cost } : null, randuri,
    gresite: randuri.filter(r => r.ok === false).map(r => r.cont) };
}
// Cursul valutar: de când e, dacă e plauzibil și dacă se potrivește cu cel folosit de brokeri.
function verificaCurs(){
  const fx = SNAP?.fx; if (!fx || SNAP.demo) return null;
  const zi = SNAP.generat ? ziBucuresti(new Date(SNAP.generat)) : ziBucuresti(), r = [];
  if (fx.sursa === 'BNR' && /^\d{4}-\d\d-\d\d$/.test(fx.data || '')) { const n = zileIntre(fx.data, zi, ziLucratoare); r.push({ tip: 'vechime', ok: fx.data <= zi && n <= 2, data: fx.data, n }); }
  else r.push({ tip: 'sursa', ok: null, sursa: fx.sursa || 'necunoscută' });
  const pl = (m, lo, hi) => Number.isFinite(fx[m]) && fx[m] > lo && fx[m] < hi;
  r.push({ tip: 'plauzibil', ok: pl('USD', 3, 7) && pl('EUR', 4, 7) && fx.EUR / fx.USD > .9 && fx.EUR / fx.USD < 1.4, usd: fx.USD, eur: fx.EUR });
  // Trading 212 convertește cu cursul pieței din acel moment: valoarea în lei ÷ (unități × prețul de închidere al zilei)
  for (const m of ['USD', 'EUR']) {
    if (!(fx[m] > 0)) continue; const l = [];
    for (const p of SNAP.pozitii) { if (p.virtual || p.moneda !== m || !(p.ind?.pret > 0) || p.ind?.data !== zi) continue;
      for (const b of p.brokers || []) if (b.broker === 'Trading 212' && b.qty > 0 && b.valueRON > 0) l.push(b.valueRON / (b.qty * p.ind.pret)); }
    if (l.length) { const med = mediana(l), d = (med / fx[m] - 1) * 100;
      // v0.78: când cursul vine chiar de la Trading 212 (BNR n-a răspuns), comparația e cu el însuși: nu spune nimic
      r.push(fx.sursa === 'Trading 212' ? { tip: 'broker', moneda: m, ok: null, circular: true, n: l.length } : { tip: 'broker', moneda: m, ok: Math.abs(d) <= 2, broker: med, bnr: fx[m], dif: d, n: l.length }); }
  }
  // eToro: valoarea în lei = valoarea în dolari × cursul analizei, la fiecare poziție
  const e = SNAP.pozitii.flatMap(p => p.virtual ? [] : p.brokers || []).filter(b => b.broker === 'eToro' && b.valueUSD > 0 && b.valueRON > 0);
  if (e.length && fx.USD > 0) { const dif = Math.max(...e.map(b => Math.abs((b.valueRON / b.valueUSD / fx.USD - 1) * 100))); r.push({ tip: 'etoro', ok: dif <= .2, dif, n: e.length }); }
  return r;
}
function verificareProbleme(){
  const rd = verificaRandament(), cs = verificaCurs() || [];
  return { randament: rd?.gresite?.length ? rd.gresite : [], curs: cs.filter(x => x.ok === false) };
}
// Foaia „Verificarea cifrelor”: ce s-a comparat, cu ce, și rezultatul.
function verificareFoaie(){
  if (!SNAP) return;
  const rd = verificaRandament(), cs = verificaCurs() || [], st = ok => ok === true ? ['✓', '--pos'] : ok === false ? ['!', '--neg'] : ['–', '--mut'];
  const rand = (col, titlu, sub, ok) => { const [sm, c] = st(ok); return `<div class="it" style="--k:var(${col})"><span class="tx"><b>${titlu}</b><small>${sub}</small></span><b style="color:var(${c});font-size:var(--t3)">${sm}</b></div>`; };
  let h = `${capFoaie('scut','Verificarea cifrelor','pe altă cale decât analiza, din ce raportează brokerii')}`;
  h += `<div class="lbl" style="margin:0 0 8px">Randamentul</div>`;
  if (rd?.peBani) h += `<div class="card" style="margin-bottom:8px"><div class="lbl">Câștig pe pozițiile deschise, din costurile brokerilor</div><div class="hero fd ${cls(rd.peBani.pct)}" style="font-size:var(--t5)">${sg(rd.peBani.pct,1)}<small>%</small></div><div class="sub">${sgL(rd.peBani.lei,0)} lei față de ${lei(rd.peBani.cost,0)} plătiți pe pozițiile deschise${rd.peBani.complet?'':', fără pozițiile care nu au cost raportat'}. Nu e câștigul tău total: lipsesc pozițiile închise, comisioanele și cursul real al dolarilor. Câștigul total e la Bilanțul banilor.</div></div>`;
  h += `<div class="card grp">${(rd?.randuri || []).map(r => r.tip === 'valoare'
      ? rand('--acc', `${esc(r.cont)}: valoarea de azi`, `din serie ${lei(r.serie,0)} · la broker ${lei(r.broker,0)}${r.ok?'':`. Diferă cu ${sgL(r.dif,0)} lei: ${r.lipsa?.length ? `lipsesc din estimare ${r.lipsa.map(x=>`${esc(x.symbol)} (${lei(x.lei,0)})`).join(', ')}` : 'unele poziții lipsesc din estimare'}. Se repară cu analiza 0.50.`}`, r.ok)
      : r.ok == null ? rand('--mut', `${esc(r.cont)}: câștigul pe tot istoricul`, `Nu se poate compara: ${esc(r.motiv)}.`, null)
      : rand('--acc', `${esc(r.cont)}: câștigul pe tot istoricul`, `din serie ${sgL(r.serie,0)} lei (${lei(r.depus,0)} puși) · la broker ${sgL(r.broker,0)} lei (${lei(r.cost,0)} cost)${r.ok?'':`. Diferă cu ${sgL(r.dif,0)} lei, deci estimarea randamentului pentru ${esc(r.cont)} nu e de încredere. Cifra sigură e câștigul raportat de broker.`}`, r.ok)).join('') || '<div class="det sub">Seria zilnică a conturilor apare după prima analiză.</div>'}</div>`;
  h += `<div class="lbl" style="margin:16px 0 8px">Cursul valutar</div><div class="card grp">${cs.map(x => x.tip === 'vechime'
      ? rand('--acc', 'Cursul BNR e de azi', x.ok ? `din ${esc(ziRo(x.data))}` : `e din ${esc(ziRo(x.data))}, de acum ${x.n} zile lucrătoare. Analiza nu a putut citi cursul nou.`, x.ok)
      : x.tip === 'sursa' ? rand('--mut', 'Sursa cursului', `${esc(x.sursa)}, nu BNR (BNR nu a răspuns la ultima analiză).`, null)
      : x.tip === 'plauzibil' ? rand('--acc', 'Cursul e plauzibil', `1 USD = ${nf(x.usd,4)} lei · 1 EUR = ${nf(x.eur,4)} lei${x.ok?'':'. Valorile ies din intervalul obișnuit: cel mai probabil o eroare de citire.'}`, x.ok)
      : x.tip === 'broker' && x.circular ? rand('--mut', `Trading 212 folosește același curs (${x.moneda})`, 'Nu se poate verifica: cursul analizei vine chiar de la Trading 212, pentru că BNR n-a răspuns.', null)
      : x.tip === 'broker' ? rand('--acc', `Trading 212 folosește același curs (${x.moneda})`, `${nf(x.broker,4)} lei la Trading 212 · ${nf(x.bnr,4)} la BNR · ${sg(x.dif,2)}%, din ${x.n} ${x.n===1?'poziție':'poziții'}${x.ok?'':'. Diferența e prea mare: valoarea în lei a unor poziții poate fi greșită.'}`, x.ok)
      : rand('--acc', 'eToro, convertit corect în lei', x.ok ? `toate cele ${x.n} poziții folosesc cursul analizei` : `o poziție e convertită cu un curs diferit cu ${nf(x.dif,1)}%`, x.ok)).join('') || '<div class="det sub">Apare după prima analiză.</div>'}</div>
    <div class="sub" style="margin-top:8px">Se verifică la fiecare analiză nouă, pe telefon. Nu trimite nimic în GitHub.</div>
    <button class="btn ghost sm" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`;
  foaie(h);
}
// ===== v0.79: Bilanțul banilor =====
// Câștigul tău real: banii depuși (cu data lor) față de cât valorează azi conturile, cu tot cu numerarul. Aici intră tot ce
// „Câștigul pe pozițiile deschise” nu vede: pozițiile închise, comisioanele, dividendele și cursul real la care ai cumpărat dolari.
// Trading 212: depunerile vin din analiză (API). eToro: din extrasul de cont (.xlsx) încărcat aici; se citește pe telefon și
// rămâne în seif, criptat. Nu pleacă nicăieri.
// Randamentul pe an e XIRR: rata la care depunerile tale, fiecare cu data ei, ar ajunge la valoarea de azi.
function xirrLei(fl, azi){
  const f = fl.filter(x => Number.isFinite(x.suma) && x.suma && /^\d{4}-\d\d-\d\d$/.test(x.data)).sort((a,b)=>a.data.localeCompare(b.data));
  if (f.length < 2 || !f.some(x=>x.suma<0) || !f.some(x=>x.suma>0)) return null;
  const t0 = Date.parse(f[0].data), ani = x => (Date.parse(x.data) - t0) / (365.25*864e5);
  if (ani(f.at(-1)) < .08) return null;
  const npv = r => f.reduce((a,x)=>a + x.suma/Math.pow(1+r, ani(x)), 0);
  let lo = -.95, hi = 10; if (npv(lo)*npv(hi) > 0) return null;
  for (let i=0;i<200;i++){ const m=(lo+hi)/2; (npv(lo)*npv(m) <= 0) ? hi=m : lo=m; }
  return (lo+hi)/2*100;
}
function bilantBani(){
  if (!SNAP?.pozitii || SNAP.demo) return null;
  const azi = ziBucuresti(), conturi = [];
  const d = SNAP.depuneri?.t212;
  if (d?.lista?.length) {
    const cash = SNAP.cashNeinvestit?.total ?? SNAP.cashNeinvestit?.lei ?? 0;
    conturi.push({ cont:'Trading 212', flux:d.lista, pozitii:vedereCont('Trading 212').total, cash, complet:!!d.complet, sursa:'din Trading 212, automat' });
  }
  const e = (typeof V !== 'undefined' ? V : null)?.bilant?.etoro;
  if (e?.depuneri?.length && SNAP.fx?.USD > 0) {
    conturi.push({ cont:'eToro', flux:e.depuneri, pozitii:vedereCont('eToro').total, cash:(e.cashUSD||0)*SNAP.fx.USD, complet:true, pana:e.pana, importat:e.importat,
      // v0.80: extrasul rămâne bun cât timp nu pui bani noi (valoarea se actualizează singură din eToro). Îl cerem din nou doar
      // când în cont e investit mai mult decât aveai la data extrasului (bani depuși = numerar + cost, „Ending Realized Equity”)
      depasit: Number.isFinite(e.rezumat?.realizatUSD) && costEtoroUSD() > e.rezumat.realizatUSD + 3, sursa:`din extrasul eToro până la ${ziRo(e.pana)}`, rezumat:e.rezumat });
  }
  if (!conturi.length) return { conturi, lipsa: lipsaBilant(d, e), areExtras: !!e };
  for (const c of conturi) {
    c.pus = c.flux.reduce((a,x)=>a+x.lei,0); c.valoare = c.pozitii + c.cash; c.castig = c.valoare - c.pus; c.pct = c.pus > 0 ? c.castig/c.pus*100 : null;
    c.anual = xirrLei([...c.flux.map(x=>({data:x.data, suma:-x.lei})), {data:azi, suma:c.valoare}], azi); c.dela = c.flux[0]?.data;
  }
  const brokeri = new Set(SNAP.pozitii.filter(p=>!p.virtual).flatMap(p=>(p.brokers||[]).map(b=>b.broker)));
  const toate = [...brokeri].every(b => conturi.some(c => c.cont === b)) && conturi.every(c => c.complet);
  let total = null;
  if (conturi.length > 1 || toate) {
    const fl = conturi.flatMap(c=>c.flux), pus = fl.reduce((a,x)=>a+x.lei,0), valoare = conturi.reduce((a,c)=>a+c.valoare,0);
    total = { pus, valoare, castig: valoare-pus, pct: pus>0 ? (valoare/pus-1)*100 : null, anual: xirrLei([...fl.map(x=>({data:x.data, suma:-x.lei})), {data:azi, suma:valoare}], azi), dela: fl.map(x=>x.data).sort()[0] };
  }
  return { conturi, total, toate, lipsa: lipsaBilant(d, e), areExtras: !!e };
}
function costEtoroUSD(){ return (SNAP?.pozitii||[]).filter(p=>!p.virtual).flatMap(p=>p.brokers||[]).filter(b=>b.broker==='eToro').reduce((a,b)=>a+(+b.costUSD||0),0); }
function lipsaBilant(d, e){
  const l = [], brokeri = new Set((SNAP?.pozitii||[]).flatMap(p=>(p.brokers||[]).map(b=>b.broker)));
  if (brokeri.has('Trading 212') && !d?.lista?.length) l.push(d?.faraPermisiune ? 'Trading 212: cheia nu are permisiunea „History”. Adaug-o la cheie, în Trading 212 → Setări → API.' : 'Trading 212: depunerile apar după următoarea analiză completă (cu analiza 0.51).');
  else if (d && !d.complet) l.push('Trading 212: istoricul depunerilor încă se citește; cifra e parțială.');
  if (brokeri.has('eToro') && !e) l.push('eToro: încarcă extrasul de cont (eToro → Portofoliu → Istoric → Extras de cont, perioada de la primul depozit, format Excel).');
  return l;
}
function bilantHTML(){
  const b = bilantBani(); if (!b) return '';
  const pe = x => x.anual == null ? '' : ` · <b class="${cls(x.anual)}">${sg(x.anual,1)}%</b> pe an`;
  let h = `<div class="sec"><h2>Bilanțul banilor</h2></div><div class="card bilant">`;
  if (b.total) h += `<div class="lbl">Câștigul tău real, din ${esc(lunaRo(b.total.dela))}</div><div class="hero fd ${cls(b.total.castig)}" style="font-size:var(--t6)">${sgL(b.total.castig,0)}<small>lei</small></div>
    <div class="sub">${lei(b.total.pus,0)} depuși · ${lei(b.total.valoare,0)} azi · ${sg(b.total.pct,1)}%${pe(b.total)}</div>`;
  h += b.conturi.map(c => `<div class="row bil-cont" style="margin-top:12px"><div><b>${esc(c.cont)}</b><div class="sub">${lei(c.pus,0)} depuși · ${lei(c.valoare,0)} azi${c.cash>0.5?` (din care ${lei(c.cash,0)} numerar)`:''}</div><div class="sub" style="font-size:var(--t1)">${esc(c.sursa)}${c.complet?'':' · parțial'}${c.depasit?' · <span style="color:var(--warn)">ai investit mai mult decât la data extrasului: dacă ai depus între timp, încarcă unul nou</span>':''}</div></div>
    <div style="text-align:right"><b class="${cls(c.castig)}">${sgL(c.castig,0)} lei</b><div class="sub">${sg(c.pct,1)}%${pe(c)}</div></div></div>`).join('');
  const r = b.conturi.find(c=>c.rezumat)?.rezumat;
  if (r) h += `<details style="margin-top:12px"><summary class="sub">Unde s-au dus banii la eToro (din extras, în dolari)</summary><div class="kv num" style="margin-top:8px">${[['Comisioane de deschidere și închidere', r.spread],['Pozițiile închise (profit sau pierdere)', r.inchise],['Taxe overnight (CFD, crypto)', r.overnight],['Comision de conversie la depunere', r.conversie],['Dividende', r.dividende],['Alte taxe', r.alte]].filter(([,v])=>Number.isFinite(v) && Math.abs(v)>=.005).map(([k,v])=>`<span>${k}</span><span class="${cls(v)}">${S.privat?'•••':sg(v,2)} $</span>`).join('')}</div></details>`;
  if (b.lipsa.length) h += `<div class="sub" style="margin-top:12px">${b.lipsa.map(esc).join('<br>')}</div>`;
  h += `<div class="sub" style="margin-top:8px">Câștigul real cuprinde tot: pozițiile închise, comisioanele, dividendele și cursul la care ai schimbat lei în dolari. „Pe an” ține cont de când ai depus fiecare sumă.</div>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn ghost sm" style="margin:0" data-c="${A('alegeExtrasEtoro')}">${b.areExtras?'Încarcă un extras eToro mai nou':'Încarcă extrasul eToro (.xlsx)'}</button>${b.areExtras?`<button class="btn ghost sm" style="margin:0" data-c="${A('stergeExtrasEtoro')}">Șterge extrasul</button>`:''}</div></div>`;
  return h;
}
// ----- Extrasul eToro (.xlsx): un .xlsx e o arhivă ZIP cu fișiere XML. O citim aici, fără biblioteci (CSP: doar codul nostru). -----
async function zipFisiere(buf, vrute){
  const u8 = new Uint8Array(buf), dv = new DataView(buf), out = {};
  let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('nu e o arhivă .xlsx');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  for (let k = 0; k < n && p + 46 <= u8.length; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('arhivă deteriorată');
    const metoda = dv.getUint16(p + 10, true), comp = dv.getUint32(p + 20, true), necomp = dv.getUint32(p + 24, true), ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
    const nume = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + ln)); p += 46 + ln + le + lc;
    if (!vrute(nume)) continue;
    if (necomp > 30e6) throw new Error('fișier prea mare în arhivă');
    const start = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true), date = u8.subarray(start, start + comp);
    if (metoda === 0) out[nume] = new TextDecoder().decode(date);
    else if (metoda === 8) { if (typeof DecompressionStream !== 'function') throw new Error('browserul nu poate dezarhiva');
      out[nume] = await new Response(new Blob([date]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }
  }
  return out;
}
async function citesteXlsx(buf){
  const f = await zipFisiere(buf, n => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  const xml = t => new DOMParser().parseFromString(t || '<x/>', 'application/xml'), tag = (d, n) => [...d.getElementsByTagNameNS('*', n)];
  const sst = tag(xml(f['xl/sharedStrings.xml']), 'si').map(si => tag(si, 't').map(t => t.textContent).join(''));
  const rel = Object.fromEntries(tag(xml(f['xl/_rels/workbook.xml.rels']), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const foi = {};
  for (const sh of tag(xml(f['xl/workbook.xml']), 'sheet')) {
    const id = sh.getAttribute('r:id') || [...sh.attributes].find(a => /(^|:)id$/.test(a.name))?.value, tinta = String(rel[id] || '').replace(/^\/?(xl\/)?/, '');
    const t = f['xl/' + tinta]; if (!t) continue;
    foi[sh.getAttribute('name')] = tag(xml(t), 'row').map(r => { const rand = [];
      for (const c of tag(r, 'c')) { const ref = c.getAttribute('r') || '', col = [...ref.replace(/\d+/g, '')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        const tip = c.getAttribute('t'), v = tag(c, 'v')[0]?.textContent, val = tip === 's' ? sst[+v] : tip === 'inlineStr' ? tag(c, 't').map(x => x.textContent).join('') : tip === 'str' || tip === 'b' ? v : v != null && v !== '' && Number.isFinite(+v) ? +v : v;
        rand[col >= 0 ? col : rand.length] = val ?? null; }
      return rand; });
  }
  return foi;
}
// Din extras: depunerile în lei (suma în lei e scrisă la „Details”: „231.00 USDRON CreditCard”), retragerile, numerarul și costurile.
function extrasEtoro(foi){
  const act = foi['Account Activity'], sum = foi['Account Summary'];
  if (!act?.length || !sum?.length) throw new Error('nu e un extras de cont eToro (lipsesc foile „Account Activity” și „Account Summary”)');
  const cap = act[0].map(x => String(x ?? '').trim()), ix = n => cap.indexOf(n), iD = ix('Date'), iT = ix('Type'), iDet = ix('Details'), iA = ix('Amount'), iB = ix('Balance');
  if ([iD, iT, iDet, iA].some(i => i < 0)) throw new Error('foaia „Account Activity” are alt format');
  const zi = s => { const m = String(s ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
  const depuneri = [], fara = []; let cash = null, ultima = null;
  for (const r of act.slice(1)) { const data = zi(r[iD]), tip = String(r[iT] ?? ''), usd = +r[iA]; if (!data) continue;
    if (iB >= 0 && Number.isFinite(+r[iB]) && (!ultima || data >= ultima)) { cash = +r[iB]; ultima = data; }
    if (tip === 'Deposit') { const m = String(r[iDet] ?? '').match(/^([\d.,]+)\s*USD?RON/i), lei = m ? +m[1].replace(/,/g, '') : null;
      if (lei > 0) depuneri.push({ data, lei, usd: Number.isFinite(usd) ? usd : null }); else fara.push(data); }
    else if (/withdraw/i.test(tip) && !/fee|cancel/i.test(tip) && Number.isFinite(usd) && usd) { const m = String(r[iDet] ?? '').match(/([\d.,]+)\s*USD?RON/i);
      if (m) depuneri.push({ data, lei: -Math.abs(+m[1].replace(/,/g, '')), usd: -Math.abs(usd) }); else fara.push(data); } }
  const S_ = Object.fromEntries(sum.filter(r => r?.[0] != null).map(r => [String(r[0]).trim(), r[1]])), n = k => Number.isFinite(+S_[k]) ? +S_[k] : null;
  const pana = zi(S_['End Date']) || ultima;
  if (!depuneri.length) throw new Error('extrasul nu are depuneri în lei' + (fara.length ? ` (${fara.length} fără suma în lei)` : ''));
  const rezumat = { depusUSD: n('Deposits'), spread: n('Opening and Closing Spread'), inchise: n('Profit or Loss (Closed positions only)'), overnight: n('Overnight Fees'),
    conversie: n('Deposit/Withdrawal FX Conversion Fee'), dividende: (n('Dividends') || 0) + (n('Dividend CFD') || 0), alte: (n('SDRT Charge') || 0) + (n('Admin Fees') || 0) + (n('Withdrawal Fees') || 0) + (n('Copy Fee') || 0),
    valoareUSD: n('Ending Unrealized Equity'), realizatUSD: n('Ending Realized Equity') };
  return { depuneri: depuneri.sort((a, b) => a.data.localeCompare(b.data)), cashUSD: Number.isFinite(cash) ? cash : 0, pana, rezumat, faraLei: fara.length };
}
function alegeExtrasEtoro(){ const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; inp.onchange = () => incarcaExtrasEtoro(inp.files?.[0]); inp.click(); }
async function incarcaExtrasEtoro(f){
  if (!f || !V) return; if (f.size > 8e6) { toast('Fișierul e prea mare pentru un extras eToro.'); return; }
  try {
    const x = extrasEtoro(await citesteXlsx(await f.arrayBuffer()));
    V.bilant = { ...(V.bilant || {}), etoro: { ...x, importat: new Date().toISOString() } }; await salveazaSeif(); vib();
    toast(`Extras eToro citit: ${x.depuneri.length} depuneri, până la ${ziRo(x.pana)}.${x.faraLei ? ` ${x.faraLei} fără suma în lei, sărite.` : ''}`); render();
  } catch (e) { toast('Extrasul nu a putut fi citit: ' + (e?.message || e) + '.'); }
}
async function stergeExtrasEtoro(){ if (!V?.bilant?.etoro) return; delete V.bilant.etoro; await salveazaSeif(); toast('Extrasul eToro a fost șters de pe telefon.'); render(); }
function titluRandament(r){
  const t = r.real ? 'Randament real pe an' : r.estimat ? (r.an?'Randament 12 luni · estimat':`Randament ${r.et} · estimat`) : Number.isFinite(r.v) && !r.an ? `Randament ${r.et}` : 'Randament anual';
  return r.partial && r.cont!=='toate' ? `${t} · ${r.cont}` : t;
}
function comparatieContVWCE(){
  const r = randamentCont();
  if (!r.complet || !Number.isFinite(r.vwce?.valoare)) return null;
  return {valoare:r.vwce.valoare, diferenta:SNAP.totalRON-r.vwce.valoare, start:r.dela, asOf:r.asOf};
}
const lunaRo = iso => ['ian.','feb.','mar.','apr.','mai','iun.','iul.','aug.','sept.','oct.','nov.','dec.'][+iso.slice(5,7)-1] + (iso.slice(0,4)!==String(new Date().getFullYear())?' '+iso.slice(0,4):'');
// ===== Orbital (v0.24): contorul mecanic, starea zilei, lumina de sub deget =====
// Contorul: fiecare cifră e o coloană 0–9 care se rotește până la cifra nouă (de la valoarea de data trecută).
let ODO_PREV = '';
// Cifra reală rămâne textul elementului (cititoare de ecran, copiere); coloana 0–9 e desenată de CSS (::before).
function odo(txt){ return `<span class="odo" data-v="${esc(txt)}">${[...txt].map((ch,i)=>/\d/.test(ch)?`<span><span class="c" data-d="${ch}" data-i="${i}">${ch}</span></span>`:`<span>${esc(ch)}</span>`).join('')}</span>`; }
function animaOdo(){
  const el = document.querySelector('.odo'); if (!el) return; const v = el.dataset.v, prev = ODO_PREV.padStart(v.length,'0'), lin = matchMedia('(prefers-reduced-motion: reduce)').matches || S.fx==='redus';
  el.querySelectorAll('.c').forEach(c=>{ const d=+c.dataset.d, p=/\d/.test(prev[+c.dataset.i])?+prev[+c.dataset.i]:0;
    c.style.transition='none'; c.style.transform=`translateY(calc(${-(lin?d:p)} * var(--t6)))`; });
  if (!lin && v !== ODO_PREV) requestAnimationFrame(()=>requestAnimationFrame(()=>el.querySelectorAll('.c').forEach((c,k)=>{ c.style.transition=`transform ${0.9+k*0.06}s cubic-bezier(.2,.9,.15,1)`; c.style.transform=`translateY(calc(${-c.dataset.d} * var(--t6)))`; })));
  ODO_PREV = v;
}
// Starea zilei colorează aurora: plus → verde-turcoaz, minus → magenta, aproape zero → albastrul obișnuit.
function stareZi(){ if (!SNAP?.pozitii) return; const z = SNAP.pozitii.reduce((a,p)=>{ const m=miscare(p); return a+(m&&!p.virtual?p.pondere*m.xl/100:0); },0);
  const m = z > 0.15 ? 'sus' : z < -0.15 ? 'jos' : ''; if (document.documentElement.dataset.mood !== m || !AUR.gata) { document.documentElement.dataset.mood = m; aurora(); }
  const hc = document.querySelector('.card.hcard'); if (hc && !AUR.orb) { AUR.orb = true; hc.classList.add('orb'); } } // orbita se rotește o dată pe deschidere, apoi stă
// Aurora: un canvas mic (72×144) întins pe tot ecranul. Gradientele sunt moi, deci mărirea nu se vede, iar telefonul
// nu ține în memorie trei straturi mari animate. Se mișcă lent 9 s (20 de cadre pe secundă), apoi stă: nimic nu mai rulează în fundal.
const AUR = { gata:false, raf:0, orb:false };
requestAnimationFrame(()=>{ if (!AUR.gata) aurora(); });
function aurora(){
  const cv = $('aurc'); if (!cv) return; const c = cv.getContext('2d'), cs = getComputedStyle(document.documentElement), col = k => cs.getPropertyValue(k).trim();
  const m = [col('--m1'), col('--m2'), col('--m3')], W = cv.width, H = cv.height, t0 = performance.now(), dur = 9000;
  const pete = [[0.15,0.08,0.75,.55],[0.95,0.42,0.7,.42],[0.3,0.98,0.8,.38]];
  let ult = 0; const cadru = now => { if (now - ult < 48 && now - t0 < dur) { AUR.raf = requestAnimationFrame(cadru); return; } ult = now; const k = Math.min((now-t0)/dur, 1), e = 0.5-0.5*Math.cos(k*Math.PI); c.clearRect(0,0,W,H);
    pete.forEach(([x,y,r,a],i) => { const dx = Math.sin(i*2.1+e*1.4)*0.12, dy = Math.cos(i*1.7+e*1.2)*0.1, cx=(x+dx)*W, cy=(y+dy)*H, R=r*W*(1+0.12*Math.sin(e*2+i));
      const g = c.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0, m[i]); g.addColorStop(1, 'transparent'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(0,0,W,H); });
    c.globalAlpha = 1; if (k < 1 && !document.hidden) AUR.raf = requestAnimationFrame(cadru); };
  cancelAnimationFrame(AUR.raf); AUR.gata = true;
  if (S.fx==='redus' || matchMedia('(prefers-reduced-motion: reduce)').matches) cadru(t0+dur); else AUR.raf = requestAnimationFrame(cadru);
}
// Lumina de sub deget: un reflex moale pe card, exact unde atingi.
document.addEventListener('pointerdown', ev=>{ const c = ev.target.closest?.('.card,.tile,.it,.pr'); if (!c || S.fx==='redus') return;
  const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (ev.clientX-r.left)+'px'); c.style.setProperty('--my', (ev.clientY-r.top)+'px'); c.classList.add('lumina');
  const stop = () => { setTimeout(()=>c.classList.remove('lumina'), 120); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); };
  addEventListener('pointerup', stop); addEventListener('pointercancel', stop); }, {passive:true});
// ===== Ecrane ilustrate (D4): fără date, fără internet, analiza rulează. Desene mici, în stilul galaxiei. =====
const ILU_ORB = 'M30,74 a70,24 0 1,0 140,0 a70,24 0 1,0 -140,0', ILU_ORB2 = 'M54,74 a46,15 0 1,0 92,0 a46,15 0 1,0 -92,0';
function ilustratie(tip){
  const id = 'il'+(ilustratie.n=(ilustratie.n||0)+1), mic = tip==='ruleaza'||tip==='offline'||tip==='gol';
  const stele = [[22,22,1.2],[178,30,1],[160,112,1.3],[38,118,1],[96,14,.9],[128,40,.8],[60,44,.8]].map(([x,y,r],i)=>`<circle class="ilst" style="animation-delay:${i*.45}s" cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const stea = (o=1) => `<circle cx="100" cy="74" r="26" fill="url(#${id}h)" opacity="${o}"/><circle cx="100" cy="74" r="11" fill="url(#${id}s)" opacity="${o}"/>`;
  const defs = `<defs><radialGradient id="${id}s"><stop offset="0" stop-color="#fff"/><stop offset=".45" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--acc2)"/></radialGradient>
    <radialGradient id="${id}h"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.45"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></radialGradient></defs>`;
  let c = '';
  if (tip==='gol') c = `${stea(.55)}<path d="${ILU_ORB}" class="ilo" stroke-dasharray="3 6"/><path d="${ILU_ORB2}" class="ilo" stroke-dasharray="2 5"/>
    <circle cx="170" cy="74" r="7" class="ilp" stroke-dasharray="3 3"/><circle cx="54" cy="74" r="4.5" class="ilp" stroke-dasharray="2 2"/>`;
  else if (tip==='offline') c = `${stea(.5)}<path d="${ILU_ORB}" class="ilo"/><circle cx="41" cy="88" r="7" fill="var(--mut)" opacity=".7"/>
    <g transform="translate(152 40)" class="ilw"><path d="M-14,10 a20,20 0 0,1 28,0" /><path d="M-8,16 a11,11 0 0,1 16,0"/><circle cx="0" cy="21" r="2.2" fill="currentColor" stroke="none"/><path d="M-17,-2 L17,26" style="stroke:var(--neg)"/></g>`;
  else c = `${stea(1)}<circle cx="100" cy="74" r="20" class="ilpuls"/><circle cx="100" cy="74" r="20" class="ilpuls" style="animation-delay:1.1s"/>
    <path d="${ILU_ORB}" class="ilo"/><path d="${ILU_ORB2}" class="ilo"/>
    <circle r="6" style="fill:var(--s2)"><animateMotion dur="6s" repeatCount="indefinite" path="${ILU_ORB}"/></circle>
    <circle r="4" style="fill:var(--opor)"><animateMotion dur="3.6s" repeatCount="indefinite" path="${ILU_ORB2}" begin="-1s"/></circle>`;
  return `<svg class="ilsvg" viewBox="0 0 200 140" aria-hidden="true">${defs}${stele}${c}</svg>`;
}
function ecranIlustrat({tip, titlu, text, act, id=''}){
  return `<div class="card ilu" ${id?`id="${id}"`:''}>${ilustratie(tip)}<h3>${titlu}</h3><p class="t">${text}</p>${act?`<button class="btn sm" data-c="${act[1]}">${act[0]}</button>`:''}</div>`;
}
const bandaIlustrata = (tip, titlu, text, id='') => `<div class="card ilu mic" ${id?`id="${id}"`:''}>${ilustratie(tip)}<div><b>${titlu}</b><p class="t">${text}</p></div></div>`;
// Mișcarea redusă din setările telefonului oprește și animațiile din desene.
function opresteIlustratii(root=document){ if (matchMedia('(prefers-reduced-motion: reduce)').matches) root.querySelectorAll('.ilsvg').forEach(x=>x.pauseAnimations?.()); }
function ecranFaraDate(){
  if (RULEAZA) return ecranIlustrat({tip:'ruleaza', id:'rulc', titlu:'Analiza rulează', text:`<span class="pt">${esc(progresLung()||'Pornește analiza')}…</span><br>De obicei durează 1–2 minute. Poți închide aplicația: rezultatul te așteaptă.`});
  if (OFFLINE || !navigator.onLine) return ecranIlustrat({tip:'offline', titlu:'Fără internet', text:'Nu am date salvate pe acest telefon încă. Încerc din nou singur când revine conexiunea.', act:['Încearcă acum', A('reincarca',true)]});
  return ecranIlustrat({tip:'gol', titlu:'Încă nu există o analiză', text:live()?'Prima analiză apare după ce rulează în GitHub, de obicei în 1–2 minute.':'Conectează aplicația ca să vezi portofoliul.', act:live()?['Rulează analiza', A('ruleaza')]:['Deschide setările', A('go','setari')]});
}

// ===== Grafice SVG (fără biblioteci) =====
const GRAFIC_H = 160;
// Seriile cu nume fix au mereu aceeași culoare și același stil, în orice grafic.
// Graficul de pe Acasă, pentru contul ales (Ambele / Trading 212 / eToro): valoarea ta zi cu zi și aceiași bani în VWCE.
// Datele vin din motor (reconstituite din poziții, execuții și loturi), deci graficul apare de la prima analiză.
const PERIOADE = [['1L',21,'1 lună'],['3L',63,'3 luni'],['6L',126,'6 luni'],['1A',260,'1 an']];
function evolutieCont(C){
  const e = SNAP?.evolutie, per = PERIOADE.find(p=>p[0]===S.perioada) || PERIOADE[1];
  if (!e?.d?.length) return null;
  const {conturi,partial} = conturiEvolutie(C), cs = conturi.map(c=>e.cont[c]); if (!cs.length) return null;
  const n = e.d.length, v = e.d.map((_,i)=>cs.reduce((a,c)=>a+(c.v[i]||0),0)), f = e.d.map((_,i)=>cs.reduce((a,c)=>a+(c.f?.[i]||0),0));
  let k = Math.max(0, n-per[1]); while (k < n-1 && !(v[k] > 0)) k++; // zilele dinainte să ai bani în cont nu se arată
  if (n-k < 5) return null;
  const vw = e.vw?.slice(k), inceput = vw?.findIndex((pret,i)=>pret>0 && v[k+i]>0);
  const model = inceput>=0 && M?.comparaVWCE ? M.comparaVWCE(v.slice(k+inceput),f.slice(k+inceput),vw.slice(inceput)) : null;
  const b = model?.filter(Number.isFinite).length>=2 ? [...Array(inceput).fill(null), ...model] : null;
  return { x:e.d.slice(k), v:v.slice(k), b, per, conturi, partial };
}
// v0.88: de când avem prețuri pentru reper și până când sunt estimate după un fond apropiat
const reperEstimat = dela => { const e = SNAP?.reperIst?.nume===RP() ? SNAP.reperIst.estimat : null; return e?.pana && dela < e.pana ? e : null; };
const reperNota = dela => { const e = reperEstimat(dela); return e ? ` Până pe ${esc(ziRo(e.pana))}, prețul ${RP()} e estimat după ${esc(e.dupa)}.` : ''; };
function graficCont(C, ist){
  const ev = !SNAP.golConfirmat && evolutieCont(C);
  if (!ev) return C==='toate' && ist.length>5 ? graficIstoric(ist) : '';
  const nume = ev.conturi.join(' și '), dif = ev.b?.at(-1)!=null ? ev.v.at(-1)-ev.b.at(-1) : null;
  const salvat = !ev.b && C==='toate' ? ist.filter(x=>x.azi>=ev.x[0] && x.azi<=ev.x.at(-1)) : [];
  const reperSalvat = salvat.length>5 && salvat.filter(x=>Number.isFinite(x.bench) && x.bench>0).length>=2;
  return `<div class="perioade" data-noswipe>${incepator()?`<span class="sub">${esc(ev.per[2]||'')}</span>`:`<div class="pseg" role="group" aria-label="Perioada graficului">${PERIOADE.map(([k,,t])=>`<button class="${ev.per[0]===k?'on':''}" aria-label="${t}" aria-pressed="${ev.per[0]===k}" data-c="${A('setPerioada',k)}">${k}</button>`).join('')}</div>`}
      ${dif!=null&&!S.privat?`<span class="sub num pdif">față de ${RP()}${ev.b.findIndex(x=>x!=null)>5?`, din ${esc(ziRo(ev.x[ev.b.findIndex(x=>x!=null)],false))}`:''} <b class="${cls(dif)}">${sgL(dif,0)} lei</b></span>`:''}</div>
    ${reperSalvat?graficIstoric(salvat):graficReper(ev.v,ev.b,ev.x,'Valoarea ta',`${nume}, ${ev.per[2]}`,`${RP()} simulat pe fluxurile reconstituite`, reperNota(ev.x[0]))}
    ${ev.partial&&!reperSalvat?`<div class="sub">Istoric disponibil pentru ${esc(nume)}.</div>`:''}`;
}
function graficIstoric(ist){
  const v = ist.map(x=>x.totalRON), b = ist.map(x=>Number.isFinite(x.bench) && x.bench>0 ? x.bench : null);
  return graficReper(v,b.filter(Number.isFinite).length>=2?b:null,ist.map(x=>x.azi),'Valoarea salvată','istoricul salvat',`${RP()} estimat din analizele salvate`);
}
function graficReper(v,b,x,nume,perioada,nota,extra=''){
  return `<div style="margin-top:8px">${lineChart({series:[SERIE_TU(v,nume),...(b?[SERIE_VWCE(b,`${RP()} · simulare`)]:[])],x,area:1,privat:1,erou:1,bula:b?i=>S.privat?'':`${sgL(v[i]-b[i],0)} lei față de ${RP()}`:null,anim:'acasa',fmt:x=>x==null?'–':nf(x,0)+' lei',aria:`${nume}${b?` și simulare ${RP()}`:''} · ${perioada}`})}</div>
    ${b?`<div class="sub">${nota}.${extra}</div>`:''}`;
}
// ===== Paza conturilor și oprirea de urgență =====
// Ce vede analiza (alarmele, activitatea nouă din conturi) + ce verifică telefonul singur (codul din GitHub). Dacă apare
// un ordin trimis prin API sau o încercare de scriere la broker, aplicația oprește singură analiza automată (oprirea de urgență)
// și îți arată pașii. Oprirea e reversibilă: „Repornește analiza” o pornește la loc.
const ALARME_OPRIRE = ['ordin-api','scriere-blocata'];
// Înlocuiește conținutul foii deschise (fără să deschidă una peste alta); dacă nu e niciuna deschisă, o deschide.
function foaie(html){ const sus = ['sheet2','sheet'].map($).find(x=>x.classList.contains('on'));
  if (!sus) return openSheet(html); sus.innerHTML = html; iconiteSectiuni(sus); sus.scrollTop = 0; }
const SEC = () => SNAP?.securitate || null;
const alarmeActive = () => (SEC()?.alarme||[]).filter(a=>!(S.alVazute||[]).includes(a.id));
const activitateNeconf = () => (SEC()?.activitate||[]).filter(x=>!(S.actConf||[]).includes(x.id));
const codNou = () => Object.entries(S.codNou||{}).filter(([,v])=>v?.lista?.length);
const TIP_TR = {cumparare:'Cumpărare', vanzare:'Vânzare', 'vanzare-short':'Poziție short deschisă', inchidere:'Poziție închisă'};
const randAct = x => `<div class="sub" style="margin:4px 0;line-height:1.5"><b class="ink2">${esc(x.broker)}</b> · ${esc(TIP_TR[x.tip]||x.tip)} ${esc(x.symbol||'')}${x.lei!=null&&!S.privat?` · ${nf(x.lei)} lei`:x.usd!=null&&!S.privat?` · $${nf(x.usd)}`:''} · ${esc(ziRo(x.data,false))}${/api/i.test(x.din||'')?' · <b style="color:var(--neg)">trimis prin API</b>':''}</div>`;
function pazaAuto(){
  if (!live() || OFFLINE || S.kill) return;
  const crit = alarmeActive().filter(a=>a.nivel==='critic' && ALARME_OPRIRE.includes(a.tip) && !(S.alAuto||[]).includes(a.id));
  if (!crit.length) return;
  S.alAuto = [...(S.alAuto||[]), ...crit.map(a=>a.id)].slice(-50); save();
  opresteUrgenta(true, crit[0].text);
}
async function opresteUrgenta(auto=false, motiv=''){
  if (S.kill?.ok) { pasiOprire(); return; }
  let ok=false, eroare='';
  try { await gh('/actions/workflows/analiza.yml/disable', {method:'PUT'}); ok=true; } catch(e){ eroare=e.message||String(e); }
  S.kill = {cand:new Date().toISOString(), auto:!!auto, motiv:String(motiv||(auto?'Alarmă de securitate':'Oprită de tine')).slice(0,300), ok, eroare}; save(); vib(); render(); pasiOprire();
}
function confirmaOprire(){
  openSheet(`${capFoaie('alerta','Oprire de urgență','Pentru când crezi că cineva a intrat în conturi','--neg')}
    <p style="color:var(--ink2);font-size:var(--t2);line-height:1.6;margin:0 0 16px">Oprește imediat analiza automată din GitHub: nu mai rulează nimic care folosește cheile brokerilor. Apoi îți arată, pas cu pas, cum ștergi cheile și cum îți securizezi contul. Se poate reporni oricând.</p>
    <button class="btn red" data-c="${A('opresteUrgenta',false,'Oprită de tine')}">Oprește acum</button><button class="btn ghost" data-c="${A('closeSheet')}">Renunță</button>`);
}
function pasiOprire(){
  const k = S.kill, li = (n,t,x) => `<div style="display:flex;gap:12px;margin:12px 0"><b class="num" style="flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--panel2);font-size:var(--t1)">${n}</b><div><b class="ink" style="font-size:var(--t2)">${t}</b><div class="sub" style="line-height:1.55;margin-top:2px">${x}</div></div></div>`;
  foaie(`${capFoaie('alerta','Oprire de urgență', k?`${k.auto?'pornită automat':'pornită de tine'} · ${esc(cand(k.cand))}`:'', '--neg')}
    ${k?.motiv?`<div class="al err" style="margin:0 0 12px">${esc(k.motiv)}</div>`:''}
    ${li(1, k?.ok?'Analiza automată e oprită ✓':'Oprește analiza din GitHub', k?.ok?'Nu mai pornește nicio rulare cu cheile brokerilor, nici programată, nici din aplicație.':`Nu am putut-o opri de aici (${esc(k?.eroare||'')}). Deschide GitHub → analist-date → Actions → Analiza → „⋯” → Disable workflow.`)}
    ${li(2,'Șterge cheia Trading 212','În aplicația Trading 212: Setări → API → cheia → Ștergere. Fără ea nimeni nu mai poate citi sau folosi contul prin API.')}
    ${li(3,'Șterge cheia eToro','Pe eToro: Settings → Trading → API Key Management → șterge cheia.')}
    ${li(4,'Verifică tranzacțiile','În ambele aplicații, la Istoric. Dacă vezi ceva ce n-ai făcut, sună imediat la broker.')}
    ${li(5,'Securizează GitHub','Schimbă parola, deconectează toate sesiunile (Settings → Sessions), revocă tokenurile (Developer settings), pune o cheie de acces (passkey) pentru autentificare.')}
    ${li(6,'Pornește din nou, cu chei noi doar de citire','Trading 212: doar Account data, Metadata, Portfolio și History (fără „Orders execute”). eToro: doar „Read”. Pune-le în GitHub → Secrets, apoi „Repornește analiza”.')}
    ${butoaneBrokeri()}
    ${k?`<button class="btn" style="margin-top:12px" data-c="${A('pornesteDinNou')}">Repornește analiza</button>`:''}<button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`);
}
async function pornesteDinNou(){
  try { await gh('/actions/workflows/analiza.yml/enable', {method:'PUT'}); S.kill=null; save(); closeSheet(); render(); toast('Analiza automată a pornit din nou.'); }
  catch(e){ toast('Nu am putut-o porni: '+(e.message||e)); }
}
function activitateConfirmata(){ S.actConf=[...(S.actConf||[]), ...activitateNeconf().map(x=>x.id)].slice(-300); save(); vib(); render(); toast('Confirmat. Mulțumesc!'); }
function codConfirmat(){ const c=S.cod||{}; for (const [k,v] of codNou()) c[k]={sha:v.head, cand:new Date().toISOString()}; S.cod=c; S.codNou={}; save(); vib(); render(); }
// v0.44: amprenta codului analizei. Fiecare fișier din analist-date (runner/*.js, package.json, workflow-urile) e comparat,
// după text, cu cel livrat odată cu aplicația (amprente.json, generat din aceeași versiune). Spațiile de la capăt de rând și
// liniile goale de la final nu contează (copy/paste pe telefon). Un fișier diferit sau unul în plus în runner/ se vede imediat.
const normText = t => t.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n').map(l=>l.replace(/[ \t]+$/,'')).join('\n').replace(/\n+$/,'');
const sha256 = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function verificaAmprente(fortat){
  if (!live()) return null;
  if (!fortat && S.ampr && Date.now()-(S.ampr.t||0) < 12*3600e3) return S.ampr;
  const m = await fetch('amprente.json', {cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
  if (!m?.fisiere) return null;
  const difera = [], lipsa = [];
  await Promise.all(Object.entries(m.fisiere).map(async ([f, h]) => {
    const t = await gh('/contents/'+f.split('/').map(encodeURIComponent).join('/'), {raw:true, optional:true});
    if (t == null) lipsa.push(f); else if (await sha256(normText(String(t))) !== h) difera.push(f);
  }));
  const lista = await gh('/contents/runner', {optional:true}).catch(()=>null);
  const inPlus = Array.isArray(lista) ? lista.filter(x=>x.type==='file' && /\.(m?js|cjs|json)$/.test(x.name) && !m.fisiere['runner/'+x.name]).map(x=>'runner/'+x.name) : [];
  const wf = await gh('/contents/.github/workflows', {optional:true}).catch(()=>null);
  if (Array.isArray(wf)) inPlus.push(...wf.filter(x=>x.type==='file' && !m.fisiere['.github/workflows/'+x.name]).map(x=>'.github/workflows/'+x.name));
  S.ampr = { t: Date.now(), versiune: m.versiune, n: Object.keys(m.fisiere).length, difera: difera.sort(), lipsa: lipsa.sort(), inPlus: inPlus.sort() }; save();
  return S.ampr;
}
function randAmprente(a, rand){
  if (!a) return rand('atentie','Codul analizei','Nu s-a putut verifica acum.');
  if (a.eroare) return rand('atentie','Codul analizei',`Nu s-a putut verifica: ${esc(a.eroare)}.`);
  const p = [a.difera.length&&`diferă: ${a.difera.join(', ')}`, a.lipsa.length&&`lipsesc: ${a.lipsa.join(', ')}`, a.inPlus.length&&`în plus: ${a.inPlus.join(', ')}`].filter(Boolean);
  if (!p.length) return rand('ok','Codul analizei',`Identic cu versiunea ${esc(a.versiune)} (${a.n} fișiere).`);
  const wf = [...a.difera, ...a.lipsa].filter(f=>f.startsWith('.github/workflows/')).map(f=>f.split('/').pop()), cod = [...a.difera, ...a.lipsa].filter(f=>!f.startsWith('.github/'));
  const butWf = wf.map(n=>`<button class="btn ghost sm" style="margin-top:8px" data-c="${A('copiazaWorkflow',n)}">Copiază textul nou: ${esc(n)}</button>`).join('');
  return rand(a.inPlus.length?'nu':'atentie','Codul analizei', `Nu e identic cu versiunea ${esc(a.versiune)}: ${esc(p.join('; '))}. ${cod.length?'Fișierele de cod le aduce „Actualizează analiza” de pe Acasă. ':''}${wf.length?`Workflow-urile le schimbi tu (GitHub nu lasă un workflow să schimbe alt workflow): în repo-ul analist-date deschizi <code>.github/workflows/…</code>, creionul, ștergi tot, lipești textul copiat de mai jos, Commit changes. Un workflow care lipsește îl creezi cu Add file → Create new file, cu numele <code>.github/workflows/…</code>.`:''} Dacă apare un fișier în plus pe care nu l-ai pus tu, folosește Oprirea de urgență și scrie-mi.${butWf}`);
}
// Codul din GitHub: telefonul ține minte ultima versiune pe care ai confirmat-o. O versiune nouă pe care n-ai urcat-o tu
// (cod strecurat de altcineva) apare aici, independent de ce raportează analiza.
async function verificaCod(fortat){
  if (!live() || (!fortat && Date.now()-(S.codVerif||0) < 30*60e3)) return; S.codVerif = Date.now(); save();
  const zone = [['runner','Codul analizei',()=>gh('/commits?path=runner&per_page=8')], ['gh','Programarea analizei',()=>gh('/commits?path=.github&per_page=8')]];
  const h = location.hostname, r = location.pathname.split('/')[1];
  if (/^[a-z0-9-]+\.github\.io$/i.test(h) && /^[A-Za-z0-9._-]+$/.test(r||'')) zone.push(['pwa','Aplicația de pe telefon',()=>fetch(`https://api.github.com/repos/${h.split('.')[0]}/${r}/commits?per_page=8`,{cache:'no-store'}).then(x=>x.ok?x.json():null)]);
  const cod = {...(S.cod||{})}, nou = {}; let schimbat = false;
  for (const [k, nume, f] of zone) {
    try { const c = await f(); if (!Array.isArray(c) || !c.length || !c[0]?.sha) continue; const head = String(c[0].sha);
      if (!cod[k]) { cod[k] = {sha:head, cand:new Date().toISOString()}; continue; }
      if (cod[k].sha === head) continue;
      const i = c.findIndex(x=>x.sha===cod[k].sha);
      nou[k] = {head, nume, maiMulte:i<0, lista:(i<0?c:c.slice(0,i)).slice(0,8).map(x=>({mesaj:String(x.commit?.message||'').split('\n')[0].slice(0,90), cand:String(x.commit?.committer?.date||x.commit?.author?.date||''), autor:String(x.commit?.author?.name||x.author?.login||'').slice(0,40)}))};
    } catch(e){ /* fără rețea sau limită GitHub: se reîncearcă la următoarea deschidere */ }
  }
  schimbat = JSON.stringify(nou) !== JSON.stringify(S.codNou||{});
  S.cod = cod; S.codNou = nou; save(); if (schimbat) render();
}
// Benzile de pe Acasă: oprire activă, alarme, cod schimbat, tranzacții de confirmat.
function pazaBanner(){
  let h = '';
  if (S.kill) h += `<div class="card pz rosu"><div class="pzt">${ic('alerta')}<b>Analiza e oprită de urgență</b></div><div class="sub">${esc(S.kill.motiv||'')}</div>
    <div class="pzb"><button class="btn sm" data-c="${A('pasiOprire')}">Pașii de urmat</button></div></div>`;
  const al = alarmeActive(), crit = al.filter(a=>a.nivel==='critic'), at = al.filter(a=>a.nivel!=='critic');
  if (crit.length) h += `<div class="card pz rosu"><div class="pzt">${ic('alerta')}<b>Alarmă de securitate</b></div>${crit.map(a=>`<div class="sub" style="margin:4px 0">${esc(a.text)}</div>`).join('')}
    <div class="pzb">${S.kill?'':`<button class="btn red sm" data-c="${A('confirmaOprire')}">Oprire de urgență</button>`}<button class="btn ghost sm" data-c="${A('alarmeVazute','critic')}">Am verificat, e în regulă</button></div></div>`;
  if (at.length) h += `<div class="card pz galben"><div class="pzt">${ic('scut')}<b>De făcut pentru siguranță</b></div>${at.map(a=>`<div class="sub" style="margin:4px 0">${esc(a.text)}</div>`).join('')}
    <div class="pzb"><button class="btn ghost sm" data-c="${A('alarmeVazute','atentie')}">Am înțeles</button></div></div>`;
  const cn = codNou();
  if (cn.length) h += `<div class="card pz galben"><div class="pzt">${ic('scut')}<b>Codul aplicației s-a schimbat</b></div>
    ${cn.map(([,v])=>`<div class="sub" style="margin:8px 0 2px"><b class="ink2">${esc(v.nume)}</b></div>${v.lista.map(c=>`<div class="sub" style="margin:2px 0">• ${esc(c.mesaj||'(fără mesaj)')} · ${esc(c.autor)} · ${esc(cand(c.cand))}</div>`).join('')}${v.maiMulte?'<div class="sub">• și modificări mai vechi</div>':''}`).join('')}
    <div class="sub" style="margin-top:8px">Ai urcat tu aceste fișiere în GitHub? Dacă nu, cineva ți-a schimbat codul.</div>
    <div class="pzb"><button class="btn sm" data-c="${A('codConfirmat')}">Da, eu le-am urcat</button><button class="btn red sm" data-c="${A('confirmaOprire')}">Nu eu</button></div></div>`;
  const an = activitateNeconf();
  if (an.length) h += `<div class="card pz"><div class="pzt">${ic('scut')}<b>${an.length===1?'O tranzacție nouă':an.length+' tranzacții noi'} în conturi</b></div>${an.slice(0,4).map(randAct).join('')}${an.length>4?`<div class="sub">și încă ${an.length-4}</div>`:''}
    <div class="sub" style="margin-top:8px">Le-ai făcut tu?</div>
    <div class="pzb"><button class="btn sm" data-c="${A('activitateConfirmata')}">Da, eu</button><button class="btn red sm" data-c="${A('confirmaOprire')}">Nu toate</button></div></div>`;
  return h;
}
function alarmeVazute(nivel){ const ids = alarmeActive().filter(a=>nivel==='critic'?a.nivel==='critic':a.nivel!=='critic').map(a=>a.id); S.alVazute=[...(S.alVazute||[]), ...ids].slice(-100); save(); render(); }
// Setări → Avansat → Paza tranzacțiilor: tot ce se verifică, pe scurt.
function pazaDetalii(){
  const s = SEC(), r = (ok, t, x) => `<div style="display:flex;gap:12px;margin:12px 0"><span style="flex:none;font-size:var(--t3);color:var(${ok===true?'--pos':ok===false?'--neg':'--warn'})">${ok===true?'✓':ok===false?'✗':'!'}</span><div><b class="ink" style="font-size:var(--t2)">${t}</b><div class="sub" style="line-height:1.55;margin-top:2px">${x}</div></div></div>`;
  const ultim = (s?.activitate||[]).slice(-10).reverse();
  foaie(`${capFoaie('scut','Paza tranzacțiilor','Analist doar citește. Aici vezi ce se verifică.')}
    ${r(s?.garda?true:null,'Paza rețelei în analiză', s?.garda?`Activă: la brokeri pleacă doar citiri, orice încercare de cumpărare sau vânzare e blocată și devine alarmă. Ultima verificare: ${esc(cand(s.verificat))}.`:'Apare după prima analiză cu versiunea 0.27 a motorului.')}
    ${r(s?.etoroScrie===false?true:s?.etoroScrie===true?false:null,'Cheia eToro', s?.etoroScrie===false?'Doar citire: nu poate tranzacționa, nici dacă ar fi furată.':s?.etoroScrie===true?`Are drept de scriere${s.etoroScopuri?.length?` (${esc(s.etoroScopuri.join(', '))})`:''}. Generează una nouă doar cu „Read” și șterge-o pe cea veche.`:'Nu s-a putut verifica automat. Pe eToro: Settings → Trading → API Key Management, cheia trebuie să aibă doar „Read”.')}
    ${r(S.t212Citire?true:null,'Cheia Trading 212', S.t212Citire?`Ai verificat pe ${esc(dataRo(S.t212Citire))}: doar permisiuni de citire.`:'Trading 212 nu spune prin API ce drepturi are cheia. Verifică în aplicația Trading 212: Setări → API. Cheia trebuie să aibă doar Account data, Metadata, Portfolio și History, fără „Orders execute”.')}
    ${S.t212Citire?'':`<button class="btn ghost sm" data-c="${A('t212Verificat')}">Am verificat: fără „Orders execute”</button>`}
    ${r(codNou().length?false:S.cod?true:null,'Codul din GitHub', codNou().length?'S-a schimbat și n-ai confirmat încă. Vezi banda de pe Acasă.':S.cod?`Neschimbat față de versiunea confirmată. Verificat ${esc(cand(new Date(S.codVerif||Date.now()).toISOString()))}.`:'Se verifică la următoarea deschidere.')}
    ${r(ALARME_OPRIRE.length?true:null,'Oprirea automată','Un ordin trimis prin API sau o încercare de scriere la broker opresc singure analiza automată.')}
    <div class="lbl" style="margin-top:16px">Ultimele tranzacții văzute</div>
    ${ultim.length?ultim.map(randAct).join(''):'<div class="sub" style="margin:8px 0">Nimic nou de la pornirea pazei.</div>'}
    <button class="btn red" style="margin-top:16px" data-c="${A('confirmaOprire')}">Oprire de urgență</button><button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`);
}
function t212Verificat(){ S.t212Citire=new Date().toISOString().slice(0,10); save(); pazaDetalii(); }
// ===================== v0.30 =====================
// Versiunea minimă a analizei din GitHub de care are nevoie aplicația, și fișierele de urcat pentru fiecare pas.
const MIN_ANALIZA = '0.45.1'; // v0.46: versiunile noi se oferă pe Acasă (analiza/versiune.json), fără să blocheze nimic
const FISIERE_ANALIZA = { '0.30.0': ['runner/engine.js', 'runner/analiza.js', 'runner/config.js'],
  '0.32.0': ['runner/webpush.js', 'runner/notificari.js', 'runner/anunta.js', 'runner/analiza.js', 'runner/ruleaza.js', 'runner/paza.js', 'runner/engine.js', 'runner/config.js', '.github/workflows/analiza.yml', '.github/workflows/raport.yml'],
  '0.33.0': ['runner/notificari.js', 'runner/ruleaza.js', 'runner/anunta.js', 'runner/config.js', '.github/workflows/analiza.yml', '.github/workflows/raport.yml'],
  '0.34.0': ['runner/notificari.js', 'runner/analiza.js', 'runner/sources.js', 'runner/paza.js', 'runner/anunta.js', 'runner/config.js', '.github/workflows/analiza.yml', '.github/workflows/raport.yml'],
  '0.37.0': ['runner/paza.js', 'runner/analiza.js', 'runner/config.js'],
  '0.38.0': ['runner/stare.js', 'runner/ruleaza.js', 'runner/anunta.js', 'runner/config.js', '.github/workflows/analiza.yml'],
  '0.40.0': ['runner/config.js', 'runner/engine.js'],
  '0.41.0': ['runner/engine.js', 'runner/analiza.js', 'runner/config.js', 'runner/notificari.js', 'runner/fcm.js', 'runner/paza.js', '.github/workflows/analiza.yml', '.github/workflows/raport.yml'],
  '0.42.0': ['runner/engine.js', 'runner/analiza.js', 'runner/config.js'],
  '0.43.0': ['runner/analiza.js', 'runner/sources.js', 'runner/config.js'],
  '0.44.0': ['runner/analiza.js', 'runner/engine.js', 'runner/sources.js', 'runner/notificari.js', 'runner/paza.js', 'runner/tacute.js', 'runner/config.js'],
  '0.45.0': ['runner/analiza.js', 'runner/engine.js', 'runner/sources.js', 'runner/config.js'],
  '0.45.1': ['runner/engine.js', 'runner/config.js'],
  '0.46.1': ['runner/engine.js', 'runner/config.js'],
  '0.47.0': ['runner/engine.js', 'runner/ruleaza.js', 'runner/config.js'],
  '0.48.5': ['runner/engine.js', 'runner/ruleaza.js', 'runner/stare.js', 'runner/config.js'],
  '0.48.6': ['runner/analiza.js', 'runner/engine.js', 'runner/config.js'] };
const LUNI_RO = ['ianuarie','februarie','martie','aprilie','mai','iunie','iulie','august','septembrie','octombrie','noiembrie','decembrie'];
const LUNI_SC = ['ian','feb','mar','apr','mai','iun','iul','aug','sep','oct','noi','dec'];
const ziLunga = iso => new Date(iso+'T12:00:00').toLocaleDateString('ro-RO',{day:'numeric',month:'long',year:'numeric'});
const aziISO = () => new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10); // data de azi, în ora telefonului
const plusZile = (iso, n) => new Date(Date.parse(iso)+n*864e5).toISOString().slice(0,10);
// compararea versiunilor vine din motor (aceeași funcție testată în test-v30); motorul se încarcă înaintea primei afișări cu date
const maiMica = (a,b) => !!M?.versiuneMaiMica?.(a,b);
const analizaVeche = () => !!(SNAP?.versiune && maiMica(SNAP.versiune, MIN_ANALIZA));
const fisiereDeUrcat = () => [...new Set(Object.entries(FISIERE_ANALIZA).filter(([k])=>maiMica(SNAP?.versiune, k)).flatMap(([,f])=>f))];
function descarca(nume, text, tip){
  const url = URL.createObjectURL(new Blob([text], {type:tip}));
  const a = document.createElement('a'); a.href=url; a.download=nume; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 10000);
}
const csvCel = v => { const t = String(v ?? ''); return /[",;\n]/.test(t) ? `"${t.replace(/"/g,'""')}"` : t; };
const csvText = rows => '﻿' + rows.map(r=>r.map(csvCel).join(';')).join('\r\n');
const numCsv = x => x==null||isNaN(x) ? '' : String(Math.round(x*100)/100).replace('.',',');

// ---- 2) Analiza din GitHub, mai veche decât aplicația ----
// v0.46: versiunea analizei publicată pe site (analiza/versiune.json). Dacă e mai nouă decât cea din repo, Acasă oferă
// „Actualizează analiza”: workflow-ul actualizeaza.yml din repo își ia singur fișierele, verificate cu amprenta lor.
let VSITE = null, VSITE_T = 0;
async function versiuneSite(fortat){
  if (!live() || OFFLINE || (!fortat && Date.now()-VSITE_T < 10*60e3)) return VSITE; VSITE_T = Date.now();
  try { const r = await fetch('analiza/versiune.json?t='+Date.now(), {cache:'no-store'}); const j = r.ok ? await r.json() : null;
    VSITE = j && /^\d+\.\d+\.\d+$/.test(j.versiune||'') ? j : null; } catch(e) { VSITE = null; }
  return VSITE;
}
const analizaNoua = () => !!(VSITE?.versiune && SNAP?.versiune && maiMica(SNAP.versiune, VSITE.versiune));
function bandaAnaliza(){
  if (!analizaVeche() && !analizaNoua()) return '';
  if (!ePCcitire()) { const v = VSITE?.versiune || MIN_ANALIZA;
    return `<div class="card pz ${analizaVeche()?'galben':''}"><div class="pzt">${ic('refresh')}<b>${analizaVeche()?'Actualizează analiza din GitHub':`Analiza ${esc(v)} e gata`}</b></div>
    <div class="sub">${analizaVeche()?`Aplicația are nevoie de analiza ${esc(MIN_ANALIZA)}, în repo e ${esc(SNAP.versiune)}.`:`În repo e ${esc(SNAP.versiune)}.`} O atingere: analiza își ia singură fișierele noi, verificate, și pornește o analiză completă. Durează ~2 minute. Nu urci nimic.</div>
    <div class="pzb"><button class="btn sm" data-c="${A('actualizeazaAnaliza')}">Actualizează analiza</button></div></div>`; }
  return `<div class="card pz galben"><div class="pzt">${ic('refresh')}<b>Actualizează analiza din GitHub</b></div>
    <div class="sub">Aplicația are nevoie de analiza ${MIN_ANALIZA}, în repo e ${esc(SNAP.versiune)}. Urcă în repo-ul <b class="ink2">analist-date</b> fișierele:</div>
    <ul class="lst">${fisiereDeUrcat().map(f=>`<li><code>${esc(f)}</code></li>`).join('')}</ul>
    <div class="sub" style="margin-top:8px">Până atunci, totul merge ca înainte. Notificările direct pe telefon pornesc după prima analiză nouă.</div></div>`;
}

// ---- 3) Tokenul GitHub: data expirării ----
const zileToken = () => S.tokenExp ? Math.round((Date.parse(S.tokenExp)-Date.parse(aziISO()))/864e5) : null;
function bandaToken(){
  const z = zileToken(); if (z==null || z > 30) return '';
  return `<div class="card pz ${z<=7?'rosu':'galben'}"><div class="pzt">${ic('lacat')}<b>${z<=0?'Tokenul GitHub a expirat':`Tokenul GitHub expiră în ${z} ${z===1?'zi':'zile'}`}</b></div>
    <div class="sub">${z<=0?'Analiza nu mai poate porni din aplicație și datele nu se mai actualizează.':'După expirare, datele nu se mai actualizează.'} Reînnoirea durează un minut.</div>
    <div class="pzb"><button class="btn sm" data-c="${A('tokenFoaie')}">Cum îl reînnoiești</button></div></div>`;
}
function tokenFoaie(){
  foaie(`${capFoaie('lacat','Tokenul GitHub', S.tokenExp?`expiră pe ${esc(ziLunga(S.tokenExp))}${S.tokenEstimat?' (estimat)':''}`:'data expirării nu e cunoscută')}
    <div class="lbl">Reînnoirea, în 3 pași</div>
    <ol class="lst">
      <li>Deschide <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener noreferrer" style="color:var(--acc)">GitHub → Settings → Developer settings → Fine-grained tokens</a>, alege tokenul și apasă <b>Regenerate token</b>. Permisiunile rămân aceleași; alege din nou 1 an.</li>
      <li>Copiază tokenul nou (începe cu <code>github_pat_</code>).</li>
      <li>Lipește-l mai jos, la „Tokenul nou”, și apasă „Salvează și testează”.</li></ol>
    <div class="lbl" style="margin-top:16px">Tokenul nou</div>
    <input id="ft" type="password" autocomplete="off" placeholder="Lipește tokenul nou (github_pat_…)"><button class="btn ghost" data-c="${A('salveaza',true)}">Salvează și testează</button>
    <div class="lbl" style="margin-top:16px">Data expirării</div>
    <div class="sub" style="margin:4px 0 8px">O vezi în lista de tokenuri din GitHub, sub numele tokenului.</div>
    <div style="display:flex;gap:8px;align-items:center"><input id="texp" type="date" value="${esc(S.tokenExp||'')}" style="flex:1;margin:0"><button class="btn sm" style="flex:none;margin:0;padding:0 20px" data-c="${A('setTokenExp')}">Salvează</button></div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`);
}
function setTokenExp(){ const v=$('texp')?.value||''; if (!/^\d{4}-\d\d-\d\d$/.test(v)) { toast('Alege data din calendar.'); return; } S.tokenExp=v; S.tokenEstimat=false; save(); vib(); toast('Data expirării a fost salvată.'); render(); tokenFoaie(); }
const tokenNouSalvat = () => { S.tokenExp = plusZile(aziISO(), 365); S.tokenEstimat = true; save(); };

// ---- 4) Calendarul dividendelor ----
function calendarDiv(){ const d=SNAP?.dividende; if (!d?.peActiune || !d.luni || !M?.calendarDividende) return null; return M.calendarDividende(d.peActiune.map(x=>({symbol:x.symbol, net:x.net ?? x.lei*0.84})), d.luni, aziISO()); }
function calendarDivHTML(){
  const d = SNAP?.dividende; if (!d) return '';
  const c = calendarDiv();
  if (!c) return `<div class="lbl" style="margin:16px 0 4px">Calendarul următoarelor 12 luni</div><div class="sub">Apare după prima analiză cu versiunea 0.30.0 a analizei din GitHub.</div>`;
  const mx = Math.max(...c.luni.map(u=>u.total), 0.01), urm = c.luni.filter(u=>u.total>0).slice(0,3);
  return `<div class="lbl" style="margin:16px 0 8px">Calendarul următoarelor 12 luni</div>
    <div class="dcal" role="img" aria-label="Dividende estimate pe luni">${c.luni.map(u=>`<div class="dcl ${u.total?'':'gol'}"><span class="num">${u.total&&!S.privat?nf(u.total,u.total<10?1:0):''}</span><i style="height:${u.total?Math.max(u.total/mx*100,6):3}%"></i><small>${LUNI_SC[u.luna-1]}</small></div>`).join('')}</div>
    ${urm.length?`<div class="kv num" style="margin-top:12px">${urm.map(u=>`<span>${LUNI_RO[u.luna-1]} ${u.cheie.slice(0,4)} · ${esc(u.plati.map(p=>p.symbol).join(', '))}</span><span class="pos">+${S.privat?'•••':nf(u.total,2)} lei</span>`).join('')}</div>`:'<div class="sub">În următoarele 12 luni nu e nicio plată estimată.</div>'}
    ${c.faraLuna.length?`<div class="sub" style="margin-top:8px">Fără lună cunoscută încă (nicio plată în ultimul an): ${esc(c.faraLuna.map(x=>x.symbol).join(', '))}.</div>`:''}
    <div class="sub" style="margin-top:8px">Lunile vin din plățile primite în ultimul an la Trading 212. Sumele sunt nete, estimate din randamentul de azi.</div>`;
}

// ---- 5) Impozit mai mic: pierderile realizate până la sfârșitul anului ----
function optimizare(){
  const an = String(new Date().getFullYear()), D = SNAP?.raportAnual?._detalii; if (!D || !M?.optimizareImpozit || !SNAP?.pozitii) return null;
  const tr = D.tranzactii.map(t=>({broker:t.b==='E'?'eToro':'Trading 212', data:t.d, symbol:t.s, lei:t.l}));
  const dv = D.dividende.map(x=>({data:x.d, symbol:x.s, lei:x.l}));
  const pierderi = SNAP.pozitii.filter(p=>!p.virtual).flatMap(p=>(p.brokers||[]).filter(b=>b.valueRON>0 && b.costRON>0).map(b=>({symbol:p.symbol, broker:b.broker, lei:+(b.valueRON-b.costRON).toFixed(2)})));
  return { an, ...M.optimizareImpozit(an, tr, dv, pierderi) };
}
function optimizareHTML(){
  const o = optimizare(); if (!o) return '';
  const inainte = o.inainte, sfarsit = `ultima ședință de bursă din ${o.an}`;
  let corp;
  if (!(inainte.net > 0)) corp = `<div class="sub">Nu ai câștig net din vânzări în ${o.an}, deci nu ai ce reduce.</div>`;
  else if (!o.alese.length) corp = `<div class="sub">Ai câștig net din vânzări, dar nicio poziție pe pierdere care să-l compenseze.</div>`;
  else corp = `<div class="kv num"><span>Câștig net din vânzări</span><span>${leiR(inainte.net)} lei</span><span>De plătit acum (impozit și CASS)</span><span>${leiR(inainte.total)} lei</span><span>De plătit după vânzările de mai jos</span><span>${leiR(o.dupa.total)} lei</span></div>
    <div class="lbl" style="margin:12px 0 4px">De vândut până la ${sfarsit}</div>
    <div class="kv num">${o.alese.map(p=>`<span>${esc(p.symbol)} · ${esc(p.broker)}</span><span class="neg">${leiR(p.lei)} lei</span>`).join('')}</div>
    <div class="opt num"><span>Economisești</span><b>${leiR(o.economie)} lei</b></div>
    <ul class="lst"><li><b>De ce merge:</b> pierderea realizată se scade din câștigul anului, deci impozitul se calculează pe mai puțin.</li><li><b>Ce rămâne:</b> dacă vrei să păstrezi compania, o poți cumpăra din nou; câștigul viitor se calculează de la noul preț.</li><li><b>Atenție:</b> pierderea e calculată la prețul și cursul de azi; la eToro cifra e aproximativă. Verifică suma în aplicația brokerului înainte să vinzi.</li></ul>`;
  return `<div class="card" style="margin-top:12px"><div class="pzt">${ic('monede')}<b>Plătește mai puțin impozit pe ${o.an}</b></div>${corp}</div>`;
}
const economieImpozit = () => { const m=new Date().getMonth(), z=new Date().getDate(); if (!(m===11 || (m===10 && z>=15))) return null; const o=optimizare(); return o && o.economie>=20 ? o : null; };

// ---- 6) Rapoartele: luna și anul ----
const lunaCheie = d => d.slice(0,7);
function luniRaport(){ const ev=SNAP?.evolutie; if (!ev?.d?.length) return []; return [...new Set(ev.d.map(lunaCheie))].reverse().slice(0,12); }
function lunaImplicita(){ const l=luniRaport(); if (!l.length) return null; const azi=aziISO(); return new Date().getDate()<=7 && l[1] ? l.find(x=>x<azi.slice(0,7)) || l[0] : l[0]; }
function miscariPozitii(de, pana){
  return (SNAP?.pozitii||[]).filter(p=>!p.virtual && p.serie?.d?.length).map(p=>{ const d=p.serie.d, c=p.serie.c; let i0=-1, i1=-1;
    for (let i=0;i<d.length;i++) { if (d[i]<de) i0=i; if (d[i]<=pana) i1=i; }
    if (i0<0) i0 = d.findIndex(x=>x>=de); if (i0<0 || i1<=i0) return null; return { symbol:p.symbol, pct:(c[i1]/c[i0]-1)*100 }; }).filter(Boolean).sort((a,b)=>b.pct-a.pct);
}
function liniePrint(v){ if (!v||v.length<2) return ''; const lo=Math.min(...v), hi=Math.max(...v), W=600, H=150, X=i=>i/(v.length-1)*W, Y=x=>H-8-(H-16)*((x-lo)/((hi-lo)||1)); const d=v.map((x,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(x).toFixed(1)).join('');
  return `<svg class="rpl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d}L${W} ${H}L0 ${H}Z"/><path class="l" d="${d}"/></svg>`; }
function rpCifre(r){
  const dif = r.vwce!=null ? r.fin - r.vwce : null;
  return `<div class="rpk num">
    <div><span>Valoarea la sfârșit</span><b>${lei(r.fin,0)}</b><small>la început ${lei(r.start,0)}</small></div>
    <div><span>Depus net</span><b>${S.privat?'•••':sg(r.depus,0)} lei</b><small>cumpărări minus vânzări</small></div>
    <div><span>Variație estimată după fluxuri</span><b class="${cls(r.castig)}">${S.privat?'•••':sg(r.castig,0)} lei</b><small>${r.rand!=null?sg(r.rand,1)+'% estimat în perioada afișată':''}</small></div>
    <div><span>Față de ${RP()} · simulare</span><b class="${cls(dif)}">${dif==null?'–':(S.privat?'•••':sg(dif,0))+' lei'}</b><small>din fluxurile reconstituite</small></div></div>`;
}
const notaRaportPerioada = 'Evoluție reconstituită din istoricul disponibil al pozițiilor, tranzacțiilor și cotațiilor. Sumele și procentele de performanță sunt estimări.';
function raportLuna(cheie){
  cheie = cheie || lunaImplicita(); if (cheie && !/^\d{4}-(0[1-9]|1[0-2])$/.test(cheie)) return; const ev = SNAP?.evolutie;
  if (!cheie || !M?.raportPerioada) { foaie(`${capFoaie('raport','Raportul lunii','')}<div class="sub">Raportul apare după prima analiză cu evoluția conturilor.</div><button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`); return; }
  const [an, l] = cheie.split('-').map(Number), de = `${cheie}-01`, pana = `${cheie}-31`, r = M.raportPerioada(ev, de, pana);
  const D = SNAP.raportAnual?._detalii, div = (D?.dividende||[]).filter(x=>x.d.startsWith(cheie)), van = (D?.tranzactii||[]).filter(x=>x.d.startsWith(cheie));
  const tr = (SEC()?.activitate||[]).filter(x=>x.data?.startsWith(cheie)), mis = miscariPozitii(de, pana), imp = SNAP.raportAnual?.[String(an)];
  const titlu = `${LUNI_RO[l-1]} ${an}`.replace(/^./, c=>c.toUpperCase());
  foaie(`<div class="raportp">
    <div class="rph"><div><div class="lbl">Raportul lunii</div><h2 class="fd">${titlu}</h2><div class="sub">Analist · ${esc(ziLunga(aziISO()))}${r&&r.pana<aziISO().slice(0,7)+'-01'?'':' · luna în curs'}</div></div>${LOGO('rplogo',1)}</div>
    <div class="chips noprint" style="margin:12px 0">${luniRaport().map(k=>`<button class="${k===cheie?'on':''}" data-c="${A('raportLuna',k)}">${LUNI_SC[+k.slice(5)-1]} ${k.slice(2,4)}</button>`).join('')}</div>
    ${r?`<div class="sub">${notaRaportPerioada}</div>${rpCifre(r)}${liniePrint(r.peZi.v)}`:'<div class="sub">Nu sunt date pentru luna aceasta.</div>'}
    ${mis.length?`<div class="rps"><h3>Cum s-au mișcat acțiunile</h3><div class="rpm num">${[...mis.slice(0,3), ...mis.slice(-3).reverse()].filter((x,i,a)=>a.findIndex(y=>y.symbol===x.symbol)===i).map(x=>`<span><b>${esc(x.symbol)}</b><i class="${cls(x.pct)}">${sg(x.pct,1)}%</i></span>`).join('')}</div></div>`:''}
    ${tr.length?`<div class="rps"><h3>Tranzacții</h3><div class="kv num">${tr.map(x=>`<span>${esc(ziRo(x.data,false))} · ${esc(TIP_TR[x.tip]||x.tip)} ${esc(x.symbol||'')}</span><span>${x.lei!=null?lei(x.lei,0):x.usd!=null?(S.privat?'•••':'$'+nf(x.usd,0)):''}</span>`).join('')}</div></div>`:''}
    <div class="rps"><h3>Bani primiți și impozit</h3><div class="kv num">
      <span>Dividende încasate</span><span>${div.length?leiR(div.reduce((a,x)=>a+x.l,0))+' lei':'0 lei'}</span>
      <span>Câștig din vânzări</span><span>${van.length?(S.privat?'•••':sg(van.reduce((a,x)=>a+(x.l||0),0),2))+' lei':'nicio vânzare'}</span>
      ${imp?`<span>Impozit și CASS pe ${an}, până acum</span><span>${leiR(imp.total)} lei</span>`:''}</div></div>
    <div class="rpf sub">Valorile sunt la prețurile de închidere și cursul BNR. Semnalele vin din reguli și statistici, nu din predicții. Nu e consultanță financiară.</div>
    <div class="noprint" style="display:flex;gap:8px;margin-top:16px"><button class="btn" style="flex:1;margin:0" data-c="${A('tiparesteRaport')}">Salvează PDF</button><button class="btn ghost" style="flex:1;margin:0" data-c="${A('closeSheet')}">Închide</button></div></div>`);
}
function raportAnFoaie(an){
  an = String(an || (new Date().getMonth()===0 ? new Date().getFullYear()-1 : new Date().getFullYear())); if (!/^\d{4}$/.test(an)) return;
  const ev = SNAP?.evolutie, r = M?.raportPerioada ? M.raportPerioada(ev, `${an}-01-01`, `${an}-12-31`) : null;
  if (!r) { foaie(`${capFoaie('stea','Anul tău în bursă','')}<div class="sub">Raportul apare după prima analiză cu evoluția conturilor.</div><button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`); return; }
  const luni = Array.from({length:12},(_,i)=>{ const k=`${an}-${String(i+1).padStart(2,'0')}`, x=M.raportPerioada(ev, k+'-01', k+'-31'); return { i, x }; });
  const cu = luni.filter(u=>u.x?.rand!=null), mx = Math.max(...cu.map(u=>Math.abs(u.x.rand)), 1);
  const best = [...cu].sort((a,b)=>b.x.rand-a.x.rand)[0], worst = [...cu].sort((a,b)=>a.x.rand-b.x.rand)[0], poz = cu.filter(u=>u.x.rand>0).length;
  const mis = miscariPozitii(`${an}-01-01`, `${an}-12-31`), imp = SNAP.raportAnual?.[an], D = SNAP.raportAnual?._detalii, div = (D?.dividende||[]).filter(x=>x.d.startsWith(an));
  const incomplet = r.de > `${an}-01-15`;
  foaie(`<div class="raportp">
    <div class="rph"><div><div class="lbl">Anul tău în bursă</div><h2 class="fd">${an}</h2><div class="sub">Analist · ${incomplet?`de la ${esc(ziLunga(r.de))}, de când există date`:'tot anul'}${r.pana<aziISO()&&an<String(new Date().getFullYear())?'':' · până azi'}</div></div>${LOGO('rplogo',1)}</div>
    <div class="sub">${notaRaportPerioada}</div>${rpCifre(r)}${liniePrint(r.peZi.v)}
    <div class="rps"><h3>Luna cu luna</h3><div class="rpb" role="img" aria-label="Randamentul pe fiecare lună">${luni.map(u=>`<div class="${u.x?.rand==null?'gol':u.x.rand>=0?'up':'down'}"><span class="num">${u.x?.rand==null?'':(u.x.rand<0?'−':'')+nf(Math.abs(u.x.rand),Math.abs(u.x.rand)<10?1:0)}</span><em><i style="height:${u.x?.rand==null?0:Math.max(Math.abs(u.x.rand)/mx*100,4)}%"></i></em><small>${LUNI_SC[u.i]}</small></div>`).join('')}</div>
      ${cu.length?`<div class="sub" style="margin-top:8px">${poz} din ${cu.length} luni pe plus. Cea mai bună: ${LUNI_RO[best.i]} (${sg(best.x.rand,1)}%). Cea mai slabă: ${LUNI_RO[worst.i]} (${sg(worst.x.rand,1)}%).</div>`:''}</div>
    ${mis.length?`<div class="rps"><h3>Acțiunile anului</h3><div class="rpm num">${[...mis.slice(0,3), ...mis.slice(-3).reverse()].filter((x,i,a)=>a.findIndex(y=>y.symbol===x.symbol)===i).map(x=>`<span><b>${esc(x.symbol)}</b><i class="${cls(x.pct)}">${sg(x.pct,1)}%</i></span>`).join('')}</div></div>`:''}
    <div class="rps"><h3>Dividende și impozit</h3><div class="kv num">
      <span>Dividende încasate</span><span>${leiR(div.reduce((a,x)=>a+x.l,0))} lei</span>
      ${imp?`<span>Câștig net din vânzări</span><span>${S.privat?'•••':sg(imp.net,2)} lei</span><span>Impozit și CASS (Declarația Unică)</span><span>${leiR(imp.total)} lei</span><span>Termen de depunere</span><span>25 mai ${+an+1}</span>`:''}</div></div>
    <div class="rpf sub">Valorile sunt la prețurile de închidere și cursul BNR. Semnalele vin din reguli și statistici, nu din predicții. Nu e consultanță financiară.</div>
    <div class="noprint" style="display:flex;gap:8px;margin-top:16px"><button class="btn" style="flex:1;margin:0" data-c="${A('tiparesteRaport')}">Salvează PDF</button><button class="btn ghost" style="flex:1;margin:0" data-c="${A('closeSheet')}">Închide</button></div></div>`);
}
function tiparesteRaport(){ document.documentElement.classList.add('tiparesc'); const gata=()=>{ document.documentElement.classList.remove('tiparesc'); removeEventListener('afterprint', gata); }; addEventListener('afterprint', gata); setTimeout(()=>{ try { print(); } catch(e) { gata(); toast('Telefonul nu permite salvarea ca PDF de aici.'); } }, 60); }
function rapoarteHTML(){
  const l = lunaImplicita(), an = new Date().getMonth()===0 ? new Date().getFullYear()-1 : new Date().getFullYear();
  return `<div class="sec"><h2>Rapoarte</h2><span class="sub">de păstrat, ca PDF</span></div><div class="agrid">
    <button class="card lz atile" style="--k:var(--acc)" data-c="${A('raportLuna')}"><span class="tic">${ic('raport')}</span><span class="atx"><small class="lbl">Lunar</small><b>Raportul lunii</b><small class="sub">${l?esc(LUNI_RO[+l.slice(5)-1]+' '+l.slice(0,4)):'apare după prima analiză'}</small></span></button>
    <button class="card lz atile" style="--k:var(--opor)" data-c="${A('raportAnFoaie')}"><span class="tic">${ic('stea')}</span><span class="atx"><small class="lbl">Anual</small><b>Anul tău în bursă</b><small class="sub">${an}</small></span></button></div>`;
}

// ---- 7) Modul începător și turul ghidat ----
const incepator = () => !!S.incepator;
const indiciu = t => incepator() ? `<div class="inc">${ic('bec')}<span>${t}</span></div>` : '';
function setIncepator(v){ S.incepator = !!v; save(); vib(); redesenLin(render); refaFoaie();
  if (S.incepator && !S.turVazut) { render.tur = true; closeSheet(); tur.t = setTimeout(()=>tur(0), 700); } }
const TUR = [
  ['.hcard .hero', 'Valoarea ta', 'Cât valorează acum tot ce ai, cât ai câștigat și cum te descurci față de reperul tău (la început, ETF-ul global VWCE).'],
  ['.list2 > :first-child', 'Pozițiile tale', 'Fiecare acțiune are o etichetă colorată: ce faci cu ea luna aceasta. Atinge o poziție ca să vezi de ce.'],
  ['nav button[data-v="plan"]', 'Plan', 'Ce cumperi luna aceasta, cu sume exacte și la ce broker.'],
  ['nav button[data-v="analiza"]', 'Analiză', 'Riscul, costurile, dividendele, impozitul și rapoartele lunare.'],
  ['nav button[data-v="noutati"]', 'Noutăți', 'Tot ce a văzut analistul: ocazii, mișcări mari, semnale noi, raportul de dimineață. Cifra roșie îți spune câte sunt noi.'],
  ['nav button[data-v="invata"]', 'Învață', 'Lecții de două minute, legate de portofoliul tău.'],
  ['#bset', 'Setări', 'Conexiunile, siguranța și modul începător, pe care îl poți opri oricând.'] ];
// Turul nu blochează aplicația: fundalul lasă atingerile să treacă, iar o atingere în afara casetei închide turul.
document.addEventListener('pointerdown', e => { const t=$('tur'); if (t && !e.target.closest('.turb')) { t.remove(); S.turVazut = true; save(); } }, true);
function reiaTur(){ closeSheet(); go('azi'); render.tur = true; clearTimeout(tur.t); tur.t = setTimeout(()=>tur(0), 500); }
function optimizareFoaie(){ foaie(`${capFoaie('monede','Impozit mai mic','pierderile realizate până la sfârșitul anului')}${optimizareHTML().replace('class="card" style="margin-top:12px"','class="card"')}<button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`); }
function tur(i){
  render.tur = true; clearTimeout(tur.t);
  const vechi = $('tur'); if (vechi) vechi.remove();
  if (i==null || i<0 || i>=TUR.length) { S.turVazut = true; save(); return; }
  if (VIEW!=='azi') { go('azi'); tur.t = setTimeout(()=>tur(i), 500); return; }
  const [sel, t, x] = TUR[i], el = document.querySelector(sel);
  if (!el) { tur(i+1); return; }
  if (!el.closest('nav,header')) el.scrollIntoView({block:'center'});
  setTimeout(()=>{
    const r = el.getBoundingClientRect(), jos = r.top < innerHeight/2, pad = 8;
    const d = document.createElement('div'); d.id='tur'; d.setAttribute('role','dialog'); d.setAttribute('aria-label','Turul aplicației');
    d.innerHTML = `<div class="turh" style="left:${r.left-pad}px;top:${r.top-pad}px;width:${r.width+pad*2}px;height:${r.height+pad*2}px"></div>
      <div class="turb"><div class="lbl">${i+1} din ${TUR.length}</div><b>${t}</b><p>${x}</p>
        <div class="turn"><button class="btn ghost sm" data-c="${A('tur',null)}">Închide turul</button>${i?`<button class="btn ghost sm" data-c="${A('tur',i-1)}">Înapoi</button>`:''}<button class="btn sm" data-c="${A('tur',i+1<TUR.length?i+1:null)}">${i+1<TUR.length?'Înainte':'Gata'}</button></div></div>`;
    document.body.appendChild(d);
    // caseta stă sub sau deasupra elementului, fără să acopere bara de jos (atingerile pe ea trebuie să ajungă la aplicație)
    const b = d.querySelector('.turb'), hb = b.offsetHeight, nav = document.querySelector('nav')?.getBoundingClientRect().top ?? innerHeight;
    const sub = Math.min(r.bottom+16, nav-hb-8), peste = r.top-hb-16;
    b.style.top = Math.max(16, jos || peste < 16 ? sub : peste) + 'px';
    b.querySelector('.turn .btn:last-child')?.focus({preventScroll:true});
  }, el.closest('nav,header') ? 0 : 350);
}

// ---- 8) Verificarea pornirii ----
async function verificaPornire(){
  const rand = (st, t, x) => `<div class="vp ${st}"><span class="vpi">${st==='ok'?'✓':st==='nu'?'✗':'!'}</span><div><b>${t}</b><div class="sub">${x}</div></div></div>`;
  foaie(`${capFoaie('scut','Verificarea pornirii','token, repo, analiză, conexiuni, chei')}<div id="vpr"><div class="sub" style="padding:16px 0">Se verifică tokenul, repo-ul, programarea analizei și conexiunile…</div></div><button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`);
  const R = [];
  let repo = null;
  try { repo = await gh(''); const zt = zileToken(); R.push(rand(zt!=null&&zt<=30?'atentie':'ok','Tokenul GitHub', zileToken()==null?'Funcționează. Data expirării nu e cunoscută: adaug-o la Setări → Avansat → Tokenul GitHub.':zileToken()>30?`Funcționează. Expiră pe ${esc(ziLunga(S.tokenExp))}${S.tokenEstimat?' (estimat)':''}.`:`Funcționează, dar expiră în ${Math.max(zileToken(),0)} zile. Reînnoiește-l.`)); }
  catch(e) { R.push(rand('nu','Tokenul GitHub', `${esc(e.message)} Schimbă-l la Setări → Avansat → Tokenul GitHub.`)); }
  if (repo) R.push(repo.private ? rand('ok','Repo-ul e privat', esc(S.repo)) : rand('nu','Repo-ul e public', 'Fă-l privat: în repo, Settings → General → Danger Zone → Change visibility.'));
  try { const w = await gh('/actions/workflows/analiza.yml');
    R.push(w?.state==='active' ? rand('ok','Analiza programată','Rulează singură în fiecare seară de lucru și din oră în oră în timpul bursei.') : rand(S.kill?'atentie':'nu','Analiza programată e oprită', S.kill?'E oprirea de urgență. Repornește-o din Setări după ce urmezi pașii.':'În repo: Actions → Analiza → Enable workflow.')); }
  catch(e) { R.push(rand('nu','Analiza programată', 'Nu găsesc fișierul .github/workflows/analiza.yml în repo. Urcă-l din kitul de pornire.')); }
  try { const j = await gh('/actions/workflows/analiza.yml/runs?per_page=1'), u = j?.workflow_runs?.[0];
    if (!u) R.push(rand('atentie','Ultima rulare','Încă nu a rulat. Apasă „Rulează analiza”.'));
    else { const z=(Date.now()-Date.parse(u.created_at))/864e5; R.push(u.conclusion==='success' && z<4 ? rand('ok','Ultima rulare', `Reușită, ${esc(cand(u.created_at))}.`) : u.conclusion==='failure' ? rand('nu','Ultima rulare a eșuat', 'În repo, la Actions, rularea cu X roșu arată eroarea.') : rand('atentie','Ultima rulare', `${u.status==='completed'?'Terminată':'În curs'}, ${esc(cand(u.created_at))}.`)); } }
  catch(e) { R.push(rand('atentie','Ultima rulare','Nu s-a putut citi.')); }
  { const [st, txt] = starePush(); R.push(rand(st==='ok'?'ok':'atentie', 'Notificări pe telefon', st==='ok' ? `${txt}.` : `${txt}. Le pornești din Setări → Notificări.`)); }
  await versiuneSite(true);
  R.push(analizaVeche() || analizaNoua() ? rand('atentie','Versiunea analizei', `Repo-ul are ${esc(SNAP.versiune)}; ${analizaVeche()?`aplicația are nevoie de ${MIN_ANALIZA}`:`pe site e ${esc(VSITE.versiune)}`}. Pe Acasă: „Actualizează analiza”.`) : SNAP?.versiune ? rand('ok','Versiunea analizei', esc(SNAP.versiune)) : rand('atentie','Versiunea analizei','Apare după prima analiză.'));
  { const d = SNAP?.costEtoroDiag; if (d?.pozitii) R.push(d.laCumparare===d.pozitii ? rand('ok','Cost eToro în lei', `La cursul BNR din ziua cumpărării, ${d.pozitii} din ${d.pozitii} poziții.`) : rand('atentie','Cost eToro în lei', `${d.pozitii-d.laCumparare} din ${d.pozitii} poziții au costul la cursul de azi.${d.faraData?.length?` Fără data cumpărării: ${esc(d.faraData.join(', '))}.`:''}${d.faraCurs?.length?` Fără curs BNR: ${esc(d.faraCurs.join(', '))}.`:''}${d.aniLipsa?.length?` Arhiva BNR ${esc(d.aniLipsa.map(x=>x.an+': '+x.motiv).join('; '))}.`:''}`)); }
  if (SNAP?.bunSimt) R.push(SNAP.bunSimt.length ? rand('atentie','Verificările cifrelor', `${SNAP.bunSimt.length} de verificat: ${esc(SNAP.bunSimt.map(x=>x.text).join(' '))}`) : rand('ok','Verificările cifrelor','Valorile, costurile, cursurile și ponderile se leagă.'));
  if (SNAP?.tacute) R.push(SNAP.tacute.length ? rand('atentie','Erori ocolite', esc(SNAP.tacute.map(x=>`${x.loc}${x.n>1?` (×${x.n})`:''}: ${x.motiv}${x.mod?` · ${x.mod}`:''}`).join('; ')) + '. Analiza a mers mai departe fără ele.') : rand('ok','Erori ocolite','Niciuna la ultima analiză.'));
  if (live()) { const a = await verificaAmprente(true).catch(e=>({eroare:e.message||String(e)})); R.push(randAmprente(a, rand)); }
  R.push(SNAP ? rand('ok','Cheia de date','Datele din GitHub se decriptează corect.') : rand('atentie','Cheia de date','Încă nu există date de decriptat.'));
  const cx = STARE?.conexiuni || SNAP?.conexiuni || {};
  for (const [k,t] of Object.entries(NUMEC)) { const c = cx[k]; if (!c || k==='seif' || k==='push' || c.stare==='optional') continue; R.push(rand(c.stare==='ok'?'ok':c.stare==='eroare'?'nu':'atentie', t, esc(c.mesaj||''))); }
  const s = SEC();
  R.push(s?.etoroScrie===false ? rand('ok','Cheia eToro','Doar citire.') : s?.etoroScrie ? rand('nu','Cheia eToro poate tranzacționa','Generează una nouă doar cu „Read” și șterge-o pe cea veche.') : rand('atentie','Cheia eToro','Drepturile nu s-au putut verifica automat.'));
  R.push(S.t212Citire ? rand('ok','Cheia Trading 212',`Verificată de tine: fără „Orders execute”.`) : rand('atentie','Cheia Trading 212','Confirmă la Setări → Avansat → Paza tranzacțiilor că nu are „Orders execute”.'));
  R.push(s?.garda ? rand('ok','Paza tranzacțiilor','Activă.') : rand('atentie','Paza tranzacțiilor','Apare după prima analiză nouă.'));
  const nu = R.filter(x=>x.includes('class="vp nu"')).length, at = R.filter(x=>x.includes('class="vp atentie"')).length;
  const el = $('vpr'); if (!el) return;
  el.innerHTML = `<div class="vps ${nu?'nu':at?'atentie':'ok'}"><b>${nu?`${nu} ${nu===1?'problemă':'probleme'} de reparat`:at?`Merge. ${at} ${at===1?'lucru':'lucruri'} de verificat`:'Totul e în regulă'}</b></div>${R.join('')}`;
}

// ---- 9) Exportul datelor ----
function exportFoaie(){
  foaie(`${capFoaie('descarca','Exportă datele','pentru arhivă sau pentru contabil')}
    <div class="al" style="margin:0 0 12px">Fișierele nu sunt criptate. Păstrează-le într-un loc sigur. Tokenul, cheile și parola nu sunt incluse niciodată.</div>
    <div class="card grp">
      <button class="it" data-c="${A('exporta','tot')}"><span class="ib2">${ic('descarca')}</span><span class="tx"><b>Tot, într-un fișier</b><small>JSON: portofoliul, istoricul, profilul, jurnalul</small></span><span class="ch">${ic('chev')}</span></button>
      <button class="it" data-c="${A('exporta','pozitii')}"><span class="ib2">${ic('lista')}</span><span class="tx"><b>Pozițiile</b><small>CSV, pe broker: cantitate, valoare, cost, câștig</small></span><span class="ch">${ic('chev')}</span></button>
      <button class="it" data-c="${A('exporta','evolutie')}"><span class="ib2">${ic('puls')}</span><span class="tx"><b>Evoluția valorii</b><small>CSV, zi cu zi, pe conturi</small></span><span class="ch">${ic('chev')}</span></button>
      <button class="it" data-c="${A('exporta','tranzactii')}"><span class="ib2">${ic('raport')}</span><span class="tx"><b>Vânzări și dividende</b><small>CSV, pentru Declarația Unică</small></span><span class="ch">${ic('chev')}</span></button>
      <button class="it" data-c="${A('exporta','jurnal')}"><span class="ib2">${ic('carte')}</span><span class="tx"><b>Jurnalul deciziilor</b><small>CSV, notele și tranzacțiile tale</small></span><span class="ch">${ic('chev')}</span></button></div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`);
}
function exporta(tip){
  if (!SNAP) { toast('Nu sunt date de exportat încă.'); return; }
  const z = aziISO();
  if (tip==='tot') {
    const pastreaza = ['repo','suma','tema','cont','sort','privat','fx','incepator','perioada','tokenExp','cronExp','t212Metoda','luniFacute','citite','quiz','pushTipuri','pushDiscret'];
    const o = { aplicatie:'Analist', versiuneAplicatie:APP_VER, versiuneAnaliza:SNAP.versiune||null, exportat:new Date().toISOString(), portofoliu:SNAP, istoric:IST||[], profil:V?.profil||null,
      jurnal:jurnalTot_(), setari:Object.fromEntries(pastreaza.filter(k=>S[k]!==undefined).map(k=>[k,S[k]])) };
    descarca(`analist-date-${z}.json`, JSON.stringify(o, null, 1), 'application/json');
  } else if (tip==='pozitii') {
    const r=[['simbol','nume','broker','cantitate','valoare lei','cost lei','castig lei','castig %','pondere %','semnal']];
    for (const p of SNAP.pozitii.filter(p=>!p.virtual)) for (const b of p.brokers||[]) r.push([p.symbol,p.name||'',b.broker,numCsv(b.qty),numCsv(b.valueRON),numCsv(b.costRON),numCsv(b.valueRON-b.costRON),numCsv(b.costRON?(b.valueRON/b.costRON-1)*100:null),numCsv(p.pondere),p.eticheta||'']);
    descarca(`analist-pozitii-${z}.csv`, csvText(r), 'text/csv;charset=utf-8');
  } else if (tip==='evolutie') {
    const e=SNAP.evolutie; if (!e?.d?.length) { toast('Evoluția apare după prima analiză nouă.'); return; }
    const k=Object.keys(e.cont), r=[['data',...k,'total']];
    e.d.forEach((d,i)=>r.push([d,...k.map(c=>numCsv(e.cont[c].v[i])), numCsv(k.reduce((a,c)=>a+(e.cont[c].v[i]||0),0))]));
    descarca(`analist-evolutie-${z}.csv`, csvText(r), 'text/csv;charset=utf-8');
  } else if (tip==='tranzactii') {
    const D=SNAP.raportAnual?._detalii; if (!D) { toast('Apar după prima analiză cu istoricul vânzărilor.'); return; }
    const r=[['tip','broker','data','simbol','lei'], ...D.tranzactii.map(t=>['vanzare',t.b==='E'?'eToro':'Trading 212',t.d,t.s,numCsv(t.l)]), ...D.dividende.map(x=>['dividend','Trading 212',x.d,x.s,numCsv(x.l)])];
    descarca(`analist-vanzari-dividende-${z}.csv`, csvText(r), 'text/csv;charset=utf-8');
  } else if (tip==='jurnal') {
    const r=[['data','simbol','actiune','nota','pret']]; for (const j of jurnalTot_()) r.push([j.data||'',j.symbol||'',ACT[j.actiune]||j.actiune||'',j.nota||'',numCsv(j.pret)]);
    descarca(`analist-jurnal-${z}.csv`, csvText(r), 'text/csv;charset=utf-8');
  } else return;
  vib(); toast('Fișierul a fost descărcat.');
}
// ===================== v0.32: notificările analistului, direct pe telefon =====================
// Telefonul se abonează la Web Push cu cheia publică a analizei (din stare.json). Abonamentul pleacă la analiza din GitHub
// criptat cu DATA_KEY, prin profil. Mesajele vin criptate cap-coadă: serviciul de livrare (Google) nu le poate citi.
// Pe telefon, în localStorage, stau doar preferințele (ce tipuri vrei, discret sau nu), nu și adresa abonamentului.
const TIPURI_PUSH = [
  ['ocazii', 'Ocazii de cumpărare', 'o acțiune din plan sau de pe lista ta e la reducere azi'],
  ['miscari', 'Mișcări mari', 'o poziție sau tot portofoliul se mișcă mult azi'],
  ['semnale', 'Semnale noi', 'Verifică acțiunea, Reechilibrează, oportunitate'],
  ['alerte', 'Alertele tale de preț', 'prețul a trecut pragul pe care l-ai setat'],
  ['raport', 'Raportul de dimineață', 'când e gata, în zilele de bursă'],
  ['rezumat', 'Rezumatul zilei', 'seara, după închidere, fără sunet'],
  ['plan', 'Planul lunii', 'la începutul fiecărei luni'],
  ['rezultate', 'Rezultate trimestriale', 'cu două zile înainte, pentru pozițiile tale'] ];
const pushCheie = () => STARE?.push?.cheie || SNAP?.push?.cheie || null;
// Ce răspunde browserul despre notificări: ajută la depanare (fără date personale).
async function diagNotificari(){
  const el = () => $('pdiag'), r = [];
  const t = async f => { try { return String(await f()); } catch(e) { return 'eroare: ' + (e.name || e.message); } };
  r.push(['Notification.permission', await t(() => window.Notification ? Notification.permission : 'lipsește')]);
  r.push(['permissions.query', await t(async () => (await navigator.permissions.query({ name: 'notifications' })).state)]);
  r.push(['push permissionState', await t(async () => { const g = await navigator.serviceWorker?.getRegistration(); return g ? await g.pushManager.permissionState({ userVisibleOnly: true }) : 'fără service worker'; })]);
  r.push(['abonament push', await t(async () => { const g = await navigator.serviceWorker?.getRegistration(); return (await g?.pushManager.getSubscription()) ? 'da' : 'nu'; })]);
  r.push(['deschis din', document.referrer || '(gol)']);
  r.push(['aplicația Android', nativ() ? 'înregistrată' : 'nu (sursa ultimei porniri: ' + (localStorage.getItem('analist_nativ_sursa') || '–') + ')']);
  r.push(['notificări directe', pushNativ() ? 'active' : 'oprite']);
  r.push(['mod afișare', matchMedia('(display-mode: standalone)').matches ? 'standalone' : matchMedia('(display-mode: fullscreen)').matches ? 'fullscreen' : 'browser']);
  r.push(['Chrome', (navigator.userAgent.match(/Chrome\/([\d.]+)/) || [])[1] || '?']);
  r.push(['service worker activ', navigator.serviceWorker?.controller ? 'da' : 'nu']);
  if (el()) el().innerHTML = r.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('');
}
const pushSuport = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushPerm = () => pushSuport() ? Notification.permission : 'nesuportat';
const pushTipuri = () => Object.fromEntries(TIPURI_PUSH.map(([k]) => [k, S.pushTipuri?.[k] !== false]));
const pushNativ = () => typeof S.pushNativ === 'string' && S.pushNativ.length > 80;
const pushActiv = () => (!!S.pushActiv && pushPerm() === 'granted') || pushNativ();
const u8b64u = s => { const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function abonamentTelefon(creeaza){
  const reg = await navigator.serviceWorker.ready, cheie = u8b64u(pushCheie());
  let sub = await reg.pushManager.getSubscription();
  // abonament făcut cu altă cheie (altă DATA_KEY): îl refacem
  if (sub && sub.options?.applicationServerKey) { const k = new Uint8Array(sub.options.applicationServerKey); if (k.length !== cheie.length || k.some((x, i) => x !== cheie[i])) { await sub.unsubscribe(); sub = null; } }
  if (!sub && creeaza) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cheie });
  return sub;
}
async function trimitePushProfil(push, mod){
  if (!DK) { toast('Deblochează aplicația întâi.'); return false; }
  try { await gh('/actions/workflows/analiza.yml/dispatches', { method:'POST', body: JSON.stringify({ ref:'main', inputs:{ mod, profil: await encInput('profil', { push }) } }) }); return true; }
  catch(e) { toast(/422/.test(e.message) ? 'Actualizează întâi analiza din GitHub (fișierele din banda de pe Acasă).' : 'Nu am putut trimite la GitHub. Verifică internetul și reîncearcă.'); return false; }
}
let PUSH_OCUPAT = false;
async function activeazaPush(){
  if (doarCitire()) return;
  if (PUSH_OCUPAT) return;
  if (!pushSuport()) { toast('Browserul acesta nu primește notificări. Deschide Analist din Chrome sau din aplicația instalată.'); return; }
  if (!pushCheie()) { toast('Notificările pornesc după prima analiză cu versiunea nouă. Urcă fișierele din banda de pe Acasă.'); return; }
  PUSH_OCUPAT = true; vib();
  try {
    const p = await Notification.requestPermission();
    if (p !== 'granted') { toast(p === 'denied' ? 'Notificările sunt blocate pentru Analist. Le pornești din setările telefonului: Aplicații → Chrome (sau Analist) → Notificări.' : 'N-ai permis notificările.'); return; }
    const sub = await abonamentTelefon(true), j = sub.toJSON();
    if (await trimitePushProfil({ sub: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, discret: !!S.pushDiscret, tipuri: pushTipuri() }, 'pushtest')) {
      S.pushActiv = true; S.pushAmanat = null; S.pushSalvat = true; save(); toast('Gata. În cel mult un minut primești o notificare de test.');
    }
  } catch(e) { toast('Nu am putut activa notificările pe acest telefon. Reîncearcă.'); }
  finally { PUSH_OCUPAT = false; render(); if ($('sheet').classList.contains('on') && $('sheet').querySelector('.pushf')) notificariFoaie(); }
}
// Notificările direct din aplicația Android: telefonul trimite analizei tokenul și cheia publică, apoi primește un test.
async function activeazaNativ(){
  const n = nativ(); if (!n || doarCitire() || PUSH_OCUPAT) return; PUSH_OCUPAT = true; vib();
  try { if (await trimitePushProfil({ tel: n, discret: !!S.pushDiscret, tipuri: pushTipuri() }, 'pushtest')) {
      S.pushNativ = n.k; S.pushNativT = n.t; S.pushAmanat = null; S.pushSalvat = true; save(); toast('Gata. În cel mult un minut primești o notificare de test, direct din aplicație.'); } }
  finally { PUSH_OCUPAT = false; render(); if ($('sheet').classList.contains('on') && $('sheet').querySelector('.pushf')) notificariFoaie(); }
}
async function testPush(){
  if (PUSH_OCUPAT || !pushActiv()) return;
  if (pushNativ()) { PUSH_OCUPAT = true; vib(); try { const n = nativ() || { t: S.pushNativT, k: S.pushNativ };
      if (await trimitePushProfil({ tel: n }, 'pushtest')) toast('Trimis. Notificarea ajunge în cel mult un minut, direct din aplicație.'); } finally { PUSH_OCUPAT = false; } return; }
  PUSH_OCUPAT = true; vib();
  try { const sub = await abonamentTelefon(false); if (!sub) { S.pushActiv = false; save(); toast('Abonamentul a expirat. Activează din nou.'); return; }
    const j = sub.toJSON();
    if (await trimitePushProfil({ sub: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } }, 'pushtest')) toast('Trimis. Notificarea ajunge în cel mult un minut.');
  } catch(e) { toast('Nu am putut trimite testul.'); }
  finally { PUSH_OCUPAT = false; }
}
async function opresteNotificari(){
  if (PUSH_OCUPAT) return; PUSH_OCUPAT = true; vib();
  try { const sub = pushSuport() ? await abonamentTelefon(false).catch(() => null) : null, ep = sub?.endpoint;
    if (sub) await sub.unsubscribe().catch(() => {});
    if (ep || pushNativ()) await trimitePushProfil({ ...(ep ? { scoate: ep } : {}), ...(pushNativ() ? { scoateTel: S.pushNativ } : {}) }, 'profil');
    S.pushActiv = false; S.pushNativ = null; S.pushNativT = null; save(); toast('Notificările sunt oprite pe acest telefon.');
  } finally { PUSH_OCUPAT = false; render(); if ($('sheet').classList.contains('on')) notificariFoaie(); }
}
function comutaTipPush(k){ if (!TIPURI_PUSH.some(([x]) => x === k)) return; S.pushTipuri = { ...pushTipuri(), [k]: !pushTipuri()[k] }; S.pushSalvat = false; save(); vib(); notificariFoaie(); }
function comutaDiscret(){ S.pushDiscret = !S.pushDiscret; S.pushSalvat = false; save(); vib(); notificariFoaie(); }
async function salveazaPreferintePush(){
  if (PUSH_OCUPAT) return; PUSH_OCUPAT = true;
  try { if (await trimitePushProfil({ discret: !!S.pushDiscret, tipuri: pushTipuri() }, 'profil')) { S.pushSalvat = true; save(); vib(); toast('Preferințele au fost trimise analizei.'); } }
  finally { PUSH_OCUPAT = false; notificariFoaie(); }
}
// La deschidere, o dată pe sesiune: dacă notificările sunt active, dar abonamentul s-a pierdut (telefonul l-a anulat,
// analiza l-a scos sau s-a schimbat cheia), ne reabonăm singuri și îl trimitem analizei. Fără întrebări, fără test.
let PUSH_VERIFICAT = false;
async function verificaAbonament(){
  if (PUSH_VERIFICAT || !pushActiv() || !pushCheie() || !DK) return; PUSH_VERIFICAT = true;
  // aplicația Android și-a schimbat tokenul (Google îl reînnoiește din când în când): îl trimitem analizei
  const n = nativ(); if (pushNativ() && n && (n.t !== S.pushNativT || n.k !== S.pushNativ)) {
    if (await trimitePushProfil({ tel: n, ...(n.k !== S.pushNativ ? { scoateTel: S.pushNativ } : {}) }, 'profil')) { S.pushNativ = n.k; S.pushNativT = n.t; save(); } }
  if (pushNativ() && !(S.pushActiv && pushPerm() === 'granted')) return;
  try {
    let sub = await abonamentTelefon(false), nou = false;
    if (!sub) { sub = await abonamentTelefon(true); nou = true; }
    if (nou || STARE?.push?.abonati === 0) { const j = sub.toJSON(); await trimitePushProfil({ sub: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } }, 'profil'); }
  } catch(e) {}
}
function amanaPush(){ S.pushAmanat = aziISO(); save(); vib(); render(); }
// Banda de pe Acasă: o dată, apoi peste 14 zile dacă ai zis „Mai târziu”.
function bandaPush(){
  if (ePCcitire() || pushActiv() || !pushCheie() || (!nativ() && (!pushSuport() || pushPerm() === 'denied'))) return '';
  if (S.pushAmanat && (Date.parse(aziISO()) - Date.parse(S.pushAmanat)) / 864e5 < 14) return '';
  return `<div class="card pz"><div class="pzt">${ic('bec')}<b>Lasă analistul să te anunțe</b></div>
    <div class="sub">Primești o notificare când o acțiune din plan e la reducere, când portofoliul se mișcă mult, când apare un semnal nou și când raportul de dimineață e gata. Criptate, direct în aplicație.</div>
    <div class="pzb"><button class="btn sm" data-c="${A(nativ() ? 'activeazaNativ' : 'activeazaPush')}">Activează</button><button class="btn ghost sm" data-c="${A('amanaPush')}">Mai târziu</button></div></div>`;
}
const starePush = () => pushNativ() ? ['ok', 'Direct din aplicația Analist'] : pushActiv() ? ['ok', 'Active pe acest telefon'] : !pushSuport() ? ['nu', 'Browserul acesta nu le suportă'] : pushPerm() === 'denied' ? ['nu', 'Blocate din setările telefonului'] : !pushCheie() ? ['atentie', 'Pornesc după prima analiză nouă'] : ['atentie', 'Oprite'];
function notificariFoaie(){
  const [st, txt] = starePush(), tp = pushTipuri(), test = STARE?.push?.test;
  const sw = (on, c) => `<span class="sw ${on?'on':''}" role="switch" aria-checked="${on}"></span>`;
  foaie(`<div class="pushf">${capFoaie('bec','Notificări', txt)}
    ${pushNativ() ? `<div class="sub" style="margin:0 0 12px;line-height:1.5">Vin direct din aplicația Analist, nu prin Chrome. Le criptează analiza cu cheia acestui telefon: Google, care le duce, vede doar octeți criptați.${STARE?.push?.firebase === false ? ' <b style="color:var(--warn)">Lipsește secretul FCM_CONT din GitHub: până îl adaugi, notificările vin prin Chrome.</b>' : ''}${test ? ` Ultimul test: ${esc(cand(test.cand))}, ${test.ok ? 'trimis' : 'netrimis'}.` : ''}</div>`
      : nativ() ? `<div class="card" style="margin:0 0 12px;border-color:color-mix(in srgb,var(--acc) 40%,var(--line))"><b>Direct din aplicație</b><div class="sub" style="margin:4px 0 12px;line-height:1.5">Notificările vin din aplicația Analist, nu prin Chrome, criptate cu cheia acestui telefon. Ajung și când Chrome e oprit de telefon ca să economisească bateria.</div><button class="btn" style="margin:0" data-c="${A('activeazaNativ')}">Activează direct din aplicație</button></div>` : ''}
    ${pushActiv() && !pushNativ() ? `<div class="sub" style="margin:0 0 12px;line-height:1.5">Ce ți se trimite e criptat pe drum: doar telefonul tău îl poate citi.${test ? ` Ultimul test: ${esc(cand(test.cand))}, ${test.ok ? 'trimis' : 'netrimis'}.` : ''}</div>`
      : pushActiv() ? ''
      : pushPerm() === 'denied' ? `<div class="al" style="margin:0 0 12px">Ai blocat notificările pentru Analist. Le pornești din setările telefonului: Aplicații → Chrome (sau Analist) → Notificări, apoi revii aici.</div>`
      : `<div class="sub" style="margin:0 0 12px;line-height:1.5">În zilele de bursă, analistul se uită la piață la fiecare 30 de minute, de la deschiderea Europei până la închiderea SUA, și te anunță doar când e ceva de știut.</div>`}
    ${pushActiv() ? `<div style="display:flex;gap:8px"><button class="btn sm" style="flex:1;margin:0" data-c="${A('testPush')}">Trimite un test</button><button class="btn ghost sm" style="flex:1;margin:0" data-c="${A('opresteNotificari')}">Oprește</button></div>`
      : st !== 'nu' && !nativ() ? `<button class="btn" data-c="${A('activeazaPush')}" ${pushCheie()?'':'disabled'}>Activează pe acest telefon</button>` : ''}
    <div class="lbl" style="margin:16px 0 8px">Ce primești</div>
    <div class="card grp">${TIPURI_PUSH.map(([k, t, d]) => `<button class="it" data-c="${A('comutaTipPush', k)}"><span class="tx"><b>${t}</b><small>${d}</small></span>${sw(tp[k])}</button>`).join('')}
      <div class="it" style="cursor:default"><span class="tx"><b>Alarmele de securitate</b><small>mereu, nu se pot opri</small></span><b style="color:var(--pos);font-size:var(--t3)">✓</b></div></div>
    <div class="card grp" style="margin-top:12px"><button class="it" data-c="${A('comutaDiscret')}"><span class="tx"><b>Discrete pe ecranul blocat</b><small>${S.pushDiscret ? 'doar „Analist: mișcare mare azi”, fără simbol sau sume' : 'cu simbolul și procentul, ca să știi imediat ce s-a întâmplat'}</small></span>${sw(!!S.pushDiscret)}</button></div>
    ${S.pushSalvat === false && pushActiv() ? `<button class="btn" style="margin-top:12px" data-c="${A('salveazaPreferintePush')}">Salvează preferințele</button>` : ''}
    <details style="margin-top:16px"><summary class="sub" style="cursor:pointer">Diagnostic (pentru depanare)</summary><div class="kv num" id="pdiag" style="margin-top:8px;font-size:var(--t1)"></div></details>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button></div>`);
  diagNotificari();
}
// Clic pe o notificare cu aplicația deja deschisă: service worker-ul trimite ancora (#plan, #s=VWCE, #raport…).
navigator.serviceWorker?.addEventListener('message', e => { const h = e.data?.tip === 'ancora' ? String(e.data.h || '') : null;
  if (!h || !/^#[A-Za-z0-9=._-]{1,30}$/.test(h)) return;
  // o foaie deschisă se închide întâi (închiderea folosește istoricul browserului), apoi deschidem locul din notificare
  const sh = $('sheet').classList.contains('on') || $('sheet2').classList.contains('on');
  if (sh) { closeSheet(); setTimeout(() => ancora(h.slice(1)), 450); } else ancora(h.slice(1)); });
// (dacă aplicația e blocată, ancora() o păstrează în ANCORA_ASTEAPTA până după deblocare)
// ===================== v0.33: Noutăți, tot ce a văzut analistul =====================
// Jurnalul vine din date/notificari.enc (criptat): fiecare eveniment, cu textul complet, chiar dacă notificarea pe telefon
// a fost oprită, discretă sau n-a ajuns. Pe telefon, în localStorage, stă doar momentul ultimei vizite (fără conținut).
let NOTIF = null, NOUT_ANT = null, NOUT_SEL = null, PRIMITE = new Set(), CHIT_START = null;
const TIP_NOUT = { ocazii:['Ocazie','--pos','stea'], miscari:['Mișcare','--warn','puls'], semnale:['Semnal','--acc','bec'], alerte:['Alertă de preț','--opor','tinta'],
  raport:['Raport','--acc2','raport'], rezumat:['Rezumatul zilei','--mut','calendar'], plan:['Planul lunii','--acc','lista'], rezultate:['Rezultate','--opor','calendar'],
  securitate:['Securitate','--neg','scut'], sistem:['Analist','--mut','info'] };
const FILTRE_NOUT = [['toate','Toate'],['ocazii','Ocazii'],['miscari','Mișcări'],['semnale','Semnale'],['alte','Altele']];
const listaNout = () => (Array.isArray(NOTIF) ? NOTIF : []).filter(x => x && typeof x.id === 'string' && typeof x.cand === 'string').slice().sort((a,b) => b.cand.localeCompare(a.cand));
const necitite = () => { const v = S.notifVazut || ''; return listaNout().filter(x => x.cand > v).length; };
// bulina de pe tabul Noutăți: numărul de noutăți de la ultima vizită (dispare când intri în Noutăți)
function bulinaNout(){
  const b = document.querySelector('nav button[data-v=noutati] .ni'); if (!b) return;
  b.querySelector('.nb')?.remove(); const n = VIEW === 'noutati' ? 0 : necitite();
  if (n) b.insertAdjacentHTML('beforeend', `<i class="nb num" aria-label="${n} noutăți">${n > 9 ? '9+' : n}</i>`);
}
// Ce face butonul fiecărei noutăți, după ancora ei
function actiuneNout(x){
  const a = String(x.ancora || ''), m = a.match(/^#s=([A-Z0-9.]{1,12})$/);
  if (m && SNAP?.pozitii?.some(p => p.symbol === m[1])) return [`Deschide ${m[1]}`, ['deschideDinNout', a]];
  return ({ '#plan':['Vezi planul lunii',['deschideDinNout','#plan']], '#raport':['Deschide raportul',['deschideDinNout','#raport']],
    '#securitate':['Vezi paza tranzacțiilor',['deschideDinNout','#securitate']], '#setari':['Deschide Setări',['deschideDinNout','#setari']] })[a] || null;
}
function deschideDinNout(a){ if (typeof a === 'string' && /^#[A-Za-z0-9=._-]{1,30}$/.test(a)) ancora(a.slice(1)); }
const ziNout = iso => { const d = new Date(iso), k = d.toDateString(), azi = new Date(), ieri = new Date(Date.now() - 864e5);
  return k === azi.toDateString() ? 'Azi' : k === ieri.toDateString() ? 'Ieri' : d.toLocaleDateString('ro-RO', { weekday:'long', day:'numeric', month:'long' }).replace(/^./, c => c.toUpperCase()); };
const oraNout = iso => new Date(iso).toLocaleTimeString('ro-RO', { hour:'2-digit', minute:'2-digit' });
// Livrarea pe telefon: service worker-ul notează ce a primit (doar id și ora). O notificare trimisă acum peste 20 de minute,
// dar neprimită, înseamnă de obicei că telefonul a oprit Chrome în fundal.
// v0.45.2: cu notificările din aplicație (Firebase), cele trimise prin Chrome ÎNAINTE de activare nu mai contează (rămâneau
// „n-au ajuns” 7 zile, deși acum totul merge). Prin Chrome DUPĂ activare înseamnă că Firebase n-a mers și s-a folosit rezerva.
const nativDin = () => { if (!nativ()) return null; if (!S.nativDin) { S.nativDin = new Date().toISOString(); save(); } return S.nativDin; };
const neprimita = x => x.trimisa === 'push' && pushActiv() && CHIT_START && x.cand > CHIT_START && !PRIMITE.has(x.id) && Date.now() - Date.parse(x.cand) > 20 * 60e3 && Date.now() - Date.parse(x.cand) < 7 * 864e5
  && !(nativDin() && x.cand < nativDin());
// prin Chrome, deși aplicația are notificările ei: Firebase a refuzat (vezi Setări → Avansat → Verificarea pornirii → Erori ocolite)
const prinRezerva = x => x.trimisa === 'push' && !!nativDin() && x.cand >= nativDin() && Date.now() - Date.parse(x.cand) < 7 * 864e5;
function vNoutati(){
  const l = listaNout(), f = S.notifFiltru || 'toate', vaz = NOUT_ANT ?? (S.notifVazut || '');
  const fil = l.filter(x => f === 'toate' || (f === 'alte' ? !['ocazii','miscari','semnale'].includes(x.tip) : x.tip === f));
  const nep = l.filter(neprimita).length, rez = l.filter(prinRezerva).length;
  const noi = l.filter(x=>x.cand>vaz).length;
  let h = `<div class="cel-pagehead cel-news cel-dossier"><div><h1 class="cel-title">Noutăți</h1><p class="cel-intro">${esc(introNoutati(l, noi))}</p></div><div class="cel-news-stats"><div><strong>${noi}</strong><span>noi</span></div><div><strong>${l.length}</strong><span>în 60 de zile</span></div></div></div>`;
  if (NOTIF === null) return h + urmarescHTML() + ecranIlustrat({tip:'gol', titlu:'Aici apar semnalele noi', text:'Ocaziile de cumpărare, mișcările mari și semnalele noi găsite de analist rămân aici 60 de zile, chiar dacă ai șters notificarea de pe telefon. Primele apar după următoarea analiză.'});
  if (rez) h += `<div class="card pz galben"><div class="pzt">${ic('bec')}<b>${rez === 1 ? 'O notificare a plecat' : rez + ' notificări au plecat'} prin Chrome, nu prin aplicație</b></div>
    <div class="sub">Trimiterea directă în aplicație (Firebase) n-a mers, așa că s-a folosit rezerva prin Chrome, care poate să nu ajungă. Motivul exact e în Setări → Avansat → Verificarea pornirii → Erori ocolite. Dacă se repetă, activează din nou notificările din Setări → Notificări.</div></div>`;
  else if (nep) h += `<div class="card pz galben"><div class="pzt">${ic('bec')}<b>${nep === 1 ? 'O notificare n-a ajuns' : nep + ' notificări n-au ajuns'} pe telefon</b></div>
    <div class="sub">De obicei, telefonul oprește Chrome în fundal ca să economisească bateria. Le găsești oricum aici.</div>
    <div class="pzb"><button class="btn sm" data-c="${A('ghidFundal')}">Cum repari</button></div></div>`;
  h += urmarescHTML() + `<div class="sec"><h2>Ce a găsit</h2></div>`;
  h += `<div class="chips nout-ch" data-noswipe style="margin:0 0 12px">${FILTRE_NOUT.map(([k,t]) => `<button class="${f===k?'on':''}" data-c="${A('setFiltruNout',k)}">${t}</button>`).join('')}</div>`;
  if (!fil.length) return h + `<div class="card nout-gol"><span class="tic">${ic('bec')}</span><div><b>${l.length ? 'Nimic în categoria asta' : 'Încă nimic'}</b><div class="sub" style="margin-top:4px;line-height:1.5">${l.length ? 'Alege „Toate” ca să vezi tot.' : 'Analistul se uită la piață la fiecare 30 de minute în zilele de bursă și scrie aici tot ce găsește: ocazii, mișcări mari, semnale noi, raportul de dimineață.'}</div></div></div>`;
  // v0.55: pe zile; primele două zile (sau ziua cu notificarea căutată) stau deschise, celelalte strânse într-un rând cu numărul lor.
  // Textul fiecărei notificări arată 2 rânduri; atingerea pe card îl desface.
  const zile = []; for (const x of fil) { const z = ziNout(x.cand); if (zile.at(-1)?.z !== z) zile.push({ z, l: [] }); zile.at(-1).l.push(x); }
  const card = x => { const [et, col, ico] = TIP_NOUT[x.tip] || TIP_NOUT.sistem, act = actiuneNout(x), nou = x.cand > vaz;
    const liv = x.trimisa === 'oprit' ? 'fără notificare (oprită din setări)' : neprimita(x) ? '<span style="color:var(--warn)">n-a ajuns pe telefon</span>' : prinRezerva(x) ? '<span style="color:var(--warn)">trimisă prin Chrome (Firebase n-a mers)</span>' : x.trimisa ? (PRIMITE.has(x.id) ? 'primită pe telefon' : x.trimisa === 'aplicatie' ? 'trimisă în aplicație' : 'trimisă pe telefon') : 'fără notificare pe telefon';
    return `<div class="card nout cel-news-item ${nou?'nou':''} ${NOUT_SEL===x.id?'sel deschis':''}" id="n-${esc(x.id)}" style="--k:var(${col})" data-c="${A('comutaNout','$el')}">
      <div class="nh"><span class="tic">${ic(ico)}</span><div style="flex:1;min-width:0"><div class="nt"><span class="lbl">${et}</span><span class="sub num">${oraNout(x.cand)}</span></div>
      <b>${esc(String(x.titlu||'').slice(0,160))}</b></div></div>
      <p>${esc(String(x.text||'').slice(0,600))}</p>
      <div class="nf"><span class="sub">${liv}</span>${act ? `<button class="btn sm" data-c="${esc(JSON.stringify(act[1]))}">${esc(act[0])}</button>` : ''}</div></div>`; };
  zile.forEach((g, k) => { const deschis = k < 2 || g.l.some(x => x.id === NOUT_SEL);
    h += deschis ? `<div class="lbl nout-zi">${esc(g.z)}</div>${g.l.map(card).join('')}`
      : `<details class="nout-dz"><summary><span class="lbl">${esc(g.z)}</span><span class="sub num">${g.l.length} ${g.l.length===1?'noutate':de(g.l.length)+'noutăți'}</span>${ic('chev')}</summary>${g.l.map(card).join('')}</details>`; });
  return h;
}
// Bara de filtre se derulează pe orizontală: după redesenare rămâne unde era, iar filtrul ales se vede întreg.
function comutaPastila(el){ if (!el) return; const o = el.classList.toggle('deschis'); el.setAttribute('aria-expanded', o); vib(); }
function comutaNout(el){ if (!el || getSelection?.().toString()) return; el.classList.toggle('deschis'); vib(); }
function setFiltruNout(k){ if (!FILTRE_NOUT.some(([x]) => x === k)) return; const sl = document.querySelector('.nout-ch')?.scrollLeft || 0;
  S.notifFiltru = k; save(); vib(); render(); filtreVizibile(sl); }
function filtreVizibile(sl=0){ const c = document.querySelector('.nout-ch'), b = c?.querySelector('.on'); if (!c) return; c.scrollLeft = sl;
  if (b && (b.offsetLeft < c.scrollLeft || b.offsetLeft + b.offsetWidth > c.scrollLeft + c.clientWidth)) c.scrollTo({ left: Math.max(0, b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2), behavior: 'smooth' }); }
// La intrarea în Noutăți: ce era nou rămâne evidențiat cât stai aici, iar bulina dispare.
function intraNoutati(){
  if (NOUT_ANT === null) NOUT_ANT = S.notifVazut || '';
  const ult = listaNout()[0]?.cand; if (ult && ult > (S.notifVazut || '')) { S.notifVazut = ult; save(); }
  bulinaNout();
}
async function deschideNotif(id){
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{12}$/.test(id)) return;
  const sesiune = V, repo = S.repo;
  let noutate = listaNout().find(x=>x.id===id);
  if (!noutate) {
    await reincarca();
    if (V !== sesiune || S.repo !== repo) return;
    noutate = listaNout().find(x=>x.id===id);
  }
  if (noutate?.tip === 'raport') { ancora('raport'); return; }
  if (!noutate) toast('Notificarea nu este încă disponibilă.');
  NOUT_SEL = id; S.notifFiltru = 'toate';
  if (VIEW === 'noutati') render(); else go('noutati');
  setTimeout(() => { const e = NOUT_SEL && $('n-' + NOUT_SEL); if (e) e.scrollIntoView({ block:'center', behavior:'smooth' }); setTimeout(() => { NOUT_SEL = null; e?.classList.remove('sel'); }, 2600); }, 450);
}
// Chitanțele de primire scrise de service worker (IndexedDB): doar id-ul și ora, fără conținut.
function citestePrimite(){
  return new Promise(res => { try { const r = indexedDB.open('analist', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('primite', { keyPath: 'id' });
    r.onsuccess = () => { try { const q = r.result.transaction('primite').objectStore('primite').getAll(); q.onsuccess = () => { const l = q.result || [], st = l.find(x => x.id === '_start');
      CHIT_START = st ? new Date(st.t).toISOString() : null; PRIMITE = new Set(l.map(x => x.id)); r.result.close(); res(); }; q.onerror = () => { r.result.close(); res(); }; } catch(e) { r.result.close(); res(); } };
    r.onerror = () => res(); } catch(e) { res(); } });
}
function ghidFundal(){
  const n = pushNativ(), app = n ? '<b>Analist</b>' : '<b>Chrome</b>';
  foaie(`${capFoaie('bec','Notificări cu aplicația închisă','Honor și alte telefoane Android')}
    <div class="sub" style="margin:0 0 12px;line-height:1.55">${n ? 'Notificările vin direct în aplicația Analist, chiar dacă e închisă. Unele telefoane opresc însă aplicațiile în fundal ca să economisească bateria. Pe Honor, o dată:' : 'Notificările vin prin Chrome, chiar dacă Analist e închis. Unele telefoane opresc însă Chrome în fundal ca să economisească bateria, iar notificarea ajunge abia când îl deschizi. Pe Honor, o dată:'}</div>
    <ol class="lst"><li>Setări telefon → <b>Baterie</b> → <b>Lansare aplicații</b> (sau „Gestionare lansare aplicații”) → ${app}: oprește „Gestionează automat”, apoi pornește toate trei: lansare automată, lansare secundară, rulare în fundal.</li>
      <li>Setări telefon → <b>Aplicații</b> → ${app} → <b>Notificări</b>: permise${n ? '' : ', inclusiv pentru costi1622.github.io'}.</li>
      ${n ? '<li>Pentru rezervă (dacă aplicația nu poate fi trezită, notificarea vine prin Chrome): fă pașii 1 și 2 și pentru <b>Chrome</b>.</li>' : '<li>Dacă ai Analist instalat pe ecranul principal, fă același lucru și pentru aplicația <b>Analist</b>.</li>'}
      <li>Nu închide ${n ? 'Analist' : 'Chrome'} din lista aplicațiilor recente cu „Închide tot”.</li></ol>
    <div class="sub" style="margin-top:12px;line-height:1.55">Apoi apasă „Trimite un test” și blochează telefonul: notificarea trebuie să apară în cel mult un minut. Ce n-a ajuns găsești oricum în Noutăți.</div>
    <div style="display:flex;gap:8px;margin-top:16px"><button class="btn" style="flex:1;margin:0" data-c="${A('testPush')}" ${pushActiv()?'':'disabled'}>Trimite un test</button><button class="btn ghost" style="flex:1;margin:0" data-c="${A('closeSheet')}">Închide</button></div>`);
}
// Când sosește o notificare cu aplicația deschisă, aducem noutatea imediat (service worker-ul ne anunță).
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.tip === 'push' && V && !RULEAZA) { citestePrimite().then(() => reincarca()); } });
// ===================== v0.34: Setări pe grupe, detaliile în foi =====================
const rowS = (k, ico, titlu, sub, dreapta, on='') => `<button class="it" style="--k:var(${k})" ${on?`data-c="${esc(JSON.stringify(on))}"`:''}><span class="ib2">${ic(ico)}</span><span class="tx"><b>${titlu}</b>${sub?`<small>${sub}</small>`:''}</span>${dreapta??('<span class="ch">'+ic('chev')+'</span>')}</button>`;
// O foaie deschisă din Setări se redesenează după o schimbare făcută din ea (temă, efecte, mod), ca să arate alegerea nouă.
const refaFoaie = () => { const f = $('sheet').classList.contains('on') && $('sheet').querySelector('[data-f]')?.dataset.f; if (f === 'aspect') aspectFoaie(); };
// Ultima analiză văzută de aplicație (seara: snapshot; în timpul zilei: rularea scurtă). Fără cereri la GitHub.
const ultimaAnaliza = () => { const a = SNAP?.generat || '', b = INTRA?.generat || ''; return a > b ? a : b; };
// v0.69: „1152 ore” devine „48 de zile”; „de” după regula numeralelor (20 de minute, 5 ore, 48 de ore).
function durataTxt(min){
  if (min < 120) { const n = Math.round(min); return `${n} ${de(n)}minute`; }
  if (min < 48*60) { const n = Math.round(min/60); return `${n} ${de(n)}ore`; }
  return zileTxt(Math.floor(min/1440));
}
function stareAutomat(){
  const u = ultimaAnaliza(), min = u ? (Date.now() - Date.parse(u)) / 60e3 : Infinity;
  if (!u) return ['atentie', 'încă nicio analiză'];
  if (bursaDeschisa() && min > 75) return ['atentie', `nu a mai rulat de ${durataTxt(min)}`];
  const zc = zileCron(); if (zc != null && zc <= 30) return ['atentie', zc <= 0 ? 'tokenul din cron-job.org a expirat' : `tokenul din cron-job.org expiră în ${zc} ${zc === 1 ? 'zi' : 'zile'}`];
  return ['ok', `ultima: ${cand(u)}`];
}
// Tokenul din cron-job.org: îl ții minte doar ca dată, ca să primești avertismentul cu o lună înainte. Tokenul nu ajunge în aplicație.
const zileCron = () => S.cronExp ? Math.round((Date.parse(S.cronExp)-Date.parse(aziISO()))/864e5) : null;
function setCronExp(){ const v=$('cexp')?.value||''; if (!/^\d{4}-\d\d-\d\d$/.test(v)) { toast('Alege data din calendar.'); return; } S.cronExp=v; save(); vib(); toast('Data expirării a fost salvată.'); render(); automatFoaie(); }
function conexiuniFoaie(){
  const c = STARE?.conexiuni || SNAP?.conexiuni || {};
  foaie(`${capFoaie('link','Conexiuni', STARE?.generat||SNAP?.generat ? `testate ${cand(STARE?.generat||SNAP.generat)}` : 'încă netestate')}
    <div class="card grp">${Object.entries(NUMEC).filter(([k]) => c[k] && k !== 'push').map(([k, n]) => { const [sm, col] = STAREI[c[k].stare] || ['?','--mut'];
      return rowS(col, k==='seif'?'scut':k==='bnr'?'glob':'link', n, esc(c[k].mesaj||''), `<b style="color:var(${col});font-size:var(--t3)">${sm}</b>`); }).join('') || '<div class="det sub">Încă nu am rezultatul unui test.</div>'}</div>
    ${SNAP?.ultimaIncercare ? `<div class="sub" style="margin-top:8px">Ultima încercare: ${cand(SNAP.ultimaIncercare)}. Pozițiile afișate sunt din ultima analiză reușită.</div>` : ''}
    <div style="display:flex;gap:8px;margin-top:12px">${ePCcitire()?'':`<button class="btn sm" style="flex:1;margin:0" data-c="${A('ruleaza',true)}">Testează din nou</button>`}<button class="btn ghost sm" style="flex:1;margin:0" data-c="${A('closeSheet')}">Închide</button></div>`);
}
function parolaFoaie(){
  foaie(`${capFoaie('lacat','Parola și cheile','tot ce ține de seiful de pe telefon')}
    <div class="lbl" style="margin:0 0 8px">Schimbă parola</div>
    ${PAROLA_SCURTA ? `<div class="al" style="margin:0 0 8px">Parola ta are sub ${PAROLA_MIN} caractere. Schimb-o.</div>` : ''}
    <input id="pwv" type="password" autocomplete="current-password" placeholder="Parola actuală"><input id="pwn1" type="password" autocomplete="new-password" placeholder="Parola nouă (minimum ${PAROLA_MIN} caractere)" data-in="${A('arataForta','$val','fpn')}">${fortaHTML('fpn')}<input id="pwn2" type="password" autocomplete="new-password" placeholder="Parola nouă, încă o dată"><button class="btn ghost" data-c="${A('schimbaParola')}">Schimbă parola</button>
    <div class="lbl" style="margin:16px 0 8px">Copie de rezervă a seifului</div>
    <div class="sub" style="line-height:1.55;margin-bottom:8px">Un fișier criptat cu parola ta: tokenul, cheia de date și jurnalul. Fără parolă nu poate fi citit. Îl restaurezi la Pornire, pe acest telefon sau pe altul. Păstrează-l în afara telefonului (Drive, e-mail către tine).${S.copieSeif ? ` Ultima copie: ${new Date(S.copieSeif).toLocaleDateString('ro-RO')}.` : ''}</div>
    <input id="pwbk" type="password" autocomplete="current-password" placeholder="Parola actuală"><button class="btn ghost" data-c="${A('exportSeif')}">Descarcă copia</button>
    <div class="lbl" style="margin:16px 0 8px">Cheia de date</div>
    <div class="sub" style="line-height:1.55;margin-bottom:8px">Pentru managerul de parole. Fără ea, datele din GitHub nu mai pot fi citite dacă pierzi telefonul.</div>
    <input id="pwa" type="password" autocomplete="current-password" placeholder="Parola actuală"><button class="btn ghost" data-c="${A('aratăCheia')}">Arată</button><div id="dkv"></div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`);
}
function aspectFoaie(){
  const seg = (l, cur, f) => `<div class="seg">${l.map(([k,t]) => `<button class="${cur===k?'on':''}" data-c="${A(f,k)}">${t}</button>`).join('')}</div>`;
  foaie(`<div data-f="aspect">${capFoaie('paleta','Aspect','tema, efectele și cât de multe detalii vezi')}
    <div class="lbl" style="margin:0 0 8px">Tema</div>${seg([['auto','Automat'],['dark','Întunecat'],['light','Luminos']], S.tema, 'setTema')}
    <div class="lbl" style="margin:16px 0 8px">Efecte vizuale</div>${seg([['complet','Complete'],['redus','Reduse']], S.fx||'complet', 'setFx')}
    <div class="sub" style="margin-top:8px;line-height:1.5">Aurora din fundal, sigla animată și liniile care se desenează. „Reduse” păstrează doar culorile, pentru telefoane mai vechi sau baterie.</div>
    <div class="lbl" style="margin:16px 0 8px">Cât de multe detalii vezi</div>${seg([[true,'Începător'],[false,'Complet']], incepator(), 'setIncepator')}
    <div class="sub" style="margin-top:8px;line-height:1.5">„Începător” ascunde graficele avansate, harta, sortarea și indicatorii tehnici, și adaugă explicații scurte.</div>
    <button class="btn ghost" style="margin-top:16px" data-c="${A('closeSheet')}">Închide</button></div>`);
}
function ajutorFoaie(){
  foaie(`${capFoaie('info','Ajutor','gesturi și turul aplicației')}
    <div class="lbl" style="margin:0 0 8px">Gesturi</div>
    <ul class="lst">${[['Reîncarci','trage în jos de sus. În timpul bursei, cere și prețurile de acum.'],['Schimbi tabul','glisează stânga sau dreapta. Pe grafice, cu un gest rapid.'],['Afli ce înseamnă un termen','atinge cuvântul subliniat sau „?”.'],['Citești valorile unui grafic','atinge-l și trage ușor cu degetul.'],['Închizi o fereastră','trage-o în jos.']].map(([a,b])=>`<li><b>${a}:</b> ${b}</li>`).join('')}</ul>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('reiaTur')}">Reia turul aplicației</button>
    <div class="sub" style="text-align:center;margin-top:16px">Aplicație ${APP_VER}${SNAP?.versiune?` · Analiză ${esc(SNAP.versiune)}`:''}</div>
    <button class="btn ghost" style="margin-top:8px" data-c="${A('closeSheet')}">Închide</button>`);
}
function comutaAuto(){ S.faraAuto=!S.faraAuto; save(); vib(); automatFoaie(); }
// Analiza automată: GitHub sare des rulările programate, așa că le poate porni cron-job.org (gratuit), la ora exactă.
// v0.73: cât durează o rulare și unde se duce timpul (din GitHub, fără cereri în plus la rulările din listă; o cerere pentru pașii ultimei rulări)
const secunde = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000));
const mediana = v => { const x = [...v].sort((a,b)=>a-b); return x.length ? x[Math.floor((x.length-1)/2)] : null; };
async function duratRulari(ok){
  const el = $('autdur'); if (!el || !ok.length) return;
  const ult10 = ok.slice(0, 10).filter(r => r.run_started_at && r.updated_at);
  const coada = mediana(ult10.map(r => secunde(r.created_at, r.run_started_at))), lucru = mediana(ult10.map(r => secunde(r.run_started_at, r.updated_at)));
  const jobs = await gh('/actions/runs/'+ok[0].id+'/jobs', {optional:true}).catch(()=>null);
  const pasi = (jobs?.jobs?.[0]?.steps || []).filter(x => x.started_at && x.completed_at).map(x => [x.name, secunde(x.started_at, x.completed_at)]).filter(([,d]) => d >= 1);
  if (!$('autdur')) return;
  $('autdur').innerHTML = `<div class="lbl" style="margin:14px 0 6px">Cât durează</div>
    <div class="sub num" style="line-height:1.55">Ultimele ${ult10.length} rulări: <b class="ink2">${coada + lucru} s</b> de la pornire la date noi (mediană), din care ${coada} s în coada GitHub și ${lucru} s rularea.</div>
    ${pasi.length ? `<div class="sub num" style="line-height:1.55;margin-top:6px">Ultima rulare, pe pași: ${pasi.map(([n,d]) => `${esc(n.replace(/^Run |^Post /,''))} ${d} s`).join(' · ')}.</div>` : ''}`;
}
async function automatFoaie(){
  const repo = esc(S.repo), url = `https://api.github.com/repos/${S.repo}/actions/workflows/analiza.yml/dispatches`;
  const zi = '{"ref":"main","inputs":{"mod":"intraday","programat":"1"}}';
  const cp = (t, v) => `<button class="btn ghost sm cpy" data-c="${A('copiaza', v)}"><span>${t} · atinge ca să copiezi</span><code>${esc(v)}</code></button>`;
  const pas = (n, t, html) => `<div class="pasdu"><span class="nivn">${n}</span><div style="min-width:0;flex:1"><b>${t}</b><div class="sub" style="margin-top:4px;line-height:1.55">${html}</div></div></div>`;
  foaie(`<div data-f="automat">${capFoaie('refresh','Analiza automată','la fiecare 30 de minute în zilele de bursă, plus analiza completă după închidere')}
    <div id="autst"><div class="sub" style="padding:8px 0">Citesc ultimele rulări din GitHub…</div></div>
    <div class="lbl" style="margin:16px 0 8px">De ce cron-job.org</div>
    <div class="sub" style="line-height:1.55">GitHub sare des rulările programate (în unele zile, aproape toate). cron-job.org e gratuit și pornește analiza exact la oră, prin GitHub. Primește un token care poate doar porni analiza: nu vede date, chei sau cod.</div>
    <div class="lbl" style="margin:16px 0 8px">Configurarea, o singură dată (~5 minute)</div>
    ${pas(1, 'Tokenul pentru cron-job.org', `Deschide direct <a class="ext" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer" style="color:var(--acc)">pagina de token nou din GitHub</a> (Fine-grained token). Nume: „cron-job Analist”, expirare 1 an, Repository access: <b>Only select repositories</b> → ${repo.split('/')[1]}. La Permissions → Repository permissions: <b>Actions: Read and write</b>. Nimic altceva. Copiază tokenul.`)}
    ${pas(2, 'Contul', 'Pe <a href="https://cron-job.org" target="_blank" rel="noopener noreferrer" style="color:var(--acc)">cron-job.org</a>, cont gratuit. La Settings, alege fusul orar <b>Europe/Bucharest</b>.')}
    ${pas(3, 'O singură sarcină: „Analist”', `Create cronjob. Titlu: Analist. URL:${cp('URL', url)}Execution schedule: <b>Custom</b>. Days of week: luni–vineri. Hours: <b>9–23</b>. Minutes: <b>15 și 45</b>. Pornește la 9:15 și ultima la 23:45. Rularea de la 23:15, după închiderea bursei US, devine singură analiza completă a zilei (semnale, planul lunii, istoric, rezumatul zilei).<br>În <b>Advanced</b>: Request method <b>POST</b>. Headers (Add header, de trei ori):${cp('Authorization', 'Bearer TOKENUL_TĂU')}${cp('Accept', 'application/vnd.github+json')}${cp('X-GitHub-Api-Version', '2022-11-28')}Request body:${cp('Body', zi)}Salvează.`)}
    ${pas(4, 'Verifică', 'În cron-job.org, apasă <b>Test run</b> la prima sarcină: răspunsul trebuie să fie <b>204</b>. Apoi redeschide această fereastră: în cel mult un minut apare rularea nouă. Bifează și „Notify me when the cronjob fails”: dacă tokenul expiră, primești un e-mail.')}
    <div class="lbl" style="margin:16px 0 8px">Prețuri proaspete la deschidere</div>
    <div class="sub" style="line-height:1.55;margin-bottom:8px">Când deschizi aplicația cu bursa deschisă și prețurile au peste 15 minute, cere singură prețurile de acum (~40 de secunde, cel mult o dată la 15 minute; ~1 minut GitHub de fiecare dată).</div>
    <button class="btn ${S.faraAuto?'':'ghost'} sm" data-c="${A('comutaAuto')}">${S.faraAuto?'Oprit · atinge ca să pornești':'Pornit · atinge ca să oprești'}</button>
    <div class="lbl" style="margin:16px 0 8px">Când expiră tokenul din cron-job.org</div>
    <div class="sub" style="line-height:1.55;margin-bottom:8px">${S.cronExp ? `Expiră pe <b>${esc(ziLunga(S.cronExp))}</b>. Cu o lună înainte, Setări îți arată un avertisment.` : 'Scrie data din GitHub (o vezi și în răspunsul de la Test run, la „token-expiration”). Cu o lună înainte, Setări îți arată un avertisment.'}</div>
    <div style="display:flex;gap:8px;align-items:center"><input id="cexp" type="date" value="${esc(S.cronExp||'')}" style="flex:1;margin:0"><button class="btn sm" style="flex:none;margin:0;padding:0 20px" data-c="${A('setCronExp')}">Salvează</button></div>
    <div class="sub" style="margin-top:12px;line-height:1.55">Ai avut și sarcina „Analist, seara”? Șterge-o: nu mai trebuie. Minute GitHub folosite: ~800–1.100 pe lună din cele 2.000 gratuite (cu sincronizarea între dispozitive). Fără cron-job.org, aplicația merge ca înainte; „Actualizează” cere singur prețuri noi când bursa e deschisă.</div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button></div>`);
  try {
    const j = await gh('/actions/workflows/analiza.yml/runs?per_page=30'), l = j?.workflow_runs || [], el = $('autst'); if (!el) return;
    const ok = l.filter(r => r.conclusion === 'success'), ult = ok[0], azi = l.filter(r => Date.now() - Date.parse(r.created_at) < 3 * 3600e3).length;
    const [st, txt] = !ult ? ['atentie', 'Încă nicio rulare reușită.'] : bursaDeschisa() && Date.now() - Date.parse(ult.created_at) > 75 * 60e3
      ? ['atentie', `Ultima rulare reușită: ${cand(ult.created_at)}. În timpul bursei ar trebui să ruleze la fiecare 30 de minute.`]
      : ['ok', `Ultima rulare reușită: ${cand(ult.created_at)}. ${azi} ${azi === 1 ? 'rulare' : 'rulări'} în ultimele 3 ore.`];
    el.innerHTML = `<div class="vps ${st}"><b>${st === 'ok' ? 'Analiza rulează' : 'Analiza nu rulează la timp'}</b></div><div class="sub" style="line-height:1.55;margin-top:8px">${esc(txt)}</div><div id="autdur"></div>`;
    duratRulari(ok).catch(()=>{});
  } catch(e) { const el = $('autst'); if (el) el.innerHTML = `<div class="sub">Nu am putut citi rulările: ${esc(e.message)}</div>`; }
}
// Drepturi de autor și licență: avizul complet, deschis din Setări.
function drepturiAutor(){
  const an = new Date().getFullYear(), ani = an > 2026 ? '2026–'+an : '2026';
  const li = a => `<ul class="m" style="font-size:var(--t2);color:var(--ink2);line-height:1.6;margin:8px 0 16px;padding-left:20px">${a.map(x=>`<li style="margin:4px 0">${x}</li>`).join('')}</ul>`;
  const h3 = t => `<div class="lbl" style="margin-top:16px">${t}</div>`;
  openSheet(`${capFoaie('lacat','Drepturi de autor și licență',`© ${ani} Constantin Enache`)}
    <p style="color:var(--ink2);font-size:var(--t3);line-height:1.6;margin:0 0 8px"><b class="ink">Analist</b> este creația lui <b class="ink">Constantin Enache</b>, care deține toate drepturile asupra ei. Toate drepturile rezervate.</p>
    ${h3('Ce este protejat')}
    ${li(['Codul aplicației și al motorului de analiză, inclusiv regulile, calculele și modul în care sunt legate între ele.','Designul, ecranele, sigla, iconițele, animațiile și grafica.','Textele, explicațiile, lecțiile și întrebările din „Învață”.'])}
    <p class="sub" style="margin:0 0 8px">Dreptul de autor ia naștere din momentul creării operei, fără înregistrare. Programele pentru calculator sunt protejate ca opere prin Legea nr. 8/1996 privind dreptul de autor și drepturile conexe (republicată) și prin Directiva 2009/24/CE.</p>
    ${h3('Licență')}
    <p style="color:var(--ink2);font-size:var(--t2);line-height:1.6;margin:8px 0">Aplicația este de uz personal, exclusiv pentru autor. Nu se acordă nicio licență altor persoane. Faptul că o parte din cod se poate vedea public nu înseamnă că poate fi folosit.</p>
    ${h3('Fără acordul scris al autorului este interzis')}
    ${li(['copierea sau reproducerea aplicației, integral ori parțial;','publicarea, distribuirea, închirierea sau vânzarea ei;','modificarea, traducerea, adaptarea sau crearea unei versiuni derivate;','decompilarea, în afara excepțiilor permise expres de lege;','îndepărtarea sau ascunderea acestui aviz și a numelui autorului.'])}
    ${h3('Consecințe în caz de furt sau copiere')}
    ${li(['<b class="ink">Răspundere civilă:</b> încetarea încălcării, retragerea și distrugerea copiilor, plata de despăgubiri. Legea permite despăgubiri egale cu triplul sumelor care ar fi fost datorate pentru o autorizare legală.','<b class="ink">Răspundere penală:</b> reproducerea, distribuirea sau folosirea fără drept a unui program pentru calculator sunt infracțiuni după Legea nr. 8/1996 și se pedepsesc cu închisoare sau amendă.','<b class="ink">Acces fără drept:</b> folosirea tokenurilor, cheilor, parolelor sau datelor din aplicație, ori intrarea în conturile autorului, pot constitui infracțiunile contra siguranței sistemelor și datelor informatice din Codul penal (art. 360–365: acces ilegal la un sistem informatic, transfer neautorizat de date informatice etc.).','<b class="ink">Date personale:</b> datele financiare din aplicație sunt ale autorului. Prelucrarea lor fără drept intră sub incidența GDPR (Regulamentul UE 2016/679).'])}
    ${h3('Protecții tehnice')}
    ${li(['Aplicația funcționează doar la adresa ei oficială. O copie publicată în altă parte afișează acest aviz și se oprește.','Datele sunt criptate și pot fi citite doar cu parola și cheia autorului.','Fiecare fișier al aplicației poartă numele autorului și anul.'])}
    ${h3('Licențe acordate în scris')}
    ${li(['<b class="ink">Rotea Bebi Dumitru</b>: permisiune de utilizare din 31 octombrie 2026. Uz personal, necomercial și netransferabil, pentru propriile conturi, pe repo-ul lui privat. Poate fi retrasă oricând de autor.'])}
    <p class="sub" style="margin:16px 0 4px">Pentru orice altă utilizare e nevoie de acordul scris al autorului, Constantin Enache.</p>`);
}
// v0.76: pe Acasă, schimbarea perioadei redesenează doar graficul; înainte se reconstruia toată pagina (lista de poziții
// își relua animația de intrare și părea că se reîmprospătează)
function setPerioada(k){ if (S.perioada===k) return; S.perioada=k; save(); vib();
  const box = VIEW==='azi' && document.querySelector('#v .home-market');
  if (box && SNAP) { const C = CONTURI.some(([x])=>x===S.cont) ? S.cont : 'toate', ist = (IST||[]).filter(x=>Number.isFinite(x.totalRON)).slice(-60), g = graficCont(C, ist);
    if (g) { box.innerHTML = `<h2>Evoluția portofoliului</h2>${g}`; montaGrafice(); box.querySelector(`.pseg button[aria-pressed="true"], .pseg .on`)?.focus({preventScroll:true}); return; } }
  render(); }
const SERIE_TU = (v, nume='Portofoliul tău') => ({name:nume, short:'Tu', v, color:'--tu', w:2.2});
const SERIE_VWCE = (v, nume=`Aceleași depuneri, numai în ${RP()}`) => ({name:nume, short:RP(), v, color:'--vwce', dash:1, w:1.6});
const GR = {}; let grId = 0;
// series: [{name, v:[], color:'--s1', dash, w}], x: [date], h: [{v,color,label,dash}], fmt
const CHART_PREV = {}, CHART_VAZUT = new Set();
function lineChart(o){
  const id='g'+(grId++); GR[id]=o; o.H=GRAFIC_H; // aceeași înălțime, aceleași axe și aceeași citire peste tot (D6)
  return `<div class="chart" id="${id}" data-noswipe><div class="ro num" aria-live="polite"></div><div class="bula num" aria-hidden="true"></div></div>`;
}
// O curbă netedă prin toate punctele (Hermite cubic, pante limitate după Fritsch–Carlson: nu trece peste maxime sau sub minime).
function neted(v){ const n=v.length, d=[], m=new Array(n); for (let i=0;i<n-1;i++) d.push(v[i+1]-v[i]);
  m[0]=d[0]; m[n-1]=d[n-2]; for (let i=1;i<n-1;i++) m[i] = d[i-1]*d[i]<=0 ? 0 : (d[i-1]+d[i])/2;
  for (let i=0;i<n-1;i++) { if (d[i]===0) { m[i]=0; m[i+1]=0; continue; } const a=m[i]/d[i], b=m[i+1]/d[i], h=a*a+b*b; if (h>9) { const t=3/Math.sqrt(h); m[i]=t*a*d[i]; m[i+1]=t*b*d[i]; } }
  return f => { const i=Math.min(Math.max(Math.floor(f),0),n-2), t=f-i, t2=t*t, t3=t2*t; return (2*t3-3*t2+1)*v[i]+(t3-2*t2+t)*m[i]+(-2*t3+3*t2)*v[i+1]+(t3-t2)*m[i+1]; }; }
// Praguri „rotunde” pe axă: pași de 1, 2, 2,5 sau 5 × 10^n.
function praguri(lo, hi, n=5){
  const brut=(hi-lo)/(n-1)||Math.abs(hi)||1, p10=Math.pow(10,Math.floor(Math.log10(brut)));
  const pas=[1,2,2.5,5,10].map(k=>k*p10).find(k=>k>=brut);
  const t0=Math.floor(lo/pas)*pas, out=[]; for(let v=t0; v<hi+pas*0.999; v+=pas) out.push(+v.toPrecision(12));
  return {t:out, pas};
}
// v0.47: graficele se desenează după ce pagina nouă a apărut pe ecran (un cadru mai târziu), nu în același pas cu ea.
// Pagina intră imediat; liniile se desenează oricum cu animație, deci întârzierea de un cadru nu se vede.
let GR_RAF = 0;
function graficeDupaCadru(){ cancelAnimationFrame(GR_RAF); GR_RAF = requestAnimationFrame(()=>{ GR_RAF = 0; setTimeout(montaGrafice, 0); }); }
function montaGrafice(){
  // v0.47: întâi toate lățimile (o singură așezare a paginii), apoi desenele. Înainte, fiecare grafic citea lățimea după ce
  // cel dinainte schimbase pagina: browserul reașeza tot ecranul o dată pe grafic.
  montaOrbite();
  const L = []; for (const [id,o] of Object.entries(GR)) { const el=$(id); if(!el){ delete GR[id]; continue; } L.push([id,o,el]); }
  const LW = L.map(([,,el])=>el.clientWidth);
  for (const [k0,[id,o,el]] of L.entries()) {
    const W=Math.max(LW[k0],260), H=o.H, pl=2, pr=46, pt=8, pb=22;
    const all=o.series.flatMap(s=>s.v).concat((o.h||[]).map(h=>h.v)).filter(x=>x!=null&&isFinite(x));
    if (!all.length) { el.innerHTML='<div class="sub">Date insuficiente.</div>'; continue; }
    const {t:ticks, pas} = praguri(Math.min(...all), Math.max(...all)), lo=ticks[0], hi=ticks[ticks.length-1];
    const fA = o.fmtAxa || (v => S.privat&&o.privat ? '•••' : nf(v, pas>=1?0:pas>=0.1?1:2));
    const n=o.series[0].v.length, X=i=>pl+(W-pl-pr)*(n<2?0:i/(n-1)), Y=v=>pt+(H-pt-pb)*(1-(v-lo)/(hi-lo||1));
    // prima apariție a unui grafic: liniile se desenează (o singură dată pe sesiune, nu la fiecare redesenare)
    const cheieG = o.anim || o.aria || ''; if (!CHART_VAZUT.has(cheieG)) { CHART_VAZUT.add(cheieG); el.classList.add('intra'); }
    let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||'grafic')}" style="--c0:var(${o.series[0].color})"><defs>${o.series.map((se,k)=>`<linearGradient id="${id}g${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(${se.color});stop-opacity:.34"/><stop offset=".55" style="stop-color:var(${se.color});stop-opacity:.1"/><stop offset="1" style="stop-color:var(${se.color});stop-opacity:0"/></linearGradient>`).join('')}<linearGradient id="${id}L" gradientUnits="userSpaceOnUse" x1="${pl}" y1="0" x2="${W-pr}" y2="0"><stop offset="0" style="stop-color:var(--lg1)"/><stop offset=".55" style="stop-color:var(--lg2)"/><stop offset="1" style="stop-color:var(--lg3)"/></linearGradient></defs>`;
    s+=ticks.map(t=>`<line x1="${pl}" x2="${W-pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--grid)" stroke-width="1" ${t===lo?'':'stroke-dasharray="2 4"'}/><text x="${W-pr+8}" y="${Y(t)+4}" fill="var(--mut)" font-size="12" class="num">${esc(fA(t))}</text>`).join('');
    const fX = o.xfmt || (d=>ziRo(d,false));
    if (o.x) { const mid=Math.floor((n-1)/2); s+=[[0,'start'],[mid,'middle'],[n-1,'end']].map(([i,a])=>`<text x="${X(i)}" y="${H-5}" fill="var(--mut)" font-size="12" text-anchor="${a}">${esc(fX(o.x[i]))}</text>`).join(''); }
    for (const h of o.h||[]) if(h.v>=lo&&h.v<=hi) s+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(h.v)}" y2="${Y(h.v)}" stroke="var(${h.color})" stroke-width="1.4" stroke-dasharray="5 4"/>${h.eticheta?`<text x="${pl+4}" y="${Y(h.v)-5}" fill="var(${h.color})" font-size="12" font-weight="600">${esc(h.eticheta)}</text>`:''}`;
    // v0.71: o.banda = [seria de jos, seria de sus, culoarea]: zona dintre două scenarii (de exemplu 4% și 8% pe an)
    if (o.banda) { const [ja, jb, cb] = o.banda, va = o.series[ja]?.v, vb = o.series[jb]?.v;
      if (n>2 && va?.every(Number.isFinite) && vb?.every(Number.isFinite)) { const fa = neted(va), fb = neted(vb), K = Math.min(260,(n-1)*5+1), xs = j => (pl+(W-pl-pr)*j/(K-1)).toFixed(1);
        let d = ''; for (let j=0;j<K;j++) d += (j?'L':'M')+xs(j)+' '+Y(fa(j/(K-1)*(n-1))).toFixed(1); for (let j=K-1;j>=0;j--) d += 'L'+xs(j)+' '+Y(fb(j/(K-1)*(n-1))).toFixed(1);
        s += `<path class="banda" d="${d}Z" fill="var(${cb})" fill-opacity=".14" stroke="none"/>`; } }
    // graficele care își schimbă datele (contul, perioada) au mereu același număr de puncte desenate: forma veche alunecă lin în cea nouă
    const RS = 96, rs = o.anim && n>1 && o.series.every(se=>se.v.every(v=>v!=null));
    o.series.forEach((se,k)=>{
      let d='',on=false;
      // v0.59: liniile sunt curbe netede care trec exact prin fiecare punct (fără colțuri, fără să depășească valorile reale)
      const plin = n>2 && se.v.every(v=>v!=null), K = rs ? RS : Math.min(260, (n-1)*5+1);
      if (plin) { const fv = neted(se.v); for (let j=0;j<K;j++) d+=(j?'L':'M')+(pl+(W-pl-pr)*j/(K-1)).toFixed(1)+' '+Y(fv(j/(K-1)*(n-1))).toFixed(1); }
      else if (rs) for (let j=0;j<RS;j++) { const f=j/(RS-1)*(n-1), a=Math.floor(f), b=Math.min(a+1,n-1), v=se.v[a]+(se.v[b]-se.v[a])*(f-a); d+=(j?'L':'M')+(pl+(W-pl-pr)*j/(RS-1)).toFixed(1)+' '+Y(v).toFixed(1); }
      else se.v.forEach((v,i)=>{ if(v==null){on=false;return;} d+=(on?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1); on=true; });
      // linia ta are gradientul aplicației (violet → albastru → turcoaz), la fel în toate graficele
      const gr = !o.egal && k===0 && !se.dash && (se.color==='--tu' || se.color==='--s1'), st = gr ? `url(#${id}L)` : `var(${se.color})`;
      if (k===0 && o.area) s+=`<path d="${d}L${X(n-1)} ${H-pb}L${X(0)} ${H-pb}Z" fill="url(#${id}g0)"/>`;
      if (!o.egal && k===0 && !se.dash) s+=`<path d="${d}" class="ln glow" pathLength="1" stroke="${st}"/>`; // strălucire fără filtru (filtrele se redesenează la fiecare atingere)
      s+=`<path d="${d}" fill="none" ${o.egal?`data-serie="${k}"`:''} ${se.dash?'stroke-dasharray="4 4"':`class="ln ln${k}" pathLength="1"`} stroke="${st}" stroke-width="${se.w||2}" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    o.series.forEach((se,k)=>{ const li=se.v.length-1, cc = (se.color==='--tu'||se.color==='--s1') ? '--lg3' : se.color; if(!o.egal&&se.v[li]!=null&&k===0) s+=`<circle class="cap" cx="${X(li)}" cy="${Y(se.v[li])}" r="9" fill="var(${cc})" opacity=".18"/><circle cx="${X(li)}" cy="${Y(se.v[li])}" r="6" fill="none" stroke="var(${cc})" stroke-width="1" opacity=".5"/><circle cx="${X(li)}" cy="${Y(se.v[li])}" r="3.6" fill="var(${cc})" stroke="var(--panel)" stroke-width="1.6"/>`; });
    s+=`<line class="xh" y1="${pt}" y2="${H-pb}" stroke="var(--ink2)" stroke-width="1" opacity="0"/>${o.series.map((se,k)=>`<circle class="xd${k}" r="4.5" fill="var(${se.color})" stroke="var(--panel)" stroke-width="2" opacity="0"/>`).join('')}<rect x="0" y="0" width="${W}" height="${H}" fill="transparent" class="hit"/></svg>`;
    el.insertAdjacentHTML('beforeend', s);
    const svg=el.querySelector('svg'), ro=el.querySelector('.ro');
    if (o.anim) { // aceeași diagramă, date noi: liniile alunecă din forma veche în cea nouă
      const ps=[...svg.querySelectorAll('path')], nou=ps.map(p=>p.getAttribute('d')), vechi=CHART_PREV[o.anim];
      if (vechi && vechi.length===nou.length && W===CHART_PREV[o.anim+'W'] && !matchMedia('(prefers-reduced-motion: reduce)').matches && S.fx!=='redus') { el.classList.remove('intra'); ps.forEach((p,i)=>p.setAttribute('d',vechi[i])); requestAnimationFrame(()=>requestAnimationFrame(()=>ps.forEach((p,i)=>{ p.style.transition='d .7s cubic-bezier(.22,1,.36,1)'; p.setAttribute('d',nou[i]); }))); }
      CHART_PREV[o.anim]=nou; CHART_PREV[o.anim+'W']=W;
    }
    const fV = v => S.privat&&o.privat ? '•••' : (o.fmt||nf)(v);
    if (o.series.length > 2) ro.classList.add('multe');
    const citire = i => ro.innerHTML = `<span class="d">${o.x?esc(fX(o.x[i])):''}</span>`+o.series.map(se=>`<span class="v"><span class="k"><i class="${se.dash?'d':''}" style="color:var(${se.color});background:var(${se.color})"></i>${esc(se.short||se.name)}</span><b>${esc(fV(se.v[i]))}</b></span>`).join('');
    // v0.69.1: o.legenda = în repaus, deasupra graficului stă doar legenda (valorile finale sunt deja în card); cifrele apar când atingi graficul
    const repaus = () => o.legenda ? ro.innerHTML = o.series.map(se=>`<span class="v"><span class="k"><i class="${se.dash?'d':''}" style="color:var(${se.color});background:var(${se.color})"></i>${esc(se.leg||se.short||se.name)}</span></span>`).join('') : citire(n-1);
    repaus();
    let punct = n-1;
    const selecteaza = (i, tactil) => {
      punct = i;
      const x = X(i);
      svg.querySelector('.xh').setAttribute('x1',x); svg.querySelector('.xh').setAttribute('x2',x); svg.querySelector('.xh').setAttribute('opacity','.45');
      o.series.forEach((se,k)=>{ const c=svg.querySelector('.xd'+k); if(se.v[i]==null){c.setAttribute('opacity','0');return;} c.setAttribute('cx',x); c.setAttribute('cy',Y(se.v[i])); c.setAttribute('opacity','1'); });
      citire(i); ro.classList.add('act'); eroulCiteste(i, tactil); arataBula(i, x);
    };
    // v0.85: eticheta stă deasupra degetului și spune ce contează în punctul acela (o.bula), nu încă o dată cifrele de sus
    const bula = el.querySelector('.bula'); let bW = 0, bT = '', bY = 0;
    const arataBula = (i, x) => { const t = o.bula?.(i); if (!t || !bula) return; if (!bula.classList.contains('on')) bY = svg.getBoundingClientRect().top - el.getBoundingClientRect().top - 4; if (t!==bT) { bula.textContent = bT = t; bW = bula.offsetWidth; }
      bula.style.transform = `translate(${Math.max(0,Math.min(W-bW, x-bW/2)).toFixed(1)}px,${bY.toFixed(1)}px)`; bula.classList.add('on'); };
    const show=ev=>{
      const r=svg.getBoundingClientRect(), cx=((ev.touches?ev.touches[0].clientX:ev.clientX)-r.left)*W/r.width;
      selecteaza(Math.max(0,Math.min(n-1,Math.round((cx-pl)/(W-pl-pr)*(n-1)))), true);
    };
    // v0.57: cât tragi pe grafic, cifra mare din cartonaș arată ziua de sub deget (cu un tic scurt la fiecare zi); la ridicarea degetului revine la azi
    const hero = o.erou && (el.closest('.erou')?.querySelector('.hero') || (el.closest('.hgraf') && document.querySelector('.cel-home .hero'))); let hOrig = null, hI = -1;
    const eroulCiteste = (i, tactil) => { if (!hero || i===hI) return; const v=o.series[0].v[i]; if (v==null) return;
      if (hOrig==null) { hOrig = hero.innerHTML; hero.classList.add('scrub'); }
      const u = hero.querySelector(':scope>small')?.textContent || '';
      hero.innerHTML = `${S.privat&&o.privat?'•••••':nf(v)}<small>${esc(u)}</small><small class="hzi">${o.x?esc(fX(o.x[i])):''}</small>`;
      if (tactil && hI>=0) { try { navigator.vibrate?.(3); } catch(e){} } hI=i; };
    const eroulRevine = () => { if (hOrig==null || !hero) return; hero.innerHTML = hOrig; hero.classList.remove('scrub'); hOrig=null; hI=-1; };
    const hide=()=>{ punct=n-1; bula?.classList.remove('on'); repaus(); ro.classList.remove('act'); svg.querySelector('.xh').setAttribute('opacity','0'); o.series.forEach((_,k)=>svg.querySelector('.xd'+k).setAttribute('opacity','0')); eroulRevine(); };
    if (n > 1) {
      el.tabIndex = 0;
      el.setAttribute('role','group');
      el.setAttribute('aria-label', (o.aria || 'Grafic') + '. Folosește săgețile stânga și dreapta pentru a citi valorile.');
      el.addEventListener('focus',()=>selecteaza(punct, false));
      el.addEventListener('blur',hide);
      el.addEventListener('keydown',e=>{
        const urmator = {ArrowLeft:punct-1, ArrowRight:punct+1, Home:0, End:n-1}[e.key];
        if (!Number.isInteger(urmator)) return;
        e.preventDefault();
        selecteaza(Math.max(0,Math.min(n-1,urmator)), false);
      });
    }
    svg.addEventListener('pointermove',show); svg.addEventListener('pointerdown',show); svg.addEventListener('pointerleave',hide);
    svg.addEventListener('pointerup',eroulRevine); svg.addEventListener('pointercancel',eroulRevine);
    svg.addEventListener('touchmove',show,{passive:true}); svg.addEventListener('touchend',()=>{ eroulRevine(); setTimeout(hide,1400); });
    delete GR[id];
  }
}

// ===== Luna ta: cumpărări văzute în cont + bifa locală =====
const CALENDAR_RO = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Bucharest', year:'numeric', month:'2-digit', day:'2-digit'});
function ziBucuresti(d = new Date()){
  const p = Object.fromEntries(CALENDAR_RO.formatToParts(d).map(x=>[x.type,x.value]));
  return [p.year,p.month,p.day].join('-');
}
const LUNA = () => ziBucuresti().slice(0,7);
const cumparari = () => (SNAP?.operatiuni||[]).filter(o=>o.tip==='cumparare');
const investitLuna = (l=LUNA()) => M?.bugetLunar(SNAP,l,sumaPlan()).investit ??
  cumparari().filter(o=>o.data?.startsWith(l+'-') && Number.isFinite(o.lei)).reduce((a,o)=>a+o.lei,0);
const lunaBifata = l => (S.luniFacute||[]).includes(l) || S.planFacut===l;
const planDateComplete = () => !SNAP.demo && !SNAP.incomplet && !SNAP.paza?.global && !SNAP.pozitiiExcluse?.length
  && SNAP.verificare?.t212?.ok!==false;
// v0.87: totalul confirmat de analiza de aseară rămâne bun până la următoarea (cel mult 4 zile, pentru weekend și sărbători); la început
// de lună, dacă analiza dinainte era confirmată, pornești de la zero. O cumpărare de azi apare după analiza de diseară.
function sumaLuniiVerificata(buget){
  const v = M?.bugetVerificat(SNAP,ziBucuresti(),buget,V?.totalExtras) || {investit:null,ramas:null,dinExtras:false,surse:[]};
  const m = SNAP?.investitiiLunare; if (v.investit!==null || !m || m.estimat!==false || !Number.isFinite(m.confirmatRON) || !m.data) return v;
  const zile = (Date.parse(ziBucuresti())-Date.parse(m.data))/864e5; if (!(zile>=1 && zile<=4)) return v;
  const investit = m.luna===LUNA() ? m.confirmatRON : 0; return { ...v, investit, ramas:Math.max(0,Math.round((buget-investit)*100)/100), dinAnaliza:m.data };
}
function progresPlanLunar(plan = SNAP?.planuri?.[sumaPlan()] || []){
  const buget = sumaPlan(), {investit,ramas,dinExtras,surse,data} = sumaLuniiVerificata(buget);
  return {confirmat:investit ?? 0, investit, ramasSuma:ramas, complet:ramas===0 && buget>0, dinExtras, surse, data,
    ramas:ramas===null ? [] : plan};
}
// v0.84.1: fără total confirmat, dar cu cumpărări estimate clar peste buget (marjă de 10% pentru curs), luna e acoperită:
// nu mai cerem confirmarea ca și cum n-am ști nimic. Suma rămâne marcată „aproximativ” și se poate confirma din extrase.
// v0.87: banii noi = depunerile reale, pe luni. Cumpărările pot veni și din vânzări (bani mutați), iar planul de pensie are nevoie de bani noi.
// null când nu știm toate depunerile: lipsește extrasul eToro sau ai investit la eToro mai mult decât la data lui.
function baniNoi(){
  if (typeof bilantBani !== 'function') return null;
  if (baniNoi.s === SNAP && baniNoi.b === V?.bilant?.etoro && baniNoi.z === ziBucuresti()) return baniNoi.v;
  const b = bilantBani(); let v = null;
  if (b?.toate && b.total && !b.conturi.some(c=>c.depasit)) { v = {}; for (const c of b.conturi) for (const x of c.flux) if (Number.isFinite(x.lei)) { const l = x.data.slice(0,7); v[l] = (v[l]||0) + x.lei; } }
  baniNoi.s = SNAP; baniNoi.b = V?.bilant?.etoro; baniNoi.z = ziBucuresti(); return baniNoi.v = v;
}
// Luna curentă: cât ai cumpărat (estimat), cât sunt bani noi și bugetul
function lunaBani(){
  if (!M?.istoricRitmInvestitii || SNAP.demo || !planDateComplete()) return null;
  const d = dateRitmAcasa().luni.at(-1), n = baniNoi(); return d.luna===LUNA() && d.buget>0 ? { investit:d.investit||0, buget:d.buget, noi: n ? n[LUNA()]||0 : null } : null;
}
function lunaAcoperita(){
  const x = progresPlanLunar().ramasSuma===null ? lunaBani() : null; if (!x) return null;
  if (x.noi!=null) return x.noi>=x.buget*.97 && x.investit>=x.buget*.9 ? x : null;
  return x.investit>=x.buget*1.1 ? x : null;
}
// ai cumpărat cât bugetul, dar mai ales cu bani din vânzări
function lunaMutata(){ const x = lunaBani(); return x && x.noi!=null && x.investit>=x.buget*.97 && x.noi<x.buget*.9 ? { ...x, lipsa:Math.round(x.buget-Math.max(0,x.noi)) } : null; }
const textMutata = x => `Ai cumpărat de ${S.privat?'•••':nf(x.investit,0)} ${de(x.investit)}lei, dar ${x.noi>=1?`numai ${S.privat?'•••':nf(x.noi,0)} sunt bani noi`:'fără bani noi'}. Restul vine din vânzări.`;
const lunaViitoare = () => LUNI_RO[+ziBucuresti().slice(5,7)%12];
const textAcoperita = x => x.noi!=null ? `Ai pus ${S.privat?'•••':nf(x.noi,0)} ${de(Math.round(x.noi))}lei noi, ${x.noi>x.buget*1.02?'peste':'cât'} bugetul de ${S.privat?'•••':nf(x.buget,0)}. Următoarea cumpărare vine în ${lunaViitoare()}.` : `Ai investit aproximativ ${S.privat?'•••':nf(x.investit,0)} lei, peste bugetul de ${S.privat?'•••':nf(x.buget,0)}. Următoarea cumpărare vine în ${lunaViitoare()}.`;
function extrasLunar(){
  if (!V || doarCitire() || SNAP.demo) return;
  const vechi = V.totalExtras?.data?.startsWith(LUNA()+'-') ? V.totalExtras.lei : null;
  openSheet(`${capFoaie('scut','Total din extrase','Cumpărările lunii calendaristice')}
    <p class="sub">Adună debitele în lei pentru cumpărările executate în conturile incluse, inclusiv pozițiile închise între timp. Exclude depunerile, vânzările și ordinele în așteptare. Folosește suma doar dacă extrasele confirmă totalul în lei.</p>
    <label class="lbl" for="total-extras">Total verificat în lei, la zi</label>
    <input id="total-extras" type="text" inputmode="decimal" value="${!S.privat&&vechi!=null?esc(String(vechi).replace('.',',')):''}" autocomplete="off">
    <p class="sub">Totalul intră în planul de pe acest dispozitiv până se schimbă ziua sau apare o analiză mai nouă. Îl poți verifica din nou după alte cumpărări.</p>
    <button class="btn" data-c="${A('salveazaExtrasLunar')}">Confirmă totalul</button>
    ${V.totalExtras?`<button class="btn ghost" data-c="${A('salveazaExtrasLunar',true)}">Revino la datele brokerilor</button>`:''}`);
}
async function salveazaExtrasLunar(sterge = false){
  if (!V || doarCitire() || SNAP.demo) return;
  const brut = $('total-extras')?.value.trim() || '';
  if (!sterge && !/^\d{1,9}(?:[.,]\d{1,2})?$/.test(brut)) { toast('Introdu suma în lei, cu cel mult două zecimale.'); return; }
  const anterior = V.totalExtras;
  if (sterge) delete V.totalExtras;
  else V.totalExtras = {data:ziBucuresti(), lei:Number(brut.replace(',','.')), verificat:new Date().toISOString()};
  try { await salveazaSeif(); }
  catch { V.totalExtras = anterior; toast('Totalul nu s-a putut salva în seif.'); return; }
  closeSheet(); aplicaProfil(); render();
}
const RITM_LUNI_SCURTE = ['Ian','Feb','Mar','Apr','Mai','Iun','Iul','Aug','Sep','Oct','Noi','Dec'];
const ritmLunaNume = luna => {
  const nume = LUNI_RO[+luna.slice(5)-1];
  return nume[0].toUpperCase()+nume.slice(1);
};
function dateRitmAcasa(){
  const azi = ziBucuresti(), curenta = azi.slice(0,7), buget = sumaPlan();
  const reconstituit = Array.isArray(SNAP.ritmInvestitii) ? SNAP.ritmInvestitii
    : M.istoricRitmInvestitii({azi,operatiuni:SNAP.operatiuni||[]});
  const index = new Map(reconstituit.map(d=>[d.luna,d]));
  const luni = M.luniRitm(curenta).map(luna=>index.get(luna) || {luna,buget:null,investit:null,estimat:false,detalii:[]});
  const ultima = luni.at(-1), exact = sumaLuniiVerificata(buget);
  const p = M.bugetLunar(SNAP,curenta,buget);
  const investit = exact.investit ?? (p.investit>0?p.investit:ultima.investit>0?ultima.investit:null);
  luni[luni.length-1] = {
    ...ultima,buget,investit,dinExtras:exact.dinExtras,estimat:exact.investit===null
  };
  return {curenta,luni};
}
function ritmProcent(d){
  return d.investit!=null && d.buget>0 ? Math.min(100,d.investit/d.buget*100) : null;
}
const ritmRamas = d => ritmProcent(d)==null ? null : Math.max(0,Math.round((d.buget-d.investit)*100)/100);
function centruRitm(d){
  const suma = d.investit==null?'–':S.privat?'•••':nf(d.investit,d.investit%1?2:0);
  const ramas = ritmRamas(d);
  return `<span>${ritmLunaNume(d.luna)}</span><strong class="num${suma.length>6?' lung':''}">${suma}</strong>
    <small>${d.investit==null?'Date indisponibile':d.buget?`din ${lei(d.buget,d.buget%1?2:0)}`:'lei investiți'}</small>
    ${d.luna===LUNA() && !d.estimat && ramas>0?`<small class="ritm-centru-ramas" aria-hidden="true">${lei(ramas,ramas%1?2:0)} rămași</small>`:''}`;
}
function continutRitm(d,curenta){
  const ramas = ritmRamas(d);
  const actuala = d.luna===curenta;
  const stare = d.investit==null ? (actuala?'Date insuficiente':'Istoric indisponibil')
    : actuala && d.estimat ? 'Investit luna asta: încă estimat'
    : ramas==null ? 'Buget istoric indisponibil'
    : ramas===0 ? (d.estimat?'Buget acoperit · estimat':'Buget acoperit')
    : `${lei(ramas,ramas%1?2:0)} ${actuala?'rămași':'sub bugetul lunii'}`;
  const randuri = d.detalii || [];
  const totalRanduri = Math.round(randuri.reduce((s,x)=>s+x.lei,0)*100)/100;
  const rand = x=>`<li><span><b>${esc(x.symbol)}</b><small>${esc(x.broker)}${x.estimat?' · estimat':''}</small></span><strong class="num">${lei(x.lei,x.lei%1?2:0)}</strong></li>`;
  const sursa = d.investit==null ? (actuala?'Analiza nu are încă suficiente date pentru luna curentă.':'Execuțiile lunii nu sunt disponibile.')
    : d.dinExtras ? 'Total verificat din extrase'
    : d.estimat ? 'Total estimat din datele disponibile'
    : d.investit===0 ? 'Nicio cumpărare în istoricul citit' : 'Execuții confirmate la broker';
  return `<div class="ritm-linie-luna"><h3>${ritmLunaNume(d.luna)} ${d.luna.slice(0,4)}</h3>${actuala?'<span class="ritm-curenta">Luna curentă</span>':''}</div>
    <strong class="ritm-ramas num">${stare}</strong><p class="ritm-sursa">${d.investit!=null?ic(d.estimat?'info':'scut'):''}${sursa}</p>
    ${randuri.length?`<div class="ritm-cumparari"><h4>${d.investit!=null && Math.abs(totalRanduri-d.investit)<.02?'Cumpărări':'Detaliile disponibile'}</h4>
      <ul>${randuri.slice(0,2).map(rand).join('')}</ul>${randuri.length>2?`<details><summary>Încă ${randuri.length-2} ${randuri.length===3?'poziție':'poziții'}</summary><ul>${randuri.slice(2).map(rand).join('')}</ul></details>`:''}</div>`
      :d.investit>0?'<p class="ritm-sursa">Detaliile pe poziții nu sunt disponibile pentru această lună.</p>':''}`;
}
// v0.75: pe Acasă, ritmul investițiilor e o bandă: 12 bare (câte una pe lună), luna curentă evidențiată, suma și starea.
// Atingi banda și ajungi în Plan, unde e cercul cu detaliile fiecărei luni.
function ritmBanda(){
  if (!M?.istoricRitmInvestitii) return '';
  const noi = baniNoi(), l0 = dateRitmAcasa().luni, luni = noi ? l0.map((x,i)=>({ ...x, investit:Math.max(0,noi[x.luna]||0)||null, estimat:false, buget:i===11?x.buget:null })) : l0, d = luni.at(-1), p = ritmProcent(d);
  const buget = d.buget || 0, mx = Math.max(Math.min(Math.max(...luni.map(x=>x.investit||0)), buget>0 ? buget*2.5 : Infinity), buget, 1), stiute = luni.filter(x=>x.buget>0).length, facute = luni.filter(x=>ritmProcent(x)>=100).length;
  const stare = p==null ? ['','Fără buget setat'] : p>=100 ? ['ok','Buget acoperit'] : d.investit>0 ? ['sub',`Mai ai ${S.privat?'•••':nf(ritmRamas(d),0)+' lei'}`] : ['sub','Încă nimic luna asta'];
  const k = v => v >= 1000 ? nf(v/1000, v%1000 ? 1 : 0)+'k' : nf(v,0); // sumă scurtă deasupra barei
  // v0.76: fiecare bară are suma deasupra și inițiala lunii dedesubt; linia punctată e bugetul lunar
  return `<button type="button" class="ritm-banda" data-c="${A('go','plan')}" aria-label="Ritmul investițiilor, ultimele 12 luni. ${esc(stare[1])}. Deschide planul.">
    <span class="rb-cap"><b>Ritmul investițiilor</b><small>${noi?`Bani noi, ${luni.filter(x=>x.investit>=buget*.97 && buget>0).length} din 12 luni peste linie`:stiute>1?`${facute} din ${stiute} luni cu bugetul acoperit`:'Ultimele 12 luni'}${buget>0?` · linia: ${S.privat?'•••':nf(buget,0)} lei`:''}</small></span>
    <span class="rb-graf" aria-hidden="true">${buget>0?`<span class="rb-buget" style="--b:${(buget/mx).toFixed(3)}"></span>`:''}
      <span class="rb-bare">${luni.map((x,i)=>{ const v = x.investit, h = v>0 ? Math.min(100, Math.max(4, v/mx*100)) : 0, st = x===d ? 'acum' : ritmProcent(x)>=100 ? 'ok' : v>0 && ritmProcent(x)==null ? 'nec' : v>0 ? 'sub' : 'gol'; // nec = fără buget cunoscut pentru luna aceea
        return `<span class="rb-c ${st}${v>mx*1.01?' taiat':''}" style="--i:${i}"><small class="num">${v>0 ? (S.privat?'•':k(v)) : x.investit==null ? '' : '0'}</small><i style="--h:${h.toFixed(1)}%"></i><em>${esc(ritmLunaNume(x.luna).slice(0,1))}</em></span>`; }).join('')}</span></span>
    <span class="rb-jos"><span><small>${esc(ritmLunaNume(d.luna))}${noi?' · bani noi':d.estimat?' · estimat':''}</small><b class="num">${d.investit==null?'–':S.privat?'•••':nf(d.investit,0)}${d.buget>0?` <em>din ${S.privat?'•••':nf(d.buget,0)} lei</em>`:''}</b></span><span class="rb-st ${stare[0]}">${esc(stare[1])}</span>${ic('chev')}</span>
  </button>`;
}
function ritmAcasa(inPlan=false){
  if (!M?.istoricRitmInvestitii) return '';
  const {curenta,luni} = dateRitmAcasa(), d = luni.find(x=>x.luna===RITM_SELECTAT) || luni.at(-1);
  const procent = ritmProcent(d);
  return `<section class="ritm-acasa" aria-labelledby="ritm-acasa-titlu">
    <div class="ritm-antet"><h2 id="ritm-acasa-titlu">Ritmul investițiilor</h2><p>Tot ce ai cumpărat, și din vânzări · 12 luni</p></div>
    <div class="ritm-continut">
      <div class="ritm-cer">
        <div class="ritm-orbita${procent==null?' fara-tinta':''}" data-ritm-selectat="${d.luna}" data-noswipe>
          <svg viewBox="0 0 320 320" aria-hidden="true"><defs>
            <radialGradient id="ritm-corona"><stop stop-color="#f8c58c" stop-opacity=".18"/><stop offset=".62" stop-color="#927ad2" stop-opacity=".12"/><stop offset="1" stop-color="#675cb0" stop-opacity="0"/></radialGradient>
            <linearGradient id="ritm-progres" x1="30%" y1="0%" x2="95%" y2="100%"><stop stop-color="#f8d19b"/><stop offset=".55" stop-color="#c1b6ff"/><stop offset="1" stop-color="#89d9cb"/></linearGradient>
          </defs>
          <circle cx="160" cy="160" r="118" fill="url(#ritm-corona)"/>
          <circle class="ritm-traseu-an" cx="160" cy="160" r="132"/>
          <circle class="ritm-reper" cx="160" cy="160" r="108"/>
          <circle class="ritm-reper" cx="160" cy="160" r="83"/>
          <circle class="ritm-sina" cx="160" cy="160" r="74"/>
          <circle class="ritm-progres" cx="160" cy="160" r="74" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100-(procent??0)}" transform="rotate(-90 160 160)"/>
          </svg>
          <div class="ritm-centru" aria-live="polite">${centruRitm(d)}</div>
          <div class="ritm-luni" role="group" aria-label="Alege luna pentru detalii">${luni.map((x,i)=>{
            const a = i*Math.PI/6-Math.PI/3, px = 50+41.25*Math.cos(a), py = 50+41.25*Math.sin(a);
            const p = ritmProcent(x), stare = p==null || x.estimat ? 'partial' : p>=100 ? 'acoperit' : 'sub';
            const descriere = x.investit==null ? 'istoric indisponibil' : lei(x.investit)+(x.estimat?' · estimat':'');
            return `<button type="button" class="ritm-luna ${stare}" style="--ritm-x:${px.toFixed(2)}%;--ritm-y:${py.toFixed(2)}%" data-luna-ritm="${x.luna}" aria-pressed="${x.luna===d.luna}" aria-label="${esc(ritmLunaNume(x.luna)+' '+x.luna.slice(0,4)+' · '+descriere)}" aria-controls="ritm-detaliu" data-c="${A('alegeLunaRitm','$el')}"><i aria-hidden="true"></i><span>${RITM_LUNI_SCURTE[+x.luna.slice(5)-1]}</span></button>`;
          }).join('')}</div>
        </div>
        <div class="ritm-legenda"><span><i class="acoperit"></i>Buget acoperit</span><span><i class="sub"></i>Sub buget</span><span><i class="partial"></i>Istoric parțial</span></div>
      </div>
      <div class="ritm-detaliu">
        <div id="ritm-detaliu" aria-live="polite">${continutRitm(d,curenta)}</div>
        ${inPlan?'':`<button type="button" class="btn ghost ritm-plan" data-c="${A('go','plan')}">Vezi planul lunii ${ic('chev')}</button>`}
      </div>
    </div>
  </section>`;
}
function alegeLunaRitm(el){
  const card = el.closest('.ritm-acasa'), {curenta,luni} = dateRitmAcasa();
  const d = luni.find(x=>x.luna===el.dataset.lunaRitm);
  if (!d || el.getAttribute('aria-pressed')==='true') return;
  RITM_SELECTAT = d.luna;
  for (const b of card.querySelectorAll('[data-luna-ritm]')) b.setAttribute('aria-pressed',String(b===el));
  const procent = ritmProcent(d);
  const orbita = card.querySelector('.ritm-orbita');
  orbita.dataset.ritmSelectat = d.luna;
  orbita.classList.toggle('fara-tinta',procent==null);
  card.querySelector('.ritm-progres').setAttribute('stroke-dashoffset',100-(procent??0));
  card.querySelector('.ritm-centru').innerHTML = centruRitm(d);
  card.querySelector('#ritm-detaliu').innerHTML = continutRitm(d,curenta);
  vib();
}
function animaSchimbareRitm(inainte, acum){
  if (!acum || miscareRedusa() || S.fx==='redus' || inainte.dataset.ritmSelectat!==acum.dataset.ritmSelectat
    || inainte.classList.contains('fara-tinta') || acum.classList.contains('fara-tinta')) return;
  const arc = acum.querySelector('.ritm-progres');
  const deLa = inainte.querySelector('.ritm-progres').getAttribute('stroke-dashoffset'), la = arc.getAttribute('stroke-dashoffset');
  if (deLa!==la) arc.animate([{strokeDashoffset:deLa},{strokeDashoffset:la}],{duration:570,easing:'cubic-bezier(.15,.55,.3,1)'});
}
const lunaFacuta = () => lunaBifata(LUNA()) || progresPlanLunar().complet;
function serieLuni(){ // câte luni la rând (până la luna curentă sau cea trecută) ai investit
  let n=0, d=new Date(LUNA()+'-15T00:00:00Z');
  const investita = l => investitLuna(l)>0 || lunaBifata(l);
  if (!investita(LUNA())) d.setUTCMonth(d.getUTCMonth()-1);
  for (let i=0;i<120;i++) { if(!investita(d.toISOString().slice(0,7))) break; n++; d.setUTCMonth(d.getUTCMonth()-1); }
  return n;
}
// ===== Linkuri directe din notificări: #plan, #analiza, #setari, #s=SIMBOL =====
// Aplicația blocată sau încă fără date: ancora așteaptă și se deschide imediat după deblocare (înainte se pierdea).
let ANCORA_ASTEAPTA = '';
function ancora(direct){
  let h = direct;
  if (typeof direct !== 'string') {
    try { h = decodeURIComponent(location.hash.slice(1)); } catch(e) { h = ''; }
  }
  if (typeof direct !== 'string' && location.hash) history.replaceState(null,'',location.pathname+location.search);
  if (!h) h = ANCORA_ASTEAPTA;
  ANCORA_ASTEAPTA = ''; if (!h) return;
  if (!SNAP && h!=='setari' && !(h==='raport' && V && LOADED)) { ANCORA_ASTEAPTA = h.slice(0, 40); return; }
  if (h.startsWith('n=')) { deschideNotif(h.slice(2)); return; }
  if (h.startsWith('s=')) { const sym=h.slice(2); if (/^[A-Z0-9.]{1,12}$/.test(sym) && SNAP.pozitii.some(p=>p.symbol===sym)) { go('azi'); setTimeout(()=>detaliu(sym),60); } else { go('azi'); if (/^[A-Z0-9.]{1,12}$/.test(sym)) setTimeout(()=>toast(`${sym} nu mai e în portofoliu.`), 300); } }
  else if (h==='raport') {
    const sesiune = V, repo = S.repo; go('azi');
    setTimeout(()=>{ if (V === sesiune && S.repo === repo) { raport(); reincarca(); } },60);
  }
  else if (h==='securitate') { go('setari'); setTimeout(()=>pazaDetalii(),60); }
  else if (h==='verificare') { go('azi'); setTimeout(()=>verificare(),60); }
  else if (['plan','analiza','setari','azi','noutati','invata'].includes(h)) go(h);
}
addEventListener('hashchange', ancora);

// ===== „Ce fac azi” =====
function ceFac(){
  const azi = ziBucuresti();
  // v0.69: cu date vechi nu spunem „Totul e pe plan”: întâi analiza nouă
  const av = live() ? dateVechi() : null;
  if (av) return {k:'--warn', tag:'Date vechi', titlu:`Ultima analiză e din ${ziRo(av.data)}`,
    text:`Semnalele și planul de mai jos sunt din ziua aceea. Pornește o analiză nouă ca să vezi ce e de făcut azi.`,
    acts: ePCcitire() ? [] : [['Rulează analiza',['ruleaza']],['Vezi de ce',['automatFoaie']]]};
  if (!planDateComplete()) return {k:'--verifica',tag:'Date de verificat',titlu:'Verifică sursele',text:'Semnalele și planul așteaptă date confirmate de brokeri.',acts:[['Vezi verificarea',['verificare']]]};
  const imp = (SNAP.schimbari||[]).filter(x=>x.important);
  if (imp.length) { const x=imp[0], p=SNAP.pozitii.find(y=>y.symbol===x.symbol);
    const op = x.eticheta==='Oportunitate';
    return {k:op?'--opor':'--verifica', tag:op?'Oportunitate':'Verifică poziția', titlu:op?`${x.symbol} e mai ieftină decât de obicei`:`${x.symbol}: ${x.eticheta.toLowerCase()}`,
      text:(op?p?.oportunitate:p?.atentie?.[0])||'', acts:[op?['Vezi momentul',['momentFoaie',x.symbol]]:[`Vezi ${x.symbol}`,['detaliu',x.symbol]]], extra:imp.length-1}; }
  // oportunitate apărută în timpul zilei (verificarea din oră în oră)
  const opz = intraValid() ? INTRA.pozitii.find(x=>x.oportunitate && !SNAP.pozitii.find(p=>p.symbol===x.symbol)?.oportunitate) : null;
  if (opz) return {k:'--opor', tag:'Oportunitate azi', titlu:`${opz.symbol} e mai ieftină azi`, text:opz.oportunitate+(!lunaFacuta()?' Verifică ce a rămas din planul lunii.':''), acts:[['Vezi momentul',['momentFoaie',opz.symbol]]]};
  const conf = (SNAP.operatiuniNoi||[]).filter(o=>o.tip==='cumparare');
  if (conf.length) return {k:'--acc', tag:'Mișcare în cont', titlu:`Creștere de poziție detectată · ${[...new Set(conf.map(o=>o.symbol))].join(', ')}`,
    text:conf.map(o=>`${o.symbol}: ${nf(o.unitati,4)} unități la ${o.broker}.`).join(' ')+' Planul afișează separat totalurile confirmate.', acts:[]};
  const {ramas, complet, ramasSuma} = progresPlanLunar(), suma = ramas.reduce((a,p)=>a+Math.round(p.suma*100),0)/100;
  const acumOp = ramas.map(l=>SNAP.pozitii.find(p=>p.symbol===l.symbol && p.oportunitate)).find(Boolean); // o cumpărare din plan care e și la un preț bun
  if (!lunaBifata(LUNA()) && ramas.length) return {k:acumOp?'--opor':'--acc', tag:acumOp?'Luna asta, la un preț bun':'Luna asta', luna:true,
    titlu: `Investește ${lei(suma,0)}`,
    text: ramas.map(p=>`${p.symbol} · ${lei(p.suma)} la ${p.broker}`).join(', ')+'.'+(acumOp?` ${acumOp.symbol} e mai ieftină decât de obicei.`:''),
    acts:[acumOp?['Vezi momentul',['momentFoaie',acumOp.symbol]]:['Vezi planul',['go','plan']],['Am cumpărat',['planFacut']]]};
  const op = SNAP.pozitii.find(p=>p.oportunitate);
  if (op) return {k:'--opor', tag:'Oportunitate', titlu:`${op.symbol} e mai ieftină decât de obicei`, text:op.oportunitate, acts:[['Vezi momentul',['momentFoaie',op.symbol]]]};
  const rez = SNAP.pozitii.filter(p=>p.rezultate && (Date.parse(p.rezultate)-Date.parse(azi))/864e5 <= 2 && p.rezultate>=azi);
  if (rez.length) return {k:'--asteapta', tag:'Atenție', titlu:`Rezultate trimestriale: ${rez.map(p=>p.symbol).join(', ')}`, text:'Sunt posibile mișcări mari. Nu cumpăra înainte de rezultate.', acts:[]};
  const mut = !lunaBifata(LUNA()) && lunaMutata();
  if (mut) return {k:'--acc', tag:'Luna asta', luna:true, titlu:`Mai lipsesc ${S.privat?'•••':nf(mut.lipsa,0)} ${de(mut.lipsa)}lei noi`, text:textMutata(mut), acts:[['Vezi planul',['go','plan']]]};
  const acop = !complet && !lunaBifata(LUNA()) && lunaAcoperita();
  if (acop) return {k:'--pos', tag:'Luna e acoperită', luna:true, titlu:'Nimic de cumpărat acum', text:textAcoperita(acop), acts:[]};
  // v0.84: cu cumpărările neconfirmate nu spunem „Totul e pe plan”
  if (ramasSuma===null && !complet && !lunaBifata(LUNA())) return {k:'--asteapta', tag:'De confirmat', luna:true, titlu:'Confirmă cumpărările lunii', text:'Ca să știu cât a mai rămas de investit.',
    acts: ePCcitire()||SNAP.demo ? [['Vezi planul',['go','plan']]] : [['Verifică din extrase',['extrasLunar']],['Vezi planul',['go','plan']]]};
  const gata = complet || lunaBifata(LUNA());
  return {k:'--pos', tag:'Totul e pe plan', luna:true, titlu:'Nimic de făcut azi', text: gata ? `Ai investit luna asta. Următoarea cumpărare vine în ${LUNI_RO[(new Date().getMonth()+1)%12]}.` : 'Nicio acțiune nu e potrivită acum pentru banii rămași.', acts:[]};
}
// v0.57: „Am cumpărat” ștampilează bonurile și închide orbita lunii pe loc; confirmarea reală vine din cont a doua zi.
// Bifa ține doar luna (nu simbolurile), ca înainte.
// v0.85: luna încheiată: orbita se închide, o vibrație scurtă și ce înseamnă banii aceștia peste ani. O singură dată pe lună, pe fiecare
// dispozitiv. Nu oprește atingerile: orice atingere o închide.
function lunaFest(investit, aprox, nota=''){
  document.querySelector('.fest')?.remove(); const pr = P(), n = pr.orizontAni, luna = LUNI_RO[+LUNA().slice(5)-1];
  const f = investit>0 && n>0 && M?.planPensie ? M.planPensie({total:investit,suma:0,ani:n,rata:6,crestere:0,tinta:1})?.capital : null;
  const e = document.createElement('div'); e.className = 'fest'; e.setAttribute('role','status');
  e.innerHTML = `<div class="fest-c"><svg viewBox="0 0 120 120" aria-hidden="true">${Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30} 60 60)"><circle class="f-sc" cx="60" cy="12" r="${i%3?1.6:2.6}" style="--i:${i}"/></g>`).join('')}<circle cx="60" cy="60" r="36" class="f-fund"/><circle cx="60" cy="60" r="36" pathLength="100" class="f-inel" transform="rotate(-90 60 60)"/><path d="m46 61 9.5 9.5L75 51" pathLength="100" class="f-bifa"/></svg>
    <b class="fest-t">Luna ${luna} e încheiată</b><span class="num">${investit>0?`Ai pus ${aprox?'aproximativ ':''}${S.privat?'•••':nf(investit,0)} lei.`:'Ai cumpărat tot ce era în plan.'}</span>
    ${f?`<small class="num">Peste ${n} ${de(n)}${n===1?'an':'ani'} pot fi cam ${plei(f)} lei, în banii de azi, la 6% pe an.</small>`:''}${nota?`<small>${esc(nota)}</small>`:''}</div>`;
  document.body.appendChild(e); requestAnimationFrame(()=>e.classList.add('on')); try { navigator.vibrate?.([14,70,14,70,36]); } catch(x){}
  const gata = () => { if (e._g) return; e._g = 1; removeEventListener('pointerdown', gata, true); removeEventListener('keydown', gata, true); clearTimeout(t); e.classList.remove('on'); setTimeout(()=>e.remove(), 320); }, t = setTimeout(gata, 4600);
  setTimeout(()=>{ if (!e._g) { addEventListener('pointerdown', gata, true); addEventListener('keydown', gata, true); } }, 350);
}
function festProgram(){
  if (festProgram.t || VIEW!=='azi' || !V || !SNAP || SNAP.demo || S.lunaFest===LUNA() || ePCcitire() || doarCitire()) return;
  festProgram.t = setTimeout(()=>{ festProgram.t = 0; if (VIEW!=='azi' || !V || !SNAP || SHEET_ON() || POV || document.hidden || !planDateComplete() || dateVechi() || S.lunaFest===LUNA()) return;
    const p = progresPlanLunar(), ac = lunaAcoperita(); if (!p.complet && !ac || lunaMutata()) return;
    S.lunaFest = LUNA(); save(); lunaFest(ac ? ac.noi ?? ac.investit : p.investit, !!ac && ac.noi==null); }, 1800);
}
let STAMPILA = false;
function planFacut(){
  if (!SNAP || lunaFacuta()) return;
  const azi = ziBucuresti(), luna = azi.slice(0,7), {ramas} = progresPlanLunar();
  if (!ramas.length) return;
  vib();
  for (const l of ramas) { const p=SNAP.pozitii.find(x=>x.symbol===l.symbol), e=SNAP.pozitii.find(x=>x.etf);
    J.unshift({id:Date.now()+Math.random(),data:azi,symbol:l.symbol,actiune:'cumparat',semnal:p?.semnal||'adauga',pret:p?.ind?.pret??null,pretETF:e?.ind?.pret??null,nota:`Planul lunii: ${l.suma} lei`}); }
  saveJ(); S.planFacut=luna; S.luniFacute=[...new Set([...(S.luniFacute||[]),luna])].slice(-120); save(); STAMPILA = true; render(); STAMPILA = false; S.lunaFest = luna; save(); const pus = ramas.reduce((x,l)=>x+l.suma,0)+(progresPlanLunar().investit||0); setTimeout(()=>{ if (V) lunaFest(pus, false, 'Confirmarea apare după ce brokerul raportează cumpărările.'); }, miscareRedusa()?0:650);
}

// ===== Ora surselor + verificarea sumelor =====
function stareVerificare(v){
  const e = v?.etoro;
  if (v?.t212?.ok===false || e?.abatereTotal || e?.abateri?.length || Math.abs(e?.difPct)>3) return 'abateri';
  return v?.ok===true ? 'ok' : 'partial';
}
function surseLinie(){
  const o = SNAP.ora || {}, v = SNAP.verificare, ora = iso => iso ? new Date(iso).toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit'}) : null;
  const parti = [o.t212&&`Trading 212 ${ora(o.t212)}`, o.etoro&&`eToro ${ora(o.etoro)}`, o.bnr&&`BNR ${ziRo(o.bnr,false)}`, o.preturi&&`prețuri ${ziRo(o.preturi,false)}`].filter(Boolean);
  if (!parti.length && !v) return '';
  const stare = stareVerificare(v), ok = stare==='ok' && !SNAP.bunSimt?.length;
  const eticheta = stare==='abateri'?'⚠ Diferențe de verificat':stare==='partial'?'Verificare parțială':ok?'✓ Verificat cu brokerii':'Detalii de verificat';
  const badge = !v ? '' : `<button class="link" style="color:var(${ok?'--pos':'--warn'});font-size:var(--t1)" data-c="${A('verificare')}">${eticheta}</button>`;
  return `<div class="surse num">${parti.map(x=>`<span class="sch">${esc(x)}</span>`).join('')}${badge}</div>`;
}
function verificare(){
  const v = SNAP.verificare || {}, t = v.t212, e = v.etoro, stare = stareVerificare(v);
  openSheet(`${capFoaie('scut','Verificarea sumelor','cum se potrivesc cifrele','--pos')}
  <div class="sub" style="margin-bottom:12px">La fiecare analiză, suma calculată de aplicație e comparată cu cea raportată de broker. Așa se vede imediat o poziție lipsă sau numărată greșit.</div>
  ${t?`<div class="kv num"><span>Trading 212, calculat</span><span>${lei(t.calculat)}</span><span>Trading 212, raportat de broker</span><span>${lei(t.raportat)}</span>
    <span>Diferență</span><span class="${t.ok?'pos':'neg'}">${sg(t.difPct,2)}% ${t.ok?'✓':'⚠'}</span></div>`:'<div class="sub">Trading 212: soldul nu a putut fi citit la ultima analiză.</div>'}
  ${e?`<div class="kv num" style="margin-top:12px"><span>eToro, poziții citite</span><span>${e.pozitii}</span><span>Nerecunoscute</span><span class="${e.nerecunoscute.length?'neg':'pos'}">${e.nerecunoscute.length?esc(e.nerecunoscute.join(', ')):'niciuna ✓'}</span>
    ${e.raportatUSD!=null?`<span>eToro, unități × preț</span><span>$${nf(e.calculatUSD)}</span><span>eToro, raportat de API</span><span>$${nf(e.raportatUSD)}</span><span>Diferență</span><span class="${Math.abs(e.difPct)<=3?'pos':'neg'}">${sg(e.difPct,2)}%</span>`:''}</div>
    ${e.raportatUSD!=null?`<div class="sub" style="margin-top:4px">Totalul folosește valoarea raportată de eToro. Comparația după unități și preț acoperă ${Number.isFinite(e.comparate)?`${e.comparate} din ${e.pozitii} poziții`:'pozițiile cu date comparabile'}.</div>`:''}
    ${e.necomparabile?.length?`<div class="sub" style="margin-top:8px">Fără date comparabile: ${esc(e.necomparabile.join(', '))}. Valorile raportate de broker rămân incluse.</div>`:''}
    ${e.abateri?.length?`<div class="sub" style="margin-top:8px">Abateri pe poziții: ${e.abateri.map(x=>`${esc(x.symbol)} (${sg(x.difPct,2)}%)`).join(', ')}.</div>`:''}`:''}
  ${SNAP.bunSimt?`<div class="lbl" style="margin-top:16px">Verificări de bun-simț</div>${SNAP.bunSimt.length?SNAP.bunSimt.map(x=>`<div class="al warn" style="margin-top:8px">${esc(x.text)}</div>`).join(''):'<div class="sub" style="margin-top:4px;color:var(--pos)">✓ Totul se leagă: valori, costuri, cursuri, ponderi, mișcarea față de ieri.</div>'}`:''}
  ${stare==='abateri'?'<div class="al err" style="margin-top:12px">O diferență depășește toleranța verificării. Compară pozițiile indicate și ora cotațiilor cu datele din broker.</div>':stare==='partial'?'<div class="sub" style="margin-top:12px">Acoperirea verificării este incompletă.</div>':''}
  <button class="btn ghost" style="margin-top:16px" data-c="${A('closeSheet')}">Închide</button>`);
}

// ===== Azi =====
// Un singur cont: aceleași poziții, cu valorile, câștigul și ponderea doar din contul ales.
// Semnalele rămân cele calculate pe tot portofoliul (riscul real e cel cumulat).
const CONTURI = [['toate','Ambele'],['Trading 212','Trading 212'],['eToro','eToro']];
// v0.43: arată dacă costul în lei al pozițiilor eToro e la cursul BNR din ziua cumpărării (corect) sau la cel de azi (și de ce).
function costEtoroHTML(){
  const d = SNAP?.costEtoroDiag; if (!d?.pozitii) return '';
  if (d.laCumparare===d.pozitii) return `<div class="sub" style="margin-top:8px">Câștigul în lei include cursul: costul e la cursul BNR din ziua fiecărei cumpărări (${d.pozitii} din ${d.pozitii} poziții).</div>`;
  const de = [d.faraData?.length?`fără data cumpărării de la eToro: ${d.faraData.map(esc).join(', ')}`:'', d.faraCurs?.length?`fără cursul BNR din ziua cumpărării: ${d.faraCurs.map(esc).join(', ')}`:'', d.aniLipsa?.length?`arhiva BNR pe ${d.aniLipsa.map(x=>esc(x.an)).join(', ')} n-a răspuns`:''].filter(Boolean).join('; ');
  return `<div class="sub" style="margin-top:8px"><b style="color:var(--warn)">Costul în lei e la cursul de azi pentru ${d.pozitii-d.laCumparare} din ${d.pozitii} poziții</b>, deci câștigul lor în lei nu include cursul dolarului${de?` (${de})`:''}. Se reîncearcă la fiecare analiză completă.</div>`;
}
// v0.73: valoarea de acum. Analiza completă (seara) dă cantitățile, costurile și valoarea de atunci. Verificarea rapidă din timpul
// zilei (la 30 de minute sau la „Actualizează”) dă prețul de acum al fiecărei poziții: factorul = preț acum / preț din analiză
// (× cursul de acum / cursul de atunci, când analiza e de ieri). Cantitățile rămân cele din analiză, ca să rămână corect și câștigul:
// o cumpărare de azi intră cu tot cu cost la analiza de seară. Prețurile marcate „de verificat” (mișcări imposibile) nu se folosesc.
// v0.76.1: un preț din verificarea de azi e folosit doar dacă e plauzibil: nemarcat „de verificat”, pozitiv și cel mult
// de două ori mai mare sau la jumătate față de analiză. Aceeași regulă pentru valoare și pentru „azi” (înainte, un preț 0
// era ignorat la valoare, dar apărea ca −100% la mișcarea zilei).
function intraOk(x){ return !!x && !x.deVerificat && x.fs > .5 && x.fs < 2 && !(x.pret != null && !(x.pret > 0)) && Number.isFinite(x.var) && x.var > -50 && x.var < 100; }
function intraDubioase(){ return intraValid() && Array.isArray(INTRA.pozitii) ? INTRA.pozitii.filter(x => x && !intraOk(x) && SNAP.pozitii.some(p => p.symbol === x.symbol && !p.virtual)) : []; }
function factorLive(sym){
  if (!intraValid()) return null;
  const x = INTRA.pozitii.find(y=>y.symbol===sym);
  if (!intraOk(x)) return null;
  const fx = ziBucuresti(new Date(SNAP.generat)) < ziBucuresti() && Number.isFinite(x.var) && Number.isFinite(x.varLei) ? (1+x.varLei/100)/(1+x.var/100) : 1;
  const f = x.fs*fx; return f>0.5 && f<2 ? {f, usd:x.fs} : null;
}
function pozLive(p){
  const k = factorLive(p.symbol); if (!k || Math.abs(k.f-1) < 1e-9) return p;
  const brokers = p.brokers.map(b=>({...b, valueRON:b.valueRON*k.f, ...(b.valueUSD!=null?{valueUSD:b.valueUSD*k.usd}:{})}));
  const v = p.valueRON*k.f, cost = p.brokers.every(b=>b.costRON>0);
  return {...p, brokers, valueRON:v, pnlRON:cost?v-p.costRON:null, pnlPct:cost?(v/p.costRON-1)*100:null, live:true};
}
const pretLive = () => intraValid() && SNAP.pozitii.some(p=>factorLive(p.symbol));
function vedereCont(C){
  if (C==='toate') {
    if (!pretLive()) return { poz: SNAP.pozitii, total: SNAP.totalRON, cost: SNAP.costRON };
    const poz = SNAP.pozitii.map(pozLive), total = poz.reduce((a,p)=>a+p.valueRON,0);
    return { poz: poz.map(p=>({...p, pondere: total ? p.valueRON/total*100 : 0})), total, cost: SNAP.costRON, live: INTRA.generat };
  }
  const poz = SNAP.pozitii.filter(p=>p.brokers.some(b=>b.broker===C)).map(pozLive).map(p=>{
    const bs = p.brokers.filter(b=>b.broker===C), sum = k => bs.reduce((a,b)=>a+(b[k]||0),0);
    const v = sum('valueRON'), c = sum('costRON');
    return { ...p, brokers:bs, valueRON:v, costRON:c, pnlRON:c>0?v-c:null, pnlPct:c>0?(v/c-1)*100:null, valueUSD:bs.every(b=>b.valueUSD!=null)?sum('valueUSD'):null, costUSD:bs.every(b=>b.costUSD!=null)?sum('costUSD'):null, peCont:true };
  });
  const total = poz.reduce((a,p)=>a+p.valueRON,0), cost = poz.reduce((a,p)=>a+p.costRON,0);
  poz.forEach(p=>p.pondere = total ? p.valueRON/total*100 : 0);
  const usd = poz.length && poz.every(p=>p.valueUSD!=null && p.costUSD!=null) ? { v: poz.reduce((a,p)=>a+p.valueUSD,0), c: poz.reduce((a,p)=>a+p.costUSD,0) } : null;
  return { poz, total, cost, usd, ...(pretLive() ? { live: INTRA.generat } : {}) };
}
function castigPePozitii(VC){
  const costComplet = VC.poz.every(p=>p.brokers?.length && p.brokers.every(b=>Number.isFinite(b.costRON) && b.costRON>0));
  const lei = costComplet && VC.cost>0 ? VC.total-VC.cost : null;
  return {lei, pct:lei==null ? null : lei/VC.cost*100, estimat:VC.poz.some(p=>
    (p.brokers||[]).some(b=>b.broker==='eToro' ? b.costCurs!=='BNR la cumpărare' : b.contValuta && b.contValuta!=='RON'))};
}
// ===== Identitatea: „nucleu și sateliți”. Fiecare iconiță are satelitul ei (punctul colorat). =====
const ICO = {
  // v0.54: iconițele sectoarelor și simbolurile care înlocuiesc caracterele de text (▲▼ › ✓)
  cip:'<path class="f" d="M6.5 9A2.5 2.5 0 0 1 9 6.5h6A2.5 2.5 0 0 1 17.5 9v6a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 15z"/><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/><circle class="s" cx="12" cy="12" r="1.6"/>',
  avion:'<path class="f" d="M10.5 20.5 12 17l4.5 1.5v-1.6L13.2 14l.3-4.4 6.2 2.4v-1.8L13.6 6.5V4.3a1.6 1.6 0 0 0-3.2 0v2.2L4.3 10.2V12l6.2-2.4.3 4.4-3.3 2.9v1.6L12 17z"/><path d="M10.5 20.5 12 17l4.5 1.5v-1.6L13.2 14l.3-4.4 6.2 2.4v-1.8L13.6 6.5V4.3a1.6 1.6 0 0 0-3.2 0v2.2L4.3 10.2V12l6.2-2.4.3 4.4-3.3 2.9v1.6L12 17"/>',
  controller:'<path class="f" d="M7.5 7h9a4.5 4.5 0 0 1 4.4 5.4l-.9 4.3a2.3 2.3 0 0 1-3.9 1.1L14.5 16h-5l-1.6 1.8a2.3 2.3 0 0 1-3.9-1.1l-.9-4.3A4.5 4.5 0 0 1 7.5 7z"/><path d="M8 10.5v3M6.5 12h3"/><circle class="s" cx="16" cy="11.5" r="1.4"/>',
  sacosa:'<path class="f" d="M5.5 8.5h13l-1 11h-11z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
  fulger:'<path class="f" d="M13 3 5.5 13.5H11L10 21l8-11h-5.5z"/><path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5z"/>',
  banca:'<path class="f" d="M3.5 9 12 4l8.5 5z"/><path d="M5.5 10.5v6M9.8 10.5v6M14.2 10.5v6M18.5 10.5v6M3.5 19.5h17"/><circle class="s" cx="12" cy="7" r="1.2"/>',
  chev:'<path d="m9.5 6 6 6-6 6"/>',
  bifa:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  clopot:'<path class="f" d="M6 11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><circle class="s" cx="18.5" cy="4.5" r="1.8"/>',
  ecran:'<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/><circle class="s" cx="17" cy="8" r="1.6"/>',
  azi:'<path class="f" d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M10 20.5v-5h4v5"/><circle class="s" cx="19" cy="4.5" r="1.8"/>',
  plan:'<path class="f" d="M4 20h3.5v-6H4zM10.25 20h3.5v-9h-3.5zM16.5 20H20v-11h-3.5z"/><path d="M4 10 10 5.5l3.5 2.5L19 4"/><circle class="s" cx="20" cy="3.5" r="1.8"/>',
  analiza:'<path class="f" d="M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/><path d="M2.6 14.9c-.7-2 3.7-5.2 9.4-6.8s9.4-1.1 9.9.9-3.6 5.4-9.4 7-9.3 1-9.9-1.1z"/><circle class="s" cx="20.3" cy="8.4" r="1.8"/>',
  play:'<path d="M8 5.5v13l10.5-6.5z"/>',
  jos:'<path d="M6 9.5l6 6 6-6"/>',
  invata:'<path class="f" d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6V16c3 2.6 8 2.6 11 0v-4.4M21.5 9.5v5"/><circle class="s" cx="21.5" cy="16.8" r="1.7"/>',
  setari:'<path class="f" d="M19.04 9.71 L21.38 9.94 L21.38 14.06 L19.04 14.29 L18.59 15.36 L20.09 17.18 L17.18 20.09 L15.36 18.59 L14.29 19.04 L14.06 21.38 L9.94 21.38 L9.71 19.04 L8.64 18.59 L6.82 20.09 L3.91 17.18 L5.41 15.36 L4.96 14.29 L2.62 14.06 L2.62 9.94 L4.96 9.71 L5.41 8.64 L3.91 6.82 L6.82 3.91 L8.64 5.41 L9.71 4.96 L9.94 2.62 L14.06 2.62 L14.29 4.96 L15.36 5.41 L17.18 3.91 L20.09 6.82 L18.59 8.64Z"/><path d="M19.04 9.71 L21.38 9.94 L21.38 14.06 L19.04 14.29 L18.59 15.36 L20.09 17.18 L17.18 20.09 L15.36 18.59 L14.29 19.04 L14.06 21.38 L9.94 21.38 L9.71 19.04 L8.64 18.59 L6.82 20.09 L3.91 17.18 L5.41 15.36 L4.96 14.29 L2.62 14.06 L2.62 9.94 L4.96 9.71 L5.41 8.64 L3.91 6.82 L6.82 3.91 L8.64 5.41 L9.71 4.96 L9.94 2.62 L14.06 2.62 L14.29 4.96 L15.36 5.41 L17.18 3.91 L20.09 6.82 L18.59 8.64Z"/><circle cx="12" cy="12" r="3.2"/><circle class="s" cx="12" cy="12" r="1.3"/>',
  refresh:'<path class="f" d="M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z"/><path d="M19.5 8.5A8 8 0 0 0 4.6 9M4.5 15.5A8 8 0 0 0 19.4 15M19.5 4v4.5H15M4.5 20v-4.5H9"/>',
  lacat:'<path class="f" d="M5 11.5A1.5 1.5 0 0 1 6.5 10h11a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5z"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/><circle class="s" cx="12" cy="15.5" r="1.8"/>',
  harta:'<path class="f" d="M3.5 4.5h9v15h-9zM14 4.5h6.5v8H14zM14 14h6.5v5.5H14z"/><circle class="s" cx="17.25" cy="8.5" r="1.5"/>',
  bec:'<path d="M9 17h6v-2.2a6 6 0 1 0-6 0z"/><path d="M10 20.5h4"/><circle class="s" cx="12" cy="9.5" r="1.6"/>',
  lista:'<path class="f" d="M3.5 5h3v3h-3zM3.5 10.5h3v3h-3zM3.5 16h3v3h-3z"/><path d="M9.5 6.5h11M9.5 12h11M9.5 17.5h11"/>',
  raport:'<path class="f" d="M6 3h8.5L19 7.5V21H6z"/><path d="M14.5 3v4.5H19M9 12h7M9 16h5"/><circle class="s" cx="17" cy="18.5" r="1.5"/>',
  puls:'<path d="M3 12h4l2.2-5 4 10 2.2-5H21"/><circle class="s" cx="21" cy="12" r="1.6"/>',
  inima:'<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/><circle class="s" cx="12" cy="12.5" r="1.7"/>',
  trofeu:'<path class="f" d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.6M17 6h2.5a2.5 2.5 0 0 1-2.6 3.6M12 14v3.5M8.5 20.5h7"/><circle class="s" cx="12" cy="7.5" r="1.5"/>',
  monede:'<ellipse cx="9.5" cy="7.5" rx="5.5" ry="2.5"/><path d="M4 7.5v4c0 1.4 2.5 2.5 5.5 2.5M4 11.5v4c0 1.4 2.5 2.5 5.5 2.5"/><ellipse cx="15.5" cy="14" rx="5" ry="2.3"/><path d="M10.5 14v3.7c0 1.3 2.2 2.3 5 2.3s5-1 5-2.3V14"/><circle class="s" cx="19.5" cy="5" r="1.6"/>',
  descarca:'<path d="M12 4v10.5M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 16.5v1.5a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-1.5"/><circle class="s" cx="12" cy="4" r="1.4"/>',
  tinta:'<path class="f" d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z"/><path d="M12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z"/><circle class="s" cx="12" cy="12" r="1.8"/>',
  glob:'<path class="f" d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5M12 3.5C9.6 5.9 8.5 8.8 8.5 12s1.1 6.1 3.5 8.5"/>',
  carte:'<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5c-3.5-.5-6.5 0-8.5 1.5z"/><path d="M12 6.5V20"/><circle class="s" cx="16.5" cy="10" r="1.5"/>',
  calendar:'<path class="f" d="M3.5 9h17v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z"/><path d="M3.5 9V6.5A1.5 1.5 0 0 1 5 5h14a1.5 1.5 0 0 1 1.5 1.5V9M8 3v4M16 3v4"/><circle class="s" cx="15.5" cy="15" r="1.8"/>',
  scut:'<path class="f" d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  paleta:'<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.6-1.8-.3-1.3.7-2.2 1.9-2.2H18a2.5 2.5 0 0 0 2.5-2.5A8.5 8.5 0 0 0 12 3.5z"/><circle cx="7.8" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle class="s" cx="15" cy="8" r="1.5"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/><circle class="s" cx="12" cy="12" r="1.4"/>',
  info:'<path class="f" d="M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z"/><path d="M12 11v5.5"/><circle class="s" cx="12" cy="7.8" r="1.3"/>',
  mana:'<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V5.5a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6.5 7-2.4 0-4-1.2-5.2-3l-2.3-3.7a1.5 1.5 0 0 1 2.5-1.6L8 14"/><circle class="s" cx="20" cy="4" r="1.4"/>',
  racheta:'<path d="M14 4c3.5 0 6 2.5 6 6-1.5 3-4.5 6-8 7.5L6.5 12C8 8.5 11 5.5 14 4z"/><path d="M6.5 12 4 11.5 6 8.5h3.5M12 17.5l.5 2.5 3-2V14.5M5.5 15.5c-1.5 1-2 3-2 5 2 0 4-.5 5-2"/><circle class="s" cx="14.5" cy="9.5" r="1.7"/>',
  nucleu:'<circle cx="12" cy="12" r="3.6"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)"/><circle class="s" cx="21.3" cy="12" r="1.5"/>',
  lupa:'<path class="f" d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z"/><path d="m15.5 15.5 5 5M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z"/><circle class="s" cx="8.4" cy="8.4" r="1.3"/>',
  portofel:'<path class="f" d="M3.5 7.5h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 7.5 15 3.5l1 4M16 14h4.5"/><circle class="s" cx="16.5" cy="14" r="1.4"/>',
  profil:'<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1-3.8 4-5.5 7.5-5.5s6.5 1.7 7.5 5.5"/><circle class="s" cx="18.5" cy="5" r="1.5"/>',
  alerta:'<path class="f" d="M12 3.5 21 19.5H3z"/><path d="M12 10v4"/><circle class="s" cx="12" cy="16.8" r="1.3"/>',
  extern:'<path d="M14 4h6v6M20 4l-8.5 8.5"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  ochi:'<path class="f" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/><circle class="s" cx="12" cy="12" r="1.3"/>',
  stea:'<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/><circle class="s" cx="12" cy="12" r="1.4"/>',
};
const ic = (n, c='') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]||''}</svg>`;
// Titlurile secțiunilor primesc automat iconița potrivită.
const SEC_ICO = [[/Ce acțiuni pot/,'lista'],[/ETF-uri pentru/,'nucleu'],[/Lecția zilei/,'bec'],[/Bazele/,'carte'],[/Strategia/,'nucleu'],[/Cum citești/,'puls'],[/Costuri și taxe/,'monede'],[/Psihologia/,'inima'],[/Instrumente/,'scut'],[/Dicționar/,'carte'],[/Harta/,'harta'],[/Riscuri și praguri/,'bec'],[/Poziți/,'lista'],[/Probleme/,'alerta'],[/Profilul/,'profil'],[/Ce cumperi/,'portofel'],[/Unde poți ajunge/,'racheta'],[/ETF-ul de bază/,'nucleu'],[/De ce/,'carte'],
  [/Sănătatea/,'inima'],[/față de (totul|VWCE|EUNL|XDWD|SXR8)/i,'trofeu'],[/De unde vine/,'monede'],[/se mișcă/,'puls'],[/Alocare/,'tinta'],[/Calendar/,'calendar'],[/Monede/,'glob'],[/Școala/,'carte'],[/Decizii/,'raport'],[/Impozit/,'raport'],[/Conturi/,'portofel'],[/ambele conturi/,'link'],
  [/Conexiuni/,'link'],[/Securitate/,'scut'],[/Drepturi de autor/,'carte'],[/Aspect/,'paleta'],[/Gesturi/,'mana'],[/Pornire/,'racheta'],
  // v0.53: fiecare secțiune are iconița ei
  [/Raportul de dimineață|Rapoarte|Fundamentale/,'raport'],[/Lecția potrivită|Exersează și aplică|Idei noi/,'bec'],[/Drumul tău|Perspectiva/,'racheta'],[/^Analiza/,'puls'],[/Notificări|Noutăți/,'clopot'],
  [/^Aplicația/,'ecran'],[/Galaxia/,'analiza'],[/Piața/,'puls'],[/Cum merg banii|^Costuri|Dividende/,'monede'],[/Riscul|Alertă/,'alerta'],[/Randamentul/,'trofeu'],[/Indicatorii/,'puls'],[/Din acțiunile/,'lista'],[/Detalii/,'info'],[/Cât a nimerit/,'trofeu']];
function iconiteSectiuni(root=document){
  root.querySelectorAll('.sec h2').forEach(h=>{ if (h.dataset.ic) return; const t=h.textContent, m=SEC_ICO.find(([re])=>re.test(t)); if (m) { h.insertAdjacentHTML('afterbegin', ic(m[1],'sic')); h.dataset.ic=1; } });
  // v0.53: într-o grilă de casete, o casetă rămasă singură pe rând (urmată de una lată sau ultima) se lățește, fără gaură în dreapta
  root.querySelectorAll('.bento').forEach(b=>{ let col=0; const t=[...b.children].filter(x=>x.classList.contains('tile'));
    t.forEach((x,i)=>{ x.classList.remove('lat2'); const lat=x.classList.contains('lat'); if (lat) { col=0; return; }
      if (col===0 && (!t[i+1] || t[i+1].classList.contains('lat'))) { x.classList.add('lat2'); return; } col=(col+1)%2; }); });
}
// Butoanele brokerilor, cu metoda verificată pe telefon (Honor 90, oct. 2026):
// eToro: linkul web al portofoliului trimis direct aplicației → se deschide aplicația.
// Trading 212: aplicația nu acceptă să fie pornită dintr-o pagină web (9 metode încercate în 0.16.x), deci butonul
// deschide pagina ei din Magazin Play, de unde apeși „Deschide”. Pe calculator: site-ul.
const BROKER = {
  t212: { nume:'Trading 212', pkg:'com.avuscapital.trading212', web:'https://app.trading212.com', prinPlay:true },
  etoro:{ nume:'eToro', pkg:'com.etoro.openbook', cale:'www.etoro.com/portfolio', web:'https://www.etoro.com/portfolio' } };
const eAndroid = () => /Android/i.test(navigator.userAgent);
const PLAY = k => 'https://play.google.com/store/apps/details?id='+BROKER[k].pkg;
// Metode noi pentru Trading 212 (v0.29), diferite de cele 9 încercate în 0.16: le încerci pe telefon, iar cea care merge rămâne.
const T212_PKG = 'com.avuscapital.trading212';
const T212_METODE = {
  J: ['Deschidere directă după pachet', `intent:#Intent;action=android.intent.action.VIEW;package=${T212_PKG};end`],
  K: ['Schema cu numele pachetului', `intent://open#Intent;scheme=${T212_PKG};package=${T212_PKG};end`],
  L: ['Pagina unui ETF pe trading212.com', `intent://www.trading212.com/trading-instruments/invest/VWCE.DE#Intent;scheme=https;package=${T212_PKG};end`],
  M: ['Pagina Invest pe trading212.com', `intent://www.trading212.com/invest#Intent;scheme=https;package=${T212_PKG};end`],
  N: ['Link de aplicație (page.link)', `intent://trading212.page.link/#Intent;scheme=https;package=${T212_PKG};end`],
  O: ['Link de aplicație (app.link)', `intent://trading212.app.link/#Intent;scheme=https;package=${T212_PKG};end`],
  P: ['Pagina de autentificare din aplicația web', `intent://app.trading212.com/login#Intent;scheme=https;package=${T212_PKG};end`] };
const t212Domeniu = d => `intent://${d}/#Intent;scheme=https;package=${T212_PKG};end`;
// Implicit: metoda L (pagina VWCE pe trading212.com), verificată pe telefon. „play” = înapoi la Magazin Play.
const t212M = () => S.t212Metoda || 'L';
function t212Link(){ const m=t212M(); if (m==='play') return null; if (m.startsWith('D:')) return t212Domeniu(m.slice(2)); return T212_METODE[m]?.[1] || null; }
function linkBroker(k){ const b=BROKER[k]; if (!eAndroid()) return b.web;
  if (k==='t212' && t212Link()) return t212Link().replace(';end', `;S.browser_fallback_url=${encodeURIComponent(PLAY(k))};end`);
  return b.prinPlay ? `intent://launch?id=${b.pkg}#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=${encodeURIComponent(PLAY(k))};end`
    : `intent://${b.cale}#Intent;scheme=https;package=${b.pkg};S.browser_fallback_url=${encodeURIComponent(PLAY(k))};end`; }
const butonBroker = k => `<a class="brk ${k}" href="${esc(linkBroker(k))}" ${eAndroid()?'':'target="_blank" rel="noopener noreferrer"'} data-c="${A('vib')}"><span class="bm">${k==='t212'?'212':'eT'}</span><span><b>${BROKER[k].nume}</b><small>${eAndroid()&&BROKER[k].prinPlay&&!(k==='t212'&&t212Link())?'prin Magazin Play':'Deschide aplicația'}</small></span>${ic('extern','ex')}</a>`;
const butoaneBrokeri = () => `<div class="brks">${butonBroker('t212')}${butonBroker('etoro')}</div>`;

function laboratorT212(){
  const dom = S.t212Dom || '';
  foaie(`${capFoaie('extern','Deschide Trading 212 direct','Metode noi, încercate pe telefonul tău')}
    <p style="color:var(--ink2);font-size:var(--t2);line-height:1.6;margin:0 0 8px">Trading 212 nu spune public ce linkuri acceptă aplicația. Încearcă pe rând metodele de mai jos.</p>
    <ul class="m" style="font-size:var(--t2);color:var(--ink2);line-height:1.6;margin:0 0 12px;padding-left:20px"><li>Dacă se deschide aplicația Trading 212, revino aici și apasă „A mers”.</li><li>Dacă nu se întâmplă nimic, treci la următoarea.</li><li>Metoda care merge rămâne pe butonul Trading 212 din toată aplicația.</li></ul>
    <div class="card grp">${Object.entries(T212_METODE).map(([k,[t,u]])=>`<div class="it" style="--k:var(${t212M()===k?'--pos':'--acc'})"><span class="ib2"><b class="fd">${k}</b></span><span class="tx"><b>${t}</b>${t212M()===k?`<small style="color:var(--pos)">${S.t212Metoda?'folosită acum':'folosită acum, implicit'}</small>`:''}</span>
      <span style="display:flex;gap:8px;flex:none"><a class="btn ghost sm" style="margin:0;text-decoration:none" href="${esc(u)}">Încearcă</a><button class="btn sm" style="margin:0" data-c="${A('t212Metoda',k)}">A mers</button></span></div>`).join('')}</div>
    <div class="lbl" style="margin-top:16px">Metoda sigură: linkurile acceptate de aplicație</div>
    <ol class="m" style="font-size:var(--t2);color:var(--ink2);line-height:1.6;margin:8px 0;padding-left:20px"><li>Deschide Setările telefonului → Aplicații → Trading 212.</li><li>Intră la „Deschide în mod implicit” (pe Honor: „Deschide linkurile acceptate”).</li><li>Uită-te la „Linkuri acceptate” sau „Adaugă link”: acolo apar adresele pe care aplicația le acceptă.</li><li>Scrie mai jos una dintre ele (de exemplu www.trading212.com) și apasă „Încearcă”.</li></ol>
    <input id="t212d" value="${esc(dom)}" placeholder="adresa din listă, de exemplu www.trading212.com" autocomplete="off" autocapitalize="off" data-in="${A('t212Dom','$val')}">
    <div style="display:flex;gap:8px"><a class="btn ghost" id="t212dl" style="flex:1;text-decoration:none;text-align:center" href="${esc(dom?t212Domeniu(dom):'#')}">Încearcă adresa</a><button class="btn" style="flex:1" data-c="${A('t212Metoda','D:'+dom)}" ${dom?'':'disabled'}>A mers</button></div>
    ${t212M()!=='L'?`<button class="btn ghost" style="margin-top:8px" data-c="${A('t212Metoda','')}">Revino la metoda implicită (L)</button>`:''}${t212M()!=='play'?`<button class="btn ghost" style="margin-top:8px" data-c="${A('t212Metoda','play')}">Deschide prin Magazin Play</button>`:''}
    <button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`);
}
function t212Dom(v){ const d=String(v||'').trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/.*$/,''); S.t212Dom = /^[a-z0-9.-]{3,80}$/.test(d) ? d : ''; save(); const a=$('t212dl'); if (a) a.setAttribute('href', S.t212Dom?t212Domeniu(S.t212Dom):'#'); const b=a?.nextElementSibling; if (b) { b.disabled=!S.t212Dom; b.dataset.c=JSON.stringify(['t212Metoda','D:'+S.t212Dom]); } }
function t212Metoda(k){ if (k && !(k==='play' || T212_METODE[k] || /^D:[a-z0-9.-]{3,80}$/.test(k))) return; S.t212Metoda=k||''; save(); vib(); toast(k==='play'?'Butonul Trading 212 deschide Magazin Play.':k?'Butonul Trading 212 folosește acum această metodă.':'Butonul Trading 212 folosește din nou metoda L.'); render(); laboratorT212(); }
// Rândul unei poziții (Acasă → Listă): un card cu sigla, semnalul ca etichetă colorată, valoarea și ziua, ponderea față de țintă
// pe o bară lată și graficul ultimei luni în fundal, în culoarea trendului.
function pozitieRand(p, k, iv){
  const d = ziua(p.peCont ? S.cont : 'toate',p.symbol);
  const m = d.acoperite===d.total ? d.pct : null, t = tr(m), f = semFel(p);
  const oportunitate = p.oportunitate || iv?.[p.symbol]?.oportunitate;
  const motiv = p.deVerificat ? 'Date de verificat' : motivScurt(p);
  const semnal = f === 'las' ? '' : semTxt(p);
  const preturi = p.serie?.c?.slice(-30).filter(Number.isFinite);
  const acces = A('deschideDetaliu',p.symbol,'$av');
  return `<button type="button" class="pr p2 position-record" data-t="${t}" data-s="${esc(p.symbol)}" style="--k:var(${semCol(p)});animation-delay:${Math.min(k,8)*24}ms" data-c="${acces}">
    <span class="position-id">${avatar(p)}<span><strong>${esc(p.symbol)}</strong><small>${esc(p.name||'')}${laBroker(p)?' · '+esc(laBroker(p)):''}</small><small class="position-cw num">${nf(p.pondere,1)}%${!p.peCont && Number.isFinite(p.tinta)?` · țintă ${nf(p.tinta,0)}%`:' din cont'}</small></span></span>
    <span class="position-value"><small>Valoare</small><strong class="num">${lei(p.valueRON,0)}</strong>${m!=null?`<span class="position-dc">${mv(m)}</span>`:''}</span>
    <span class="position-day"><small>${d.data?'RON · '+ziRo(d.data,false):'Ziua · RON'}</small>${mv(m)}</span>
    <span class="position-weight"><small>Pondere${p.peCont?' în cont':''}</small><strong class="num">${nf(p.pondere,1)}%</strong>${!p.peCont && Number.isFinite(p.tinta)?`<small>Țintă ${nf(p.tinta,0)}%</small>`:''}</span>
    <span class="position-pnl"><small>Câștig / pierdere</small><strong class="num ${cls(p.pnlPct)}">${p.pnlPct==null?'–':sg(p.pnlPct,1)+'%'}</strong></span>
    ${preturi?.length>2?`<span class="position-trend">${spark(preturi)}</span>`:''}
    ${semnal||motiv||oportunitate?`<span class="position-status">${semnal?`<span class="sig">${esc(semnal)}</span>`:''}${oportunitate?`<span class="position-opportunity">${ic('stea')} Oportunitate</span>`:''}${motiv?`<small>${esc(motiv)}</small>`:''}</span>`:''}
  </button>`;
}
// Text cu mai multe variante („Fără impozit: …. Mai repede: …”): prima parte rămâne frază, variantele devin o listă ordonată.
function structurat(t){
  const fr = String(t||'').match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g)?.map(x=>x.trim()).filter(Boolean) || [];
  const et = x => /^[A-ZĂÂÎȘȚ][^:]{1,28}:\s/.test(x);
  if (fr.filter(et).length < 2) return link(t);
  const cap = [], lst = []; for (const f of fr) (et(f)||lst.length ? lst : cap).push(f);
  return `${cap.length?`<div>${link(cap.join(' '))}</div>`:''}<ul class="lst">${lst.map(f=>{ const i=f.indexOf(':'); return `<li><b>${esc(f.slice(0,i))}:</b> ${link(f.slice(i+1).trim())}</li>`; }).join('')}</ul>`;
}
// ===== Mișcarea: crește, scade, stagnează =====
// v0.42: mișcarea zilei pentru o poziție, cu momentul ei. Fiecare poziție își spune singură de când e cifra: prețul de acum
// (verificarea din timpul zilei), ziua de azi încă deschisă (analiza a rulat în timpul ședinței) sau ultima închidere.
// x = în moneda acțiunii (cum o vezi la broker); xl = în lei (cu cursul BNR), pentru totalul în lei.
const BURSE_EU = /\.(DE|PA|AS|MI|MC|BR|L|SW|VI|LS|HE|CO|ST|OL)$/;
const bursaEU = p => BURSE_EU.test(p.symbol) || !!p.etf || ['EUR','GBP','CHF'].includes(p.moneda);
// ora și ziua în fusul bursei: Xetra/Euronext 09:00–17:30 (Berlin), New York 09:30–16:00
function sedintaDeschisa(p, iso){
  const eu = bursaEU(p), tz = eu ? 'Europe/Berlin' : 'America/New_York';
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  if (['Sat','Sun'].includes(f.weekday)) return false;
  const m = +f.hour * 60 + +f.minute; return eu ? m >= 540 && m < 1050 : m >= 570 && m < 960;
}
const oraRo = iso => new Date(iso).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' });
function miscare(p){
  const iv = intraValid() ? INTRA.pozitii.find(y => y.symbol === p.symbol && intraOk(y)) : null;
  if (iv) return { x: iv.var, xl: iv.varLei ?? iv.var, f: iv.fs ?? 1, pret: iv.pret, cand: 'acum', ora: INTRA.generat };
  const x = p.ind?.r1z; if (x == null) return null;
  const desc = SNAP?.generat && p.ind?.data === SNAP.generat.slice(0, 10) && sedintaDeschisa(p, SNAP.generat);
  return { x, xl: p.ind?.r1zLei ?? x, f: 1, pret: p.ind?.pret, cand: desc ? 'azi' : 'inchidere', ora: SNAP?.generat };
}
const MISC = p => miscare(p)?.x ?? null;
const tr = (x, prag=0.3) => x==null||isNaN(x) ? 'flat' : x > prag ? 'up' : x < -prag ? 'down' : 'flat';
const TCOL = {up:'--pos', down:'--neg', flat:'--flat'};
// v0.54: săgeata e desenată, iar intensitatea culorii crește cu mărimea mișcării: sub 0,5% gri, până la 1,5% colorat, peste aprins
const TRI = (sus) => `<svg class="tri" viewBox="0 0 12 12" aria-hidden="true"><path d="${sus?'M6 2.5 10 8.5H2z':'M6 9.5 10 3.5H2z'}"/></svg>`;
const mvInt = x => { const a=Math.abs(x); return a<0.5?'i0':a<1.5?'i1':'i2'; };
const mv = (x, lg, prag) => { const t=tr(x,prag), ok=!(x==null||isNaN(x)), et=ok&&t!=='flat'?`${x>0?'crește':'scade'} ${nf(Math.abs(x),2)}%`:'';
  return `<span class="mv ${lg?'lg':''} ${t} ${ok?mvInt(x):''}"${et?` role="img" aria-label="${et}"`:''}>${!ok?'–':t==='flat'?'<i class="pct" aria-hidden="true"></i>'+sg(x,2)+'%':TRI(x>0)+nf(Math.abs(x),2)+'%'}</span>`; };
// v0.44: simbolul de la broker, când diferă de cel din aplicație (eToro: GOOG; aplicația le adună sub GOOGL)
const faraBursa = x => String(x||'').replace(/\.[A-Z]{1,3}$/,'');
const laBroker = p => (p.brokers||[]).filter(b=>b.symbol && faraBursa(b.symbol)!==faraBursa(p.symbol)).map(b=>`la ${b.broker}: ${b.symbol}`).join(' · ');
const momentPoz = p => { const m = miscare(p); return !m ? '' : ['acum','azi'].includes(m.cand) ? `azi, preț de la ${oraRo(m.ora)}` : 'la ultima închidere'; };
// Pentru totaluri: „Azi” dacă măcar o poziție are mișcarea de azi, altfel „Ultima zi”.
function ziua(cont = 'toate', sym){
  const filtru = cont==='toate' ? null : cont;
  if (!M?.sintezaMiscare || SNAP?.incomplet) return {data:null,lei:null,pct:null,acoperite:0,total:0};
  const fil = rows => (rows||[]).filter(r=>!sym || M.canon(r.symbol)===sym);
  const live = intraValid() && M.sintezaMiscare(fil(INTRA.variatiiZilnice),filtru);
  return live?.acoperite ? live : M.sintezaMiscare(fil(SNAP?.variatiiZilnice),filtru);
}
// Harta zilei: dreptunghiuri cât ponderea, colorate după mișcare (algoritmul „squarified”).
function squarify(items, x, y, w, h){
  const out=[]; let rest=items.filter(i=>i.v>0);
  const worst=(r,sh)=>{ const s=r.reduce((a,b)=>a+b.v,0), mx=Math.max(...r.map(z=>z.v)), mn=Math.min(...r.map(z=>z.v)); return Math.max(sh*sh*mx/(s*s), s*s/(sh*sh*mn)); };
  while (rest.length) {
    const sh=Math.min(w,h); let row=[rest[0]], i=1;
    while (i<rest.length && worst([...row,rest[i]],sh) <= worst(row,sh)) { row.push(rest[i]); i++; }
    const s=row.reduce((a,b)=>a+b.v,0);
    if (w>=h) { const cw=s/h; let cy=y; for (const r of row) { const ch=r.v/cw; out.push({...r,x,y:cy,w:cw,h:ch}); cy+=ch; } x+=cw; w-=cw; }
    else { const rh=s/w; let cx=x; for (const r of row) { const cw=r.v/rh; out.push({...r,x:cx,y,w:cw,h:rh}); cx+=cw; } y+=rh; h-=rh; }
    rest=rest.slice(i);
  }
  return out;
}
// Harta „mozaic”: plăci cu spațiu între ele, culoare după ziua fiecăreia (mai intensă = mișcare mai mare), graficul ultimei luni
// în fundalul plăcilor mari, sigla și valoarea în lei. Pozițiile mici se strâng într-o placă „+N” (atingi și le vezi pe toate).
const HARTA_MAX = 9;
function harta(poz){
  const tot = poz.reduce((a,p)=>a+p.valueRON,0); if (!tot) return '';
  const sort = [...poz].sort((a,b)=>b.valueRON-a.valueRON);
  let mari = sort.filter((p,i)=>i < HARTA_MAX && p.valueRON/tot >= 0.03), mici = sort.filter(p=>!mari.includes(p));
  if (mici.length === 1) { mari = [...mari, mici[0]]; mici = []; }
  const W = Math.min(innerWidth-48, 720), H = poz.length > 6 ? 300 : 240;
  const it = mari.map(p=>({p, v:p.valueRON/tot*W*H}));
  if (mici.length) { const v = mici.reduce((a,p)=>a+p.valueRON,0), m = mici.reduce((a,p)=>a+(MISC(p)||0)*p.valueRON,0)/v; it.push({rest:mici, m, v:v/tot*W*H}); }
  const culoare = m => { const t = tr(m); if (t==='flat') return ['color-mix(in srgb,var(--flat) 55%,#18202b)','color-mix(in srgb,var(--flat) 30%,#121821)'];
    const k = Math.round(42+48*Math.min(Math.abs(m||0)/3,1)); return [`color-mix(in srgb,var(${TCOL[t]}) ${k}%,#141b25)`, `color-mix(in srgb,var(${TCOL[t]}) ${Math.round(k*0.45)}%,#0e141c)`]; };
  const placi = squarify(it,0,0,W,H).map((o,ix)=>{ const {x,y,w,h} = o, m = o.rest ? o.m : MISC(o.p), [c1,c2] = culoare(m);
    const mare = w>=120 && h>=96, mediu = w>=64 && h>=52, poz2 = `left:calc(${x/W*100}% + 2px);top:calc(${y/H*100}% + 2px);width:calc(${w/W*100}% - 4px);height:calc(${h/H*100}% - 4px);--c1:${c1};--c2:${c2};--i:${ix}`;
    if (o.rest) return `<button class="pl rest${mediu?'':' mic'}" style="${poz2}" data-c="${A('hartaRest')}" aria-label="Încă ${o.rest.length} poziții mici"><b>+${o.rest.length}</b>${mediu?`<span class="num">${sg(m,1)}%</span>${h>=84?'<small>poziții mici</small>':''}`:''}</button>`;
    const p = o.p, ser = mare ? p.serie?.c?.slice(-22) : null;
    let sp = ''; if (ser?.length > 2) { const lo = Math.min(...ser), hi = Math.max(...ser), X = i=>i/(ser.length-1)*100, Y = v=>38-34*((v-lo)/((hi-lo)||1));
      const d = ser.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(''); sp = `<svg class="psp" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L100 40L0 40Z"/><path class="l" d="${d}"/></svg>`; }
    return `<button class="pl${mare?' mare':mediu?'':' mic'}${w<47?' ingusta':''}" style="${poz2}" data-c="${A('deschideDetaliu',p.symbol,'$av')}" title="${esc(p.symbol)}" aria-label="${esc(p.symbol)}${m==null?'':` ${sg(m,2)}%`}">${sp}
      <span class="pt">${avatar(p,'tm-av')}<b>${esc(p.symbol.replace(/\..*$/,''))}</b></span>
      ${mediu?`<span class="pj"><span class="num pv">${m==null?'':sg(m,1)+'%'}</span>${mare?`<small class="num">${S.privat?'•••':nf(p.valueRON,0)+' lei'} · ${nf(p.valueRON/tot*100,1)}%</small>`:''}</span>`:''}</button>`; }).join('');
  return `<div class="tmap2" data-noswipe style="height:${H}px">${placi}</div>
    <div class="tleg"><span class="num">−3%</span><i></i><span class="num">+3%</span><small>Suprafața arată valoarea. Culoarea arată variația zilei.</small></div>`;
}
function hartaRest(){
  const C = CONTURI.some(([k])=>k===S.cont) ? S.cont : 'toate', poz = vedereCont(C).poz, tot = poz.reduce((a,p)=>a+p.valueRON,0), sort = [...poz].sort((a,b)=>b.valueRON-a.valueRON);
  const mari = sort.filter((p,i)=>i < HARTA_MAX && p.valueRON/tot >= 0.03), mici = sort.filter(p=>!mari.includes(p));
  openSheet(`${capFoaie('harta', 'Pozițiile mici', `${mici.length} poziții, ${nf(mici.reduce((a,p)=>a+p.valueRON,0)/tot*100,1)}% din cont`)}
    <div class="card list">${mici.map(p=>{ const m = MISC(p); return `<div class="pr" data-c="${A('detaliu',p.symbol)}">${avatar(p)}<div style="min-width:0"><div class="s">${esc(p.symbol)}</div><div class="n">${esc(p.name||'')}</div></div><span></span>
      <div class="r"><b class="num fd" style="font-size:var(--t3)">${lei(p.valueRON,0)}</b>${mv(m)}</div></div>`; }).join('')}</div>`);
}
// „Riscuri și praguri”: cartonașe cu cifra, limita și ce înseamnă pentru tine.
function deStiut(){
  const pr=P(), out=[], T=SNAP.totalRON, suma=sumaPlan(), azi=new Date().toISOString().slice(0,10);
  for (const [t,v] of Object.entries(SNAP.teme).sort((a,b)=>b[1]-a[1])) if (!t.startsWith('ETF') && t!=='Altele' && v>pr.maxTema)
    out.push({k:'--warn', ic:'◎', titlu:'Sector peste plafon', val:nf(v,1)+'%', sub:`sectorul „${t}”, plafonul tău e ${pr.maxTema}%`, g:[v,pr.maxTema,100],
      text:`Acțiunile din același sector scad împreună. Dacă sectorul pierde 30%, portofoliul pierde aproximativ ${S.privat?'•••':nf(T*v/100*0.3,0)} lei, adică ${nf(v*0.3,1)}% din tot.`, gl:'tema'});
  for (const p of [...SNAP.pozitii].sort((a,b)=>b.pondere-a.pondere)) if (!p.etf && p.pondere>pr.maxActiune*2)
    out.push({k:'--reechilibreaza', ic:'⚖', titlu:`${p.symbol} depășește plafonul`, val:nf(p.pondere,1)+'%', sub:`din portofoliu, plafonul pe acțiune e ${pr.maxActiune}%`, g:[p.pondere,pr.maxActiune,Math.max(p.pondere*1.2,30)],
      text:'Nu trebuie să vinzi. Depunerile noi merg în altă parte și îi scad treptat ponderea. Vânzarea parțială e mai rapidă, dar câștigul se impozitează cu 16%.', act:['detaliu',p.symbol]});
  const etf=SNAP.pozitii.filter(p=>p.etf).reduce((a,p)=>a+p.valueRON,0), etfP=etf/T*100, luni=M?M.luniPanaLaTinta(etf,T,pr,suma):null;
  if (etfP < pr.tintaETF-5) out.push({k:'--acc', ic:'◉', titlu:'ETF sub țintă', val:nf(etfP,1)+'%', sub:`în ETF global, ținta ta e ${pr.tintaETF}%`, g:[etfP,pr.tintaETF,100],
    text:luni==null?`Cu acțiuni în portofoliu, ținta de ${pr.tintaETF}% se atinge doar vânzându-le. Depunerile în ETF doar te apropie de ea.`:`Cu ${suma} ${de(suma)}lei pe lună, toți în ETF, ajungi la țintă în aproximativ ${luni} ${de(luni)}${luni===1?'lună':'luni'}, fără să vinzi nimic.`, gl:'nucleu'});
  const usd=SNAP.valute?.USD||0;
  if (usd>60) out.push({k:'--asteapta', ic:'$', titlu:'Expunere în dolari', val:nf(usd,1)+'%', sub:'din portofoliu e în acțiuni listate în dolari', g:[usd,60,100],
    text:`Câștigi și cheltui în lei. Dacă dolarul scade cu 10% față de leu, pierzi aproximativ ${S.privat?'•••':nf(T*usd/100*0.1,0)} lei, chiar dacă acțiunile stau pe loc.`});
  const rez=SNAP.pozitii.filter(p=>p.rezultate && p.rezultate>=azi && (Date.parse(p.rezultate)-Date.parse(azi))/864e5<=14).sort((a,b)=>a.rezultate.localeCompare(b.rezultate));
  if (rez.length) out.push({k:'--opor', ic:'◷', titlu:'Rezultate trimestriale curând', val:rez.length===1?rez[0].symbol:`${rez.length} companii`, sub:rez.map(p=>`${p.symbol}, ${ziRo(p.rezultate,false)}`).join(' · '),
    text:'În ziua rezultatelor, prețul poate sări 5–15% în orice direcție. Nu cumpăra chiar înainte. După, citește ce s-a anunțat.'});
  { const o = economieImpozit(); if (o) out.unshift({k:'--pos', ic:'%', titlu:'Poți plăti mai puțin impozit', val:`${leiR(o.economie)} lei`, sub:`economie pe ${o.an}, dacă vinzi până la sfârșitul anului`,
      text:`Câteva poziții pe pierdere pot compensa câștigul din vânzări. Atinge ca să vezi care și cât.`, act:['optimizareFoaie']}); }
  if (new Date().getDate()<=7 && luniRaport().length>1) { const l=lunaImplicita(); out.push({k:'--acc', ic:'▤', titlu:'Raportul lunii e gata', val:LUNI_RO[+l.slice(5)-1].replace(/^./,c=>c.toUpperCase()), sub:'cifrele lunii, de păstrat ca PDF',
      text:'Cât ai depus, cât a adus piața și cum stai față de reperul tău. Atinge ca să-l deschizi.', act:['raportLuna',l]}); }
  if (SNAP.dubluri?.length) out.push({k:'--pastreaza', ic:'⇄', titlu:'Aceleași acțiuni în două conturi', val:'2 conturi', sub:'Trading 212 și eToro', text:SNAP.dubluri[0]+' Mutarea ar însemna vânzare și impozit.'});
  return out;
}
function deStiutHTML(){
  const c=deStiut(); if(!c.length) return '';
  return `<div class="sec"><h2>Riscuri și praguri · ${c.length}</h2><span class="sub">${matchMedia('(pointer:fine)').matches ? 'trage cu mouse-ul' : 'glisează'}</span></div>
  <div class="car" id="car" data-noswipe>${c.map(x=>`
    <div class="card ks" style="--k:var(${x.k})" ${x.act?`data-c="${esc(JSON.stringify(x.act))}"`:x.gl?`data-c="${A('termen',x.gl)}"`:''}>
      <div style="display:flex;gap:12px;align-items:center"><span class="ic">${x.ic}</span><h4>${esc(x.titlu)}</h4></div>
      <div class="val num">${esc(x.val)}</div><div class="sub">${esc(x.sub)}</div>
      ${x.g?`<div class="gauge"><i style="width:${Math.min(x.g[0]/x.g[2]*100,100)}%"></i><b style="left:${Math.min(x.g[1]/x.g[2]*100,100)}%"></b></div>`:''}
      <p>${link(x.text)}</p></div>`).join('')}</div>
  ${c.length>1?`<div class="dots" id="dots">${c.map((_,i)=>`<i class="${i?'':'on'}"></i>`).join('')}</div>`:''}`;
}
// Pe ecrane late se văd mai multe carduri odată. La capete punctele marchează începutul și sfârșitul derulării.
function cartonasActiv(car){
  if (car.scrollLeft<=1) return 0;
  if (car.scrollWidth-car.clientWidth-car.scrollLeft<=1) return Math.max(0,car.children.length-1);
  const r = car.getBoundingClientRect(), mij = r.left + r.width/2; let best = 0, dist = Infinity;
  [...car.children].forEach((c,k)=>{ const b = c.getBoundingClientRect(), d = Math.abs(b.left + b.width/2 - mij); if (d < dist) { dist = d; best = k; } }); return best; }
function actualizeazaCarusel(car){
  const dots = $('dots'); if (!car || !dots) return;
  dots.hidden = car.scrollWidth-car.clientWidth<=1;
  const i = cartonasActiv(car);
  [...dots.children].forEach((d,k)=>d.classList.toggle('on',k===i));
}
document.addEventListener('scroll', e => { if (e.target?.id==='car') actualizeazaCarusel(e.target); }, {capture:true, passive:true});
addEventListener('resize',()=>actualizeazaCarusel($('car')));
// atingi rândul de puncte: merge la cel mai apropiat punct (tot rândul e țintă, punctele sunt prea mici pentru deget)
// Pe telefon, ca o aplicație: apăsarea lungă nu deschide meniul browserului și nu selectează text (în afară de câmpuri și coduri de copiat).
// v0.47: „.sel” era și clasa notificării alese în Noutăți: cardul ales devenea selectabil. Acum: „.textliber”, doar pentru coduri.
// Telefonul se recunoaște după orice indicator tactil (unele telefoane raportează și un indicator „fin”).
const TACTIL = matchMedia('(pointer:coarse), (any-pointer:coarse), (hover:none)').matches;
document.documentElement.classList.toggle('tactil', TACTIL);
if (TACTIL) {
  const liber = e => { const el = e.target?.nodeType === 3 ? e.target.parentElement : e.target; return !!el?.closest?.('input,textarea,select,.textliber,.codc'); };
  document.addEventListener('contextmenu', e => { if (!liber(e)) e.preventDefault(); });
  document.addEventListener('selectstart', e => { if (!liber(e)) e.preventDefault(); });
  document.addEventListener('dragstart', e => { if (!liber(e)) e.preventDefault(); });
}
document.addEventListener('click', e => { const r = e.target.closest?.('#dots'); if (!r) return; let best = 0, dist = Infinity;
  [...r.children].forEach((d,k)=>{ const b = d.getBoundingClientRect(), x = Math.abs(b.left + b.width/2 - e.clientX); if (x < dist) { dist = x; best = k; } }); mergiCartonas(best); });
// Pe calculator, cu mouse-ul: tragi de cartonașe și de rândurile de filtre, ca pe telefon. Un clic scurt rămâne clic,
// iar clicul de la capătul unei trageri nu deschide nimic.
(() => { let d = null;
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; const el = e.target.closest?.('.car,.nout-ch,.rp-toc');
    if (!el || el.scrollWidth <= el.clientWidth + 1) return; d = { el, x: e.clientX, sl: el.scrollLeft, mut: false }; });
  document.addEventListener('pointermove', e => { if (!d) return; const dx = e.clientX - d.x; if (!d.mut && Math.abs(dx) < 6) return;
    if (!d.mut) { d.mut = true; d.el.style.scrollSnapType = 'none'; d.el.classList.add('trag'); } d.el.scrollLeft = d.sl - dx; e.preventDefault(); });
  const gata = () => { if (!d) return; const { el, mut } = d; d = null; if (!mut) return; el.classList.remove('trag'); el.style.scrollSnapType = '';
    if (el.id === 'car') mergiCartonas(cartonasActiv(el));
    const opreste = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', opreste, { capture: true, once: true }); setTimeout(() => removeEventListener('click', opreste, { capture: true }), 60); };
  document.addEventListener('pointerup', gata); document.addEventListener('pointercancel', gata);
})();
function mergiCartonas(i){
  const car = $('car'), c = car?.children[i]; if (!c) return;
  const r = c.getBoundingClientRect(), stanga = car.scrollLeft + r.left - car.getBoundingClientRect().left - (car.clientWidth-r.width)/2;
  car.scrollTo({left:i===0?0:i===car.children.length-1?car.scrollWidth-car.clientWidth:stanga,behavior:miscareRedusa()?'auto':'smooth'});
}
function spark(v){
  if(!v||v.length<2) return '<span></span>';
  const W=70,H=28,lo=Math.min(...v),hi=Math.max(...v),X=i=>i/(v.length-1)*(W-4)+2,Y=x=>H-3-(H-6)*((x-lo)/((hi-lo)||1));
  const c=TCOL[tr((v[v.length-1]/v[0]-1)*100, 1)], fv=v.length>2?neted(v):null, K=fv?Math.min(60,(v.length-1)*3+1):v.length, d=Array.from({length:K},(_,j)=>{ const f=j/(K-1)*(v.length-1); return (j?'L':'M')+X(f).toFixed(1)+' '+Y(fv?fv(f):v[j]).toFixed(1); }).join(''), id='sp'+(spark.n=(spark.n||0)+1);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(${c});stop-opacity:.28"/><stop offset="1" style="stop-color:var(${c});stop-opacity:0"/></linearGradient></defs><path d="${d}L${X(v.length-1)} ${H}L2 ${H}Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="var(${c})" stroke-width="1.7" stroke-linejoin="round"/><circle cx="${X(v.length-1)}" cy="${Y(v[v.length-1])}" r="2.5" fill="var(${c})"/></svg>`;
}
// Culoarea fiecărui sector (aceeași în avatar, hartă orbitală și alocare).
const culoareTema = t => (BUCKETE().find(b=>b.n===t)||{c:'--s1'}).c;
// v0.56: ecusonul sectorului, ca o mică orbită cu planeta în culoarea lui (fișa acțiunii, Plan)
function ecusonSector(p, mic){ if (!p?.tema) return ''; const si = sectorInfo(p.tema||(p.etf?'ETF':''));
  return `<span class="ecuson${mic?' mic':''}" style="--c:${si.c}"><svg viewBox="0 0 22 22" aria-hidden="true"><ellipse cx="11" cy="11" rx="9.5" ry="4" transform="rotate(-22 11 11)"/><circle class="p" cx="11" cy="11" r="4"/><circle class="m" cx="19.5" cy="8" r="1.6"/></svg>${esc(p.tema)}</span>`; }
// v0.54: fiecare sector are culoarea și iconița lui, din aceeași familie (aceeași luminozitate), după nume, nu după loc în clasament
const SECTOARE = [[/^ETF/i,'#2fd4c6','glob'],[/\bAI\b|infra|semicond|cip|software|tehnologie(?! de consum)/i,'#9b8cff','cip'],[/aviați|apărare|aero|industri/i,'#5cb8ff','avion'],
  [/jocuri|gaming|divertis/i,'#ffb547','controller'],[/consum|retail|comerț/i,'#ff7ab6','sacosa'],[/energ|utilit|petrol/i,'#a3e635','fulger'],[/sănăt|farma|medic|bio/i,'#ff8f6b','inima'],[/financ|bănci|bancar|asigur/i,'#e8c468','banca']];
const SECTOR_REZ = ['#8fa3c7','#c79bff','#6ee7b7','#fda4af'];
function sectorInfo(n){ const m = SECTOARE.find(([re])=>re.test(String(n||''))); if (m) return {c:m[1], ico:m[2]};
  const ks = Object.keys(SNAP?.teme||{}).filter(x=>!SECTOARE.some(([re])=>re.test(x))), i = Math.max(0, ks.indexOf(n)); return {c:SECTOR_REZ[i % SECTOR_REZ.length], ico:'harta'}; }
// Sigla vine din eToro (data URI, salvată criptat în analiză). Fără siglă: inițialele pe culoarea sectorului.
const sigla = p => !PLAT[p.symbol] && typeof p.logo==='string' && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(p.logo) ? p.logo : '';
// ===== Culoarea fiecărei acțiuni, luată din sigla ei =====
// Se citește pe telefon dintr-un canvas (sigla e deja în datele criptate). Siglele fără culoare clară (negre, albe, gri)
// păstrează culoarea sectorului. Luminozitatea se ajustează ca textul și butoanele să rămână lizibile în ambele sectoare.
const CUL = {}, PLAT = {};
// v0.75: sigle care sunt de fapt o pată: un disc sau un pătrat plin, de o singură culoare (furnizorul trimite uneori un cerc verde
// pentru NVDA sau unul negru pentru AAPL). Le înlocuim cu iconița sectorului. O siglă monocromă cu formă (mărul Apple, un text) rămâne.
function siglaPlata(img){
  const W=32, cv=document.createElement('canvas'); cv.width=cv.height=W; const x=cv.getContext('2d',{willReadFrequently:true}); x.drawImage(img,0,0,W,W);
  const d=x.getImageData(0,0,W,W).data, nr={}; let viz=0, x0=W, y0=W, x1=-1, y1=-1;
  for (let i=0, k=0; i<d.length; i+=4, k++) { if (d[i+3]<128) continue; const px=k%W, py=(k/W)|0; viz++;
    x0=Math.min(x0,px); x1=Math.max(x1,px); y0=Math.min(y0,py); y1=Math.max(y1,py); const c=(d[i]>>4)+'.'+(d[i+1]>>4)+'.'+(d[i+2]>>4); nr[c]=(nr[c]||0)+1; }
  if (viz < W*W*0.12) return false;
  if (Math.max(...Object.values(nr)) / viz <= 0.9) return false; // are mai multe culori: o siglă adevărată
  // v0.80.1: o siglă mică pe un fond mare, de o singură culoare (de exemplu „G”-ul Google sau semnul TSMC pe pătrat alb), nu e pată:
  // dacă măcar 2% din pixeli au o culoare clar diferită de fond, e o siglă adevărată
  { const dom = Object.entries(nr).sort((a,b)=>b[1]-a[1])[0][0].split('.').map(v=>(+v)*16+8); let alt = 0;
    for (let i=0; i<d.length; i+=4) if (d[i+3]>=128 && Math.abs(d[i]-dom[0])+Math.abs(d[i+1]-dom[1])+Math.abs(d[i+2]-dom[2]) > 90) alt++;
    if (alt / viz >= 0.02) return false; }
  // o singură culoare: e pată dacă umple aproape tot dreptunghiul ei (pătrat) sau elipsa din el (disc)
  const bw=x1-x0+1, bh=y1-y0+1, cx=x0+bw/2, cy=y0+bh/2; let inE=0, vizE=0;
  for (let py=y0; py<=y1; py++) for (let px=x0; px<=x1; px++) { const e=((px+.5-cx)/(bw/2))**2+((py+.5-cy)/(bh/2))**2 <= 1; if (!e) continue; inE++; if (d[(py*W+px)*4+3]>=128) vizE++; }
  return viz/(bw*bh) > 0.9 || (vizE/inE > 0.9 && vizE/viz > 0.92);
}
function rgbHsl(r,g,b){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2, d=mx-mn; if(!d) return [0,0,l];
  const s=d/(1-Math.abs(2*l-1)), h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4; return [(h*60+360)%360, s, l]; }
function hslHex(h,s,l){ const a=s*Math.min(l,1-l), f=n=>{ const k=(n+h/30)%12; return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0'); }; return '#'+f(0)+f(8)+f(4); }
function culoareDin(img){
  const W=40, cv=document.createElement('canvas'); cv.width=cv.height=W; const x=cv.getContext('2d',{willReadFrequently:true}); x.drawImage(img,0,0,W,W);
  const d=x.getImageData(0,0,W,W).data, B=Array.from({length:36},()=>({w:0,h:0,s:0,n:0})); let vizibili=0;
  for (let i=0;i<d.length;i+=4) { if (d[i+3]<128) continue; vizibili++; const [h,sat,l]=rgbHsl(d[i],d[i+1],d[i+2]); if (sat<0.28||l<0.14||l>0.9) continue;
    const w=sat*(1-Math.abs(l-0.5)*1.4), k=Math.floor(h/10)%36; B[k].w+=w; B[k].h+=h*w; B[k].s+=sat*w; B[k].n++; }
  let best=-1, bw=0; B.forEach((b,k)=>{ const w=b.w+(B[(k+35)%36].w+B[(k+1)%36].w)*0.5; if (w>bw) { bw=w; best=k; } });
  if (best<0 || B[best].n < vizibili*0.06) return null; // siglă monocromă
  return { h: B[best].h/B[best].w, s: Math.min(Math.max(B[best].s/B[best].w,0.5),0.88) };
}
function culoriActiune(sym){ const c=CUL[sym]; if(!c) return null; const luminos = (()=>{ const h=cssv('--panel').replace('#',''); if (h.length<6) return false; const v=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); return (v[0]*299+v[1]*587+v[2]*114)/1000 > 160; })(), l = luminos?0.42:0.6;
  const hex=hslHex(c.h,c.s,l), [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255), L=0.2126*r+0.7152*g+0.0722*b;
  return { c:hex, c2:hslHex((c.h+28)%360,c.s,l), ink: L>0.45?'#06121f':'#ffffff' }; }
function pregatesteCulori(){ let rest=0, gasit=false;
  for (const p of SNAP?.pozitii||[]) { const l=sigla(p); if (!l || p.symbol in CUL) continue; CUL[p.symbol]=null; rest++; const im=new Image();
    const gata=()=>{ if (--rest===0 && gasit && V && !$('sheet').classList.contains('on')) render(); }; // o singură redesenare, când sunt gata toate
    im.onload=()=>{ try { if (siglaPlata(im)) { PLAT[p.symbol]=true; CUL[p.symbol]=null; gasit=true; } else { CUL[p.symbol]=culoareDin(im); gasit = gasit || !!CUL[p.symbol]; } } catch(e) { CUL[p.symbol]=null; } gata(); }; im.onerror=gata; im.src=l; } }
function avErr(im){ const a=im.parentNode, k=im.dataset.ico; a.classList.remove('img'); a.classList.add('sic2'); a.innerHTML = ICO[k] ? ic(k) : esc(im.dataset.t||''); }
const avatar = (p, m) => { const l=sigla(p), t=esc(p.symbol.replace(/\..*$/,'').slice(0,4)), cl=l&&culoriActiune(p.symbol), si=sectorInfo(p.tema||(p.etf?'ETF':'')); const l4 = t.length>=4 ? ' l4' : '';
  // v0.54: fără siglă, avatarul arată iconița sectorului în culoarea lui (simbolul e oricum scris lângă)
  return l ? `<span class="av img${l4}${m?' '+m:''}" style="--c:${cl?cl.c:si.c}"><img src="${l}" alt="" loading="lazy" decoding="async" data-t="${t}" data-ico="${si.ico}" data-er="${A('avErr','$el')}"></span>` : `<span class="av sic2${m?' '+m:''}${p.virtual?' vt':''}" style="--c:${si.c}" role="img" aria-label="${t}">${ic(si.ico)}</span>`; };
function inelLuna(){
  const tinta = sumaPlan(), progres = progresPlanLunar(), inv = progres.investit, facut = progres.complet || lunaBifata(LUNA());
  const k = facut ? 1 : tinta>0 ? Math.min(progres.confirmat/tinta,1) : 0, n = serieLuni();
  const R=18, W=46, C=2*Math.PI*R, c=W/2;
  const ring = `<svg width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" aria-hidden="true" style="flex:none"><circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="var(--panel2)" stroke-width="5"/>
    <circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="var(${facut?'--pos':'--acc'})" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C*k).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>
    ${facut?`<path d="M${c-6} ${c+.5}l4 4 7.5-8" fill="none" stroke="var(--pos)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><g class="orbg" style="transform-origin:${c}px ${c}px"><circle class="orb" cx="${c}" cy="${c-R}" r="3.6" fill="var(--pos)"/></g>`:''}</svg>`;
  // v0.54: prima dată când vezi luna închisă, planeta face o tură pe orbită și telefonul vibrează scurt
  const luna = LUNA(), prima = facut && S.orbitaLuna !== luna && SNAP?.generat;
  if (prima) { S.orbitaLuna = luna; save(); setTimeout(()=>{ try { navigator.vibrate?.([12,60,24]); } catch(e){} }, 900); }
  const txt = `<span class="hfoot-text"><b>${facut?'Ai investit luna asta':'De investit luna asta'}</b>
      <span class="sub num">${inv!==null?`${progres.dinExtras?'Verificat din extrase':'Confirmat de broker'} · ${lei(inv)}`:facut?'Bifat manual':`Planul lunii: ${lei(tinta,0)}`}${n>1?` · <b class="ink2">${n} ${de(n)}luni la rând</b>`:''}</span></span>`;
  return `<div class="card inel ${prima||STAMPILA?'prima':''}" style="display:flex;align-items:center;gap:16px;padding:12px 16px">${ring}${txt}</div>`;
}
const TODO_IC = {'--opor':'stea','--verifica':'alerta','--warn':'alerta','--pos':'scut','--acc':'portofel','--asteapta':'calendar'};
// v0.74: propoziția zilei, deasupra valorii: ce s-a întâmplat azi, în cuvinte, și cine a contat cel mai mult
function naratiune(C, VC, zi){
  const m = topMiscatori(C, VC, 1)[0], nume = m ? `<b>${esc(m.p.symbol.replace(/\..*$/,''))}</b>` : '';
  if (zi?.lei == null || !Number.isFinite(zi.lei)) return 'Portofoliul tău';
  const azi = zi.data === ziBucuresti(), cand = azi ? 'azi' : zi.data ? ziRo(zi.data,false).replace(/^\w/,c=>c.toLowerCase()) : 'în ultima sesiune';
  const suma = S.privat ? 'bani' : `${nf(Math.abs(zi.lei),0)} de lei`.replace(/^(1) de lei$/,'1 leu').replace(/^(\d) de lei$/,'$1 lei').replace(/^(1\d) de lei$/,'$1 lei');
  if (Math.abs(zi.lei) < 1) return `O zi liniștită ${cand}. Portofoliul stă pe loc.`;
  const sus = zi.lei > 0, cls = sus ? 'pos' : 'neg';
  const cine = m ? (sus === (m.lei > 0) ? ` ${nume} ${sus ? 'a dus cel mai mult' : 'a tras cel mai tare în jos'}.` : '') : '';
  return `${sus ? 'Ai câștigat' : 'Ai pierdut'} <span class="${cls}">${suma}</span> ${cand}.${cine}`;
}
function topMiscatori(C, VC, n=4){
  return VC.poz.map(p => { const z = ziua(C, p.symbol); return { p, lei: z?.lei, pct: z?.pct }; })
    .filter(x => Number.isFinite(x.lei) && Math.abs(x.lei) >= 0.5).sort((a,b) => Math.abs(b.lei) - Math.abs(a.lei)).slice(0, n);
}
// „Cine a mișcat ziua”: patru carduri cu o sferă verde sau roșie, cu atât mai mare cu cât a mișcat mai mulți lei
function miscatori(C, VC){
  const top = topMiscatori(C, VC, 4); if (top.length < 2) return '';
  const mx = Math.max(...top.map(x=>Math.abs(x.lei)));
  return `<div class="misc"><div class="misc-h"><h2>Cine a mișcat ziua</h2>${!incepator()?`<button class="link" data-c="${A('hartaAcasa')}">Harta ›</button>`:''}</div>
    <div class="misc-r">${top.map((x,i)=>{ const sus = x.lei > 0, k = Math.abs(x.lei)/mx;
      return `<button class="misc-c ${sus?'sus':'jos'}" style="--i:${i};--o:${Math.round(28+14*k)}px;--g:${Math.round(8+16*k)}px" data-c="${A('deschideDetaliu',x.p.symbol,'$av')}">
        ${avatar(x.p,'misc-av')}<b>${esc(x.p.symbol.replace(/\..*$/,''))}</b>
        <span class="num">${sgL(x.lei,0)} lei</span><small class="num">${x.pct!=null?sg(x.pct,1)+'%':''}</small></button>`; }).join('')}</div></div>`;
}
// v0.74: raportul ca poveste. Ecrane pe tot ecranul, cu bara de timp sus: atingi dreapta = înainte, stânga = înapoi.
// Ecranele vin din date pe care aplicația le are deja: ziua ta, cine a mișcat-o, punctele „Pe scurt” din raport, prioritatea zilei.
let POV = null;
// textul unei linii din raport, cu bold și linkuri (după escapare)
const isoRo = t => String(t).replace(/(?<![\/\w-])20\d\d-\d\d-\d\d(?![\/\w-])/g, d=>ziLunga(d));
const mdi = t => esc(isoRo(t)).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s"]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
function sectiuniRaport(txt){
  const o = {}; let cur = null;
  for (const l of String(txt||'').split('\n')) { const h = l.match(/^##\s+(.*)/); if (h) { cur = o[h[1].trim()] = { b: [], t: [] }; continue; }
    if (!cur || !l.trim() || /^#\s/.test(l)) continue; const m = l.match(/^\s*[-*]\s+(.*)/); (m ? cur.b : cur.t).push(m ? m[1] : l.trim()); }
  return o;
}
const procNr = t => { const m = String(t).match(/(\d+(?:[.,]\d+)?)\s*%/); return m ? parseFloat(m[1].replace(',','.')) : null; };
const capBold = t => { const m = String(t).match(/^\*\*(.+?)\*\*\s*(.*)$/); return m ? [m[1].replace(/[.:]\s*$/,''), m[2]] : ['', t]; };
const pozDupa = sym => (SNAP?.pozitii||[]).find(p => p.symbol === sym || p.symbol.replace(/\..*$/,'') === sym);
const avMic = sym => { const p = pozDupa(sym); return p ? avatar(p,'pov-av') : `<span class="av sic2 pov-av" style="--c:var(--acc)">${esc(String(sym).slice(0,4))}</span>`; };
const deS = (n, unu, mai) => n === 1 ? unu : `${n} ${n>=20?'de ':''}${mai}`;
function ecranePoveste(){
  const C = 'toate', VC = vedereCont(C), zi = ziua(C), e = [], S2 = sectiuniRaport(RAP);
  const zr = RAP ? etichetaDataRaport(RAP) : '';
  // 1) ziua ta: propoziția, mișcarea, patru cifre și graficul ultimei luni
  const {lei:pnl, pct:pc} = castigPePozitii(VC), rand = randamentAfisat(C), nSemR = (S2['Semnale']?.b||[]).filter(l=>/^\*\*/.test(l)).length, nSem = S2['Semnale'] ? nSemR : (SNAP?.pozitii||[]).filter(p=>['uita','reducere'].includes(sem(p))).length;
  const ist = (IST||[]).filter(x=>Number.isFinite(x.totalRON)).slice(-30); let sp = '';
  if (ist.length > 3) { const v = ist.map(x=>x.totalRON), lo = Math.min(...v), hi = Math.max(...v), X = i => i/(v.length-1)*300, Y = x => 54 - 48*((x-lo)/((hi-lo)||1));
    const d = v.map((x,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(x).toFixed(1)).join(' ');
    sp = `<svg class="pov-sp" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d} L300 60 L0 60Z"/><path class="l" pathLength="1" d="${d}"/></svg><div class="pov-sp-l"><span>acum ${ist.length} zile</span><span>azi</span></div>`; }
  const t4 = [['Valoarea', S.privat?'•••':nf(VC.total,0)+' lei', ''],
    ['Câștig pe pozițiile deschise', pc!=null?sg(pc,1)+'%':'–', pnl!=null&&!S.privat?sg(pnl,0)+' lei':'', pc>=0?'pos':'neg'],
    [titluRandament(rand), Number.isFinite(rand.v)?sg(rand.v,1)+'%':'–', rand.estimat ? 'estimare' : '', rand.v>=0?'pos':'neg'],
    ['Poziții', String(VC.poz.length), nSem ? `${deS(nSem,'una cere','cer')} atenție` : 'toate pe plan', nSem?'warn':'']];
  e.push({ cls:'p-zi', eti: zr ? 'Raportul de dimineață · ' + zr : 'Ziua ta', titlu: naratiune(C, VC, zi),
    cifra: Number.isFinite(zi?.pct) ? `<span class="${zi.pct>=0?'pos':'neg'}">${sg(zi.pct,2)}%</span>` : '',
    corp: `<div class="pov-t4">${t4.map(([a,b,c,k])=>`<div><small>${esc(a)}</small><b class="num ${k||''}">${esc(b)}</b>${c?`<span class="num">${esc(c)}</span>`:''}</div>`).join('')}</div>${sp}` });
  // 2) cine a mișcat ziua: cinci rânduri cu sigla, lei și procent
  const top = topMiscatori(C, VC, 5);
  if (top.length) { const sus = top.filter(x=>x.lei>0).reduce((a,x)=>a+x.lei,0), jos = top.filter(x=>x.lei<0).reduce((a,x)=>a+x.lei,0);
    e.push({ cls:'p-misc', eti:'Cine a mișcat ziua', titlu: `${esc(top[0].p.symbol.replace(/\..*$/,''))} ${top[0].lei>0?'a dus ziua':'a tras în jos'}, cu ${S.privat?'•••':sgL(top[0].lei,0)+' lei'}.`,
      corp: `<ul class="pov-rand">${top.map(x=>`<li class="${x.lei>0?'sus':'jos'}">${avatar(x.p,'pov-av')}<span class="nm"><b>${esc(x.p.symbol.replace(/\..*$/,''))}</b><small>${esc(x.p.name||'')}</small></span><span class="vl num"><b>${sgL(x.lei,0)} lei</b><small>${x.pct!=null?sg(x.pct,1)+'%':''}</small></span></li>`).join('')}</ul>
        <p class="pov-not">Primele ${top.length}: <span class="pos">${S.privat?'•••':sg(sus,0)+' lei'}</span> în sus, <span class="neg">${S.privat?'•••':sg(jos,0)+' lei'}</span> în jos.</p>` }); }
  // 3) semnalele: fiecare poziție cu eticheta, ponderea față de țintă și motivele
  const sm = (S2['Semnale']?.b||[]).map(capBold).filter(([h])=>h);
  if (sm.length) e.push({ cls:'p-sem', eti:'Semnale', titlu: `${deS(sm.length,'O poziție cere','poziții cer')} atenție.`,
    corp: `<ul class="pov-rand">${sm.slice(0,4).map(([h,r])=>{ const [sym,...et] = h.split(':'); const [prim,...mot] = r.split(' · ');
      return `<li class="sem">${avMic(sym.trim())}<span class="nm"><b>${esc(sym.trim())} <em>${esc(et.join(':').trim())}</em></b><small>${mdi(prim)}${mot.length?' · '+mdi(mot[0]):''}</small></span></li>`; }).join('')}</ul>${sm.length>4?`<p class="pov-not">și încă ${sm.length-4} în raport</p>`:''}` });
  // 4) știrile legate de pozițiile tale
  const st = (S2['Știri care contează']?.b||[]).map(capBold);
  if (st.length) { const leg = st.filter(([h])=>h!=='Context de piață').length;
    e.push({ cls:'p-st', eti:'Știri care contează', titlu: leg ? `${deS(leg,'O știre','știri')} despre pozițiile tale.` : 'Ce se întâmplă pe piață.',
      corp: `<ul class="pov-stiri">${st.slice(0,4).map(([h,r])=>{ const m = r.match(/^(.*?)\s*\[([^\]]+)\]\((https:\/\/[^)\s"]+)\)\s*·?\s*(.*)$/);
        return `<li><span class="eti">${esc(h)}</span>${m?`<a href="${esc(m[3])}" target="_blank" rel="noopener noreferrer">${esc(m[1])}</a><small>${esc(m[2])}${m[4]?' · '+esc(m[4]):''}</small>`:`<span>${mdi(r)}</span>`}</li>`; }).join('')}</ul>` }); }
  // 5) riscul: sectoarele ca bare, cu plafonul marcat
  const rs = (S2['Riscul portofoliului']?.b||[]).map(capBold).filter(([h,r])=>h && procNr(r)!=null);
  if (rs.length) { const mx = Math.max(...rs.map(([,r])=>procNr(r)), 1), peste = rs.filter(([,r])=>/peste plafon|plafon pe poziție/.test(r));
    e.push({ cls:'p-risc', eti:'Riscul portofoliului', titlu: `${esc(rs[0][0])} ține ${nf(procNr(rs[0][1]),1)}% din portofoliu.`,
      corp: `<div class="pov-bare-h">${rs.slice(0,6).map(([h,r])=>{ const v = procNr(r), rau = /peste plafon|plafon pe poziție/.test(r);
        return `<div class="${rau?'rau':''}"><span>${esc(h)}</span><i style="--w:${(v/mx*100).toFixed(1)}%"></i><b class="num">${nf(v,1)}%</b></div>`; }).join('')}</div>
        ${peste.length?`<p class="pov-not"><span class="warn">${deS(peste.length,'Una e','sunt')} peste plafon.</span> Banii noi merg în altă parte până revin sub el.</p>`:''}` }); }
  // 6) planul lunii: unde merg banii, cu suma în lei
  const pl = (S2['Planul lunii']?.b||[]).map(capBold).filter(([h,r])=>h && procNr(r)!=null), buget = sumaPlan();
  if (pl.length) e.push({ cls:'p-plan', eti:'Planul lunii', titlu: buget>0 ? `Luna asta investești ${S.privat?'•••':nf(buget,0)+' lei'}.` : 'Unde merg banii luna asta.',
    corp: `<div class="pov-bare-h plan">${pl.slice(0,5).map(([h,r])=>{ const v = procNr(r); return `<div>${avMic(h)}<span>${esc(h)}</span><i style="--w:${v.toFixed(1)}%"></i><b class="num">${buget>0&&!S.privat?nf(buget*v/100,0)+' lei':nf(v,0)+'%'}</b></div>`; }).join('')}</div>` });
  // 7) de urmărit: rezultatele din calendar
  const du = (S2['De urmărit']?.b||[]).map(capBold).filter(([h])=>h);
  if (du.length) e.push({ cls:'p-cal', eti:'De urmărit', titlu: `${deS(du.length,'Un raport financiar','rapoarte financiare')} în două săptămâni.`,
    corp: `<ul class="pov-cal">${du.slice(0,5).map(([h,r])=>{ const d = (r.match(/\d{4}-\d{2}-\d{2}/)||[])[0];
      return `<li><span class="zi"><b>${d?new Date(d+'T12:00:00').getDate():'?'}</b><small>${d?new Date(d+'T12:00:00').toLocaleDateString('ro-RO',{month:'short'}):''}</small></span>${avMic(h)}<span class="nm"><b>${esc(h)}</b><small>Rezultate trimestriale${d?' · '+esc(ziRo(d,false)):''}</small></span></li>`; }).join('')}</ul>` });
  // 8) ce faci azi
  const c = ceFac();
  e.push({ cls:'p-fa', eti:'Ce faci azi', titlu: esc(c.titlu), corp: c.text ? `<p>${link(c.text)}</p>` : '', act: c.acts[0] ? `<button class="btn pov-act" data-c="${esc(JSON.stringify(c.acts[0][1]))}">${esc(c.acts[0][0])}</button>` : '' });
  return e;
}
// ===== v0.86: anul tău, ca poveste =====
// Se vede din 20 decembrie până la 31 ianuarie. Câștigul vine din bilanțul banilor (depunerile reale față de valoarea conturilor), nu din
// evoluția reconstituită, care nu vede pozițiile închise. Ce nu se poate susține cu date nu primește ecran.
function anulPovestii(){ const z = ziBucuresti(), y = +z.slice(0,4); return z.slice(5) >= '12-20' ? y : z.slice(5,7) === '01' ? y-1 : null; }
function dateAn(an){
  if (!SNAP?.pozitii?.length || SNAP.demo) return null;
  const azi = ziBucuresti(), cap = `${an}-12-31`, trecut = azi > cap, b = bilantBani(), r = { an, trecut, pana: trecut ? cap : azi };
  // banii: numai dacă toate conturile au depunerile complete
  if (b?.toate && b.total) {
    const flux = b.conturi.flatMap(c=>c.flux).filter(x=>x.data<=cap && Number.isFinite(x.lei)).sort((x,y)=>x.data.localeCompare(y.data));
    // în ianuarie, valoarea e cea salvată la ultima analiză din an (pozițiile), plus numerarul de acum
    const salvat = trecut ? (IST||[]).filter(x=>x.azi<=cap && x.azi>=`${an}-12-15` && Number.isFinite(x.totalRON)).at(-1) : null;
    const cash = b.conturi.reduce((s,c)=>s+(c.cash||0),0), val = trecut ? (salvat ? salvat.totalRON+cash : null) : b.total.valoare;
    if (flux.length && val != null) {
      const dinAn = flux.filter(x=>x.data>=`${an}-01-01`), pus = flux.reduce((s,x)=>s+x.lei,0);
      r.bani = { flux, dinAn, pus, pusAn: dinAn.reduce((s,x)=>s+x.lei,0), valoare: val, castig: val-pus, dela: flux[0].data };
      const luni = Array(12).fill(0); for (const x of dinAn) luni[+x.data.slice(5,7)-1] += x.lei; r.luni = { v: luni, real: true };
      // aceleași depuneri, fiecare în reper în ziua ei. Ce ai depus înainte de prima zi cu preț intră la prețul acelei zile; dacă e mult, nu comparăm.
      const ri = SNAP.reperIst?.nume===RP() && SNAP.reperIst.d?.length>1 ? SNAP.reperIst : null, ev = ri ? { d:ri.d, vw:ri.p } : SNAP.evolutie, sf = ev?.d ? ev.d.findLastIndex((d,i)=>d<=cap && ev.vw?.[i]>0) : -1, i0 = ev?.vw ? ev.vw.findIndex(x=>x>0) : -1;
      if (sf > 0 && i0 >= 0) { const vechi = flux.filter(x=>x.data<ev.d[i0]).reduce((s,x)=>s+x.lei,0); let u = 0;
        for (const x of flux) { let i = ev.d.findIndex((d,k)=>d>=x.data && ev.vw[k]>0); if (i<0 || i>sf) i = sf; u += x.lei/ev.vw[i]; }
        if (pus > 0 && vechi <= pus*.25) r.reper = { nume: RP(), valoare: u*ev.vw[sf], vechi, dinZiua: ev.d[i0] }; }
    }
  }
  if (!r.luni) { const l = (Array.isArray(SNAP.ritmInvestitii)?SNAP.ritmInvestitii:[]).filter(x=>x.luna?.startsWith(an+'-') && x.investit>0); if (l.length) { const v = Array(12).fill(0); for (const x of l) v[+x.luna.slice(5)-1] = x.investit; r.luni = { v, real:false }; } }
  // ce a mers și ce nu: pe fiecare companie, câștigul pozițiilor de acum plus ce ai încasat din vânzările anului
  const per = new Map(), pune = (s,k,v) => { const o = per.get(s) || { s, deschis:0, vandut:0 }; o[k] += v; per.set(s,o); };
  for (const p of SNAP.pozitii) if (!p.virtual && !p.deVerificat && Number.isFinite(p.pnlRON)) pune(p.symbol,'deschis',p.pnlRON);
  const tz = (SNAP.raportAnual?._detalii?.tranzactii||[]).filter(t=>String(t.d).startsWith(String(an)) && Number.isFinite(t.l));
  for (const t of tz) pune(t.s || 'altele','vandut',t.l);
  const l = [...per.values()].map(o=>({...o, lei:o.deschis+o.vandut})); r.sus = l.filter(x=>x.lei>=1).sort((x,y)=>y.lei-x.lei).slice(0,3); r.jos = l.filter(x=>x.lei<=-1).sort((x,y)=>x.lei-y.lei).slice(0,3);
  const ra = SNAP.raportAnual?.[an]; r.vanzari = tz.length ? { n: tz.length, net: tz.reduce((s,t)=>s+t.l,0) } : null; r.dividende = ra?.divNet > 0 ? ra.divNet : null;
  return r;
}
function ecraneAn(an){
  const r = dateAn(an); if (!r) return []; const e = [], L = x => S.privat ? '•••' : nf(x,0), sL = x => S.privat ? '•••' : sg(x,0), pr = P(), b = r.bani, rand = (t,c) => `<div class="pov-t4">${t.filter(Boolean).map(([x,y,z,k])=>`<div><small>${esc(x)}</small><b class="num ${k||''}">${esc(y)}</b>${z?`<span class="num">${esc(z)}</span>`:''}</div>`).join('')}</div>${c||''}`;
  const eti = `Anul ${an}`, luniPuse = r.luni ? r.luni.v.filter(x=>x>0).length : 0;
  if (b) e.push({ cls:'p-an', eti, titlu: b.castig >= 0 ? 'Banii tăi au crescut.' : 'Ești puțin sub ce ai pus.', cifra:`<span class="${b.castig>=0?'pos':'neg'}">${sL(b.castig)}<small> lei</small></span>`,
    corp: `<p>Câștigul tău real, de la primul depozit, din ${esc(lunaRo(b.dela))}: cu vânzări, comisioane, dividende și curs valutar.</p>` + rand([[`Ai pus în ${an}`, L(b.pusAn)+' lei'],['Ai pus în total', L(b.pus)+' lei'],[r.trecut?'Valoarea la final de an':'Valoarea acum', L(b.valoare)+' lei'],r.dividende?['Dividende în '+an,'+'+L(r.dividende)+' lei','','pos']:r.vanzari?['Din vânzări în '+an,sL(r.vanzari.net)+' lei','',r.vanzari.net>=0?'pos':'neg']:['Companii și fonduri',String(SNAP.pozitii.filter(p=>!p.virtual).length)]]) });
  if (luniPuse) { const v = r.luni.v, mx = Math.max(...v,1), im = v.indexOf(Math.max(...v)), tot = v.reduce((x,y)=>x+Math.max(0,y),0), parte = v[im]/tot*100;
    e.push({ cls:'p-ritm', eti:'Ritmul', titlu: `${r.luni.real?'Ai depus bani':'Ai cumpărat'} în ${luniPuse} ${luniPuse===1?'lună':'luni'} din 12.`,
      corp: `<div class="pov-luni" role="img" aria-label="Sumele pe luni">${v.map((x,i)=>`<span class="${i===im?'max':''}"><small class="num">${x>0&&(i===im||x>=mx*.12)?(S.privat?'•':x>=1000?nf(x/1000,1)+'k':nf(x,0)):''}</small><i style="--h:${x>0?Math.max(3,x/mx*100).toFixed(1):0}%;--i:${i}"></i><em>${LUNI_RO[i][0].toUpperCase()}</em></span>`).join('')}</div>
        <p>${parte>=40?`${LUNI_RO[im][0].toUpperCase()+LUNI_RO[im].slice(1)} a adus ${nf(parte,0)}% din banii anului. Sumele egale, lună de lună, te feresc de o intrare într-un moment prost.`:`Cea mai bună lună: ${LUNI_RO[im]}, cu ${L(v[im])} lei. Banii puși constant contează mai mult decât momentul.`}</p>` }); }
  if (b && r.reper) { const d = b.valoare-r.reper.valoare, mx = Math.max(b.valoare,r.reper.valoare,1), egal = Math.abs(d) < b.valoare*.01;
    e.push({ cls:'p-reper', eti:`Față de ${r.reper.nume}`, titlu: egal ? `Ești la egalitate cu ${esc(r.reper.nume)}.` : d>0 ? `Ai cu ${L(d)} lei mai mult decât cu ${esc(r.reper.nume)}.` : `Cu ${esc(r.reper.nume)} aveai cu ${L(-d)} lei mai mult.`,
      corp: `<div class="pov-bare-h an"><div><span>Tu</span><i style="--w:${(b.valoare/mx*100).toFixed(1)}%"></i><b class="num">${L(b.valoare)} lei</b></div><div class="rep"><span>${esc(r.reper.nume)}</span><i style="--w:${(r.reper.valoare/mx*100).toFixed(1)}%"></i><b class="num">${L(r.reper.valoare)} lei</b></div></div>
        <p>Aceleași depuneri, în aceleași zile, toate în ${esc(r.reper.nume)}. ${egal||d>0?'E prea puțin timp ca să spună dacă alegerile tale bat piața.':'E prea puțin timp pentru o concluzie, dar e motivul pentru care banii noi merg întâi în fond.'}</p>
        ${r.reper.vechi>0?`<p class="pov-not">Simulare fără comisioane. Cei ${L(r.reper.vechi)} lei depuși înainte de ${esc(ziRo(r.reper.dinZiua))} sunt socotiți la prețul de atunci.</p>`:`<p class="pov-not">Simulare, fără comisioane.${reperNota(b.dela)}</p>`}` }); }
  if (r.sus.length || r.jos.length) { const li = (x,k) => { const p = pozDupa(x.s), n = String(x.s).startsWith('#')||x.s==='altele' ? 'Poziție închisă' : x.s.replace(/\..*$/,''), et = x.deschis && x.vandut ? 'deținută și vândută parțial' : x.vandut ? 'vândută' : 'încă o ai';
      return `<li class="${k}">${p?avatar(p,'pov-av'):`<span class="av sic2 pov-av" style="--c:var(--acc)">${n==='Poziție închisă'?ic('portofel'):esc(n.slice(0,4))}</span>`}<span class="nm"><b>${esc(n)}</b><small>${et}</small></span><span class="vl num"><b>${sL(x.lei)} lei</b></span></li>`; };
    const t = r.sus[0], j = r.jos[0], nm = x => String(x.s).startsWith('#')||x.s==='altele'?'o poziție închisă':esc(x.s.replace(/\..*$/,''));
    e.push({ cls:'p-dec', eti:'Ce a mers, ce nu', titlu: t && j ? `${nm(t)} a dus greul. ${nm(j)[0].toUpperCase()+nm(j).slice(1)} a tras în jos.` : t ? `${nm(t)} a dus greul.` : `${nm(j)} a tras cel mai mult în jos.`,
      corp: `<ul class="pov-rand">${r.sus.map(x=>li(x,'sus')).join('')}${r.jos.slice(0,2).map(x=>li(x,'jos')).join('')}</ul><p class="pov-not">Câștigul de la cumpărare, plus vânzările din ${an}.${r.trecut?' Cifrele pozițiilor sunt cele de acum.':''}</p>` }); }
  const d = pensieDate();
  if (d) { const stop = M.planPensie({ total:d.total, suma:0, ani:d.ani, tinta:d.tinta, crestere:0, rata:6 });
    e.push({ cls:'p-pens', eti:'Drumul spre pensie', titlu: `Banii de până acum înseamnă cam ${plei(stop.venit)} lei pe lună la pensie.`,
      corp: `${orbitaHTML(d)}<p>Atât ai avea dacă te-ai opri azi. Dacă ții planul de ${L(d.suma)} lei pe lună, ajungi la cam <b>${plei(d.r.mediu.venit)} lei</b>. Diferența o fac lunile care urmează.</p><p class="pov-not">În banii de azi, la 6% pe an. Simulare, nu promisiune.</p>` }); }
  // anul care vine: cel mult trei lucruri, din planul tău
  const etf = SNAP.pozitii.filter(p=>p.etf).reduce((s,p)=>s+p.pondere,0), sec = Object.entries(SNAP.teme||{}).filter(([n])=>!n.startsWith('ETF')&&n!=='Altele').sort((x,y)=>y[1]-x[1])[0], cr = pr.pensie?.crestere||0, nou = Math.round(pr.contributieTipica*(1+cr/100)), f = [];
  if (cr>0) f.push(['calendar',`Din ianuarie, ${L(pr.contributieTipica)} devin ${L(nou)} lei pe lună`,`creșterea de ${cr}% pe an din planul tău; o schimbi din Plan`]);
  if (etf < pr.tintaETF-2) f.push(['glob',`ETF de la ${nf(etf,0)}% spre ${nf(pr.tintaETF,0)}%`,'banii noi merg întâi aici']);
  if (sec && sec[1] > pr.maxTema) f.push(['alerta',`${sec[0]}: ${nf(sec[1],0)}%, plafonul e ${nf(pr.maxTema,0)}%`,'nu vinzi, doar nu mai adaugi']);
  if (f.length < 3) f.push(['bifa','O cumpărare pe lună, în plan','și orice ar face piața în ziua aceea']);
  e.push({ cls:'p-viitor', eti:`Pentru ${an+1}`, titlu: f.length===1?'Un singur lucru.':`${f.length===2?'Două':'Trei'} lucruri, nu mai multe.`, corp:`<ul class="pov-rand">${f.map(([i,t,x])=>`<li class="fa"><span class="tic">${ic(i)}</span><span class="nm"><b>${esc(t)}</b><small>${esc(x)}</small></span></li>`).join('')}</ul>`, act:`<button class="btn pov-act" data-c="${A('go','plan')}">Vezi planul</button>` });
  return e;
}
function anCard(){
  const an = anulPovestii(); if (!an) return ''; const r = dateAn(an); if (!r || !(r.bani || r.luni)) return '';
  return `<button class="card ancard" data-c="${A('anPoveste')}"><span class="an-nr num" aria-hidden="true">${an}</span><span class="tx"><b>Anul tău ${an}</b><small>${r.bani?`${S.privat?'•••':sg(r.bani.castig,0)} lei câștig real`:'Pe scurt, din datele tale'}</small></span><span class="an-p">${ic('play')}</span></button>`;
}
function anPoveste(){ const an = anulPovestii(); if (an) povesteDeschide(ecraneAn(an), `Anul ${an}, pe scurt`); }
function poveste(){ povesteDeschide(ecranePoveste(), 'Raportul ca poveste'); }
function povesteDeschide(E, eticheta){
  if (POV || !E.length) return;
  const el = document.createElement('div'); el.className = 'poveste'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label',eticheta);
  POV = { el, E, i: 0, t: null };
  el.innerHTML = `<div class="pov-bg" aria-hidden="true"></div><div class="pov-bare">${E.map(()=>'<span><i></i></span>').join('')}</div>
    <div class="pov-cap">${LOGO('pov-logo', false)}<b>Analist</b><button class="pov-x" aria-label="Închide"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="pov-scena"></div>
    <button class="pov-st" aria-label="Înapoi"></button><button class="pov-dr" aria-label="Înainte"></button>`;
  document.body.appendChild(el); document.body.classList.add('pov-deschis');
  el.querySelector('.pov-x').onclick = povInchide; el.querySelector('.pov-st').onclick = () => povMergi(-1); el.querySelector('.pov-dr').onclick = () => povMergi(1);
  el.addEventListener('keydown', ev => { if (ev.key==='Escape') povInchide(); if (ev.key==='ArrowRight') povMergi(1); if (ev.key==='ArrowLeft') povMergi(-1); });
  el.addEventListener('click', ev => { const b = ev.target.closest('.pov-act'); if (b) { povInchide(); ruleazaCmd(b.dataset.c, b, ev); } });
  povArata(); el.querySelector('.pov-x').focus(); vib();
}
function povArata(){
  const P = POV; if (!P) return; const x = P.E[P.i];
  P.el.querySelectorAll('.pov-bare span').forEach((b,k)=>{ b.className = k<P.i ? 'gata' : k===P.i ? 'acum' : ''; });
  P.el.querySelector('.pov-scena').innerHTML = `<div class="pov-ecran ${x.cls}"><div class="pov-eti">${esc(x.eti)}</div><h2>${x.titlu}</h2>
    ${x.cifra?`<div class="pov-cifra num">${x.cifra}</div>`:''}${x.corp||''}${x.act||''}</div>`;
  montaOrbite(P.el);
  // ecranele cu mai mult text stau mai mult: 6 s + ~1 s la fiecare 120 de caractere
  const durata = Math.min(16000, 6000 + Math.round((P.el.querySelector('.pov-ecran').textContent.length)/120)*1000);
  P.el.style.setProperty('--dur', durata+'ms');
  clearTimeout(P.t); const lin = matchMedia('(prefers-reduced-motion: reduce)').matches || S.fx==='redus';
  if (!lin && P.i < P.E.length-1) P.t = setTimeout(()=>povMergi(1), durata);
}
function povMergi(d){ const P = POV; if (!P) return; const n = P.i + d; if (n >= P.E.length) return povInchide(); P.i = Math.max(0, n); povArata(); }
function povInchide(){ const P = POV; if (!P) return; clearTimeout(P.t); POV = null; P.el.classList.add('pleaca'); document.body.classList.remove('pov-deschis'); setTimeout(()=>P.el.remove(), 320); }
// „Harta ›”: comută pozițiile pe hartă și duce ecranul la ea (harta e mai jos pe pagină; fără derulare părea că butonul nu face nimic)
function hartaAcasa(){ if (S.vizAzi !== 'harta') { S.vizAzi = 'harta'; save(); render(); } vib();
  // secțiunile de mai jos se desenează abia când ajung pe ecran (content-visibility), deci înălțimile se schimbă din mers:
  // după derularea lină măsor din nou și corectez, ca harta să ajungă sigur sub antet
  const tinta = () => { const t = document.querySelector('.tmap2'); return t ? Math.max(0, t.getBoundingClientRect().top + scrollY - (document.querySelector('header')?.offsetHeight||0) - 70) : null; };
  requestAnimationFrame(()=>{ const y = tinta(); if (y == null) return; scrollTo({ top: y, behavior: miscareRedusa() ? 'auto' : 'smooth' });
    setTimeout(()=>{ const y2 = tinta(); if (y2 != null && Math.abs(y2 - scrollY) > 24) scrollTo({ top: y2, behavior: 'auto' }); }, 650); }); }
function vAzi(){
  const C = CONTURI.some(([k])=>k===S.cont) ? S.cont : 'toate', VC = vedereCont(C);
  const {lei:pnl,pct:pc,estimat:costEstimat} = castigPePozitii(VC);
  const rand = randamentAfisat(C);
  const iv = intraValid() ? Object.fromEntries(INTRA.pozitii.map(x=>[x.symbol,x])) : null;
  const SORT = {semnal:(a,b)=>(ORD[sem(a)]-ORD[sem(b)])||(b.pondere-a.pondere), pondere:(a,b)=>b.pondere-a.pondere, castig:(a,b)=>b.pnlPct-a.pnlPct,
    azi:(a,b)=>((ziua(C,b.symbol).pct ?? -1e9)-(ziua(C,a.symbol).pct ?? -1e9))};
  const poz = [...VC.poz].sort(SORT[S.sort]||SORT.semnal);
  const zi = ziua(C), t = tr(zi.pct, 0.15);
  const c = ceFac(), ist = (IST||[]).filter(x=>Number.isFinite(x.totalRON)).slice(-60);
  let h = '';
  h += pazaBanner() + bandaVechime() + bandaToken() + bandaAnaliza() + bandaPush();
  // v0.49: cât rulează, progresul e doar în antet. Banda apare numai dacă durează peste un minut.
  if (RULEAZA && PROGRES_LENT === true) h += bandaIlustrata('ruleaza', 'Durează mai mult ca de obicei', 'GitHub e aglomerat acum. Poți închide aplicația: primești notificare când analiza e gata.', 'rulc');
  else if (OFFLINE) h += bandaIlustrata('offline', 'Fără internet', `Vezi datele din ${esc(cand(SNAP.generat))}. Se actualizează singur când revine conexiunea.`);
  // 1) Portofoliul: totalul, ziua, câștigul, luna
  const evolutie = graficCont(C, ist);
  // intrarea animată ține 2,5 s de la prima afișare după deblocare; o redesenare în acest timp o păstrează, apoi nu se mai repetă
  if (!vAzi.t0) { vAzi.t0 = Date.now(); setTimeout(()=>document.querySelector('.cel-home.intrare')?.classList.remove('intrare'), 2600); }
  const intra = Date.now() - vAzi.t0 < 2500;
  h += `<div class="cel-home${intra?' intrare':''}"><div class="card hcard erou ${t}"><div class="home-top">
    <div class="home-horizon">
    <div class="home-sky" aria-hidden="true"></div>
    <div class="home-value">
    <h1 class="cel-title cel-naratiune">${naratiune(C, VC, zi)}</h1>
    <div class="row cel-accounts"><div class="seg mini" role="group" aria-label="Conturi de brokeraj" data-noswipe>${CONTURI.map(([k,tt])=>`<button class="${C===k?'on':''}" aria-pressed="${C===k}" data-c="${A('setCont',k)}">${tt}</button>`).join('')}</div>
      <button class="eye" aria-label="${S.privat?'Arată sumele':'Ascunde sumele'}" data-c="${A('comutaPrivat')}">${ic('ochi')}${S.privat?'Arată':'Ascunde'}</button></div>
    <div class="lbl cel-total-label">Valoarea portofoliului</div>
    <div class="hero num big">${S.privat?'•••••':odo(nf(VC.total))}<small>lei</small></div>
    <div class="sub num hero-cand" title="${VC.live ? `Cantitățile și costurile din analiza ${esc(cand(SNAP.generat))}` : ''}">${VC.live ? `Prețuri ${esc(cand(VC.live))}` : `Din analiza ${esc(cand(SNAP.generat))}`}${zi.lei!=null&&Number.isFinite(zi.lei)&&zi.acoperite>0&&zi.acoperite<zi.total?` · ${zi.acoperite}/${zi.total} la brokeri`:''}</div>
    ${VC.usd?`<div class="sub num" style="margin-top:8px">În dolari, ca în aplicația eToro: <b class="ink2">$${S.privat?'•••':nf(VC.usd.v)}</b> · <span class="${cls(VC.usd.v-VC.usd.c)}">${S.privat?'•••':(VC.usd.v-VC.usd.c>=0?'+':'−')+'$'+nf(Math.abs(VC.usd.v-VC.usd.c))}</span></div>`:''}
    ${C==='eToro'?costEtoroHTML():''}
    ${C!=='toate'?`<div class="sub" style="margin-top:8px">${VC.poz.length} ${VC.poz.length===1?'poziție':'poziții'}${SNAP.totalRON>0?` · ${nf(VC.total/SNAP.totalRON*100,1)}% din portofoliu`:''}. Semnalele și planul țin cont de ambele conturi.</div>`:''}
    </div></div>
    <div class="kpi3 num">
      ${zi.lei!=null&&Number.isFinite(zi.lei) ? '' : `<div class="home-kpi"><span>${zi.data===ziBucuresti()?'Azi · estimat':zi.data?'Sesiunea '+ziRo(zi.data,false)+' · estimat':'Mișcare zilnică'}</span>${mv(zi.pct,1,0.15)}<small>${zi.lei==null?'Date insuficiente':sgL(zi.lei)+' lei'}${zi.acoperite>0 && zi.acoperite<zi.total?` · ${zi.acoperite}/${zi.total} la brokeri`:''}</small></div>`}
      <button type="button" class="home-kpi" data-c="${A('termen','castigAcum')}"><span>Câștig pe pozițiile deschise${costEstimat?' · estimat':''}</span>${mv(pc,1,0.5)}<small>${pnl==null?'Cost indisponibil':sgL(pnl)+' lei'}</small></button>
      ${(()=>{ const bl = bilantBani(); if (C==='toate' && bl?.total && bl.toate) return `<button type="button" class="home-kpi" data-c="${A('deschideSect','randament')}"><span>Câștig real, din ${esc(lunaRo(bl.total.dela))}</span>
      <b class="${cls(bl.total.castig)}">${bl.total.anual!=null?sg(bl.total.anual,1)+'% pe an':sg(bl.total.pct,1)+'%'}</b><small>${sgL(bl.total.castig,0)} lei față de ${S.privat?'•••':nf(bl.total.pus,0)} depuși</small></button>`;
      return `<button type="button" class="home-kpi" data-c="${A('deschideSect','randament')}"><span>${esc(titluRandament(rand))}</span>
      <b class="${cls(rand.v)}">${Number.isFinite(rand.v)?sg(rand.v,1)+'%':'–'}</b><small>${esc(rand.motiv)}</small></button>`; })()}
    </div>
    ${miscatori(C, VC)}
    </div>${surseLinie()}</div>`;
  // 2) Ce ai de făcut
  // v0.84: un singur card: întâi pasul de acum, apoi ce mai contează luna asta
  const randuri = planDateComplete() && !dateVechi() ? lunaRanduri(!c.luna, C) : '';
  h += `<aside class="home-aside"><div class="card todo" style="--k:var(${c.k})"><div class="home-signal"><span class="tic">${ic(TODO_IC[c.k]||'bec')}</span><div><h2>Ce fac acum</h2><div class="tag">${esc(c.tag)}</div></div></div>
    <h3>${esc(c.titlu)}</h3>${c.text?`<p>${link(c.text)}</p>`:''}
    ${c.acts.length?`<div class="acts">${c.acts.map((a,i)=>`<button class="btn sm ${i?'ghost':''}" data-c="${esc(JSON.stringify(a[1]))}">${esc(a[0])}</button>`).join('')}</div>`:''}
    ${c.extra?`<div class="sub" style="margin-top:8px">și încă ${c.extra} ${c.extra===1?'semnal':'semnale'} mai jos</div>`:''}${randuri}</div>`;
  h += pensieCard() + anCard();
  // 5) Raportul de dimineață
  if (RAP || RAP_STARE) {
    const linii = (RAP || '').split('\n'), i = linii.findIndex(l=>/^##\s+Pe scurt/i.test(l)), puncte = [];
    for (let k=i+1; i>=0 && k<linii.length && !/^#/.test(linii[k]); k++) { const m=linii[k].match(/^\s*[-*]\s+(.*)/); if(m) puncte.push(m[1]); }
    if (puncte.length>1 && /^\**Analiză din [\d-]+\.?\**\s*Date din ultima analiză completă/.test(puncte[0])) puncte.shift();
    const titlu = (linii.find(l=>/^#\s/.test(l))||'# Raportul de dimineață').replace(/^#\s+/,'');
    // v0.56: raportul ca un card: data, titlul zilei mare, „Pe scurt” ca pastile care se desfac la atingere, butonul spre tot raportul
    const zr = etichetaDataRaport(RAP), dinPunct = /^raport(ul)?\b/i.test(titlu) && puncte.length > 1, cap = dinPunct ? md(puncte[0]).replace(/<[^>]+>/g,'') : titlu.replace(/^raportul de dimineață[,:\s–-]*/i,'') || titlu;
    if (dinPunct) puncte.shift();
    const ICP = ['puls','stea','calendar'];
    h += `<article class="card rapc2 cel-brief"><div class="home-edition"><h2>Raportul de dimineață</h2>
      ${zr?`<span class="rchip">${ic('raport')}${esc(zr)}</span>`:''}</div>
      <h3 class="rtit">${esc(RAP ? cap : RAP_STARE)}</h3>
      ${RAP && RAP_STARE ? `<div class="sub">${esc(RAP_STARE)} Se afișează ultima ediție salvată.</div>` : ''}
      ${puncte.length?`<div class="rpst">${puncte.slice(0,3).map((x,k)=>`<button class="rpas" style="--k:var(${['--acc2','--pos','--warn'][k]})" data-c="${A('comutaPastila','$el')}" aria-expanded="false"><span class="tic">${ic(ICP[k])}</span><span class="tx">${md(x).replace(/^<p>|<\/p>$/g,'')}</span></button>`).join('')}</div>`:''}
      <div class="acts rap-acts">${RAP?`<button class="btn" data-c="${A('poveste')}">${ic('play')}Vezi ca poveste</button><button class="btn ghost" data-c="${A('raport')}">Tot raportul</button>`:`<button class="btn" data-c="${A('raport')}">Verifică raportul</button>`}</div></article>`;
  }
  // v0.84: graficul și ritmul stau în cardul lor, după „Ce fac acum” și pensie
  const banda = ritmBanda();
  h += `</aside>${evolutie||banda?`<div class="card erou hgraf">${evolutie?`<div class="home-market"><h2>Evoluția portofoliului</h2>${evolutie}</div>`:''}${banda}</div>`:''}</div>`;
  if (SNAP.paza?.global) h += `<div class="al err"><b>Date de verificat.</b> ${esc(SNAP.paza.motiv)} Semnalele de azi au fost oprite.</div>`;
  if (zi.acoperite) h += `<div class="sub nota-zi">Mișcarea în lei estimează variația unităților deschise, față de închiderea de referință. Fluxurile de bani, tranzacțiile închise și dividendele sunt separate.</div>`;

  // 3) Pozițiile: listă sau harta zilei
  const viz = S.vizAzi==='harta' && !incepator() ? 'harta' : 'lista';
  const sus = VC.poz.filter(p=>tr(MISC(p))==='up').length, jos = VC.poz.filter(p=>tr(MISC(p))==='down').length;
  h += `<div class="sec"><h2>${C==='toate'?'Pozițiile tale':'Pozițiile din '+esc(C)} ${q(viz==='harta'?'harta':'pondere')}</h2><span class="sub num"><span class="up">${TRI(true)} ${sus}</span> · <span class="down">${TRI(false)} ${jos}</span> · ${poz.length}</span></div>
  ${incepator()?indiciu('Eticheta colorată de lângă fiecare acțiune îți spune ce faci cu ea luna aceasta. Atinge o poziție ca să vezi de ce.')+`<div class="cbar" data-noswipe><button class="cauta" data-c="${A('cautare')}" aria-label="Caută o acțiune, inclusiv idei noi">${ic('lupa')}<span>Caută</span></button></div>`:`<div class="vbar" data-noswipe><div class="seg vis">${[['lista','Listă'],['harta','Hartă']].map(([k,t])=>`<button class="${viz===k?'on':''}" data-c="${A('setViz',k)}">${ic(k==='lista'?'lista':'harta')}${t}</button>`).join('')}</div><button class="cauta" data-c="${A('cautare')}" aria-label="Caută o acțiune, inclusiv idei noi">${ic('lupa')}<span>Caută</span></button></div>`}
  ${viz==='lista'&&!incepator()?`<div class="sortr" data-noswipe role="group" aria-label="Ordonează pozițiile după"><div class="chips">${[['semnal','Semnal'],['pondere','Pondere'],['castig','Câștig'],['azi',iv?'Azi':'Ziua']].map(([k,t])=>`<button class="${(S.sort||'semnal')===k?'on':''}" data-c="${A('setSort',k)}">${t}</button>`).join('')}</div></div>`:''}
  ${viz==='harta'?`<div class="card" style="padding:8px">${harta(VC.poz)}</div>`:''}
  ${viz==='lista'?`<div class="list2${poz.some(p=>{ const d=ziua(p.peCont?S.cont:'toate',p.symbol); return d.acoperite===d.total && d.pct!=null; })?'':' fara-zi'}">` + poz.map((p,k)=>pozitieRand(p,k,iv)).join('') + `</div>`:''}
  ${!poz.length?'<div class="card sub">Nu există poziții analizate în selecția curentă.</div>':''}`;
  if (C!=='Trading 212' && SNAP.pozitiiExcluse?.length) h += `<div class="card"><b>Poziții eToro afișate separat</b>
    <div class="sub">Pozițiile short sau cu levier sunt excluse din totalurile și semnalele pentru investițiile obișnuite.</div>
    ${SNAP.pozitiiExcluse.map(p=>`<div class="row"><span>${esc(p.symbol)}</span><span class="sub">${esc(p.tip)}</span></div>`).join('')}</div>`;
  // 4) Riscuri și praguri
  h += deStiutHTML();
  // Lecția zilei, din tabul Învață
  { const lp = lectiaPotrivita(), rc = recapitulareAzi();
    if (lp) h += `<div class="sec"><h2>Lecție recomandată</h2></div><button class="card lz" data-c="${A('deschideLectiePotrivita',lp.l.id)}"><span class="tic" style="--k:var(--opor)">${ic(lp.l.m.ic)}</span><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:var(--t3)">${esc(lp.l.t)}</div><div class="sub">${esc(lp.motiv)}</div></div><span class="ch">${ic('chev')}</span></button>`;
    if (rc) h += `<button class="card lz" data-c="${A('arataRecap',rc)}"><span class="tic" style="--k:var(--acc2)">${ic('stea')}</span><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:var(--t3)">O întrebare de recapitulare</div><div class="sub">din „${esc(TOATE_LECTIILE().find(x=>x.id===rc)?.t||'')}”, ca să nu uiți</div></div><span class="ch">${ic('chev')}</span></button>`;
    if (!lp) { const lz = lectiaZilei(), n = TOATE_LECTIILE().filter(l=>citit(l.id)).length;
    if (!citit(lz.id)) h += `<div class="sec"><h2>Lecția zilei</h2><button class="link" data-c="${A('go','invata')}">${n} din ${TOATE_LECTIILE().length} ›</button></div><button class="card lz" data-c="${A('deschideLectie',lz.id)}"><span class="tic" style="--k:var(--acc)">${ic(lz.m.ic)}</span><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:var(--t3)">${esc(lz.t)}</div><div class="sub">${esc(lz.k)}</div></div><span class="ch">${ic('chev')}</span></button>`; } }
  return h;
}

// Un motiv din analiză: „+ …” în favoare, „− …” împotrivă, „· …” neutru.
function motiv(m){ const t=m[0], c=t==='+'?'--pos':t==='−'?'--neg':'--mut', ic=t==='+'?TRI(true):t==='−'?TRI(false):'<i class="pct"></i>';
  return `<li style="display:flex;gap:12px;align-items:baseline"><span class="mot" style="color:var(${c});flex:none;width:12px;text-align:center">${ic}</span><span>${link(m.replace(/^[+−·]\s*/,''))}</span></li>`; }

// ===== Detaliu poziție =====
let DET = {sym:null, zile:126};
// O linie de „radiografie”: etichetă, valoare și o bară cu zone, marcaj și, opțional, o țintă.
function rg({t, v, k='--acc', min=0, max=100, x, zone=[], tinta, cent, gl, nota}){
  const pz = a => Math.min(Math.max((a-min)/(max-min)*100,0),100);
  const bar = cent!=null
    ? `<i class="fill" style="background:var(${k});${x>=cent?`left:${pz(cent)}%;width:${pz(x)-pz(cent)}%`:`left:${pz(x)}%;width:${pz(cent)-pz(x)}%`}"></i><b class="mid" style="left:${pz(cent)}%"></b>`
    : `<i class="fill" style="background:var(${k});width:${pz(x)}%"></i>`;
  return `<div class="rg" ${gl?`data-c="${A('termen',gl)}"`:''}><div class="row"><span>${(()=>{ const i=t.lastIndexOf(' '); return t.slice(0,i+1)+`<span style="white-space:nowrap">${t.slice(i+1)}${gl?'<span class="q" style="pointer-events:none">?</span>':''}</span>`; })()}</span><b class="num" style="color:var(${k})">${v}</b></div>
    <div class="trk">${zone.map(([a,b,c])=>`<i class="zn" style="left:${pz(a)}%;width:${pz(b)-pz(a)}%;background:var(${c})"></i>`).join('')}${bar}${tinta!=null?`<b class="tg" style="left:${pz(tinta)}%"></b>`:''}<i class="dotm" style="left:${pz(x)}%;background:var(${k})"></i></div>
</div>`;
}
function radiografie(p){
  const i = p.ind || {}, e = SNAP.etfRef || {}, out = [];
  if (i.sma200) { const d=(i.pret/i.sma200-1)*100; out.push(rg({t:'Trend lung (față de media de 200 de zile)', v:sg(d,1)+'%', k:d>=0?'--pos':'--neg', min:-40, max:40, x:d, cent:0, gl:'m200', nota:d>=0?'Prețul e peste media lungă: trendul e în sus.':'Prețul e sub media lungă: trendul e în jos.'})); }
  if (i.rsi!=null) { const r=i.rsi; out.push(rg({t:'Viteza ultimelor săptămâni (RSI)', v:nf(r,0), k:r>70?'--warn':r<30?'--opor':'--acc', x:r, zone:[[0,30,'--opor'],[70,100,'--warn']], gl:'rsi', nota:r>70?'A urcat foarte repede. De obicei urmează o pauză.':r<30?'A scăzut foarte repede. Poate fi un preț bun, dacă motivul de a o ține e valabil.':'Zonă normală.'})); }
  if (!p.etf && i.protectie) { const d=(i.pret/i.protectie-1)*100; out.push(rg({t:'Distanța până la nivelul de alertă', v:sg(d,1)+'%', k:d<5?'--warn':'--pos', min:0, max:40, x:Math.max(d,0), zone:[[0,5,'--warn']], gl:'prot', nota:d<0?'Prețul e sub nivelul de alertă.':`Ar trebui să scadă ${nf(d,1)}% ca să atingă pragul.`})); }
  out.push(rg({t:'Pondere în portofoliu', v:`${nf(p.pondere,1)}% <span class="mut" style="font-weight:500">/ țintă ${nf(p.tinta,0)}%</span>`, k:p.pondere>p.tinta*1.5&&!p.etf?'--warn':'--acc', max:Math.max(p.pondere,p.tinta)*1.4||10, x:p.pondere, tinta:p.tinta, gl:'pondere'}));
  const dAn = p.etf ? null : fataDeVWCE(p,e);
  if (dAn!=null) out.push(rg({t:`Față de ${RP()}, pe ultimul an în lei`, v:sg(dAn,1)+' pp', k:dAn>=0?'--pos':'--neg', min:-60, max:60, x:Math.max(Math.min(dAn,60),-60), cent:0, gl:'pp'}));
  if (p.rec) { const b=(p.rec.strongBuy||0)+(p.rec.buy||0), h=p.rec.hold||0, s=(p.rec.sell||0)+(p.rec.strongSell||0), t=b+h+s||1;
    out.push(`<div class="rg" data-c="${A('termen','analisti')}"><div class="row"><span>Ce spun analiștii <span class="q" style="pointer-events:none">?</span></span><b class="num">${b+h+s} analiști</b></div>
      <div class="trk stk"><i style="width:${b/t*100}%;background:var(--pos)"></i><i style="width:${h/t*100}%;background:var(--flat)"></i><i style="width:${s/t*100}%;background:var(--neg)"></i></div>
      <div class="sub" style="margin-top:4px"><span class="up">${b} cumpărare</span> · ${h} păstrare · <span class="down">${s} vânzare</span></div></div>`); }
  const f = p.fund || {};
  const chips = [f.pe!=null?[`P/E ${nf(f.pe,0)}`, f.pe>60?'--warn':f.pe>0&&f.pe<15?'--pos':'--flat','pe']:null, f.crestereVenit!=null?[`Venituri ${sg(f.crestereVenit,0)}%/an`, f.crestereVenit>15?'--pos':f.crestereVenit<0?'--neg':'--flat',null]:null,
    i.atrPct!=null?[`Mișcare zilnică ~${nf(i.atrPct,1)}%`,'--flat','atr']:null, p.rezultate?[`Rezultate ${ziRo(p.rezultate,false)}`,'--opor',null]:null].filter(Boolean);
  return out.join('') + (chips.length?`<div class="chips" style="margin-top:12px">${chips.map(([t,k,g])=>`<button class="num" style="color:var(${k});border-color:color-mix(in srgb,var(${k}) 35%,var(--line))" ${g?`data-c="${A('termen',g)}"`:''}>${t}</button>`).join('')}</div>`:'');
}
function detaliu(sym, zile){
  const p0 = SNAP.pozitii.find(x=>x.symbol===sym); if(!p0) return;
  const p = pozLive(p0); // v0.73: valoarea și câștigul la prețul de acum, ca în listă
  if (sym!==DET.sym || !zile) DET = {sym, zile: DET.zile||126, det:false, nota:false, ad:'sub'}; if (zile) DET.zile = zile;
  const i = p.ind || {}, se = p.serie, u = sem(p), col = culoareTema(p.tema);
  let graf = '';
  if (se?.c?.length > 5) {
    const PER = [[21,'1 lună'],[63,'3 luni'],[126,'6 luni'],[252,'1 an']].filter(([z],k)=>k===0 || se.c.length >= z*0.9);
    if (!PER.some(([z])=>z===DET.zile)) DET.zile = PER.at(-1)[0];
    const k = Math.max(0, se.c.length - DET.zile - 1), c = se.c.slice(k), rp = (c.at(-1)/c[0]-1)*100, tp = tr(rp, 0.5), lc = TCOL[tp]==='--flat'?'--s1':TCOL[tp];
    const prot = !p.etf && i.protectie;
    graf = `<div class="fgraf"><div class="seg" style="margin:12px 0">${PER.map(([z,t])=>`<button class="${DET.zile===z?'on':''}" data-c="${A('detaliu',sym,z)}">${t}</button>`).join('')}</div>
      <div class="row" id="rper" style="margin-bottom:8px"><span class="sub">În ultimele ${esc(PER.find(([z])=>z===DET.zile)[1])}</span>${mv(rp,0,0.5)}</div>`
      + lineChart({series:[{name:'Preț',short:'Preț',v:c,color:lc},{name:'Media de 50 de zile',short:'Media 50 de zile',v:se.m50.slice(k),color:'--mut',w:1.4}], x:se.d.slice(k), erou:1, fmt:x=>nf(x)+' '+(p.moneda||''),
          h: prot?[{v:i.protectie,color:'--warn',eticheta:''}]:[], area:1, aria:`Prețul ${p.symbol}`, anim:'fisa-'+p.symbol, bula:i=>i?`${sg((c[i]/c[0]-1)*100,1)}% de la început`:'începutul perioadei'})
      + `${prot?`<div class="leg"><span style="color:var(--warn)"><i class="d" style="background:var(--warn)"></i><button class="term" data-c="${A('termen','prot')}">Nivel de alertă</button>&nbsp;<b class="num">${nf(i.protectie)}</b></span></div>`:''}</div>`;
  }
  const VIC = {uita:'alerta', cumpara:'portofel', reducere:'stea', las:'scut'};
  const cl = culoriActiune(p.symbol), stil = cl ? `--c:${cl.c};--acc:${cl.c};--acc2:${cl.c2};--accInk:${cl.ink}` : `--c:var(${col})`;
  const html = `<div class="fisa" style="${stil}"><div class="dh"><i class="fisa-planeta" aria-hidden="true"></i><div class="grab"></div>
    <div style="display:flex;gap:16px;align-items:center">${avatar(p,'lg')}<div style="flex:1;min-width:0"><div class="row"><div class="fd" style="font-size:var(--t5);font-weight:700">${p.oportunitate?`<span class="star">${ic('stea')}</span>`:''}${esc(p.symbol)}</div>${chipP(p)}</div>
      <div class="sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name||'')}</div>${laBroker(p)?`<div class="sub">${esc(laBroker(p))}</div>`:''}${ecusonSector(p)}</div></div></div>
  <div class="card erou ferou ${tr(MISC(p))}">
    <div class="row" style="align-items:flex-end;flex-wrap:wrap"><div><div class="hero num" style="font-size:var(--t6);margin:0">${nf(miscare(p)?.pret ?? i.pret)}<small>${esc(p.moneda||'')}</small></div><div class="sub">${({ acum: 'preț acum', azi: `preț la ${oraRo(SNAP.generat)} (bursa e deschisă)` })[miscare(p)?.cand] || 'preț de închidere'}${intraDubioase().some(x=>x.symbol===p.symbol) ? '. Prețul primit azi pare greșit (o eroare de date sau o divizare), așa că rămâne cel de ieri.' : ''}</div></div>
      <div style="text-align:right">${mv(MISC(p),1)}<div class="sub" style="margin-top:4px">${momentPoz(p)}</div></div></div>
    ${graf}
    <div class="kpi3 num">
      <div><span>Valoare</span><b class="fd">${lei(p.valueRON,0)}</b><small class="sub">${p.brokers.length>1?'2 conturi':esc(p.brokers[0].broker)}</small></div>
      <div><span>Câștig</span><b class="fd ${cls(p.pnlPct)}">${sg(p.pnlPct,1)}%</b><small class="sub">${sgL(p.pnlRON,0)} lei</small></div>
      <div data-c="${A('termen','pondere')}"><span>Pondere</span><b class="fd">${nf(p.pondere,1)}%</b><small class="sub">țintă ${nf(p.tinta,0)}%</small></div>
    </div></div>
  <div class="vd" style="--k:var(${semCol(p)})">${ic(VIC[u])}<div>${link(verdict(p))}</div></div>
  ${verdictHTML(p.symbol, true)}
  ${incepator()?'':`<div class="sec"><h2>Indicatorii acțiunii</h2></div><div class="card" style="padding:8px 16px 16px">${radiografie(p)}</div>`}
  ${alerteHTML(p)}
  <button class="sec" style="width:100%;background:none;border:0;padding:24px 0 0;cursor:pointer" aria-expanded="${!!DET.det}" data-c="${A('detComuta',sym)}"><h2>Detalii</h2><span class="sub">${DET.det?'ascunde ▴':'motive, cifre, conturi ▾'}</span></button>
  ${DET.det?`<div class="card"><div class="lbl" style="margin:0 0 2px">Semnalul motorului: ${esc(ETI[p.semnal])}</div>
  ${p.atentie.slice(u==='uita'?1:0).map(a=>`<div class="al" style="margin-top:8px">${structurat(a)}</div>`).join('')}
  ${p.oportunitate?`<div class="al good" style="margin-top:8px">★ ${link(p.oportunitate)} <button class="link" data-c="${A('momentFoaie',p.symbol)}">Vezi momentul ›</button></div>`:''}
  <ul class="m">${p.motive.map(motiv).join('')||'<li>Date insuficiente</li>'}</ul></div>
  <div class="sec"><h2>Poziția ta</h2></div><div class="card"><div class="kv num">
    <span>Câștig în lei</span><span class="${cls(p.pnlRON)}">${sgL(p.pnlRON)} lei</span>
    ${p.brokers.map(b=>`<span>${esc(b.broker)} (${esc(b.symbol)})</span><span>${lei(b.valueRON)}</span>`).join('')}
    ${!p.etf&&i.protectie?`<span>Nivel de alertă ${q('prot')}</span><span>${nf(i.protectie)} (${sg((i.protectie/i.pret-1)*100,1)}%)</span>`:''}
    <span>Monedă</span><span>${esc(p.moneda)}</span></div></div>
  <div class="sec"><h2>Fundamentale și indicatori</h2></div><div class="card"><div class="kv num">
    <span>P/E ${q('pe')}</span><span>${nf(p.fund?.pe,1)}</span>
    <span>Creșterea veniturilor</span><span>${p.fund?.crestereVenit==null?'–':sg(p.fund.crestereVenit,1)+'%'}</span>
    <span>Media de 50 de zile ${q('m50')}</span><span>${nf(i.sma50)}</span>
    <span>Media de 200 de zile ${q('m200')}</span><span>${nf(i.sma200)}</span>
    <span>Față de maximul pe 3 luni</span><span>${sg(i.deLaMaxim3l,1)}%</span>
    <span>Randament 3 luni / 6 luni / 1 an</span><span>${sg(i.r3l,1)}% / ${sg(i.r6l,1)}% / ${sg(i.r1a,1)}%</span>
    ${p.rezultate?`<span>Rezultate trimestriale</span><span>${ziRo(p.rezultate)}</span>`:''}</div></div>`:''}
  ${inPlan(p.symbol)?`<div style="margin-top:16px">${butoaneBrokeri()}</div>`:''}
  ${DET.nota?`<input id="jnota" placeholder="Ce vrei să ții minte despre ${esc(p.symbol)}?" maxlength="300"><button class="btn" data-c="${A('notaJurnal',p.symbol)}">Salvează nota</button>`
    :`<button class="link" style="display:block;margin:16px auto 4px" data-c="${A('detNota',sym)}">+ Notează ceva despre ${esc(p.symbol)}</button>`}
  ${!p.etf?`<button class="btn ghost" style="margin-top:8px" data-c="${A('verificaInainte',p.symbol)}">Vreau să cumpăr: verifică întâi</button>`:''}
  <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button></div>`;
  if ($('sheet').classList.contains('on') && zile) { const st=$('sheet').scrollTop; $('sheet').innerHTML = html; iconiteSectiuni($('sheet')); montaGrafice(); $('sheet').scrollTop=st; return; }
  openSheet(html);
}
function notaJurnal(sym){ vib();
  const t = $('jnota').value.trim(); if (!t) { toast('Scrie nota întâi.'); return; }
  const p = SNAP.pozitii.find(x=>x.symbol===sym), etf = SNAP.pozitii.find(x=>x.etf);
  J.unshift({ id: Date.now(), data: new Date().toISOString().slice(0,10), symbol: sym, actiune: 'altceva', semnal: p.semnal,
    pret: p.ind?.pret ?? null, pretETF: etf?.ind?.pret ?? null, nota: t });
  if (saveJ()) { DET.nota=false; detaliu(sym, DET.zile); toast('Notat. O găsești în Analiză → Deciziile tale.'); }
}
// Foi pe două niveluri: o explicație se deschide peste detaliu fără să-l închidă.
// v0.57: o foaie lungă se deschide pe jumătate (vezi pagina de dedesubt); tragi în sus ca s-o mărești, în jos ca s-o închizi.
let FOAIE_INLOC = false;
const FOAIE_JUM = 0.62;
function jumFoaie(sh, da){
  sh.classList.remove('jum'); if (!da || miscareRedusa() || DESK.matches) return; // v0.59: pe calculator foaia e o fereastră la mijloc, nu se deschide pe jumătate
  const h = sh.offsetHeight, off = Math.round(h - innerHeight*FOAIE_JUM);
  if (sh.scrollHeight > innerHeight*0.8 && off > 48) { sh.style.setProperty('--jum', off+'px'); sh.classList.add('jum'); }
}
function foaiePlina(sh){
  if (!sh.classList.contains('jum')) return; const off = parseFloat(sh.style.getPropertyValue('--jum'))||0;
  sh.style.transition='none'; sh.style.transform=`translateY(${off}px)`; sh.classList.remove('jum'); sh.offsetHeight;
  sh.style.transition = `transform .42s cubic-bezier(.2,1.15,.35,1)`; sh.style.transform='';
  setTimeout(()=>{ sh.style.transition=''; }, 460);
}
function openSheet(html, opt={}){
  const lvl2 = $('sheet').classList.contains('on'), sh = $(lvl2?'sheet2':'sheet'), vl = $(lvl2?'veil2':'veil');
  sh.innerHTML = html; iconiteSectiuni(sh); esalon(sh.querySelector(":scope>.fisa")||sh); sh.scrollTop = 0;
  jumFoaie(sh, !lvl2 && !opt.plin && !sh.querySelector('[data-plin]'));
  vl.classList.add('on'); sh.classList.add('on'); document.documentElement.classList.add('blocat');
  if (FOAIE_INLOC) { FOAIE_INLOC = false; history.replaceState({s:lvl2?2:1},''); } else history.pushState({s:lvl2?2:1},''); graficeDupaCadru();
}
function closeSheet(fromPop){
  if (!$('sheet').classList.contains('on') && !$('sheet2').classList.contains('on')) return;
    const lvl2 = $('sheet2').classList.contains('on'), a = !lvl2 && $('sheet').querySelector('.dh .av'), li = a && DET.sym && document.querySelector(`.pr[data-s="${CSS.escape(DET.sym)}"] .av`);
  // sigla se întoarce în listă (copie animată), în timp ce foaia coboară prin CSS
  if (a && li) { const r = li.getBoundingClientRect(); zborAvatar(a, li, () => r, 300); }
  inchideFoaia(fromPop);
}
function inchideFoaia(fromPop){
  const lvl2 = $('sheet2').classList.contains('on'), sh = $(lvl2?'sheet2':'sheet'), vl = $(lvl2?'veil2':'veil');
  if (!sh.classList.contains('on')) return; // deja închisă (de exemplu, două închideri la rând în timpul tranziției)
  sh.classList.remove('on'); vl.classList.remove('on'); setTimeout(()=>{ if (!sh.classList.contains('on')) sh.classList.remove('jum'); }, 450);
  if (!$('sheet').classList.contains('on')) document.documentElement.classList.remove('blocat');
  if(!fromPop && history.state?.s) { IGNORE_POP=true; history.back(); }
}
// history.back() declanșat de noi nu trebuie să mai închidă încă o foaie
let IGNORE_POP=false;
addEventListener('popstate',()=>{ if(IGNORE_POP){ IGNORE_POP=false; return; } if($('sheet2').classList.contains('on')||$('sheet').classList.contains('on')) closeSheet(true); });

// ===== Plan =====
const TREPTE_TEXT = {
  'foarte lung':'Ai timp să treci prin mai multe crize și să le recuperezi. Acțiunile alese de tine pot avea jumătate din portofoliu, iar ETF-ul global cealaltă jumătate.',
  'lung':'Standardul pentru investiția pe termen lung: 60% ETF global, 40% acțiunile tale. O criză de bursă are timp să se recupereze.',
  'mediu spre lung':'Încă ai timp de recuperare după o criză, dar ponderea acțiunilor individuale scade: 70% ETF și cel mult 7% pe o acțiune.',
  'mediu':'O criză de bursă poate dura 3–5 ani până se recuperează. Majoritatea banilor (80%) stau în nucleul diversificat.',
  'scurt':'Banii îți trebuie curând. Aproape totul stă în ETF-ul global. Pentru suma de care ai nevoie sigur, ia în calcul titluri de stat sau un depozit.',
  'foarte scurt':'Bursa nu e locul pentru bani de care ai nevoie în 1–2 ani: o scădere de 20–30% poate veni oricând. Variantele potrivite sunt titlurile de stat (Fidelis, Tezaur) sau depozitul. Analistul aplică regulile cele mai prudente.'};
const SUME = [50,100,200,350,500,1000];
function editeaza(o){ ED = {...(ED||profilUser()), ...o}; ED.suma = Math.min(Math.max(Math.round(+ED.suma||0),10),100000); aplicaProfil(); vib(); render(); }
let PROF_DESCHIS = false;
function profDeschide(){ PROF_DESCHIS = true; vib(); render(); requestAnimationFrame(()=>{ const input=$('psuma'); input?.focus({preventScroll:true}); input?.scrollIntoView({block:'center',behavior:miscareRedusa()?'auto':'smooth'}); }); }
// v0.75: propozițiile de sus ale paginilor: ce e important acum, în cuvinte, cu cifrele tale
const nume = sym => esc(String(sym).replace(/\..*$/,''));
function listaRo(a){ return a.length < 2 ? a.join('') : a.slice(0,-1).join(', ') + ' și ' + a.at(-1); }
function introPlan(plan, s, ok, progres){
  if (!ok) return 'Planul e oprit până se verifică datele de la brokeri.';
  const mut = !lunaBifata(LUNA()) && lunaMutata(); if (mut) return `${textMutata(mut)} Mai lipsesc ${S.privat?'•••':nf(mut.lipsa,0)} ${de(mut.lipsa)}lei până la buget.`;
  if (progres.complet || lunaBifata(LUNA())) return `Luna asta ai investit tot. Următoarea cumpărare vine în ${esc(LUNI_RO[(new Date().getMonth()+1)%12])}.`;
  const acop = lunaAcoperita(); if (acop) return textAcoperita(acop);
  if (progres.ramasSuma===null) return 'Confirmă cumpărările lunii, ca să știu cât a mai rămas de investit.';
  if (!plan.length) return `Nicio acțiune nu e potrivită acum pentru cei ${S.privat?'•••':nf(progres.ramasSuma ?? s,0)} lei rămași.`;
  const t = plan.reduce((a,l)=>a+l.suma,0), part = plan.slice(0,3).map(l=>`<b>${nume(l.symbol)}</b>`);
  return `Luna asta investești <b class="num">${S.privat?'•••':nf(t,0)} lei</b>, în ${listaRo(part)}${plan.length>3?` și încă ${plan.length-3}`:''}.`;
}
function introAnaliza(etf, sector, pr){
  const n = SNAP.pozitii.length, peste = sector && sector[1] > pr.maxTema;
  let t = `${n} ${n===1?'poziție':'poziții'}. `;
  if (sector) t += `<b>${esc(sector[0])}</b> ține ${nf(sector[1],0)}%${peste?`, <span class="warn">peste plafonul de ${pr.maxTema}%</span>`:''}. `;
  t += etf >= pr.tintaETF - 2 ? `ETF-urile sunt la țintă.` : `ETF-urile au ${nf(etf,0)}% din ținta de ${nf(pr.tintaETF,0)}%.`;
  return t;
}
function introNoutati(l, noi){
  if (!l.length) return 'Liniște deocamdată. Tot ce găsește analistul rămâne aici 60 de zile.';
  if (noi) return `Ai ${noi === 1 ? 'o noutate' : noi + ' noutăți'} de la ultima vizită.`;
  const u = l[0]; return `Nimic nou de la ultima vizită. Ultima: ${cand(u.cand)}.`;
}
function vPlan(){
  const pr = P(), u = profilUser(), e = ED || u, s = pr.contributieTipica;
  const dateComplete = planDateComplete(), progres = progresPlanLunar(), plan = dateComplete ? progres.ramas : [];
  const etf = SNAP.pozitii.filter(p=>p.etf).reduce((a,p)=>a+p.valueRON,0), etfP = SNAP.totalRON>0 ? etf/SNAP.totalRON*100 : 0;
  const luni = M ? M.luniPanaLaTinta(etf, SNAP.totalRON, pr, s) : null;
  let h = '';
  if (!ED) h += `<div class="cel-pagehead cel-plan-head"><h1 class="cel-title">Plan</h1><p class="cel-intro">${introPlan(plan, s, dateComplete, progres)}</p>${dateComplete && progres.ramasSuma===null && !progres.complet && !lunaBifata(LUNA()) && !ePCcitire() && !SNAP.demo ? (lunaAcoperita()?.noi!=null ? '' : lunaAcoperita()||lunaMutata() ? `<button class="link" data-c="${A('extrasLunar')}">Confirmă suma exactă ›</button>` : `<button class="btn" data-c="${A('extrasLunar')}">Verifică din extrase</button>`) : ''}</div>`;
  if (!dateComplete) h += '<div class="al err">Planul e oprit. Verifică pozițiile și conexiunile brokerilor.</div>';
  // Profilul: suma lunară și orizontul. v0.48: stă sub plan, strâns într-un rând; se deschide la „Modifică” sau când îl editezi.
  let prof = '';
  prof += `<div class="sec"><h2>Profilul tău</h2>${ED?'<span class="sub" style="color:var(--warn)">previzualizare, nesalvat</span>':u.sincronizat===false && !PROFIL_TRIMIS?'<button class="link" data-c="[&quot;sincronizeazaProfil&quot;]">Trimite în GitHub ↻</button>':''}</div>
  <div class="card">
    <div class="lbl">Cât investești pe lună</div>
    <div class="stepper" style="margin-top:8px"><button class="ib" style="width:46px;height:46px;font-size:var(--t4)" aria-label="Mai puțin" data-c="${A('sumaPas',-1)}">−</button>
      <input id="psuma" type="number" inputmode="numeric" min="10" step="10" value="${e.suma}" data-ch="${A('setSuma','$val')}" aria-label="Suma lunară în lei">
      <span class="sub" style="font-size:var(--t3)">lei</span>
      <button class="ib" style="width:46px;height:46px;font-size:var(--t4)" aria-label="Mai mult" data-c="${A('sumaPas',1)}">+</button></div>
    <div class="chips">${SUME.map(v=>`<button class="num ${v===e.suma?'on':''}" data-c="${A('setSuma',v)}">${v}</button>`).join('')}</div>
    <div class="row" style="margin-top:20px"><span class="lbl">Orizont</span><b class="num" id="ho">${pr.orizontAni} ${de(pr.orizontAni)}${pr.orizontAni===1?'an':'ani'} · până în ${pr.anTinta}</b></div>
    <input type="range" min="1" max="40" value="${pr.orizontAni}" aria-label="Orizontul în ani" data-in="${A('orizontLive','$val')}" data-ch="${A('setOrizont','$val')}">
    <div class="sub">Peste câți ani ai nevoie de bani. Orizontul scade singur în fiecare an, iar regulile devin treptat mai prudente.</div>
    ${pensieEditor(e)}
    <div class="row" style="margin-top:20px"><span class="lbl">Ținta în ETF global ${q('nucleu')}</span><b class="num" id="hte">${pr.tintaETF}%</b></div>
    <input type="range" min="0" max="100" step="1" value="${pr.tintaETF}" aria-label="Ținta în ETF global, în procente" data-in="${A('tintaLive','$val')}" data-ch="${A('setTinta','$val')}">
    <div class="sub">${pr.tintaETFProprie?`Aleasă de tine. Pentru orizontul tău, recomandarea e <b class="ink2">${pr.tintaETFRecomandat}%</b>. <button class="link" data-c="${A('setTinta',null)}">Revino la recomandat</button>`:`Recomandată pentru orizontul tău. O poți schimba oricând: restul planului se adaptează.`}</div>
    ${pr.tintaETFProprie && pr.tintaETF < pr.tintaETFRecomandat-15 ? `<div class="al" style="margin:8px 0 0">Cu ${pr.tintaETF}% în ETF, portofoliul depinde mai mult de acțiunile alese de tine: crește mai mult în anii buni, dar scade mai tare în crize. Plafoanele pe acțiune și pe sector rămân.</div>`:''}
    <div class="row" style="margin-top:20px"><span class="lbl">Cum împart banii lunii</span></div>
    <div class="seg" role="group" aria-label="Cum împart banii lunii" style="margin-top:8px">${[['echilibrat','Echilibrat'],['tinte','Doar spre ținte']].map(([k,t])=>`<button class="${(e.impartire||'echilibrat')===k?'on':''}" aria-pressed="${(e.impartire||'echilibrat')===k}" data-c="${A('setImpartire',k)}">${t}</button>`).join('')}</div>
    <div class="sub">${(e.impartire||'echilibrat')==='echilibrat'?'Când ETF-ul e sub țintă, primește o parte din buget. Restul se împarte între acțiunile potrivite în funcție de bugetul disponibil, tranșa minimă și plafoane.':'Banii merg către pozițiile cele mai departe de țintă, în maximum două cumpărări pe lună.'}</div>
    ${fonduriEditor(e)}
    <div class="tier num"><div><b>${pr.tintaETF}%</b><span>ETF global</span></div><div><b>${pr.maxActiune}%</b><span>maxim pe acțiune</span></div><div><b>${pr.maxTema}%</b><span>maxim pe sector</span></div></div>
    <div class="sub" style="margin-top:12px;font-size:var(--t2);line-height:1.55;color:var(--ink2)">Orizont ${esc(pr.treapta)}. ${esc(TREPTE_TEXT[pr.treapta]||'')}</div>
    ${ED?`<div class="acts" style="display:flex;gap:8px;margin-top:16px"><button class="btn" style="flex:1" data-c="${A('salveazaProfil')}">Salvează</button><button class="btn ghost" style="flex:1" data-c="${A('renuntaProfil')}">Renunță</button></div>`:''}
  </div>`;
  if (pr.orizontAni < 3) prof += `<div class="al err">Pentru bani de care ai nevoie în mai puțin de 3 ani, acțiunile sunt riscante. Analistul nu te oprește, dar varianta prudentă e să muți treptat suma necesară în titluri de stat sau într-un depozit.</div>`;
  const confirmat = progres.complet, bifatManual = lunaBifata(LUNA()) && !confirmat;
  // Ce cumperi
  h += `${misiuneLuna(plan, s, dateComplete)}
  ${SNAP.disponibilPlan?.lei>=20?`<div class="al" style="margin:0 0 12px">Disponibil raportat de ${esc(SNAP.disponibilPlan.broker)} · ${lei(SNAP.disponibilPlan.lei)} · ${esc(cand(SNAP.disponibilPlan.la))}</div>`:''}
  ${plan.length?`<div class="sec cel-purchases"><h2>Ce cumperi</h2></div><div class="bonuri">${plan.map((l,k)=>`<div class="card bon ${bifatManual?'stampilat':''}" style="animation:rise .3s ${k*60}ms both;--k:${bonCuloare(l)}">
    <div class="row bonsus"><span class="bonpl" aria-hidden="true">${ic(sectorInfo(bonPoz(l)?.tema||(bonPoz(l)?.etf?'ETF':'')).ico)}</span><div class="bonid"><div style="font-size:var(--t4);font-weight:800">${esc(l.symbol)}${SNAP.virtuale?.some(v=>v.symbol===l.symbol)?' <span class="eti">ETF nou, ales de tine</span>':''}</div><div class="sub">la ${esc(l.broker)}</div></div><div class="hero num" style="font-size:var(--t5)">${nf(l.suma,0)}<small>lei</small>${bifatManual?`<span class="stampila ${STAMPILA?'nou':''}" style="--d:${k*120}ms">Plan bifat</span>`:''}</div></div>
    <div class="bonec">${ecusonSector(bonPoz(l), 1)}</div>
    <div class="kvp bonf num" style="margin-top:12px">
      ${l.unitati?`<div class="bf"><small>În ${esc(l.moneda)}</small><b>≈ ${nf(l.sumaValuta)} ${esc(l.moneda)}</b></div><div class="bf"><small>Cantitate</small><b>${nf(l.unitati,4)}</b><i>${l.unitati===1?'acțiune':'acțiuni'} la ${nf(l.pret)} ${esc(l.moneda)}</i></div>`:''}
      ${l.orar?`<div class="bf"><small>Când cumperi</small><b>${esc(l.orar.text||l.orar.interval)}</b></div>`:''}
      ${l.comision?`<div class="bf"><small>Comision valutar</small><b>≈ ${nf(l.comision)} lei</b><i>0,15%</i></div>`:''}
      <div class="bf lat"><small>Pondere după cumpărare</small>${bonPondere(l)}</div></div>
    ${l.orar?`<div class="sub" style="margin-top:8px">De ce atunci: ${esc(l.orar.motiv)}.</div>`:''}
    <div class="sub" style="margin-top:8px">${esc(textAcoperire(l,plan))}</div>
    ${l.nota?`<div class="al" style="margin:8px 0 0">${esc(l.nota)}</div>`:''}</div>`).join('')}</div>`:''}
  ${!ED?`${plan.length||(progres.ramasSuma===null&&!lunaAcoperita())?butoaneBrokeri():''}${plan.length && !confirmat && !bifatManual?`<button class="btn" style="margin-top:12px" data-c="${A('planFacut')}">${ic('portofel')}Am cumpărat</button><div class="sub" style="margin-top:8px">Apasă după ce ai terminat cumpărările din plan. Le confirmăm după ce apar în cont.</div>`:''}`:''}
  <div class="sub" style="margin:12px 2px 0">${s<100?`Cu ${s} ${de(s)}lei, planul face o singură cumpărare: comisionul și fracțiunile de acțiune ar mânca din sume mai mici. `:''}Planul ține cont de ținte și plafoane. Nu presupune vânzări, deci nici impozit.</div>`;
  // Acțiunile tale: care pot primi bani noi
  if (!ED) h += portofoliuHTML(pr);
  // v0.75: ritmul investițiilor (cercul celor 12 luni) stă aici; pe Acasă rămâne doar banda scurtă
  if (!ED) h += `<div class="plan-ritm">${ritmAcasa(true)}</div>`;
  h += (ED || PROF_DESCHIS) ? prof : `<div class="sec"><h2>Profilul tău</h2></div><button class="card profr" data-c="${A('profDeschide')}"><span class="tx"><b class="num">${S.privat?'•••':e.suma} lei pe lună · ${pr.orizontAni} ${de(pr.orizontAni)}${pr.orizontAni===1?'an':'ani'}</b><small class="num">${pr.tintaETF}% în ETF global · maxim ${pr.maxActiune}% pe acțiune · ${pr.maxTema}% pe sector</small></span><span class="profm">Modifică</span></button>${pr.orizontAni < 3 ? prof.slice(prof.indexOf('<div class="al err">')) : ''}`;
  if (ED) h += portofoliuHTML(pr);
  // Idei noi: ETF-uri și acțiuni pentru diversificare, decizia e a ta
  h += recomandariHTML(pr);
  // Proiecția la orizont
  h += proiectieHTML(pr);
  // ETF-ul de bază
  // Alocarea: acum (inelul interior) și ținta (inelul exterior); reacționează pe loc la glisoare
  const poateEditaTinte = M && !ED && !ePCcitire() && [...SNAP.pozitii, ...(SNAP.virtuale||[])].some(p=>!p.etf);
  h += `<div class="sec"><h2>Alocarea ta ${q('alocare')}</h2>${poateEditaTinte ? `<button id="tinte-deschide" class="btn ghost sm" data-c="${A('tinteFoaie')}">Editează țintele</button>` : '<span class="sub">acum → ținta</span>'}</div>${alocareHTML(pr, s)}`;
  h += `<div class="sec"><h2>De ce ${pr.tintaETF} / ${100-pr.tintaETF}</h2></div><div class="card" style="font-size:var(--t2);color:var(--ink2);line-height:1.6">
    <p style="margin-top:0">Ai ${pr.orizontAni} ${de(pr.orizontAni)}${pr.orizontAni===1?'an':'ani'} în față și depui ${s} ${de(s)}lei pe lună. Partea principală stă într-un ETF global: <b class="ink2">${esc(pr.etfBaza||'VWCE')}</b> are ${pr.etfBaza==='SXR8'?'cele mai mari 500 de companii din SUA':'peste o mie de companii din toată lumea'}, iar riscul unei singure companii aproape dispare.</p>
    <p>Restul de ${100-pr.tintaETF}% rămâne pentru acțiunile alese de tine. Aici poți câștiga mai mult decât piața, dar și pierde mai mult. De aceea nicio acțiune nu trece de ${pr.maxActiune}% și nicio <button class="term" data-c="${A('termen','tema')}">sector</button> de ${pr.maxTema}%.</p>
    <p style="margin-bottom:0">${(()=>{const [tn,tp]=Object.entries(SNAP.teme).filter(([n])=>!n.startsWith('ETF')).sort((a,b)=>b[1]-a[1])[0]||['',0];
      return `Acum ai ${nf(etfP,1)}% în ETF${tp>pr.maxTema?`, iar sectorul „${esc(tn)}” are ${nf(tp,1)}%: riscul e concentrat pe același sector`:''}. `})()}Ajungi la țintă doar din depuneri, fără să vinzi.</p></div>`;
  return h;
}

// v0.59: Planul, redesenat. Sus stă „misiunea lunii”: un inel împărțit pe cumpărări (culoarea = sectorul), suma în mijloc,
// cei trei pași (depui, cumperi, confirmare) și legenda cu cât primește fiecare. Bonurile au planeta sectorului, câmpuri ca pe un
// bilet și o bară care arată ponderea de acum, cea de după cumpărare și ținta.
const bonPoz = l => [...SNAP.pozitii, ...(SNAP.virtuale||[])].find(x=>x.symbol===l.symbol);
const bonCuloare = l => { const p = bonPoz(l); return sectorInfo(p?.tema || (p?.etf ? 'ETF' : '')).c; };
function bonPondere(l){
  const p = bonPoz(l), acum = p?.pondere ?? 0, dupa = Number.isFinite(l.dupa) ? l.dupa : acum, tinta = p?.tinta ?? null;
  const mx = Math.max(dupa, tinta||0, acum, 1) * 1.12, pc = x => Math.min(100, x/mx*100).toFixed(1);
  return `<div class="bpb" role="img" aria-label="Pondere acum ${nf(acum,1)}%, după cumpărare ${nf(dupa,1)}%${tinta!=null?`, ținta ${nf(tinta,0)}%`:''}"><i class="acum" style="width:${pc(acum)}%"></i><i class="plus" style="left:${pc(acum)}%;width:${Math.max(0,pc(dupa)-pc(acum)).toFixed(1)}%"></i>${tinta!=null?`<u style="left:${pc(tinta)}%"></u>`:''}</div>
    <div class="bpt"><span>acum <b>${nf(acum,1)}%</b></span><span class="sag">→ <b class="ink2">${nf(dupa,1)}%</b></span>${tinta!=null?`<span class="tin">ținta ${nf(tinta,0)}%</span>`:''}</div>`;
}
const culoareInel = l => /^ETF/i.test(bonPoz(l)?.tema || '') || bonPoz(l)?.etf ? 'var(--orbit-etf)' : 'var(--orbit-act)';
const pozitiiInel = root => new Map([...root.querySelectorAll('.pms[data-orbita]')].map(el => {
  const stil = getComputedStyle(el);
  return [el.dataset.orbita, [stil.strokeDasharray, stil.strokeDashoffset]];
}));
function animaInelPlan(root, inainte){
  if (!inainte.size || miscareRedusa() || S.fx === 'redus') return;
  for (const el of root.querySelectorAll('.pms[data-orbita]')) {
    const vechi = inainte.get(el.dataset.orbita);
    if (!vechi) continue;
    el.classList.add('redistribuit');
    const dash = el.getAttribute('stroke-dasharray').split(' ').map(n=>n+'px').join(', ');
    const offset = el.getAttribute('stroke-dashoffset')+'px';
    if (dash === vechi[0] && offset === vechi[1]) continue;
    el.animate([
      {strokeDasharray:vechi[0], strokeDashoffset:vechi[1]},
      {strokeDasharray:dash, strokeDashoffset:offset}
    ], {duration:480, easing:'cubic-bezier(.22,1,.36,1)'});
  }
}
function misiuneLuna(plan, s, dateComplete = true){
  const {complet:conf,investit:inv,ramasSuma,dinExtras,surse,data} = progresPlanLunar(plan), facut = conf || lunaBifata(LUNA());
  const alocat = plan.reduce((a,l)=>a+l.suma,0), tot = ramasSuma || s, n = plan.length;
  const R = 62, C = 2*Math.PI*R, gol = n > 1 ? 5 : 0; let off = 0;
  const seg = plan.map((l,k)=>{ const len = Math.max(2, l.suma/tot*C - gol), d = `<circle class="pms" data-orbita="${esc(l.symbol)}" cx="90" cy="90" r="${R}" fill="none" stroke="${culoareInel(l)}" stroke-width="13" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${(C-len).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" style="--d:${k*140}ms;--l:${len.toFixed(1)};--c:${C.toFixed(1)}"/>`; off += l.suma/tot*C; return d; }).join('');
  const p1 = facut || (n>0 && plan.every(l=>M?.acoperireAlocare(l,plan,SNAP.disponibilPlan)==='acoperita')), p2 = facut, p3 = conf;
  const pas = (ok, cur, t, sub) => `<li class="${ok?'ok':cur?'cur':''}"><i>${ok?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>':''}</i><div><b>${t}</b><small>${sub}</small></div></li>`;
  const luna = LUNI_RO[+LUNA().slice(5)-1];
  const extras = (inv===null||dinExtras)&&!ePCcitire()&&!SNAP.demo;
  const acop = lunaAcoperita();
  if (!n && (!facut || conf)) return `<div class="card pmis scurt" aria-labelledby="planul-lunii">
    <div class="pm-antet"><div><div class="lbl cel-period">${luna}</div><h2 class="cel-title" id="planul-lunii">Planul lunii</h2></div><button class="btn ghost" data-c="${A('profDeschide')}">Schimbă bugetul</button></div>
    <dl class="pm-buget num">${[['Buget',lei(s)],...(lunaBani()?.noi!=null?[['Bani noi',lei(lunaBani().noi,0)]]:[]),['Cumpărat',inv===null?((acop||lunaMutata())?`≈ ${lei((acop||lunaMutata()).investit,0)}`:'neconfirmat'):lei(inv)],...(ramasSuma===null?[]:[['Rămas',lei(ramasSuma)]])].map(([et,v])=>`<div><dt>${et}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${extras&&dinExtras?`<button class="link pm-extras" data-c="${A('extrasLunar')}">Verifică din nou extrasele ›</button>`:''}</div>`;
  return `<div class="card pmis ${facut?'gata':''} ${STAMPILA?'acum':''}" aria-labelledby="planul-lunii">
    <div class="pm-antet"><div><div class="lbl cel-period">${luna}</div><h1 class="cel-title" id="planul-lunii">Planul lunii</h1><p>Buget și alocări</p></div><button class="btn ghost" data-c="${A('profDeschide')}">Schimbă bugetul</button></div>
    <div class="pm-compozitie">
    <div class="pmg"><svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="82" fill="none" class="pmo"/><circle cx="90" cy="90" r="${R}" fill="none" class="pmb" stroke-width="13"/><g transform="rotate(-90 90 90)">${seg}</g><g class="pmpl"><circle cx="90" cy="8" r="4.5"/></g></svg>
      <div class="pmc" aria-live="polite"><div data-plan-total><b class="num">${S.privat?'•••':nf(alocat,0)}</b><small>lei propuși</small></div><div data-plan-selectie hidden><b class="num"></b><small></small></div></div></div>
    <div class="pmt"><h2 class="pmtit">Banii lunii</h2>
      <dl class="pm-buget num">${[['Buget',s],['Rămas',ramasSuma],['Propus',alocat],['Neîmpărțit',ramasSuma===null?null:Math.max(0,ramasSuma-alocat)]].map(([et,suma])=>`<div><dt>${et}</dt><dd>${suma===null?'—':lei(suma)}</dd></div>`).join('')}</dl>
      <div class="pm-actual"><span>${ic('scut')} Investit luna asta${inv!==null?` · ${dinExtras?'din extrase':'confirmat'}`:''}</span><strong class="num">${inv===null?'Total neconfirmat':lei(inv)}</strong></div>
      ${!dinExtras && surse.length?`${data?`<div class="sub pm-explica">Ultima analiză · ${esc(dataRo(SNAP.generat||data))}</div>`:''}<ul class="pm-surse sub">${surse.map(f=>`<li><span>${esc(f.broker)}</span><strong class="num">${Number.isFinite(f.confirmatRON)?lei(f.confirmatRON):'Total în lei neconfirmat'}</strong></li>`).join('')}</ul>`:''}
      ${inv===null?'<p class="sub pm-explica">Rămâne de confirmat cât ai cumpărat luna asta, în lei.</p>':''}
      ${extras?`<button class="link pm-extras" data-c="${A('extrasLunar')}">${dinExtras?'Verifică din nou extrasele':'Verifică din extrase'} ›</button>`:''}
      <div class="pmtit">${!dateComplete?'Plan oprit':conf?'Buget folosit':facut?'Bifat manual':ramasSuma===null?'De confirmat':n?`${n} ${n===1?'cumpărare propusă':'cumpărări propuse'}`:'Nimic de cumpărat'}</div>
      ${n?`<ol class="pmpas">${pas(p1, !p1, `Verifici disponibilul pentru ${lei(alocat)}`, 'în contul indicat pe bon')}${pas(p2, p1&&!p2, n===1?'Cumperi poziția':`Cumperi cele ${n} poziții`, 'verifică prețul și costurile la broker')}${pas(p3, p2&&!p3, 'Confirmare din cont', p3?'bugetul a fost folosit':inv>0?`${lei(inv)} înregistrați luna asta`:'în așteptarea cumpărărilor')}</ol>`:''}</div>
    ${n?`<div class="pmleg num"><h3>Distribuția bugetului</h3>${plan.map(l=>`<button type="button" class="pml" data-orbita="${esc(l.symbol)}" data-suma="${esc(lei(l.suma,0))}" aria-pressed="false" data-c="${A('selecteazaOrbitaPlan','$el')}"><i style="background:${culoareInel(l)}"></i><b>${esc(l.symbol)}</b><span class="pmbar"><u style="width:${(l.suma/tot*100).toFixed(1)}%;background:${culoareInel(l)}"></u></span><em>${Math.round(l.suma/tot*100)}%</em><strong>${lei(l.suma,0)}</strong></button>`).join('')}</div>`:''}
    </div>
    ${facut&&!conf?`<div class="pm-confirmare ${STAMPILA?'inchide':''}">${inelLuna()}</div>`:''}</div>`;
}
function selecteazaOrbitaPlan(el){
  const card = el.closest('.pmis'), selectata = el.getAttribute('aria-pressed') === 'true' ? '' : el.dataset.orbita;
  for (const rand of card.querySelectorAll('button[data-orbita]')) rand.setAttribute('aria-pressed',String(rand.dataset.orbita===selectata));
  for (const arc of card.querySelectorAll('.pms')) arc.classList.toggle('in-umbra',!!selectata && arc.dataset.orbita!==selectata);
  const centru = card.querySelector('[data-plan-selectie]');
  centru.querySelector('b').textContent = selectata;
  centru.querySelector('small').textContent = selectata ? el.dataset.suma : '';
  centru.hidden = !selectata;
  card.querySelector('[data-plan-total]').hidden = !!selectata;
}
// ===== Stil comun: antetul foilor, intrarea eșalonată =====
const capFoaie = (icon, titlu, sub, col='--acc') => `<div class="grab"></div><div class="cap"><span class="tic" style="--k:var(${col})">${ic(icon)}</span><div style="min-width:0"><h3>${esc(titlu)}</h3>${sub?`<div class="sub">${esc(sub)}</div>`:''}</div></div>`;
// v0.47: fără `offsetWidth` (forța browserul să așeze toată pagina încă o dată, ~50 ms pe telefon). Conținutul e nou la
// fiecare apel, deci animația pornește singură când primește clasa.
function esalon(root){ let i=0; for (const el of root.children) { if (el.matches('.card,.sec,.al,.tiles,.lz,.btn,.lect,.rec,.qo,.brks,.pan')) { el.style.setProperty('--i', Math.min(i++, 14)); } } root.classList.add('intra'); }
// ===== Învață: școala de investiții, pe module, cu cifrele tale =====
const NR = x => S.privat ? '•••' : nf(x,0);
const MODULE = [
 { id:'baza', t:'Bazele', ic:'carte', l:[
  { id:'actiune', t:'Ce cumperi când cumperi o acțiune', p:['O acțiune e o bucată mică dintr-o companie. Dacă firma câștigă mai mult în timp, crește și valoarea bucății tale.','Prețul de zi cu zi mișcă după știri și emoții. Pe termen lung, contează aproape doar profiturile companiei.'], k:'Cumperi o afacere, nu un bilet la loterie.' },
  { id:'etf', t:'Ce e un ETF', p:['Un ETF e un coș cu multe acțiuni, cumpărat dintr-o singură tranzacție. VWCE are în jur de 3.700 de companii din toată lumea.','Dacă o companie dispare, pierderea se simte abia: are o pondere foarte mică. Costul e mic, sub 0,2% pe an pentru ETF-urile mari.'], tu:()=>{ const e=SNAP.pozitii.filter(p=>p.etf&&!p.virtual).reduce((a,p)=>a+p.pondere,0); return `Acum ai ${nf(e,1)}% din portofoliu în ETF-ul global.`; }, k:'Un ETF global e cel mai simplu mod de a deține toată economia lumii.' },
  { id:'compus', t:'Dobânda compusă', p:['Câștigul de anul ăsta produce câștig anul viitor. Primii ani par lenți, ultimii cresc vizibil mai repede.','La 7% pe an, banii se dublează în aproximativ 10 ani. Regula de 72: împarți 72 la randamentul anual și afli în câți ani se dublează.'], tu:()=>{ if(!M) return ''; const pr=P(), sc=M.scenarii(SNAP.totalRON,pr.contributieTipica,pr.orizontAni); return `Cu ${pr.contributieTipica} ${de(pr.contributieTipica)}lei pe lună, în ${pr.orizontAni} ${de(pr.orizontAni)}ani, la 6% pe an ajungi la aproximativ ${NR(sc.mediu.valoare)} lei. Depui ${NR(sc.mediu.depus)} lei.`; }, k:'Timpul face mai mult decât alegerea momentului.' },
  { id:'inflatie', t:'De ce investești: inflația', p:['Inflația scade puterea de cumpărare a banilor ținuți în cont. La 5% inflație pe an, 1.000 de lei de azi cumpără peste 10 ani cât 600 de lei azi.','Acțiunile au bătut inflația pe perioade lungi, pentru că firmele își cresc prețurile odată cu ea.'], k:'Banii ținuți pe loc pierd din valoare în fiecare an.' },
  { id:'risc', t:'Risc și randament', p:['Nu există randament mare fără risc. Acțiunile au crescut în medie mai mult decât depozitele, dar pot scădea cu 30–50% într-un an prost.','Riscul real nu e scăderea temporară, ci să ai nevoie de bani exact când piața e jos. De asta contează orizontul.'], k:'Cu cât ai mai mult timp, cu atât poți suporta mai mult risc.' },
 ], quiz:[
  { q:'Ce înseamnă să deții o acțiune?', o:['Un împrumut dat companiei','O bucată din companie','Un pariu pe prețul de mâine'], ok:1, d:'Acționarul deține o parte din firmă și din profiturile ei viitoare.' },
  { q:'În aproximativ câți ani se dublează banii la 8% pe an?', o:['5 ani','9 ani','15 ani'], ok:1, d:'Regula de 72: 72 / 8 = 9 ani.' },
  { q:'Care e riscul cel mai mare pentru un investitor pe termen lung?', o:['O scădere de 20% într-o lună','Să aibă nevoie de bani când piața e jos','Să rateze o acțiune la modă'], ok:1, d:'Scăderile trec. Problema apare când ești obligat să vinzi la minim.' } ] },
 { id:'strategie', t:'Strategia ta', ic:'nucleu', l:[
  { id:'nucleu', t:'ETF de bază și acțiuni alese', p:['ETF-ul de bază e un fond global care urmează toată piața. Restul sunt acțiunile alese de tine, unde ai șansa să bați piața, dar și riscul.','Partea mare din ETF îți dă liniște. Acțiunile alese îți dau ocazia, fără să-ți strice planul dacă greșești.'], tu:()=>`Ținta ta pentru ETF e ${P().tintaETF}%${P().tintaETFProprie?' (aleasă de tine)':''}.`, k:'Partea mare stabilă, partea mică pentru idei.' },
  { id:'dca', t:'Investiția lunară bate ghicitul momentului', p:['Când cumperi lunar aceeași sumă, iei mai multe unități când prețul e jos și mai puține când e sus. Prețul tău mediu ajunge mai bun decât media prețurilor.','Cine așteaptă „momentul perfect” stă de obicei pe margine tocmai în zilele bune de după scăderi.'], tu:()=>{ const n=serieLuni(); return n>1?`Ai investit ${n} ${de(n)}luni la rând. Continuă.`:'Seria ta de luni investite apare pe Acasă.'; }, k:'Regularitatea contează mai mult decât momentul.' },
  { id:'diversificare', t:'Diversificarea adevărată', p:['Zece acțiuni din aceeași industrie nu înseamnă diversificare: scad toate odată când industria are probleme.','Uită-te la corelații, nu la numărul de acțiuni. „Diversificarea reală” din Analiză arată câte poziții ai cu adevărat.'], tu:()=>{ const c=corelatiiPortofoliu(); return c?`Portofoliul tău are ${nf(c.ne,1)} poziții cu adevărat diferite din ${c.poz.length} poziții.`:''; }, k:'Contează cât de diferit se mișcă pozițiile, nu câte sunt.' },
  { id:'reechilibrare', t:'Reechilibrarea fără vânzări', p:['Când o acțiune crește mult, ajunge să ocupe prea mult loc. Varianta clasică e să vinzi o parte și să plătești impozit.','Varianta ta: nu mai cumperi din ea și pui banii noi în rest. Durează mai mult, dar nu plătești 16% pe câștig.'], tu:()=>{ const t=SNAP.pozitii.filter(p=>!p.etf&&!p.virtual).sort((a,b)=>b.pondere-a.pondere)[0]; return t&&t.pondere>P().maxActiune?`${t.symbol} are ${nf(t.pondere,1)}%, plafonul e ${P().maxActiune}%. Planul lunar o ocolește singur.`:''; }, k:'Banii noi repară dezechilibrul fără taxe.' },
  { id:'orizont', t:'Orizontul schimbă tot', p:['Cu 20 de ani în față, o criză e doar un episod. Cu 3 ani, poate strica planul.','De aceea, pe măsură ce te apropii de momentul în care ai nevoie de bani, mutăm treptat greutatea spre ETF și obligațiuni.'], tu:()=>`Ai ${P().orizontAni} ${de(P().orizontAni)}ani până în ${P().anTinta}. Regulile se ajustează singure an de an.`, k:'Mai mult timp, mai multe acțiuni. Mai puțin timp, mai multă siguranță.' },
 ], quiz:[
  { q:'De ce cumperi lunar aceeași sumă?', o:['Ca să prinzi minimul','Ca prețul mediu să iasă bun fără să ghicești','Pentru că așa cere brokerul'], ok:1, d:'Suma fixă cumpără mai mult când e ieftin, automat.' },
  { q:'NVDA, AMD și TSM în același portofoliu înseamnă…', o:['Trei poziții cu adevărat diferite','Aproape aceeași poziție','Diversificare perfectă'], ok:1, d:'Depind de aceeași industrie și se mișcă adesea împreună.' },
  { q:'Cum reduci o poziție prea mare fără impozit?', o:['O vinzi pe toată','Pui banii noi în celelalte','O muți la alt broker'], ok:1, d:'Depunerile noi îi scad treptat ponderea, fără vânzare.' } ] },
 { id:'piata', t:'Cum citești piața', ic:'puls', l:[
  { id:'trend', t:'Trendul: media de 200 de zile', p:['Media de 200 de zile e prețul mediu din ultimele ~10 luni de bursă. Peste ea, trendul lung e în sus. Sub ea, în jos.','E cel mai folosit filtru de trend, dar nu prezice nimic singur. E context, nu semnal de cumpărare.'], k:'Folosește trendul ca să eviți să cumperi în cădere liberă.' },
  { id:'rsi', t:'Viteza: RSI', p:['RSI măsoară cât de repede s-a mișcat prețul în ultimele trei săptămâni, de la 0 la 100.','Peste 70 a urcat foarte repede: de obicei urmează o pauză. Sub 30 a scăzut foarte repede. Nu spune nimic despre calitatea companiei.'], k:'RSI te ajută să nu cumperi pe euforie.' },
  { id:'rezultate', t:'Rezultatele trimestriale', p:['De patru ori pe an, companiile își raportează veniturile și profiturile. Prețul poate sări 5–15% într-o zi, în orice direcție.','Nu cumpăra chiar înainte de rezultate. După, citește ce s-a anunțat: contează mai ales prognozele pentru trimestrele următoare.'], k:'În ziua rezultatelor, ai răbdare.' },
  { id:'semnale', t:'Cum citești semnalele analistului', p:['„Cumpără luna asta”: e în planul tău, cu suma exactă. „Las-o”: nimic de făcut. „Verifică poziția”: ceva s-a schimbat și merită 5 minute.','Semnalele vin din reguli simple și statistici, nu din predicții. Analistul nu spune niciodată „vinde”: decizia e a ta.'], k:'Fiecare semnal are motivele lui în fișa acțiunii.' },
  { id:'valuta', t:'Riscul valutar: dolarul și leul', p:['Acțiunile americane sunt în dolari. Dacă dolarul scade cu 10% față de leu, pierzi aproximativ 10% din valoarea lor în lei, chiar dacă prețul în dolari a rămas pe loc.','Pe termen lung, efectul se mai echilibrează. Pe termen scurt poate șterge câștigul unui an. Un portofoliu cu euro, dolari și alte monede e mai liniștit decât unul doar în dolari.'], tu:()=>{ const u=SNAP.valute?.USD||0; return `Acum ai ${nf(u,0)}% în dolari. O scădere de 10% a dolarului ar însemna aproximativ ${NR(SNAP.totalRON*u/100*0.1)} lei.`; }, k:'Câștigi și cheltui în lei, deci contează și moneda.' },
  { id:'pe', t:'Evaluarea: P/E', p:['P/E e prețul acțiunii împărțit la profitul pe acțiune: cât plătești pentru 1 leu de profit.','Peste 60 e scump, sub 15 e ieftin, dar o companie care crește repede poate merita un P/E mare. Compară P/E-ul cu creșterea profitului.'], tu:()=>{ const s=SNAP.pozitii.filter(p=>p.fund?.pe).sort((a,b)=>b.fund.pe-a.fund.pe)[0]; return s?`Cea mai scumpă acțiune a ta după P/E e ${s.symbol}, cu ${nf(s.fund.pe,0)}.`:''; }, k:'Scump sau ieftin depinde de cât de repede crește compania.' },
 ], quiz:[
  { q:'Prețul e sub media de 200 de zile. Ce înseamnă?', o:['Sigur va crește','Trendul lung e în jos','Compania e ieftină'], ok:1, d:'E doar context despre trend, nu o predicție.' },
  { q:'RSI 78 înseamnă…', o:['A urcat foarte repede','Compania e foarte bună','E momentul ideal de cumpărat'], ok:0, d:'Peste 70, prețul a urcat foarte repede. De obicei urmează o pauză.' },
  { q:'Când e mai prudent să cumperi o acțiune cu rezultate săptămâna viitoare?', o:['Înainte de rezultate','După rezultate','Nu contează'], ok:1, d:'Rezultatele pot muta prețul brusc. După ele știi mai mult.' } ] },
 { id:'costuri', t:'Costuri și taxe', ic:'monede', l:[
  { id:'ter', t:'Costurile mici contează mult', p:['ETF-urile au un cost anual (TER), scăzut direct din preț: VWCE are 0,14% pe an din iulie 2026.','La Trading 212 plătești 0,15% comision valutar la fiecare cumpărare în altă monedă decât leul. Pe 10 ani, 0,5% pe an în plus mănâncă aproximativ 5% din valoarea finală.'], tu:()=>SNAP.costuri?`Costul tău estimat e ${NR(SNAP.costuri.totalAn)} lei pe an, ${nf(SNAP.costuri.procentAn,2)}% din portofoliu.`:'', k:'Fiecare 0,1% economisit rămâne la tine, cu dobândă compusă.' },
  { id:'impozit', t:'Impozitul pe câștig', p:['La brokerii străini declari singur câștigul net din vânzări, în Declarația Unică, până pe 25 mai anul următor. Cota e 16%.','Contează doar ce vinzi. Pierderile din același an se scad din câștiguri. Dacă veniturile din investiții trec de pragul anual, datorezi și CASS: verifică pragul în anul respectiv.'], tu:()=>SNAP.realizat?`Anul ăsta, impozitul estimat e ${NR(SNAP.realizat.impozitEstimat)} lei.`:'', k:'Ce ții în portofoliu nu se impozitează, oricât ar crește.' },
  { id:'dividende', t:'Dividendele și impozitul lor', p:['Unele companii îți plătesc o parte din profit. Pentru acțiunile americane, SUA rețin de obicei 10% la sursă, dacă ai completat formularul W-8BEN la broker.','În România, dividendele se declară în Declarația Unică. Impozitul plătit deja în SUA se scade din cel datorat aici.'], tu:()=>SNAP.dividende?`Estimarea ta: ${NR(SNAP.dividende.estimatAn)} lei pe an din dividende.`:'', k:'Dividendele sunt bani reali, dar se declară.' },
  { id:'acumulare', t:'Acumulare sau distribuire', p:['Un ETF cu acumulare (Acc) își reinvestește singur dividendele: tu nu primești bani și nu ai ce declara până nu vinzi.','Unul cu distribuire (Dist) îți plătește dividendele în cont. Pentru construirea averii pe termen lung, varianta Acc e de obicei mai simplă.'], k:'VWCE e de acumulare: crește fără să-ți dea de lucru la declarație.' },
 ], quiz:[
  { q:'Ce impozitezi dintr-un portofoliu de acțiuni?', o:['Valoarea totală','Câștigul din ce ai vândut','Fiecare cumpărare'], ok:1, d:'Doar câștigul realizat, adică din vânzări, se impozitează.' },
  { q:'TER-ul unui ETF se plătește…', o:['Separat, o dată pe an','Direct din prețul ETF-ului','La vânzare'], ok:1, d:'Costul anual e scăzut continuu din valoarea fondului.' },
  { q:'Un ETF de acumulare…', o:['Îți trimite dividendele','Reinvestește dividendele','Nu are dividende'], ok:1, d:'Dividendele companiilor rămân în fond și cresc prețul lui.' } ] },
 { id:'mintea', t:'Psihologia', ic:'inima', l:[
  { id:'panica', t:'Nu vinde în panică', p:['Piața globală a avut scăderi de 20–50% de mai multe ori și și-a revenit de fiecare dată, uneori în luni, alteori în ani.','Cine vinde în panică transformă o scădere temporară într-o pierdere permanentă.'], k:'Planul se face pe vreme bună și se respectă pe furtună.' },
  { id:'fomo', t:'Teama de a rata (FOMO)', p:['Când o acțiune a urcat 100% și toată lumea vorbește de ea, e tentant să intri. De obicei, cea mai mare parte a creșterii a trecut deja.','Analistul te oprește prin RSI și plafoane, nu prin predicții.'], k:'Ce e pe toate buzele e rareori ieftin.' },
  { id:'pierderea', t:'Pierderea doare de două ori mai mult', p:['Studiile arată că o pierdere de 100 de lei doare cam cât bucuria unui câștig de 200 de lei. De aceea tindem să vindem câștigătorii prea devreme și să ținem pierzătorii prea mult.','Întreabă-te mereu: dacă n-aș avea-o, aș cumpăra-o azi?'], k:'Judecă acțiunea, nu prețul la care ai cumpărat-o.' },
  { id:'plan', t:'Planul scris: regulile tale, dinainte', p:['Investitorii buni își scriu regulile când piața e liniștită: cât pun lunar, ce procent stă în ETF, când cumpără și ce îi face să vândă.','În criză nu mai iei decizii, doar urmezi planul. Aplicația ține regulile tale în Plan: suma, orizontul, ținta ETF și plafoanele.'], tu:()=>`Regulile tale: ${P().contributieTipica} ${de(P().contributieTipica)}lei pe lună, ${P().tintaETF}% în ETF, cel mult ${P().maxActiune}% pe o acțiune și ${P().maxTema}% pe un sector.`, k:'Planul se face pe vreme bună.' },
  { id:'jurnal', t:'Jurnalul de decizii', p:['Notează de ce cumperi și ce te-ar face să vinzi. Peste un an, recitește.','Așa înveți din decizii, nu din noroc. Jurnalul din Analiză compară fiecare decizie cu reperul tău.'], tu:()=>{ const n=jurnalTot_().length; return n?`Ai ${n} ${n===1?'intrare':'intrări'} în jurnal.`:'Jurnalul tău e încă gol. Adaugă o notă din fișa unei acțiuni.'; }, k:'Scrisul te face mai onest cu tine.' },
 ], quiz:[
  { q:'Piața scade cu 25%. Ce spune planul tău?', o:['Vinzi tot','Continui depunerile lunare','Aștepți să scadă și mai mult'], ok:1, d:'Depunerile cumpără mai ieftin. Vânzarea ar face pierderea permanentă.' },
  { q:'Întrebarea bună când ții o acțiune pe pierdere:', o:['Când revine la prețul meu?','Aș cumpăra-o azi?','Cine e de vină?'], ok:1, d:'Prețul tău de cumpărare nu contează pentru piață.' },
  { q:'De ce ții un jurnal de decizii?', o:['Pentru Fisc','Ca să înveți din motive, nu din rezultat','Pentru broker'], ok:1, d:'O decizie bună poate ieși prost din ghinion și invers.' } ] },
 { id:'romania', t:'Instrumente din România', ic:'scut', l:[
  { id:'urgenta', t:'Fondul de urgență, înainte de tot', p:['Înainte să investești pe bursă, ține deoparte cheltuielile pe 3–6 luni, într-un loc sigur și disponibil.','Așa nu ești obligat să vinzi acțiuni într-o criză, când ai nevoie de bani pentru o urgență.'], k:'Fondul de urgență îți protejează investițiile.' },
  { id:'titluri', t:'Titlurile de stat: Tezaur și Fidelis', p:['Statul român se împrumută de la populație prin Tezaur și Fidelis, cu dobândă fixă, pe 1–5 ani sau mai mult.','Sunt potrivite pentru bani de care ai nevoie în câțiva ani sau pentru partea sigură a portofoliului. Verifică dobânda și condițiile fiecărei emisiuni.'], tu:()=>P().orizontAni<5?'Orizontul tău e scurt: titlurile de stat merită luate în calcul pentru suma de care ai nevoie sigur.':'', k:'Pentru bani pe termen scurt, siguranța contează mai mult decât randamentul.' },
  { id:'pilon3', t:'Pilonul 3 de pensie', p:['Pilonul 3 e o pensie privată facultativă. Contribuțiile sunt deductibile până la 400 de euro pe an, deci recuperezi o parte prin impozit.','Are costuri mai mari decât un ETF, dar avantajul fiscal îl poate face interesant pentru o parte din economii.'], k:'Un avantaj fiscal e un randament garantat.' },
 ], quiz:[
  { q:'Câte luni de cheltuieli ține de obicei fondul de urgență?', o:['1','3–6','24'], ok:1, d:'Suficient cât să treci de o urgență fără să vinzi investiții.' },
  { q:'Pentru bani de care ai nevoie peste 2 ani, ce e mai potrivit?', o:['Acțiuni de tehnologie','Titluri de stat sau depozit','Un ETF de semiconductori'], ok:1, d:'Pe 2 ani, acțiunile pot fi oricând cu 20–30% jos.' },
  { q:'Contribuțiile la Pilonul 3 sunt deductibile până la…', o:['100 de euro pe an','400 de euro pe an','Fără limită'], ok:1, d:'Plafonul de deductibilitate e 400 de euro pe an.' } ] },
];
// Cursul: trei niveluri, în ordinea în care merită parcurse.
// v0.38: câte un modul nou pe fiecare nivel (primii pași la broker, construirea portofoliului, evaluarea companiilor)
MODULE.push(
 { id:'primii', t:'Primii pași la broker', ic:'portofel', l:[
  { id:'ordine', t:'Ordinul de piață și ordinul limită', p:['Un ordin de piață cumpără imediat, la prețul de atunci. E simplu, dar la deschidere sau la acțiuni puțin tranzacționate prețul poate sări puțin.','Un ordin limită cumpără doar la prețul ales de tine sau mai jos. Dacă piața nu ajunge acolo, ordinul nu se execută.'], k:'Pentru investiția lunară într-un ETF mare, ordinul de piață în timpul bursei e de obicei suficient.' },
  { id:'fractii', t:'Fracțiunile: investești și cu 50 de lei', p:['La Trading 212 și eToro poți cumpăra o parte dintr-o acțiune. Nu ai nevoie de prețul unei acțiuni întregi.','Așa poți respecta exact planul lunii: fiecare poziție primește suma ei, chiar dacă o acțiune costă câteva sute de dolari.'], tu:()=>{ const pl=SNAP?.planuri?.[sumaPlan()]||[]; return pl.length?`Planul tău de luna asta are ${pl.length} ${pl.length===1?'cumpărare':'cumpărări'}, toate posibile cu fracțiuni.`:''; }, k:'Suma lunară decide, nu prețul unei acțiuni.' },
  { id:'custodie', t:'Ale cui sunt acțiunile de la broker', p:['Acțiunile cumpărate prin broker sunt ale tale. Brokerul le ține separat de banii lui, în conturi de client.','Dacă un broker reglementat dă faliment, acțiunile clienților nu intră în averea lui. Pentru bani lichizi există scheme de compensare, cu plafoane care diferă de la o țară la alta.'], k:'Alegi brokeri reglementați și ții în cont doar banii pe care îi investești.' },
  { id:'indici', t:'Ce e un indice', p:['Un indice măsoară o piață întreagă printr-un coș de companii. S&P 500 urmărește 500 de companii mari din SUA, iar MSCI World aproape 1.400 din țările dezvoltate.','Un ETF copiază un indice. Când auzi că „piața a scăzut 2%”, de obicei e vorba de un indice.'], k:'Indicele e termometrul; ETF-ul e felul în care îl cumperi.' },
  { id:'orar', t:'Când e deschisă bursa', p:['Bursele din Europa (unde e listat VWCE) sunt deschise de la 10:00 la 18:30, ora României. Bursa din SUA, de la 16:30 la 23:00.','Peste noapte și în weekend prețurile nu se mișcă. Ordinele date atunci se execută la deschidere, uneori la un preț diferit de cel din aplicație.'], k:'Cumperi în timpul bursei, ca să știi prețul pe care îl plătești.' }
 ], quiz:[
  { q:'Ce face un ordin limită?', o:['Cumpără imediat, la orice preț','Cumpără doar la prețul ales sau mai jos','Vinde automat după o lună'], ok:1, d:'Ordinul limită se execută doar dacă piața ajunge la prețul tău.' },
  { q:'Ce se întâmplă cu acțiunile tale dacă un broker reglementat dă faliment?', o:['Sunt pierdute','Rămân ale tale, ținute separat','Devin ale statului'], ok:1, d:'Acțiunile clienților sunt ținute separat de averea brokerului.' },
  { q:'Ce urmărește S&P 500?', o:['500 de companii mari din SUA','Toate companiile din lume','Prețul aurului'], ok:0, d:'S&P 500 e indicele celor mai mari 500 de companii americane.' } ] },
 { id:'portofoliu', t:'Construiești portofoliul', ic:'tinta', l:[
  { id:'corelatie', t:'Corelația: ce scade împreună', p:['Două acțiuni din același sector urcă și scad de obicei împreună. Zece companii de cipuri nu înseamnă diversificare.','Diversificarea reală înseamnă sectoare și țări care reacționează diferit la aceeași știre.'], tu:()=>{ const t=Object.entries(SNAP?.teme||{}).filter(([n])=>!n.startsWith('ETF')).sort((a,b)=>b[1]-a[1])[0]; return t?`Cel mai mare sector al tău, „${t[0]}”, are ${nf(t[1],1)}% din portofoliu.`:''; }, k:'Numără sectoarele, nu acțiunile.' },
  { id:'plafon', t:'Cât pui într-o singură acțiune', p:['Orice companie poate avea un an foarte prost. Un plafon pe acțiune limitează cât te poate costa o singură greșeală.','Analistul folosește un plafon pe acțiune și unul pe sector. Peste ele, banii noi merg în altă parte.'], tu:()=>`Plafoanele tale: ${P().maxActiune}% pe acțiune și ${P().maxTema}% pe sector.`, k:'O singură acțiune nu trebuie să-ți poată strica tot planul.' },
  { id:'transe', t:'Cumpărarea în tranșe', p:['Când o acțiune bună scade mult, e tentant să cumperi tot dintr-odată. Nimeni nu știe însă unde e minimul.','Trei tranșe, la câteva săptămâni distanță sau când prețul își revine peste media de 20 de zile, reduc riscul de a cumpăra prea devreme.'], k:'Tranșele schimbă ghicitul momentului cu o regulă.' },
  { id:'candvinzi', t:'Când are sens să vinzi', p:['Un preț mai mic nu e un motiv de vânzare. Un motiv e o companie care s-a schimbat: afacerea se strică, datoriile cresc, motivul pentru care ai cumpărat nu mai e valabil.','Fiecare vânzare cu câștig se impozitează. Când poți, reechilibrezi din depuneri, nu din vânzări.'], tu:()=>`Cota de impozit pe câștig folosită de aplicație: ${M?.IMPOZIT?.cota ?? 16}%.`, k:'Vinzi când s-a schimbat compania, nu când s-a schimbat prețul.' },
  { id:'reper', t:'Te compari cu un reper', p:['Un câștig de 10% pare bun până afli că piața a făcut 20%. De aceea aplicația îți arată mereu rezultatul față de reperul tău.','Dacă ani la rând acțiunile alese rămân în urma ETF-ului, e un semn să muți mai mult spre ETF.'], k:'Reperul îți spune dacă alegerile tale adaugă ceva.' }
 ], quiz:[
  { q:'Ai 10 acțiuni, toate din sectorul cipurilor. Ești diversificat?', o:['Da, sunt 10 companii','Nu, scad de obicei împreună','Da, dacă sunt în SUA'], ok:1, d:'Acțiunile din același sector sunt corelate: diversificarea vine din sectoare diferite.' },
  { q:'Care e un motiv bun de vânzare?', o:['Prețul a scăzut 15%','Motivul pentru care ai cumpărat nu mai e valabil','O știre negativă de o zi'], ok:1, d:'Contează compania, nu mișcarea de preț.' },
  { q:'De ce cumperi în tranșe la o scădere mare?', o:['Ca să plătești mai puține comisioane','Pentru că nimeni nu știe unde e minimul','Pentru că așa cere brokerul'], ok:1, d:'Tranșele reduc riscul de a cumpăra tot prea devreme.' } ] },
 { id:'evaluare', t:'Cât valorează o companie', ic:'raport', l:[
  { id:'peg', t:'Creșterea contează: PEG', p:['Un P/E mare poate fi corect pentru o companie care își crește repede profitul. PEG împarte P/E la ritmul de creștere a profitului (în procente pe an).','Un PEG în jur de 1 sugerează un preț pe măsura creșterii. Mult peste 2 înseamnă că piața plătește deja mult pentru viitor.'], k:'Prețul se judecă împreună cu creșterea.' },
  { id:'marje', t:'Marjele: cât rămâne din fiecare leu', p:['Marja de profit arată cât rămâne companiei din fiecare 100 de lei vânduți, după toate costurile.','Marjele care cresc de la an la an arată putere de a stabili prețul. Marjele care scad pot anunța concurență mai dură.'], k:'O afacere bună păstrează mai mult din ce vinde.' },
  { id:'datorii', t:'Datoriile: când devin un risc', p:['Datoria ajută o companie să crească, dar trebuie plătită și în anii proști. Cu dobânzi mari, datoria scumpă apasă pe profit.','Un reper des folosit e datoria netă împărțită la profitul operațional (EBITDA). Sub 2–3 e considerat de obicei confortabil.'], k:'Firmele cu datorii mici trec mai ușor prin crize.' },
  { id:'fcf', t:'Fluxul de numerar liber', p:['Profitul contabil poate include sume care încă nu au intrat în cont. Fluxul de numerar liber arată banii reali rămași după investițiile necesare.','Din el se plătesc dividendele, răscumpărările de acțiuni și datoriile.'], k:'Banii reali spun mai mult decât profitul de pe hârtie.' },
  { id:'asteptari', t:'De ce scade o acțiune după rezultate bune', p:['Prețul conține deja ce așteaptă piața. Dacă rezultatele sunt bune, dar mai slabe decât se aștepta, acțiunea poate scădea.','Contează și prognoza: o companie care anunță un an viitor mai slab scade adesea, chiar după un trimestru record.'], k:'Bursa compară rezultatele cu așteptările, nu cu anul trecut.' }
 ], quiz:[
  { q:'O companie are P/E 30 și profitul crește cu 30% pe an. Cât e PEG-ul?', o:['0,5','1','30'], ok:1, d:'PEG = 30 / 30 = 1: prețul e pe măsura creșterii.' },
  { q:'Ce arată fluxul de numerar liber?', o:['Banii reali rămași după investiții','Prețul acțiunii','Numărul de angajați'], ok:0, d:'Sunt banii din care se plătesc dividendele și datoriile.' },
  { q:'De ce poate scădea o acțiune după un trimestru bun?', o:['Pentru că bursa e închisă','Pentru că rezultatele sau prognoza sunt sub așteptări','Pentru că brokerul vinde'], ok:1, d:'Prețul conținea deja așteptări mai mari.' } ] });
const CURS = [
  { n:'Începător', d:'ce cumperi, de ce, cu ce bani și cum dai primul ordin', m:['baza','primii','romania'] },
  { n:'Intermediar', d:'strategia ta, cum îți construiești portofoliul și cât te costă', m:['strategie','portofoliu','costuri'] },
  { n:'Avansat', d:'cum citești piața, cât valorează o companie, cum îți ții nervii, ce arată istoria', m:['piata','evaluare','mintea','istorie'] } ];
const MODULE_ORD = () => { if (!MODULE.some(m=>m.id==='istorie')) MODULE.push(ISTORIE); return CURS.flatMap(c=>c.m.map(id=>({...MODULE.find(x=>x.id===id), nivel:c.n}))); };
const TOATE_LECTIILE = () => MODULE_ORD().flatMap(m=>m.l.map(l=>({...l, m})));
const modulGata = m => m.l.every(l=>citit(l.id)) && ((S.quiz||{})[m.id]??-1) >= m.quiz.length-1;
function nivelTau(){ const ord=MODULE_ORD(); let k=0; for (const c of CURS) { if (c.m.every(id=>modulGata(ord.find(x=>x.id===id)))) k++; else break; } return ['Începător','Intermediar','Avansat','Absolvent'][k]; }
const citit = id => !!(S.citite||{})[id];
function lectiaZilei(){ const t=TOATE_LECTIILE(); return t.find(l=>!citit(l.id)) || t[new Date().getDate()%t.length]; }
function deschideLectie(id){
  const l = TOATE_LECTIILE().find(x=>x.id===id); if(!l) return;
  S.citite = {...(S.citite||{}), [id]:1}; if (RECAP[id] && !(S.recap||{})[id]) S.recap = {...(S.recap||{}), [id]:{e:0, t:Date.now()}}; save();
  const tu = l.tu ? l.tu() : '';
  const t = TOATE_LECTIILE(), i = t.findIndex(x=>x.id===id), urm = t[i+1]?.m.id===l.m.id ? t[i+1] : null, ultima = !urm;
  openSheet(`${capFoaie(l.m.ic, l.t, l.m.t)}
    <div class="lect">${l.p.map(x=>`<p>${link(typeof x==='function'?x():x)}</p>`).join('')}${tu?`<div class="tu"><b>Pentru tine:</b> ${link(tu)}</div>`:''}<div class="cheie">${ic('bec')}<span>${esc(l.k)}</span></div></div>
    <div class="lpas num">Lecția ${l.m.l.findIndex(x=>x.id===id)+1} din ${l.m.l.length} · ${esc(l.m.t)}</div>
    ${urm?`<button class="btn" style="margin-top:12px" data-c="${A('dupaInchidere','deschideLectie',urm.id)}">Următoarea: ${esc(urm.t)}</button>`:ultima?`<button class="btn" style="margin-top:12px" data-c="${A('dupaInchidere','quiz',l.m.id)}">Ai terminat modulul. Testează-te</button>`:''}
    <button class="btn ghost" style="margin-top:8px" data-c="${A('inchideSiRedeseneaza')}">Închide</button>`);
}
let QZ = null;
function quiz(mid){ QZ = {mid, i:0, scor:0, ales:null}; arataQuiz(); }
function arataQuiz(){
  const m = MODULE.find(x=>x.id===QZ.mid), q = m.quiz[QZ.i];
  const html = !q ? `${capFoaie('stea', 'Rezultat', m.t)}<div class="fd" style="font-size:var(--t6);font-weight:700;text-align:center;margin:12px 0">${QZ.scor}/${m.quiz.length}</div>
      <div class="sub" style="text-align:center;margin-bottom:16px">${QZ.scor===m.quiz.length?'Perfect. Ai stăpânit modulul.':QZ.scor?'Bine. Recitește lecțiile la care ai ezitat.':'Merită recitite lecțiile modulului.'}</div>
      <button class="btn" data-c="${A('inchideSiRedeseneaza')}">Gata</button>`
    : `${capFoaie('stea', `Întrebarea ${QZ.i+1} din ${m.quiz.length}`, m.t)}<div style="font-size:var(--t3);font-weight:700;margin:8px 0 12px">${esc(q.q)}</div>
      ${q.o.map((o,k)=>`<button class="qo ${QZ.ales==null?'':k===q.ok?'ok':k===QZ.ales?'gr':''}" ${QZ.ales!=null?'disabled':''} data-c="${A('quizAlege',k)}">${esc(o)}</button>`).join('')}
      ${QZ.ales!=null?`<div class="al ${QZ.ales===q.ok?'good':'err'}" style="margin-top:12px">${QZ.ales===q.ok?'Corect. ':'Nu chiar. '}${esc(q.d)}</div><button class="btn" style="margin-top:8px" data-c="${A('quizUrm')}">Mai departe</button>`:''}`;
  if (QZ.i>0 || QZ.ales!=null || !q) { const sh=$('sheet'); sh.innerHTML = html; iconiteSectiuni(sh); if(!q){ S.quiz={...(S.quiz||{}), [QZ.mid]:QZ.scor}; save(); } return; }
  openSheet(html);
}
let GLOS_F = 'baza';
// Căutarea nu ține cont de diacritice: „inflatie” găsește „Inflația”.
const fara = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const glosScor = ([k,g], q) => fara(g[0]).includes(q) ? 2 : k === q || (q.length > 2 && k.startsWith(q)) ? 1 : 0;
const GLOS_FILTRE = [['baza','De bază'],['analiza','Analiză'],['app','Din aplicație'],['toate','Toate']];
function glosLista(q){
  q = fara((q||'').trim());
  const t = Object.entries(GLOS).filter(([k,g]) => !GLOS_ASCUNSE.includes(k) && (q ? fara(g[0]+' '+g[1]+' '+(g[2]||'')).includes(q) : (GLOS_F==='toate' || glosGrup(k)===GLOS_F)))
    .sort((a,b)=> q ? glosScor(b,q) - glosScor(a,q) || a[1][0].localeCompare(b[1][0],'ro') : a[1][0].localeCompare(b[1][0],'ro'));
  if (!t.length) return `<div class="sub" style="padding:16px 4px">Niciun termen găsit. Încearcă un cuvânt mai scurt.</div>`;
  let h = '', lit = '';
  for (const [k,g] of t) { const l = q ? '' : g[0].replace(/^[„"]/,'').charAt(0).toUpperCase();
    if (l && l !== lit) { if (lit) h += `</div>`; h += `<div class="gllit">${esc(l)}</div><div class="card grp">`; lit = l; }
    else if (!lit && !h) h += `<div class="card grp">`;
    h += `<button class="it" data-c="${A('termen',k,'d')}"><span class="tx"><b>${esc(g[0])}</b><small class="glsc">${esc(g[1].split(/(?<=\.)\s/)[0])}</small></span><span class="ch">${ic('chev')}</span></button>`; }
  return h + `</div>`;
}
function glosar(inapoi){
  const n = Object.keys(GLOS).filter(k=>!GLOS_ASCUNSE.includes(k)).length;
  (inapoi==='inapoi' ? foaie : openSheet)(`${capFoaie('carte','Dicționar',`${n} de termeni, explicați simplu, cu exemple`)}
    <div class="srch" style="margin:0 0 8px">${ic('carte')}<input id="glq" placeholder="Caută: ETF, inflație, randament…" data-in="${A('glosCauta','$val')}" autocomplete="off" enterkeyhint="search"></div>
    <div class="seg mini glf" id="glf">${GLOS_FILTRE.map(([k,t])=>`<button class="${k===GLOS_F?'on':''}" data-c="${A('glosFiltru',k)}">${t}</button>`).join('')}</div>
    <div id="gll">${glosLista('')}</div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`);
}
function glosFiltru(f){ GLOS_F = f; vib(); $('glf')?.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on', GLOS_FILTRE[i][0]===f)); const el=$('gll'); if (el) el.innerHTML = glosLista(''); }
function glosCauta(v){ const el=$('gll'), f=$('glf'); if(!el) return; el.innerHTML = glosLista(v); if (f) f.style.display = v.trim() ? 'none' : ''; }
function arataModul(id){
  const m = MODULE_ORD().find(x=>x.id===id), qs = (S.quiz||{})[m.id];
  openSheet(`${capFoaie(m.ic, m.t, `${m.nivel} · ${m.l.length} lecții · ~${m.l.length*2} minute`)}
    <div class="card grp">${m.l.map((l,i)=>`<button class="it" style="--k:var(${citit(l.id)?'--pos':'--acc'})" data-c="${A('dupaInchidere','deschideLectie',l.id)}"><span class="ib2">${citit(l.id)?'<b style="color:var(--pos)">✓</b>':`<b class="fd" style="color:var(--acc)">${i+1}</b>`}</span><span class="tx"><b>${esc(l.t)}</b><small>${esc(l.k)}</small></span><span class="ch">${ic('chev')}</span></button>`).join('')}
      <button class="it" style="--k:var(--opor)" data-c="${A('dupaInchidere','quiz',m.id)}"><span class="ib2">${ic('stea')}</span><span class="tx"><b>Testul modulului</b><small>${qs!=null?`ultimul rezultat: ${qs}/${m.quiz.length}`:'3 întrebări'}</small></span><span class="ch">${ic('chev')}</span></button></div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`);
}
function cautaTermen(v){ const q=fara(v.trim()), el=$('glr'); if(!el) return;
  if (!q) { el.innerHTML=''; return; }
  const r = Object.entries(GLOS).filter(([k,g])=>!GLOS_ASCUNSE.includes(k) && fara(g[0]+' '+g[1]+' '+(g[2]||'')).includes(q)).sort((a,b)=>glosScor(b,q)-glosScor(a,q)).slice(0,6);
  el.innerHTML = r.length ? `<div class="card grp" style="margin-top:8px">${r.map(([k,g])=>`<button class="it" data-c="${A('termen',k)}"><span class="tx"><b>${esc(g[0])}</b><small>${esc(g[1].slice(0,80))}…</small></span><span class="ch">${ic('chev')}</span></button>`).join('')}</div>` : `<div class="sub" style="padding:8px 4px">Niciun termen găsit.</div>`; }
// v0.88: o singură lecție sus. Întâi cea legată de ce se întâmplă în portofoliu, apoi următoarea necitită din drum; după ce le-ai citit pe toate, una de recitit.
function lectiaAleasa(){
  const p = lectiaPotrivita(); if (p) return { l:p.l, motiv:p.motiv, eti:'Potrivită pentru azi', act:A('deschideLectiePotrivita',p.l.id) };
  const l = lectiaZilei(); return { l, motiv:l.k, eti:citit(l.id)?'De recitit':'Lecția următoare', act:A('deschideLectie',l.id) };
}
function lectieCard(){ const { l, motiv, eti, act } = lectiaAleasa();
  return `<div class="card hcard lsus"><div class="lbl">${eti}</div><h2 class="fd">${esc(l.t)}</h2><p>${esc(motiv)}</p>
    <button class="btn" data-c="${act}">${citit(l.id)?'Recitește':'Citește'} · 2 minute</button><div class="sub">${esc(l.m.t)}</div></div>`; }
function vInvata(){
  const t = TOATE_LECTIILE(), n = t.filter(l=>citit(l.id)).length, ord = MODULE_ORD(), niv = nivelTau();
  const teste = Object.keys(S.quiz||{}).length, pct = Math.round(n/t.length*100), nivI = CURS.findIndex(c=>c.n===niv);
  // 1) Academia ta: nivelul, drumul prin cele trei niveluri și lecția următoare
  let h = `<div class="cel-pagehead cel-study"><h1 class="cel-title">Învață</h1><p>O lecție azi, restul când ai timp</p></div>${lectieCard()}<div class="card learn acad scurt">
    <div class="acs"><div class="acr">${inel(pct,'--pos')}</div><div style="min-width:0"><div class="lbl">Nivelul tău</div><div class="acn fd">${niv}</div>
      <div class="acst num"><span><b>${n}</b>/${t.length} lecții</span><span><b>${teste}</b>/${ord.length} teste</span></div></div></div>
    <div class="acd" aria-label="Drumul prin niveluri">${CURS.map((c,i)=>`<div class="acp ${i<nivI||niv==='Absolvent'?'gata':i===nivI?'aici':''}"><i>${i<nivI||niv==='Absolvent'?'✓':i+1}</i><span>${c.n}</span></div>`).join('<b class="acl"></b>')}</div></div>`;
  // 2) Exersează și aplică: lecția potrivită, recapitularea, simulatorul, dicționarul
  { const rc = recapitulareAzi(), tile = (cls, k, ico, et, tit, sub, act) => `<button class="card lz atile ${cls}" style="--k:var(${k})" data-c="${act}"><span class="tic">${ic(ico)}</span><span class="atx"><small class="lbl">${et}</small><b>${tit}</b>${sub?`<small class="sub">${sub}</small>`:''}</span></button>`;
    h += `<div class="sec"><h2>Exersează și aplică</h2></div><div class="agrid">`;
    if (rc) h += tile('', '--acc2', 'stea', 'Recapitulare', 'O întrebare de recapitulare', esc(TOATE_LECTIILE().find(x=>x.id===rc)?.t||''), A('arataRecap',rc));
    { const e = S.exercitii; h += tile('', '--pos', 'tinta', 'Exerciții', 'Cu cifrele tale de azi', e ? `ultima rundă: ${e.ultimScor}` : '6 întrebări despre portofoliul tău', A('exercitii')); }
    h += tile(rc ? 'lat' : '', '--s2', 'puls', 'Simulator', 'Ce s-ar fi întâmplat dacă', 'lunar sau o dată, crize, panică sau răbdare, costuri', A('simulator'));
    h += tile('lat', '--acc', 'carte', 'Dicționar', 'Ce înseamnă ETF, randament, inflație', `${Object.keys(GLOS).filter(k=>!GLOS_ASCUNSE.includes(k)).length} de termeni, cu exemple`, A('glosar'));
    h += `</div><div class="srch">${ic('carte')}<input id="gls" placeholder="Caută un termen: ETF, RSI, impozit…" data-in="${A('cautaTermen','$val')}" autocomplete="off"></div><div id="glr"></div>`; }
  // 3) Drumul tău: nivelurile ca etape, modulele ca stații, cu progres
  h += `<div class="sec"><h2>Module și progres</h2><span class="sub">${pct}% parcurs</span></div><div class="drum d2">`;
  let curent = false;
  CURS.forEach((c,ci)=>{
    const mods = c.m.map(id=>ord.find(x=>x.id===id)), gataN = mods.filter(modulGata).length;
    h += `<div class="niv"><span class="nivn">${ci+1}</span><div><b>${c.n}</b><small>${c.d} · ${gataN}/${mods.length} module</small></div></div>`;
    for (const m of mods) { const k = m.l.filter(l=>citit(l.id)).length, qs = (S.quiz||{})[m.id], gata = modulGata(m), p = k/m.l.length, aici = !gata && !curent; if (aici) curent = true;
      const C=2*Math.PI*21;
      h += `<button class="mod ${gata?'gata':k?'incurs':''} ${aici?'aici':''}" data-c="${A('arataModul',m.id)}"><span class="modr"><svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="21" fill="none" stroke="var(--panel2)" stroke-width="4"/><circle cx="25" cy="25" r="21" fill="none" stroke="var(${gata?'--pos':'--acc'})" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(C*p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 25 25)"/></svg>${ic(m.ic)}</span>
        <span class="tx">${aici?'<span class="aicit">Aici ești</span>':''}<b>${esc(m.t)}</b><small>${k}/${m.l.length} lecții${qs!=null?` · test ${qs}/${m.quiz.length}`:''}</small><span class="mbar"><i style="width:${Math.round(p*100)}%"></i></span></span>${gata?'<span class="pill2" style="--k:var(--pos)">gata</span>':('<span class="ch">'+ic('chev')+'</span>')}</button>`; }
  });
  h += `</div>`;
  return h;
}

// ===== ETF-uri recomandate: aplicația propune, tu decizi =====
const TIP_REC = { similar:['Similar cu ce ai','--acc'], completeaza:['Completează portofoliul','--pos'], orizont:['Pentru orizontul tău','--warn'], diversifica:['Altă parte a lumii','--s2'], stil:['Alt stil de investiție','--s4'] };
const decizii = () => (ED?.decizii) || V?.profil?.decizii || {};
const aleseAcum = () => (ED?.alese) || V?.profil?.alese || P().alese || [];
function recomandari(){ if (!M || !SNAP?.pozitii) return []; const d={...decizii()}; for (const k of aleseAcum()) d[k]=d[k]||{r:'da'}; try { return M.recomandaETF(SNAP.pozitii, SNAP.teme||{}, P(), d, Object.fromEntries((SNAP.candidati||[]).map(c=>[c.symbol,c])), SNAP.etfRef||{}); } catch(e) { return []; } }
// ===== v0.40: sentimentul pieței, verdictul „merită acum?” și perspectiva portofoliului (calculate în motor, din datele analizei) =====
function pretRecentPentruModel(p){ return p.ind?.pret>0 && pretRecent(p.ind?.data, ziBucuresti()); }
const PIATA = () => { if (!M?.sentimentPiata || !SNAP || SNAP.incomplet) return null; if (PIATA.s !== SNAP) { PIATA.s = SNAP; try { PIATA.v = M.sentimentPiata(SNAP.pozitii.filter(pretRecentPentruModel), (SNAP.candidati||[]).filter(pretRecentPentruModel), RP()); } catch(e) { PIATA.v = null; } } return PIATA.v; };
const PERSP = () => { if (!M?.perspectivaPortofoliu || !SNAP) return null; try { return M.perspectivaPortofoliu(SNAP.pozitii||[], PIATA(), P()); } catch(e) { return null; } };
const VD_COL = { merita:'--pos', poate:'--acc', bun:'--pastreaza', asteapta:'--warn', nu:'--neg' };
const PIATA_COL = sc => sc < 25 ? '--neg' : sc < 45 ? '--warn' : sc < 56 ? '--mut' : sc < 76 ? '--pos' : '--warn';
// Datele unui simbol, oriunde ar fi: poziție, idee din universul de idei sau ETF din catalog.
function dateSimbol(k){ const p = SNAP?.pozitii?.find(x=>x.symbol===k && !x.virtual); if (p) return p;
  const c = (SNAP?.candidati||[]).find(x=>x.symbol===k); return c || null; }
function verdictPentru(k){ const x = dateSimbol(k); if (!x?.ind || !M?.verdictCumparare) return null;
  let v; try { v = M.verdictCumparare(x, PIATA(), SNAP.etfRef||{}, undefined, { teme: SNAP.teme||{}, profil: P() }); } catch(e) { return null; }
  return v && potrivestePlan(v, k); }
// „Merită acum?” spune cum arată prețul azi; semnalul din listă (Cumpără luna asta / Las-o / Verifică poziția) spune ce faci luna asta,
// după planul tău. Pentru o poziție pe care o ai, verdictul ține cont de plan, ca cele două să nu se contrazică niciodată.
function potrivestePlan(v, k){
  const p = SNAP?.pozitii?.find(x => x.symbol === k); if (!p || p.virtual || v.plin) return v;
  const s = sem(p), l = inPlan(k), bun = v.nivel === 'merita' || v.nivel === 'poate', o = { ...v };
  if (s === 'cumpara' && l) {
    if (p.etf) Object.assign(o, { nivel:'merita', titlu:'Cumpără, ca în plan', sfat:`E depunerea ta lunară (${l.suma} lei) într-un ETF. Depunerile lunare nu se amână după starea pieței: pe termen lung contează regularitatea, nu momentul.${bun ? '' : ' Semnalele de mai jos contează doar dacă ai pune o sumă mare dintr-odată.'}` });
    else if (bun) Object.assign(o, { nivel:'merita', titlu:'Cumpără, ca în plan', sfat:`E în planul lunii (${l.suma} lei), iar semnalele de azi sunt de acord. Dacă suma e mare, o poți împărți în 2–3 tranșe.` });
    else Object.assign(o, { nivel:'asteapta', titlu:'În plan, dar poți aștepta', sfat:`Planul îi dă ${l.suma} lei luna asta, pentru că e sub ținta ei. Semnalele de preț de azi sunt însă ${v.nivel === 'nu' ? 'mai mult contra' : 'amestecate'}: poți cumpăra mai târziu în lună sau poți pune suma în VWCE. Decizia e a ta.` });
  } else if (s === 'las' && bun) {
    Object.assign(o, { nivel:'bun', titlu:'Bună, dar nu luna asta', sfat:({
      adauga:'Semnalele de preț sunt bune, dar banii de luna asta merg la pozițiile mai departe de țintă (vezi Plan). Rămâne candidată pentru lunile următoare. Acum nu e nimic de făcut.',
      pastreaza:'Semnalele de preț sunt bune, dar e deja la ținta ei: banii noi merg acolo unde lipsește ceva. Acum nu e nimic de făcut.',
      nu_adauga:'Semnalele de preț sunt bune, dar are deja destul loc în portofoliu: banii noi merg în altă parte. Acum nu e nimic de făcut.' })[p.semnal]
      || 'Semnalele de preț sunt bune, dar planul nu-i dă bani luna asta. Acum nu e nimic de făcut.' });
  } else if (s === 'uita' && bun) {
    Object.assign(o, { nivel:'asteapta', titlu:'Verifică întâi', sfat:(p.atentie?.[0] || 'Are un semnal de atenție.') + ' Prețul arată bine, dar întâi lămurește semnalul de atenție.' });
  }
  return o;
}
function verdictRand(k){ const v = verdictPentru(k); if (!v) return '';
  return `<button class="vdr" data-c="${A('arataVerdict',k)}"><span class="pill2" style="--k:var(${VD_COL[v.nivel]})">Acum: ${esc(v.titlu)}</span><span class="sub">${v.plus.length} pentru, ${v.minus.length} contra ›</span></button>`; }
function verdictHTML(k, compact){
  const v = verdictPentru(k), pi = PIATA();
  if (!v) return compact ? '' : `<div class="card sub" style="margin-top:12px">Prețurile pentru ${esc(k)} apar după următoarea analiză de seară; atunci îți pot spune dacă merită acum.</div>`;
  const li = (a, ok) => a.map(t=>`<div class="vdi ${ok?'up':'down'}"><b>${ok?'+':'−'}</b><span>${esc(t)}</span></div>`).join('');
  return `<div class="card vdc" style="--k:var(${VD_COL[v.nivel]});margin-top:12px">
    <div class="lbl">Merită să cumperi acum${v.aScazut?', după scădere':''}?</div>
    <div class="vdt fd"><i></i>${esc(v.titlu)}</div>
    <p style="margin:8px 0 0;font-size:var(--t2);line-height:1.55;color:var(--ink2)">${esc(v.sfat)}</p>
    <div style="margin-top:12px">${li(v.plus,true)}${li(v.minus,false)}</div>
    <div class="sub" style="margin-top:8px">Din trend, din distanța de la maxim, din cifrele companiei, din părerea analiștilor${pi?` și din sentimentul pieței (${pi.scor}/100, ${esc(pi.eticheta.toLowerCase())})`:''}: semnalele care, pe 24 de ani de istoric, au deosebit cumpărările urmate de căderi mari de celelalte. Nu e o predicție și nu e un sfat: decizia e a ta.</div></div>`;
}
// ===== v0.87: momentul de cumpărare, pe o singură foaie =====
// Ce s-a întâmplat, cât încape în plafoane, de ce da și de ce nu, ce ar arăta că semnalul e greșit, cum au ieșit cele de același fel.
function momentDate(k){
  const p = SNAP?.pozitii?.find(x=>x.symbol===k && !x.virtual); if (!p?.ind?.pret) return null;
  const v = verdictPentru(k), pr = P(), op = p.oportunitate || (intraValid() ? INTRA.pozitii.find(x=>x.symbol===k)?.oportunitate : null) || null;
  const loc = M?.locInPlafoane?.(p, SNAP.totalRON, SNAP.teme||{}, pr) || null, bani = lunaBani(), ramas = bani ? Math.max(0, bani.buget-Math.max(0, bani.noi ?? bani.investit)) : null;
  const plin = loc && loc.lei!=null && loc.lei<20;
  // suma: cât a rămas din bugetul lunii, dar nu peste ce încape; un sfert de buget e pragul sub care nu merită o tranzacție
  // suma apare doar când și verdictul spune că merită: altfel fișa s-ar contrazice
  const max = loc?.lei==null ? Infinity : loc.lei, bun = ['merita','poate'].includes(v?.nivel), suma = plin || !bun || ramas==null ? 0 : Math.floor(Math.min(max, ramas)/5)*5;
  return { p, v, op, loc, plin, bun, ramas, suma, i:p.ind, pret: miscare(p)?.pret ?? p.ind.pret };
}
function istoricMoment(op, v){
  const j = SNAP?.jurnalSemnale, o = op ? j?.ocazii : null, n = v ? j?.nivele?.[({bun:'merita'})[v.nivel]||v.nivel] : null, x = o?.t3 || n?.t3, fel = o?.t3 ? 'ocazii de același fel' : 'semnale cu același verdict';
  if (x) { const f = x.fata ?? x.fataDeVWCE; return `${x.n===1?'Un caz măsurat':`${x.n} ${de(x.n)}${fel}`}, după 3 luni: în medie <b class="${cls(x.medie)}">${sg(x.medie,1)}%</b>${f!=null?`, <b class="${cls(f)}">${sg(f,1)} pp</b> față de ${RP()}`:''}; ${x.pePlus}% au fost pe plus.${x.n<20?' Sunt prea puține ca să tragi o concluzie.':''}`; }
  return `Încă nu știm. Fiecare semnal se notează și se măsoară după 3 luni. ${jurnalTermen(j)}`;
}
function momentFoaie(k){
  const d = momentDate(k); if (!d) { detaliu(k); return; } const { p, v, op, loc, plin, bun, ramas, suma, i, pret } = d, mon = p.moneda||'', pr = P(), acop = lunaAcoperita();
  const sma = i.sma200>0 ? i.sma200 : null, rau = [];
  if (sma && pret>sma) rau.push([`Închide sub ${nf(sma)} ${esc(mon)}`, `media de 200 de zile; acum e cu ${nf((pret/sma-1)*100,0)}% deasupra. Sub ea, trendul lung nu mai ține.`]);
  if (i.protectie>0 && pret>i.protectie && !(sma && Math.abs(i.protectie/sma-1)<.03)) rau.push([`Coboară la ${nf(i.protectie)} ${esc(mon)}`, 'nivelul de alertă calculat din agitația prețului']);
  if (!p.etf) rau.push([`Pe 3 luni rămâne cu 10 puncte în urma ${RP()}`, 'atunci problema e la companie, nu la piață']);
  if (p.rezultate && p.rezultate>=ziBucuresti()) rau.push([`Rezultate slabe pe ${ziRo(p.rezultate,false)}`, 'prețul poate sări în orice direcție; poți aștepta raportul']);
  const verd = plin ? ['--warn','Nu acum: locul e plin',`${loc.limita==='pozitie'?`Are deja ${nf(p.pondere,0)}% din portofoliu, plafonul e ${nf(pr.maxActiune,0)}%.`:`Sectorul „${esc(p.tema)}” are ${nf(SNAP.teme?.[p.tema]||0,0)}%, plafonul e ${nf(pr.maxTema,0)}%.`} Oricât de bun e prețul, banii noi merg în altă parte.`]
    : v ? [VD_COL[v.nivel], esc(v.titlu), esc(v.sfat)] : ['--mut','Fără verdict azi','Lipsesc date pentru un verdict.'];
  const cat = plin ? '' : `<div class="card mom-cat"><div class="lbl">Cât ai putea pune</div><div class="hero num" style="font-size:var(--t5);margin:4px 0">${suma>=20?`${S.privat?'•••':nf(suma,0)}<small>lei, cel mult</small>`:`${!bun?'Nimic din plan':acop?'Luna e acoperită':ramas===0?'Bugetul e folosit':'După ce confirmi luna'}`}</div>
      <div class="sub num">${suma>=20?(loc?.lei!=null && loc.lei<ramas?`Atât mai încape până la plafonul ${loc.limita==='pozitie'?'poziției':'sectorului'}.`:'Ce a rămas din bugetul lunii.')+' Nu e o datorie: poți împărți suma în 2–3 tranșe.':`Un extra, doar din bani liberi: poate scădea și mai mult.`}${loc?.lei!=null?` Până la plafoane mai încap ${plei(loc.lei)} lei.`:''}</div></div>`;
  const li = (l,c) => l.slice(0,3).map(t=>`<div class="vdi ${c}"><b>${c==='up'?'+':'−'}</b><span>${esc(t)}</span></div>`).join('');
  openSheet(`${capFoaie('stea', `${esc(k)}: ${op?'moment de cumpărare?':'merită acum?'}`, `${nf(pret)} ${esc(mon)}${i.deLaMaxim!=null?` · ${nf(Math.abs(i.deLaMaxim),0)}% sub maximul anului`:''}`)}
    ${op?`<div class="lbl">Ce s-a întâmplat</div><p class="mom-p">${link(op)}</p>`:''}
    <div class="card vdc" style="--k:var(${verd[0]});margin-top:12px"><div class="vdt fd"><i></i>${verd[1]}</div><p class="mom-p">${verd[2]}</p></div>
    ${cat}
    ${v&&(v.plus.length||v.minus.length)?`<div class="lbl mom-l">De ce da, de ce nu</div><div class="card">${li(v.plus,'up')}${li(v.minus,'down')}</div>`:''}
    <div class="lbl mom-l">Ce ar arăta că semnalul e greșit</div><div class="card grp">${rau.slice(0,3).map(([t,x])=>`<div class="it" style="--k:var(--warn)"><span class="tx"><b>${t}</b><small>${x}</small></span></div>`).join('')}</div>
    ${sma&&pret>sma&&!ePCcitire()?`<button class="btn ghost sm" style="width:auto;margin-top:8px" data-c="${A('momentAlerta',k,+sma.toPrecision(6))}">Anunță-mă sub ${nf(sma)} ${esc(mon)}</button>`:''}
    <div class="lbl mom-l">Cum au ieșit până acum</div><div class="card sub num" style="line-height:1.55">${istoricMoment(op, v)}</div>
    <div class="sub" style="margin-top:12px;line-height:1.55">Reguli și statistici, nu o predicție. Decizia e a ta.</div>
    <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap"><button class="btn sm" style="margin:0" data-c="${A('detaliu',k)}">Vezi fișa</button><button class="btn ghost sm" style="margin:0" data-c="${A('closeSheet')}">Închide</button></div>`);
}
function momentAlerta(s, p){ if (!(+p>0) || !SNAP?.pozitii?.some(x=>x.symbol===s)) return; const l = alerte(); if (l.some(a=>a.s===s&&a.d==='sub'&&a.p===+p)) { toast('Alerta e deja pusă.'); return; }
  if (l.length>=30) { toast('Ai deja 30 de alerte.'); return; } scrieAlerte([...l,{s,d:'sub',p:+p}], null); toast(`Te anunț dacă ${s} coboară sub ${nf(+p)}.`); }
// Ce urmăresc: acțiunile potrivite, cele mai aproape de pragul de ocazie, și piața. Spune și când nu e nimic.
function urmarescHTML(){
  if (!SNAP?.pozitii || SNAP.demo && !SNAP.teme) return ''; const PR = 35, pr = P();
  const l = SNAP.pozitii.filter(p=>!p.virtual && !p.etf && !p.deVerificat && Number.isFinite(p.ind?.rsi) && p.semnal==='adauga' && !M?.motivBlocareAlocare?.(p, pr, SNAP.teme||{})).sort((a,b)=>(!!b.oportunitate-!!a.oportunitate) || ((b.ind.pret>b.ind.sma200)-(a.ind.pret>a.ind.sma200)) || a.ind.rsi-b.ind.rsi);
  const rand = p => { const r = p.ind.rsi, gata = !!p.oportunitate, trend = p.ind.sma200>0 && p.ind.pret>p.ind.sma200, w = Math.max(4, Math.min(100, (100-r)/(100-PR)*100));
    return `<button class="urm" style="--k:var(${gata?'--opor':'--acc'})" data-c="${A('momentFoaie',p.symbol)}">${avatar(p)}<span class="tx"><b>${esc(nume(p.symbol))}</b><small>${gata?'e un moment acum':trend?`RSI ${nf(r,0)}, te anunț sub ${PR}`:'sub trendul lung: nu e un moment, oricât scade'}</small><span class="urm-b"><i style="width:${trend||gata?w.toFixed(0):0}%"></i></span></span>${ic('chev')}</button>`; };
  const x = SNAP.scadere, pg = x ? [10,20,30].find(n=>n>x.jos) : null;
  return `<div class="sec"><h2>Ce urmăresc acum ${q('rsi')}</h2></div><div class="card urmc">${l.length?l.slice(0,4).map(rand).join(''):'<div class="sub">Nicio acțiune nu poate primi bani acum: sunt peste plafon sau nu au semnal bun.</div>'}
    ${x?`<div class="urm-p">${ic('puls')}<span><b>Piața:</b> ${esc(x.reper)} e cu ${nf(x.jos,0)}% sub maxim.${pg?` Te anunț la ${pg}%.`:''}</span></div>`:''}</div>`;
}
function arataVerdict(k){ openSheet(`${capFoaie('tinta', esc(k)+': merită acum?', 'semnalele de azi, pe scurt')}${verdictHTML(k)}<button class="btn ghost" style="margin-top:16px" data-c="${A('closeSheet')}">Închide</button>`); }
function cardRec(r){
  const [tip, col] = TIP_REC[r.tip] || ['Recomandare','--acc'];
  return `<div class="card rec" style="--k:var(${col})">
    <div class="row" style="align-items:flex-start"><div style="min-width:0"><span class="tag" style="color:var(${col})">${tip}</span><div style="font-size:var(--t4);font-weight:800;margin-top:2px">${esc(r.ticker)}</div><div class="sub">${esc(r.nume)}</div></div>
      <div style="text-align:right;flex:none"><b class="num" style="font-size:var(--t4)">${nf(r.ter,2)}%</b><div class="sub">cost pe an ${q('ter')}</div></div></div>
    ${verdictRand(r.ticker)}
    <p style="margin:12px 0 0;font-size:var(--t2);line-height:1.55;color:var(--ink2)">${esc(r.motiv)}</p>
    ${r.despre?`<div class="sub" style="margin-top:8px">${esc(r.despre)}</div>`:''}
    <div class="meta num"><span><b>${esc(String(r.companii||''))}</b> companii</span><span>indice <b>${esc(r.indice||'')}</b></span><span>ISIN <b class="textliber">${esc(r.isin)}</b> ${q('isin')}</span></div>
    ${r.nota?`<div class="al" style="margin:12px 0 0">${esc(r.nota)}</div>`:''}
    ${r.acum!==false?`<div class="sug">${ic('portofel')}<span>${sugestie(r).text}</span></div>`:''}
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" style="flex:1" data-c="${A('verificaInainte',r.ticker,true)}">Da, investesc</button><button class="btn ghost" style="flex:1" data-c="${A('decideETF',r.ticker,'nu')}">Nu, arată alta</button></div>
  </div>`;
}
// Suma pentru prima cumpărare dintr-o idee nouă (v0.22): din scor, din cât de agitat e prețul și din bugetul tău lunar.
// Calculul e în motor (sumaStart); aici doar îl explicăm, pas cu pas, cu cifrele lui.
function sugestie(r){
  const pr=P(), T=SNAP.totalRON, s=pr.contributieTipica, etf=!!r.isin, scor=etf?(r.scorTehnic ?? 60):r.scor;
  const tintaLei = r.tinta ? r.tinta/100*(T+s) : Infinity;
  const x = M?.sumaStart ? M.sumaStart({scor, vol:r.vol, incomplet:!etf&&r.incomplet, etf}, s, pr.transaMinima, tintaLei) : null;
  if (!x) return { lei:0, text:'' };
  const pasi = [`${etf?'ETF':'scor '+scor+'/100'} → ${Math.round(x.treapta*100)}% din cei ${s} lei pe lună`];
  if (!etf && x.risc<1) pasi.push(`prețul se mișcă de ${nf(r.vol/M.VOL_PIATA,1)} ori mai mult decât piața → × ${nf(x.risc,2)}`);
  if (!etf && r.incomplet) pasi.push('date incomplete: cel mult 35%');
  if (Math.abs(x.lei - x.brut) >= 10) pasi.push(x.lei < x.brut ? `plafonat la ${x.lei} lei (jumătate din suma lunară${isFinite(tintaLei)?' sau cât lipsește până la țintă':''})` : `ridicat la minimul de ${x.lei} lei pentru o cumpărare`);
  return { lei:x.lei, text:`Începe cu <b>${x.lei} ${de(x.lei)}lei</b>${r.tinta?`, din ținta de ${nf(r.tinta,1)}% (${S.privat?'•••':nf(tintaLei,0)} lei)`:''}. Restul vine din depunerile lunare, când are loc în plan.<span class="sub" style="display:block;margin-top:4px">${pasi.map(esc).join(' · ')}</span>` };
}
function recomandariActiuni(){ if (!M || !SNAP?.pozitii) return []; const d={...decizii()}; for (const k of aleseAcum()) d[k]=d[k]||{r:'da'};
  try { return M.recomandaActiuni(SNAP.candidati||[], SNAP.pozitii, SNAP.teme||{}, P(), d, SNAP.etfRef||{}); } catch(e) { return []; } }
function cardActiune(r){
  const i = r.ind||{}, f = r.fund||{}, plus = (r.motive||[]).filter(m=>m[0]==='+').slice(0,3), minus = (r.motive||[]).filter(m=>m[0]==='−').slice(0,2), sg2 = sugestie(r);
  return `<div class="card rec" style="--k:var(--s3)">
    <div class="row" style="align-items:flex-start;gap:12px">${avatar({symbol:r.ticker, tema:r.sector, logo:r.logo})}<div style="flex:1;min-width:0"><span class="tag" style="color:var(--s3)">${esc(r.sector)}</span><div style="font-size:var(--t4);font-weight:800;margin-top:2px">${esc(r.nume)}</div><div class="sub">${esc(r.ticker)}${i.pret?` · ${nf(i.pret)} ${esc(M?.monedaOf?M.monedaOf(r.ticker):'')}`:''}</div></div>${scorBadge(r.scor, r.incomplet)}</div>
    ${verdictRand(r.ticker)}
    <p style="margin:12px 0 0;font-size:var(--t2);line-height:1.55;color:var(--ink2)">${esc(r.motiv)}</p>
    <div class="sub" style="margin-top:8px">${esc(r.despre)}</div>
    <div class="meta num">${i.sma200?`<span>față de media de 200 de zile <b>${sg((i.pret/i.sma200-1)*100,0)}%</b></span>`:''}${i.rsi!=null?`<span>RSI <b>${nf(i.rsi,0)}</b></span>`:''}${f.pe?`<span>P/E <b>${nf(f.pe,0)}</b></span>`:''}${i.r1a!=null?`<span>un an <b>${sg(i.r1a,0)}%</b></span>`:''}</div>
    ${(r.criterii||[]).length?`<div class="crit">${r.criterii.map(c=>`<div class="${c.pts>=c.din*0.6?'up':c.pts<=c.din*0.2?'down':''}"><b class="num">${c.pts}/${c.din}</b><span>${link(c.text)}</span></div>`).join('')}${r.incomplet?'<div class="sub" style="margin-top:4px">* Date incomplete: scorul e calculat doar din criteriile de mai sus.</div>':''}</div>`:''}
    ${r.nota?`<div class="al" style="margin:12px 0 0">${esc(r.nota)}</div>`:''}
    <div class="sug">${ic('portofel')}<span>${sg2.text}</span></div>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" style="flex:1" data-c="${A('verificaInainte',r.ticker,true)}">Da, investesc</button><button class="btn ghost" style="flex:1" data-c="${A('decideETF',r.ticker,'nu')}">Nu, arată alta</button></div>
  </div>`;
}
const scorBadge = (sc, inc) => sc==null ? '' : `<div style="text-align:center;flex:none"><div class="fd num" style="font-size:var(--t4);font-weight:700;color:var(${sc>=70?'--pos':sc>=50?'--acc':'--warn'})">${sc}</div><div class="sub">scor${inc?'*':''} ${q('scoridee')}</div></div>`;
// Acțiunile pe care le ai deja: care pot primi bani noi și de ce celelalte nu.
const textAcoperire = (l,plan) => ({
  acoperita:`Disponibilul acoperea propunerile la ${cand(SNAP.disponibilPlan?.la)}. Confirmă prețul și ordinul la broker.`,
  cotatie:'Cotația sau cursul nu sunt confirmați pentru această propunere.',
  insuficient:'Soldul raportat nu acoperă totalul propus la broker.',
  sold:'Disponibilul actual nu este confirmat. Verifică-l în contul indicat.'
})[M?.acoperireAlocare(l,plan,SNAP.disponibilPlan)] || 'Verifică disponibilul și ordinul la broker.';
function stareActiune(p, pr, progres = progresPlanLunar()){
  const blocare = M?.motivBlocareAlocare(p,pr,SNAP.teme);
  if (!planDateComplete()) return {o:5,k:'--verifica',t:'Date incomplete',d:'Verifică întâi datele brokerilor.'};
  // v0.71: lipsa unui preț recent nu e o problemă a poziției: așteaptă analiza de seară (etichetă albastră, nu roșie)
  if (blocare && p.datePlanLipsa) return {o:5,k:'--asteapta',t:'Așteaptă prețul',d:'Ultimul preț nu e din zilele de bursă recente. Intră din nou în plan după analiza de seară.',pret:true};
  if (blocare) { // v0.84: motivul spus o singură dată, pe grup; rândul arată doar cifra acțiunii
    const pe = `${nf(p.pondere,1)}% din portofoliu`;
    if (Number.isFinite(p.pondere) && p.tinta>0 && p.pondere>=pr.maxActiune) return {o:5,k:'--warn',t:'Peste plafon',d:`${pe}. Plafonul e ${nf(pr.maxActiune,0)}%.`,g:'plafon',s:pe};
    if (/^Sectorul /.test(blocare)) return {o:5,k:'--warn',t:'Sector plin',d:`${pe}. Sectorul are ${nf(SNAP.teme[p.tema],0)}%, plafonul e ${nf(pr.maxTema,0)}%.`,g:'sector:'+p.tema,s:pe};
    return {o:5,k:'--verifica',t:'De verificat',d:blocare};
  }
  const l = progres.ramas.find(x=>x.symbol===p.symbol);
  if (l) {
    const acoperita = M?.acoperireAlocare(l,progres.ramas,SNAP.disponibilPlan)==='acoperita';
    return {o:0,k:acoperita?'--adauga':'--verifica',t:acoperita?'Propusă · sold verificat':'Propusă · verifică în cont',
      d:`${lei(l.suma)} la ${l.broker}. ${textAcoperire(l,progres.ramas)}`};
  }
  if (sem(p)==='uita') return {o:5,k:'--verifica',t:'Verifică întâi',
    d:p.atentie?.[0] || 'Semnalul cere să verifici poziția înainte de alocare.'};
  if (p.semnal==='asteapta') return {o:2, k:'--asteapta', t:'Așteaptă', d:p.atentie?.find(a=>/RSI|Rezultate/.test(a))||'Momentul nu e bun acum.'};
  if (p.semnal==='adauga' && p.pondere<p.tinta && progres.ramasSuma===null) return {o:1,k:'--asteapta',t:'Potrivită',d:lunaBifata(LUNA())||lunaAcoperita()?`Poate primi bani în ${lunaViitoare()}.`:'Poate primi bani după ce confirmi cumpărările lunii.',g:'potrivita',s:`${nf(p.pondere,1)}%, ținta ${nf(p.tinta,0)}%`};
  if (p.semnal==='adauga' && p.pondere<p.tinta) return {o:1,k:'--pastreaza',t:'Fără bani acum',d:
    progres.complet?'Bugetul lunii a fost folosit.':
    !p.brokers?.length?'Brokerul pentru această poziție nu este confirmat.':
    'Banii rămași au mers spre poziții mai departe de țintă.'};
  return {o:4, k:'--pastreaza', t:'Fără bani acum', d:`Semnal: ${p.eticheta||'de verificat'}. Are ${nf(p.pondere,1)}%, ținta e ${nf(p.tinta,1)}%.`};
}
function portofoliuHTML(pr){
  const progres = progresPlanLunar();
  const ac = SNAP.pozitii.filter(p=>!p.etf&&!p.virtual).map(p=>({p, s:stareActiune(p,pr,progres)})).sort((a,b)=>a.s.o-b.s.o || (a.p.pondere-a.p.tinta)-(b.p.pondere-b.p.tinta));
  if (!ac.length) return '';
  const propuse = ac.filter(x=>x.s.o===0).length;
  const faraPret0 = ac.filter(x=>x.s.pret).length >= 3; // v0.71: grupate sub mesajul comun
  // v0.84: două sau mai multe acțiuni cu același motiv stau într-un rând care se desface
  const inGrup = {}; for (const x of ac) if (x.s.g) (inGrup[x.s.g] ??= []).push(x);
  const grupuri = Object.entries(inGrup).filter(([,l])=>l.length>1), eGrupat = x => inGrup[x.s.g]?.length > 1;
  const vaz = ac.filter(x=>x.s.o!==4 && !eGrupat(x) && !(faraPret0 && x.s.pret)), rest = ac.filter(x=>x.s.o===4), asteapta = faraPret0 ? ac.filter(x=>x.s.pret) : [];
  // v0.71: când mai multe poziții așteaptă prețul, motivul comun apare o dată, sus, iar rândurile rămân scurte
  const faraPret = ac.filter(x=>x.s.pret).length, comun = faraPret >= 3;
  const rand = ({p,s}, grupat) => `<button class="pf" data-c="${A('deschideDetaliu',p.symbol)}">${avatar(p,'mic')}<span class="tx"><b>${esc(p.symbol)} <span class="pill2" style="--k:var(${s.k})">${s.t}</span></b>${comun && s.pret ? '' : `<small>${esc(grupat ? s.s : s.d)}</small>`}</span><span class="ch">${ic('chev')}</span></button>`;
  const grup = ([g,l]) => { const n = l.length, act = n===1?'acțiune':'acțiuni', sim = l.map(x=>esc(nume(x.p.symbol))).join(', '), tema = g.slice(7);
    const [t, sub] = g==='plafon' ? [`${n} ${act} peste plafonul de ${nf(pr.maxActiune,0)}%`, sim] : g==='potrivita' ? [`${n} ${act} potrivite`, lunaBifata(LUNA())||lunaAcoperita() ? `${sim}. Pot primi bani în ${lunaViitoare()}.` : `${sim}. Confirmă întâi cumpărările lunii.`]
      : [`${n} ${act} într-un sector plin`, `${sim}. ${esc(tema)}: ${nf(SNAP.teme[tema],0)}%, plafonul e ${nf(pr.maxTema,0)}%.`];
    const cheie = 'g_'+g.split(':')[0]+(tema && g.startsWith('sector') ? '_'+tema : '');
    return `<details class="pfrest pfgrup" style="--k:var(${l[0].s.k})" ${PLAN_DESC(cheie)?'open':''} data-tg="${A('comutaPlan',cheie,'$el')}"><summary><span class="tic">${ic(g==='potrivita'?'bifa':'alerta')}</span><span class="tx"><b>${t}</b><small>${sub}</small></span><span class="rp-sg" aria-hidden="true">›</span></summary>${l.map(x=>rand(x,true)).join('')}</details>`; };
  const potr = grupuri.filter(([g])=>g==='potrivita'), blocate = grupuri.filter(([g])=>g!=='potrivita');
  return `<div class="sec"><h2>Ce acțiuni pot primi bani ${q('portofoliu')}</h2><span class="sub">${propuse} din ${ac.length} în plan</span></div>
    <div class="card"><div class="sub" style="margin-bottom:8px;color:var(--ink2);font-size:var(--t2)">${comun ? `<b class="ink2">${faraPret} ${faraPret===1?'poziție așteaptă':'poziții așteaptă'} prețul de azi.</b> Ultimele prețuri nu sunt din zilele de bursă recente, așa că planul nu le dă bani până la analiza de seară.${propuse?' Restul propunerilor folosesc bugetul rămas și plafoanele.':''}` : propuse?'':'Nicio acțiune nu primește bani acum.'}</div>
    ${potr.map(grup).join('')}${vaz.map(x=>rand(x)).join('')}${blocate.map(grup).join('')}
    ${asteapta.length ? `<details class="pfrest" ${PLAN_DESC('pret')?'open':''} data-tg="${A('comutaPlan','pret','$el')}"><summary><span class="tx"><b>${asteapta.map(x=>esc(x.p.symbol)).join(', ')}</b></span><span class="rp-sg" aria-hidden="true">›</span></summary>${asteapta.map(x=>rand(x)).join('')}</details>` : ''}
    ${rest.length ? `<details class="pfrest" ${PLAN_DESC('rest')?'open':''} data-tg="${A('comutaPlan','rest','$el')}"><summary><span class="tic" style="color:var(--mut)">${ic('lista')}</span><span class="tx"><b>${rest.length} ${rest.length===1?'acțiune':'acțiuni'} fără bani noi acum</b><small>${rest.slice(0,4).map(x=>esc(nume(x.p.symbol))).join(', ')}${rest.length>4?` și încă ${rest.length-4}`:''}</small></span><span class="rp-sg" aria-hidden="true">›</span></summary>${rest.map(x=>rand(x)).join('')}</details>` : ''}</div>`;
}
const PLAN_DESC = k => (S.planDesc||{})[k] ?? false;
function comutaEtfToate(){ S.etfToate = !S.etfToate; save(); vib(); render(); }
function comutaPlan(k, el){ S.planDesc = {...(S.planDesc||{}), [k]: el.open}; save(); }
const VITRINA = 5, UNIV_N = () => (SNAP.candidati||[]).filter(c=>!c.symbol.match(/^(VWCE|EUNL|XDW|SXR8|IS3N|VVSM|DFEN|EUNA)/)).length, UNIV_DATA = () => (SNAP.candidati||[]).map(c=>c.actualizat).filter(Boolean).sort().pop();
function recomandariHTML(pr){
  const al = aleseAcum(), d = decizii(), refuz = Object.keys(d).filter(k=>d[k]?.r==='nu');
  let h = `<div class="sec"><h2>Idei de diversificare ${q('etfrec')}</h2>${refuz.length?`<button class="link" data-c="${A('refuzuri')}">Refuzate (${refuz.length}) ›</button>`:''}</div>`;
  const alNec = al.filter(k=>!SNAP.pozitii.some(p=>p.symbol===k && !p.virtual)); // cele cumpărate apar deja ca poziții
  if (alNec.length) h += `<div class="card grp">${alNec.map(k=>{ const v=SNAP.virtuale?.find(x=>x.symbol===k); return `<div class="it" style="--k:var(--pos)"><span class="ib2">${ic(v&&!v.etf?'stea':'nucleu')}</span><span class="tx"><b>${esc(k)} · ales de tine</b><small>${v?`În planul lunar, cu ținta de ${nf(v.tinta||0,1)}%. Dispare de aici când apare în cont.`:'Îl ai deja în cont.'}</small></span><button class="link" data-c="${A('decideETF',k,'anuleaza')}">Anulează</button></div>`; }).join('')}</div>`;
  if (!planDateComplete()) return h + '<div class="card sub">Ideile noi sunt suspendate până când poți verifica datele portofoliului.</div>';
  if (!M) return h + '<div class="card sub">Ideile reapar după încărcarea motorului de analiză.</div>';
  const rec = recomandari(), ra = recomandariActiuni();
  const du = UNIV_DATA(), zileDu = du ? Math.round((Date.parse(ziBucuresti())-Date.parse(du))/864e5) : null;
  if (zileDu != null && zileDu > 10) h += `<div class="al" style="margin:0 0 12px">Datele ideilor (prețuri, RSI, medii) sunt din ${esc(ziRo(du))}, de acum ${zileDu} zile. Scorurile și „merită acum” pot fi depășite până la următoarea analiză completă.</div>`;
  h += `<details class="dd" ${PLAN_DESC('etf')?'open':''} data-tg="${A('comutaPlan','etf','$el')}"><summary><span class="tic" style="--k:var(--acc)">${ic('nucleu')}</span><span class="tx"><b>ETF-uri</b><small>${rec.length?`${Math.min(rec.length,VITRINA)} ${Math.min(rec.length,VITRINA)===1?'idee':'idei'}${rec.length>VITRINA?`, încă ${rec.length-VITRINA} în rezervă`:''}`:'nimic nou acum'}</small></span><span class="chev">${ic('jos')}</span></summary><div class="ddb">
    ${rec.length ? rec.slice(0, S.etfToate ? rec.length : VITRINA).map(cardRec).join('') : `<div class="sub" style="padding:4px 2px 12px">Ai acoperit deja ideile principale${refuz.length?' sau le-ai refuzat':''}.</div>`}
    ${rec.length > VITRINA ? `<button class="btn ghost" style="margin:4px 0 12px" data-c="${A('comutaEtfToate')}">${S.etfToate ? 'Arată doar primele '+VITRINA : `Arată toate cele ${rec.length} ETF-uri`}</button>` : ''}
    <div class="sub" style="margin:2px 2px 8px">Toate sunt ETF-uri UCITS, listate în Europa. Înainte să cumperi, caută ISIN-ul în Trading 212.</div></div></details>`;
  const scurt = pr.orizontAni < 5;
  h += `<details class="dd" ${PLAN_DESC('act')?'open':''} data-tg="${A('comutaPlan','act','$el')}"><summary><span class="tic" style="--k:var(--s3)">${ic('stea')}</span><span class="tx"><b>Acțiuni pentru diversificare</b><small>${ra.length?`${Math.min(ra.length,VITRINA)} ${Math.min(ra.length,VITRINA)===1?'idee':'idei'}${ra.length>VITRINA?`, încă ${ra.length-VITRINA} în rezervă`:''}`:SNAP.candidati?.length?'nimic nou acum':'apar după următoarea analiză de seară'}</small></span><span class="chev">${ic('jos')}</span></summary><div class="ddb">
    ${scurt?`<div class="al" style="margin:0 0 12px">Ai ${pr.orizontAni} ${pr.orizontAni===1?'an':'ani'} până ai nevoie de bani. Pe un orizont atât de scurt, acțiunile individuale sunt riscante: ETF-ul și titlurile de stat sunt variantele potrivite.</div>`:''}
    ${ra.length ? ra.slice(0,VITRINA).map(cardActiune).join('') : `<div class="sub" style="padding:4px 2px 12px">${SNAP.candidati?.length?'Nicio idee nouă: ai deja câte ceva în fiecare sector din catalog sau le-ai refuzat.':'Datele pentru aceste acțiuni apar după următoarea analiză de seară.'}</div>`}
    <div class="sub" style="margin:2px 2px 8px">Din ${UNIV_N()} companii mari, verificate săptămânal la Trading 212 și eToro${UNIV_DATA()?`, ultima actualizare ${ziRo(UNIV_DATA())}`:''}. Întâi sectoarele care îți lipsesc. Când refuzi una, următoarea îi ia locul. Nu e un sfat de cumpărare: verifică știrile și decide tu.</div></div></details>`;
  return h;
}
function refuzuri(){
  const d = decizii(), r = Object.keys(d).filter(k=>d[k]?.r==='nu');
  openSheet(`${capFoaie('nucleu','Idei refuzate','nu le mai propun până nu le ceri înapoi')}<div class="card grp">${r.map(k=>`<div class="it" style="--k:var(--mut)"><span class="ib2">${ic('nucleu')}</span><span class="tx"><b>${esc(k)}</b><small>refuzat pe ${ziRo(d[k].data)}</small></span><button class="link" data-c="${A('dupaInchidere','decideETF',k,'anuleaza')}">Propune din nou</button></div>`).join('')||'<div class="sub" style="padding:12px">Nimic refuzat.</div>'}</div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`);
}
async function decideETF(k, r){
  if (!V || doarCitire()) return;
  const azi = new Date().toISOString().slice(0,10), v = V.profil || {...profilUser(), alerte: alerte()};
  // v0.76: ideile alese pe care le-ai cumpărat între timp sunt deja poziții reale: le scot din listă (ocupau unul din cele 10 locuri
  // pentru totdeauna, iar după 10 alegeri, a unsprezecea dispărea fără niciun mesaj)
  const reale = new Set(SNAP.pozitii.filter(p=>!p.virtual).map(p=>p.symbol));
  const d = {...(v.decizii||{})}, inainte = (v.alese||[]).join(), al = (v.alese||[]).filter(x=>!reale.has(x));
  if (r === 'da' && !al.includes(k) && al.length >= 10) { toast('Ai deja 10 idei alese, încă necumpărate. Renunță la una ca să alegi alta.'); return; }
  if (r === 'anuleaza') { delete d[k]; const i = al.indexOf(k); if (i >= 0) al.splice(i, 1); }
  else { d[k] = {r, data: azi}; if (r === 'da' && !al.includes(k)) al.push(k); }
  V.profil = {...v, decizii: d, alese: al.slice(0,10)}; syncDetecteaza();
  if (ED) { ED.decizii = d; ED.alese = V.profil.alese; }
  const schimbat = inainte !== V.profil.alese.join(); if (schimbat) V.profil.sincronizat = false;
  await salveazaSeif();
  if (r === 'da') { const e = SNAP.pozitii.find(x=>x.etf); J.unshift({id:Date.now(), data:azi, symbol:k, actiune:'altceva', semnal:'adauga', pret:null, pretETF:e?.ind?.pret??null, nota:`Am decis să investesc în ${k} (recomandarea aplicației).`}); saveJ(); }
  aplicaProfil(); vib(); render();
  toast(r==='da' ? `${k} intră în planul lunar.` : r==='nu' ? `Bine. Nu-ți mai propun ${k}.` : 'Decizia a fost anulată.');
  if (schimbat) await sincronizeazaProfil();
}
// ===== Țintele individuale și alocarea portofoliului =====
function tinteFoaie(){
  if (!M || !V || ED || doarCitire()) return;
  const pr = P(), act = [...SNAP.pozitii, ...(SNAP.virtuale||[])].filter(p=>!p.etf).sort((a,b)=>a.symbol.localeCompare(b.symbol));
  if (!act.length) return;
  openSheet(`<h2>Ținte proprii</h2>
    <p class="sub">Din portofoliu, ${pr.tintaETF}% merg la ținta ETF și ${100-pr.tintaETF}% la acțiuni. Maxim ${pr.maxActiune}% pe acțiune.</p>
    <form class="tinte-editor" aria-label="Ținte proprii" data-tinte-editor data-sub="${A('salveazaTinte','$ev','$el')}">
      <div class="tinte-prev" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="tinte-leg sub"><span>ETF <b data-tinte-etf></b></span><span>Proprii <b data-tinte-manual></b></span><span>Automate <b data-tinte-auto></b></span><span data-tinte-libere hidden>Libere <b></b></span></div>
      <p class="sub">Lasă câmpul gol pentru calcul automat. La 0%, Planul exclude acțiunea de la cumpărări.</p>
      ${act.map(p=>`<div class="tinte-rand">
        <div><b>${esc(p.symbol)}</b><small class="sub">Acum ${nf(p.pondere||0,1)}% · <span data-tinta-efectiva></span></small></div>
        <label><input type="text" inputmode="decimal" autocomplete="off" placeholder="Auto" value="${Object.hasOwn(pr.tinteProprii||{},p.symbol)?esc(String(pr.tinteProprii[p.symbol]).replace('.',',')):''}" aria-label="Ținta pentru ${esc(p.symbol)}, în procente" data-tinta="${esc(p.symbol)}" data-in="${A('tinteLive','$el')}"><span aria-hidden="true">%</span></label>
        <button type="button" class="link" data-c="${A('tintaAuto','$el')}" aria-label="Revino la automat pentru ${esc(p.symbol)}">Automat</button>
      </div>`).join('')}
      <div class="tinte-final">
        <p class="sub tinte-eroare" role="status" data-tinte-eroare hidden></p>
        <div class="tinte-actiuni"><button class="btn ghost" type="button" data-c="${A('closeSheet')}">Renunță</button><button class="btn" type="submit">Salvează țintele</button></div>
      </div>
    </form>`, {plin:true});
  const f = document.querySelector('.sheet.on [data-tinte-editor]');
  if (f) actualizeazaTinte(f);
}
function actualizeazaTinte(f){
  const pr = P(), list = [...SNAP.pozitii, ...(SNAP.virtuale||[])], act = list.filter(p=>!p.etf);
  const proprii = M.curataTinteProprii(profilUser().tinteProprii);
  let campGresit = false;
  const campuri = [...f.querySelectorAll('[data-tinta]')];
  for (const input of campuri) {
    const text = input.value.trim(), k = input.dataset.tinta, pct = Number(text.replace(',','.'));
    const formatBun = /^\d{1,3}(?:[.,]\d)?$/.test(text) && pct <= 100;
    const incorect = !!text && (!formatBun || (pct > pr.maxActiune && pct !== proprii[k]));
    input.setAttribute('aria-invalid', String(incorect));
    if (incorect) campGresit = true;
    if (formatBun) proprii[k] = pct;
    else if (!text) delete proprii[k];
    input.closest('.tinte-rand').querySelector('button').disabled = !text;
  }
  const suma = act.reduce((a,p)=>a+Math.round(Math.min(pr.maxActiune,proprii[p.symbol]??0)*10),0);
  const eroare = campGresit ? `Introdu o țintă între 0 și ${pr.maxActiune}%, cu cel mult o zecimală.`
    : suma > (100-pr.tintaETF)*10 ? `Țintele proprii însumează ${nf(suma/10,1)}%. Partea disponibilă pentru acțiuni este ${100-pr.tintaETF}%.` : '';
  const mesaj = f.querySelector('[data-tinte-eroare]');
  mesaj.hidden = !eroare; mesaj.textContent = eroare;
  f.querySelector('[type=submit]').disabled = !!eroare || !!f.dataset.salvare;
  const efective = M.tinte(list,pr,proprii);
  let manual = 0, auto = 0;
  for (const p of act) {
    if (Object.hasOwn(proprii,p.symbol)) manual += efective[p.symbol];
    else auto += efective[p.symbol];
  }
  for (const input of campuri) {
    const k = input.dataset.tinta, fix = Object.hasOwn(proprii,k), pct = efective[k];
    input.closest('.tinte-rand').querySelector('[data-tinta-efectiva]').textContent = pct == null ? 'Poziția nu mai este în plan'
      : `${fix?'Țintă aplicată':'Automat'} ${nf(pct,1)}%`;
  }
  const liber = Math.max(0,100-pr.tintaETF-manual-auto);
  f.querySelectorAll('.tinte-prev i').forEach((el,i)=>el.style.flexBasis = [pr.tintaETF,manual,auto][i]+'%');
  f.querySelector('[data-tinte-etf]').textContent = pr.tintaETF+'%';
  f.querySelector('[data-tinte-manual]').textContent = nf(manual,1)+'%';
  f.querySelector('[data-tinte-auto]').textContent = nf(auto,1)+'%';
  const libere = f.querySelector('[data-tinte-libere]');
  libere.hidden = liber < .05; libere.querySelector('b').textContent = nf(liber,1)+'%';
  return eroare ? null : M.curataTinteProprii(proprii);
}
function tinteLive(el){ actualizeazaTinte(el.form); }
function tintaAuto(el){
  const input = el.closest('.tinte-rand').querySelector('input');
  input.value = ''; input.focus(); actualizeazaTinte(el.form);
}
async function salveazaTinte(ev, f){
  ev.preventDefault();
  if (!V || ED || f.dataset.salvare || doarCitire()) return;
  const tinteProprii = actualizeazaTinte(f);
  if (!tinteProprii) return;
  const sesiune = V, vechi = sesiune.profil, nou = {...profilUser(), tinteProprii, alerte:alerte(), sincronizat:false};
  f.dataset.salvare = '1';
  f.querySelector('[type=submit]').disabled = true;
  sesiune.profil = nou;
  try { await salveazaSeif(); }
  catch {
    if (sesiune.profil === nou) sesiune.profil = vechi;
    delete f.dataset.salvare;
    f.querySelector('[type=submit]').disabled = false;
    toast('Țintele nu s-au putut salva. Încearcă din nou.');
    return;
  }
  if (V !== sesiune || sesiune.profil !== nou) return;
  syncDetecteaza(); if (f.closest('.sheet.on')) closeSheet();
  aplicaProfil(); vib(); render(); $('tinte-deschide')?.focus({preventScroll:true});
  toast('Ținte aplicate în Plan.');
  await sincronizeazaProfil();
}

// Alocarea: două inele (acum și ținta), pe ETF și sectoare.
// Ținta pe sector = suma țintelor pozițiilor din sector (inclusiv ETF-urile alese, încă necumpărate).
function alocareDate(pr){
  const list = [...SNAP.pozitii, ...(SNAP.virtuale||[])], t = M ? M.tinte(list, pr) : Object.fromEntries(list.map(p=>[p.symbol,p.tinta||0]));
  const teme = {}; for (const p of list) { const k = p.etf ? 'ETF' : p.tema; (teme[k] ||= {acum:0, tinta:0, n:k==='ETF'?'ETF global':p.tema}); teme[k].acum += p.pondere||0; teme[k].tinta += t[p.symbol]||0; }
  if (!teme.ETF) teme.ETF = {acum:0,tinta:pr.tintaETF,n:'ETF-uri (fără instrument selectat)'};
  const rezervat = Math.max(0,100-Object.values(teme).reduce((a,v)=>a+v.tinta,0));
  teme.neatribuita = {acum:0,tinta:rezervat,n:'Pondere țintă liberă'};
  const ord = Object.entries(teme).sort((a,b)=>(b[0]==='ETF')-(a[0]==='ETF') || (a[0]==='neatribuita')-(b[0]==='neatribuita') || b[1].acum-a[1].acum);
  return ord.map(([k,v],i)=>({k,...v,c:k==='ETF'?'--acc':k==='neatribuita'?'--line':['--s2','--s3','--s4','--s5','--reechilibreaza','--opor','--asteapta'][(i-1)%7]}));
}
const alocareVizibila = x => x.k!=='neatribuita' || x.tinta>=0.05;
const textTintaLibera = 'Procent rămas din ținta de 100%, după ținta ETF și plafoanele pe poziții. Bugetul lunar se calculează separat.';
// v0.71: alocarea ca bare, una pe rând: bara plină = acum, linia verticală = ținta, zona hașurată = peste plafonul pe sector.
// Ce trece de plafon se vede în roșu. Aceeași scară pentru toate rândurile, ca lungimile să se poată compara.
const scaraAlocare = (b, pr) => Math.min(100, Math.ceil((Math.max(...b.map(x=>Math.max(x.acum, x.tinta)), pr.maxTema) + 5) / 10) * 10);
function bareAlocare(b, pr){
  const sc = scaraAlocare(b, pr), P = v => `${Math.max(0, Math.min(100, v / sc * 100)).toFixed(2)}%`;
  return b.map(x => { const sector = x.k !== 'ETF' && x.k !== 'neatribuita', peste = sector ? Math.max(0, x.acum - pr.maxTema) : 0, baza = x.acum - peste;
    return `<div class="alr${peste ? ' peste' : ''}" data-k="${esc(x.k)}" ${alocareVizibila(x)?'':'hidden'}>
      <div class="alr-cap"><span><i style="background:var(${x.c})"></i>${esc(x.n)}</span><b class="num"><span class="mut">${nf(x.acum,1)}%</span> → <span class="alt">${nf(x.tinta,1)}%</span></b></div>
      <div class="alr-bara" role="img" aria-label="${esc(x.n)}: acum ${nf(x.acum,1)}%, ținta ${nf(x.tinta,1)}%${sector?`, plafonul ${pr.maxTema}%`:''}${peste?`, cu ${nf(peste,1)} puncte peste plafon`:''}">
        ${sector ? `<span class="alr-plafon" style="left:${P(pr.maxTema)}"></span>` : ''}
        <span class="alr-acum" style="width:${P(baza)};background:var(${x.c})"></span>${peste ? `<span class="alr-exces" style="left:${P(baza)};width:${P(peste)}"></span>` : ''}
        <span class="alr-tinta" style="left:${P(x.tinta)}"></span></div></div>`; }).join('') +
    `<div class="alr-scara num" aria-hidden="true"><span>0%</span><span>${sc/2}%</span><span>${sc}%</span></div>`;
}
function alocareHTML(pr, s){
  const b = alocareDate(pr), et = b.find(x=>x.k==='ETF'), etf = SNAP.pozitii.filter(p=>p.etf).reduce((a,p)=>a+p.valueRON,0);
  const luni = M ? M.luniPanaLaTinta(etf, SNAP.totalRON, pr, s) : null;
  return `<div class="card aloc">
    <div class="alr-sus"><b class="num" id="alC">${nf(et?.acum||0,0)}%</b><span id="alT">în ETF · ținta ${pr.tintaETF}%</span></div>
    <div class="alr-lista" id="alBare">${bareAlocare(b, pr)}</div>
    <div class="alr-leg"><span><i class="alr-li acum"></i>acum</span><span><i class="alr-li tinta"></i>ținta</span><span><i class="alr-li plafon"></i>peste plafonul de ${pr.maxTema}% pe sector</span></div>
    <div class="sub" id="alLibera" style="margin-top:8px" ${b.some(x=>x.k==='neatribuita' && alocareVizibila(x))?'':'hidden'}>${textTintaLibera}</div>
    <div class="row" style="margin-top:12px"><span class="sub" id="alL">${luni==null?`Ținta de ${pr.tintaETF}% se atinge doar vânzând acțiuni.`:luni?`La ${s} ${de(s)}lei pe lună, toți în ETF: <b class="ink2">~${luni} ${de(luni)}${luni===1?'lună':'luni'}</b> până la ținta ETF.`:'ETF-ul e la țintă: planul poate aloca bani în funcție de celelalte ținte.'}</span></div>
    <div class="sub" style="margin-top:4px;font-size:var(--t1)">Trage glisoarele de mai sus și vezi cum se mută țintele.</div></div>`;
}
// După randare: arcele pornesc din poziția veche și alunecă în cea nouă.
function animaAlocare(){} // v0.71: barele de alocare cresc din CSS (respectă mișcarea redusă)
// În timp ce tragi glisorul țintei ETF: doar inelul exterior și cifrele, fără să refacă pagina.
function alocareLive(v){
  if (!M || !$('alBare')) return;
  const u = {...(ED||profilUser()), tintaETF:+v}, pr = M.derivaProfil(u,ziBucuresti()), b = alocareDate(pr);
  $('alBare').innerHTML = bareAlocare(b, pr); $('alBare').classList.add('viu');
  $('alLibera').hidden = !b.some(x=>x.k==='neatribuita' && alocareVizibila(x));
  $('alT').textContent = `în ETF · ținta ${pr.tintaETF}%`;
  const etf = SNAP.pozitii.filter(p=>p.etf).reduce((a,p)=>a+p.valueRON,0), s = pr.contributieTipica, luni = M.luniPanaLaTinta(etf, SNAP.totalRON, pr, s);
  $('alL').innerHTML = luni==null?`Ținta de ${pr.tintaETF}% se atinge doar vânzând acțiuni.`:luni?`La ${s} ${de(s)}lei pe lună, toți în ETF: <b class="ink2">~${luni} ${de(luni)}${luni===1?'lună':'luni'}</b> până la ținta ETF.`:'ETF-ul e la țintă: banii noi se împart după ținte.';
}
// ===== v0.82: „Pensia mea” =====
// Ținta e un venit lunar în banii de azi. Calculul: ce ai acum + suma lunară (crescută în fiecare an), la un randament presupus,
// împărțit la inflația presupusă; la pensie scoți 4% pe an. Ipotezele stau în motor (config.js, PENSIE) și sunt scrise în foaie.
const PENSIE0 = { tinta:3000, crestere:3, suma:375, ani:26 }, PRATE = [['jos',4],['mediu',6],['sus',8]], PINF = 3;
const plei = (x, z=10) => S.privat ? '•••' : nf(Math.round(x/z)*z,0);
function pensieDate(){
  const pr = P(); if (!M?.planPensie || !pr.pensie || !(SNAP?.totalRON>=0)) return null;
  const b = { total:SNAP.totalRON, suma:pr.contributieTipica, ani:pr.orizontAni, tinta:pr.pensie.tinta, crestere:pr.pensie.crestere };
  const r = Object.fromEntries(PRATE.map(([k,rata])=>[k,M.planPensie({...b,rata})]));
  return r.mediu ? { ...b, r, an:pr.anTinta, plus:M.planPensie({...b,rata:6,suma:b.suma+100}).venit-r.mediu.venit } : null;
}
// v0.85: drumul spre țintă, ca o călătorie: de la „azi” (stânga) la planeta-țintă (dreapta), pe un arc de cerc. Nava stă la procentul
// din țintă la care ajungi la 6% pe an; dunga lată din jurul ei e intervalul 4–8%. Fără animații care rulează la nesfârșit.
const ORB = (() => { const x0=30,y0=100,x1=286,y1=44,R=210, mx=(x0+x1)/2,my=(y0+y1)/2,dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy),h=Math.sqrt(R*R-L*L/4);
  const cx=mx-dy/L*h, cy=my+dx/L*h, a0=Math.atan2(y0-cy,x0-cx), a1=Math.atan2(y1-cy,x1-cx);
  return { d:`M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}`, la:t => { const u=a0+(a1-a0)*t; return [cx+R*Math.cos(u), cy+R*Math.sin(u), u*180/Math.PI+90]; } }; })();
const orbT = pct => Math.min(1, Math.max(0, (pct||0)/100));
function navaPune(el, j, m, s){
  const [x,y,g] = ORB.la(.05+m*.86); // nava pornește de lângă „azi” și se oprește înaintea planetei, ca să nu se suprapună cu ele
  const p = t => (.05+t*.86)*100;
  el.querySelector('.o-urma')?.setAttribute('stroke-dasharray', `${p(m).toFixed(2)} 200`);
  const b = el.querySelector('.o-banda'); if (b) { b.setAttribute('stroke-dasharray', `${Math.max(.01,p(s)-p(j)).toFixed(2)} 200`); b.setAttribute('stroke-dashoffset', (-p(j)).toFixed(2)); }
  el.querySelector('.o-nava')?.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${g.toFixed(2)})`);
  el.classList.toggle('ajuns', m >= 1); el._o = [j,m,s];
}
function navaMuta(el, tinta, dur){
  const din = el._o || [0,0,0]; cancelAnimationFrame(el._r);
  if (miscareRedusa() || S.fx==='redus' || !dur) return navaPune(el, ...tinta);
  const t0 = performance.now(), pas = now => { if (!el.isConnected) return; const k = Math.min(1,(now-t0)/dur), e = 1-Math.pow(1-k,3); navaPune(el, ...tinta.map((x,i)=>din[i]+(x-din[i])*e)); if (k<1) el._r = requestAnimationFrame(pas); };
  el._r = requestAnimationFrame(pas);
}
function orbitaHTML(d){
  const v = ['jos','mediu','sus'].map(k=>orbT(d.r[k].pct)), pct = Math.min(999,d.r.mediu.pct);
  return `<span class="orbita"><svg viewBox="0 0 320 124" role="img" aria-label="${nf(pct,0)}% din drumul spre țintă" data-orb="${v.map(x=>x.toFixed(4)).join(',')}">
    <defs><linearGradient id="orbG" x1="0" x2="1"><stop offset="0" stop-color="#8f86ff"/><stop offset=".6" stop-color="#7fb4ff"/><stop offset="1" stop-color="#7fe0c6"/></linearGradient><radialGradient id="orbP" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff0cf"/><stop offset=".5" stop-color="#e9b565"/><stop offset="1" stop-color="#8a5422"/></radialGradient><radialGradient id="orbA" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d6d2ff"/><stop offset=".55" stop-color="#7a6ff0"/><stop offset="1" stop-color="#2c2570"/></radialGradient></defs>
    <g fill="#fff">${[[58,22,.9],[96,46,.6],[141,14,1],[176,64,.6],[212,18,.7],[248,82,.9],[120,92,.6],[304,14,.8],[196,104,.7],[22,48,.6]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" opacity=".55"/>`).join('')}</g>
    <path d="${ORB.d}" pathLength="100" class="o-drum"/><path d="${ORB.d}" pathLength="100" class="o-banda"/><path d="${ORB.d}" pathLength="100" class="o-urma" stroke="url(#orbG)"/>
    <circle cx="30" cy="100" r="9" fill="url(#orbA)"/><g class="o-tinta"><circle cx="286" cy="44" r="22" class="o-halou"/><circle cx="286" cy="44" r="13" fill="url(#orbP)"/><ellipse cx="286" cy="44" rx="21" ry="5.5" transform="rotate(-18 286 44)"/></g>
    <g class="o-nava"><circle r="10" class="o-lum"/><path d="M9 0L-6 -5.5L-3 0L-6 5.5Z"/></g></svg>
    <span class="orb-et num"><span>azi</span><span>ținta: ${plei(d.tinta)} lei</span></span></span>`;
}
// montarea: prima dată nava pornește de la „azi” când scena ajunge pe ecran; la redesenări stă direct la locul ei
let ORB_VAZUT = false, ORB_OBS = null;
function montaOrbite(root=document){
  for (const el of root.querySelectorAll('svg[data-orb]')) { if (el._o) continue; const t = el.dataset.orb.split(',').map(Number), foaie = !!el.closest('.sheet');
    if ((ORB_VAZUT && !foaie) || miscareRedusa() || S.fx==='redus' || !window.IntersectionObserver) { navaPune(el, ...t); continue; }
    navaPune(el,0,0,0); ORB_OBS ??= new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { ORB_OBS.unobserve(x.target); ORB_VAZUT = true; navaMuta(x.target, x.target.dataset.orb.split(',').map(Number), 1100); } }, {threshold:.6});
    ORB_OBS.observe(el); }
}
function pensieCard(){
  const poate = V && !ePCcitire() && !doarCitire(), d = pensieDate();
  if (!d) { if (!poate || !M?.planPensie || P().pensie) return '';
    const pr = P(), an = anAzi()+PENSIE0.ani;
    return `<div class="card pens82 gol"><h2>Pensia mea</h2><p class="sub">Un plan cu o țintă clară: <b class="ink2">${plei(PENSIE0.tinta)} de lei pe lună</b> la pensie, în banii de azi.</p>
      <div class="kv num"><span>Pui pe lună</span><span>${S.privat?'•••':PENSIE0.suma} lei${pr.contributieTipica!==PENSIE0.suma?` <small class="sub">(acum ${S.privat?'•••':pr.contributieTipica})</small>`:''}</span><span>Crești suma pe an</span><span>${PENSIE0.crestere}%, cât inflația</span><span>Până în</span><span>${an}${pr.anTinta!==an?` <small class="sub">(acum ${pr.anTinta})</small>`:''}</span></div>
      <div class="acts"><button class="btn sm" data-c="${A('pensiePorneste')}">Pornește planul</button><button class="btn ghost sm" data-c="${A('pensieAjusteaza')}">Schimbă cifrele</button></div></div>`; }
  const m = d.r.mediu, gata = m.pct >= 100;
  return `<button class="card pens82" data-c="${A('pensieFoaie')}"><span class="row"><b class="t">Pensia mea</b><span class="sub num">până în ${d.an}</span></span>
    <span class="lbl">Spre asta mergi, în banii de azi</span><span class="hero num">≈ ${plei(m.venit)}<small>lei pe lună</small></span>
    ${orbitaHTML(d)}
    <span class="sub num">${gata?'Ești pe drum spre ținta':`${nf(m.pct,0)}% din ținta`} de ${plei(d.tinta)} lei. Între ${plei(d.r.jos.venit)} și ${plei(d.r.sus.venit)}, după cum merge piața.</span><span class="sub pmai">Ce mă apropie de țintă ›</span></button>`;
}
// ritmul tău real: media banilor noi pe lună, pe ultimele 12 luni (toate conturile); fără extrasul eToro, doar Trading 212 pe 3 luni
function ritmReal(){
  const n = baniNoi(); if (n && M?.luniRitm) { const l = M.luniRitm(LUNA()), prima = Object.keys(n).sort()[0]; if (prima && prima <= l[0]) return { lei: l.reduce((s,k)=>s+(n[k]||0),0)/12, luni:12, unde:'în toate conturile' }; }
  const l = SNAP?.depuneri?.t212; if (!l?.complet || !l.lista?.length) return null;
  const de = new Date(Date.parse(ziBucuresti())-91*864e5).toISOString().slice(0,10); if (l.lista[0].data > de) return null;
  return { lei: l.lista.filter(x=>x.data>de).reduce((a,x)=>a+x.lei,0)/3, luni:3, unde:'la Trading 212' };
}
function pensieFoaie(){
  const d = pensieDate(); if (!d) return; const m = d.r.mediu, dep = ritmReal(), it = (t,x) => `<div class="it" style="--k:var(--acc)"><span class="tx"><b>${t}</b><small>${x}</small></span></div>`;
  const g = m.crestereNecesara;
  PSIM = { d, suma:d.suma };
  const pas = 25, min = d.suma%pas || pas, max = Math.max(min+pas*4, Math.min(100000, Math.max(d.suma*3, Math.ceil(m.sumaNecesara*1.15)))), poate = !(ePCcitire()||doarCitire());
  openSheet(`${capFoaie('tinta','Pensia mea',`${d.ani} ${de(d.ani)}${d.ani===1?'an':'ani'}, până în ${d.an}`)}
    <div class="card psim"><div class="lbl" id="ps-et">Spre asta mergi, în banii de azi</div><div class="hero num" style="font-size:var(--t5);margin:4px 0 0">≈ <span id="ps-venit">${plei(m.venit)}</span><small>lei pe lună</small></div>
      ${orbitaHTML(d)}
      ${S.privat?'<div class="sub">Arată sumele ca să folosești cursorul.</div>':`<div class="row" style="margin-top:12px"><label class="lbl" for="ps-r">Pui pe lună</label><b class="num" id="ps-suma" aria-live="off">${nf(d.suma,0)} lei</b></div>
      <input id="ps-r" type="range" min="${min}" max="${max}" step="${pas}" value="${d.suma}" aria-valuetext="${nf(d.suma,0)} lei pe lună" data-in="${A('pensieMuta','$val')}">
      <div class="ps-ch"><button class="btn ghost sm" data-c="${A('pensieSari',d.suma+100)}">+100</button>${m.pct<100?`<button class="btn ghost sm" data-c="${A('pensieSari',Math.ceil(m.sumaNecesara))}">Cât cere ținta</button>`:''}<button class="btn ghost sm" id="ps-inapoi" data-c="${A('pensieSari',d.suma)}" style="visibility:hidden">Înapoi</button></div>`}
      <div class="sub num ps-dif" id="ps-dif" aria-live="polite">${pensieDif(d,d.suma,m)}</div>
      ${poate&&!S.privat?`<button class="btn sm" id="ps-pune" data-c="${A('pensieInPlan')}" hidden>Pune suma în plan</button>`:''}</div>
    <div class="lbl" style="margin:16px 0 8px">După cum merge piața</div>
    <div class="kv num">${PRATE.map(([k,r])=>`<span>La ${r}% pe an</span><span id="ps-${k}"><b>${plei(d.r[k].venit)} lei pe lună</b> · capital ${plei(d.r[k].capital,1000)}</span>`).join('')}</div>
    <div class="sub num" style="margin-top:8px">Ținta de ${plei(d.tinta)} lei pe lună cere un capital de ${plei(m.capitalTinta,1000)} lei. Ai ${plei(d.total,100)} acum. Suma lunară crește cu ${d.crestere}% pe an.</div>
    <div class="lbl" style="margin:16px 0 8px">${m.pct>=100?'':'Alte căi spre țintă (la 6% pe an)'}</div><div class="card grp" ${m.pct>=100?'hidden':''}>
      ${m.pct<100?it(`${plei(m.sumaNecesara)} lei pe lună, de acum`,`atinge ținta, dacă îi crești cu ${d.crestere}% pe an`):''}
      ${m.pct<100?it(g!=null?`Suma crescută cu ${nf(g,0)}% pe an`:'Doar creșterea sumei nu ajunge',g!=null?`atinge ținta pornind de la ${S.privat?'•••':nf(d.suma,0)} lei. ${g>10?'E mult pentru atâția ani: mai realist e să crești suma de câteva ori, când îți crește venitul.':''}`:'nici cu 20% pe an'):''}
      ${m.pct<100&&m.aniNecesari&&m.aniNecesari<=50?it(`${m.aniNecesari} de ani în loc de ${d.ani}`,'dacă nu schimbi nimic altceva'):''}</div>
    ${dep&&dep.lei>0?`<div class="al ps-real num" style="margin-top:12px">Ritmul tău real, din ultimele ${dep.luni} luni: <b>${plei(dep.lei,5)} lei noi pe lună</b> ${dep.unde}, ${dep.lei>=d.suma*.97?'cât planul sau peste.':`față de ${S.privat?'•••':nf(d.suma,0)} în plan. Dacă rămâne așa, ajungi la cam ${plei(M.planPensie({total:d.total,suma:dep.lei,ani:d.ani,tinta:d.tinta,crestere:d.crestere,rata:6}).venit)} lei pe lună, nu ${plei(m.venit)}.`}</div>`:''}
    <div class="sub" style="margin-top:12px;line-height:1.55">Simulare, nu promisiune. Presupune inflație de ${PINF}% pe an și că la pensie scoți 4% din capital pe an (regulă din istoricul american). Dacă inflația e mai mare, venitul real scade. Impozitele nu sunt incluse. Nu e consultanță financiară.</div>
    <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">${ePCcitire()||doarCitire()?'':`<button class="btn sm" style="margin:0" data-c="${A('pensieAjusteaza')}">Schimbă cifrele</button>`}<button class="btn ghost sm" style="margin:0" data-c="${A('closeSheet')}">Închide</button></div>`);
}
// Cursorul din foaie: recalculează pe loc, fără să atingă planul salvat
let PSIM = null;
function pensieDif(d, suma, m){
  const x = suma-d.suma, b = d.r.mediu.venit;
  if (!x) return `+100 de lei pe lună adaugă cam ${plei(d.plus)} lei la venitul lunar de la pensie.`;
  return `Cu ${S.privat?'•••':nf(Math.abs(x),0)} lei ${x>0?'mai mult':'mai puțin'} pe lună ai cam <b class="${x>0?'up':'down'}">${plei(Math.abs(m.venit-b))} lei ${x>0?'în plus':'în minus'}</b> în fiecare lună de pensie: ${nf(Math.min(999,m.pct),0)}% din țintă.`;
}
function pensieMuta(v){
  const d = PSIM?.d, svg = $('ps-r') && document.querySelector('.psim svg[data-orb]'); if (!d || !svg || S.privat) return;
  v = Math.min(Math.max(Math.round(+v||0),1),100000); PSIM.suma = v;
  const r = Object.fromEntries(PRATE.map(([k,rata])=>[k,M.planPensie({total:d.total,suma:v,ani:d.ani,tinta:d.tinta,crestere:d.crestere,rata})])), m = r.mediu;
  $('ps-venit').textContent = plei(m.venit); $('ps-suma').textContent = nf(v,0)+' lei'; $('ps-r').setAttribute('aria-valuetext', nf(v,0)+' lei pe lună');
  $('ps-dif').innerHTML = pensieDif(d, v, m); $('ps-et').textContent = v===d.suma ? 'Spre asta mergi, în banii de azi' : 'Aici ai ajunge, în banii de azi';
  for (const [k] of PRATE) $('ps-'+k).innerHTML = `<b>${plei(r[k].venit)} lei pe lună</b> · capital ${plei(r[k].capital,1000)}`;
  $('ps-inapoi').style.visibility = v===d.suma ? 'hidden' : ''; const p = $('ps-pune'); if (p) { p.hidden = v===d.suma; p.textContent = `Pune ${nf(v,0)} lei în plan`; }
  svg.setAttribute('aria-label', `${nf(Math.min(999,m.pct),0)}% din drumul spre țintă`);
  const ajuns = m.pct>=99.95; if (ajuns && !PSIM.ajuns) vib(); PSIM.ajuns = ajuns;
  navaMuta(svg, [r.jos.pct,ajuns?100:m.pct,r.sus.pct].map(orbT), 180);
}
function pensieSari(v){ const i = $('ps-r'); if (!i) return; vib(); i.value = v; pensieMuta(v); }
function pensieInPlan(){ const v = PSIM?.suma; if (!v || ePCcitire() || doarCitire()) return; pensieAjusteaza(v); }
async function pensiePorneste(){
  if (!V || ePCcitire() || doarCitire()) return;
  V.profil = { ...profilUser(), suma:PENSIE0.suma, anTinta:anAzi()+PENSIE0.ani, pensie:{ tinta:PENSIE0.tinta, crestere:PENSIE0.crestere }, alerte:alerte(), sincronizat:false };
  ED = null; syncDetecteaza(); await salveazaSeif(); aplicaProfil(); vib(); render(); await sincronizeazaProfil();
}
function pensieAjusteaza(suma){
  const u = profilUser(); if (document.querySelector('.sheet.on')) closeSheet();
  ED = { ...u, ...(u.pensie ? {} : { suma:PENSIE0.suma, anTinta:anAzi()+PENSIE0.ani }), pensie: u.pensie || { tinta:PENSIE0.tinta, crestere:PENSIE0.crestere } };
  if (+suma>0) ED.suma = Math.min(Math.max(Math.round(+suma),10),100000);
  aplicaProfil(); go('plan'); setTimeout(()=>$(+suma>0?'psuma':'ptinta')?.scrollIntoView({block:'center',behavior:miscareRedusa()?'auto':'smooth'}), 420);
}
function pensieEditor(e){
  const p = e.pensie; if (!p) return `<div class="row" style="margin-top:20px"><span class="lbl">Ținta la pensie</span><button class="link" data-c="${A('setPensie','tinta',PENSIE0.tinta)}">Adaugă o țintă</button></div>`;
  return `<div class="row" style="margin-top:20px"><label class="lbl" for="ptinta">Venitul dorit la pensie, pe lună, în banii de azi</label></div>
    <div class="stepper" style="margin-top:8px"><input id="ptinta" type="number" inputmode="numeric" min="100" step="100" value="${esc(p.tinta)}" data-ch="${A('setPensie','tinta','$val')}"><span class="sub" style="font-size:var(--t3)">lei</span></div>
    <div class="row" style="margin-top:16px"><span class="lbl">Cu cât crești suma în fiecare an</span></div>
    <div class="seg" role="group" aria-label="Creșterea anuală a sumei" style="margin-top:8px">${[0,3,5,8,10].map(v=>`<button class="num ${+p.crestere===v?'on':''}" aria-pressed="${+p.crestere===v}" data-c="${A('setPensie','crestere',v)}">${v}%</button>`).join('')}</div>
    <div class="sub">3% ține pasul cu inflația presupusă. Suma din plan nu se schimbă singură: o mărești tu, o dată pe an.</div>`;
}
function setPensie(k, v){ if (!['tinta','crestere'].includes(k)) return; const u = ED||profilUser(), p = { tinta:PENSIE0.tinta, crestere:PENSIE0.crestere, ...(u.pensie||{}) };
  p[k] = k==='tinta' ? Math.min(Math.max(Math.round(+v||0),100),100000) : Math.min(Math.max(Math.round(+v||0),0),20); editeaza({pensie:p}); }
// Reperul (cu ce te compari) și fondul de bază (unde merg banii noi din partea de ETF)
const FONDURI = { VWCE:['FTSE All-World','toată lumea, inclusiv piețe emergente'], EUNL:['MSCI World, iShares','țări dezvoltate, fără piețe emergente'], XDWD:['MSCI World, Xtrackers','țări dezvoltate, cost puțin mai mic'], SXR8:['S&P 500','doar cele mai mari companii din SUA'] };
function fonduriEditor(e){
  const rand = (camp, titlu, expl) => { const v = FONDURI[e[camp]] ? e[camp] : 'VWCE'; return `<div class="row" style="margin-top:20px"><span class="lbl">${titlu}</span></div>
    <div class="seg" role="group" aria-label="${titlu}" style="margin-top:8px">${Object.keys(FONDURI).map(k=>`<button class="${v===k?'on':''}" aria-pressed="${v===k}" data-c="${A('setFond',camp,k)}">${k}</button>`).join('')}</div><div class="sub"><b class="ink2">${FONDURI[v][0]}</b>: ${FONDURI[v][1]}. ${expl}</div>`; };
  const schimbat = (FONDURI[e.reper]?e.reper:'VWCE') !== RP();
  return rand('etfBaza','Fondul de bază','Aici merg banii noi din partea de ETF. Un fond global pe care îl ai deja rămâne cât e, fără să-l vinzi.')
    + rand('reper','Reperul de comparație','Cu el se compară rezultatele și semnalele.') + (schimbat?'<div class="al" style="margin:8px 0 0">Comparațiile cu noul reper apar după următoarea analiză completă.</div>':'');
}
function setFond(camp, k){ if (['etfBaza','reper'].includes(camp) && FONDURI[k]) editeaza({[camp]:k}); }
function fonduriSetari(){ go('plan'); setTimeout(profDeschide, 420); }
// Rândurile din „Ce fac acum”: cumpărarea lunii, ce nu mai cumpăr, banii neinvestiți, piața. O idee pe rând.
function lunaRanduri(cuCumparari, C='toate'){
  const pr = P(), {ramas, complet, ramasSuma} = progresPlanLunar(), r = [];
  if (cuCumparari) r.push(['bifa','--pos', 'Cumpără', complet||lunaBifata(LUNA())||lunaAcoperita() ? 'ai investit deja luna asta.' : ramas.length ? ramas.map(l=>`<b>${nume(l.symbol)}</b> ${S.privat?'•••':nf(l.suma,0)} lei`).join(', ')+'.' : ramasSuma===null ? 'confirmă întâi cumpărările lunii, în Plan.' : 'nimic potrivit pentru banii rămași.']);
  const mari = SNAP.pozitii.filter(p=>!p.etf && !p.virtual && p.pondere>=pr.maxActiune).sort((a,b)=>b.pondere-a.pondere);
  if (mari.length) r.push(['alerta','--warn','Nu mai cumpăra', `${mari.slice(0,4).map(p=>`<b>${nume(p.symbol)}</b> ${nf(p.pondere,0)}%`).join(', ')}${mari.length>4?` și încă ${mari.length-4}`:''}. Plafonul e ${pr.maxActiune}%.`]);
  if (SNAP.cashNeinvestit?.lei >= 20 && C!=='eToro') r.push(['portofel','--acc2','Bani neinvestiți', `${S.privat?'•••':nf(SNAP.cashNeinvestit.lei)} lei în ${esc(SNAP.cashNeinvestit.broker)}.`]);
  const x = SNAP.scadere;
  if (x?.nivel) r.push(['stea','--opor','Piața e în scădere', `${esc(x.reper)} e cu ${nf(x.jos,0)}% sub maxim. Continuă planul. Un extra, doar din bani liberi: poate scădea și mai mult.`]);
  else if (x) r.push(['puls','--acc','Piața', x.jos<1?`${esc(x.reper)} e aproape de maxim. Mergi pe plan.`:`${esc(x.reper)} e cu ${nf(x.jos,0)}% sub maxim. Mergi pe plan.`]);
  return r.length ? `<div class="luna82r">${r.map(([i,c,t,h])=>`<div style="--k:var(${c})"><span class="tic">${ic(i)}</span><p><b class="l82">${t}:</b> ${h}</p></div>`).join('')}</div>` : '';
}
// Cât ar putea valora portofoliul la orizont: trei scenarii, plus doar ce depui.
// v0.83: aceleași ipoteze ca la „Pensia mea”: 4, 6 și 8% pe an, creșterea ta anuală și banii de azi. Un singur viitor în toată aplicația.
function viitor(pr){
  if (!M?.planPensie || !(SNAP?.totalRON>=0)) return null;
  const T = SNAP.totalRON, s = pr.contributieTipica, n = pr.orizontAni, g = pr.pensie?.crestere ?? 0, inf = 1+PINF/100;
  const la = rata => Array.from({length:n+1},(_,k)=>k ? M.planPensie({total:T,suma:s,ani:k,rata,crestere:g,tinta:1}).capital : T);
  const dep = [T]; // fiecare depunere, la puterea de cumpărare din ziua în care o pui
  for (let k=1;k<=n;k++) { let v = dep[k-1]; for (let m=0;m<12;m++) v += s*(1+g/100)**(k-1)/inf**(k-1+m/12); dep.push(v); }
  return { T, s, n, g, dep, v:Object.fromEntries(PRATE.map(([k,r])=>[k,la(r)])) };
}
function proiectieHTML(pr){
  const f = viitor(pr); if (!f) return '';
  const {T, s, n, g, dep, v} = f, an0 = +ziBucuresti().slice(0,4), ani = dep.map((_,k)=>k);
  const cadre = PRATE.map(([k,r],i)=>[k,['Prudent','Mediu','Favorabil'][i],['--warn','--s1','--pos'][i],r]);
  return `<div class="sec"><h2>Unde poți ajunge în ${n} ${de(n)}${n===1?'an':'ani'} ${q('proiectie')}</h2></div><div class="card proiectie">
    <div class="proiectie-optiuni num" role="group" aria-label="Evidențiază un scenariu">${cadre.map(([k,t,c,r],i)=>`<button type="button" class="btn ghost" style="--sc:var(${c})" aria-pressed="false" data-scenariu="${i}" data-c="${A('alegeScenariu','$el')}"><span>${t} · ${r}%</span><b>${lei(v[k][n],0)}</b></button>`).join('')}</div>
    <div style="margin-top:12px">${lineChart({series:[...cadre.map(([k,t,color,r])=>({name:`Randament ipotetic ${r}%`,short:r+'%',leg:`${r}% pe an`,v:v[k],color,w:k==='mediu'?2.4:1.4})),{name:'Capital și contribuții',short:'Fără randament',leg:'Doar depunerile',v:dep,color:'--mut',dash:1,w:1.3}],
      x:ani.map(a=>an0+a), xfmt:a=>String(a), egal:true, privat:1, legenda:true, banda:[0,2,'--s1'], anim:'proiectie', bula:i=>S.privat?'':i?`peste ${i} ${de(i)}${i===1?'an':'ani'}`:'azi', fmt:x=>nf(x,0)+' lei', aria:'Proiecția portofoliului la orizont, în banii de azi'})}</div>
    <div class="sub num" style="margin-top:8px">Pornești de la ${lei(T,0)} și adaugi ${S.privat?'•••':nf(s,0)} ${de(s)}lei pe lună${g?`, cu ${nf(g,0)}% mai mult în fiecare an`:''}. În ${n} ${de(n)}${n===1?'an':'ani'}, cu tot cu ce ai acum, pui în total ${lei(dep.at(-1),0)} (linia punctată).</div>
    <div class="sub">Toate sumele sunt în banii de azi, cu inflație de ${PINF}% pe an, la fel ca la „Pensia mea”. Banda arată rezultatul între ${PRATE[0][1]}% și ${PRATE[2][1]}% pe an. Sunt ipoteze, nu promisiuni, fără taxe și comisioane.</div></div>`;
}
function alegeScenariu(el){
  const proiectie = el.closest('.proiectie');
  const alegere = el.getAttribute('aria-pressed')==='true' ? '' : el.dataset.scenariu;
  proiectie.dataset.evidentiat = alegere;
  for (const b of proiectie.querySelectorAll('[data-scenariu]')) b.setAttribute('aria-pressed',String(b.dataset.scenariu===alegere));
}

// ===== Analiză: portofoliul tău, riscul lui și ce înveți din el =====
const BUCKETE = () => { const t=Object.entries(SNAP.teme).sort((a,b)=>(b[0].startsWith('ETF')-a[0].startsWith('ETF'))||b[1]-a[1]); const r=document.documentElement.style;
  return t.map(([n],i)=>{ const k='--sk'+i; r.setProperty(k, sectorInfo(n).c); return {n,c:k}; }); };
// Riscul, din prețurile ultimelor până la 12 luni: volatilitate anuală, cea mai mare scădere, o lună proastă.
// Riscul istoric, calculat de motor pe zile aliniate după dată (bursele au sărbători diferite).
function riscPortofoliu(){
  if (!M) return null; const r = M.riscIstoric(SNAP.pozitii,252,{numaiLei:true,reper:RP()}); if (!r) return null;
  return { ...r, volP: p => r.volP[p.symbol] ?? null };
}
function fataDeVWCE(p, reper){
  const i=p.ind;
  const apropiate = (a,b) => Math.abs(Date.parse(a)-Date.parse(b))<=7*864e5;
  if (!Number.isFinite(i?.r1aLei) || !Number.isFinite(reper.r1aLei) ||
      !apropiate(i.data,reper.data) || !apropiate(i.dataAn,reper.dataAn)) return null;
  return i.r1aLei-reper.r1aLei;
}
// Piața globală are ~62% în dolari (FTSE All-World). Abia peste 70% e un pariu în plus pe dolar.
const DOLAR_MAX = 70;
const lunaInfl = x => { const [a,l] = String(x.luna).split('-'); return `${LUNI_RO[+l-1]||''} ${a}`; };
function dateInflatie(){
  const salvate = [J_(FIS[FIS_INFLATIE]?.text),SNAP?.inflatie].map(observatieInflatie).filter(Boolean);
  return salvate.sort((a,b)=>b.luna.localeCompare(a.luna))[0] || null;
}
function inflatieDescriere(i = dateInflatie()){
  return i ? `Inflația anuală a României · ${nf(i.an,1)}% · ${esc(lunaInfl(i))} · Eurostat (IAPC)` : 'Inflația României · așteptăm prima valoare publicată.';
}
// cât din piața globală (FTSE All-World, VWCE) e în dolari: companiile americane, cam 64%
function sanatate(){
  const pr=P(), etf=SNAP.pozitii.filter(p=>p.etf).reduce((a,p)=>a+p.pondere,0);
  const [tn,tp] = Object.entries(SNAP.teme).filter(([n])=>!n.startsWith('ETF')&&n!=='Altele').sort((a,b)=>b[1]-a[1])[0]||['',0];
  const top = SNAP.pozitii.filter(p=>!p.etf).sort((a,b)=>b.pondere-a.pondere)[0], usd = SNAP.valute?.USD||0;
  const F = [
    {n:'ETF-ul de bază', v:pr.tintaETF>0?Math.min(etf/pr.tintaETF,1)*25:25, t:`${nf(etf,1)}% din ținta de ${pr.tintaETF}%`, l:'nucleu'},
    {n:'Diversificarea pe sectoare', v:tp<=pr.maxTema?25:25*pr.maxTema/tp, t:tp?`cel mai mare sector: ${nf(tp,1)}% (plafon ${pr.maxTema}%)`:'niciun sector peste plafon', l:'tema'},
    {n:'Mărimea pozițiilor', v:!top||top.pondere<=pr.maxActiune?25:25*pr.maxActiune/top.pondere, t:top?`cea mai mare: ${top.symbol}, ${nf(top.pondere,1)}% (plafon ${pr.maxActiune}%)`:'–', l:'pondere'},
    {n:'Moneda', v:usd<=DOLAR_MAX?25:25*DOLAR_MAX/usd, t:`${nf(usd,1)}% în dolari, inclusiv partea americană din ETF-uri`, l:'moneda'}];
  F.forEach((f,k)=>{ f.pas = pasSanatate(k, { etf, tn, tp, top, usd }); });
  const sc = Math.round(F.reduce((a,f)=>a+f.v,0));
  return { sc, F, et: sc>=80?['Solid','--pos']:sc>=60?['Bun, cu ajustări','--acc']:sc>=40?['Dezechilibrat','--warn']:['Concentrat, riscant','--neg'] };
}
// v0.88: un pas concret pentru fiecare criteriu. Doar din bani noi, fără vânzări, și la prețurile de azi. x = lei care trebuie puși în altă parte.
function pasSanatate(k, d){
  const pr = P(), T = SNAP.totalRON, plan = ['Vezi planul', A('dupaInchidere','go','plan')], baza = pr.etfBaza || 'VWCE', L = x => S.privat ? '•••' : nf(Math.ceil(x/10)*10,0);
  const cat = (x, unde='') => { const n = Math.ceil(x/Math.max(pr.contributieTipica||0,1)), a = Math.round(n/12); return `~${L(x)} lei${unde}${pr.contributieTipica>0 ? n<=1 ? ', cât depui într-o lună' : n<24 ? `, cam ${n} ${de(n)}luni de depuneri` : `, cam ${a} ${de(a)}ani de depuneri` : ''}`; };
  if (!(T>0)) return null;
  if (k===0) { const t = pr.tintaETF/100, x = (t*T - d.etf/100*T)/(1-t); if (!(t>0) || t>=1 || x<=T*.005) return null; return { t:`Pune banii noi întâi în ${esc(baza)}: mai lipsesc ${cat(x)}.`, b:plan }; }
  if (k===1) { const c = pr.maxTema/100, x = d.tp/100*T/c - T; if (!(d.tp>pr.maxTema)) return null; const n = SNAP.pozitii.filter(p=>!p.etf && !p.virtual && p.tema===d.tn).sort((a,b)=>b.pondere-a.pondere).map(p=>p.symbol);
    return { t:`Nu mai cumpăra din „${esc(d.tn)}”${n.length?` (${esc(n.slice(0,3).join(', '))}${n.length>3?` și încă ${n.length-3}`:''})`:''}. Coboară sub plafon după ${cat(x,' puși în altă parte')}.`, b:plan }; }
  if (k===2) { const p = d.top, c = pr.maxActiune/100; if (!p || !(p.pondere>pr.maxActiune)) return null; const alte = SNAP.pozitii.filter(q=>!q.etf && !q.virtual && q!==p && q.pondere>pr.maxActiune).map(q=>q.symbol);
    return { t:`Nu mai cumpăra ${esc(p.symbol)}. Coboară sub plafon după ${cat(p.pondere/100*T/c - T,' puși în altă parte')}.${alte.length?` La fel pentru ${esc(alte.slice(0,3).join(', '))}.`:''}`, b:['Vezi '+esc(p.symbol), A('detaliu',p.symbol)] }; }
  if (!(d.usd>DOLAR_MAX)) return null;
  return { t:`Când alegi între două idei la fel de bune, ia-o pe cea din afara SUA. Coboară sub ${DOLAR_MAX}% după ${cat(d.usd/100*T/(DOLAR_MAX/100) - T,' puși în alte monede')}.`, b:['Vezi monedele', A('deschideSect','monede')] };
}
const pasHTML = f => f.pas ? `<span class="san-pas"><b>Ce faci:</b> ${f.pas.t}</span>` : f.v>=24.9 ? '<span class="san-pas ok">E în regulă, nu ai nimic de făcut.</span>' : '';
const pasBtn = f => f.pas ? `<button class="btn ghost sm" data-c="${f.pas.b[1]}">${f.pas.b[0]}</button>` : '';
const kF = v => v>=22?'--pos':v>=15?'--acc':v>=9?'--warn':'--neg';
// v0.56: sănătatea ca un mic sistem: scorul în inel, cele 4 criterii ca planete pe orbită, colorate după stare.
// Atingerea unei planete arată explicația ei sub inel (fără redesenare); „Detalii” deschide foaia completă.
const SAN_IC = ['glob','harta','tinta','monede'], SAN_UNG = [-140,-40,40,140];
let SAN_SEL = null; // null = criteriul cel mai slab
const sanSlab = F => F.reduce((m,f,i)=>f.v<F[m].v-.01?i:m, 0);
const sanText = f => `<b><i style="background:var(${kF(f.v)})"></i>${esc(f.n)}</b><span>${esc(f.t)}</span>${pasHTML(f)}${pasBtn(f)}`;
function sanatateOrbita(sn){
  if (!SNAP.totalRON || SNAP.incomplet) return '<div class="card sub">Scorul are nevoie de un portofoliu cu date complete.</div>';
  const R = 52, C = 2*Math.PI*R, v = Math.max(0, Math.min(100, sn.sc))/100*C, sel = sn.F[SAN_SEL] ? SAN_SEL : sanSlab(sn.F), f = sn.F[sel];
  const pl = sn.F.map((x,k)=>{ const a=(SAN_UNG[k]-90)*Math.PI/180, l=50+43*Math.cos(a), t=50+40*Math.sin(a);
    return `<button class="spl ${k===sel?'on':''}" style="left:${l.toFixed(1)}%;top:${t.toFixed(1)}%;--k:var(${kF(x.v)})" aria-label="${esc(x.n)}" aria-pressed="${k===sel}" data-c="${A('sanPlaneta',k)}"><i>${ic(SAN_IC[k])}</i><span>${esc(x.n.split(' ')[0].replace(/-ul$/,''))}</span></button>`; }).join('');
  return `<div class="card erou sorb" style="--zi:var(${sn.et[1]})"><div class="row"><h2 class="sorb-titlu">Sănătatea portofoliului</h2><button class="link" data-c="${A('deschideSect','sanatate')}">Detalii</button></div>
    <div class="sorb-continut">
    <div class="sorbc"><svg viewBox="0 0 300 260" aria-hidden="true"><defs><linearGradient id="sgr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--g1)"/><stop offset=".55" stop-color="var(--g2)"/><stop offset="1" stop-color="var(--g3)"/></linearGradient></defs>
      <ellipse cx="150" cy="130" rx="129" ry="104" class="sorbe"/><circle cx="150" cy="130" r="${R}" class="sorbf"/>
      <circle cx="150" cy="130" r="${R}" fill="none" stroke="url(#sgr)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${v.toFixed(1)} ${(C-v).toFixed(1)}" transform="rotate(-90 150 130)"/>
      <text x="150" y="144" text-anchor="middle" class="sorbn">${sn.sc}</text><text x="150" y="206" text-anchor="middle" class="sorbl" style="fill:var(${sn.et[1]})">${esc(sn.et[0])}</text></svg>${pl}</div>
    <div class="sorbt" aria-live="polite">${sanText(f)}</div></div></div>`;
}
function sanPlaneta(k){ const sn = sanatate(); if (!sn.F[k]) return; SAN_SEL = k; vib(); const f = sn.F[k], c = document.querySelector('#v .sorb'); if (!c) return;
  c.querySelectorAll('.spl').forEach((b,i)=>{ b.classList.toggle('on', i===k); b.setAttribute('aria-pressed', i===k); });
  c.querySelector('.sorbt').innerHTML = sanText(f); }
function inel(sc, col){ const r=34, C=2*Math.PI*r; return `<svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="${r}" fill="none" stroke="var(--panel2)" stroke-width="9"/>${sc>0?'':'<!--'}<circle cx="44" cy="44" r="${r}" fill="none" stroke="var(${col})" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C*sc/100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 44 44)"/>${sc>0?'':'-->'}<text x="44" y="50" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)" class="num">${sc}</text></svg>`; }
// Școala de investiții: lecții scurte, fiecare cu cifrele tale.
function lectii(){
  const pr=P(), s=pr.contributieTipica, n=pr.orizontAni, T=SNAP.totalRON, fv=viitor(pr), k=x=>S.privat?'•••':nf(x,0);
  const [tn,tp] = Object.entries(SNAP.teme).filter(([x])=>!x.startsWith('ETF')&&x!=='Altele').sort((a,b)=>b[1]-a[1])[0]||['',0];
  const top = SNAP.pozitii.filter(p=>!p.etf).sort((a,b)=>b.pondere-a.pondere)[0];
  return [
    ['Dobânda compusă: timpul face cea mai mare parte', ['Câștigul de anul ăsta produce la rândul lui câștig anul viitor. Primii ani par lenți, ultimii cresc vizibil mai repede.','De aceea contează mai mult să începi și să nu te oprești decât să alegi momentul perfect.'],
      fv?`Cu ${S.privat?'•••':s} ${de(s)}lei pe lună și ${n} ${de(n)}ani, depui ${k(fv.dep[n])} lei. La 6% pe an ajungi la aproximativ ${k(fv.v.mediu[n])} lei, în banii de azi. Diferența de ${k(fv.v.mediu[n]-fv.dep[n])} lei o produce dobânda compusă.`:''],
    ['Investiția lunară bate ghicitul momentului', ['Când cumperi lunar aceeași sumă, iei mai multe unități când prețul e jos și mai puține când e sus. Prețul tău mediu ajunge mai bun decât media prețurilor.','Studiile arată că majoritatea celor care încearcă să intre „la minim” ratează tocmai zilele bune care vin după scăderi.'],
      `Planul tău lunar face exact asta: ${s} ${de(s)}lei, în fiecare lună, indiferent de știri. Seria ta de luni investite apare pe Azi.`],
    ['De ce nu vinzi când scade', ['Piața globală a avut scăderi de 20–50% de mai multe ori și și-a revenit de fiecare dată, uneori în luni, alteori în ani.','Cine vinde în panică transformă o scădere temporară într-o pierdere permanentă și plătește și impozit dacă vinde pe câștig.'],
      `Analistul nu îți spune niciodată „vinde”. Cel mai dur semnal e „Verifică poziția”: verifici dacă motivul pentru care ai cumpărat mai e valabil.`],
    ['Diversificarea adevărată', ['Zece acțiuni din aceeași industrie nu înseamnă diversificare: scad toate odată când industria are probleme.','Un ETF global, ca VWCE, are peste 3.000 de companii din toată lumea. Dacă una dispare, aproape nu se simte.'],
      tp>pr.maxTema?`Acum ai ${nf(tp,1)}% în sectorul „${esc(tn)}”. Dacă sectorul scade cu 30%, pierzi aproximativ ${k(T*tp/100*.3)} lei. Depunerile în VWCE reduc riscul fără să vinzi.`:`Niciun sector nu trece de plafonul tău de ${pr.maxTema}%. Bine.`],
    ['Reechilibrarea fără vânzări', ['Când o acțiune crește mult, ajunge să ocupe prea mult loc. Varianta clasică e să vinzi o parte. Varianta fără impozit: nu mai cumperi din ea și pui banii noi în rest.','Durează mai mult, dar nu plătești 16% pe câștig și nu ratezi o eventuală creștere în continuare.'],
      top&&top.pondere>pr.maxActiune?`${top.symbol} are ${nf(top.pondere,1)}% față de plafonul de ${pr.maxActiune}%. Planul lunar o ocolește automat.`:'Nicio acțiune nu trece de plafon acum.'],
    ['Impozitul pe câștig, pe scurt', ['La brokerii străini declari singur câștigul net din vânzări, în Declarația Unică, până pe 25 mai anul următor. Cota e 16%.','Contează doar ce vinzi. Ce ții în portofoliu nu se impozitează, oricât ar crește. Pierderile din același an se scad din câștiguri.'],
      'Strategia ta (cumpără și ține, reechilibrare din depuneri) amână impozitul ani de zile. Banii aceia lucrează între timp pentru tine.'],
    ['Cum citești semnalele', ['„Cumpără luna asta”: e în planul tău, cu suma exactă. „Las-o”: nimic de făcut. „Verifică poziția”: ceva s-a schimbat și merită 5 minute.','Semnalele vin din reguli simple (trend, ponderi, rezultate, evaluare), nu din predicții. Nimeni nu știe ce face piața mâine.'],
      'Fiecare semnal are motivele lui în fișa acțiunii, la „Detalii”. Atinge orice termen subliniat ca să vezi ce înseamnă.'],
  ];
}
function sectiuniAnaliza(){
  const O={};
  const pr = P(), e = SNAP.etfRef || {}, comparator = comparatieContVWCE(), T = SNAP.totalRON;
  let h = '';
  // 1) Sănătatea portofoliului
  const sn = sanatate();
  h += `<div class="sec" style="margin-top:8px"><h2>Sănătatea portofoliului</h2></div><div class="card">
    <div class="scor">${inel(sn.sc, sn.et[1])}<div><div style="font-size:var(--t4);font-weight:800;color:var(${sn.et[1]})">${sn.et[0]}</div><div class="sub" style="margin-top:4px">Scor din 100, după regulile profilului tău (orizont ${pr.orizontAni} ${de(pr.orizontAni)}${pr.orizontAni===1?'an':'ani'}). Nu spune cât câștigi, ci cât de echilibrat e riscul.</div></div></div>
    <div style="margin-top:8px">${sn.F.map(f=>`<div class="fx" style="--k:var(${kF(f.v)})" data-c="${A('termen',f.l)}"><i class="d"></i><div><div style="font-weight:650;font-size:var(--t2)">${f.n}</div><div class="sub">${esc(f.t)}</div><div class="san-l">${pasHTML(f)}${pasBtn(f)}</div></div><b class="num" style="color:var(${kF(f.v)})">${Math.round(f.v)}/25</b></div>`).join('')}</div>
    <div class="sub" style="margin-top:8px">Din pozițiile citite în analiza de ${esc(cand(SNAP.generat))}. După o cumpărare sau o vânzare, scorul se schimbă la următoarea analiză: seara, automat, sau când apeși „Rulează analiza”.</div></div>`;
  O.sanatate=h; h='';
  // 2) Tu față de totul în VWCE
  h += `<div class="sec"><h2>Tu față de totul în ${RP()} ${q('fantoma')}</h2></div><div class="card">${comparator?`
    <div class="row num"><div><div class="lbl">Diferență estimată</div><div class="hero ${cls(comparator.diferenta)}" style="font-size:var(--t5)">${sgL(comparator.diferenta,0)}<small>lei</small></div></div>
      <div style="text-align:right" class="sub">${ziRo(comparator.start)} – ${ziRo(comparator.asOf)}<br>${RP()}: ${lei(comparator.valoare,0)}</div></div>
    <div class="sub">Simulare pe aceleași fluxuri, la prețurile de închidere disponibile și cursul istoric.${reperNota(comparator.start)}</div>`
    :`<div class="sub">Comparația necesită istoricul complet al fluxurilor și cotații comparabile pentru ${RP()}.</div>`}</div>`;
  O.vwce=h; h='';
  // 3) De unde vine câștigul
  const cs = SNAP.pozitii.filter(p=>Number.isFinite(p.pnlRON)).sort((a,b)=>b.pnlRON-a.pnlRON), mxc = Math.max(...cs.map(p=>Math.abs(p.pnlRON)),1), profit = castigPePozitii(vedereCont('toate'));
  h += `<div class="sec"><h2>De unde vine câștigul ${q('castigPoz')}</h2><span class="sub num ${cls(profit.lei)}">${profit.lei==null?'Cost incomplet':sgL(profit.lei,0)+' lei'}</span></div><div class="card">${cs.map(p=>`
    <div class="dv" style="grid-template-columns:68px 1fr 74px;cursor:pointer" data-c="${A('detaliu',p.symbol)}"><b>${esc(p.symbol)}</b><div class="t"><i style="background:var(${p.pnlRON>=0?'--pos':'--neg'});${p.pnlRON>=0?`left:50%;width:${p.pnlRON/mxc*50}%`:`right:50%;width:${-p.pnlRON/mxc*50}%`}"></i></div><span class="num ${cls(p.pnlRON)}" style="text-align:right">${sgL(p.pnlRON,0)}</span></div>`).join('')}
<div class="sub" style="margin-top:8px">Valoarea pozițiilor deschise minus costul disponibil al acestora, în lei.${profit.estimat?' Conversia costului este parțial estimată.':''}${SNAP.realizat?.totalLei?` Istoricul disponibil arată ${sgL(SNAP.realizat.totalLei,0)} lei realizați separat din vânzări în ${SNAP.realizat.an}.`:''}${SNAP.dividende?.incasateTot?` Dividende în istoricul disponibil: ${S.privat?'•••':nf(SNAP.dividende.incasateTot,0)} lei.`:''}</div>
</div>`;
  O.castig=h; h='';
  // 4) Riscul și testele de stres
  const r = riscPortofoliu();
  if (r) {
    const [tn,tp] = Object.entries(SNAP.teme).filter(([n])=>!n.startsWith('ETF')&&n!=='Altele').sort((a,b)=>b[1]-a[1])[0]||['',0];
    const top = SNAP.pozitii.filter(p=>!p.etf).sort((a,b)=>b.pondere-a.pondere)[0], usd = SNAP.valute?.USD||0;
    // piața −20%: fiecare poziție scade proporțional cu cât e de agitată față de VWCE (între 0,8× și 2,5×)
    const piata = r.volE ? SNAP.pozitii.reduce((a,p)=>{ const v=r.volP(p); const b=v&&r.volE?Math.min(Math.max(v/r.volE,0.8),2.5):1; return a+p.valueRON*0.2*(p.etf?1:b); },0) : T*0.2;
    const ST = [[`Piața globală scade cu 20%`, piata, 'Acțiunile mai agitate decât piața scad mai mult. Estimare din comportamentul fiecăreia în ultimul an.'],
      tp?[`Sectorul „${tn}” scade cu 30%`, T*tp/100*0.3, 'Se întâmplă când o idee la modă se răcește, chiar dacă restul pieței e bine.']:null,
      top?[`${top.symbol} scade cu 40%`, top.valueRON*0.4, 'O singură companie poate pierde mult la un rezultat slab sau o problemă internă.']:null,
      usd?[`Dolarul scade cu 10% față de leu`, T*usd/100*0.1, 'Afectează tot ce e listat în dolari, chiar dacă prețurile nu se mișcă.']:null].filter(Boolean);
    const mxs = Math.max(...ST.map(x=>x[1]));
    h += `<div class="sec"><h2>Cât de mult se mișcă portofoliul ${q('agitatie')}</h2></div><div class="card">
      <div class="tier num" style="margin-top:0"><div><b>${nf(r.vol,0)}%</b><span>volatilitate pe an</span></div><div><b class="neg">${nf(r.dd,0)}%</b><span>cea mai mare scădere</span></div><div><b class="neg">−${nf(r.luna,0)}%</b><span>o lună proastă</span></div></div>
      <div class="sub" style="margin-top:8px">Simulare retrospectivă pe cotații în lei și ponderile actuale. ${r.zile} sesiuni, ${nf(r.acoperire,1)}% din valoarea portofoliului acoperită. „O lună proastă” este o estimare de model.</div>
      <div class="lbl" style="margin:16px 0 4px">Teste de stres</div>
      ${ST.map(([t,v,x])=>`<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="row"><span style="font-size:var(--t2);font-weight:600">${esc(t)}</span><b class="num neg" style="white-space:nowrap">−${S.privat?'•••':nf(v,0)} lei</b></div>
        <div class="gauge" style="--k:var(--neg);height:6px"><i style="width:${v/mxs*100}%"></i></div><div class="sub" style="margin-top:4px">${esc(x)} ${nf(v/T*100,1)}% din portofoliu.</div></div>`).join('')}
</div>`;
  }
  O.risc=h; h='';
  // 5) Alocare: acum și ținta
  const alocare = alocareDate(pr);
  const bar = camp => `<div class="stack">${alocare.map(b=>{const v=b[camp];return v>0.05?`<div style="flex:0 0 ${v}%;background:var(${b.c})" title="${esc(b.n)}: ${nf(v,1)}%"></div>`:''}).join('')}</div>`;
  h += `<div class="sec"><h2>Alocare: acum și ținta ${q('alocare')}</h2></div><div class="card">
    <div class="row sub"><span>Acum</span></div>${bar('acum')}
    <div class="row sub" style="margin-top:8px"><span>Ținta ta</span></div>${bar('tinta')}
    <div style="margin-top:12px">${alocare.filter(alocareVizibila).map(b=>{const a=b.acum,t=b.tinta,over=b.k!=='ETF'&&a>pr.maxTema;return `<div class="row" style="padding:4px 0;font-size:var(--t2);border-bottom:1px solid var(--line)">
      <span style="display:flex;align-items:center;gap:8px;min-width:0"><i style="width:10px;height:10px;border-radius:3px;background:var(${b.c});flex:none"></i><span>${esc(b.n)}</span></span>
      <span class="num" style="white-space:nowrap"><b class="${over?'neg':''}">${nf(a,1)}%</b> <span class="mut">/ ${nf(t,1)}%</span></span></div>`}).join('')}</div>
    ${alocare.some(x=>x.k==='neatribuita'&&alocareVizibila(x))?`<div class="sub" style="margin-top:8px">${textTintaLibera}</div>`:''}
</div>`;
  O.alocare=h; h='';
  // 6) Pe ultimul an, față de VWCE
  // în lei, ca să nu amestecăm mișcarea cursului euro/dolar cu cea a acțiunii (analizele vechi: în moneda fiecăreia)
  const rows = SNAP.pozitii.filter(p=>!p.etf).map(p=>({s:p.symbol,d:fataDeVWCE(p,e)})).filter(p=>p.d!=null).sort((a,b)=>b.d-a.d);
  const mx = Math.max(...rows.map(x=>Math.abs(x.d)),1);
  if (rows.length) h += `<div class="sec"><h2>Pe ultimul an, față de ${RP()} ${q('pp')}</h2></div><div class="card">${rows.map(x=>`
    <div class="dv"><b>${esc(x.s)}</b><div class="t"><i style="background:var(${x.d>=0?'--pos':'--neg'});${x.d>=0?`left:50%;width:${x.d/mx*50}%`:`right:50%;width:${-x.d/mx*50}%`}"></i></div><span class="num ${cls(x.d)}" style="text-align:right">${sg(x.d,1)}</span></div>`).join('')}</div>`;
  O.an=h; h='';
  // 7) Calendarul
  const azi = new Date().toISOString().slice(0,10), cal = SNAP.pozitii.filter(p=>p.rezultate && p.rezultate>=azi).sort((a,b)=>a.rezultate.localeCompare(b.rezultate));
  h += `<div class="sec"><h2>Calendar</h2></div><div class="card" style="padding:8px 16px">${cal.length?cal.map(p=>{ const z=Math.round((Date.parse(p.rezultate)-Date.parse(azi))/864e5);
    return `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer" data-c="${A('detaliu',p.symbol)}"><span><b>${esc(p.symbol)}</b> <span class="sub">rezultate trimestriale</span></span><span class="num ${z<=7?'':'sub'}" style="${z<=7?'color:var(--opor);font-weight:700':''}">${ziRo(p.rezultate,false)} · ${z===0?'azi':z===1?'mâine':`în ${z} ${de(z)}zile`}</span></div>`; }).join('')
    :'<div class="sub" style="padding:12px 0">Nicio dată de rezultate cunoscută. Apar cu cheia Finnhub, pentru acțiunile americane.</div>'}
    <div class="row" style="padding:8px 0"><span><b>Plan</b> <span class="sub">investiția lunară</span></span><span class="num sub">${lunaFacuta()?'făcută luna asta ✓':'luna asta'}</span></div></div>`;
  O.calendar=h; h='';
  // 8) Monede
  const Vv = Object.entries(SNAP.valute||{}).sort((a,b)=>b[1]-a[1]), VC = ['--s1','--s2','--s3','--s4','--s5'];
  h += `<div class="sec"><h2>Expuneri valutare orientative ${q('moneda')}</h2></div><div class="card"><div class="sub">Partea de ETF provine din ipotezele catalogului. Compoziția curentă și acoperirea valutară se pot schimba.</div><div class="stack">${Vv.map(([m,p],i)=>`<div style="flex:0 0 ${p}%;background:var(${VC[i%5]})"></div>`).join('')}</div>
    <div class="leg">${Vv.map(([m,p],i)=>`<span><i style="background:var(${VC[i%5]});height:10px;width:10px;border-radius:3px"></i>${esc(m)} <b class="num">${nf(p,1)}%</b></span>`).join('')}</div></div>`;
  O.monede=h; h='';
  // 9) Școala de investiții
  h += `<div class="sec"><h2>Școala de investiții</h2><span class="sub">cu cifrele tale</span></div>${lectii().map(([t,ps,tu],i)=>`<details class="lec"><summary><span class="n num">${i+1}</span>${esc(t)}</summary><div class="b">${ps.map(x=>`<p>${link(x)}</p>`).join('')}${tu?`<div class="tu"><b>Pentru tine:</b> ${link(tu)}</div>`:''}</div></details>`).join('')}`;
  O.scoala=h; h='';
  // 10) Jurnal, impozit, conturi
  h += jurnalSectiune();
  O.jurnal=h; h='';
  if (SNAP.dubluri?.length) h += `<div class="sec"><h2>În ambele conturi</h2></div><div class="card">${SNAP.dubluri.map(d=>`<div style="font-size:var(--t2);color:var(--ink2)">${esc(d)}</div>`).join('')}
    <div class="sub" style="margin-top:8px">Nu muta ce ai: mutarea înseamnă vânzare, iar vânzarea se impozitează. Doar banii noi merg într-un singur cont.</div></div>`;
  O.dubluri=h; h='';
  h += raportHTML();
  O.impozit=h; h='';
  h += `<div class="sec"><h2>Conturi și curs</h2></div><div class="card">${['Trading 212','eToro'].map(b=>{const v=SNAP.pozitii.flatMap(p=>p.brokers).filter(x=>x.broker===b).reduce((a,x)=>a+x.valueRON,0);return `<div class="row num" style="padding:4px 0"><span class="ink2">${b}</span><b>${lei(v)}</b></div>`}).join('')}
    ${SNAP.fx?`<div class="sub num" style="margin-top:8px">1 USD = ${nf(SNAP.fx.USD,4)} lei · 1 EUR = ${nf(SNAP.fx.EUR,4)} lei · ${esc(SNAP.fx.sursa||'')}${SNAP.fx.data?', '+ziRo(SNAP.fx.data):''}</div>`:''}</div>`;
  O.conturi=h;
  O.nimerit=nimeritHTML(); O.randament=randamentHTML(); O.costuri=costuriHTML(); O.dividende=dividendeHTML(); O.corelatii=corelatiiHTML(corelatiiPortofoliu());
  // v0.40: sentimentul pieței și perspectiva portofoliului
  { const pi = PIATA();
    O.piata = pi ? `<div class="sec" style="margin-top:8px"><h2>Sentimentul pieței</h2></div><div class="card">
      <div class="row"><div><div class="fd" style="font-size:var(--t6);font-weight:800;color:var(${PIATA_COL(pi.scor)})">${pi.scor}<small style="font-size:var(--t3)">/100</small></div><div style="font-weight:800">${esc(pi.eticheta)}</div></div></div>
      <div class="gauge" style="--k:var(${PIATA_COL(pi.scor)});margin-top:8px"><i style="width:${pi.scor}%"></i></div>
      <div class="leg num" style="justify-content:space-between;margin-top:4px"><span>frică mare</span><span>neutru</span><span>euforie</span></div>
      <p style="margin:12px 0 0;font-size:var(--t2);line-height:1.55;color:var(--ink2)">${esc(pi.ce)}</p>
      <div style="margin-top:12px">${pi.componente.map(c=>`<div class="fx" style="--k:var(${PIATA_COL(c.scor)})"><i class="d"></i><div><div style="font-weight:650;font-size:var(--t2)">${esc(c.nume)}</div><div class="sub">${esc(c.text)}</div></div><b class="num">${c.scor}</b></div>`).join('')}</div>
      <div class="sub" style="margin-top:8px">Calculat din prețurile ${RP()} și ale celor ${pi.n} companii pe care le urmărește analiza (portofoliul tău și universul de idei), nu din știri. Arată starea de acum, nu ce urmează.</div></div>` : '';
    const pp = PERSP();
    if (pp) { const pr = P(), lim = (x)=> `${sg(x,0)}%`;
      O.perspectiva = `<div class="sec" style="margin-top:8px"><h2>Perspectiva portofoliului</h2></div><div class="card">
        <div class="lbl">Semnalele de azi</div><div class="fd" style="font-size:var(--t5);font-weight:800;color:var(${pp.dir==='crestere'?'--pos':pp.dir==='scadere'?'--neg':'--warn'})">${esc(pp.eticheta)}</div>
        <p style="margin:8px 0 0;font-size:var(--t2);line-height:1.55;color:var(--ink2)">${pp.susPct!=null?`${nf(pp.susPct,0)}% din valoarea pozițiilor cu trend măsurabil are trend lung în sus${pp.josPct?`, ${nf(pp.josPct,0)}% în poziții cu trendul în jos (${esc(pp.slabe.slice(0,4).join(', '))})`:''}. `:''}${PIATA()?`Sentimentul pieței: ${PIATA().scor}/100. `:''}Indicatorul descrie trendul din datele disponibile ale analizei.</p></div>
        <div class="card" style="margin-top:12px"><div class="lbl">Simulare de model pentru alocarea actuală</div>
        <div class="kv num" style="margin-top:8px">
          <span>Randament anual presupus de model</span><span>~${nf(pp.randAn,1)}%</span>
          <span>Volatilitate presupusă de model</span><span>~${nf(pp.volAn,0)}%</span>
          <span>Intervalul de model P10–P90, la un an</span><span>${lim(pp.an.p10)} … ${lim(pp.an.p90)}</span>
          <span>Probabilitate în model de rezultat negativ, la un an</span><span>~${nf(pp.an.sansaPierdere,0)}%</span>
          <span>Peste ${pp.orizont.ani} ani (orizontul tău), mediana modelului</span><span>${lim(pp.orizont.median)}</span>
          <span>Peste ${pp.orizont.ani} ani, intervalul de model P10–P90</span><span>${lim(pp.orizont.p10)} … ${lim(pp.orizont.p90)}</span>
          <span>Probabilitate în model de rezultat negativ la orizont</span><span>~${nf(pp.orizont.sansaPierdere,0)}%</span></div>
        <div class="sub" style="margin-top:8px">Scenariu fără contribuții viitoare. Modelul presupune ${nf(pp.muAct,0)}% pe an pentru acțiuni și 3% pentru obligațiuni și aur, cu volatilități estimate și corelații fixe. Intervalele și probabilitățile sunt rezultate ale acestor ipoteze.</div></div>`; } }
  return O;
}

// ===== v0.15: corelații, randament real, costuri, dividende, alerte de preț =====
function corelatiiPortofoliu(){
  if (!M) return null;
  const poz = SNAP.pozitii.filter(p=>p.serie?.c?.length>120); if (poz.length<2) return null;
  const K = M.corelatii(Object.fromEntries(poz.map(p=>[p.symbol,{d:p.serie.d,c:p.serie.c}]))); // ultimul an, pe săptămâni
  const ne = M.pariuriEfective(Object.fromEntries(poz.map(p=>[p.symbol,p.pondere])), K.M);
  const act = poz.filter(p=>!p.etf).map(p=>p.symbol), par = {}, f = x => par[x]===x ? x : (par[x]=f(par[x]));
  act.forEach(x=>par[x]=x);
  for (const a of act) for (const b of act) if (a<b && K.M[a][b]>=0.7) par[f(a)]=f(b);
  const gr = {}; act.forEach(x=>(gr[f(x)] ||= []).push(x));
  const grupuri = Object.values(gr).filter(g=>g.length>1).map(g=>{ let s=0,n=0; for(const a of g) for(const b of g) if(a<b){ s+=K.M[a][b]; n++; }
    return { s:g, rho:s/n, pondere:g.reduce((a,x)=>a+SNAP.pozitii.find(p=>p.symbol===x).pondere,0) }; }).sort((a,b)=>b.pondere-a.pondere);
  if (!ne || K.puncte < 20) return null; // prea puține săptămâni comune: nu inventăm o corelație
  return { K, ne, grupuri, poz };
}
const culRho = r => r==null ? 'var(--panel2)' : r>=0.7 ? `color-mix(in srgb,var(--neg) ${Math.round(45+50*(r-0.7)/0.3)}%,var(--panel2))` : r>=0.4 ? `color-mix(in srgb,var(--warn) ${Math.round(30+40*(r-0.4)/0.3)}%,var(--panel2))` : r>=0 ? `color-mix(in srgb,var(--flat) ${Math.round(10+25*r/0.4)}%,var(--panel2))` : `color-mix(in srgb,var(--acc) ${Math.round(20+50*Math.min(-r,1))}%,var(--panel2))`;
// Diversificarea reală, pe înțeles (v0.22): câte „pariuri” independente ai de fapt, ce grupuri se mișcă împreună,
// cât te-ar costa o scădere a celui mai mare grup și ce ar ajuta. Harta tuturor perechilor rămâne la „Detalii”.
function corelatiiHTML(c){
  if (!c) return `<div class="card sub">Ai nevoie de cel puțin două poziții cu cel puțin 6 luni de prețuri.</div>`;
  const s = c.poz.map(p=>p.symbol), n = s.length, sc = x => esc(x.replace(/\..*$/,'').slice(0,4)), T = SNAP.totalRON, ne = Math.max(1, Math.round(c.ne));
  const inGrup = new Set(c.grupuri.flatMap(g=>g.s)), singure = c.poz.filter(p=>!inGrup.has(p.symbol)).map(p=>p.symbol);
  const g0 = c.grupuri[0], pierd = g0 ? T*g0.pondere/100*0.2 : 0;
  const bila = (txt, w, k) => `<span class="bila" style="--k:var(${k});--w:${Math.max(28, Math.min(84, 22+Math.sqrt(w)*9))}px">${txt}</span>`;
  return `<div class="sec"><h2>Ce se mișcă împreună ${q('corelatie')}</h2></div><div class="card">
    <div class="lbl">Diversificare reală</div>
    <div style="font-size:var(--t3);line-height:1.5;margin:4px 0 12px">Ai <b>${n} poziții</b>, dar se comportă ca <b class="fd" style="font-size:var(--t4)">~${ne}</b> ${ne===1?'expunere independentă':'expuneri independente'}.
      <span class="sub" style="display:block;margin-top:4px">${c.ne<n/3?'Multe poziții urcă și coboară împreună: e ca și cum ai avea mai puține, dar mai mari.':c.ne<n/1.7?'O parte din poziții se mișcă împreună.':'Pozițiile se mișcă destul de independent: o scădere la una nu le trage după ea pe celelalte.'}</span></div>
    <div class="bile">${c.grupuri.map((g,i)=>bila(`${g.s.map(sc).join(' · ')}<small>${nf(g.pondere,0)}%</small>`, g.pondere, i?'--warn':'--neg')).join('')}${singure.map(x=>bila(`${sc(x)}<small>${nf(c.poz.find(p=>p.symbol===x).pondere,0)}%</small>`, c.poz.find(p=>p.symbol===x).pondere, '--acc')).join('')}</div>
    <div class="sub" style="margin-top:8px">Pozițiile din același grup s-au mișcat asemănător în ultimul an, pe baza variațiilor săptămânale.</div>
    ${g0?`<div class="al" style="margin-top:12px;border-left-color:var(--neg)"><b>Ce înseamnă pentru tine:</b> ${g0.s.map(esc).join(', ')} au împreună ${nf(g0.pondere,1)}% din portofoliu. Dacă grupul scade cu 20% (o corecție obișnuită pentru tehnologie), pierzi aproximativ <b>${S.privat?'•••':nf(pierd,0)} lei</b> dintr-odată, ca și cum ar fi o singură acțiune.</div>
    <div class="sug">${ic('bec')}<span>Ce ajută: banii noi în ${esc(P().etfBaza||'VWCE')} sau într-un sector pe care nu-l ai (Plan → Idei noi). Nu trebuie să vinzi nimic: fiecare depunere în altă parte micșorează bula cea mare.</span></div>`
    :`<div class="sub" style="margin-top:12px">Nicio grupare de acțiuni care să se miște aproape identic.</div>`}
    <details class="dd" style="margin:12px 0 0;background:var(--panel2)"><summary><span class="tx"><b>Detalii: toate perechile</b><small>corelația fiecărei perechi, pe ultimul an</small></span><span class="chev">${ic('jos')}</span></summary><div class="ddb">
    <div class="hm" style="grid-template-columns:38px repeat(${n},1fr)"><span></span>${s.map(x=>`<b class="hx">${sc(x)}</b>`).join('')}
      ${s.map(a=>`<b class="hy">${sc(a)}</b>${s.map(b=>`<i title="${esc(a)} · ${esc(b)}: ${nf(c.K.M[a][b],2)}" ${a===b?'':`data-c="${A('arataRho',a,b,nf(c.K.M[a][b],2),rhoText(c.K.M[a][b]))}"`} style="background:${a===b?'var(--line)':culRho(c.K.M[a][b])}"></i>`).join('')}`).join('')}</div>
    <div class="sub num" id="hmv" style="margin-top:8px;min-height:1.4em">Atinge un pătrat ca să vezi perechea și corelația.</div><div class="leg" style="margin-top:8px"><span><i style="background:${culRho(0.9)};height:10px;width:10px;border-radius:3px"></i>se mișcă la fel</span><span><i style="background:${culRho(0.55)};height:10px;width:10px;border-radius:3px"></i>parțial</span><span><i style="background:${culRho(0.15)};height:10px;width:10px;border-radius:3px"></i>independent</span></div>
    <div class="sub" style="margin-top:8px">Corelația merge de la −1 la 1: 1 înseamnă că se mișcă identic, 0 că nu au legătură. Peste 0,7 le socotim în același grup.</div></div></details>
</div>`;
}
// v0.79: cu bilanțul complet (toate conturile), câștigul real stă primul; estimarea din serie rămâne dedesubt
function randamentHTML(){ const bl = bilantBani();
  if (bl?.total && bl.toate) return bilantHTML() + `<div class="card" style="margin-top:12px"><div class="sub">${inflatieDescriere()}</div><button class="link" style="margin-top:8px" data-c="${A('verificareFoaie')}">Verifică cifrele pe altă cale ›</button></div>`;
  return randamentEstimatHTML() + bilantHTML(); }
function randamentEstimatHTML(){
  const cont = S.cont || 'toate', r = randamentAfisat(cont);
  const t212 = cont==='toate' && r.estimat ? randamentAfisat('Trading 212') : null;
  const titlu = `<div class="sec"><h2>Randamentul tău ${q('xirr')}</h2></div>`;
  return titlu + `<div class="card">${Number.isFinite(r.v)?`<div class="row"><div><div class="lbl">${esc(r.cont==='toate'?'Portofoliu':r.cont)} · ${esc(r.et)}${r.estimat?' · estimat':''}</div>
    <div class="hero fd ${cls(r.v)}" style="font-size:var(--t6)">${sg(r.v,1)}<small>%</small></div></div>
    ${r.vwce?`<div><div class="lbl">${RP()} · aceleași fluxuri</div><b>${sg(r.vwce.v,1)}%</b></div>`:''}</div>
    <div class="sub" style="margin-top:8px">${esc(r.motiv)} · ${ziRo(r.de)} – ${ziRo(r.pana)}. ${r.estimat?'Istoricul reconstituit poate omite poziții închise și dividende.':'Numerarul neinvestit și depunerile în cont sunt separate.'}</div>
    ${r.partial?'<div class="sub">Randamentul combinat nu are date suficiente.</div>':''}
    ${Number.isFinite(t212?.v) && !t212.estimat?`<div class="sub">Trading 212 separat · ${sg(t212.v,1)}% ${esc(t212.et)} · XIRR</div>`:''}`:`<div class="sub">${esc(r.motiv)}</div>`}
    <div class="sub" style="margin-top:8px">${inflatieDescriere()}</div>
    <button class="link" style="margin-top:8px" data-c="${A('verificareFoaie')}">${r.deVerificat?'<b style="color:var(--neg)">Estimarea nu se potrivește cu brokerul.</b> ':''}Verifică pe altă cale ›</button></div>`;
}
function costuriHTML(){
  const c = SNAP.costuri; if (!c) return `<div class="sec"><h2>Costuri ${q('costuri')}</h2></div><div class="card sub">Apare după prima analiză cu istoricul tranzacțiilor.</div>`;
  return `<div class="sec"><h2>Costuri ${q('costuri')}</h2></div><div class="card">
    <div class="tier num" style="margin-top:0"><div><b>${S.privat?'•••':nf(c.platite,2)}</b><span>lei plătiți până acum</span></div><div><b>${S.privat?'•••':nf(c.totalAn,0)}</b><span>lei pe an, estimat</span></div><div><b>${nf(c.procentAn,2)}%</b><span>din portofoliu, pe an</span></div></div>
    <div class="kv num" style="margin-top:12px"><span>Comision valutar plătit (Trading 212)</span><span>${lei(c.platiteFX)}</span><span>Costul anual al ETF-urilor (TER, VWCE 0,14%)</span><span>${lei(c.ter)}</span>
      <span>Comision valutar la depunerile lunare</span><span>${lei(c.fxAn)}</span></div>
    ${c.complet?'':'<div class="sub" style="margin-top:8px">Istoricul Trading 212 încă se adună.</div>'}</div>`;
}
function dividendeHTML(){
  const d = SNAP.dividende; if (!d) return `<div class="sec"><h2>Dividende ${q('dividende')}</h2></div><div class="card sub">Apare după prima analiză.</div>`;
  const mx = Math.max(...(d.peActiune||[]).map(x=>x.lei),0.01);
  return `<div class="sec"><h2>Dividende ${q('dividende')}</h2></div><div class="card">
    <div class="tier num" style="margin-top:0"><div><b>${S.privat?'•••':d.incasateAn || d.complet ? nf(d.incasateAn,2) : '–'}</b><span>lei din istoricul Trading 212, anul ăsta</span></div><div><b>${S.privat?'•••':Number.isFinite(d.netAn)?nf(d.netAn,0):'–'}</b><span>lei pe an, estimat net</span></div><div><b>${nf(d.randament,2)}%</b><span>randament brut estimat din dividende</span></div></div>
    ${(d.peActiune||[]).length?`<div style="margin-top:12px">${d.peActiune.map(x=>`<div class="dv" style="grid-template-columns:58px 1fr auto"><b>${esc(x.symbol)}</b><div class="t" style="--x:0"><i style="background:var(--pos);left:0;width:${x.lei/mx*100}%"></i></div><span class="num sub" style="text-align:right">${nf(x.randDiv,2)}% · ${S.privat?'•••':nf(x.net ?? x.lei,2)} lei net</span></div>`).join('')}</div>`:''}
    <div class="sub" style="margin-top:8px">Estimarea înmulțește randamentul indicat pentru fiecare acțiune cu valoarea poziției. Suma netă aplică ipotezele fiscale din motor. ${d.complet?'Încasările afișate sunt cele din Trading 212.':'Istoricul încasărilor Trading 212 este indisponibil sau incomplet.'}</div>
    ${calendarDivHTML()}
    ${d.faraPermisiune?`<div class="al" style="margin-top:12px">Ca să vezi dividendele încasate, bifează la cheia Trading 212 și „History - Dividends”.</div>`:''}
    ${(d.ultimele||[]).length?`<div class="lbl" style="margin:16px 0 4px">Ultimele încasări</div><div class="kv num">${d.ultimele.slice(0,6).map(x=>`<span>${esc(x.symbol)} · ${ziRo(x.data,false)}</span><span class="pos">+${S.privat?'•••':nf(x.lei,2)} lei</span>`).join('')}</div>`:''}
</div>`;
}
// ---- Alertele de preț: stau în profil (criptat), le verifică analiza din GitHub ----
const alerte = () => profilUser().alerte || [];
const atinse = () => ({ ...(SNAP?.alerteAtinse||{}), ...(intraValid()?INTRA.alerteAtinse||{}:{}) });
const pretAcum = p => (intraValid() ? INTRA.pozitii.find(x=>x.symbol===p.symbol)?.pret : null) ?? p.ind?.pret;
function alerteHTML(p){
  const al = alerte().filter(a=>a.s===p.symbol), at = atinse(), pr = pretAcum(p), d = DET.ad || 'sub';
  return `<div class="sec"><h2>Alertă de preț</h2></div><div class="card">
    ${al.length?al.map(a=>{ const k=`${a.s}:${a.d}:${a.p}`, dist=pr?(a.p/pr-1)*100:null;
      return `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b class="${a.d==='sub'?'down':'up'}">${TRI(a.d!=='sub')} ${a.d==='sub'?'sub':'peste'} ${nf(a.p)}</b> <span class="sub">${at[k]?`atinsă pe ${ziRo(at[k],false)}`:dist!=null?`mai e ${sg(dist,1)}%`:''}</span></span><button class="link" style="color:var(--mut)" data-c="${A('stergeAlerta',a.s,a.d,a.p)}">Șterge</button></div>`; }).join('')
      :'<div class="sub" style="margin-bottom:8px">Primești o notificare când prețul trece pragul. Verificarea se face din oră în oră, în timpul ședinței.</div>'}
    <div class="seg lat" style="margin-top:12px">${[['sub','Când scade sub'],['peste','Când urcă peste']].map(([k,t])=>`<button class="${d===k?'on':''}" data-c="${A('detAd',k,p.symbol)}">${t}</button>`).join('')}</div>
    <div style="display:flex;gap:8px;align-items:center;margin-top:8px"><input id="apret" type="number" inputmode="decimal" step="0.01" style="flex:1 1 auto;min-width:0;margin:0" value="${pr?(+(pr*(d==='sub'?0.9:1.1)).toPrecision(4)):''}" aria-label="Prețul alertei, în ${esc(p.moneda||'')}">
      <button class="btn sm" style="flex:none;margin:0;padding:0 20px" data-c="${A('adaugaAlerta',p.symbol)}">Adaugă</button></div>
    <div class="sub" style="margin-top:8px">Preț în ${esc(p.moneda||'moneda acțiunii')}${pr?`, acum ${nf(pr)}`:''}.</div></div>`;
}
async function scrieAlerte(lista, sym){
  if (doarCitire()) return;
  const u = profilUser(); V.profil = { ...u, alerte:lista, sincronizat:false }; syncDetecteaza(); // v0.55: păstrează ținta ETF proprie, ETF-urile alese și deciziile (înainte se pierdeau la o alertă nouă)
  await salveazaSeif(); vib(); detaliu(sym, DET.zile); await sincronizeazaProfil('profil');
}
function adaugaAlerta(sym){
  const p = +String($('apret').value).replace(',','.'), d = DET.ad || 'sub';
  if (!(p>0)) { toast('Scrie un preț.'); return; }
  if (alerte().length >= 30) { toast('Ai deja 30 de alerte.'); return; }
  scrieAlerte([...alerte().filter(a=>!(a.s===sym&&a.d===d&&a.p===p)), {s:sym, d, p}], sym);
}
function stergeAlerta(s, d, p){ scrieAlerte(alerte().filter(a=>!(a.s===s&&a.d===d&&a.p===p)), s); }
// ===== Analiză: galaxia, sănătatea și concluziile pe grupe, fiecare cu detaliile ei =====
function deschideSect(k){
  if (k==='scoala') { go('invata'); return; }
  const O = sectiuniAnaliza();
  openSheet(`<div class="grab"></div>${O[k]||''}${k==='jurnal'&&O.dubluri?O.dubluri:''}<button class="btn ghost" style="margin-top:16px" data-c="${A('closeSheet')}">Închide</button>`);
}
const tile = (k, ico, titlu, val, sub, viz='', lat='') => `<button class="tile ${lat}" data-c="${A('deschideSect',k)}"><div class="th">${ic(ico)}<span>${titlu}</span></div><div class="tv fd num">${val==='–'?'<span class="tgol">încă nimic</span>':val}</div>${sub?`<div class="sub">${sub}</div>`:''}${viz}</button>`;
// ===== Galaxia ta (v0.50): un sistem solar realist în nucleul unei galaxii spirale =====
// Soarele e ETF-ul de bază (mărimea = ponderea ETF-urilor), orbitele sunt sectoarele (roșii peste plafon), planetele sunt
// acțiunile (mărimea = ponderea, inel = peste plafonul pe acțiune), lunile sunt dividendele pe an, aura roșie = sub nivelul
// de alertă, aura portocalie/albastră = RSI peste 70/sub 30. Planetele sunt randate pixel cu pixel (zgomot fractal, lumină
// dinspre soare, atmosferă); fiecare sector are o familie de planete reale, iar în sector fiecare acțiune arată altfel.
// Galaxia din spate e decor. Tragi = rotești și înclini; atingi = alegi; „Concentrare” evidențiază depășirile de plafoane.
const GX = { on:false, raf:0 };
function galaxieHTML(){
  const optiuni = [...new Set(SNAP.pozitii.filter(p=>!p.virtual && !p.etf).map(p=>p.symbol))].sort((a,b)=>a.localeCompare(b));
  return `<div class="gx" data-noswipe><div class="gx-scena"><div class="gx-cer" aria-hidden="true"></div><canvas id="gxbg" aria-hidden="true"></canvas><canvas id="gxc" aria-label="Harta portofoliului: soarele reprezintă ETF-urile, planetele sunt acțiunile, orbitele sunt sectoarele"></canvas></div>
    <div class="gxtop"><label for="gxPozitie">Poziție</label><select id="gxPozitie" aria-label="Alege o poziție pe hartă" data-ch="${A('gxSelecteaza','$val')}"><option value="">Alege o poziție</option><option value="ETF">ETF-uri</option>${optiuni.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select><span class="gxd" id="gxd"></span><button class="gxb" id="gxp" type="button" aria-pressed="false" aria-controls="gxi" data-c="${A('gxConcentrare')}">${ic('scut')}<span>Concentrare</span></button></div>
    </div>`;
}
function gxCul(n){ return cssv(n) || '#5aa2ff'; }
const gxRng = seed => { let s = (seed * 48271 + 12345) % 2147483647 || 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
function gxZgomot(seed){
  const r = gxRng(seed), P = new Uint8Array(512), V = new Float32Array(256); for (let i=0;i<256;i++) { P[i]=i; V[i]=r(); }
  for (let i=255;i>0;i--) { const j=(r()*(i+1))|0, t=P[i]; P[i]=P[j]; P[j]=t; } for (let i=0;i<256;i++) P[i+256]=P[i];
  const n = (x,y) => { const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, a=xi&255, b=yi&255, s=t=>t*t*(3-2*t), u=s(xf), v=s(yf), q=(i,j)=>V[P[P[(a+i)&255]+((b+j)&255)]];
    return (q(0,0)*(1-u)+q(1,0)*u)*(1-v)+(q(0,1)*(1-u)+q(1,1)*u)*v; };
  return (x,y,o=5) => { let s=0,a=0.5,f=1,t=0; for (let i=0;i<o;i++) { s+=a*n(x*f,y*f); t+=a; a*=0.5; f*=2.03; } return s/t; };
}
// familiile de planete, pe sectoare (după mărimea sectorului); în același sector, fiecare acțiune primește alt tip
const GX_FAM = [['jupiter','fierbinte','saturn','gazalb','crem','bruma'], ['saturn','titan','crem'], ['neptun','gazalb'], ['uranus','bruma'], ['pamant','venus'], ['marte','mercur'], ['venus','titan'], ['mercur','marte']];
const GX_ATM = { jupiter:[255,220,180], fierbinte:[255,170,120], saturn:[255,230,190], crem:[255,240,210], bruma:[200,230,210], gazalb:[130,170,255], titan:[255,190,120], neptun:[110,160,255], uranus:[170,230,240], pamant:[120,170,255], venus:[255,235,190], marte:[255,170,130], mercur:[220,220,220] };
const gxHs = (x,y) => { const v = Math.sin(x*127.1+y*311.7)*43758.5453; return v-Math.floor(v); };
// cratere: două scări, cu marginea ridicată și fundul mai întunecat (v0.68)
function gxCrat(c, lon, lat, sd, forta){ let m = 0;
  for (const sc of [9, 21]) { const X = lon*sc+sd, Y = lat*sc*1.3, ix = Math.floor(X), iy = Math.floor(Y);
    for (let dx=-1; dx<=1; dx++) for (let dy=-1; dy<=1; dy++) { const cx = ix+dx, cy = iy+dy; if (gxHs(cx,cy) < .5) continue;
      const ox = cx+.15+.7*gxHs(cx+7.1,cy), oy = cy+.15+.7*gxHs(cx,cy+3.3), rr = .16+.3*gxHs(cx+1.3,cy+9.7), d = Math.hypot(X-ox,Y-oy)/rr;
      if (d < 1.3) m += (d < 1 ? -(1-d*d)*.55 : 0) + Math.exp(-((d-1)*(d-1))/.014)*.5; } }
  const k = 1+m*forta; return [c[0]*k, c[1]*k, c[2]*k]; }
function gxAlbedo(tip, fb, fb2, lon, lat, sd){
  const mix = (a,b,t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
  const benzi = (pal,k,turb) => { const v=lat*k+(fb(lon*1.6+sd,lat*5)-0.5)*turb, f=(Math.sin(v)*0.5+0.5)*(pal.length-1), i=Math.min(pal.length-2,f|0); return mix(pal[i],pal[i+1],f-i); };
  switch (tip) {
    case 'jupiter': { let c = benzi([[132,94,70],[196,160,122],[232,214,186],[178,128,92],[222,196,160]], 9, 3.2); const dx=(lon-0.9)*1.1, dy=(lat+0.38)*2.6, d=dx*dx+dy*dy; return d<0.09 ? mix([196,92,62], c, Math.min(1,d/0.09)**2) : c; }
    case 'fierbinte': return benzi([[92,34,24],[160,72,42],[212,124,72],[124,48,32]], 8, 3);
    case 'saturn': return benzi([[206,182,138],[228,210,168],[190,160,112],[236,222,186]], 7, 1.6);
    case 'crem': return benzi([[214,200,172],[238,228,204],[200,182,150]], 6, 1.2);
    case 'bruma': return benzi([[118,134,120],[160,172,150],[100,116,112],[182,188,166]], 7, 2);
    case 'gazalb': return benzi([[30,50,110],[62,92,172],[112,142,212],[42,70,142]], 8, 2.6);
    case 'titan': return mix([196,128,50], [232,172,84], fb(lon*1.2+sd, lat*2.2, 3));
    case 'neptun': { const c = mix([34,66,168],[74,120,220], fb(lon*2+sd,lat*3)); return fb2(lon*4,lat*14) > 0.68 ? mix(c,[230,240,255],0.7) : c; }
    case 'uranus': return mix([150,210,220],[196,236,238], fb(lon+sd,lat*4,3)*0.8);
    case 'venus': return mix([214,182,122],[246,228,176], fb(lon*1.5+fb2(lon,lat)*2+sd, lat*3, 4));
    case 'pamant': { const h=fb(lon*1.4+sd,lat*1.4); let c = h>0.55 ? mix([86,118,60],[150,128,84],(h-0.55)*4) : mix([14,44,110],[30,86,160],h*1.6); if (Math.abs(lat)>1.2) c=[236,242,248];
      return c; }
    case 'mercur': return gxCrat(mix([104,100,96],[172,166,158], fb(lon*2.4+sd,lat*2.4)), lon, lat, sd, .5);
    default: { let c = gxCrat(mix([150,70,40],[214,120,72], fb(lon*1.8+sd,lat*1.8)), lon, lat, sd, .32); if (Math.abs(lat)>1.3) c = mix(c,[240,236,230],0.8); return c; }
  }
}
// harta suprafeței (longitudine × latitudine), calculată o singură dată pe planetă; randarea unei fețe doar o citește
// și pune lumina, de ~20 de ori mai repede decât zgomotul fractal pe fiecare pixel
function gxHarta(tip, sd){ return GX.harti?.get(tip+'|'+sd.toFixed(2)) || null; }
// hărțile se construiesc în fundal, rând cu rând, în felii de ~5 ms (fără sacadări); până sunt gata, planeta e un disc umbrit
function gxHartaCere(tip, sd){
  const k = tip+'|'+sd.toFixed(2); GX.harti = GX.harti || new Map(); GX.hCoada = GX.hCoada || new Map(); if (GX.harti.has(k) || GX.hCoada.has(k)) return;
  const MW = 512, MH = 256, d = new Uint8ClampedArray(MW*MH*3), fb = GX.zg1 || (GX.zg1 = gxZgomot(17)), fb2 = GX.zg2 || (GX.zg2 = gxZgomot(43)), pam = tip==='pamant', cm = pam ? new Uint8Array(MW*MH) : null, kl = pam ? new Uint8Array(MW*MH) : null; let y = 0;
  GX.hCoada.set(k, () => { const t0 = performance.now();
    for (; y<MH && performance.now()-t0 < 4; y++) { const la = (0.5 - (y+0.5)/MH)*Math.PI; for (let x=0; x<MW; x++) { const lo = ((x+0.5)/MW)*2*Math.PI - Math.PI, a = gxAlbedo(tip, fb, fb2, lo, la, sd), det = 0.92+0.16*fb2(lo*9+sd, la*9, 3), i = (y*MW+x)*3;
      d[i] = a[0]*det; d[i+1] = a[1]*det; d[i+2] = a[2]*det;
      if (pam) { const hh = fb(lo*1.4+sd, la*1.4), nr = fb2(lo*2.2+3, la*2.6); if (hh > .56 && Math.abs(la) < 1.15 && fb2(lo*26+sd, la*26) > .62) cm[y*MW+x] = 255; kl[y*MW+x] = nr > .54 ? Math.min(255, (nr-.54)*5.5*255) : 0; } } }
    if (y >= MH) { GX.harti.set(k, { d, MW, MH, c: cm, k: kl }); GX.hCoada.delete(k); return true; } return false; });
  // v0.80: felii de 4 ms cu o pauză de 8 ms între ele (atingerile și cadrele trec printre ele); cât derulezi, construirea așteaptă
  if (!GX.hRuleaza) { GX.hRuleaza = true;
    const pas = () => { if (performance.now() - (GX.derulat||0) < 250) { setTimeout(pas, 120); return; }
      const [k0, f] = GX.hCoada.entries().next().value || []; if (!f) { GX.hRuleaza = false; return; } f(); setTimeout(pas, 8); }; setTimeout(pas, 0); }
}
// o planetă randată pixel cu pixel, cu lumina venind din unghiul „ung” (soarele)
function gxSfera(tip, sd, r, ung, px1 = 2, faza = 0, inel = false){
  // px1 = pixeli reali pe punct (densitatea ecranului × 1,25): planeta se randează la rezoluția telefonului, nu mărită
  const Z = Math.ceil(r*2*px1)+2, o = document.createElement('canvas'); o.width = o.height = Z; const c = o.getContext('2d'), img = c.createImageData(Z,Z), R = Z/2-1;
  const H = gxHarta(tip, sd); if (!H) return null; const atm = GX_ATM[tip] || [255,255,255], MW = H.MW, MH = H.MH, hd = H.d, cm = H.c, kl = H.k;
  let L = [Math.cos(ung)*0.96, Math.sin(ung)*0.96, 0.28]; const ln = Math.hypot(...L); L = L.map(v=>v/ln); const til = 0.15, ct = Math.cos(til), stl = Math.sin(til);
  const NR = [-.208,-.931,.300], crep = /^(pamant|venus|titan|neptun|uranus|gazalb)$/.test(tip), hv = [L[0],L[1],L[2]+1], hl = Math.hypot(...hv); hv[0]/=hl; hv[1]/=hl; hv[2]/=hl;
  const dl = L[0]*NR[0]+L[1]*NR[1]+L[2]*NR[2];
  for (let py=0; py<Z; py++) for (let px=0; px<Z; px++) { const nx=(px+0.5-Z/2)/R, ny=(py+0.5-Z/2)/R, d2=nx*nx+ny*ny; if (d2>1) continue; const i=(py*Z+px)*4;
    const nz=Math.sqrt(1-d2), yy=ny*ct-nx*stl, xx=nx*ct+ny*stl, lo=Math.atan2(xx,nz), la=Math.asin(Math.max(-1,Math.min(1,-yy)));
    const u0=(lo+Math.PI)/(2*Math.PI), mx = ((u0+faza)*MW|0)%MW, my = Math.min(MH-1, ((0.5-la/Math.PI)*MH)|0), j = (my*MW+mx)*3;
    let cr=hd[j], cg=hd[j+1], cb=hd[j+2]; const mare = tip==='pamant' && cb > cr*1.5; let nor = 0;
    if (kl) { const mx2 = ((u0+faza*1.35)*MW|0)%MW; nor = kl[my*MW+mx2]/255; if (nor>0) { const k=nor*.93; cr += (246-cr)*k; cg += (248-cg)*k; cb += (252-cb)*k; } }
    const dif=Math.max(0, nx*L[0]+ny*L[1]+nz*L[2]), lum0=0.1+dif*1.04*(0.52+0.48*Math.sqrt(nz)), rim=Math.pow(1-nz,2.3)*Math.max(0,dif+0.16)*1.03;
    let shad = 1; if (inel && Math.abs(dl) > .03) { const tt = -(nx*NR[0]+ny*NR[1]+nz*NR[2])/dl; if (tt > 0) { const hx=nx+tt*L[0], hy=ny+tt*L[1], hz=nz+tt*L[2], rr=Math.hypot(hx,hy,hz); if (rr > 1.34 && rr < 2.2) shad = .36; } }
    const lum = lum0*shad; let rr_ = cr*lum+atm[0]*rim*shad, gg_ = cg*lum+atm[1]*rim*shad, bb_ = cb*lum+atm[2]*rim*shad;
    if (crep) { const tw = Math.max(0, 1-Math.abs(dif-.12)/.16)*.3*shad, tc = tip==='pamant' ? [255,140,90] : tip==='venus'||tip==='titan' ? [255,200,120] : atm; rr_ += tc[0]*tw*.5; gg_ += tc[1]*tw*.5; bb_ += tc[2]*tw*.5; }
    if (mare && nor < .3) { const sp = Math.pow(Math.max(0, nx*hv[0]+ny*hv[1]+nz*hv[2]), 80)*(1-nor*3)*shad; rr_ += 255*sp*.7; gg_ += 245*sp*.7; bb_ += 225*sp*.7; }
    if (cm && cm[my*MW+mx] && dif < .12 && nor < .45) { const nite = (.12-dif)/.12*(1-nor*2.2); rr_ += 255*nite*.95; gg_ += 190*nite*.95; bb_ += 105*nite*.95; }
    img.data[i]=Math.min(255,rr_); img.data[i+1]=Math.min(255,gg_); img.data[i+2]=Math.min(255,bb_); const marg=(1-Math.sqrt(d2))*R; img.data[i+3]=marg<1?255*marg:255; }
  c.putImageData(img,0,0); return o;
}
function gxSoare(rs, px1 = 2){
  const Z = Math.ceil(rs*2*px1)+2, o = document.createElement('canvas'); o.width = o.height = Z; const c = o.getContext('2d'), img = c.createImageData(Z,Z), R = Z/2-1, fb = GX.zg3 || (GX.zg3 = gxZgomot(77));
  for (let py=0; py<Z; py++) for (let px=0; px<Z; px++) { const nx=(px+0.5-Z/2)/R, ny=(py+0.5-Z/2)/R, d2=nx*nx+ny*ny; if (d2>1) continue; const i=(py*Z+px)*4;
    const nz=Math.sqrt(1-d2), ld=0.42+0.58*Math.pow(nz,0.6), gr=0.86+0.28*fb(nx*9,ny*9,4);
    img.data[i]=Math.min(255,255*ld*gr); img.data[i+1]=Math.min(255,(196+58*nz)*ld*gr); img.data[i+2]=Math.min(255,(120+130*nz*nz)*ld*gr); img.data[i+3]=d2>0.97?255*(1-d2)/0.03:255; }
  c.putImageData(img,0,0); return o;
}
// Galaxia de fundal este o ilustrație. Discul luminos se pictează o dată și se deplasează separat de hartă.
function gxDisc(){
  const img = document.createElement('canvas'), w=640, h=360, r=gxRng(72119);
  img.width=w; img.height=h;
  const c=img.getContext('2d');
  c.translate(w*.57,h*.46); c.rotate(-.43); c.scale(1,.41);
  const ceata = (x,y,raza,culoare) => {
    const g=c.createRadialGradient(x,y,0,x,y,raza);
    g.addColorStop(0,culoare); g.addColorStop(1,'#0000');
    c.fillStyle=g; c.fillRect(x-raza,y-raza,raza*2,raza*2);
  };
  ceata(0,0,126,'#e5a89232'); ceata(0,0,51,'#ffe5b94c');
  const nori = ['#e7a9a012','#b892df19','#879bea16','#d1b3db11'];
  for (let i=0;i<1650;i++) {
    const d=9+Math.pow(r(),.8)*350, brat=i%3, a=brat*Math.PI*2/3+Math.log1p(d/23)*1.32+(r()-.5)*(.16+d/540);
    const x=Math.cos(a)*d, y=Math.sin(a)*d, s=r();
    if (i%10===0) ceata(x,y,8+r()*25,nori[i%nori.length]);
    c.fillStyle=s>.94?'#fce5cc90':s>.6?'#b4c6ff43':'#eec7e633';
    const marime=.55+1.9*s*s*s; c.fillRect(x,y,marime,marime*1.65);
  }
  return img;
}


// ===== v0.68: fundal de galaxie randat live (WebGL). Spirală cu bară și patru brațe, benzi de praf, regiuni de stele noi, stele pe trei adâncimi.
// Sistemul tău stă pe un braț mic, ca Soarele pe brațul Orion; galaxia se rotește foarte lent în jurul lui. Dacă WebGL lipsește, rămâne discul pictat.
const GX_VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const GX_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uR;uniform float uT;uniform float uS;uniform float uPhi;uniform float uTilt;uniform vec2 uPar;uniform float uDim;uniform vec3 uMood;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h(p),h(p+17.31));}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
vec3 tcol(float k){return mix(mix(vec3(.62,.72,1.),vec3(1.,.97,.92),smoothstep(0.,.45,k)),mix(vec3(1.,.97,.92),vec3(1.,.66,.4),smoothstep(.45,1.,k)),step(.45,k));}
vec3 field(vec2 fc,float scale,float seed,float dens,float par){
  vec2 q=fc/scale+uPar*par*uR.y/scale*.5+seed;vec2 i=floor(q),f=fract(q);
  float r=h(i+seed);if(r>dens)return vec3(0.);
  vec2 o=.2+.6*h2(i+seed*3.1);float d=length((f-o)*scale);
  float m=pow(h(i*1.7+seed),5.);float sz=.55+1.3*m;
  float tw=.82+.18*sin(uT*(.6+3.*h(i+9.))+h(i)*50.);
  float a=exp(-d*d/(sz*sz))*(.25+1.3*m)*tw;
  return tcol(h(i+4.4))*a;
}
void main(){
  vec2 fc=gl_FragCoord.xy;
  vec2 u=(fc-.5*uR)/uR.y;
  vec2 pu=u+uPar*.03;
  vec2 v=vec2(pu.x,pu.y/uTilt)*uS;
  v=rot(v,uPhi);
  vec2 g=v+vec2(.52,0.);
  float r=length(g);
  float a=atan(g.y,g.x);
  float th=a-3.85*log(r/.68+.0001);
  float arms=clamp(.5+.5*(.7*cos(2.*th)+.5*cos(4.*th)),0.,1.);
  float armS=pow(arms,2.3)*smoothstep(.2,.4,r);
  float armW=mix(armS,.3,smoothstep(.5,1.1,r)*.2);
  float disc=exp(-r/.25);
  float bulge=exp(-pow(r/.13,1.4))*1.5;
  vec2 bq=rot(g,.4);
  float bar=exp(-pow(abs(bq.x)/.26,3.)-pow(abs(bq.y)/.085,2.))*1.25;
  float warp=fbm(g*5.+uT*.008);
  float clump=fbm(g*12.+warp*2.);
  float fine=fbm(g*34.+warp);
  float lane=pow(.5+.5*cos(2.*th-.9),3.);
  float dust=smoothstep(.42,.78,fbm(g*8.+3.))*lane*smoothstep(.08,.35,r);
  float dust2=smoothstep(.5,.8,fbm(g*19.+11.))*smoothstep(.1,.5,r)*.5;
  float stars=disc*(.12+1.55*armW)*(.5+.9*clump)*(.8+.4*fine);
  vec2 sd=rot(g-vec2(.52,0.),-.3);
  stars+=exp(-sd.y*sd.y/.0012-sd.x*sd.x/.02)*.85*(.6+clump);
  vec3 armCol=mix(vec3(.5,.66,1.),vec3(.7,.58,1.),fbm(g*3.+7.));
  armCol=mix(armCol,uMood,.16);
  vec3 old=vec3(1.,.78,.5);
  vec3 col=armCol*stars*1.25+old*(bulge+bar)*(.88+.24*clump)+old*disc*.16;
  col*=1.-.8*dust;
  col*=1.-.35*dust2*armW;
  float hii=smoothstep(.7,.9,fbm(g*26.))*armW*disc*3.;
  col+=vec3(1.,.36,.55)*hii;
  float knots=smoothstep(.8,.95,fbm(g*40.+5.))*armW*disc*2.;
  col+=vec3(.55,.7,1.)*knots;
  col=1.-exp(-col*1.65);
  col*=smoothstep(1.3,.95,r);
  col*=uDim;
  vec3 sf=field(fc,11.,1.,.16,.2)+field(fc,19.,5.,.12,.5)+field(fc,34.,9.,.09,1.)*1.2;
  float inG=(stars*1.5+bulge)*.55;
  col+=sf*(.7+inG);
  vec3 neb=vec3(.22,.12,.34)*fbm(u*3.+uPhi*.2+vec2(4.))*.14+vec3(.08,.16,.3)*fbm(u*2.2-7.)*.12;
  col+=neb*uDim;
  col+=(h(fc)-.5)/180.;
  col=max(col,0.);
  float al=clamp(max(col.r,max(col.g,col.b)),0.,1.);
  gl_FragColor=vec4(min(col,al),al);
}`;
function gxBgInit(cv){
  try {
    const gl = cv.getContext('webgl', { premultipliedAlpha:true, antialias:false, alpha:true, powerPreference:'low-power' }); if (!gl) return null;
    const mk = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('shader'); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, GX_VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, GX_FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uR','uT','uS','uPhi','uTilt','uPar','uDim','uMood'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
    return { cv, q: GX.calit ?? (GX_LIN ? .9 : .8), size(W, H, dpr){ const q = Math.min(dpr, GX_LIN ? 2 : 1.25) * this.q; cv.width = Math.max(2, Math.round(W*q)); cv.height = Math.max(2, Math.round(H*q)); },
      draw(t, phi, tilt, par, dim, mood, zoom){ gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.uR, cv.width, cv.height); gl.uniform1f(U.uT, t); gl.uniform1f(U.uS, zoom||2.05); gl.uniform1f(U.uPhi, phi); gl.uniform1f(U.uTilt, tilt);
        gl.uniform2f(U.uPar, par[0], par[1]); gl.uniform1f(U.uDim, dim); gl.uniform3f(U.uMood, mood[0], mood[1], mood[2]); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
  } catch (e) { return null; }
}

const gxRazaETF = p => (9+17*Math.sqrt(Math.max(p,0)/50))/170;
function gxDate(){
  const pr = P(), etf = SNAP.pozitii.filter(p=>p.etf), etfP = etf.reduce((a,p)=>a+p.pondere,0);
  const sect = BUCKETE().filter(b=>!b.n.startsWith('ETF')), cnt = b => SNAP.pozitii.filter(p=>!p.etf && p.tema===b.n).length;
  // orbitele: sectoarele cu mai puține acțiuni stau în interior, cele cu multe (unde e loc) în exterior
  const ord = [...sect].sort((a,b)=>cnt(a)-cnt(b) || (SNAP.teme[a.n]||0)-(SNAP.teme[b.n]||0));
  const fam = new Map([...sect].sort((a,b)=>(SNAP.teme[b.n]||0)-(SNAP.teme[a.n]||0)).map((b,k)=>[b.n, GX_FAM[k % GX_FAM.length]]));
  const orb = ord.map(b=>({ n:b.n, c:gxCul(b.c), pondere:SNAP.teme[b.n]||0, plin:(SNAP.teme[b.n]||0)>pr.maxTema, R:0 }));
  // dividendele: lunile plăților din ultimul an; pentru o acțiune care plătește dar n-a plătit încă la tine (cumpărată de curând),
  // numărul de plăți pe an se estimează după bursă (SUA: trimestrial; Europa continentală: anual; Londra: de două ori)
  const lc = new Date().getMonth()+1, lu = lc%12+1, cuDiv = new Set((SNAP.dividende?.peActiune||[]).filter(x=>x.randDiv>0).map(x=>x.symbol)), pl = [];
  const plati = p => { const l = SNAP.dividende?.luni?.[p.symbol] || []; if (l.length) return { n:Math.min(l.length,12), aproape:l.includes(lc)||l.includes(lu), est:false };
    if (!cuDiv.has(p.symbol) && !(p.fund?.randDiv > 0)) return { n:0 }; return { n: /\.(PA|DE|AS|MI|MC|BR|SW|VI|LS|HE|ST|CO|OL)$/.test(p.symbol) ? 1 : /\.L$/.test(p.symbol) ? 2 : 4, aproape:false, est:true }; };
  // mărimea: suprafața planetei e proporțională cu banii din ea (raza ∝ √pondere), față de cea mai mare acțiune
  const wMax = Math.max(1, ...SNAP.pozitii.filter(p=>!p.etf).map(p=>p.pondere));
  orb.forEach(o=>{ const ps = SNAP.pozitii.filter(p=>!p.etf && p.tema===o.n).sort((a,b)=>b.pondere-a.pondere), F = fam.get(o.n);
    ps.forEach((p,j)=>{ const d = plati(p);
      pl.push({ p, o, tip:F[j % F.length], sd:p.symbol.charCodeAt(0)*0.37+p.symbol.length+j*1.3, rsi:p.ind?.rsi, fisura:!!p.ind?.subProtectie, luni:d.n, luniAproape:!!d.aproape, luniEst:!!d.est, m:MISC(p), rn: Math.max(0.032, 0.105*Math.sqrt(p.pondere/wMax)) }); }); });
  // așezarea, în unități de „rază a sistemului” (1 = orbita exterioară): orbitele se depărtează după cât de mari sunt planetele lor,
  // apoi fiecare planetă primește unghiul la care stă cel mai departe de celelalte, la orice rotire (sistemul se rotește rigid,
  // deci o așezare fără suprapuneri rămâne fără suprapuneri). Dacă tot nu încape, planetele se micșorează puțin și se reîncearcă.
  const rsN = gxRazaETF(etfP), inel = x => x.p.pondere > pr.maxActiune;
  const ext = x => x.rn*(inel(x) ? 2.15 : 1.25) + 0.012;
  for (let n = 0; n < 6; n++) {
    const mx = o => Math.max(0.03, ...pl.filter(x=>x.o===o).map(ext));
    let R = rsN*1.6 + mx(orb[0]); orb.forEach((o,k)=>{ if (k) R += mx(orb[k-1]) + mx(o) + 0.015; o.R = R; });
    const f = R > 1 ? 1/R : R < 0.8 ? 0.8/R : 1; orb.forEach(o=>{ o.R *= f; });
    if (R <= 1.05) break; pl.forEach(x=>{ x.rn *= 0.9; });
  }
  // așezarea se calculează doar când se schimbă pozițiile sau ponderile (rotunjite), nu la fiecare intrare pe pagină
  const cheieA = pl.map(x=>x.p.symbol+':'+x.p.pondere.toFixed(1)+':'+x.o.n).join('|')+'|'+pr.maxActiune+'|'+etfP.toFixed(1), cA = GX.asez?.cheie === cheieA ? GX.asez : null; // doar în memorie: cheia conține simbolurile și ponderile, care nu se scriu nicăieri necriptat
  if (cA) pl.forEach((x,k)=>{ x.th = cA.th[k]; x.rn = cA.rn[k]; });
  else {
  const YAW = Array.from({length:16},(_,k)=>k*Math.PI/8), INC = 0.5, CY = YAW.map(Math.cos), SY = YAW.map(Math.sin);
  for (let n = 0; n < 6; n++) { const pus = []; let cel = 9;
    // pozițiile planetelor deja așezate, precalculate pentru fiecare rotire încercată
    const libera = (x, th, ex) => { let m = 9; const c0 = Math.cos(th), s0 = Math.sin(th);
      for (let yi = 0; yi < YAW.length; yi++) { const cc = c0*CY[yi]-s0*SY[yi], ss = s0*CY[yi]+c0*SY[yi], ax = x.o.R*cc, ay = x.o.R*ss*INC; // soarele nu intră în calcul: o planetă poate trece prin fața sau prin spatele lui, ca o eclipsă
        for (const q of pus) { const d = Math.hypot(ax-q.px[yi], ay-q.py[yi]) - ex - q.ex; if (d < m) m = d; } } return m; };
    [...pl].sort((a,b)=>b.rn-a.rn).forEach((x,k)=>{ const ex = ext(x) + 0.006; let best = { m:-9, th:0 };
      for (let c = 0; c < 40; c++) { const th = c*Math.PI/20 + k*0.013, m = libera(x, th, ex); if (m > best.m + 1e-6) best = { m, th }; }
      x.th = best.th; cel = Math.min(cel, best.m); pus.push({ o:x.o, th:best.th, ex, px:YAW.map(y=>x.o.R*Math.cos(best.th+y)), py:YAW.map(y=>x.o.R*Math.sin(best.th+y)*INC) }); });
    // dacă tot se ating undeva, toate planetele se micșorează cu 8% și se reface așezarea
    if (cel >= 0) break; pl.forEach(x=>{ x.rn *= 0.92; });
  }
  GX.asez = { cheie:cheieA, th:pl.map(x=>x.th), rn:pl.map(x=>x.rn) }; }
  const reach = Math.max(1, ...pl.map(x=>x.o.R + x.rn*(inel(x) ? 2.15 : 1.25)));
  const cb = cumparari().filter(o=>o.data.slice(0,7)===LUNA()), ud = cb.map(o=>o.data).sort().at(-1);
  const dep = ud && (Date.now()-Date.parse(ud)) < 2*864e5 ? { cheie: ud+':'+cb.length, tinte: [...new Set(cb.filter(o=>o.data===ud).map(o=>o.symbol))] } : null;
  return { pr, etfP, orb, pl, dep, reach };
}
const GX_LIN = matchMedia('(pointer:fine)').matches && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const SHEET_ON = () => document.getElementById('sheet')?.classList.contains('on');
function galaxie(){
  const cv = $('gxc'); if (!cv) return;
  cancelAnimationFrame(GX.raf);
  const D = gxDate(), calm = miscareRedusa() || S.fx === 'redus';
  const st = { yaw: GX.yaw ?? 0.6, tilt: GX.tilt ?? 0.58, vy: 0, t0: performance.now(),
    sel: GX.sel ?? null, concentrare:!!GX.concentrare, drag: null, met: null };
  if (D.dep?.tinte.length && S.gxDep !== D.dep.cheie && !calm) { st.met = { t0: performance.now()+900, tinte: D.dep.tinte }; S.gxDep = D.dep.cheie; save(); }
  Object.assign(GX, { on:true, D, st }); GX.sfere = GX.sfere || new Map();
  const ctx = cv.getContext('2d'); let disc = GX.disc || null;
  let W=0, H=0, dpr=1;
  const rS = gxRng(90001), SPEC = ['#fff4e8','#fff4e8','#f8f7ff','#f8f7ff','#cad8ff','#9bb0ff','#ffd2a1','#ffd2a1','#ffad6e'], stele = Array.from({length:GX_LIN ? 220 : 170},()=>{ const m = Math.pow(rS(),3);
    return { x:rS(), y:rS(), r:.5+m*1.7, f:rS()*6.28, z:rS(), c:SPEC[(rS()*SPEC.length)|0], m }; });
  const marime = () => { const r=cv.getBoundingClientRect(); dpr=Math.min(devicePixelRatio||1, GX_LIN ? 3 : 2); /* v0.80: pe telefon cel mult 2× (la 3× sunt de 2,25 ori mai mulți pixeli de desenat la fiecare cadru, fără diferență vizibilă) */ W=r.width; H=r.height; cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); GX.bg?.size(W, H, dpr); };
  marime(); GX.marime = marime; GX.bg = gxBgInit($('gxbg')); if (GX.bg) { GX.bg.size(W, H, dpr); $('gxbg').style.opacity = 1; } else if ($('gxbg')) $('gxbg').style.display = 'none';
  // planetele randate se păstrează (24 de unghiuri de lumină × mărime); pe cadru se randează noi doar cât încape în ~6 ms,
  // restul folosesc între timp cel mai apropiat unghi deja randat (nu se vede diferența, iar animația nu sacadează)
  const sfera = (x, r, ung, buget, rot) => { const px1 = Math.min(Math.max(dpr*1.25, 2), 3.5), rr = Math.round(r*2)/2, b = (Math.round((ung+Math.PI)/(Math.PI/12))%24), inl = x.p.pondere > D.pr.maxActiune, baza = `${x.tip}${inl?'R':''}|${x.sd.toFixed(2)}|${rr}|${px1}|${rot}|`, k = baza+b;
    let s = GX.sfere.get(k); if (s) return s;
    if (performance.now() > buget.pana && buget.facute > 0) { let best = null, bd = 99; for (const [kk,v] of GX.sfere) if (kk.startsWith(baza)) { const d = Math.min(Math.abs(+kk.slice(baza.length)-b), 24-Math.abs(+kk.slice(baza.length)-b)); if (d < bd) { bd = d; best = v; } } return best; }
    if (!gxHarta(x.tip, x.sd)) { gxHartaCere(x.tip, x.sd); return null; }
    buget.facute++; s = gxSfera(x.tip, x.sd, rr, b*Math.PI/12-Math.PI, px1, rot/12, inl);
    if (GX.sfere.size>=480) GX.sfere.delete(GX.sfere.keys().next().value);
    GX.sfere.set(k, s); return s; };
  function cadru(now){
    if (!cv.isConnected || VIEW!=='analiza') { GX.on=false; return; }
    if (document.hidden || (GX.viz===false && !st.drag)) { GX.on=false; return; }
    const activ = st.drag || Math.abs(st.vy)>=0.0004 || st.met;
    // v0.80: cât e deschisă o foaie, galaxia stă (verifică din nou peste un sfert de secundă, fără să deseneze)
    if (SHEET_ON()) { GX.ult = 0; GX.raf = 0; clearTimeout(GX.tAst); GX.tAst = setTimeout(() => { if (GX.on && cv.isConnected) GX.raf = requestAnimationFrame(cadru); }, 250); return; }
    // v0.80: ritmul după cât de recent ai atins-o (telefon: 30 de cadre pe secundă, 20 după 8 s, 10 după 45 s; calculator: 60 / 30 / 15)
    // și după cât ține pasul telefonul (măsurat pe timpul real dintre cadre, care include și placa video)
    // v0.80.1: în timpul derulării galaxia merge mai departe, la 20 de cadre pe secundă, fără lucrări noi (fundal, planete noi)
    const derul = !st.drag && now - (GX.derulat||0) < 250;
    const liber = now-(GX.atins||0), tinta = (derul ? (GX_LIN ? 33 : 66) : activ && liber < 8000 ? (GX_LIN ? 15 : 32) : liber < 8000 ? (GX_LIN ? 15 : 33) : liber < 45000 ? (GX_LIN ? 32 : 50) : (GX_LIN ? 66 : 100)) * (GX.lent || 1);
    if (!calm && !st.drag && now-(GX.ult||0) < tinta) { GX.raf = requestAnimationFrame(cadru); return; }
    if (GX.ult) { const real = now - GX.ult; GX.int = GX.int == null ? real/tinta : GX.int*.9 + real/tinta*.1; }
    const t0c = performance.now();
    const pas = Math.min((now-(GX.ult||now))/16.7, 3) || 1; GX.ult = now;
    const t = calm ? 0 : (now - st.t0)/1000;
    if (!st.drag) { st.yaw += st.vy*pas; st.vy *= Math.pow(0.94, pas); if (!calm && Math.abs(st.vy)<0.0004) st.yaw += 0.0012*pas; }
    GX.yaw = st.yaw; GX.tilt = st.tilt;
    // mărimea sistemului: cât să încapă și planeta cea mai de margine, cu inelul ei, plus numele dedesubt
    const cx = W/2, cy = H/2, inc = st.tilt, S0 = Math.max(1,Math.min((W/2-6)/D.reach, (H/2-26)/(D.reach*inc+0.08)));
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
    ctx.setTransform(dpr,0,0,dpr,0,0); ctx.imageSmoothingQuality = 'high';
    const ax = calm ? 0 : Math.sin(st.yaw*.45)*W*.065, ay = calm ? 0 : (st.tilt-.58)*H*.22;
    if (GX.bg && (!GX.bgUlt || (!derul && now - GX.bgUlt > (st.drag || activ ? 66 : 250)))) { GX.bgUlt = now; const mh = cssv('--m2') || '#16c6b0', mc = mh.length===7 ? [parseInt(mh.slice(1,3),16)/255, parseInt(mh.slice(3,5),16)/255, parseInt(mh.slice(5,7),16)/255] : [.4,.6,.9];
      GX.bg.draw(t, t*.02 + st.yaw*.15, .42 + .2*Math.min(1,Math.max(0,(st.tilt-.5)/.4)), [st.drag||calm ? 0 : Math.sin(st.yaw*.45)*.5, (st.tilt-.58)*.8], st.concentrare ? .55 : 1, mc, W/H < 1.25 ? 1.75 : 1.3); }
    else if (!GX.bg) { if (!disc) disc = GX.disc = gxDisc(); ctx.globalAlpha = st.concentrare ? .46 : .78;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(disc,-W*.09+ax*.28,-H*.08+ay*.3,W*1.18,H*1.16);
    ctx.globalCompositeOperation = 'source-over'; }
    for (const s of stele) {
      const x=((s.x*W+ax*s.z+(calm?0:t*(.8+s.z*2.4)))%W+W)%W, y=s.y*H+ay*s.z, tw=.8+.2*Math.sin(t*(.5+s.z)+s.f);
      ctx.fillStyle=s.c; ctx.globalAlpha=(.3+s.z*.5)*tw*(.55+.45*s.m*1.6>1?1:.55+.45*s.m*1.6);
      ctx.beginPath(); ctx.arc(x,y,s.r*.62,0,6.283); ctx.fill();
      if (s.m>.62) { const R=s.r*5; if (!s.halo) { const z=document.createElement('canvas'); z.width=z.height=32; const zc=z.getContext('2d'), g=zc.createRadialGradient(16,16,0,16,16,16); g.addColorStop(0,s.c); g.addColorStop(1,'#0000'); zc.fillStyle=g; zc.fillRect(0,0,32,32); s.halo=z; } ctx.globalAlpha=.22*tw; ctx.drawImage(s.halo,x-R,y-R,R*2,R*2);
        ctx.globalAlpha=.3*tw; ctx.fillStyle=s.c; ctx.fillRect(x-R*1.5,y-.3,R*3,.6); ctx.fillRect(x-.3,y-R*1.5,.6,R*3); }
    }
    ctx.globalAlpha=1;
    const selT = !st.concentrare && st.sel && st.sel!=='ETF' ? D.pl.find(o=>o.p.symbol===st.sel)?.o.n : null;
    const orbita = (o, fata) => {
      const a = o.R*S0, ap = st.concentrare ? o.plin : selT===o.n;
      const al = (fata ? .22 : .08)*(st.concentrare && !o.plin ? .38 : 1);
      ctx.beginPath(); ctx.ellipse(cx,cy,a,a*inc,0,fata?0:Math.PI,fata?Math.PI:6.283);
      if (ap && fata) { ctx.strokeStyle=o.plin?'#ff8b6740':'#b0c7ff3a'; ctx.lineWidth=5; ctx.stroke(); }
      ctx.strokeStyle = o.plin ? `rgba(255,137,111,${(fata ? .67 : .35)+(ap ? .25 : 0)})` : `rgba(225,232,248,${al+(ap ? .45 : 0)})`;
      ctx.lineWidth = (o.plin ? 1.1 : .7)+(ap ? .85 : 0); ctx.stroke();
    };
    // sistemul se rotește rigid (toate planetele cu aceeași viteză): așezarea fără suprapuneri din gxDate rămâne valabilă
    const P_ = D.pl.map(x=>{ const f = x.th + st.yaw, a = x.o.R*S0, r = Math.max(4.5, x.rn*S0);
      return { ...x, R:x.o.R, f, r, q:{ x:cx+a*Math.cos(f), y:cy+a*Math.sin(f)*inc, z:Math.sin(f) } }; });
    const buget = { pana: derul ? 0 : performance.now()+(GX_LIN ? 6 : 3), facute: derul ? 1 : 0 }; const ET = [];
    const inel = (o, fata) => { for (let k=0;k<11;k++) { const f=1.3+k*0.09; if (f>1.84 && f<1.95) continue; const al=(0.3+0.35*Math.abs(Math.sin(k*1.7)))*(fata?1:0.8);
      ctx.beginPath(); ctx.ellipse(o.q.x,o.q.y,o.r*f,o.r*f*0.3,-0.22,fata?0:Math.PI,fata?Math.PI:6.283); ctx.strokeStyle=`rgba(${210+k*2},${190+k*2},${150+k*4},${al})`; ctx.lineWidth=o.r*0.09; ctx.stroke(); } };
    const sombraInel = (o, fata, ug) => { const { q, r } = o, ca = Math.cos(.22), sa = Math.sin(.22), sx = Math.cos(ug), sy = Math.sin(ug), px_ = sx*ca-sy*sa, py_ = (sx*sa+sy*ca)/.3, ang = Math.atan2(-py_, -px_);
      ctx.save(); ctx.translate(q.x,q.y); ctx.rotate(-.22); ctx.scale(1,.3);
      ctx.beginPath(); ctx.rect(-r*3, fata ? 0 : -r*3, r*6, r*3); ctx.clip();
      ctx.beginPath(); ctx.arc(0,0,r*2.25,0,6.2832); ctx.arc(0,0,r*1.3,0,6.2832,true); ctx.clip();
      ctx.rotate(ang); const g = ctx.createLinearGradient(0,-r,0,r); g.addColorStop(0,'rgba(2,3,12,0)'); g.addColorStop(.16,'rgba(2,3,12,.74)'); g.addColorStop(.84,'rgba(2,3,12,.74)'); g.addColorStop(1,'rgba(2,3,12,0)'); ctx.fillStyle = g; ctx.fillRect(0,-r,r*3.4,r*2); ctx.restore(); };
    const planeta = o => { const { q, r } = o; if (!(isFinite(r) && r>0 && isFinite(q.x) && isFinite(q.y))) return;
      const atm = o.rsi>=70 ? '255,150,70' : o.rsi!=null && o.rsi<=30 ? '125,211,252' : null;
      if (atm) { const g=ctx.createRadialGradient(q.x,q.y,r*0.9,q.x,q.y,r*2.2); g.addColorStop(0,`rgba(${atm},.45)`); g.addColorStop(1,`rgba(${atm},0)`); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(q.x,q.y,r*2.2,0,6.283); ctx.fill(); }
      if (o.fisura) { const al=0.28+0.28*Math.sin(t*3+o.th*5), g=ctx.createRadialGradient(q.x,q.y,r,q.x,q.y,r*2.3); g.addColorStop(0,`rgba(255,96,120,${al*.55})`); g.addColorStop(1,'rgba(255,70,90,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(q.x,q.y,r*2.3,0,6.283); ctx.fill(); }
      const ring = o.p.pondere > D.pr.maxActiune;
      const ales = !st.concentrare && st.sel===o.p.symbol;
      const slab = st.concentrare && !o.o.plin && !ring;
      ctx.globalAlpha = slab ? .58 : 1;
      // v0.76: o lumină slabă în culoarea atmosferei, pe partea dinspre soare: planetele nu mai par decupate pe fundal
      { const ac = GX_ATM[o.tip] || [200,210,255], ug0 = Math.atan2(cy-q.y,cx-q.x), gx0 = q.x+Math.cos(ug0)*r*.35, gy0 = q.y+Math.sin(ug0)*r*.35, g = ctx.createRadialGradient(gx0,gy0,r*.6,q.x,q.y,r*1.75);
        g.addColorStop(0,`rgba(${ac[0]},${ac[1]},${ac[2]},.2)`); g.addColorStop(1,`rgba(${ac[0]},${ac[1]},${ac[2]},0)`); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(q.x,q.y,r*1.75,0,6.283); ctx.fill(); ctx.globalCompositeOperation='source-over'; }
      const ug = Math.atan2(cy-q.y,cx-q.x); if (ring) { inel(o,false); sombraInel(o,false,ug); }
      const rot = calm ? 0 : (ales ? t*.65 : t*(.05+((o.sd*.137)%1)*.07))%12, faza=Math.floor(rot);
      const img = sfera(o,r,ug,buget,faza);
      if (img?.width) {
        ctx.drawImage(img,q.x-r-.5,q.y-r-.5,r*2+1,r*2+1);
        if (!calm && r>7) {
          const urm=sfera(o,r,ug,buget,(faza+1)%12);
          if (urm?.width) {
            ctx.globalAlpha=rot-faza;
            ctx.drawImage(urm,q.x-r-.5,q.y-r-.5,r*2+1,r*2+1);
            ctx.globalAlpha=1;
          }
        }
      } else {
        const a=GX_ATM[o.tip] || [180,180,180];
        const g=ctx.createRadialGradient(q.x+Math.cos(ug)*r*.4,q.y+Math.sin(ug)*r*.4,r*.1,q.x,q.y,r);
        g.addColorStop(0,`rgb(${a[0]*.8|0},${a[1]*.75|0},${a[2]*.7|0})`); g.addColorStop(1,'#08080c');
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(q.x,q.y,r,0,6.283); ctx.fill();
      }
      if (ring) { inel(o,true); sombraInel(o,true,ug); }
      for (let k=0;k<o.luni;k++) { const f=t*1.1+k*6.283/o.luni+o.th, sn=Math.sin(f), mx=q.x+Math.cos(f)*(r+6), my=q.y+sn*(r+6)*0.42; if (sn<0 && Math.hypot(mx-q.x,my-q.y)<r) continue;
        ctx.fillStyle = k===0 && o.luniAproape ? '#fbbf24' : '#cfd3d8'; ctx.beginPath(); ctx.arc(mx,my,Math.max(1,r*0.11),0,6.283); ctx.fill(); }
      if (ales) { ctx.beginPath(); ctx.arc(q.x,q.y,r+7,0,6.283); ctx.strokeStyle='#eedcff'; ctx.globalAlpha=.83; ctx.lineWidth=1.2; ctx.setLineDash([2,3]); ctx.stroke(); ctx.setLineDash([]); }
      ctx.globalAlpha=1;
      ET.push({ t:o.p.symbol.replace(/\..*$/,''), x:q.x, y:q.y, r, ri: ring ? r*2.15 : r, z:q.z, sym:o.p.symbol }); };
    D.orb.forEach(o=>orbita(o,false)); P_.filter(x=>x.q.z<0).sort((a,b)=>a.q.z-b.q.z).forEach(planeta);
    const etfW = D.etfP, rs = Math.max(6,gxRazaETF(etfW)*S0);
    ctx.globalCompositeOperation = 'lighter';
    // v0.80.1: coroana se pictează rar (la 120 ms) într-o imagine separată; între timp se desenează imaginea (un singur desen)
    const Rc = Math.ceil(rs*5.4), cor = GX.coroana && GX.coroana.rs === rs && GX.coroana.dpr === dpr && (now - GX.coroana.t < 120 || derul) ? GX.coroana : null;
    if (cor) ctx.drawImage(cor.c, cx-Rc, cy-Rc, Rc*2, Rc*2);
    else { const oc = GX.coroana?.c && GX.coroana.rs === rs && GX.coroana.dpr === dpr ? GX.coroana.c : document.createElement('canvas'); oc.width = oc.height = Math.ceil(Rc*2*dpr); const octx = oc.getContext('2d'); octx.setTransform(dpr,0,0,dpr,0,0); octx.clearRect(0,0,Rc*2,Rc*2); octx.globalCompositeOperation='lighter';
      const ctx0 = ctx, cx0 = cx, cy0 = cy; ((ctx, cx, cy) => {
    { const R2 = rs*(5+0.2*Math.sin(t*1.2)), g=ctx.createRadialGradient(cx,cy,rs*0.7,cx,cy,R2); g.addColorStop(0,'rgba(255,238,200,.34)'); g.addColorStop(0.3,'rgba(255,214,150,.13)'); g.addColorStop(1,'rgba(255,190,110,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,cy,R2,0,6.283); ctx.fill(); }
    const NR=calm||!GX_LIN?24:48; for (let i=0;i<NR;i++) { const a0=i*6.2832/NR+t*.02, fl=.5+.5*Math.sin(t*(.6+(i%5)*.23)+i*1.7), len=rs*(1.05+.95*fl*(.5+.5*Math.sin(i*2.3))), w=.035+.02*((i*7)%3),
      x0=cx+Math.cos(a0)*rs*.9, y0=cy+Math.sin(a0)*rs*.9, x1=cx+Math.cos(a0)*(rs+len), y1=cy+Math.sin(a0)*(rs+len), nx=-Math.sin(a0)*rs*w, ny=Math.cos(a0)*rs*w, gr=ctx.createLinearGradient(x0,y0,x1,y1);
      gr.addColorStop(0,'rgba(255,230,180,.24)'); gr.addColorStop(1,'rgba(255,200,130,0)'); ctx.fillStyle=gr; ctx.beginPath(); ctx.moveTo(x0+nx,y0+ny); ctx.lineTo(x1,y1); ctx.lineTo(x0-nx,y0-ny); ctx.closePath(); ctx.fill(); }
    for (let k=0;k<3;k++) { const a0=t*.05+k*2.1, hg=rs*(.35+.3*Math.sin(t*.5+k*1.9)), sp=.22+.08*Math.sin(t*.4+k), ax_=cx+Math.cos(a0-sp)*rs*.97, ay_=cy+Math.sin(a0-sp)*rs*.97, bx=cx+Math.cos(a0+sp)*rs*.97, by=cy+Math.sin(a0+sp)*rs*.97, qx=cx+Math.cos(a0)*(rs+hg*1.8), qy=cy+Math.sin(a0)*(rs+hg*1.8);
      for (const [wd,al] of [[rs*.16,.1],[rs*.06,.42]]) { ctx.beginPath(); ctx.moveTo(ax_,ay_); ctx.quadraticCurveTo(qx,qy,bx,by); ctx.strokeStyle=`rgba(255,${160+k*20},100,${al})`; ctx.lineWidth=wd; ctx.lineCap='round'; ctx.stroke(); } }
      })(octx, Rc, Rc); GX.coroana = { c: oc, rs, dpr, t: now }; ctx0.drawImage(oc, cx0-Rc, cy0-Rc, Rc*2, Rc*2); }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    const kS = (Math.round(rs*2)/2).toFixed(1); if (GX.soareK !== kS+dpr) { GX.soareImg = gxSoare(+kS, Math.min(Math.max(dpr*1.25, 2), 3.5)); GX.soareK = kS+dpr; }
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(t*0.03); if (GX.soareImg.width) ctx.drawImage(GX.soareImg, -rs, -rs, rs*2, rs*2); ctx.restore();
    const rT = gxRazaETF(D.pr.tintaETF)*S0;
    if (rT>=rs-1) { ctx.beginPath(); ctx.arc(cx,cy,rT+1,0,6.283); ctx.setLineDash([2,4]); ctx.strokeStyle = etfW>=D.pr.tintaETF ? '#7ee2c8e8' : '#ffebc090'; ctx.lineWidth=1; ctx.stroke(); ctx.setLineDash([]); }
    if (st.sel==='ETF'&&!st.concentrare) { ctx.beginPath(); ctx.arc(cx,cy,Math.max(rs,rT)+7,0,6.283); ctx.strokeStyle='#eedcff'; ctx.setLineDash([2,3]); ctx.stroke(); ctx.setLineDash([]); }
    GX.stea = { x:cx, y:cy, r:rs };
    D.orb.forEach(o=>orbita(o,true)); P_.filter(x=>x.q.z>=0).sort((a,b)=>a.q.z-b.q.z).forEach(planeta);
    // v0.68: o cometă la ~55 s (două cozi, mereu opuse soarelui) și o stea căzătoare la câteva secunde
    if (!calm) { const CY=55, u=(t-8)%CY;
      if (t>=8 && u<22) { const pr=u/22, M=-1.7+3.4*pr, e=.82; let E=M; for (let i=0;i<5;i++) E=M+e*Math.sin(E);
        const a=S0*1.05, b=a*Math.sqrt(1-e*e), X0=a*(Math.cos(E)-e), Y0=b*Math.sin(E), w=-.55, X=X0*Math.cos(w)-Y0*Math.sin(w), Y=X0*Math.sin(w)+Y0*Math.cos(w), hx=cx+X, hy=cy+Y*.62,
          dx=hx-cx, dy=hy-cy, d=Math.hypot(dx,dy)||1, ux=dx/d, uy=dy/d, fade=Math.min(1,Math.min(pr*8,(1-pr)*8)), L=Math.max(40,Math.min(200,430-d*.9))*Math.min(1,Math.min(pr*6,(1-pr)*6));
        ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=fade;
        let gr=ctx.createLinearGradient(hx,hy,hx+ux*L,hy+uy*L); gr.addColorStop(0,'rgba(150,215,255,.75)'); gr.addColorStop(1,'rgba(150,215,255,0)'); ctx.strokeStyle=gr; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(hx,hy); ctx.lineTo(hx+ux*L,hy+uy*L); ctx.stroke();
        const mx=hx+ux*L*.62-uy*L*.2, my=hy+uy*L*.62+ux*L*.2; gr=ctx.createLinearGradient(hx,hy,mx,my); gr.addColorStop(0,'rgba(255,226,170,.5)'); gr.addColorStop(1,'rgba(255,226,170,0)'); ctx.strokeStyle=gr; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(hx,hy); ctx.quadraticCurveTo(hx+ux*L*.5,hy+uy*L*.5,mx,my); ctx.stroke();
        const hg=ctx.createRadialGradient(hx,hy,0,hx,hy,10); hg.addColorStop(0,'rgba(255,255,255,1)'); hg.addColorStop(.3,'rgba(190,230,255,.7)'); hg.addColorStop(1,'rgba(150,210,255,0)'); ctx.fillStyle=hg; ctx.beginPath(); ctx.arc(hx,hy,10,0,6.283); ctx.fill();
        ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over'; } }
    if (!calm) { const CS=6.5, u=(t+2)%CS, id=Math.floor((t+2)/CS), dur=.8;
      if (u<dur) { const sd=(id*7919%1000)/1000, sd2=(id*104729%1000)/1000, k=u/dur, len=110+80*sd, ang=.45+.35*sd2, sx=W*(.1+.7*sd)+k*W*.35, sy=H*(.05+.35*sd2)+k*H*.3, tx=sx-Math.cos(ang)*len, ty=sy-Math.sin(ang)*len*.6, al=Math.sin(k*Math.PI);
        const gr=ctx.createLinearGradient(sx,sy,tx,ty); gr.addColorStop(0,`rgba(255,255,255,${al})`); gr.addColorStop(1,'rgba(160,190,255,0)'); ctx.strokeStyle=gr; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(tx,ty); ctx.stroke(); } }
    // ziua depunerii: stele căzătoare de jos spre ce ai cumpărat (spre soare, dacă ai cumpărat ETF)
    if (st.met) { let viu = false;
      st.met.tinte.forEach((sym,k)=>{ const x = P_.find(z=>z.p.symbol===sym), tx = x ? x.q.x : cx, ty = x ? x.q.y : cy, tr = x ? x.r : rs, f = (now-st.met.t0-k*550)/1300, x0 = W*(0.2+0.6*((k*0.37)%1)), y0 = H+8;
        if (f < 1.7) viu = true; if (f <= 0) return;
        if (f < 1) { const e = 1-Math.pow(1-f,3), mx = x0+(tx-x0)*e, my = y0+(ty-y0)*e;
          for (let i=1;i<=10;i++) { const e2=Math.max(0,e-i*0.035); ctx.beginPath(); ctx.arc(x0+(tx-x0)*e2, y0+(ty-y0)*e2, Math.max(0.6,3-i*0.26), 0, 6.283); ctx.fillStyle='#fde68a'; ctx.globalAlpha=0.55*(1-i/11); ctx.fill(); }
          const g = ctx.createRadialGradient(mx,my,0,mx,my,9); g.addColorStop(0,'#ffffff'); g.addColorStop(0.35,'#fde68aee'); g.addColorStop(1,'#fde68a00'); ctx.globalAlpha=1; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(mx,my,9,0,6.283); ctx.fill(); }
        else { const u=(f-1)/0.7; ctx.beginPath(); ctx.arc(tx,ty,tr+3+u*18,0,6.283); ctx.strokeStyle='#fde68a'; ctx.globalAlpha=Math.max(0,0.9*(1-u)); ctx.lineWidth=2; ctx.stroke(); }
        ctx.globalAlpha=1; });
      if ($('gxd')) $('gxd').textContent = viu ? 'Creștere de poziție detectată · '+st.met.tinte.map(s=>s.replace(/\..*$/,'')).join(', ') : '';
      if (!viu) st.met = null; }
    // numele: fiecare planetă își are numele. Se încearcă sub ea, deasupra, în dreapta, în stânga; se alege primul loc care nu
    // acoperă alt nume, altă planetă sau soarele (dacă niciunul nu e liber, cel cu cea mai mică suprapunere)
    const puse = [], MT = GX.mt || (GX.mt = new Map()); ctx.font = '600 10px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    GX.etichete = [];
    const corpuri = ET.map(e=>({ x:e.x, y:e.y, r:e.r+1 })).concat([{ x:cx, y:cy, r:rs*1.1 }]);
    const supra = (x, y, w, h) => { let s = 0; for (const b of puse) { const ox = Math.min(x+w, b.x+b.w) - Math.max(x-w, b.x-b.w), oy = Math.min(y+h, b.y+b.h) - Math.max(y-h, b.y-b.h); if (ox>0 && oy>0) s += ox*oy*3; }
      for (const c of corpuri) { const dx = Math.max(Math.abs(c.x-x)-w, 0), dy = Math.max(Math.abs(c.y-y)-h, 0); const d = c.r - Math.hypot(dx,dy); if (d > 0) s += d*d*2; }
      if (x-w < 2 || x+w > W-2 || y-h < 2 || y+h > H-2) s += 400; return s; };
    for (const e of ET.sort((a,b)=>(b.sym===st.sel)-(a.sym===st.sel) || b.r-a.r)) { if (!MT.has(e.t)) MT.set(e.t, ctx.measureText(e.t).width);
      const w = MT.get(e.t)/2+3, h = 6.5, cand = [[e.x, e.y+e.ri*0.42+e.r*0.62+9], [e.x, e.y-e.ri*0.42-e.r*0.62-9], [e.x+e.ri+w+2, e.y], [e.x-e.ri-w-2, e.y], [e.x, e.y+e.ri*0.42+e.r*0.62+21]];
      let best = null; for (const [x,y] of cand) { const v = supra(x, y, w, h); if (!best || v < best.v) best = { x, y, v }; if (v === 0) break; }
      puse.push({ x:best.x, y:best.y, w, h });
      GX.etichete.push({ x:best.x, y:best.y, w, h, sym:e.sym });
      ctx.globalAlpha = 1; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#090b1a'; ctx.strokeText(e.t, best.x, best.y);
      ctx.fillStyle = e.sym===st.sel ? '#ffffff' : '#e6ebf5'; ctx.fillText(e.t, best.x, best.y); }
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
    GX.cadru = P_;
    // calitate adaptivă: media timpului de desen pe ~40 de cadre; peste 14 ms coboară rezoluția fundalului și cadrele,
    // sub 7 ms o urcă înapoi (până la rezoluția ecranului). Așa galaxia arată cât de bine poate telefonul, fără sacadări.
    { const dt = performance.now() - t0c; GX.med = GX.med == null ? dt : GX.med*.95 + dt*.05; GX.nc = (GX.nc||0)+1;
      if (GX.nc % 40 === 0 && GX.bg) { const q0 = GX.bg.q;
        // v0.80: și ritmul real (GX.int = cât de des a reușit față de cât voia): peste 1,4 înseamnă că telefonul nu ține pasul
        if ((GX.med > 12 || GX.int > 1.4) && GX.bg.q > .5) { GX.bg.q = Math.max(.5, GX.bg.q - .15); GX.rapid = false; }
        else if ((GX.med > 12 || GX.int > 1.4) && GX.bg.q <= .5) { GX.lent = Math.min(2, (GX.lent||1) + .25); }
        else if (GX.med < 6 && GX.int < 1.15 && GX.lent > 1) GX.lent = Math.max(1, GX.lent - .25);
        else if (GX.med < 6 && GX.int < 1.15 && GX.bg.q < (GX_LIN ? 1 : .8)) { GX.bg.q = Math.min(GX_LIN ? 1 : .8, GX.bg.q + .1); GX.rapid = true; }
        if (GX.bg.q !== q0) { GX.calit = GX.bg.q; GX.bg.size(W, H, dpr); } } }
    if (!calm && !document.hidden) GX.raf = requestAnimationFrame(cadru); else GX.on=false;
  }
  cv.onpointerdown = e => { GX.atins = performance.now(); if (!GX.on) { GX.on=true; GX.raf=requestAnimationFrame(cadru); } st.drag = {x:e.clientX, y:e.clientY, x0:e.clientX, y0:e.clientY, tm:performance.now()}; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { const d=st.drag; if(!d) return; const dx=e.clientX-d.x, dy=e.clientY-d.y; st.yaw += dx*0.012; st.vy = dx*0.012*0.6; if (e.pointerType !== 'touch') st.tilt = Math.min(Math.max(st.tilt - dy*0.004, 0.5), 0.9); d.x=e.clientX; d.y=e.clientY; if (calm) cadru(performance.now()); };
  cv.onpointerup = e => { const d=st.drag; st.drag=null; if (!d) return; if (Math.hypot(e.clientX-d.x0, e.clientY-d.y0) < 8) gxAtinge(e); };
  cv.onpointercancel = () => { st.drag=null; st.vy=0; };
  GX.cadruF = cadru;
  GX.io?.disconnect(); GX.viz = true; GX.atins = performance.now(); GX.ult = 0;
  // v0.80: derularea paginii oprește desenul cât durează (galaxia nu concurează cu degetul)
  if (!GX.ascDer) { GX.ascDer = true; addEventListener('scroll', () => { GX.derulat = performance.now(); }, { passive: true }); }
  GX.io = new IntersectionObserver(([e])=>{ GX.viz = e.isIntersecting; if (GX.viz && !GX.on && cv.isConnected && VIEW==='analiza' && !document.hidden) { GX.on=true; GX.ult=0; GX.atins=performance.now(); GX.raf=requestAnimationFrame(cadru); } });
  GX.io.observe(cv);
  gxInfo();
  cadru(performance.now());
}
function gxPozitieLa(x, y, planete, etichete, stea){
  const dist = p => Math.hypot(p.q.x-x, p.q.y-y);
  const apropiate = [...planete].reverse().sort((a,b)=>dist(a)-dist(b));
  const corp = apropiate.find(p=>dist(p) <= p.r);
  if (corp) return corp;
  if (stea && Math.hypot(x-stea.x,y-stea.y) <= stea.r) return null;
  const et = etichete.find(e=>Math.abs(e.x-x) <= e.w && Math.abs(e.y-y) <= e.h);
  return (et && planete.find(p=>p.p.symbol===et.sym)) || apropiate.find(p=>dist(p) <= p.r+10);
}
function gxAtinge(e){
  const cv=$('gxc'), r=cv.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top, st=GX.st;
  st.alegere = true;
  const hit = gxPozitieLa(x, y, GX.cadru || [], GX.etichete || [], GX.stea);
  // prima atingere alege planeta (vezi RSI, sectorul, dividendele); a doua intră în ea: zoom și fișa acțiunii
  if (hit && !st.concentrare && st.sel===hit.p.symbol) { const c = sectorInfo(hit.p.tema).c; zoomPlaneta(r.left+hit.q.x, r.top+hit.q.y, Math.max(hit.r,8), c.startsWith('--')?`var(${c})`:c, hit.p.symbol); return; }
  const stea = GX.stea && Math.hypot(x-GX.stea.x,y-GX.stea.y) <= GX.stea.r+5;
  gxSelecteaza(hit?.p.symbol || (stea ? 'ETF' : ''));
}
function gxSelecteaza(symbol){
  GX.sel = symbol || null;
  GX.concentrare = false;
  if (!GX.st) return;
  GX.st.alegere = true;
  GX.st.sel = GX.sel;
  GX.st.concentrare = false;
  if (symbol) vib();
  gxInfo(); if (!GX.on) GX.cadruF?.(performance.now());
}
function gxInfo(){
  const el=$('gxi'); if (!el) return; const s=GX.st?.sel;
  const selector=$('gxPozitie'); if (selector) selector.value = [...selector.options].some(o=>o.value===s) ? s : '';
  $('gxp')?.setAttribute('aria-pressed',String(!!GX.st?.concentrare));
  if (GX.st?.concentrare) {
    const sectoare = GX.D.orb.filter(o=>o.plin).sort((a,b)=>b.pondere-a.pondere);
    const pozitii = GX.D.pl.filter(o=>o.p.pondere>GX.D.pr.maxActiune).sort((a,b)=>b.p.pondere-a.p.pondere);
    el.innerHTML = `<b>Concentrare</b><div class="gx-conc">
      ${sectoare.map(o=>`<div><b>${esc(o.n)} · ${nf(o.pondere,1)}%</b><small>Plafon ${nf(GX.D.pr.maxTema,1)}% · +${nf(o.pondere-GX.D.pr.maxTema,1)} p.p.</small><small>${GX.D.pl.filter(p=>p.o===o).sort((a,b)=>b.p.pondere-a.p.pondere).map(p=>esc(p.p.symbol)+' '+nf(p.p.pondere,1)+'%').join(' · ')}</small></div>`).join('')}
      ${pozitii.length?`<div><b>Poziții peste ${nf(GX.D.pr.maxActiune,1)}%</b><small>${pozitii.map(o=>esc(o.p.symbol)+' '+nf(o.p.pondere,1)+'%').join(' · ')}</small></div>`:''}
      ${!sectoare.length&&!pozitii.length?'<span class="sub">Nicio poziție sau sector peste plafoane.</span>':''}</div>`;
    return;
  }
  if (!s) { const prim = SNAP.pozitii.find(p=>!p.virtual && !p.etf); if (prim && GX.st && !GX.st.alegere) { GX.st.sel = GX.sel = prim.symbol; gxInfo(); return; } el.innerHTML = `<span class="sub">${gxEchilibru()} Glisează lateral pentru a roti harta. Atinge o planetă sau simbolul ei pentru detalii.</span>`; return; }
  if (s==='ETF') {
    const w=GX.D.etfP, tinta=GX.D.pr.tintaETF, diferenta=tinta-w;
    el.innerHTML = `<b>ETF-uri · ${nf(w,1)}%</b><span class="sub">Ținta ta este ${nf(tinta,1)}% · ${diferenta>0?`mai ai ${nf(diferenta,1)} puncte procentuale`:'țintă atinsă'}</span>`;
    return;
  }
  const p = SNAP.pozitii.find(x=>x.symbol===s); if (!p) return;
  const m = MISC(p), u = sem(p);
  const rsi = p.ind?.rsi, nl = SNAP.dividende?.luni?.[p.symbol]?.length || 0, sp = p.etf ? null : SNAP.teme?.[p.tema];
  const gp = GX.D?.pl.find(x=>x.p.symbol===p.symbol), nd = gp ? gp.luni : nl;
  // RSI-ul se vede mereu aici, la planeta atinsă; aura apare pe planetă doar la extreme (peste 70 sau sub 30)
  const extra = [rsi != null ? `RSI ${nf(rsi,0)}${rsi >= 70 ? ', supraîncălzită' : rsi <= 30 ? ', răcită' : ', normal'}` : '', p.ind?.subProtectie ? '<span class="neg">sub nivelul de alertă</span>' : '', nd ? `${nd} ${nd===1?'dividend':'dividende'} pe an${gp?.luniEst?' (estimat)':''}` : (p.etf ? '' : 'fără dividende')].filter(Boolean).join(' · ');
  const seriePret = p.serie?.c?.slice(-40).filter(Number.isFinite);
  const evolutie = seriePret?.length > 1 ? `<div class="cel-stock-chart"><span>Evoluția prețului</span>${spark(seriePret)}</div>` : '';
  el.innerHTML = `<div class="cel-detail-top">${avatar(p,'mic')}<div style="flex:1;min-width:0"><b>${esc(p.symbol)}</b> <span class="pill2" style="--k:var(${semCol(p)})">${semTxt(p)}</span><div class="sub">${esc(p.tema)}${sp!=null?` <span class="${sp>P().maxTema?'neg':''}">${nf(sp,0)}%</span>`:''} · ${nf(p.pondere,1)}% din portofoliu${m!=null?` · azi <span class="${cls(m)}">${sg(m,1)}%</span>`:''}</div>${extra?`<div class="sub">${extra}</div>`:''}</div><button class="link" data-c="${A('deschideDetaliu',p.symbol)}">Fișa ›</button></div>${evolutie}`;
}
// v0.50: ce spune sistemul dintr-o privire: orbitele roșii (sectoare peste plafon) și cât din țintă are soarele (ETF-urile)
function gxEchilibru(){
  const pr = P(), peste = Object.entries(SNAP.teme||{}).filter(([k,v])=>!/^ETF/.test(k) && v > pr.maxTema).sort((a,b)=>b[1]-a[1]), etf = SNAP.pozitii.filter(p=>p.etf).reduce((a,p)=>a+p.pondere,0);
  const o = peste.length ? `Orbita <b class="ink2">${esc(peste[0][0])}</b> e roșie: ${nf(peste[0][1],0)}%, plafonul tău e ${pr.maxTema}%${peste.length>1?` (încă ${peste.length-1} peste plafon)`:''}.` : 'Nicio orbită peste plafon.';
  return `${o} Soarele (ETF-urile) are ${nf(etf,0)}% din portofoliu, ținta ta e ${pr.tintaETF}%.`;
}
function gxConcentrare(){
  GX.concentrare = !GX.concentrare;
  if (!GX.st) return;
  GX.st.concentrare = GX.concentrare;
  GX.atins = performance.now();
  vib(); gxInfo();
  if (!GX.on) GX.cadruF?.(performance.now());
}
addEventListener('resize', ()=>{ if (GX.on && $('gxc')) GX.marime?.(); });
document.addEventListener('visibilitychange', ()=>{ if (!document.hidden && VIEW==='analiza' && $('gxc') && !GX.on) galaxie(); });

function vAnaliza(){
  const pr = P(), T = SNAP.totalRON, sn = sanatate(), r = riscPortofoliu();
  let h = '';
  // 1) Galaxia ta (ascunsă în modul începător)
  if (incepator()) h += indiciu('Aici vezi cum merg banii, cât risc ai și ce plătești. Atinge orice cartonaș pentru explicații.');
  else {
  const etf = SNAP.pozitii.filter(p=>p.etf).reduce((sum,p)=>sum+p.pondere,0);
  const sector = Object.entries(SNAP.teme || {}).filter(([k])=>!/^ETF/i.test(k)).sort((a,b)=>b[1]-a[1])[0];
  h += `<div class="cel-atlas">
  <div class="cel-atlas-head"><div><h1 class="cel-title">Analiză</h1><p class="cel-intro">${introAnaliza(etf, sector, pr)} ${q('orbita')}</p></div></div>
  <aside class="cel-metrics" aria-label="Structura portofoliului">
    <div><span>ETF-uri</span><strong>${nf(etf,1)}%</strong><small>Țintă ${nf(pr.tintaETF,0)}%</small></div>
    <div><span>Expunere USD · estimată</span><strong>${SNAP.valute?.USD == null?'—':nf(SNAP.valute.USD,1)+'%'}</strong></div>
    ${sector?`<div><span>Sectorul principal</span><strong>${nf(sector[1],1)}%</strong><small>${esc(sector[0])}</small></div>`:''}
  </aside>
  <div class="card gxc">${galaxieHTML()}
    <aside class="gx-side"><div class="gxinfo cel-detail" id="gxi" aria-live="polite"></div>
    <div class="cel-legend-wrap"><details><summary>Cum citești harta</summary><div class="gxleg" data-c="${A('termen','orbita')}">${(()=>{ const ps = SNAP.pozitii, pr = P(), it = (svg, t) => `<span class="gxl">${svg}<span>${t}</span></span>`, h = [];
      const pl = (c1, c2, extra = '') => `<svg class="gxs" viewBox="0 0 28 28" aria-hidden="true"><defs><radialGradient id="g${c1.slice(1)}" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>${extra}<circle cx="14" cy="14" r="7" fill="url(#g${c1.slice(1)})"/></svg>`;
      h.push(it(`<svg class="gxs" viewBox="0 0 28 28" aria-hidden="true"><defs><radialGradient id="gS" cx="40%" cy="40%" r="60%"><stop offset="0" stop-color="#fffbe8"/><stop offset=".55" stop-color="#ffd36b"/><stop offset="1" stop-color="#ff8f30"/></radialGradient><radialGradient id="gC"><stop offset=".45" stop-color="#ffcf80" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf80" stop-opacity="0"/></radialGradient></defs><circle cx="14" cy="14" r="13" fill="url(#gC)"/><circle cx="14" cy="14" r="7" fill="url(#gS)"/></svg>`, 'Soarele: ETF-ul de bază'));
      h.push(it(`<svg class="gxs" viewBox="0 0 28 28" aria-hidden="true"><defs><radialGradient id="gM" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#e8d6b4"/><stop offset="1" stop-color="#6b4a30"/></radialGradient></defs><circle cx="7" cy="18" r="3.5" fill="url(#gM)"/><circle cx="18" cy="12" r="8" fill="url(#gM)"/></svg>`, 'Mărimea: câți bani are'));
      if (ps.some(p=>!p.etf && p.pondere>pr.maxActiune)) h.push(it(pl('#efe2c4','#7a5a34', '<ellipse cx="14" cy="14" rx="13" ry="4" fill="none" stroke="#e3cfa6" stroke-width="2" transform="rotate(-14 14 14)"/>'), `Inel: peste ${pr.maxActiune}% din bani`));
      if (Object.entries(SNAP.teme||{}).some(([k,v])=>!/^ETF/.test(k) && v>pr.maxTema)) h.push(it(`<svg class="gxs" viewBox="0 0 28 28" aria-hidden="true"><ellipse cx="14" cy="14" rx="12.5" ry="6" fill="none" stroke="#ff7a5f" stroke-width="1.8"/><circle cx="25" cy="15" r="2.6" fill="#c9a47c"/><circle cx="14" cy="14" r="2.6" fill="#ffd36b"/></svg>`, 'Orbită roșie: sector peste plafon'));
      h.push(it(pl('#9ec4ff','#2a4a8c', '<circle cx="24" cy="10" r="2" fill="#dfe3ea"/><circle cx="5" cy="19" r="2" fill="#fbbf24"/>'), 'Lunile: plăți de dividend pe an'));
      h.push(it(pl('#d9c6a6','#5e4630', '<circle cx="14" cy="14" r="12.5" fill="#ff8a3d" opacity=".35"/><path d="M14 1.5a12.5 12.5 0 0 0 0 25z" fill="#7dd3fc" opacity=".55"/>'), 'Aura: RSI peste 70 / sub 30'));
      if (ps.some(p=>p.ind?.subProtectie)) h.push(it(pl('#d9c6a6','#5e4630', '<circle cx="14" cy="14" r="12.5" fill="#ff4664" opacity=".4"/>'), 'Aură roșie: sub nivelul de alertă'));
      return h.join(''); })()}</div></details></div></aside></div></div>`;
  }
  // 2) Sănătatea, pe scurt
  h += sanatateOrbita(sn);
  // v0.55: grupurile stau pe file (Piața, Bani, Risc, Costuri, Rapoarte, Calendar): se vede unul odată, pagina e scurtă
  const G = {};
  // 2b) Sentimentul pieței și perspectiva portofoliului (v0.40)
  { const pi = PIATA(), pp = PERSP();
    if (pi || pp) G.piata = `<div class="sec gsec"><h2>Piața și perspectiva</h2><span class="sub">ce spun semnalele de azi</span></div><div class="bento">
      ${pi?tile('piata','puls','Sentiment', `${pi.scor} <small>${esc(pi.eticheta)}</small>`, '0 = frică mare, 100 = euforie', `<div class="gauge" style="--k:var(${PIATA_COL(pi.scor)})"><i style="width:${pi.scor}%"></i></div>`):''}
      ${pp?tile('perspectiva','racheta','Perspectiva ta', {crestere:'Trend în sus',stagnare:'Trend mixt',scadere:'Trend în jos'}[pp.dir], `Interval model, la un an: ${sg(pp.an.p10,0)}% … ${sg(pp.an.p90,0)}%`):''}
    </div>`; }
  // 3) Grila de concluzii
  const cs = SNAP.pozitii.filter(p=>Number.isFinite(p.pnlRON)).sort((a,b)=>b.pnlRON-a.pnlRON), mx = Math.max(...cs.map(p=>Math.abs(p.pnlRON)),1);
  const [tn,tp] = Object.entries(SNAP.teme).filter(([n])=>!n.startsWith('ETF')&&n!=='Altele').sort((a,b)=>b[1]-a[1])[0]||['',0];
  const piata = r ? (r.volE ? SNAP.pozitii.reduce((a,p)=>{ const v=r.volP(p); const b=v&&r.volE?Math.min(Math.max(v/r.volE,0.8),2.5):1; return a+p.valueRON*0.2*(p.etf?1:b); },0) : T*0.2) : 0;
  const stresMax = r ? Math.max(piata, T*tp/100*0.3, (SNAP.pozitii.filter(p=>!p.etf).sort((a,b)=>b.pondere-a.pondere)[0]?.valueRON||0)*0.4, T*(SNAP.valute?.USD||0)/100*0.1) : null;
  const azi = ziBucuresti(), urm = SNAP.pozitii.filter(p=>p.rezultate&&p.rezultate>=azi).sort((a,b)=>a.rezultate.localeCompare(b.rezultate))[0];
  const e = SNAP.etfRef||{}, an = SNAP.pozitii.filter(p=>!p.etf).map(p=>({s:p.symbol,d:fataDeVWCE(p,e)})).filter(p=>p.d!=null).sort((a,b)=>b.d-a.d);
  const usd = SNAP.valute?.USD, alocare = alocareDate(pr), rand = randamentAfisat(S.cont || 'toate');
  const pnl = castigPePozitii(vedereCont('toate'));
  const stack = camp => `<div class="stack" style="height:10px;margin-top:8px">${alocare.map(b=>b[camp]>0.05?`<div style="flex:0 0 ${b[camp]}%;background:var(${b.c})"></div>`:'').join('')}</div>`;
  const nJ = jurnalTot_().length, dif = comparatieContVWCE()?.diferenta;
  const inflatie = dateInflatie();
  G.bani = `<div class="sec gsec"><h2>Cum merg banii</h2><span class="sub">randament și comparații</span></div><div class="bento">
    ${tile('randament','racheta',titluRandament(rand),Number.isFinite(rand.v)?sg(rand.v,1)+'<small>%</small>':'–',esc(rand.motiv),'','lat')}
    ${tile('randament','glob','Inflația României',inflatie?nf(inflatie.an,1)+'<small>%</small>':'–',inflatie?`${esc(lunaInfl(inflatie))} · Eurostat (IAPC)`:'Așteptăm prima valoare publicată')}
    ${tile('vwce','trofeu',`Tu față de ${RP()}`, dif!=null?sgL(dif,0)+' <small>lei</small>':'–', dif!=null?'Simulare cu aceleași fluxuri':'Istoric complet sau cotații comparabile indisponibile')}
    ${tile('castig','monede','Câștig pe pozițiile deschise', pnl.lei!=null?sgL(pnl.lei)+' <small>lei</small>':'–', pnl.estimat?'Parțial estimat din cauza cursului istoric':cs[0]?.pnlRON>0?`${esc(cs[0].symbol)} are cel mai mare câștig`:'Poziții deschise', `<div class="minib">${cs.slice(0,6).map(p=>`<i style="height:${Math.max(Math.abs(p.pnlRON)/mx*100,6)}%;background:var(${p.pnlRON>=0?'--pos':'--neg'})"></i>`).join('')}</div>`)}
    ${an.length&&!incepator()?tile('an','stea',`Pe un an vs ${RP()}`, `${esc(an[0].s)} <small>${sg(an[0].d,0)} pp</small>`, `cea mai slabă: ${esc(an.at(-1).s)} ${sg(an.at(-1).d,0)} pp`,'','lat'):''}
  </div>`;
  G.risc = `<div class="sec gsec"><h2>Riscul</h2><span class="sub">cât de tare se poate mișca</span></div><div class="bento">
    ${r?tile('risc','puls','Volatilitate istorică anualizată', nf(r.vol,1)+'%', `${nf(r.acoperire,1)}% din portofoliu acoperit${r.volE!=null?` · ${RP()} ${nf(r.volE,1)}%`:''}`):tile('risc','puls','Volatilitate','–','Lipsesc suficiente serii comparabile în lei')}
    ${r?tile('risc','alerta','Scenariu de stres', '−'+(S.privat?'•••':nf(stresMax,0))+' <small>lei</small>', 'Pierdere estimată în simulare', `<div class="gauge" style="--k:var(--neg)"><i style="width:${Math.min(stresMax/T*100*2.5,100)}%"></i></div>`):''}
    ${(()=>{ const c=incepator()?null:corelatiiPortofoliu(); return c?tile('corelatii','link','Diversificare', '~'+Math.max(1,Math.round(c.ne))+` <small>din ${c.poz.length}</small>`, c.grupuri[0]?`${c.grupuri[0].s.length} se mișcă împreună: ${nf(c.grupuri[0].pondere,0)}% din bani`:'nicio grupare puternică', `<div class="minih">${c.poz.slice(0,6).map(a=>c.poz.slice(0,6).map(b=>`<i style="background:${a===b?'var(--line)':culRho(c.K.M[a.symbol][b.symbol])}"></i>`).join('')).join('')}</div>`):''; })()}
    ${tile('monede','glob','Expunere USD estimată', usd==null?'–':nf(usd,1)+'%', 'Include ipoteze despre ETF-uri')}
    ${tile('alocare','tinta','Alocare: acum și ținta', `${nf(alocare[0].acum,1)}% <small>în ETF-uri</small>`, '', `<div class="sub" style="margin-top:8px">Acum</div>${stack('acum')}<div class="sub" style="margin-top:8px">Ținta ta</div>${stack('tinta')}`, 'lat')}
  </div>`;
  G.costuri = `<div class="sec gsec"><h2>Costuri și taxe</h2><span class="sub">ce plătești</span></div><div class="bento">
    ${tile('costuri','portofel','Costuri anuale estimate', SNAP.costuri?(S.privat?'•••':nf(SNAP.costuri.totalAn,0))+' <small>lei</small>':'–', Number.isFinite(SNAP.costuri?.procentAn)?`${nf(SNAP.costuri.procentAn,2)}% din portofoliu`:'')}
    ${tile('dividende','monede','Dividende estimate', SNAP.dividende?(S.privat?'•••':nf(SNAP.dividende.estimatAn,0))+' <small>lei/an</small>':'–', SNAP.dividende?.complet || SNAP.dividende?.incasateAn?`istoric Trading 212${SNAP.dividende.complet?'':' parțial'}: ${S.privat?'•••':nf(SNAP.dividende.incasateAn,2)} lei anul acesta`:'istoric Trading 212 indisponibil')}
    ${(()=>{ const {r,an}=RAP_AN(), R=r[an]; return R ? tile('impozit','raport','Declarația Unică '+an, (S.privat?'•••':nf(R.total,0))+' <small>lei</small>', `câștig, dividende, CASS · termen 25 mai ${+an+1}`) : tile('impozit','raport','Impozit '+(SNAP.realizat?.an||''), SNAP.realizat?(S.privat?'•••':nf(SNAP.realizat.impozitEstimat,0))+' <small>lei</small>':'–', SNAP.realizat?'estimat, din istoricul disponibil':'istoric indisponibil'); })()}
    ${tile('conturi','portofel','Conturi și curs', `${S.privat?'•••':nf(SNAP.pozitii.flatMap(p=>p.brokers).filter(x=>x.broker==='Trading 212').reduce((a,x)=>a+x.valueRON,0),0)} <small>T212</small> · ${S.privat?'•••':nf(SNAP.pozitii.flatMap(p=>p.brokers).filter(x=>x.broker==='eToro').reduce((a,x)=>a+x.valueRON,0),0)} <small>eToro</small>`, SNAP.fx?`1 USD = ${nf(SNAP.fx.USD,2)} lei`:'', '', 'lat')}
  </div>`;
  G.rapoarte = rapoarteHTML();
  G.calendar = `<div class="sec gsec"><h2>Calendar și decizii</h2><span class="sub">ce urmează, ce ai făcut</span></div><div class="bento">
    ${tile('calendar','calendar','Urmează', urm?esc(urm.symbol):'–', urm?`rezultate, ${ziRo(urm.rezultate,false)}`:'nicio dată cunoscută')}
    ${tile('jurnal','lista','Deciziile tale', String(nJ), nJ===1?'notă sau tranzacție':'note și tranzacții')}
    ${(()=>{ const j=SNAP.jurnalSemnale, m=j?.nivele?.merita?.t3, n=j?.nivele?.nu?.t3;
      return tile('nimerit','trofeu','Istoricul semnalelor', m&&n?`${sg(m.medie-n.medie,1)} <small>pp</small>`:j?`${j.intrari} <small>verdicte</small>`:'–',
        m&&n?`„Merită” față de „Nu acum” · ${m.n} / ${n.n} cazuri`:j?.primeleRezultate?jurnalTermen(j):'În așteptarea rezultatelor','','lat'); })()}
  </div>`;
  const file = ANA_FILE.filter(([k]) => G[k]);
  if (!file.some(([k]) => k === ANA_TAB)) ANA_TAB = file[0]?.[0] || 'bani';
  h += `<div class="atabs" role="tablist" aria-label="Părțile analizei">${file.map(([k,t,i])=>`<button role="tab" aria-selected="${k===ANA_TAB}" class="${k===ANA_TAB?'on':''}" data-c="${A('setAnaTab',k)}">${ic(i)}<span>${t}</span></button>`).join('')}</div>`;
  h += file.map(([k])=>`<div class="atab" role="tabpanel" data-k="${esc(k)}"${k===ANA_TAB?'':' hidden'}>${G[k]}</div>`).join('');
  if (!incepator()) setTimeout(galaxie, 360); // v0.47: după ce pagina a intrat (animația durează 320 ms): galaxia nu încetinește intrarea
  return h;
}
const ANA_FILE = [['piata','Piața','puls'],['bani','Bani','monede'],['risc','Risc','alerta'],['costuri','Costuri','portofel'],['rapoarte','Rapoarte','raport'],['calendar','Calendar','calendar']];
let ANA_TAB = (()=>{ try { return sessionStorage.getItem('anaTab') || 'piata'; } catch(e) { return 'piata'; } })();
function setAnaTab(k){ if (!ANA_FILE.some(([x]) => x === k) || k === ANA_TAB) return; ANA_TAB = k; try { sessionStorage.setItem('anaTab', k); } catch(e){} vib();
  // fără redesenarea paginii (galaxia rămâne pe loc): doar se schimbă fila vizibilă
  document.querySelectorAll('#v .atabs button').forEach(b => { const on = b.dataset.c?.includes('"'+k+'"'); b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('#v .atab').forEach(p => { p.hidden = p.dataset.k !== k; if (!p.hidden) p.animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'}); }); }
// v0.45: jurnalul semnalelor. Fiecare verdict „Merită acum?” e notat cu prețul zilei; după 3 și 6 luni se vede ce a urmat.
// v0.82: nota analistului: semnalele „Merită” și „Poate” pe acțiuni, față de reper. Sub 30 de cazuri din cel puțin 3 luni
// diferite nu dăm notă: cazurile din aceeași lună se mișcă împreună, deci puține luni înseamnă puține dovezi.
const NOTA_MIN = { n: 30, luni: 3 };
function notaAnalist(j){
  const ok = x => x && x.n >= NOTA_MIN.n && x.luni >= NOTA_MIN.luni, k = ok(j?.nota?.[6]) ? 6 : 3, x = j?.nota?.[k];
  if (!ok(x)) return { k, x: x||null, stare:'devreme', titlu:'Prea devreme pentru o notă', c:'--mut' };
  if (x.fata >= 2 && x.batPct >= 55) return { k, x, stare:'ajuta', titlu:'Până acum, semnalele au ajutat', c:'--pos' };
  if (x.fata <= -2 && x.batPct <= 45) return { k, x, stare:'pierde', titlu:'Semnalele pierd față de reper', c:'--neg' };
  return { k, x, stare:'egal', titlu:'Nicio diferență clară față de reper', c:'--warn' };
}
function notaHTML(j){
  const n = notaAnalist(j), x = n.x, rp = esc(j.reper||RP());
  const text = n.stare==='devreme' ? `Am nevoie de cel puțin ${NOTA_MIN.n} de semnale măsurate, din ${NOTA_MIN.luni} luni diferite. Acum ${x?`sunt ${x.n}, din ${x.luni} ${x.luni===1?'lună':'luni'}`:'nu e măsurat niciunul'}.`
    : `${x.n} semnale bune, măsurate după ${n.k} luni: în medie ${sg(x.fata,1)} puncte față de ${rp}, iar ${x.batPct}% l-au bătut.`;
  const sfat = { ajuta:'Rezultatul poate fi și noroc: urmărește-l în continuare, fără să pui mai mult din cauza lui.', pierde:`Dacă rămâne așa, banii noi sunt mai bine puși în fondul de bază (${esc(P().etfBaza||'VWCE')}) decât în acțiuni alese după semnale.`, egal:`Semnalele nu au adus nimic în plus față de un fond larg.`, devreme:'Până atunci, tratează semnalele ca pe o părere, nu ca pe o dovadă.' }[n.stare];
  return `<div class="card nota82" data-stare="${n.stare}" style="--k:var(${n.c});margin-bottom:8px"><div class="lbl">Nota analistului</div><h3>${esc(n.titlu)}</h3><p class="sub">${text} ${sfat}</p></div>`;
}
function jurnalTermen(j){
  const d = j?.primeleRezultate;
  return d ? (d>ziBucuresti()?`Primele semnale devin eligibile pe ${ziLunga(d)}.`:`Semnale eligibile din ${ziLunga(d)}. Se așteaptă cotațiile de închidere.`) : 'Încă nu sunt rezultate la 3 luni.';
}
function nimeritHTML(){
  const j = SNAP?.jurnalSemnale, h = `<div class="sec" style="margin-top:8px"><h2>Istoricul semnalelor</h2></div>`;
  if (!j?.intrari) return h + `<div class="card sub" style="line-height:1.55">Jurnalul se completează în analizele care au cotații de închidere. Rezultatele se măsoară după aproximativ 3 și 6 luni.</div>`;
  const N = [['merita','Merită'],['poate','Poate, cu o sumă mică'],['asteapta','Mai așteaptă'],['nu','Nu acum']];
  const are = t => N.some(([k])=>j.nivele?.[k]?.['t'+t]);
  const tabel = t => `<div class="lbl" style="margin-top:16px">După ${t} luni</div><div class="kv num" style="margin-top:8px">${N.map(([k,et])=>{ const x=j.nivele?.[k]?.['t'+t];
    return x?`<span>${et} <small class="sub">(${x.n})</small></span><span><b class="${cls(x.medie)}">${sg(x.medie,1)}%</b>${x.fataDeVWCE!=null?` · <span class="${cls(x.fataDeVWCE)}">${sg(x.fataDeVWCE,1)} pp</span> față de ${RP()}${x.comparate!=null?` (${x.comparate} cazuri)`:''}`:''} · la final ≤ −10%: ${x.caderi}%</span>`:`<span>${et}</span><span class="sub">încă nimic</span>`; }).join('')}</div>`;
  const acoperire = t => {
    const p=j.perioade?.[t];
    return p && (p.asteaptaPret || p.faraDate) ? `<div class="sub" style="margin-top:8px">La ${t} luni · ${p.asteaptaPret} așteaptă cotații · ${p.faraDate} fără suficiente date în interval.</div>`:'';
  };
  return h + notaHTML(j) + `<div class="card"><div class="sub" style="line-height:1.55">${j.intrari} verdicte notate din ${ziRo(j.prima,false)}, pe acțiunile tale și pe ideile analizate. Numerele din paranteză arată câte cazuri au fost măsurate efectiv. Mediile pe puține cazuri se pot schimba mult.</div>
    ${are(3)?tabel(3):`<div class="sub" style="margin-top:12px">${esc(jurnalTermen(j))}</div>`}${acoperire(3)}
    ${are(6)?tabel(6):''}${acoperire(6)}
    <div class="sub" style="margin-top:12px;line-height:1.55">Se compară prețuri de închidere în moneda fiecărui instrument, fără curs sau dividende. Pentru ${RP()} se folosesc aceleași date acolo unde cotațiile sunt disponibile.</div></div>`;
}
// ===== Jurnal =====
function intrareJ(j, etfNow){
  const now = SNAP?.pozitii.find(p=>p.symbol===j.symbol)?.ind?.pret;
  const r = j.pret&&now ? (now/j.pret-1)*100 : null, re = j.pretETF&&etfNow ? (etfNow/j.pretETF-1)*100 : null;
  return `<div style="padding:12px 0;border-bottom:1px solid var(--line)">
    <div class="row"><div><b>${esc(j.symbol)}</b> <span class="sub">${ACT[j.actiune]||''}</span></div><span class="sub">${ziRo(j.data)}</span></div>
    ${j.nota?`<div class="ink2" style="font-size:var(--t2);margin-top:4px">${esc(j.nota)}</div>`:''}
    <div class="row num" style="margin-top:8px;font-size:var(--t2)"><span class="mut">De atunci</span><span><b class="${cls(r)}">${sg(r,1)}%</b> <span class="mut">· VWCE ${sg(re,1)}%</span>${r!=null&&re!=null?` · <b class="${cls(r-re)}">${sg(r-re,1)} pp</b>`:''}</span></div>
    ${j.din==='cont'?'':`<button class="link" style="margin-top:8px;color:var(--mut);font-size:var(--t1)" data-c="${A('stergeJ',j.id)}">Șterge</button>`}</div>`;
}
// Jurnalul = notele tale + cumpărările/vânzările văzute în cont (fără dubluri cu „Am investit”).
function pretETFLa(data){ const e=SNAP?.pozitii.find(p=>p.etf)?.serie; if(!e) return null; let v=null; e.d.forEach((d,i)=>{ if(d<=data) v=e.c[i]; }); return v; }
function jurnalTot_(){
  const ops = (SNAP?.operatiuni||[]).filter(o=>o.tip!=='posibila_divizare').map((o,i)=>({ id:'op'+i+o.data+o.symbol, data:o.data, symbol:o.symbol, actiune:o.tip==='cumparare'?'cumparat':'vandut', din:'cont',
    nota:`${o.lei?`${S.privat?'•••':nf(o.lei,0)} lei · `:''}${nf(o.unitati,4)} unități la ${o.broker} (confirmat din cont)`, pret:o.pret, pretETF:pretETFLa(o.data) }));
  const local = J.filter(j=>!(j.actiune==='cumparat' && /^Planul lunii/.test(j.nota||'') && ops.some(o=>o.symbol===j.symbol && o.data.slice(0,7)===j.data.slice(0,7))));
  return [...ops, ...local].sort((a,b)=>b.data.localeCompare(a.data));
}
function jurnalSectiune(){
  const etfNow = SNAP?.pozitii.find(p=>p.etf)?.ind?.pret, J = jurnalTot_();
  return `<div class="sec"><h2>Deciziile tale</h2>${J.length>3?`<button class="link" data-c="${A('jurnalTot')}">Toate (${J.length}) ›</button>`:''}</div><div class="card" style="padding:4px 16px">${
    J.length ? J.slice(0,3).map(j=>intrareJ(j,etfNow)).join('') : `<div class="jgol">${ilustratie('gol')}</div><div class="sub" style="padding:0 0 12px;text-align:center">Cumpărările confirmate din cont apar aici automat. Din fișa unei acțiuni poți adăuga și o notă. Peste câteva luni vezi cum au ieșit deciziile, față de VWCE.</div>`}
    <div style="display:flex;gap:8px;padding:12px 0"><button class="btn ghost sm" style="flex:1" data-c="${A('exportJurnal')}">Salvează o copie</button><button class="btn ghost sm" style="flex:1" data-c="${A('alegeFisier')}">Încarcă o copie</button></div></div>`;
}
function jurnalTot(){
  const etfNow = SNAP?.pozitii.find(p=>p.etf)?.ind?.pret, J = jurnalTot_();
  openSheet(`${capFoaie('carte','Deciziile tale','Jurnalul stă doar pe acest telefon.')}${J.map(j=>intrareJ(j,etfNow)).join('')}<button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`);
}
function stergeJ(id){
  const j = J.find(x=>x.id===id); if(!j) return;
  openSheet(`<div class="grab"></div><h3 style="margin:4px 0 8px">Ștergi notița pentru ${esc(j.symbol)} din ${ziRo(j.data)}?</h3>
  <div class="sub" style="margin-bottom:16px">Nu se poate anula.</div>
  <button class="btn red" data-c="${A('stergeJConfirmat',id)}">Șterge</button><button class="btn ghost" data-c="${A('closeSheet')}">Renunță</button>`);
}
function exportJurnal(){
  const b = new Blob([JSON.stringify({app:'Analist',versiune:APP_VER,jurnal:J},null,1)],{type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `Analist_jurnal_${new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}.json`;
  document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}
function importJurnal(inp){
  const f = inp.files[0]; if(!f) return;
  f.text().then(t=>{ const d = JSON.parse(t); if(!Array.isArray(d.jurnal)) throw 0;
    const ids = new Set(J.map(x=>x.id)); const noi = d.jurnal.filter(x=>x&&x.id&&x.symbol&&!ids.has(x.id));
    J = [...noi, ...J].sort((a,b)=>b.id-a.id); saveJ(); render(); toast(`${noi.length} notițe adăugate.`); })
   .catch(()=>toast('Fișierul nu e o copie de jurnal Analist.')).finally(()=>inp.value='');
}

// ===== Raport =====
function md(t){
  const lines = esc(isoRo(t)).split('\n'); let h='', inUl=false;
  const inl = s => s.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s"]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer" style="color:var(--acc)">$1</a>');
  for (const l of lines) {
    const m = l.match(/^(#{1,3})\s+(.*)/), li = l.match(/^\s*[-*]\s+(.*)/);
    if (!li && inUl) { h+='</ul>'; inUl=false; }
    if (m) h += `<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`;
    else if (li) { if(!inUl){h+='<ul>';inUl=true;} h += `<li>${inl(li[1])}</li>`; }
    else if (l.trim()) h += `<p>${inl(l)}</p>`;
  }
  return h + (inUl?'</ul>':'');
}
// Raportul de dimineață, ca o revistă: antet cu data și timpul de citit, cuprins, apoi fiecare secțiune într-un card cu iconița ei.
// „Pe scurt” = puncte numerotate; „Semnale” = câte un card pe acțiune, cu sigla și semnalul colorat; procentele ies în evidență.
// Textul vine din raport (markdown simplu) și trece prin esc() înainte de orice formatare: nimic din el nu devine cod.
const RAP_SEC = [[/pe scurt/i,'bec','--acc'],[/semnal/i,'puls','--opor'],[/plan/i,'lista','--pos'],[/știri|stiri/i,'glob','--acc2'],[/mișcarea/i,'puls','--acc'],[/risc/i,'scut','--warn'],[/urmărit|urmarit|calendar/i,'calendar','--s4']];
const RAP_SEMN = [[/verific/i,'--verifica'],[/reechilibr/i,'--warn'],[/aștept|astept/i,'--asteapta'],[/nu mai adăuga/i,'--warn'],[/adaugă|cumpăr|reducere|oportunit/i,'--pos'],[/păstr/i,'--pastreaza']];
function rapInl(s){ // s e deja trecut prin esc()
  return s.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s"]+)\)/g,(m,t,u)=>{ let d=''; try { d=new URL(u.replace(/&amp;/g,'&')).hostname.replace(/^www\./,''); } catch(e){} return `<a class="rp-src" href="${u}" target="_blank" rel="noopener noreferrer">${t}${d&&d!==t?`<small>${d}</small>`:''}</a>`; })
    .replace(/(^|[\s(„])([+−-]?\d{1,3}(?:[.\d]{0,8})(?:,\d+)?\s?%)/g,(m,a,n)=>`${a}<span class="rp-nr${/^[+]/.test(n)?' pos':/^[−-]/.test(n)?' neg':''}">${n}</span>`);
}
function raportZiHTML(t){
  const L = esc(t).split('\n'), sec = []; let titlu = '', cur = null;
  for (const l of L) { const h = l.match(/^(#{1,3})\s+(.*)/);
    if (h && h[1].length === 1 && !titlu) { titlu = h[2]; continue; }
    if (h) { cur = { t: h[2], l: [] }; sec.push(cur); continue; }
    if (!l.trim()) continue; if (!cur) { cur = { t: '', l: [] }; sec.push(cur); } cur.l.push(l); }
  const cuv = (t.match(/\S+/g)||[]).length, min = Math.max(1, Math.round(cuv/200));
  const item = l => { const m = l.match(/^\s*[-*]\s+(.*)/); return m ? { li: true, x: m[1] } : { li: false, x: l }; };
  const corp = (x, i, s) => {
    if (/semnal/i.test(s.t)) { // „**GEV (GE Vernova): Reechilibrează.** text”
      const m = x.match(/^\*\*([A-Z0-9][A-Z0-9.]{0,11})(?:\s*\(([^)]{1,60})\))?\s*:\s*([^*]{1,60}?)\.?\*\*\s*(.*)$/);
      if (m) { const p = SNAP?.pozitii?.find(z => z.symbol === m[1] || z.symbol.replace(/\..*$/,'') === m[1]);
        const k = (RAP_SEMN.find(([re]) => re.test(m[3])) || [0,'--acc'])[1];
        return `<div class="rp-sem" style="--k:var(${k})">${p ? avatar(p,'mic') : `<span class="rp-tk">${m[1].slice(0,4)}</span>`}<div class="rp-st"><div class="rp-sh"><b>${m[1]}</b>${m[2]?`<span class="sub">${m[2]}</span>`:''}<span class="rp-pill">${m[3]}</span></div><p>${rapInl(m[4])}</p></div></div>`; } }
    const lead = x.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    if (/pe scurt/i.test(s.t)) return `<div class="rp-pct"><span class="rp-n num">${i+1}</span><div>${lead ? `<b class="rp-lead">${rapInl(lead[1])}</b>${lead[2]?`<p>${rapInl(lead[2])}</p>`:''}` : `<p>${rapInl(x)}</p>`}</div></div>`;
    return lead ? `<div class="rp-it"><b class="rp-lead">${rapInl(lead[1])}</b>${lead[2]?` <span>${rapInl(lead[2])}</span>`:''}</div>` : `<div class="rp-it">${rapInl(x)}</div>`;
  };
  // v0.48: „Pe scurt” stă deschis; restul secțiunilor se strâng într-un rând cu o previzualizare. Atingi și se deschid.
  const strans = cuv > 120, prev = s => { const x = (s.l.find(l=>item(l).li) || s.l[0] || ''), o = item(x).x.replace(/\*\*/g,'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1'); return o.length > 72 ? o.slice(0,70).replace(/\s+\S*$/,'').replace(/[.,:;!?]+$/,'')+'…' : o; };
  const card = (s, n) => { const [, ic0, k] = RAP_SEC.find(([re]) => re.test(s.t)) || [0,'raport','--acc']; let i = 0;
    const cnt = s.l.filter(l=>item(l).li).length||'', comutabil = strans && s.t && !/pe scurt/i.test(s.t);
    const stiri = /știri|stiri/i.test(s.t), pliat = comutabil && !(stiri && s.l.some(l=>/\]\(https:\/\//.test(l)));
    const cap = s.t ? (comutabil
      ? `<button class="rp-ch rp-tg" aria-expanded="${String(!pliat)}" data-c="${A('rapComuta', n)}"><span class="rp-ic">${ic(ic0)}</span><span class="rp-ht"><h3>${s.t}</h3><small>${prev(s)}</small></span><span class="rp-cnt num">${cnt}</span><span class="rp-sg" aria-hidden="true">›</span></button>`
      : `<div class="rp-ch"><span class="rp-ic">${ic(ic0)}</span><h3>${s.t}</h3><span class="rp-cnt num">${cnt}</span></div>`) : '';
    return `<section class="rp-card${pliat?' pliat':''}" id="rps${n}" style="--k:var(${k})">${cap}
      <div class="rp-body">${s.l.map(l => { const o = item(l); return o.li ? corp(o.x, i++, s) : `<p class="rp-p">${rapInl(o.x)}</p>`; }).join('')}</div></section>`; };
  return `<article class="rp cel-report"><div class="rp-hero"><span class="rp-kick">Raportul de dimineață</span><h2>${titlu || 'Raport'}</h2><div class="rp-meta"><span>${esc(etichetaDataRaport(t))}</span><span>${min} ${min===1?'minut':'minute'} de citit</span><span>${sec.length} ${sec.length===1?'secțiune':'secțiuni'}</span></div>
    ${sec.some(s=>s.t) ? `<div class="rp-toc" data-noswipe>${sec.map((s,n) => s.t ? `<button data-c="${A('rapSari', n)}">${s.t}</button>` : '').join('')}</div>` : ''}</div>
    ${sec.map(card).join('')}<div class="rp-foot">Datele portofoliului sunt din analiza indicată. Articolele afișează sursa și legătura disponibilă. Decizia îți aparține.</div></article>`;
}
function rapComuta(n){ const e = $('rps'+(+n)); if (!e) return; const des = e.classList.toggle('pliat') === false; e.querySelector('.rp-tg')?.setAttribute('aria-expanded', String(des)); vib(); if (des) rapSari(n); }
function rapSari(n){ const e = $('rps'+(+n)), sh = e?.closest('.sheet'); if (!e || !sh) return; e.classList.remove('pliat'); e.querySelector('.rp-tg')?.setAttribute('aria-expanded','true'); sh.scrollTo({ top: sh.scrollTop + e.getBoundingClientRect().top - sh.getBoundingClientRect().top - 12, behavior: miscareRedusa() ? 'auto' : 'smooth' }); }
function dataEditieiRaport(t, azi = ziBucuresti()){
  const titlu = t?.match(/^#\s+([^\r\n]+)/m)?.[1] || '';
  const iso = titlu.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const valida = d => { const x = new Date(d); return !isNaN(x) && x.toISOString().slice(0,10) === d; };
  if (iso) return valida(iso) && iso <= azi ? iso : null;
  const m = titlu.toLowerCase().match(/\b(\d{1,2})\s+([a-zăâîșț]+)\.?(?:\s+(\d{4}))?/);
  if (!m) return null;
  const l = LUNI_RO.findIndex(n=>m[2].length>=3 && n.toLowerCase().startsWith(m[2]));
  if (l < 0) return null;
  const zz = String(+m[1]).padStart(2,'0'), ll = String(l+1).padStart(2,'0'), an = +(m[3] || azi.slice(0,4));
  let d = `${an}-${ll}-${zz}`;
  if (!m[3] && d > azi) d = `${an-1}-${ll}-${zz}`;
  return valida(d) && d <= azi ? d : null;
}
function etichetaDataRaport(t){
  if (!t) return '';
  const azi = ziBucuresti(), d = dataEditieiRaport(t, azi);
  if (!d) return 'Data ediției este necunoscută';
  const data = `${+d.slice(8)} ${LUNI_RO[+d.slice(5,7)-1]} ${d.slice(0,4)}`;
  return d === azi ? `Azi · ${data}` : `Ediție anterioară · ${data}`;
}
function continutRaport(){
  const status = RAP_STARE || (!RAP ? 'Raportul de dimineață nu a sosit încă.' : '');
  return `${status?`<div class="al" role="status">${esc(status)}${RAP?' Se afișează ultima ediție salvată.':''}</div><button class="btn sm" data-c="${A('reincarcaRaport')}">Verifică din nou</button>`:''}${RAP?raportZiHTML(RAP):''}`;
}
function actualizeazaFoaieRaport(){
  const el = document.querySelector('.sheet.on [data-raport-continut]');
  if (el) el.innerHTML = continutRaport();
}
async function reincarcaRaport(){
  const sesiune = V, r = await reincarca();
  if (V !== sesiune) return;
  actualizeazaFoaieRaport();
  if (r && !RAP && !RAP_STARE) toast('Raportul nu a sosit încă.');
}
function raport(){ openSheet(`<div class="grab"></div><div data-raport-continut>${continutRaport()}</div><button class="btn ghost" style="margin-top:16px" data-c="${A('closeSheet')}">Închide</button>`); }

// ===== Setări =====
const SECRETE = [
  ['DATA_KEY','Analist','obligatoriu','Cheia care criptează datele tale în GitHub. Se generează aici, pe telefon. Pune-o ca secret și salveaz-o și în managerul de parole: fără ea, datele nu mai pot fi citite dacă pierzi telefonul.',null],
  ['T212_KEY','Trading 212','obligatoriu','În aplicația Trading 212: Setări → API (Beta) → Generate. Bifează Account data, Metadata, Portfolio, History și History - Orders (plus Dividends și Transactions, dacă apar). Fără Orders - Execute. Primești o cheie și un secret. Secretul apare o singură dată.',null],
  ['T212_SECRET','Trading 212','obligatoriu','Secretul generat odată cu cheia.',null],
  ['ETORO_API_KEY','eToro','recomandat','Pe site (nu din aplicație): Setări → Trading → API Key Management → Create New Key. Environment Real, Permissions Read. Fără eToro lipsesc pozițiile de acolo și graficele.','https://www.etoro.com/settings/trade'],
  ['ETORO_USER_KEY','eToro','recomandat','A doua cheie din aceeași pagină.','https://www.etoro.com/settings/trade'],
  ['FINNHUB_KEY','Finnhub','opțional','Cont gratuit. Cheia apare în dashboard. Aduce P/E, recomandările analiștilor și datele rezultatelor.','https://finnhub.io/register']];
const copiaza = t => { (navigator.clipboard?.writeText(t)||Promise.reject()).then(()=>{vib();toast(t.length>30?'Copiat.':'Copiat: '+t);}).catch(()=>toast(t)); };
async function verificaParola(pw){ const o=citesteSeif(); const k=await cheieParola(pw, b64d(o.sare), o.iter); if (o.v===2) await despacheteaza(k, o.w); else await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(o.iv)}, k, b64d(o.ct)); }
async function schimbaParola(){
  const a=$('pwv').value, n1=$('pwn1').value, n2=$('pwn2').value;
  if (!parolaAcceptata(n1)) { toast(putereParola(n1).t || `Minimum ${PAROLA_MIN} caractere.`); return; } if (n1!==n2) { toast('Parolele noi nu coincid.'); return; }
  try { await verificaParola(a); } catch(e) { vib(); toast('Parola actuală e greșită.'); return; }
  const o=citesteSeif(), sare=rnd(16); o.sare=b64e(sare); o.iter=ITER; o.v=2; o.w=await impacheteaza(await cheieParola(n1, sare, ITER), MK); LS.setItem(SEIF, JSON.stringify(o)); PAROLA_SCURTA=false; vib(); toast('Parola a fost schimbată. Fă o copie nouă a seifului: cea veche se deschide tot cu parola veche.'); render();
}
async function aratăCheia(){
  try { await verificaParola($('pwa').value); } catch(e) { vib(); toast('Parola e greșită.'); return; }
  $('dkv').innerHTML = `<button class="btn ghost sm num" style="width:100%;word-break:break-all;font-size:var(--t1);margin-top:8px" data-c="${A('copiaza',V.dataKey)}">${V.dataKey} ⧉</button><div class="sub" style="margin-top:4px">Salveaz-o în managerul de parole. Nu o trimite nimănui.</div>`;
  setTimeout(()=>{ if($('dkv')) $('dkv').innerHTML=''; }, 60000);
}
// ===== Copia de rezervă a seifului (S6) =====
// Fișierul conține exact seiful criptat (fără legătura cu amprenta, care ține de acest telefon). Nimic în clar în afară de repo.
async function exportSeif(){
  const pw = $('pwbk')?.value||''; if (!pw) { toast('Scrie parola actuală.'); return; }
  try { await verificaParola(pw); } catch(e) { vib(); toast('Parola e greșită.'); return; }
  const o = citesteSeif(); if (o?.v!==2) { toast('Seiful nu e în formatul nou. Deblochează din nou și reîncearcă.'); return; }
  const copie = {tip:'analist-seif', format:1, creat:new Date().toISOString(), app:APP_VER, repo:S.repo, seif:{v:2, iter:o.iter, sare:o.sare, w:o.w, iv:o.iv, ct:o.ct}};
  const url = URL.createObjectURL(new Blob([JSON.stringify(copie)], {type:'application/json'}));
  const a = document.createElement('a'); a.href=url; a.download=`analist-seif-${new Date().toISOString().slice(0,10)}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 10000);
  $('pwbk').value=''; S.copieSeif=Date.now(); save(); vib(); toast('Copia a fost descărcată.'); render();
}
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
function valideazaCopie(c){
  const sf = c?.seif, b = (x, min, max) => typeof x==='string' && B64.test(x) && x.length>=min && x.length<=max;
  if (!c || c.tip!=='analist-seif' || c.format!==1 || !sf || sf.v!==2) return 'Fișierul nu e o copie a seifului Analist.';
  if (!Number.isInteger(sf.iter) || sf.iter<1000 || sf.iter>10000000) return 'Copia are parametri nevalizi.';
  if (!b(sf.sare,20,32) || !b(sf.w?.iv,16,16) || !b(sf.w?.ct,40,80) || !b(sf.iv,16,16) || !b(sf.ct,20,2800000)) return 'Copia e deteriorată.';
  if (c.repo!=null && !(typeof c.repo==='string' && /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(c.repo))) return 'Copia are un repo nevalid.';
  return '';
}
function alegeSeif(){
  if (are_seif()) { toast('Există deja un seif pe acest telefon.'); return; }
  const inp = document.createElement('input'); inp.type='file'; inp.accept='application/json,.json';
  inp.onchange = () => importSeif(inp.files?.[0]); inp.click();
}
async function importSeif(f){
  if (!f) return; if (are_seif()) { toast('Există deja un seif pe acest telefon.'); return; }
  if (f.size > 4000000) { toast('Fișierul e prea mare pentru o copie a seifului.'); return; }
  let c; try { c = JSON.parse(await f.text()); } catch(e) { toast('Fișierul nu poate fi citit.'); return; }
  const err = valideazaCopie(c); if (err) { toast(err); return; }
  const sf = c.seif;
  LS.setItem(SEIF, JSON.stringify({v:2, iter:sf.iter, sare:sf.sare, w:{iv:sf.w.iv, ct:sf.w.ct}, iv:sf.iv, ct:sf.ct}));
  if (c.repo) S.repo = c.repo; S.esec={n:0,pana:0}; save(); LS.removeItem(KEY+'_pornire');
  vib(); toast('Copia a fost restaurată. Deblochează cu parola ei.'); blocheaza();
}
// ===== v0.38: starea comună a dispozitivelor (telefon, calculatoare) =====
// Se sincronizează: planul bifat, lecțiile, testele și exercițiile, Noutățile văzute, alarmele și activitatea confirmate, codul
// confirmat, data tokenului din cron-job.org, modul începător, profilul (orizont, sumă, alerte, decizii) și jurnalul.
// Fiecare câmp are ora ultimei schimbări și câștigă cea mai nouă. Pleacă doar diferența, criptată cu DATA_KEY, printr-o rulare
// scurtă a analizei (tokenurile nu au drept de scriere în repo). Ce nu ajunge (o rulare anulată de alta) se retrimite singur.
const SYNC_CAMPURI = ['planFacut','luniFacute','citite','quiz','notifVazut','alVazute','actConf','cod','cronExp','incepator','profil','exercitii','simulari'];
const acumISO = () => new Date().toISOString();
let SYNC_AMP = null, SYNC_JA = null, SYNC_T = 0, SYNC_OCUPAT = false;
const syncVal = k => { if (k !== 'profil') return S[k] ?? null; if (!V?.profil) return null; const { sincronizat, ...r } = V.profil; return r; };
// tipul așteptat al fiecărui câmp: o valoare de alt tip (dintr-o versiune viitoare sau stricată) se ignoră, nu strică aplicația
const SYNC_TIP = { planFacut:'string', luniFacute:'array', citite:'array', quiz:'object', notifVazut:'string', alVazute:'array', actConf:'array', cod:'object', cronExp:'string', incepator:'boolean', profil:'object', exercitii:'object', simulari:'object' };
const tipOk = (k, v) => v === null || (SYNC_TIP[k] === 'array' ? Array.isArray(v) : SYNC_TIP[k] === 'object' ? v && typeof v === 'object' && !Array.isArray(v) : typeof v === SYNC_TIP[k]);
function syncSet(k, v){
  if (!tipOk(k, v)) return;
  if (k === 'profil') {
    if (!V || !v) return;
    const p = { ...v, tinteProprii: v.tinteProprii ?? V.profil?.tinteProprii };
    V.profil = { ...p, sincronizat: !!V.profil?.sincronizat && JSON.stringify(profilDeTrimis(p)) === JSON.stringify(profilDeTrimis(V.profil)) };
  } else if (v === null || v === undefined) delete S[k]; else S[k] = v;
}
const syncAmp = () => Object.fromEntries(SYNC_CAMPURI.map(k => [k, JSON.stringify(syncVal(k))]));
const syncJA = () => new Map(J.map(x => [String(x.id), JSON.stringify(x)]));
const SY = () => (S.sync ||= { t:{}, jm:{}, js:{}, rt:{}, rj:{}, rs:{} });
const golit = v => v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Object.keys(v).length);
function syncInit(){
  if (!V) return; const prima = !S.sync, z = SY();
  // prima dată pe telefon: ce există deja pleacă în GitHub; un calculator nou doar primește (nu suprascrie telefonul)
  if (prima && !ePC()) { const t = acumISO(); for (const k of SYNC_CAMPURI) if (!golit(syncVal(k))) z.t[k] = t; for (const x of J) z.jm[String(x.id)] = t; }
  SYNC_AMP = syncAmp(); SYNC_JA = syncJA(); saveRaw(); if (prima && !ePC()) syncProgrameaza(3000);
}
function syncDetecteaza(){
  if (!V || !SYNC_AMP) return; const a = syncAmp(), z = SY(), t = acumISO(); let sch = false;
  for (const k of SYNC_CAMPURI) if (a[k] !== SYNC_AMP[k]) { z.t[k] = t; sch = true; }
  const ja = syncJA();
  for (const [id, x] of ja) if (SYNC_JA.get(id) !== x) { z.jm[id] = t; delete z.js[id]; sch = true; }
  for (const id of SYNC_JA.keys()) if (!ja.has(id)) { z.js[id] = t; delete z.jm[id]; sch = true; }
  SYNC_AMP = a; SYNC_JA = ja; if (sch) { saveRaw(); syncProgrameaza(); }
}
function syncDiferenta(){
  const z = SY(), d = { v:1, t:{}, c:{}, j:[], s:{} };
  for (const k of SYNC_CAMPURI) if (z.t[k] && (!z.rt[k] || z.t[k] > z.rt[k])) { d.t[k] = z.t[k]; d.c[k] = syncVal(k); }
  for (const x of J) { const id = String(x.id), m = z.jm[id]; if (m && (!z.rj[id] || m > z.rj[id])) d.j.push({ ...x, m }); }
  for (const [id, t] of Object.entries(z.js)) if (!z.rs[id] || t > z.rs[id]) d.s[id] = t;
  return d;
}
const syncDeTrimis = d => Object.keys(d.t).length + d.j.length + Object.keys(d.s).length;
function syncProgrameaza(ms = 20000){ clearTimeout(SYNC_T); SYNC_T = setTimeout(syncTrimite, ms); }
// Trimite o tranșă și așteaptă să apară în starea comună înainte de următoarea.
async function syncTrimite(){
  SYNC_T = 0;
  if (SYNC_OCUPAT || !live() || !DK || ePCcitire() || OFFLINE) return;
  const diferenta = syncDiferenta();
  if (!syncDeTrimis(diferenta)) return;
  const sesiune = V, repo = S.repo;
  const curent = () => V === sesiune && S.repo === repo && live();
  SYNC_OCUPAT = true;
  let reluare = 0;
  try {
    const d = { v:1, t:{}, c:{}, j:[], s:{} };
    const adauga = [
      ...Object.keys(diferenta.t).map(k => () => { d.t[k] = diferenta.t[k]; d.c[k] = diferenta.c[k]; return () => { delete d.t[k]; delete d.c[k]; }; }),
      ...Object.entries(diferenta.s).map(([id, t]) => () => { d.s[id] = t; return () => { delete d.s[id]; }; }),
      ...diferenta.j.map(x => () => { d.j.push(x); return () => { d.j.pop(); }; }),
    ];
    const lungime = x => new TextEncoder().encode(JSON.stringify(x)).length;
    for (const adaugaElement of adauga) {
      const retrage = adaugaElement();
      if (lungime(d) > 44000) retrage();
    }
    if (!syncDeTrimis(d)) {
      toast('O modificare depășește limita de sincronizare. Este păstrată pe acest dispozitiv.');
      return;
    }
    const ct = await encInput('stare', d);
    if (!curent()) return;
    await gh('/actions/workflows/analiza.yml/dispatches', { method:'POST', body: JSON.stringify({ ref:'main', inputs:{ mod:'sync', stare: ct } }) });
    if (!curent()) return;
    SY().trimis = acumISO(); saveRaw();
    for (let i = 0; i < 24 && curent(); i++) {
      await new Promise(r => setTimeout(r, 10000));
      if (!curent()) return;
      const r = await fisier('date/utilizator.enc').catch(() => null);
      const u = r?.text ? await decDate(r.text).then(J_).catch(() => null) : null;
      if (!u || !curent()) continue;
      syncAplica(u);
      const z = SY();
      const confirmat = Object.entries(d.t).every(([k,t]) => z.rt[k] >= t)
        && Object.entries(d.s).every(([id,t]) => z.rs[id] >= t || z.rj[id] > t)
        && d.j.every(x => z.rj[x.id] >= x.m || z.rs[x.id] >= x.m);
      if (confirmat) {
        if (syncDeTrimis(syncDiferenta())) reluare = 1000;
        render();
        return;
      }
    }
    if (curent()) toast('Sincronizarea este în așteptare. Modificările sunt salvate local.');
    reluare = 60000;
  } catch(e) {
    if (curent()) toast('Sincronizarea nu a reușit. Modificările sunt salvate local.');
    reluare = 60000;
  } finally {
    SYNC_OCUPAT = false;
    if (curent() && reluare) syncProgrameaza(reluare);
  }
}
// Starea comună citită din GitHub: câmpurile mai noi decât cele de aici le înlocuiesc; jurnalul se îmbină notiță cu notiță.
function syncAplica(u){
  if (!V || !u || typeof u !== 'object') return false; const z = SY(); let sch = false, schJ = false;
  const lj = Array.isArray(u.j) ? u.j.filter(x => x && x.id != null && typeof x.m === 'string') : [];
  z.rt = u.t && typeof u.t === 'object' ? { ...u.t } : {}; z.rs = u.s && typeof u.s === 'object' ? { ...u.s } : {};
  z.rj = Object.fromEntries(lj.map(x => [String(x.id), x.m]));
  for (const k of SYNC_CAMPURI) { const rt = z.rt[k]; if (typeof rt === 'string' && (!z.t[k] || rt > z.t[k]) && u.c && Object.hasOwn(u.c, k) && tipOk(k, u.c[k])) { syncSet(k, u.c[k]); z.t[k] = rt; sch = true; } }
  const loc = new Map(J.map(x => [String(x.id), x]));
  for (const x of lj) { const id = String(x.id);
    if (loc.has(id) ? (!z.jm[id] || x.m > z.jm[id]) : !(z.js[id] >= x.m)) { const { m, ...rest } = x; loc.set(id, rest); z.jm[id] = m; delete z.js[id]; schJ = true; } }
  for (const [id, t] of Object.entries(z.rs)) if (loc.has(id) && (!z.jm[id] || t >= z.jm[id])) { loc.delete(id); z.js[id] = t; delete z.jm[id]; schJ = true; }
  if (schJ) { J = [...loc.values()].sort((a, b) => (b.id > a.id ? 1 : -1)); V.jurnal = J; }
  if (sch || schJ) salveazaSeif();
  SYNC_AMP = syncAmp(); SYNC_JA = syncJA(); saveRaw();
  // ce n-a ajuns încă în GitHub pleacă din nou, dacă a trecut destul de la ultima trimitere
  if (!SYNC_OCUPAT && syncDeTrimis(syncDiferenta()) && !SYNC_T && (!z.trimis || Date.now() - Date.parse(z.trimis) > 4 * 60e3)) syncProgrameaza(5000);
  return sch || schJ;
}
// când pleci din aplicație, ce aștepta să plece pleacă imediat
document.addEventListener('visibilitychange', () => { if (document.hidden && SYNC_T && live()) { clearTimeout(SYNC_T); syncTrimite(); } });
// ===== v0.36: calculatoarele =====
// Telefonul face un fișier pentru calculator: cheia de date, cheia rapoartelor, profilul și un token GitHub separat, doar de citire.
// Fișierul e criptat cu un cod aleator de 20 de caractere (~99 de biți, plus PBKDF2 600.000), afișat doar pe telefon:
// fișierul și codul nu călătoresc împreună. „Calculatorul meu” are toate funcțiile; „De la muncă” doar citește (token fără Actions).
const ePCdisp = () => matchMedia('(pointer:fine)').matches && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const ePC = () => !!V?.pc;
const ePCcitire = () => !!V?.pc && V.pc.acces !== 'complet'; // calculator „doar citire” (de la muncă)
function doarCitire(){ if (!ePCcitire()) return false; toast('Calculatorul acesta doar citește. Planul, alertele și analiza se schimbă de pe telefon sau de pe calculatorul tău.'); return true; }
const COD_ALF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // fără 0/O și 1/I/L, ca să nu se confunde la scris
function codCalc(){ let o = ''; while (o.length < 20) for (const b of rnd(32)) if (b < 248 && o.length < 20) o += COD_ALF[b % 31]; return o.match(/.{5}/g).join('-'); }
const normCod = c => String(c||'').toUpperCase().replace(/[^A-Z0-9]/g, '');
const codValid = c => c.length === 20 && [...c].every(x => COD_ALF.includes(x));
const NUME_OK = /^[\p{L}\p{N} ._'-]{1,32}$/u, TOKEN_OK = /^(github_pat_|ghp_)[A-Za-z0-9_]{20,255}$/, REPO_OK = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
async function cripteazaCalc(pkg, cod){
  const sare = rnd(16), iv = rnd(12), k = await cheieParola(normCod(cod), sare, ITER);
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, k, new TextEncoder().encode(JSON.stringify(pkg)));
  return {tip:'analist-calculator', format:1, creat:new Date().toISOString(), iter:ITER, sare:b64e(sare), iv:b64e(iv), ct:b64e(ct)};
}
let CALC_ACCES = 'complet';
function calcAcces(k){ CALC_ACCES = k === 'citire' ? 'citire' : 'complet'; const t = $('ctok')?.value, n = $('cnume')?.value, d = $('cdisp')?.value; calculatoareFoaie(); if ($('ctok')) { $('ctok').value = t||''; $('cnume').value = n||''; $('cdisp').value = d||''; } }
const pasG = (n, t, html) => `<div class="pasdu"><span class="nivn">${n}</span><div style="min-width:0;flex:1"><b>${t}</b><div class="sub" style="margin-top:4px;line-height:1.55">${html}</div></div></div>`;
// --- pe telefon ---
function calculatoareFoaie(){
  if (!V || ePC()) return; const l = V.calculatoare || [];
  const cplt = CALC_ACCES === 'complet';
  foaie(`<div data-f="calc">${capFoaie('ecran','Calculatoare','Analist pe PC, sincronizat cu telefonul')}
    <div class="sub" style="line-height:1.55">Pe calculator vezi tot ce vezi aici, pe ecran mare. Ce schimbi pe un dispozitiv (jurnal, plan bifat, lecții, alerte, decizii) ajunge criptat și pe celelalte, în aproximativ un minut. Fiecare calculator are tokenul lui GitHub: dacă îl ștergi, calculatorul nu mai vede nimic, iar telefonul merge mai departe.</div>
    ${l.length ? `<div class="lbl" style="margin:16px 0 8px">Conectate (${l.length})</div><div class="card grp">${l.map(c => rowS('--acc','ecran',esc(c.nume),`${c.acces==='complet'?'toate funcțiile':'doar citire'} · fișier din ${esc(ziLunga(c.creat.slice(0,10)))}`,null,['calculatorDetalii', c.id])).join('')}</div>` : ''}
    <div class="lbl" style="margin:16px 0 8px">Conectează un calculator nou</div>
    <div class="seg" style="margin-bottom:8px"><button class="${cplt?'on':''}" data-c="${A('calcAcces','complet')}">Calculatorul meu</button><button class="${cplt?'':'on'}" data-c="${A('calcAcces','citire')}">De la muncă</button></div>
    <div class="sub" style="line-height:1.55;margin-bottom:8px">${cplt ? '<b>Toate funcțiile</b>, ca pe telefon: analiza la cerere, planul, alertele, notificările pe calculator.' : '<b>Doar citire</b>: vezi totul, dar calculatorul nu pornește analize și nu schimbă nimic. Potrivit pentru un calculator pe care nu-l controlezi tu.'}</div>
    ${pasG(1, 'Un token nou, doar pentru calculator', `Deschide <a class="ext" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer" style="color:var(--acc)">pagina de token nou din GitHub</a>. Nume: „Analist PC”, expirare 1 an, Repository access: <b>Only select repositories</b> → ${esc(S.repo.split('/')[1]||'')}. La Permissions → Repository permissions: <b>Contents: Read-only</b>${cplt ? ' și <b>Actions: Read and write</b>' : ', fără Actions'}. Nimic altceva. Copiază tokenul.`)}
    <input id="ctok" type="password" autocomplete="off" spellcheck="false" placeholder="Lipește tokenul calculatorului (github_pat_…)">
    ${pasG(2, 'Nume', 'Numele tău apare pe calculator, ca să știi mereu în ce cont ești. Numele calculatorului te ajută să-l recunoști în listă.')}
    <input id="cnume" autocomplete="off" maxlength="24" placeholder="Numele tău (ex. Costi)" value="${esc(S.nume||'')}">
    <input id="cdisp" autocomplete="off" maxlength="32" placeholder="Numele calculatorului (ex. PC acasă)">
    <button class="btn" id="bcalc" data-c="${A('creeazaCalculator')}">Fă fișierul pentru calculator</button>
    ${pasG(3, 'Pe calculator', 'Trimite-ți fișierul pe calculator (Google Drive, e-mail către tine sau cablu). Deschide pe calculator linkul aplicației, apasă <b>Conectează acest calculator</b>, alege fișierul și scrie codul pe care ți-l arată telefonul. <b>Codul nu-l trimite niciodată împreună cu fișierul.</b>')}
    <button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button></div>`);
}
async function creeazaCalculator(){
  if (!V || ePC()) return;
  const tok = ($('ctok')?.value||'').trim(), nume = ($('cnume')?.value||'').trim(), disp = ($('cdisp')?.value||'').trim();
  if (!TOKEN_OK.test(tok)) { toast('Lipește tokenul nou (începe cu github_pat_).'); return; }
  if (tok === V.token || (V.calculatoare||[]).some(c => c.token === tok)) { toast('Fă un token nou, doar pentru acest calculator.'); return; }
  if (!NUME_OK.test(nume)) { toast('Scrie numele tău (litere, cifre, spații).'); return; }
  if (!NUME_OK.test(disp)) { toast('Scrie un nume pentru calculator (ex. PC acasă).'); return; }
  const b = $('bcalc'); if (b) { b.disabled = true; b.textContent = 'Verific tokenul…'; }
  try {
    const sn = await gh('/contents/date/snapshot.enc', {token:tok, raw:true, optional:true});
    if (sn === null) throw new Error('Tokenul nu vede datele analizei. Verifică repo-ul ales la crearea lui.');
    const act = await fetch(GH+S.repo+'/actions/workflows', {cache:'no-store', headers:{Authorization:'Bearer '+tok, Accept:'application/vnd.github+json'}});
    if (CALC_ACCES === 'complet' && !act.ok) throw new Error('Tokenul nu are acces la Actions. Pentru calculatorul tău bifează și Actions: Read and write.');
    if (CALC_ACCES !== 'complet' && act.ok) throw new Error('Tokenul are acces la Actions. Pentru calculatorul de la muncă bifează doar Contents: Read-only.');
  } catch(e) { toast(e.message || 'Tokenul nu a putut fi verificat.'); if (b) { b.disabled = false; b.textContent = 'Fă fișierul pentru calculator'; } return; }
  const c = {id:b64url(rnd(6)), nume:disp, creat:new Date().toISOString(), cod:codCalc(), token:tok, acces:CALC_ACCES === 'complet' ? 'complet' : 'citire'};
  V.calculatoare = [...(V.calculatoare||[]), c]; S.nume = nume; save(); await salveazaSeif();
  await descarcaCalculator(c.id); vib(); calculatorDetalii(c.id);
}
async function descarcaCalculator(id){
  const c = (V?.calculatoare||[]).find(x => x.id === id); if (!c || ePC()) return;
  const pkg = {tip:'analist-calculator-date', repo:S.repo, nume:S.nume||'', dispozitiv:c.nume, creat:c.creat, acces:c.acces||'citire', token:c.token, dataKey:V.dataKey, priv:V.priv||null, profil:V.profil||null, tokenExp:plusZile(c.creat.slice(0,10), 365)};
  const slug = c.nume.normalize('NFD').replace(/[^\w]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,24) || 'pc';
  descarca(`analist-calculator-${slug}.json`, JSON.stringify(await cripteazaCalc(pkg, c.cod)), 'application/json');
}
function calculatorDetalii(id){
  const c = (V?.calculatoare||[]).find(x => x.id === id); if (!c) return;
  foaie(`<div data-f="calcd">${capFoaie('ecran', c.nume, `fișier făcut pe ${ziLunga(c.creat.slice(0,10))}`)}
    <div class="lbl" style="margin:8px 0 8px">Codul pentru calculator</div>
    <div class="codc num" id="ccodv">${esc(c.cod)}</div>
    <div class="sub" style="line-height:1.55;margin-top:8px">Îl scrii pe calculator, lângă fișier. Nu-l trimite împreună cu fișierul. Îl găsești oricând aici.</div>
    <button class="btn ghost" style="margin-top:12px" data-c="${A('descarcaCalculator', c.id)}">Descarcă din nou fișierul</button>
    <button class="btn ghost red" data-c="${A('stergeCalculatorIntreaba', c.id)}">Deconectează calculatorul</button>
    <button class="btn ghost" data-c="${A('calculatoareFoaie')}">Înapoi</button></div>`);
}
function stergeCalculatorIntreaba(id){
  const c = (V?.calculatoare||[]).find(x => x.id === id); if (!c) return;
  foaie(`${capFoaie('ecran', `Deconectezi „${c.nume}”?`, '', '--neg')}
    <div class="sub" style="line-height:1.55;margin-bottom:12px">Ca să nu mai vadă nimic, șterge în GitHub tokenul calculatorului (cel făcut pentru el). Fără token, fișierul și codul nu mai deschid nimic. Telefonul nu e afectat.</div>
    <a class="btn ghost" style="display:block;text-align:center;text-decoration:none" href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener noreferrer">Deschide tokenurile din GitHub ↗</a>
    <button class="btn red" data-c="${A('stergeCalculator', c.id)}">Am șters tokenul, scoate-l din listă</button>
    <button class="btn ghost" data-c="${A('calculatorDetalii', c.id)}">Renunță</button>`);
}
async function stergeCalculator(id){
  if (!V || ePC()) return; V.calculatoare = (V.calculatoare||[]).filter(x => x.id !== id); await salveazaSeif(); vib(); toast('Calculatorul a fost scos din listă.'); calculatoareFoaie(); render();
}
// --- pe calculator ---
let CALC_F = null, CALC_MOD = 'meu';
function conectCalcFoaie(sesiune){
  const alt = are_seif(), ses = sesiune === true || alt; CALC_F = null; CALC_MOD = ses ? 'sesiune' : 'meu';
  openSheet(`${capFoaie('ecran','Conectează acest calculator','cu fișierul și codul de pe telefon')}
    <div class="sub" style="line-height:1.55">Pe telefon: Setări → Avansat → <b>Calculatoare</b>. Telefonul îți dă un fișier și un cod. Ce poate face calculatorul (toate funcțiile sau doar citire) ai ales pe telefon.</div>
    <div style="margin-top:12px">${pasG(1, 'Fișierul de pe telefon', '<button class="btn ghost sm" id="cfb" style="width:100%;margin-top:8px" data-c="'+A('alegeFisCalc')+'">Alege fișierul analist-calculator-….json</button>')}
    ${pasG(2, 'Codul de pe telefon', '<input id="ccod" class="num" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="29" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" style="margin-top:8px">')}
    ${pasG(3, 'Cum rămâne', ses
      ? `<div class="vps ok" style="margin-top:8px"><b>Sesiune fără urme</b></div><div style="margin-top:8px">Nimic nu se salvează pe acest calculator. Se închide singură după 5 minute fără activitate, când închizi tabul sau când apeși Blochează. Sumele pornesc ascunse.${alt ? ` Contul ${S.nume ? 'lui <b>'+esc(S.nume)+'</b>' : 'deja conectat'} de pe acest calculator rămâne neatins și nu se amestecă cu al tău.` : ''}</div>`
      : `<div class="seg" id="cmod" style="margin-top:8px"><button class="on" data-c="${A('calcMod','meu')}">Calculatorul meu</button><button data-c="${A('calcMod','sesiune')}">Comun sau de la muncă</button></div>
        <div id="cmeu"><div style="margin:8px 0">Rămâne conectat, criptat cu o parolă pentru acest calculator (minimum ${PAROLA_MIN} caractere). Doar pe un calculator pe care îl folosești numai tu.</div>
        <input id="cpw1" type="password" autocomplete="new-password" placeholder="Parola pentru acest calculator" data-in="${A('arataForta','$val','fcp')}">${fortaHTML('fcp')}
        <input id="cpw2" type="password" autocomplete="new-password" placeholder="Parola, încă o dată"></div>
        <div id="cses" hidden><div style="margin-top:8px">Nimic nu se salvează pe calculator. Se închide singură după 5 minute fără activitate, când închizi tabul sau când apeși Blochează. Sumele pornesc ascunse. Data viitoare alegi din nou fișierul și scrii codul.</div></div>`)}</div>
    <button class="btn" id="bcdes" style="margin-top:12px" data-c="${A('deschideCalculator')}">Deschide</button>
    <button class="btn ghost" data-c="${A('closeSheet')}">Renunță</button>`);
}
function calcMod(k){ if (!['meu','sesiune'].includes(k) || !$('cmod')) return; CALC_MOD = k; $('cmod').querySelectorAll('button').forEach((b,i) => b.classList.toggle('on', (i===0) === (k==='meu'))); $('cmeu').hidden = k !== 'meu'; $('cses').hidden = k === 'meu'; }
function alegeFisCalc(){
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return;
    if (f.size > 300000) { toast('Fișierul e prea mare pentru un fișier de calculator.'); return; }
    let c; try { c = JSON.parse(await f.text()); } catch(e) { toast('Fișierul nu poate fi citit.'); return; }
    const b = (x, min, max) => typeof x === 'string' && B64.test(x) && x.length >= min && x.length <= max;
    if (c?.tip === 'analist-seif') { toast('Acesta e o copie a seifului telefonului. Pe calculator folosește fișierul din Setări → Avansat → Calculatoare.'); return; }
    if (c?.tip !== 'analist-calculator' || c.format !== 1 || !Number.isInteger(c.iter) || c.iter < 100000 || c.iter > 10000000 || !b(c.sare,24,24) || !b(c.iv,16,16) || !b(c.ct,40,300000)) { toast('Fișierul nu e un fișier de calculator Analist.'); return; }
    CALC_F = c; const e = $('cfb'); if (e) { e.textContent = '✓ ' + f.name.slice(0, 60); e.classList.add('ok'); } };
  inp.click();
}
let CALC_OCUPAT = false;
async function deschideCalculator(){
  if (CALC_OCUPAT || V) return;
  if (!CALC_F) { toast('Alege fișierul de pe telefon.'); return; }
  const cod = normCod($('ccod')?.value); if (!codValid(cod)) { toast('Codul are 20 de litere și cifre, ca pe telefon.'); return; }
  const ses = CALC_MOD === 'sesiune' || are_seif(); let pw = '';
  if (!ses) { pw = $('cpw1')?.value || ''; if (!parolaAcceptata(pw)) { toast(`Alege o parolă mai puternică (minimum ${PAROLA_MIN} caractere).`); return; } if (pw !== $('cpw2')?.value) { toast('Parolele nu coincid.'); return; } }
  CALC_OCUPAT = true; const bt = $('bcdes'); if (bt) { bt.disabled = true; bt.textContent = 'Se deschide…'; }
  const gata = m => { CALC_OCUPAT = false; if (bt) { bt.disabled = false; bt.textContent = 'Deschide'; } if (m) toast(m); };
  let pkg;
  try { const k = await cheieParola(cod, b64d(CALC_F.sare), CALC_F.iter); pkg = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(CALC_F.iv)}, k, b64d(CALC_F.ct)))); }
  catch(e) { vib(); return gata('Codul nu se potrivește cu fișierul.'); }
  const okPriv = pkg.priv === null || (pkg.priv && typeof pkg.priv === 'object' && pkg.priv.kty === 'RSA');
  let dk; try { dk = unb64url(pkg.dataKey); } catch(e) {}
  if (pkg?.tip !== 'analist-calculator-date' || !REPO_OK.test(pkg.repo) || !TOKEN_OK.test(pkg.token) || dk?.length !== 32 || !okPriv || typeof pkg.nume !== 'string' || (pkg.nume !== '' && !NUME_OK.test(pkg.nume)) || !NUME_OK.test(pkg.dispozitiv||'')) return gata('Fișierul e deteriorat. Fă altul de pe telefon.');
  // fișierul trebuie să deschidă chiar datele din repo-ul lui: tokenul le vede, iar cheia le decriptează
  try {
    const r = await fetch(GH+pkg.repo+'/contents/date/snapshot.enc', {cache:'no-store', headers:{Authorization:'Bearer '+pkg.token, Accept:'application/vnd.github.raw'}});
    if (r.status === 401) return gata('Tokenul calculatorului a expirat sau a fost șters. Fă un fișier nou de pe telefon.');
    if (!r.ok) return gata(r.status === 404 ? 'Tokenul calculatorului nu vede datele. Fă un fișier nou de pe telefon.' : 'GitHub nu răspunde. Reîncearcă.');
    const o = JSON.parse(await r.text()), k = await crypto.subtle.importKey('raw', dk, 'AES-GCM', false, ['decrypt']);
    await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(o.iv)}, k, b64d(o.ct));
  } catch(e) { return gata(e instanceof TypeError ? 'Fără internet. Reîncearcă.' : 'Fișierul nu se potrivește cu datele din GitHub.'); }
  const cont = {token:pkg.token, dataKey:pkg.dataKey, priv:pkg.priv, profil:pkg.profil||null, jurnal:[], pc:{dispozitiv:pkg.dispozitiv, creat:pkg.creat, acces:pkg.acces === 'complet' ? 'complet' : 'citire'}};
  const setari = {repo:pkg.repo, nume:pkg.nume, tokenExp:typeof pkg.tokenExp === 'string' && /^\d{4}-\d\d-\d\d$/.test(pkg.tokenExp) ? pkg.tokenExp : null, tokenEstimat:true, turVazut:true, stiut:true};
  try {
    if (ses) { LS.mem = new Map(); FIS = {}; S = Object.assign(S_IMPLICIT(), setari, {privat:true}); save(); V = cont; await pregatesteChei(); }
    else { Object.assign(S, setari); save(); LS.removeItem(KEY+'_pornire'); await creeazaSeif(pw, cont); }
  } catch(e) { return gata('Nu s-a putut deschide: ' + e.message); }
  CALC_OCUPAT = false; CALC_F = null; closeSheet(); vib();
  await dupaDeblocare(); toast(ses ? 'Sesiune fără urme: nimic nu se salvează pe acest calculator.' : 'Calculatorul e conectat.');
}
// Valorile generate la pornire stau temporar pe telefon, până se creează seiful (apoi se mută în el).
const PORN = () => { try { return JSON.parse(LS.getItem(KEY+'_pornire')||'{}'); } catch(e){ return {}; } };
const setPorn = o => LS.setItem(KEY+'_pornire', JSON.stringify({...PORN(), ...o}));
function cheieNoua(){ setPorn({dataKey:b64url(crypto.getRandomValues(new Uint8Array(32)))}); render(); }
function cheieExistenta(){ const k=($('fdk').value||'').trim(); try { if(unb64url(k).length!==32) throw 0; } catch(e){ toast('Cheia nu are formatul corect (43 de caractere).'); return; } setPorn({dataKey:k, existenta:true}); render(); toast('Cheia de date a fost preluată.'); }
const STAREI = {ok:['✓','--pos'],eroare:['✗','--neg'],lipsa:['!','--warn'],optional:['○','--mut']};
const NUMEC = {seif:'Cheia de date (DATA_KEY)',t212:'Trading 212',etoro:'eToro',finnhub:'Finnhub',push:'Notificări pe telefon',bnr:'Curs BNR'};
// Setări pe calculatorul „de la muncă”: doar citire. Fără analiză la cerere, notificări, amprentă sau oprire de urgență (se fac de pe telefon).
// v0.88: în față stă ce folosești; restul e la „Avansat”. Orice rând cu o problemă urcă singur la „De rezolvat”, ca să nu rămână ascuns.
let SET_AV = false;
function setAvansat(){ SET_AV = !SET_AV; vib(); const b = $('setav'), l = $('setavl'); if (!b || !l) return; b.setAttribute('aria-expanded', SET_AV); l.hidden = !SET_AV; }
function setariGrupe(randuri){ // [grup, are o problemă, html]
  const l = randuri.filter(Boolean), g = k => l.filter(([x,pr])=>k==='rau' ? pr : !pr && x===k).map(x=>x[2]).join(''), gr = (t,k) => g(k) ? `<div class="sec"><h2>${t}</h2></div><div class="card grp">${g(k)}</div>` : '';
  return `${gr('De rezolvat','rau')}${gr('Aplicația','app')}${gr('Securitate','sec')}
    <div class="card grp setav"><button class="it" id="setav" style="--k:var(--mut)" aria-expanded="${SET_AV}" aria-controls="setavl" data-c="${A('setAvansat')}"><span class="ib2">${ic('setari')}</span><span class="tx"><b>Avansat</b><small>analiza, conexiunile, exportul și ce folosești rar</small></span><span class="ch">${ic('chev')}</span></button>
      <div id="setavl" ${SET_AV?'':'hidden'}>${g('av')}</div></div>`;
}
function setariPC(rau, ok, z, avert){
  const ses = SESIUNE(), d = V.pc?.dispozitiv || 'calculator';
  return `<div class="card" style="display:flex;gap:16px;align-items:center;margin-top:8px">${LOGO_VIU()}<div><div style="font-size:var(--t4);font-weight:800">Analist${S.nume?' · '+esc(S.nume):''}</div><div class="sub">${ses?'Sesiune fără urme':esc(d)} · doar citire · ${APP_VER}</div>
      <div class="sub" style="margin-top:4px;color:var(${rau?'--neg':'--pos'})">${rau?`${rau} ${rau===1?'conexiune are':'conexiuni au'} probleme`:`${ok} conexiuni active · date criptate`}</div></div></div>
    <div class="card sub" style="line-height:1.55">Pe acest calculator, Analist doar citește. Analiza, planul, alertele și notificările se schimbă de pe telefon; aici apar la următoarea actualizare.${ses?' <b class="ink2">Nimic nu se salvează pe acest calculator.</b> Sesiunea se închide după 5 minute fără activitate sau când închizi tabul.':''}</div>
    ${setariGrupe([
      ['app', false, rowS('--acc','paleta','Aspect', `${({auto:'tema automată',dark:'întunecată',light:'luminoasă'})[S.tema]||'tema automată'} · ${incepator()?'mod începător':'mod complet'}`,null,['aspectFoaie'])],
      ['app', false, rowS('--s4','info','Ajutor','gesturi, turul aplicației, versiunea',null,['ajutorFoaie'])],
      ['app', false, rowS('--acc','carte','Dicționar','ce înseamnă ETF, randament, inflație și altele',null,['glosar'])],
      ['sec', false, rowS('--acc','lacat',ses?'Închide sesiunea':'Blochează acum', ses?'nu rămâne nimic pe calculator':'singură după 2 minute în fundal sau 10 fără activitate',null,['blocheazaAcum'])],
      !ses && ['sec', PAROLA_SCURTA, rowS(PAROLA_SCURTA?'--warn':'--s5','scut','Parola și cheile', PAROLA_SCURTA?avert(`parola are sub ${PAROLA_MIN} caractere`):'parola acestui calculator',null,['parolaFoaie'])],
      ['av', rau>0, rowS(rau?'--neg':'--pos','link','Conexiuni', rau ? `<span style="color:var(--neg)">${rau} cu probleme</span>` : `${ok} active`, null, ['conexiuniFoaie'])],
      SNAP && (()=>{ const vp = verificareProbleme(), n = vp.randament.length + vp.curs.length; return ['av', n>0, rowS(n?'--warn':'--pos','scut','Verificarea cifrelor', n ? `<span style="color:var(--warn)">${n} de verificat</span>` : 'randamentul și cursul, pe altă cale', null, ['verificareFoaie'])]; })(),
      ['av', z!=null&&z<=30, rowS(z!=null&&z<=30?'--warn':'--s4','lacat','Tokenul calculatorului', z==null?'data expirării nu e cunoscută':z<=0?'<span style="color:var(--neg)">a expirat: fă un fișier nou de pe telefon</span>':z<=30?avert(`expiră pe ${esc(ziLunga(S.tokenExp))}`):`expiră pe ${esc(ziLunga(S.tokenExp))}`,'<span></span>')],
      [ 'av', !!SEC()?.garda && alarmeActive().length>0, rowS(SEC()?.alarme?.some(a=>a.nivel==='critic')?'--neg':'--pos','scut','Paza tranzacțiilor', SEC()?.garda?(alarmeActive().length?avert(`${alarmeActive().length} de verificat`):'activă · analiza doar citește'):'apare după prima analiză nouă',null,['pazaDetalii'])],
      ['av', false, rowS('--acc','descarca','Exportă datele','JSON și CSV: poziții, evoluție, vânzări, dividende',null,['exportFoaie'])],
      ['av', false, rowS('--s4','carte','Drepturi de autor și licență','© Constantin Enache',null,['drepturiAutor'])],
      !ses && ['av', false, rowS('--neg','extern','Deconectează calculatorul','șterge seiful de pe acest calculator',null,['deconecteaza'])]])}
    <button class="link copy" data-c="${A('drepturiAutor')}">© 2026${new Date().getFullYear()>2026?'–'+new Date().getFullYear():''} Constantin Enache. Toate drepturile rezervate.</button>`;
}
function vSetari(){
  const aspect = `<div class="sec"><h2>Aspect</h2></div><div class="card"><div class="seg">${[['auto','Automat'],['dark','Întunecat'],['light','Luminos']].map(([k,t])=>`<button class="${S.tema===k?'on':''}" data-c="${A('setTema',k)}">${t}</button>`).join('')}</div><div class="lbl" style="margin:12px 0 8px">Efecte vizuale</div><div class="seg">${[['complet','Complete'],['redus','Reduse']].map(([k,t])=>`<button class="${(S.fx||'complet')===k?'on':''}" data-c="${A('setFx',k)}">${t}</button>`).join('')}</div><div class="sub" style="margin-top:8px">Aurora din fundal, granulația și liniile care se desenează. „Reduse” păstrează doar culorile, pentru telefoane mai vechi sau baterie.</div></div>`;
  const ver = `<div class="card sub">Aplicație ${APP_VER}${SNAP?.versiune?` · Analiză ${esc(SNAP.versiune)}`:''}<div id="fislipsa"></div></div>`; setTimeout(fisiereLipsa, 300);
  if (live()) {
    const c = STARE?.conexiuni || SNAP?.conexiuni || {}, bio = !!citesteSeif()?.bio;
    const cx = Object.entries(c).filter(([k]) => NUMEC[k] && k !== 'push'), ok = cx.filter(([,x]) => x.stare === 'ok').length, rau = cx.filter(([,x]) => x.stare === 'eroare').length;
    const [aSt, aTxt] = stareAutomat(), [pSt, pTxt] = starePush(), z = zileToken();
    const cul = st => st === 'ok' ? '--pos' : st === 'nu' ? '--neg' : '--warn', avert = t => `<span style="color:var(--warn)">${t}</span>`;
    if (ePCcitire()) return setariPC(rau, ok, z, avert);
    return `<div class="card sethero">${LOGO_VIU()}<div><div style="font-size:var(--t3);font-weight:800">Analist <span class="sub" style="font-weight:500">${APP_VER}</span></div>
      <div class="sub" style="margin-top:4px;color:var(${rau?'--neg':'--pos'})">${rau?`${rau} ${rau===1?'conexiune are':'conexiuni au'} probleme`:`${ok} conexiuni active · date criptate`}</div></div></div>
    <div id="fislipsa"></div>
    ${setariGrupe([
      ['app', false, rowS('--acc','paleta','Aspect', `${({auto:'tema automată',dark:'întunecată',light:'luminoasă'})[S.tema]||'tema automată'} · ${incepator()?'mod începător':'mod complet'}`,null,['aspectFoaie'])],
      ['app', pSt!=='ok', rowS(cul(pSt),'bec',`Notificări pe acest ${ePC()?'calculator':'telefon'}`, pSt==='ok'?pTxt:avert(pTxt),null,['notificariFoaie'])],
      ['app', false, rowS('--s4','info','Ajutor','gesturi, turul aplicației, versiunea',null,['ajutorFoaie'])],
      ['app', false, rowS('--acc','carte','Dicționar','ce înseamnă ETF, randament, inflație și altele',null,['glosar'])],
      ['sec', false, rowS('--pos','mana','Deblocare cu amprenta', bio?'activă pe acest telefon':'parola rămâne mereu variantă de rezervă', `<span class="sw ${bio?'on':''}"></span>`, bio?['dezactiveazaAmprenta']:['activeazaAmprenta']).replace('class="it"','class="it" id="bact"')],
      ['sec', false, rowS('--acc','lacat','Blochează acum','singură după 2 minute în fundal sau 10 fără activitate',null,['blocheazaAcum'])],
      ['sec', PAROLA_SCURTA, rowS(PAROLA_SCURTA?'--warn':'--s5','scut','Parola și cheile', PAROLA_SCURTA?avert(`parola are sub ${PAROLA_MIN} caractere`):'schimbă parola, copie de rezervă, cheia de date',null,['parolaFoaie'])],
      ['sec', !!S.kill, rowS('--neg','alerta','Oprire de urgență', S.kill?'<span style="color:var(--neg)">activă</span>':'oprește analiza și îți arată pașii',null,[S.kill?'pasiOprire':'confirmaOprire'])],
      ['av', aSt!=='ok', rowS(cul(aSt),'refresh','Analiza automată', aSt==='ok' ? aTxt : avert(aTxt), null, ['automatFoaie'])],
      ['av', false, rowS('--acc','refresh','Rulează analiza acum','în GitHub, 1–2 minute',null,['ruleaza'])],
      ['av', rau>0, rowS(rau?'--neg':'--pos','link','Conexiuni', rau ? `<span style="color:var(--neg)">${rau} cu probleme</span>` : `${ok} active`, null, ['conexiuniFoaie'])],
      SNAP && (()=>{ const vp = verificareProbleme(), n = vp.randament.length + vp.curs.length; return ['av', n>0, rowS(n?'--warn':'--pos','scut','Verificarea cifrelor', n ? `<span style="color:var(--warn)">${n} de verificat</span>` : 'randamentul și cursul, pe altă cale', null, ['verificareFoaie'])]; })(),
      ['av', false, rowS('--acc','tinta','Reperul și fondul de bază',`${esc(P().reper||'VWCE')} · ${esc(P().etfBaza||'VWCE')}`,null,['fonduriSetari'])],
      ['av', false, rowS('--pos','scut','Verificarea pornirii','tot ce trebuie să meargă, dintr-o privire',null,['verificaPornire'])],
      ['av', z!=null&&z<=30, rowS(z!=null&&z<=30?'--warn':'--s4','lacat','Tokenul GitHub', z==null?'schimbare și data expirării':z<=0?'<span style="color:var(--neg)">a expirat</span>':`expiră pe ${esc(ziLunga(S.tokenExp))}${S.tokenEstimat?' (estimat)':''}`,null,['tokenFoaie'])],
      !ePC() && ['av', false, rowS('--acc','ecran','Calculatoare', (V.calculatoare||[]).length ? `${V.calculatoare.length} ${V.calculatoare.length===1?'conectat':'conectate'}` : 'Analist pe PC, sincronizat cu telefonul',null,['calculatoareFoaie'])],
      [ 'av', !!SEC()?.garda && alarmeActive().length>0, rowS(SEC()?.alarme?.some(a=>a.nivel==='critic')?'--neg':'--pos','scut','Paza tranzacțiilor', SEC()?.garda?(alarmeActive().length?avert(`${alarmeActive().length} de verificat`):'activă · analiza doar citește'):'apare după prima analiză nouă',null,['pazaDetalii'])],
      ['av', false, rowS('--acc','extern','Trading 212', t212M()==='play'?'se deschide prin Magazin Play':'se deschide direct în aplicație',null,['laboratorT212'])],
      ['av', false, rowS('--acc','descarca','Exportă datele','JSON și CSV: poziții, evoluție, vânzări, dividende, jurnal',null,['exportFoaie'])],
      ['av', false, rowS('--s4','carte','Drepturi de autor și licență','© Constantin Enache',null,['drepturiAutor'])],
      ['av', false, rowS('--neg','extern','Deconectează telefonul','șterge seiful de pe acest telefon',null,['deconecteaza'])]])}
    <button class="link copy" data-c="${A('drepturiAutor')}">© 2026${new Date().getFullYear()>2026?'–'+new Date().getFullYear():''} Constantin Enache. Toate drepturile rezervate.</button>`;
  }
  const R = S.repo||'costi1622/analist-date', [own] = R.split('/'), pas = S.pasi||{};
  const PR = PORN();
  const bif = k => `<button class="q" style="width:22px;height:22px;font-size:var(--t2);${pas[k]?'background:var(--pos);color:#fff;border-color:var(--pos)':''}" aria-label="Bifează" data-c="${A('comutaPas',k)}">${pas[k]?'✓':''}</button>`;
  const pasH = (n,k,t,body) => `<div class="card"><div class="row"><span class="lbl">Pasul ${n}</span>${k?bif(k):''}</div><h3 style="margin:4px 0 8px;font-size:var(--t4)">${t}</h3>${body}</div>`;
  const pc = `<div class="card pz pcc"><div class="pzt">${ic('ecran')}<b>Ai deja Analist pe telefon?</b></div><div class="sub" style="line-height:1.55;margin-top:4px">Conectează acest calculator cu fișierul și codul de pe telefon (Setări → Avansat → Calculatoare). Durează un minut; pașii de mai jos nu mai trebuie.</div><button class="btn" style="margin-top:12px" data-c="${A('conectCalcFoaie')}">Conectează acest calculator</button></div>`;
  return `${ePCdisp()?pc:''}<div class="sec" style="margin-top:8px"><h2>Pornire</h2><span class="sub">~15 minute, o singură dată</span></div>
  <div class="sub" style="margin:0 2px 12px">Aplicația pornește cu datele tale după pasul 3. Fiecare pas e explicat în detaliu în ghidul de pornire.</div>
  ${pasH(1,'repo','Creează repo-ul tău privat',`<div class="sub" style="margin-bottom:12px">Un singur repo, <b class="ink2">privat</b>, numit <b class="ink2">analist-date</b>. În el urci fișierele din kitul de pornire primit de la autor: folderele <b class="ink2">runner</b> și <b class="ink2">.github</b>, plus <b class="ink2">package.json</b>, <b class="ink2">.gitignore</b> și <b class="ink2">LICENSE</b>. Datele tale stau doar aici, criptate.</div>
    <a class="btn ghost sm" style="display:block;text-align:center;text-decoration:none" href="https://github.com/new?name=analist-date&visibility=private" target="_blank" rel="noopener noreferrer">Creează analist-date (privat) ↗</a>`)}
  ${pasH(2,'chei','Pune cheile în GitHub',`<div class="sub" style="margin-bottom:8px">Pentru fiecare cheie: New repository secret, apoi numele exact și valoarea. Atinge numele ca să-l copiezi.</div>
    ${R!=='costi1622/analist-date'?`<a class="btn ghost sm" style="display:block;text-align:center;text-decoration:none;margin-bottom:8px" href="https://github.com/${esc(R)}/settings/secrets/actions/new" target="_blank" rel="noopener noreferrer">Deschide pagina de secrete ↗</a>`:'<div class="sub" style="margin-bottom:8px">În repo-ul tău <b class="ink2">analist-date</b>: Settings → Secrets and variables → Actions → New repository secret.</div>'}
    ${SECRETE.map(([n,b,tip,cum,url])=>`<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="row"><button class="chip" style="color:var(--acc)" data-c="${A('copiaza',n)}">${n} ⧉</button><span class="sub" style="color:var(${tip==='obligatoriu'?'--neg':tip==='recomandat'?'--warn':'--mut'})">${tip}</span></div>
      <div class="sub" style="margin-top:4px">${esc(cum)} ${url?`<a class="ext" href="${url}" target="_blank" rel="noopener noreferrer" style="color:var(--acc)">Deschide ↗</a>`:''}</div>
      ${n==='DATA_KEY'?(PORN().dataKey?`<button class="btn ghost sm num" style="margin-top:8px;width:100%;word-break:break-all;font-size:var(--t1)" data-c="${A('copiaza',PORN().dataKey)}">${PORN().dataKey} ⧉</button>${PORN().existenta?'<div class="sub pos" style="margin-top:4px">Cheie existentă, preluată. Nu o pune din nou în GitHub dacă e deja acolo.</div>':''}`
        :`<div style="display:flex;gap:8px;margin-top:8px"><button class="btn ghost sm" style="flex:1" data-c="${A('cheieNoua')}">Generează cheia de date</button></div>
          <details style="margin-top:8px"><summary class="sub" style="cursor:pointer">Am deja o cheie de date (telefon nou)</summary><input id="fdk" autocomplete="off" placeholder="Cheia de date (43 de caractere)"><button class="btn ghost sm" data-c="${A('cheieExistenta')}">Folosește cheia</button></details>`):''}</div>`).join('')}`)}
  ${pasH(3,null,'Conectează telefonul',`<div class="sub">La crearea tokenului alegi:</div><ul class="m" style="font-size:var(--t2)"><li>Repository access: <b class="ink2">Only select repositories → analist-date</b></li><li>Permissions: <b class="ink2">Contents: Read-only</b> și <b class="ink2">Actions: Read and write</b></li><li>Expiration: <b class="ink2">1 an</b></li></ul><div class="sub">Tokenul nu poate citi alt repo și nu poate modifica fișiere.</div>
    <a class="btn ghost sm" style="display:block;text-align:center;text-decoration:none;margin:12px 0" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Creează tokenul ↗</a>
    <input id="ft" type="password" autocomplete="off" placeholder="Lipește tokenul aici (github_pat_…)">
    <details style="margin-bottom:8px"><summary class="sub" style="cursor:pointer">Repo-ul: se află singur din token (utilizatorul tău/analist-date). Altul?</summary><input id="fu" value="${esc(R)}" autocomplete="off" placeholder="utilizator/analist-date"></details>
    <div class="sub" style="margin-top:8px">Alege o parolă pentru aplicație. Cu ea se criptează pe telefon tokenul, cheia de date și jurnalul. Minimum ${PAROLA_MIN} caractere. O frază din 4-5 cuvinte e cea mai sigură și ușor de ținut minte.</div>
    <input id="pw1" type="password" autocomplete="new-password" placeholder="Parola aplicației" data-in="${A('arataForta','$val','fp1')}">${fortaHTML('fp1')}
    <input id="pw2" type="password" autocomplete="new-password" placeholder="Parola, încă o dată">
    <button class="btn" data-c="${A('salveaza',true)}">Conectează și testează</button>
    <details style="margin-top:12px"><summary class="sub" style="cursor:pointer">Am o copie de rezervă a seifului</summary><div class="sub" style="margin:8px 0 8px">Alegi fișierul analist-seif-….json, apoi îl deschizi cu parola cu care a fost făcut. Nu mai ai nevoie de pașii de mai sus.</div><button class="btn ghost sm" data-c="${A('alegeSeif')}">Alege fișierul</button></details>`)}
  ${ePCdisp()?'':`<details class="card" style="margin-top:12px"><summary class="sub" style="cursor:pointer">Conectez un calculator sau o tabletă de la telefonul meu</summary><button class="btn ghost sm" style="margin-top:8px" data-c="${A('conectCalcFoaie')}">Conectează cu fișierul de pe telefon</button></details>`}
  ${aspect}${ver}`;
}
async function salveaza(test){
  let r=($('fu')?.value||S.repo).trim(); const t=$('ft').value.trim();
  if (!t) { toast('Lipește tokenul întâi.'); return; }
  if (!/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(r)) { toast('Repo-ul se scrie așa: utilizator/analist-date.'); return; }
  // repo-ul neschimbat: îl aflăm din token (al cui e), ca un utilizator nou să nu fie nevoit să-l scrie
  if (!V && r === 'costi1622/analist-date') { try { const u = await fetch('https://api.github.com/user', {cache:'no-store', headers:{Authorization:'Bearer '+t, Accept:'application/vnd.github+json'}});
    const login = u.ok ? String((await u.json()).login||'') : ''; if (/^[A-Za-z0-9-]{1,39}$/.test(login) && login.toLowerCase() !== 'costi1622') r = login + '/analist-date'; } catch(e){} }
  const pornire = !V;
  if (pornire) {
    const pw1=$('pw1').value, pw2=$('pw2').value, pr=PORN();
    if (!pr.dataKey) { toast('Generează întâi cheia de date (pasul 2).'); return; }
    if (!parolaAcceptata(pw1)) { toast(putereParola(pw1).t || `Minimum ${PAROLA_MIN} caractere.`); return; }
    if (pw1 !== pw2) { toast('Parolele nu coincid.'); return; }
  }
  // tokenul se verifică înainte de orice salvare: unul greșit nu trebuie să te blocheze
  const r0 = S.repo; S.repo = r;
  try { await gh('', {token:t}); } catch(e) { S.repo=r0; vib(); toast(e.message.includes('găsesc') ? `Nu găsesc repo-ul ${r} cu acest token. Verifică „Only select repositories”.` : e.message); return; }
  if (r!==r0) { FIS={}; saveFIS(); SNAP=null; RAP=null; RAP_STARE=''; }
  save();
  if (pornire) {
    toast('Se generează cheile și se criptează seiful…');
    const pr = PORN(), kp = await perecheRaport();
    await creeazaSeif($('pw1').value, { token:t, dataKey:pr.dataKey, priv:kp.priv, pub:kp.pub, jurnal:[] });
    if (S.incepator===undefined) S.incepator = true; // configurare nouă: pornește în modul începător, cu turul la prima deschidere
    LS.removeItem(KEY+'_pornire');
  } else { V.token = t; await salveazaSeif(); }
  tokenNouSalvat();
  stare();
  if (test) ruleaza(true); else reincarca().then(()=>go('azi'));
}
function deconecteaza(){
  const d = ePC() || (!V && ePCdisp()) ? 'calculator' : 'telefon';
  openSheet(`${capFoaie('lacat',`Deconectezi ${d}ul?`,'','--neg')}
  <div class="sub" style="font-size:var(--t2);line-height:1.6;margin-bottom:12px">Se șterg de pe ${d} seiful, tokenul și datele salvate. Datele din GitHub rămân criptate. Pentru reconectare îți trebuie cheia de date.</div>
  <button class="btn red" data-c="${A('stergeSeif')}">Deconectează</button><button class="btn ghost" data-c="${A('closeSheet')}">Renunță</button>`);
}
// Analiza la cerere: pornește rularea în GitHub și urmărește-o pas cu pas (la 3 secunde), cu timpul scurs pe ecran.
let PROGRES_TEXT = '';
// v0.49: un singur indicator, în antet. Eticheta butonului „Actualizează” devine pasul curent („Brokeri 2/3”), iar sub antet
// o linie subțire care se umple. Fără pastilă plutitoare, fără card mare (cardul apare doar dacă durează peste un minut).
let PROGRES_PAS = 0, PROGRES_DIN = 0, PROGRES_LENT = null;
// în antet încape un cuvânt; ecranul mare de la prima analiză și titlul (ținut apăsat) au fraza întreagă
const PROGRES_LUNG = { Pornesc:'GitHub pornește analiza', 'La rând':'În așteptare la GitHub', Prețuri:'Citesc prețurile de acum', Brokeri:'Citesc brokerii și prețurile', Salvez:'Aduc rezultatele', Verific:'Verific și pun fișierele noi', Test:'Testez conexiunile', Reiau:'GitHub n-a pornit analiza, o reiau', Aștept:'Aștept actualizarea în curs' };
const progresLung = () => PROGRES_LUNG[PROGRES_TEXT] || PROGRES_TEXT;
function progres(t, pas, din){
  PROGRES_TEXT = t||''; const bt = $('bref'), lb = bt?.querySelector('small'), bar = $('rbar');
  if (t) document.querySelectorAll('#rulc .pt').forEach(x=>x.textContent=progresLung()+'…');
  if (t == null) { PROGRES_PAS = 0; document.body.classList.remove('prg'); bar?.classList.remove('on','nedet'); if (bt && !bt.classList.contains('gata')) { bt.classList.remove('rul'); if (lb) lb.textContent = 'Actualizează'; bt.removeAttribute('title'); $('stare')?.removeAttribute('data-pas'); } return; }
  document.body.classList.add('prg');
  // eticheta butonului „Actualizează” devine pasul curent, iconița se rotește: progresul e acolo unde ai apăsat
  const et = pas ? `${t} ${pas}/${din}` : t + '…';
  if (bt) { bt.classList.remove('gata'); bt.classList.add('rul'); bt.title = progresLung(); if (lb) lb.textContent = et; }
  const st = $('stare'); if (st) st.dataset.pas = et; // cu antetul strâns (etichetele butoanelor ascunse), pasul apare în locul orei
  if (!bar) return; const i = bar.firstElementChild; bar.classList.add('on'); bar.classList.toggle('nedet', !pas);
  if (pas && (pas !== PROGRES_PAS || din !== PROGRES_DIN)) { PROGRES_PAS = pas; PROGRES_DIN = din;
    // salt scurt la începutul pasului, apoi o umplere lentă până aproape de capătul lui (nu știm exact cât durează)
    i.style.transition = 'transform .35s cubic-bezier(.22,1,.36,1)'; i.style.transform = `scaleX(${(pas-1)/din})`;
    requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transition = `transform ${pas===din?3:40}s cubic-bezier(.1,.6,.3,1)`; i.style.transform = `scaleX(${(pas-1+0.85)/din})`; })); }
}
// La final: linia se umple, butonul arată „✓ Gata” 2 secunde, apoi revine la „Actualizează”. Cifrele schimbate clipesc scurt.
function progresGata(text){
  const bar = $('rbar'), i = bar?.firstElementChild, bt = $('bref'), lb = bt?.querySelector('small');
  if (i) { i.style.transition = 'transform .3s ease-out'; i.style.transform = 'scaleX(1)'; }
  setTimeout(() => { bar?.classList.remove('on','nedet'); if (i) { i.style.transition = 'none'; i.style.transform = 'scaleX(0)'; } }, 450);
  PROGRES_TEXT = ''; PROGRES_PAS = 0; document.body.classList.remove('prg');
  if (bt) { bt.classList.remove('rul'); bt.classList.add('gata'); bt.removeAttribute('title'); if (lb) lb.textContent = '✓ ' + (text || 'Gata'); }
  const st = $('stare'); if (st) st.dataset.pas = '✓ ' + (text || 'Gata');
  clearTimeout(progresGata.t); progresGata.t = setTimeout(() => { const b2 = $('bref'); b2?.classList.remove('gata'); if (!PROGRES_TEXT && b2) { b2.querySelector('small').textContent = 'Actualizează'; $('stare')?.removeAttribute('data-pas'); } }, 2200);
}
// Ce arată Acasă înainte de actualizare, ca după ea să clipească doar cifrele care s-au schimbat
function cifreAcum(){ return [...document.querySelectorAll('#v .kpi3 > .home-kpi')].map(d => { const e = d.querySelector('.mv,b'); return e?.getAttribute('aria-label') || e?.textContent || ''; }); }
function clipesteSchimbate(inainte){
  if (!inainte?.length) return; const lin = matchMedia('(prefers-reduced-motion: reduce)').matches || S.fx==='redus';
  document.querySelectorAll('#v .kpi3 > .home-kpi').forEach((d, k) => { const e = d.querySelector('.mv,b'), tx = e?.getAttribute('aria-label') || e?.textContent; if (!e || tx === inainte[k]) return;
    const n = x => parseFloat(String(x).replace(/[^\d,−-]/g,'').replace('−','-').replace(',','.')) * (/▼|−|scade/.test(x) ? -1 : 1);
    const sus = n(tx) >= n(inainte[k]); d.classList.remove('clip','sus','jos'); void d.offsetWidth; if (!lin) d.classList.add('clip', sus ? 'sus' : 'jos'); });
}
let RULEAZA = false;
// v0.46: actualizarea analizei dintr-o atingere (workflow-ul actualizeaza.yml din repo), apoi o analiză completă
async function copiazaWorkflow(n){
  if (!/^[a-z0-9-]+\.yml$/.test(n)) return;
  try { const r = await fetch('analiza/workflows/'+n+'?t='+Date.now(), {cache:'no-store'}); if (!r.ok) throw new Error('HTTP '+r.status); copiaza(await r.text()); }
  catch(e) { toast('Nu am putut citi textul: '+(e.message||e)); }
}
function ghidWorkflowActualizare(){
  foaie(`${capFoaie('refresh','Butonul de actualizare','o singură dată, ~2 minute')}
    <div class="sub" style="line-height:1.55;margin-bottom:12px">De acum, analiza se actualizează dintr-o atingere. Ca să meargă, repo-ul tău <b class="ink2">analist-date</b> are nevoie, o singură dată, de workflow-ul „Actualizează analiza”.</div>
    <div class="sub" style="line-height:1.6"><b class="ink2">1.</b> Apasă butonul de mai jos: textul workflow-ului se copiază.<br>
    <b class="ink2">2.</b> În GitHub, în repo-ul <b class="ink2">analist-date</b>: <b class="ink2">Add file → Create new file</b>.<br>
    <b class="ink2">3.</b> La nume scrie exact <code>.github/workflows/actualizeaza.yml</code> și lipește textul.<br>
    <b class="ink2">4.</b> <b class="ink2">Commit changes</b>. Apoi revino aici și apasă din nou „Actualizează analiza”.</div>
    <button class="btn" style="margin-top:16px" data-c="${A('copiazaWorkflow','actualizeaza.yml')}">Copiază textul workflow-ului</button>
    <button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`);
}
async function actualizeazaAnaliza(){
  if (doarCitire()) return;
  // v0.48.1: dacă tocmai rulează actualizarea automată (la deschidere), așteaptă să se termine în loc să nu facă nimic
  if (RULEAZA) { progres('Aștept'); for (let i=0; i<60 && RULEAZA; i++) await new Promise(r=>setTimeout(r,1000)); progres(null);
    if (RULEAZA) { toast('Încă rulează o actualizare. Încearcă din nou peste un minut.'); return; } }
  if (S.kill) { pasiOprire(); return; }
  const sesiune = V, repo = S.repo, curent = () => V === sesiune && S.repo === repo;
  RULEAZA = true; logoRuleaza(true);
  let instalata = null;
  try { vib();
    const v = (await versiuneSite(true))?.versiune;
    if (!curent()) return;
    if (!v) { toast('Nu găsesc versiunea nouă pe site. Încearcă peste câteva minute.'); return; }
    const wf = await gh('/actions/workflows/actualizeaza.yml', {optional:true});
    if (!curent()) return;
    if (!wf) { ghidWorkflowActualizare(); return; }
    const pornita = await gh('/actions/workflows/actualizeaza.yml/dispatches',{
      method:'POST', body:JSON.stringify({ref:'main',return_run_details:true,inputs:{versiune:v}})
    });
    if (!curent()) return;
    const id = pornita?.workflow_run_id;
    if (!Number.isSafeInteger(id) || id <= 0) {
      toast('GitHub nu a returnat numărul actualizării. Verifică rularea în Actions.');
      return;
    }
    progres('Pornesc', 1, 3);
    for (let i=0;i<60;i++) {
      await new Promise(r=>setTimeout(r, i<3?2000:3000));
      if (!curent()) return;
      const run = await gh('/actions/runs/'+id, {optional:true});
      if (!curent()) return;
      if (!run) continue;
      if (run.status!=='completed') { progres('Verific', 2, 3); continue; }
      if (run.conclusion!=='success') {
        // v0.70: actualizarea cere versiunea semnată cu cheia ta (versiune.sig pe site) și cheia publică în variabila repo-ului
        const sig = await fetch('analiza/versiune.sig', {cache:'no-store'}).then(r=>r.ok).catch(()=>null);
        // v0.71: pasul care a picat, din GitHub (fără să mai intri în Actions)
        const pas = await gh('/actions/runs/'+id+'/jobs', {optional:true}).then(j=>(j?.jobs||[]).flatMap(x=>x.steps||[]).find(x=>x.conclusion==='failure')?.name).catch(()=>null);
        const motiv = sig===false ? `Versiunea ${esc(v)} de pe site nu e semnată: lipsește <b class="ink2">analiza/versiune.sig</b> din repo-ul public. Semnează versiune.json cu cheia ta (semnatura.html sau node semneaza.mjs) și urcă fișierul.`
          : /verifică|Descarcă/i.test(pas||'') || !pas ? `Cele mai dese motive: lipsește variabila <b class="ink2">CHEIE_SEMNARE_ANALIZA</b> din repo-ul analist-date (Settings → Secrets and variables → Actions, tabul <b class="ink2">Variables</b>, nu Secrets) sau semnătura nu e făcută cu cheia ta. Analiza ta a rămas neschimbată.`
          : `Analiza ta a rămas neschimbată.`;
        foaie(`${capFoaie('alerta','Actualizarea n-a mers','','--neg')}
          <div class="sub" style="line-height:1.55">${motiv}</div>
          ${pas?`<div class="sub" style="line-height:1.55;margin-top:8px">A picat pasul <b class="ink2">${esc(pas)}</b>.</div>`:''}
          <div class="sub" style="line-height:1.55;margin-top:8px">Detalii în GitHub → Actions → „Actualizează analiza” → rularea ${id}.</div>
          <button class="btn" style="margin-top:16px" data-c="${A('actualizeazaAnaliza')}">Încearcă din nou</button><button class="btn ghost" data-c="${A('closeSheet')}">Închide</button>`);
        return;
      }
      progres('Confirm versiunea', 3, 3);
      const config = await gh('/contents/runner/config.js?ref=main', {raw:true});
      if (!curent()) return;
      const raportata = config.match(/^export const VERSION = '([\d.]+)';/m)?.[1];
      if (raportata !== v) { toast('Versiunea instalată nu a putut fi confirmată. Verifică rularea în Actions.'); return; }
      instalata = v; break;
    }
    if (!instalata) toast('Actualizarea încă rulează. Verifică rularea în Actions.');
  } catch(e){ if (curent()) toast(e.message); }
  finally { progres(null); RULEAZA = false; logoRuleaza(false); }
  if (instalata && curent()) { progresGata(instalata); verificaAmprente(true).catch(()=>{}); setTimeout(()=>{ if (curent()) ruleaza(false); },1200); }
}
// v0.52: o rulare eșuată fără niciun pas pornit (sau fără pasul analizei) înseamnă că GitHub n-a pornit mașina.
async function faraPasi(id){
  try { const j = await gh('/actions/runs/'+id+'/jobs?filter=latest'), jb = j?.jobs || [];
    return !jb.length || jb.every(x => !(x.steps||[]).some(p => p.name === 'Rulează analistul' && p.conclusion && p.conclusion !== 'skipped')); }
  catch(e) { return false; }
}
async function ruleaza(test, scurta){
  if (RULEAZA || doarCitire()) return; test = test === true; scurta = scurta === true && !test;
  if (S.kill) { pasiOprire(); toast('Analiza e oprită de urgență. Repornește-o după ce urmezi pașii.'); return; } RULEAZA = true; logoRuleaza(true); if (!test && ['azi'].includes(VIEW) || !SNAP) render();
  const t0 = Date.now(), sec = () => Math.round((Date.now()-t0)/1000);
  PROGRES_LENT = setTimeout(() => { PROGRES_LENT = true; if (RULEAZA && VIEW==='azi') render(); }, 60000);
  try { vib(); if (test) { go('setari'); }
    const inainte = new Date(Date.now()-120000).toISOString(); // marjă pentru ceasul telefonului
    // v0.52: GitHub spune direct care e rularea pornită (return_run_details): o urmărim pe ea, nu „ultima rulare”, care poate fi
    // una pornită în același minut de cron-job.org. Dacă GitHub nu dă numărul, rămâne vechea căutare după oră.
    const d = await gh('/actions/workflows/analiza.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',return_run_details:true,inputs:test?{mod:'test',cheie:SNAP?.versiune && !maiMica(SNAP.versiune,'0.49.0') ? await encInput('cheie',{pem:V.pub}) : await encDate(V.pub)}:{mod:scurta?'intraday':'zi'}})});
    const idRun = Number.isSafeInteger(d?.workflow_run_id) ? d.workflow_run_id : null;
    progres(test?'Test':'Pornesc', 1, 3);
    let run = null, reluatDe = 0, asteaptaReluare = 0; const pasi = {};
    for (let i=0;i<400;i++) {
      await new Promise(r=>setTimeout(r, i<3?2000:3000));
      if (idRun) run = await gh('/actions/runs/'+idRun);
      else { const j = await gh('/actions/workflows/analiza.yml/runs?event=workflow_dispatch&per_page=1'); run = j.workflow_runs?.[0]; if (!run || run.created_at < inainte.slice(0,19)) { progres('Pornesc', 1, 3); continue; } }
      if (!run) continue;
      if (run.status!=='completed') { asteaptaReluare = 0; progres(reluatDe && run.status!=='in_progress' ? 'Reiau' : run.status==='in_progress'?(scurta?'Prețuri':'Brokeri'):'La rând', run.status==='in_progress'?2:1, 3); continue; }
      // eșec înainte de primul pas = GitHub n-a pornit mașina („An unexpected error has occurred”), nu o problemă a analizei:
      // workflow-ul reia.yml o reia singur; dacă nu se întâmplă în ~1 min, o reia aplicația. Cel mult 3 încercări în total.
      if (run.conclusion==='failure' && run.id && (pasi[run.id+':'+run.run_attempt] ??= await faraPasi(run.id))) {
        const inc = run.run_attempt || 1;
        if (inc < 3) { reluatDe = inc; progres('Reiau', 1, 3);
          if (++asteaptaReluare > 25) { asteaptaReluare = 0; try { await gh('/actions/runs/'+run.id+'/rerun-failed-jobs', {method:'POST'}); } catch(e) { const r2 = await gh('/actions/runs/'+run.id).catch(()=>null); if (r2 && (r2.status!=='completed' || (r2.run_attempt||1) > inc)) continue; progres(null); toast('GitHub n-a pornit analiza și nu pot s-o reiau eu ('+e.message+'). Încearcă din nou peste câteva minute.'); return; } }
          continue; }
        progres(null); toast('GitHub nu reușește acum să pornească analiza (o problemă la ei, nu la tine). Încearcă din nou peste câteva minute.'); return;
      }
      progres('Salvez', 3, 3); const inainteCifre = cifreAcum(); await new Promise(r=>setTimeout(r,1200)); await reincarca(); progresGata(test ? 'Test gata' : 'Gata'); requestAnimationFrame(() => clipesteSchimbate(inainteCifre));
      if (test || run.conclusion!=='success') { go('setari'); if (live()) setTimeout(conexiuniFoaie, 350); toast(run.conclusion==='success'?`Testul s-a terminat în ${sec()} s.`:'O conexiune nu merge. Vezi ce trebuie reparat.'); return; }
      if (scurta) { render(); return; }
      go('azi'); return;
    }
    progres(null); toast('Încă rulează. Reîncarcă peste un minut.');
  } catch(e){ progres(null); toast(e.message); }
  finally { RULEAZA = false; logoRuleaza(false); if (PROGRES_LENT !== true) clearTimeout(PROGRES_LENT); PROGRES_LENT = null; if ($('rulc')) render(); }
}

// ===== Mișcare cu inerție (D5): foile și glisarea între tab-uri urmează viteza degetului =====
// Viteza = ultimele ~100 ms de mișcare. Un gest scurt și rapid închide foaia la fel ca o tragere lungă și lentă.
function viteza(){ const p=[]; return {
  add(v){ const t=performance.now(); p.push([t,v]); while (p.length>2 && t-p[0][0]>100) p.shift(); },
  get(){ if (p.length<2) return 0; const [t0,v0]=p[0], [t1,v1]=p.at(-1); return t1>t0 ? (v1-v0)/(t1-t0) : 0; }, // px/ms
  reset(){ p.length=0; } }; }
const reducere = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
['sheet','sheet2'].forEach(id=>{
  const sh=$(id), vl=$(id==='sheet'?'veil':'veil2'), vz=viteza(); let y0=null, x0=0, dy=0, trag=false, baza=0;
  const jum = () => sh.classList.contains('jum'), off = () => jum() ? (parseFloat(sh.style.getPropertyValue('--jum'))||0) : 0;
  // pe jumătate: derularea (rotița, tastatura, un link din interior) o deschide întreagă, nu mișcă textul ascuns sub ecran
  sh.addEventListener('scroll',()=>{ if (jum() && sh.scrollTop>0) foaiePlina(sh); },{passive:true});
  sh.addEventListener('wheel',e=>{ if (jum() && e.deltaY>0) foaiePlina(sh); },{passive:true});
  sh.addEventListener('focusin',e=>{ if (jum() && e.target.matches('input,textarea,select')) foaiePlina(sh); });
  let doarSus = false;
  sh.addEventListener('touchstart',e=>{
    doarSus = false;
    // v0.74: pe jumătate, un deget pus pe un rând care glisează lateral (pastilele raportului, graficele) tot trebuie să poată
    // deschide foaia întreagă trăgând în sus; altfel foaia rămâne blocată (overflow ascuns, nimic nu derulează)
    if (jum() && e.touches.length===1 && !zoomat() && e.target.closest('[data-noswipe]') && !e.target.closest('input,textarea,select')) { y0=e.touches[0].clientY; x0=e.touches[0].clientX; doarSus=true; return; }
    if (e.touches.length>1 || zoomat() || e.target.closest('[data-noswipe],input,textarea,select')) { y0=null; return; }
    if (sh.scrollTop>0 && !e.target.closest('.grab,.dh')) { y0=null; return; }
    y0=e.touches[0].clientY; dy=0; trag=false; baza=off(); vz.reset(); vz.add(0);
  },{passive:true});
  sh.addEventListener('touchmove',e=>{
    if (y0==null) return; const d=e.touches[0].clientY-y0;
    if (doarSus) { const dx=Math.abs(e.touches[0].clientX-x0); if (dx>Math.abs(d)+4) { y0=null; return; } if (d<-20) { y0=null; doarSus=false; foaiePlina(sh); vib(); } return; }
    if (!trag) { if (Math.abs(d)<6 || (d<0 && !baza)) { if (d<-6) y0=null; return; } trag=true; sh.style.transition='none'; vl.style.transition='none'; }
    // în sus: liber până la înălțimea întreagă, apoi cu rezistență elastică; în jos: urmează degetul
    const t = baza + d; dy = d; const y = t<0 ? t*0.2 : t; vz.add(d);
    sh.style.transform=`translateY(${y}px)`; vl.style.opacity = String(Math.max(0, 1 - Math.max(y-baza,0)/(sh.offsetHeight||600)));
  },{passive:true});
  sh.addEventListener('touchend',()=>{
    if (y0==null || !trag) { y0=null; return; } y0=null; trag=false;
    const v=vz.get(), h=sh.offsetHeight||600, rest=h-baza;
    if (dy>0 && (v>0.45 || dy>rest*0.32 || (dy>90 && v>0.15))) {
      // pleacă cu viteza degetului: cu cât e mai rapid gestul, cu atât animația e mai scurtă
      const ms=reducere()?0:Math.round(Math.min(340, Math.max(140, (rest-dy)/Math.max(v,1.1))));
      vib(); sh.style.transition=`transform ${ms}ms cubic-bezier(.2,.7,.3,1)`; vl.style.transition=`opacity ${ms}ms linear`;
      sh.style.transform='translateY(100%)'; vl.style.opacity='0';
      setTimeout(()=>{ inchideFoaia(); requestAnimationFrame(()=>{ sh.style.transition=''; sh.style.transform=''; vl.style.transition=''; vl.style.opacity=''; }); }, ms+10);
    } else {
      // pe jumătate și trasă în sus destul (sau repede): se deschide întreagă; altfel revine ca un arc, cu un mic recul
      if (baza && (dy<-48 || v<-0.3)) { sh.classList.remove('jum'); vib(); }
      sh.style.transition = reducere() ? 'none' : `transform ${Math.round(380+Math.min(Math.abs(v),2)*80)}ms cubic-bezier(.2,1.25,.35,1)`; vl.style.transition='opacity .3s';
      sh.style.transform=''; vl.style.opacity='';
      setTimeout(()=>{ sh.style.transition=''; vl.style.transition=''; }, 600);
    }
  });
});

// v0.57: după tragere, planeta rămâne sub antet și se rotește pe orbită cât timp se verifică datele sau rulează analiza
async function trageReincarca(){
  const pr = $('ptr'); if (pr.classList.contains('rul')) return; vib(); pr.classList.add('rul'); pr.querySelector('.pg')?.style.removeProperty('transform');
  const gata = () => { if (RULEAZA && pr.isConnected) { setTimeout(gata, 600); return; } pr.classList.remove('rul'); };
  try { await actualizeaza(); } catch(e) {} finally { setTimeout(gata, 400); }
}
// ===== Gesturi: tragere pentru reîncărcare, glisare între tab-uri (pagina urmează degetul) =====
(()=>{
  let x0=null,y0=null,t0=0,pull=false,zona='',axa='',dx=0; const vz=viteza(), main=()=>$('v');
  const sheetOn=()=>$('sheet').classList.contains('on')||$('sheet2').classList.contains('on');
  // Unde NU se glisează între tab-uri: câmpuri, glisoare, galaxia (o rotești cu degetul) și orice se derulează singur pe orizontală
  // (caruselul „Riscuri și praguri”, rândul de sortare când nu încape). Pe grafice, tragerea lentă citește valorile; doar un gest rapid schimbă tabul.
  const zonaDe = el => {
    if (!el?.closest || el.closest('input,textarea,select,#gxc,[data-swipe="nu"]')) return 'nu';
    for (let x=el; x && x!==document.body && x.id!=='v'; x=x.parentElement) { const o=getComputedStyle(x).overflowX; if ((o==='auto'||o==='scroll') && x.scrollWidth>x.clientWidth+2) return 'nu'; }
    return el.closest('.chart') ? 'rapid' : 'da'; };
  const reset=()=>{ const m=main(); m.style.transition=reducere()?'none':'transform .38s cubic-bezier(.2,1.2,.35,1),opacity .3s'; m.style.transform=''; m.style.opacity=''; setTimeout(()=>{ m.style.transition=''; },400); };
  addEventListener('touchstart',e=>{ if(sheetOn()||e.touches.length>1||zoomat()){ x0=null; return; } const t=e.touches[0]; x0=t.clientX; y0=t.clientY; t0=performance.now(); dx=0; axa=''; vz.reset(); vz.add(0); pull=scrollY<=0; zona=zonaDe(e.target); },{passive:true});
  addEventListener('touchmove',e=>{
    if(x0==null) return;
    // al doilea deget (zoom): gestul se oprește și pagina revine la loc
    if (e.touches.length>1) { $('ptr').style.transform='translate(-50%,-60px)'; $('ptr').style.opacity=0; if (main().style.transform) reset(); x0=null; axa=''; return; }
    const t=e.touches[0], ddx=t.clientX-x0, ddy=t.clientY-y0;
    if (!axa && Math.hypot(ddx,ddy)>10) axa = Math.abs(ddx)>Math.abs(ddy)*1.15 ? 'x' : 'y';
    if (axa==='y' && pull && ddy>0 && !$('ptr').classList.contains('rul')) { const pr=$('ptr'), g=pr.querySelector('.pg'); pr.style.transform=`translate(-50%,${Math.min(ddy*0.5,60)-60}px)`; pr.style.opacity=Math.min(ddy/40,1); if (g) g.style.transform=`rotate(${Math.min(ddy,110)/110*360}deg)`; pr.classList.toggle('gata', ddy>110); }
    if (axa==='x') vz.add(ddx);
    if (axa==='x' && zona==='da' && TABS.includes(VIEW)) {
      const i=TABS.indexOf(VIEW), capat=(ddx>0&&i===0)||(ddx<0&&i===TABS.length-1);
      dx = capat ? ddx*0.15 : ddx*0.45; // la capete, rezistență
      main().style.transition='none'; main().style.transform=`translateX(${dx}px)`; main().style.opacity=String(1-Math.min(Math.abs(dx)/600,.25));
    }
  },{passive:true});
  addEventListener('touchend',e=>{
    if(x0==null) return; const t=e.changedTouches[0], ddx=t.clientX-x0, ddy=t.clientY-y0, v=vz.get(), rapid=performance.now()-t0<320;
    $('ptr').style.transform='translate(-50%,-60px)'; $('ptr').style.opacity=0; $('ptr').classList.remove('gata');
    if (axa==='y' && pull && ddy>110 && Math.abs(ddx)<60) trageReincarca();
    else if (axa==='x' && zona!=='nu' && TABS.includes(VIEW)) {
      const prag = zona==='rapid' ? (Math.abs(ddx)>60 && (Math.abs(v)>0.5 || rapid)) : (Math.abs(ddx)>70 || (Math.abs(v)>0.35 && Math.abs(ddx)>24));
      const dir = !prag ? 0 : ddx<0 ? 1 : -1, i=TABS.indexOf(VIEW)+dir, m=main();
      if (dir && i>=0 && i<TABS.length) { m.style.transition=''; m.style.transform=''; m.style.opacity=''; go(TABS[i]); } else if (zona==='da') reset();
    } else if (main().style.transform) reset();
    x0=null; axa='';
  });
  // gestul întrerupt de sistem (notificare, apel, gestul „înapoi”): pagina revine la loc, nimic rămas pe jumătate
  addEventListener('touchcancel',()=>{ if (x0==null) return; x0=null; axa=''; $('ptr').style.transform='translate(-50%,-60px)'; $('ptr').style.opacity=0; if (main().style.transform) reset(); });
  // doar la schimbarea lățimii (rotire), nu la apariția tastaturii, care ar șterge ce scrii
  let w0=innerWidth; addEventListener('resize',()=>{ if(innerWidth===w0) return; w0=innerWidth; clearTimeout(window._rz); window._rz=setTimeout(render,200); });
})();

// Versiune nouă: noul service worker așteaptă; bara îl activează la cerere.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg=>{
  const arata = w => { $('upd').classList.add('on'); $('upd').onclick = () => { w.postMessage('activeaza'); }; };
  if (reg.waiting && navigator.serviceWorker.controller) arata(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state==='installed' && navigator.serviceWorker.controller) arata(w); }); });
  reg.update().catch(()=>{});
}).catch(()=>{});
// Reîncărcăm doar când o versiune nouă ia locul celei vechi. La prima vizită (fără service worker înainte), preluarea controlului
// nu schimbă nimic din pagină: o reîncărcare ar șterge parola pe care tocmai o scrii.
const AVEA_SW = !!navigator.serviceWorker?.controller;
let RELOADING=false; navigator.serviceWorker?.addEventListener('controllerchange',()=>{ if(!RELOADING && AVEA_SW){ RELOADING=true; location.reload(); } });
document.querySelectorAll('.ni[data-i]').forEach(e=>e.innerHTML=navIc(e.dataset.i)); $('blogo').innerHTML=LOGO_VIU(); setTimeout(()=>document.querySelector('nav button.on')?.classList.add('pop'), 700); setTimeout(muta,50); addEventListener('resize',()=>setTimeout(muta,60));
LOADED = !are_seif() ? true : LOADED;
// Ecranul de pornire: rămâne cel puțin 1,7 secunde (cât să se vadă animația), apoi se deschide în aplicație.
const T_START = performance.now();
$('splash').querySelector('.spl').innerHTML = LOGO_VIU();
// Ce trebuie să aștepte plecarea ecranului de pornire (cererea amprentei): rulează când începe să dispară.
function dupaSplash(f){ const sp=document.getElementById('splash'); if (!sp || sp.classList.contains('iese')) requestAnimationFrame(f); else DUPA_SPLASH.push(f); }
function ascundeSplash(){ const sp=$('splash'); if (!sp || sp.dataset.gata) return; sp.dataset.gata=1;
  // cu amprenta, nu mai așteptăm animația: deblocarea are prioritate
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, rapid = are_seif() && !V && !!citesteSeif()?.bio;
  setTimeout(()=>{ sp.classList.add('iese'); DUPA_SPLASH.splice(0).forEach(f=>requestAnimationFrame(f)); setTimeout(()=>sp.remove(), 600); }, calm ? 0 : Math.max(0, (rapid?700:1700)-(performance.now()-T_START))); }
motor().catch(()=>{}); // motorul se încarcă din timp, cât aștepți amprenta
render(); reincarca().then(()=>pretProaspat());
setTimeout(ascundeSplash, 3500); // în orice caz, nu mai mult
setInterval(()=>{ if(!document.hidden) stare(); }, 60e3);

// ===== Raportul anual pentru Declarația Unică (F5) și ghidul pas cu pas (E6) =====
// Cifrele vin din analiză (raportAnual din motor): câștigurile realizate pe broker, dividendele pe țară, CASS pe trepte.
const RAP_AN = () => { const r = SNAP?.raportAnual || {}, ani = Object.keys(r).filter(k=>/^\d{4}$/.test(k)).sort(); return { r, ani, an: ani.includes(S.anRaport) ? S.anRaport : (ani.length>1 && new Date().getMonth()<5 ? ani[0] : ani.at(-1)) }; };
function setAnRaport(an){ S.anRaport = an; save(); render(); if ($('sheet').classList.contains('on')) deschideSect('impozit'); }
const leiR = x => S.privat ? '•••' : nf(x, 2);
function raportHTML(){
  const { r, ani, an } = RAP_AN(), R = r[an];
  if (!R) return `<div class="sec"><h2>Impozit și Declarația Unică ${q('impozit')}</h2></div><div class="card sub">Apare la prima analiză cu istoricul vânzărilor.</div>`;
  const termen = `25 mai ${+an+1}`, inCurs = an === String(new Date().getFullYear());
  return `<div class="sec"><h2>Declarația Unică ${an} ${q('impozit')}</h2>${ani.length>1?`<div class="seg mini" style="max-width:160px">${ani.map(a=>`<button class="${a===an?'on':''}" data-c="${A('setAnRaport',a)}">${a}</button>`).join('')}</div>`:''}</div>
  <div class="card">
    <div class="row num"><div><div class="lbl">De plată${inCurs?', estimat până acum':''}</div><div class="hero" style="font-size:var(--t5)">${leiR(R.total)}<small>lei</small></div></div>
      <div style="text-align:right"><div class="lbl">Termen</div><div class="fd" style="font-size:var(--t4);font-weight:700">${termen}</div></div></div>
    <div class="kv num" style="margin-top:12px">
      <span>Câștig net din vânzări (${R.tranzactii})</span><span class="${cls(R.net)}">${S.privat?'•••':sg(R.net,2)} lei</span>
      <span>Impozit 16% pe câștig</span><span>${leiR(R.impozitCastig)} lei</span>
      <span>Dividende încasate (${R.dividende})</span><span>${leiR(R.divNet)} lei</span>
      <span>Impozit de completat pe dividende</span><span>${leiR(R.impozitDiv)} lei</span>
      <span>CASS (sănătate)</span><span>${R.cass?leiR(R.cass)+' lei':'0 lei, sub prag'}</span></div>
    ${inCurs?`<div class="sub" style="margin-top:8px">Anul nu s-a încheiat: cifrele cresc cu fiecare vânzare și dividend. Raportul final e gata în ianuarie.</div>`:''}
    ${R.faraCurs?`<div class="al" style="margin-top:12px">${R.faraCurs} vânzări eToro nu au încă cursul BNR. Se completează la următoarea analiză.</div>`:''}
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" style="flex:1" data-c="${A('ghidDU',an)}">Ghid pas cu pas</button><button class="btn ghost sm" style="flex:1" data-c="${A('exportDU',an)}">Descarcă CSV</button></div>
    <div class="sub" style="margin-top:8px">Estimare din datele brokerilor, nu consultanță fiscală. Verifică cu rapoartele anuale de la Trading 212 și eToro.</div></div>
  ${inCurs?optimizareHTML():''}`;
}
function ghidDU(an){
  const R = SNAP?.raportAnual?.[an]; if (!R) return;
  const sm = M?.CASS?.salariuMinim || 4050, pr = R.praguri || [6,12,24].map(k=>k*sm), tb = R.peBroker || [];
  const pas = (n, t, html) => `<div class="pasdu"><span class="nivn">${n}</span><div><b>${t}</b><div class="sub" style="margin-top:4px;line-height:1.55">${html}</div></div></div>`;
  openSheet(`${capFoaie('carte', `Declarația Unică ${an}`, `ghid cu cifrele tale · termen 25 mai ${+an+1}`)}
    ${pas(1,'Trebuie să depui?', R.depune ? `Da. Ai ${R.tranzactii?'vânzări':''}${R.tranzactii&&R.dividende?' și ':''}${R.dividende?'dividende':''} prin brokeri din străinătate (Trading 212 și eToro nu rețin impozit pentru tine), deci declari singur.` : 'Nu ai vânzări sau dividende în anul ăsta: nu ai nimic de declarat din investiții.')}
    ${pas(2,'Intră în SPV', 'Pe anaf.ro, în Spațiul Privat Virtual. Declarația e formularul 212 („Declarația unică”), completat online în SPV sau descărcat de pe site-ul ANAF și încărcat semnat.')}
    ${pas(3,'Câștigurile din vânzări', `Câștig net: <b>${S.privat?'•••':sg(R.net,2)} lei</b> (${tb.map(b=>`${b.broker}: ${S.privat?'•••':sg(b.net,2)} lei din ${b.n} ${b.n===1?'vânzare':'vânzări'}`).join(' · ')}). Se declară câștigul net al anului: pierderile din același an se scad. Impozit 16%: <b>${leiR(R.impozitCastig)} lei</b>.`)}
    ${pas(4,'Dividendele, pe fiecare țară', R.tari.length ? R.tari.map(g=>`${esc(g.tara)}: brut ~${leiR(g.brut)} lei, reținut acolo ~${leiR(g.retinut)} lei (${nf(g.retinere,g.retinere%1?3:0)}%), de plată în România ~<b>${leiR(g.impozitRO)} lei</b>`).join('<br>') + '<br>Creditul fiscal (scăderea a ce s-a reținut în străinătate) cere un document de la broker cu impozitul reținut: îl descarci din rapoartele anuale.' : 'Nu ai dividende încasate în anul ăsta.')}
    ${pas(5,'Contribuția la sănătate (CASS)', `Venituri din investiții: ${leiR(R.venituri)} lei. Pragurile sunt ${pr.map(x=>nf(x,0)).join(' / ')} lei (6, 12, 24 de salarii minime). ${R.cass?`Ai trecut de ${nf(R.treapta,0)} lei: CASS ${leiR(R.cass)} lei (10% din prag, nu din venit).`:'Ești sub primul prag: nu datorezi CASS.'} Verifică salariul minim de referință anunțat de ANAF la depunere.`)}
    ${pas(6,'Plătește', `Total estimat: <b>${leiR(R.total)} lei</b>, până la 25 mai ${+an+1}, prin SPV, ghiseul.ro sau la bancă, în contul unic indicat de ANAF.`)}
    <div class="al" style="margin-top:12px">Ghidul te ajută să ai cifrele la îndemână; rândurile exacte din formular se pot schimba de la un an la altul. Pentru venituri mari sau situații speciale (crypto, alte țări), întreabă un consultant fiscal.</div>
    <a class="btn ghost" style="display:block;text-align:center;text-decoration:none;margin-top:12px" href="https://static.anaf.ro/static/10/Brasov/Brasov/DU_strainatate.pdf" target="_blank" rel="noopener noreferrer">Ghidul ANAF: veniturile din străinătate ↗</a>
    <button class="btn ghost" style="margin-top:8px" data-c="${A('closeSheet')}">Închide</button>`);
}
// CSV cu toate vânzările și dividendele anului: îl deschizi în Excel sau îl dai contabilului. Se generează pe telefon, nu pleacă nicăieri.
function exportDU(an){
  const D = SNAP?.raportAnual?._detalii; if (!D) return;
  const csv = v => { const t = String(v ?? ''); return /[",;\n]/.test(t) ? `"${t.replace(/"/g,'""')}"` : t; };
  const rows = [['tip','broker','data','simbol','lei'], ...D.tranzactii.filter(t=>t.d.startsWith(an)).map(t=>['vanzare', t.b==='E'?'eToro':'Trading 212', t.d, t.s, t.l==null?'':String(t.l).replace('.',',')]),
    ...D.dividende.filter(x=>x.d.startsWith(an)).map(x=>['dividend','Trading 212', x.d, x.s, String(x.l).replace('.',',')])];
  const url = URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(csv).join(';')).join('\r\n')], {type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href=url; a.download=`analist-declaratie-${an}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 10000);
  vib(); toast('CSV descărcat.');
}
// ===== Educație (E1–E5) =====
// E2: câte o întrebare pentru fiecare lecție, pentru recapitularea la 1, 7 și 30 de zile după ce ai citit-o.
const RECAP = {
  actiune:['Pe termen lung, ce contează cel mai mult pentru prețul unei acțiuni?',['Știrile zilei','Profiturile companiei','Câți oameni o cumpără azi'],1,'Pe zi contează emoțiile, pe ani contează profiturile.'],
  etf:['Ce se întâmplă cu un ETF global dacă una dintre companii dă faliment?',['Pierzi tot','Pierderea se simte abia','ETF-ul se închide'],1,'O companie are o pondere foarte mică într-un coș de mii.'],
  compus:['De ce primii ani de investiții par lenți?',['Pentru că dobânda compusă abia începe','Pentru că brokerii iau comisioane mari','Pentru că piața scade mereu la început'],0,'Câștigul produce câștig: efectul se vede abia după ani.'],
  inflatie:['La 5% inflație pe an, cât cumpără peste 10 ani 1.000 de lei ținuți în cont?',['Tot cât 1.000 de lei azi','Cam cât 600 de lei azi','Cam cât 1.500 de lei azi'],1,'Banii ținuți pe loc pierd din valoare în fiecare an.'],
  risc:['Care e riscul real al acțiunilor?',['Scăderea temporară','Să ai nevoie de bani exact când piața e jos','Comisioanele'],1,'De asta contează orizontul: timpul îți permite să aștepți revenirea.'],
  nucleu:['Ce rol are ETF-ul global în portofoliul tău?',['Partea de bază, stabilă','Pariul pe o idee','Banii de urgență'],0,'Nucleul se cumpără constant; acțiunile alese sunt sateliții.'],
  dca:['Ce face investiția lunară?',['Ghicește momentul perfect','Cumpără mai mult când e ieftin și mai puțin când e scump','Elimină orice risc'],1,'Aceeași sumă cumpără mai multe unități când prețul e jos.'],
  diversificare:['Zece acțiuni din aceeași industrie înseamnă diversificare?',['Da, sunt zece','Nu, scad toate odată când industria are probleme','Da, dacă sunt americane'],1,'Diversificarea reală înseamnă lucruri care se mișcă diferit.'],
  reechilibrare:['Cum aduci portofoliul înapoi la ținte fără să plătești impozit?',['Vinzi ce a crescut','Pui banii noi în ce a rămas în urmă','Aștepți să scadă singur'],1,'Depunerile noi corectează ponderile fără vânzări.'],
  orizont:['Cu 3 ani până ai nevoie de bani, ce parte ar trebui să crească?',['Acțiunile individuale','Partea prudentă (ETF global, obligațiuni, titluri de stat)','Criptomonedele'],1,'Pe orizont scurt nu ai timp să aștepți revenirea după o criză.'],
  trend:['Ce arată prețul sub media de 200 de zile?',['Că acțiunea e sigur ieftină','Că trendul lung e în jos','Că urmează rezultate bune'],1,'Media de 200 de zile e trendul lung; sub ea, scăderea poate continua.'],
  rsi:['Ce înseamnă RSI peste 70?',['A urcat foarte repede în ultimele săptămâni','Compania are profit mare','E momentul sigur de cumpărat'],0,'După urcări rapide apar des pauze: merită așteptat un preț mai bun.'],
  rezultate:['De ce aplicația zice să nu cumperi înainte de rezultate?',['Bursa e închisă','Prețul poate sări mult în orice direcție','Comisioanele cresc'],1,'Surprizele la rezultate mută prețul cu 5–20% într-o zi.'],
  semnale:['„Las-o” înseamnă…',['Vinde-o','Nu e nimic de făcut acum','E o acțiune proastă'],1,'Poate fi în regulă, are destul loc sau momentul nu e bun pentru cumpărat.'],
  valuta:['Dacă dolarul scade față de leu, ce se întâmplă cu acțiunile americane, socotite în lei?',['Cresc','Scad, chiar dacă prețul în dolari nu se mișcă','Nimic'],1,'Câștigul tău în lei depinde și de curs.'],
  pe:['Ce arată un P/E de 60?',['Că piața plătește mult pentru profitul de azi','Că firma e în pierdere','Că dividendul e 60%'],0,'Plătești 60 de lei pentru fiecare leu de profit anual: așteptările sunt mari.'],
  ter:['Un ETF cu cost 0,14% pe an față de un fond cu 2% pe an, în 20 de ani:',['Diferența e neglijabilă','Diferența ajunge la o parte mare din câștig','Fondul scump câștigă mereu mai mult'],1,'Costul se scade în fiecare an din tot ce ai, iar efectul se compune.'],
  impozit:['Când plătești impozit pe acțiuni la un broker străin?',['La fiecare cumpărare','Pe câștigul din vânzări, prin Declarația Unică','Lunar, automat'],1,'Doar câștigul realizat se impozitează, o dată pe an.'],
  dividende:['Pe dividendele de la o companie americană, cât mai plătești în România (cu W-8BEN)?',['Nimic','Diferența până la 16%, adică 6%','16% în plus'],1,'SUA rețin 10%, România cere 16% în total.'],
  acumulare:['Un ETF cu acumulare (Acc)…',['Îți trimite dividendele în cont','Reinvestește singur dividendele','Nu are dividende deloc'],1,'Dividendele rămân în fond și cresc prețul.'],
  panica:['Piața a scăzut 25%. Ce face un investitor pe termen lung?',['Vinde tot ca să oprească pierderea','Continuă depunerile lunare','Mută totul într-o singură acțiune'],1,'Vânzarea în panică transformă o scădere temporară într-o pierdere reală.'],
  fomo:['O acțiune a urcat 80% în 3 luni și toată lumea vorbește de ea. Ce merită făcut?',['Cumpărat repede cu mulți bani','Verificat dacă se potrivește în plan, cu o sumă mică','Vândut ETF-ul ca să o cumperi'],1,'Teama de a rata e cel mai scump sentiment de pe bursă.'],
  pierderea:['De ce ținem prea mult acțiunile pe pierdere?',['Pentru că pierderea doare de două ori mai mult decât bucuria câștigului','Pentru că așa e regula','Pentru că se recuperează mereu'],0,'Decizia se ia după perspective, nu după prețul cu care ai cumpărat.'],
  plan:['De ce scrii regulile dinainte?',['Ca să decizi la rece, nu în panică','Ca să ghicești piața','Pentru impozit'],0,'Regulile scrise te protejează de emoțiile de moment.'],
  jurnal:['La ce folosește jurnalul de decizii?',['Să înveți din decizii, nu din noroc','Să ții minte parola','Să calculezi impozitul'],0,'Recitit după un an, îți arată unde ai judecat bine.'],
  urgenta:['Ce faci înainte de prima investiție pe bursă?',['Fondul de urgență pe 3–6 luni','Un credit','Nimic, începi direct'],0,'Așa nu ești obligat să vinzi într-o criză.'],
  titluri:['Pentru bani de care ai nevoie peste 2 ani, ce e mai potrivit?',['Acțiuni de tehnologie','Titluri de stat sau depozit','Un ETF de semiconductori'],1,'Pe 2 ani, acțiunile pot fi oricând cu 20–30% jos.'],
  pilon3:['Care e avantajul principal al Pilonului 3?',['Deducerea fiscală, până la 400 de euro pe an','Randament garantat','Costuri zero'],0,'Recuperezi o parte prin impozit.'],
  dotcom:['Cât i-a luat indicelui MSCI World să revină după scăderea din 2000–2002?',['Câteva luni','Până la sfârșitul lui 2006','Niciodată'],1,'Calculat din randamentele anuale MSCI World.'],
  criza2008:['Ce a pățit cine a continuat să investească lunar prin 2008?',['A cumpărat ieftin și a recuperat mai repede decât indicele','A pierdut tot','N-a contat deloc'],0,'Depunerile din criză au cumpărat unități la jumătate de preț.'],
  an2022:['Cât a scăzut MSCI World în 2022?',['−5%','Aproximativ −18%','−60%'],1,'Și a recuperat aproape tot în 2023.'],
};
// E5: lecțiile din istorie, cu cifrele calculate din randamentele anuale MSCI World (net, în dolari) și suma ta lunară.
const MSCIW = () => M?.MSCI_WORLD || {};
// Investiție lunară la începutul fiecărei luni (randamentul anual împărțit egal pe luni) vs aceeași sumă totală pusă o dată la început.
function simLunar(de, pana, lunar){ const R = MSCIW(); let v=0, dep=0, o=0;
  for (let a=de; a<=pana; a++){ const r=R[a]; if (r==null) return null; const rl=Math.pow(1+r/100,1/12); for (let m=0;m<12;m++){ v=(v+lunar)*rl; dep+=lunar; } }
  let lump = dep; for (let a=de; a<=pana; a++) lump *= 1+R[a]/100;
  let min=1, c=1; for (let a=de; a<=pana; a++){ c*=1+R[a]/100; min=Math.min(min,c); }
  return { v, dep, lump, min }; }
const cumul = (de, pana) => { const R=MSCIW(); let c=1; for (let a=de; a<=pana; a++) c*=1+R[a]/100; return c; };
const anRevenire = (de, varf=1) => { const R=MSCIW(); let c=1; for (let a=de; a<=2024; a++){ c*=1+R[a]/100; if (a>de && c>=varf) return a; } return null; };
const ISTORIE = { id:'istorie', t:'Lecții din istorie', ic:'calendar', l:[
  { id:'dotcom', t:'Bula dot-com (2000–2002)', p:['La sfârșitul anilor ’90, orice companie cu „.com” în nume urca. Multe nu aveau profit. Din 2000, bula s-a spart.',()=>`MSCI World (companiile mari din țările dezvoltate) a scăzut trei ani la rând: ${sg(MSCIW()[2000],1)}%, ${sg(MSCIW()[2001],1)}%, ${sg(MSCIW()[2002],1)}%. Cumulat, ${sg((cumul(2000,2002)-1)*100,0)}%. Indicele a revenit la nivelul din 1999 abia în ${anRevenire(2000)}.`],
    tu:()=>{ const s=P().contributieTipica, x=simLunar(2000,2006,s); return x?`Cu ${s} lei pe lună din ianuarie 2000 până la sfârșitul lui 2006 ai fi depus ${nf(x.dep,0)} lei și ai fi avut ~${nf(x.v,0)} lei: ${sg((x.v/x.dep-1)*100,0)}%, deși indicele abia revenise. Depunerile din anii răi au cumpărat ieftin.`:''; }, k:'Pe termen lung contează profiturile, nu povestea la modă.' },
  { id:'criza2008', t:'Criza din 2008', p:['Creditele ipotecare proaste din SUA au prăbușit bănci mari. Lehman Brothers a dat faliment în septembrie 2008.',()=>`MSCI World a pierdut ${sg(MSCIW()[2008],1)}% doar în 2008, iar de la vârf (octombrie 2007) până la minim (martie 2009) aproximativ −57%. Nivelul de la sfârșitul lui 2007 a revenit în ${anRevenire(2008)}.`],
    tu:()=>{ const s=P().contributieTipica, x=simLunar(2008,2013,s); return x?`Cine a continuat cu ${s} lei pe lună din ianuarie 2008 până la sfârșitul lui 2013 a depus ${nf(x.dep,0)} lei și avea ~${nf(x.v,0)} lei (${sg((x.v/x.dep-1)*100,0)}%). Cine a vândut în 2009 a rămas cu pierderea.`:''; }, k:'Crizele trec; vânzarea în criză transformă o scădere temporară într-o pierdere reală.' },
  { id:'an2022', t:'Anul 2022: dobânzi mari, tehnologie jos', p:['Inflația a urcat la niveluri nemaivăzute de decenii, iar băncile centrale au crescut dobânzile repede. Acțiunile scumpe, mai ales de tehnologie, au scăzut cel mai mult.',()=>`MSCI World: ${sg(MSCIW()[2022],1)}% în 2022, apoi ${sg(MSCIW()[2023],1)}% în 2023 și ${sg(MSCIW()[2024],1)}% în 2024. Nivelul de la sfârșitul lui 2021 a revenit în ${anRevenire(2022)}.`],
    tu:()=>{ const s=P().contributieTipica, x=simLunar(2022,2024,s); return x?`Cu ${s} lei pe lună din 2022 până la sfârșitul lui 2024: depus ${nf(x.dep,0)} lei, valoare ~${nf(x.v,0)} lei (${sg((x.v/x.dep-1)*100,0)}%).`:''; }, k:'Un an prost e normal; trei ani buni la rând sunt, de asemenea, normali.' },
 ], quiz:[ { q:'Ce a scăzut mai mult în 2022?', o:['Acțiunile scumpe de tehnologie','Utilitățile','Titlurile de stat românești'], ok:0, d:'Dobânzile mai mari lovesc cel mai tare companiile evaluate pe profituri viitoare.' },
  { q:'De ce a ieșit pe plus cine a investit lunar din 2000 până în 2006?', o:['A ghicit minimul','A cumpărat unități ieftine în anii răi','A vândut la timp'], ok:1, d:'Media prețului de cumpărare a coborât.' },
  { q:'Cât a scăzut aproximativ MSCI World de la vârful din 2007 la minimul din 2009?', o:['−20%','−57%','−90%'], ok:1, d:'Cea mai mare scădere din ultimele decenii.' } ] };
// E1: lecția potrivită acum, din ce se întâmplă în portofoliul tău.
function lectiaPotrivita(){
  if (!SNAP?.pozitii) return null; const pr = P(), poz = SNAP.pozitii.filter(p=>!p.etf&&!p.virtual), azi = new Date().toISOString().slice(0,10);
  const zi = SNAP.pozitii.reduce((a,p)=>a+(p.ind?.r1z!=null?p.pondere*p.ind.r1z/100:0),0);
  const cand = [];
  if (zi <= -3) cand.push(['panica', `Portofoliul a scăzut ${nf(zi,1)}% într-o zi.`]);
  const fierb = poz.find(p=>p.ind?.r3l>30); if (fierb) cand.push(['fomo', `${fierb.symbol} a urcat ${nf(fierb.ind.r3l,0)}% în 3 luni.`]);
  const rsi = poz.find(p=>p.ind?.rsi>70); if (rsi) cand.push(['rsi', `${rsi.symbol} are RSI ${Math.round(rsi.ind.rsi)}.`]);
  const red = poz.find(p=>p.reducere); if (red) cand.push(['pierderea', `${red.symbol} e la reducere: cum judeci o scădere fără emoții.`]);
  const sub = poz.find(p=>p.ind?.sma200&&p.ind.pret<p.ind.sma200); if (sub) cand.push(['trend', `${sub.symbol} e sub media de 200 de zile.`]);
  const rez = poz.find(p=>p.rezultate&&p.rezultate>=azi&&(Date.parse(p.rezultate)-Date.parse(azi))/864e5<=7); if (rez) cand.push(['rezultate', `${rez.symbol} are rezultate pe ${ziRo(rez.rezultate,false)}.`]);
  const [tn,tp] = Object.entries(SNAP.teme||{}).filter(([n])=>!n.startsWith('ETF')&&n!=='Altele').sort((a,b)=>b[1]-a[1])[0]||['',0]; if (tp>pr.maxTema) cand.push(['diversificare', `Sectorul ${tn} are ${nf(tp,0)}% din portofoliu.`]);
  if ((SNAP.valute?.USD||0) > DOLAR_MAX) cand.push(['valuta', `${nf(SNAP.valute.USD,0)}% din bani sunt în dolari.`]);
  const vazut = S.lectiiPotrivite || {};
  const x = cand.find(([id])=>!vazut[id] || Date.now()-vazut[id] > 14*864e5); if (!x) return null;
  const l = TOATE_LECTIILE().find(y=>y.id===x[0]); return l ? { l, motiv:x[1] } : null;
}
function deschideLectiePotrivita(id){ S.lectiiPotrivite = {...(S.lectiiPotrivite||{}), [id]:Date.now()}; save(); render(); deschideLectie(id); }
// E2: recapitularea la 1, 7 și 30 de zile. Greșit: o iei de la capăt (mâine). Corect de trei ori: lecția e fixată.
const PASI_RECAP = [1, 7, 30];
function recapitulareAzi(){
  const rp = S.recap || {}, acum = Date.now();
  for (const [id, x] of Object.entries(rp)) if (x.e < PASI_RECAP.length && acum >= x.t + PASI_RECAP[x.e]*864e5 && RECAP[id]) return id;
  return null; }
function arataRecap(id){ const q = RECAP[id]; if (!q) return;
  const l = TOATE_LECTIILE().find(y=>y.id===id), e = (S.recap||{})[id]?.e ?? 0;
  openSheet(`${capFoaie('stea','Recapitulare', `${l?esc(l.t):''} · ${['după o zi','după o săptămână','după o lună'][e]||''}`)}
    <div style="font-size:var(--t3);font-weight:700;margin:8px 0 12px">${esc(q[0])}</div>
    <div id="rcp">${q[1].map((o,k)=>`<button class="qo" data-c="${A('raspundeRecap',id,k)}">${esc(o)}</button>`).join('')}</div>`); }
function raspundeRecap(id, k){ const q = RECAP[id], ok = k === q[2], rp = {...(S.recap||{})}, x = rp[id] || {e:0,t:Date.now()};
  rp[id] = ok ? { e:x.e+1, t:Date.now() } : { e:0, t:Date.now() }; S.recap = rp; save(); vib();
  $('rcp').innerHTML = q[1].map((o,j)=>`<button class="qo ${j===q[2]?'ok':j===k?'gr':''}" disabled>${esc(o)}</button>`).join('')
    + `<div class="al ${ok?'good':'err'}" style="margin-top:12px">${ok?'Corect. ':'Nu chiar. '}${esc(q[3])} ${ok?(rp[id].e>=PASI_RECAP.length?'Lecția e fixată.':`Următoarea întrebare: peste ${PASI_RECAP[rp[id].e]} ${PASI_RECAP[rp[id].e]===1?'zi':'zile'}.`):'O reluăm mâine.'}</div>
    <button class="btn" style="margin-top:8px" data-c="${A('inchideSiRedeseneaza')}">Gata</button>`; }
// E3: simulatorul pe date reale.
function simulator(fila){
  fila = fila || S.simFila || 'lunar'; S.simFila = fila; save();
  const s = P().contributieTipica, T = Math.max(SNAP?.totalRON || 0, 1000), R = MSCIW();
  const tab = `<div class="seg lat" style="margin-bottom:12px">${[['lunar','Lunar sau o dată'],['crize','Crize'],['2020','Martie 2020'],['costuri','Costuri']].map(([k,t])=>`<button class="${fila===k?'on':''}" data-c="${A('simulator',k)}">${t}</button>`).join('')}</div>`;
  let h = '';
  if (fila === 'lunar') {
    const rand = [2000,2007,2015,2020].map(a=>{ const x=simLunar(a,2024,s); return x?`<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line);align-items:flex-start"><span><b>Din ${a}</b><span class="sub" style="display:block">depus ${nf(x.dep,0)} lei · cea mai mare scădere a indicelui pe drum ${sg((x.min-1)*100,0)}%</span></span><span class="num" style="text-align:right;white-space:nowrap"><b>${nf(x.v,0)}</b> lunar<br><span class="sub">${nf(x.lump,0)} o dată</span></span></div>`:''; }).join('');
    h = `<div class="sub" style="line-height:1.55">Cu ${s} lei pe lună până la sfârșitul lui 2024, față de aceeași sumă totală pusă dintr-odată la început. Randamentele anuale reale ale MSCI World (net, în dolari).</div>${rand}
      <div class="sug">${ic('bec')}<span>Suma pusă dintr-odată câștigă de obicei, pentru că stă mai mult în piață. Dar cine primește salariu lunar nu are suma la început: investiția lunară e metoda naturală, iar în anii răi (2000, 2008) cumpără ieftin.</span></div>`;
  } else if (fila === 'crize') {
    // Trei investitori pun aceeași sumă lunar, de la începutul crizei până la sfârșitul lui 2024. După primul an prost, unul continuă,
    // unul oprește depunerile (păstrează ce are și strânge banii deoparte) până după revenire, unul vinde tot și revine tot atunci.
    const an0 = [2000, 2008, 2022].includes(+S.simCriza) ? +S.simCriza : 2008, R2 = MSCIW();
    const ani = []; for (let a = an0; a <= 2024; a++) if (R2[a] != null) ani.push(a);
    let jos = an0; while (R2[jos + 1] < 0) jos++; // ultimul an cu scădere
    const sim = tip => { let v = 0, cash = 0, dep = 0; for (const a of ani) { const rl = Math.pow(1 + R2[a] / 100, 1 / 12), fereastra = a > an0 && a <= jos + 1, pauza = tip === 'pauza' && fereastra, afara = tip === 'panica' && fereastra;
        if (tip !== 'continua' && a === jos + 2) { v += cash; cash = 0; }
        for (let m = 0; m < 12; m++) { dep += s; if (pauza || afara) cash += s; else v += s; v *= (afara ? 1 : rl); }
        if (tip === 'panica' && a === an0) { cash += v; v = 0; } }
      return { v: v + cash, dep }; };
    const A1 = sim('continua'), B1 = sim('pauza'), C1 = sim('panica'), L = x => `${nf(x, 0)} lei`;
    const crize = `<div class="seg lat" style="margin:0 0 12px">${[[2000, 'Dot-com 2000'], [2008, 'Criza 2008'], [2022, 'Anul 2022']].map(([k, t]) => `<button class="${an0 === k ? 'on' : ''}" data-c="${A('simCriza', k)}">${t}</button>`).join('')}</div>`;
    h = `${crize}<div class="sub" style="line-height:1.55">${s} lei pe lună, din ianuarie ${an0} până la sfârșitul lui 2024 (depus în total: ${L(A1.dep)}). Randamentele anuale reale ale MSCI World.</div>
      <div class="kv num" style="margin-top:12px"><span>Ai continuat lunar, fără pauză</span><span class="pos">${L(A1.v)}</span><span>Ai oprit depunerile după ${an0} (fără să vinzi) și ai pus banii strânși abia în ${jos + 2}</span><span>${L(B1.v)}</span><span>Ai vândut tot după ${an0} și ai revenit abia în ${jos + 2}</span><span class="neg">${L(C1.v)}</span></div>
      <div class="sug">${ic('bec')}<span>Diferența dintre răbdare și panică: <b>${L(A1.v - C1.v)}</b>. Cine continuă cumpără ieftin exact în anii răi, iar cine vinde ratează revenirea, care vine de obicei brusc.</span></div>
      <div class="sub" style="margin-top:8px">Model simplificat: randamentul fiecărui an e împărțit egal pe luni, fără costuri și fără curs valutar.</div>`;
  } else if (fila === '2020') {
    const sta = T*cumul(2020,2024), jos = 0.68, vinde = T*jos, revine = T*jos*cumul(2021,2024);
    h = `<div class="sub" style="line-height:1.55">În martie 2020, pandemia a dus bursa mondială la aproximativ −32% față de începutul anului, în câteva săptămâni. Cu ${S.privat?'•••':nf(T,0)} lei (portofoliul tău) investiți la 1 ianuarie 2020:</div>
      <div class="kv num" style="margin-top:12px"><span>Ai stat liniștit (sfârșitul lui 2024)</span><span class="pos">${S.privat?'•••':nf(sta,0)} lei</span><span>Ai vândut la minim și ai ținut banii</span><span class="neg">${S.privat?'•••':nf(vinde,0)} lei</span><span>Ai vândut la minim și te-ai întors în 2021</span><span>${S.privat?'•••':nf(revine,0)} lei</span></div>
      <div class="sug">${ic('bec')}<span>Revenirea a început chiar în aprilie 2020; 2020 s-a încheiat pe plus (${sg(R[2020],1)}%). Cine a vândut a ratat exact zilele bune.</span></div>
      <div class="sub" style="margin-top:8px">Minimul din martie e aproximativ; restul vine din randamentele anuale MSCI World.</div>`;
  } else {
    const fv = (c, fx=0) => { const r=Math.pow(1+(7-c)/100,1/12)-1; let v=0; for (let i=0;i<240;i++) v=(v+s*(1-fx/100))*(1+r); return v; };
    const a = fv(0.14, 0.15), b = fv(1), c = fv(2), d = s*240;
    h = `<div class="sub" style="line-height:1.55">${s} lei pe lună, 20 de ani, la 7% pe an înainte de costuri. Doar costul diferă:</div>
      <div class="kv num" style="margin-top:12px"><span>VWCE (0,14% pe an + 0,15% la schimbul valutar)</span><span class="pos">${nf(a,0)} lei</span><span>Fond cu 1% pe an</span><span>${nf(b,0)} lei</span><span>Fond cu 2% pe an</span><span class="neg">${nf(c,0)} lei</span><span>Depus în total</span><span>${nf(d,0)} lei</span></div>
      <div class="sug">${ic('bec')}<span>Diferența dintre 0,14% și 2% pe an: <b>${nf(a-c,0)} lei</b>, adică ${nf((a-c)/(a-d)*100,0)}% din câștigul tău. Costul se scade în fiecare an din tot ce ai.</span></div>`;
  }
  const html = `${capFoaie('puls','Simulator','pe date reale, cu suma ta')}${tab}<div class="card">${h}</div><button class="btn ghost" style="margin-top:12px" data-c="${A('closeSheet')}">Închide</button>`;
  if ($('sheet').classList.contains('on') && $('sheet').querySelector('.simf')) { $('sheet').innerHTML = `<div class="simf">${html}</div>`; iconiteSectiuni($('sheet')); return; }
  openSheet(`<div class="simf">${html}</div>`);
}
// ===== v0.38: exerciții cu cifrele tale =====
// Întrebări făcute din portofoliul de azi: ponderi, sectoare, un test de stres, semnale, impozitul, costul schimbului valutar.
// Răspunsurile corecte se calculează din datele analizei; variantele greșite sunt apropiate, ca să te facă să gândești.
let EX = null;
const amesteca = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
function variante(corect, fmt, factori){ const l = [corect], txt = new Set([fmt(corect)]);
  for (const f of factori) { if (l.length >= 3) break; const v = corect * f; if (v > 0 && !txt.has(fmt(v))) { l.push(v); txt.add(fmt(v)); } }
  const o = amesteca(l); return { o: o.map(fmt), ok: o.indexOf(corect) }; }
function exercitiiLista(){
  if (!SNAP?.pozitii?.length) return [];
  const poz = SNAP.pozitii.filter(p => !p.virtual), pr = P(), q = [], lei = x => S.privat ? '•••' : nf(x, 0);
  const mare = [...poz].filter(p => !p.etf).sort((a, b) => b.pondere - a.pondere)[0];
  if (mare) q.push({ q: `Ce pondere are ${mare.symbol} în portofoliul tău?`, ...variante(mare.pondere, x => nf(x, 1) + '%', [0.5, 1.7, 0.7, 1.4]),
    d: `${mare.symbol} are ${nf(mare.pondere, 1)}% din portofoliu. Plafonul tău pe acțiune e ${pr.maxActiune}%${mare.pondere > pr.maxActiune ? ', deci banii noi merg în altă parte' : ''}.` });
  const top = Object.entries(SNAP.teme || {}).filter(([n]) => !n.startsWith('ETF') && n !== 'Altele').sort((a, b) => b[1] - a[1])[0];
  if (top) {
    const peste = top[1] > pr.maxTema;
    q.push({ q: `Sectorul „${top[0]}” are ${nf(top[1], 1)}% din portofoliu. E peste plafonul tău pe sector?`, o: ['Da', 'Nu'], ok: peste ? 0 : 1,
      d: `Plafonul tău pe sector e ${pr.maxTema}%. ${peste ? 'E peste: depunerile noi îl scad treptat, fără vânzări.' : 'E sub plafon.'}` });
    const pierd = top[1] * 0.3;
    q.push({ q: `Test de stres: dacă sectorul „${top[0]}” scade cu 30%, cu cât scade tot portofoliul?`, ...variante(pierd, x => nf(x, 1) + '%', [0.33, 2, 0.6, 1.5]),
      d: `${nf(top[1], 1)}% × 30% = ${nf(pierd, 1)}% din portofoliu, adică aproximativ ${lei(SNAP.totalRON * pierd / 100)} lei. De aceea contează plafonul pe sector.` });
  }
  const cu = amesteca(poz.filter(p => !p.etf))[0];
  if (cu) { const corect = SEM[sem(cu)], alte = amesteca(Object.values(SEM).filter(x => x !== corect)).slice(0, 2), o = amesteca([corect, ...alte]);
    q.push({ q: `Ce spune analistul azi despre ${cu.symbol}?`, o, ok: o.indexOf(corect), d: verdict(cu) || `Semnalul de azi: ${corect}.` }); }
  const cota = M?.IMPOZIT?.cota ?? 16;
  q.push({ q: 'Vinzi o acțiune cu un câștig de 1.000 de lei. Cât e impozitul pe câștig?', ...variante(cota * 10, x => nf(x, 0) + ' lei', [0.625, 1.5, 0.3]),
    d: `Cota folosită de aplicație e ${cota}%: 1.000 × ${cota}% = ${cota * 10} lei. De aceea reechilibrezi din depuneri, nu din vânzări.` });
  const s = pr.contributieTipica, fx = s * 0.0015;
  q.push({ q: `Pui ${s} lei pe lună într-un ETF în euro, cu 0,15% comision de schimb valutar. Cât plătești pe an doar pe schimb?`, ...variante(fx * 12, x => nf(x, 2) + ' lei', [0.1, 10, 0.5]),
    d: `${s} × 0,15% = ${nf(fx, 2)} lei pe lună, adică ${nf(fx * 12, 2)} lei pe an. Mic, dar se adună: costurile mici contează pe 20 de ani.` });
  return q;
}
function simCriza(a){ S.simCriza = +a; save(); simulator('crize'); }
function exercitii(){ const l = exercitiiLista(); if (!l.length) { toast('Exercițiile apar după prima analiză.'); return; } EX = { l, i: 0, scor: 0, ales: null }; arataEx(); }
function arataEx(){
  const x = EX?.l[EX.i]; if (!EX) return;
  const html = !x ? `${capFoaie('tinta', 'Rezultat', 'exerciții cu cifrele tale')}<div class="fd" style="font-size:var(--t6);font-weight:700;text-align:center;margin:12px 0">${EX.scor}/${EX.l.length}</div>
      <div class="sub" style="text-align:center;margin-bottom:16px">${EX.scor === EX.l.length ? 'Perfect. Îți cunoști portofoliul.' : EX.scor >= EX.l.length / 2 ? 'Bine. Explicațiile de la fiecare întrebare merită recitite.' : 'Merită reluate: întrebările se schimbă după portofoliul de azi.'}</div>
      <button class="btn" data-c="${A('exercitii')}">Încă o rundă</button><button class="btn ghost" data-c="${A('inchideSiRedeseneaza')}">Gata</button>`
    : `${capFoaie('tinta', `Exercițiul ${EX.i + 1} din ${EX.l.length}`, 'cu cifrele tale de azi')}<div style="font-size:var(--t3);font-weight:700;margin:8px 0 12px">${esc(x.q)}</div>
      ${x.o.map((o, k) => `<button class="qo ${EX.ales == null ? '' : k === x.ok ? 'ok' : k === EX.ales ? 'gr' : ''}" ${EX.ales != null ? 'disabled' : ''} data-c="${A('exAlege', k)}">${esc(o)}</button>`).join('')}
      ${EX.ales != null ? `<div class="al ${EX.ales === x.ok ? 'good' : 'err'}" style="margin-top:12px">${EX.ales === x.ok ? 'Corect. ' : 'Nu chiar. '}${esc(x.d)}</div><button class="btn" style="margin-top:8px" data-c="${A('exUrm')}">Mai departe</button>` : ''}`;
  if (!x) { const e = S.exercitii || {}; S.exercitii = { runde: (e.runde || 0) + 1, corecte: (e.corecte || 0) + EX.scor, ultima: aziISO(), ultimScor: `${EX.scor}/${EX.l.length}` }; save(); }
  if (EX.i > 0 || EX.ales != null || !x) { const sh = $('sheet'); if (sh.classList.contains('on')) { sh.innerHTML = html; iconiteSectiuni(sh); return; } }
  openSheet(html);
}
function exAlege(k){ const x = EX?.l[EX.i]; if (!x || EX.ales != null) return; EX.ales = +k; if (+k === x.ok) EX.scor++; vib(); arataEx(); }
function exUrm(){ if (!EX) return; EX.i++; EX.ales = null; arataEx(); }
// E4: lista de verificare înainte de cumpărare. Răspunsurile intră în jurnal.
let VERIF = null;
function verificaInainte(k, idee){
  const p = SNAP.pozitii.find(x=>x.symbol===k), dupa = p ? p.pondere : 0;
  VERIF = { k, idee: !!idee };
  openSheet(`${capFoaie('lacat', 'Înainte să cumperi '+esc(k), '5 întrebări, un minut')}
    ${verdictHTML(k)}<div style="height:12px"></div>
    <div class="lbl">1. De ce o cumperi, într-o propoziție?</div><input id="vf1" maxlength="200" placeholder="de exemplu: vreau un sector care îmi lipsește">
    <div class="lbl">2. Ce te-ar face să o vinzi?</div><input id="vf2" maxlength="200" placeholder="de exemplu: veniturile scad doi ani la rând">
    <div class="lbl">3. Cât din portofoliu va avea?</div><div class="sub" style="margin:4px 0 12px">Acum ${nf(dupa,1)}%${p?.tinta?`, ținta ei e ${nf(p.tinta,1)}%`:''}. Plafonul pe acțiune e ${P().maxActiune}%.</div>
    <div class="lbl">4. Ai citit ultimele rezultate sau știri despre ea?</div><div class="seg" style="margin:4px 0 12px">${['Da','Nu încă'].map((t,i)=>`<button data-c="${A('verifRasp','vf4',i)}" id="vf4_${i}">${t}</button>`).join('')}</div>
    <div class="lbl">5. Ai fondul de urgență pus deoparte, separat?</div><div class="seg" style="margin:4px 0 12px">${['Da','Nu'].map((t,i)=>`<button data-c="${A('verifRasp','vf5',i)}" id="vf5_${i}">${t}</button>`).join('')}</div>
    <div id="vfal"></div>
    <button class="btn" data-c="${A('verifGata')}">Salvează în jurnal${idee?' și investesc':''}</button><button class="btn ghost" data-c="${A('closeSheet')}">Renunț</button>`);
}
function verifRasp(q, i){ VERIF[q]=i; [0,1].forEach(j=>$(q+'_'+j)?.classList.toggle('on', j===i)); vib();
  const al = []; if (VERIF.vf4===1) al.push('Citește întâi ultimele rezultate: 10 minute pot schimba decizia.'); if (VERIF.vf5===1) al.push('Fără fond de urgență, o cheltuială neașteptată te poate obliga să vinzi exact când piața e jos.');
  $('vfal').innerHTML = al.map(a=>`<div class="al" style="margin:0 0 8px">${esc(a)}</div>`).join(''); }
async function verifGata(){
  const r1=($('vf1')?.value||'').trim(), r2=($('vf2')?.value||'').trim();
  if (!r1 || !r2) { toast('Scrie măcar de ce cumperi și când ai vinde.'); return; }
  const v = VERIF; closeSheet();
  const nota = `Înainte de cumpărare: de ce: ${r1}. Aș vinde dacă: ${r2}.${v.vf4===1?' Rezultatele: necitite.':''}${v.vf5===1?' Fond de urgență: nu.':''}`;
  if (v.idee) { await decideETF(v.k, 'da'); if (J[0]?.symbol===v.k) { J[0].nota += ' ' + nota; saveJ(); } }
  else { const p=SNAP.pozitii.find(x=>x.symbol===v.k), e=SNAP.pozitii.find(x=>x.etf); J.unshift({id:Date.now(), data:new Date().toISOString().slice(0,10), symbol:v.k, actiune:'altceva', semnal:p?.semnal||null, pret:p?.ind?.pret??null, pretETF:e?.ind?.pret??null, nota}); saveJ(); toast('Notat în jurnal.'); render(); }
}

// ===== Acțiuni (lista albă pentru dispecer) =====
const rhoText = r => r>=0.7?'se mișcă la fel':r>=0.4?'parțial':'independent';
function arataRho(a,b,v,t){ const el=$('hmv'); if(el) el.textContent=`${a} și ${b}: corelație ${v}, ${t}.`; vib(); }
function blocheazaAcum(){ blocheaza(); toast('Blocat.'); }
function blocheazaAnim(el){ el.classList.add('inchide'); setTimeout(blocheazaAcum, 260); }
function enterDeblocheaza(ev){ if (ev.key==='Enter') deblocheaza(); }
function setCont(k){ if (S.cont===k) return; S.cont=k; save(); vib(); redesenLin(()=>{ ANIM=true; render(); }); }
function comutaPrivat(){ S.privat=!S.privat; save(); vib(); render(); }
function setViz(k){ if (S.vizAzi===k) return; S.vizAzi=k; save(); vib(); redesenLin(render); }
function setSort(k){ if (S.sort===k) return; S.sort=k; save(); vib(); redesenLin(render); }
function setTema(k){ S.tema=k; save(); aplicaTema(); render(); refaFoaie(); }
function setFx(k){ S.fx=k; save(); aplicaTema(); render(); refaFoaie(); }
function comutaPas(k){ const p=S.pasi||{}; S.pasi={...p, [k]:!p[k]}; save(); render(); }
function detComuta(sym){ DET.det=!DET.det; detaliu(sym, DET.zile); }
function detNota(sym){ DET.nota=true; detaliu(sym, DET.zile); setTimeout(()=>$('jnota')?.focus(), 50); }
function detAd(k, sym){ DET.ad=k; detaliu(sym, DET.zile); }
function sumaPas(dir){ const v=+(ED||profilUser()).suma||0; editeaza({suma: v + dir*(dir<0 ? (v>100?50:10) : (v>=100?50:10))}); }
function setSuma(v){ editeaza({suma:v}); }
function orizontLive(v){ v=+v; $('ho').textContent=v+' '+de(v)+(v===1?'an':'ani')+' · până în '+(anAzi()+v); }
function setOrizont(v){ editeaza({anTinta:anAzi()+(+v)}); }
function tintaLive(v){ $('hte').textContent=v+'%'; alocareLive(v); }
function setTinta(v){ editeaza({tintaETF: v==null ? null : +v}); }
function setImpartire(v){ if (['echilibrat','tinte'].includes(v)) editeaza({impartire:v}); }
function renuntaProfil(){ ED=null; PROF_DESCHIS=false; aplicaProfil(); render(); }
function dupaInchidere(fn, ...a){ closeSheet(); setTimeout(()=>{ const f=CMD[fn]; if (typeof f==='function') f(...a); }, 320); }
function inchideSiRedeseneaza(){ closeSheet(); render(); }
function quizAlege(k){ const m=MODULE.find(x=>x.id===QZ?.mid), q=m?.quiz[QZ.i]; if(!q||QZ.ales!=null) return; QZ.ales=k; if(k===q.ok) QZ.scor++; vib(); arataQuiz(); }
function quizUrm(){ QZ.i++; QZ.ales=null; arataQuiz(); }
function alegeFisier(){ $('fimp').click(); }
function stergeJConfirmat(id){ J=J.filter(x=>x.id!==id); saveJ(); closeSheet(); if($('sheet').classList.contains('on')) closeSheet(); render(); }
const CMD = Object.freeze(Object.assign(Object.create(null), {
  cautare, cautaAlege, ideeDeschide, comutaAuto, actualizeazaAnaliza, copiazaWorkflow, go, termen, detaliu, deschideDetaliu, closeSheet, reincarca, actualizeaza, ruleaza, salveaza, raport, reincarcaRaport, verificare, vib,
  deblocheaza, deblocheazaAmprenta, uitatParola, stergeSeif, schimbaParola, aratăCheia, cheieNoua, cheieExistenta,
  activeazaAmprenta, dezactiveazaAmprenta, deconecteaza, copiaza, importJurnal, exportJurnal, jurnalTot, stergeJ, notaJurnal,
  pensieMuta, pensieSari, pensieInPlan, anPoveste, momentFoaie, momentAlerta,
  adaugaAlerta, stergeAlerta, sincronizeazaProfil, salveazaProfil, planFacut, extrasLunar, salveazaExtrasLunar, glosar, refuzuri, decideETF, comutaPlan, comutaEtfToate, arataVerdict,
  deschideLectie, arataModul, quiz, cautaTermen, deschideSect, gxConcentrare, avErr,
  blocheazaAcum, blocheazaAnim, enterDeblocheaza, setCont, setPerioada, hartaRest, laboratorT212, t212Dom, t212Metoda, drepturiAutor, confirmaOprire, opresteUrgenta, pasiOprire, pornesteDinNou, alarmeVazute, activitateConfirmata, codConfirmat, pazaDetalii, t212Verificat, comutaPrivat, setViz, setSort, setTema, comutaPas,
  detComuta, detNota, detAd, setFx, sumaPas, setSuma, orizontLive, setOrizont, tintaLive, setTinta, setImpartire, setAnaTab, comutaNout, comutaPastila, sanPlaneta, setAvansat, renuntaProfil, setPensie, setFond, fonduriSetari, pensieFoaie, pensiePorneste, pensieAjusteaza, tinteFoaie, tinteLive, tintaAuto, salveazaTinte, selecteazaOrbitaPlan, alegeLunaRitm, alegeScenariu,
  dupaInchidere, inchideSiRedeseneaza, quizAlege, quizUrm, alegeFisier, stergeJConfirmat,
  exportSeif, alegeSeif, arataForta, arataRho, setAnRaport, ghidDU, exportDU,
  deschideLectiePotrivita, arataRecap, raspundeRecap, simulator, verificaInainte, verifRasp, verifGata,
  tokenFoaie, setTokenExp, setCronExp, calculatoareFoaie, calcAcces, rapSari, rapComuta, glosCauta, glosFiltru, profDeschide, exercitii, exAlege, exUrm, simCriza, creeazaCalculator, descarcaCalculator, calculatorDetalii, stergeCalculatorIntreaba, stergeCalculator, conectCalcFoaie, calcMod, alegeFisCalc, deschideCalculator, raportLuna, raportAnFoaie, tiparesteRaport, setIncepator, tur, reiaTur, verificaPornire, exportFoaie, exporta, optimizareFoaie, gxSelecteaza,
  activeazaPush, activeazaNativ, testPush, opresteNotificari, comutaTipPush, comutaDiscret, salveazaPreferintePush, amanaPush, notificariFoaie,
  poveste, hartaAcasa, setFiltruNout, deschideDinNout, ghidFundal, conexiuniFoaie, verificareFoaie, alegeExtrasEtoro, stergeExtrasEtoro, parolaFoaie, aspectFoaie, ajutorFoaie, automatFoaie
}));
function ruleazaCmd(spec, el, ev){
  let a; try { a = JSON.parse(spec); } catch(e) { return; }
  if (!Array.isArray(a) || typeof a[0]!=='string' || !Object.hasOwn(CMD, a[0])) return;
  const arg = x => x==='$el' ? el : x==='$val' ? el.value : x==='$ev' ? ev : x==='$av' ? el.querySelector('.av') : x;
  CMD[a[0]](...a.slice(1).map(arg));
}
// Ascultăm în faza de captură: prinde și evenimentele care nu urcă (toggle, error, change trimis din cod).
const leaga = (tip, atr, doarEl) => document.addEventListener(tip, ev => {
  const el = ev.target?.closest?.(`[${atr}]`); if (!el || el.disabled) return;
  if (doarEl && el !== ev.target) return; // toggle/error: doar elementul însuși, nu părinții
  ruleazaCmd(el.getAttribute(atr), el, ev);
}, true);
leaga('click','data-c',false); leaga('input','data-in',false); leaga('change','data-ch',false); leaga('keydown','data-kd',false);
leaga('toggle','data-tg',true); leaga('error','data-er',true);
leaga('submit','data-sub',true);
