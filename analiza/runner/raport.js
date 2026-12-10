// © 2026 Constantin Enache. Toate drepturile rezervate. Fără licență: vezi LICENSE.
import { ziBucuresti } from './engine.js';
import { ACTIUNI_CATALOG } from './config.js';

const ZI = 86400000;
const proc = new Intl.NumberFormat('ro-RO',{maximumFractionDigits:1});
const dataStire = new Intl.DateTimeFormat('ro-RO',{
  timeZone:'Europe/Bucharest',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'
});
const curat = v => String(v ?? '').replace(/[\r\n\t]+/g,' ').replace(/[\[\]()*#<>]/g,'').replace(/\s+/g,' ').trim();
const procent = v => Number.isFinite(v) ? proc.format(v)+'%' : 'indisponibil';
const simbolValid = s => /^[A-Z][A-Z0-9.-]{0,11}$/.test(s);
const faraSume = v => !/\b(?:lei|RON|USD|EUR)\b|[$€]/i.test(String(v));
const dataIso = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));
const cuvinte = s => ' '+String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';

function articol(x, acum, urmarite, companie){
  if (!Number.isFinite(x?.datetime) || x.datetime*1000<acum-4*ZI || x.datetime*1000>acum) return null;
  const titlu = curat(x.headline).slice(0,185), sursa = curat(x.source).slice(0,55);
  if (!titlu || !sursa) return null;
  let url;
  try { url = new URL(x.url); } catch { return null; }
  if (url.protocol!=='https:' || url.username || url.password || /[()\s"<>]/.test(url.href)) return null;
  const simboluriStire = new Set(String(x.related||'').toUpperCase().split(/[,\s]+/));
  if (companie && !simboluriStire.has(companie)) return null;
  const inTitlu = cuvinte(titlu);
  const tinte = urmarite.filter(p=>simboluriStire.has(p.symbol)||p.alias.some(n=>inTitlu.includes(n))).map(p=>p.symbol);
  url.hash = '';
  for (const cheie of [...url.searchParams.keys()]) if (/^utm_|^(?:gclid|fbclid)$/i.test(cheie)) url.searchParams.delete(cheie);
  return {titlu,sursa,t:x.datetime,tinte,link:url.href};
}

async function stiriRaport({pozitii,semnale,acum,cheie,peSimbol,cerere}){
  const randuri = [];
  if (!cheie) return ['Sursa de știri nu este configurată. Adaugă FINNHUB_KEY în secretele proiectului de date.'];
  const urmarite = pozitii.map(p=>({symbol:p.symbol,
    alias:[ACTIUNI_CATALOG[p.symbol]?.nume,p.nume].map(n=>cuvinte(n).replace(/ (?:incorporated|inc|corp|corporation|plc|ltd|class [a-z]) $/,' '))
      .filter(n=>n.trim().split(' ').length>=2 && n.length>=10)}));
  const prioritare = [...new Set([...semnale,...pozitii].filter(p=>!p.etf && /^[A-Z][A-Z0-9-]{0,9}$/.test(p.symbol)).map(p=>p.symbol))].slice(0,20);
  const cere = async (endpoint,param) => {
    const url = new URL('https://finnhub.io/api/v1/'+endpoint);
    url.search = new URLSearchParams(param);
    const r = await cerere(url,{headers:{'X-Finnhub-Token':cheie},redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!r.ok) throw new Error('Sursa nu a răspuns.');
    const j = await r.json();
    if (!Array.isArray(j)) throw new Error('Răspuns nevalid.');
    return j;
  };
  // Fluxul general nu trimite lista de dețineri. Asociem local doar simbolurile declarate de sursă.
  let generala = [], eroareGenerala = false;
  try { generala = await cere('news',{category:'general'}); } catch { eroareGenerala = true; }
  const articole = generala.map(x=>articol(x,acum,urmarite)).filter(Boolean);
  const erori = [];
  if (peSimbol) {
    for (let i=0;i<prioritare.length;i+=4) await Promise.all(prioritare.slice(i,i+4).map(async symbol=>{
      try {
        const j = await cere('company-news',{symbol,from:ziBucuresti(new Date(acum-4*ZI)),to:ziBucuresti(new Date(acum))});
        for (const raw of j) { const x = articol(raw,acum,urmarite,symbol); if (x) articole.push(x); }
      } catch { erori.push(symbol); }
    }));
  }
  const vazute = new Set(), titluri = new Set(), pePozitie = new Map(), legate = [], piata = [];
  for (const x of articole.sort((a,b)=>b.t-a.t || a.link.localeCompare(b.link))) {
    const titlu = x.titlu.toLocaleLowerCase('ro-RO');
    if (vazute.has(x.link) || titluri.has(titlu)) continue;
    vazute.add(x.link); titluri.add(titlu);
    if (x.tinte.length) {
      if (legate.length>=8 || !x.tinte.some(s=>(pePozitie.get(s)||0)<2)) continue;
      legate.push(x);
      for (const s of x.tinte) pePozitie.set(s,(pePozitie.get(s)||0)+1);
    } else if (piata.length<3) piata.push(x);
  }
  const linie = (x,eticheta) => '- **'+eticheta+'.** '+x.titlu+' ['+x.sursa+']('+x.link+') · '+dataStire.format(x.t*1000);
  if (legate.length) randuri.push(...legate.map(x=>linie(x,x.tinte.join(', '))));
  else randuri.push('Niciun articol din fluxurile disponibile nu a fost asociat explicit cu o poziție în ultimele patru zile.');
  if (piata.length) randuri.push(...piata.map(x=>linie(x,'Context de piață')));
  randuri.push('Asocierea se bazează pe simbolurile furnizorului sau pe numele complet al companiei în titlu. Știrile oferă context.');
  if (!peSimbol) randuri.push('Fluxul general este filtrat local. Acoperirea pe companie poate fi activată din setările raportului.');
  else randuri.push('Fluxul pe simbol acoperă companiile nord-americane disponibile la furnizor. Alte piețe pot avea goluri de acoperire.');
  if (eroareGenerala) randuri.push('Fluxul general este temporar indisponibil.');
  if (erori.length) randuri.push('Fluxul pe simbol indisponibil pentru '+erori.length+' companii.');
  return randuri;
}

export async function construiesteRaport(date,{acum=new Date(),cheie='',peSimbol=false,cerere=fetch}={}){
  if (!Array.isArray(date?.pozitii) || !Number.isFinite(Date.parse(date.generat))) throw new Error('Intrarea raportului nu este validă. Rulează analiza completă.');
  const azi = ziBucuresti(acum), ms = acum.getTime(), vechime = ms-Date.parse(date.generat);
  if (vechime < -3600000) throw new Error('Data analizei este în viitor.');
  const vechi = vechime>4*ZI, blocat = vechi || date.paza?.global || date.incomplet;
  const pozitii = date.pozitii.filter(p=>simbolValid(p?.symbol)).sort((a,b)=>(b.pondere||0)-(a.pondere||0));
  if (date.pozitii.length && !pozitii.length) throw new Error('Lista de simboluri din intrarea raportului nu este validă.');
  const sectoare = Object.entries(date.teme||{}).filter(([,v])=>Number.isFinite(v)).sort((a,b)=>b[1]-a[1]);
  const semnale = pozitii.filter(p=>/verific|reechilibr|așteapt|asteapt|nu mai adaug/i.test(p.semnal||'') || p.oportunitate);
  const etf = pozitii.filter(p=>p.etf && Number.isFinite(p.pondere));
  const etfP = Number.isFinite(date.etfP) ? date.etfP : etf.length ? etf.reduce((s,p)=>s+p.pondere,0) : null;
  const sect = sectoare.find(([t])=>!/^ETF/i.test(t));
  const dataAnalizei = dataIso(date.azi)?date.azi:ziBucuresti(new Date(date.generat));
  const raport = ['# Raport '+azi,'## Pe scurt',
    '- **Analiză din '+dataAnalizei+'.** '+(vechi?'Ediția folosește un instantaneu vechi de peste patru zile.':blocat?'Unele date ale portofoliului sunt de verificat.':'Date din ultima analiză completă.')];
  if (!blocat) {
    if (pozitii.length) raport.push('- **'+pozitii.length+' poziții analizate.** '+semnale.length+' cu semnal de atenție.');
    else raport.push('- **Portofoliu fără poziții deschise în ultima analiză.**');
    if (sect) raport.push('- **Sectorul principal este '+curat(sect[0])+'.** Pondere '+procent(sect[1])+'.');
    if (etfP!==null) raport.push('- **ETF-uri '+procent(etfP)+'.**'+(Number.isFinite(date.tintaETF)?' Ținta din Plan este '+procent(date.tintaETF)+'.':''));
  }
  raport.push('## Știri care contează',...await stiriRaport({pozitii,semnale,acum:ms,cheie,peSimbol,cerere}));
  if (blocat) {
    raport.push('## Starea raportului','Cifrele și semnalele detaliate reapar după o analiză completă cu date verificate.');
    return raport.join('\n')+'\n';
  }
  raport.push('## Semnale');
  if (!semnale.length) raport.push('Motorul nu indică poziții de atenție în această ediție.');
  for (const p of semnale) {
    const motive = [...new Set([...(Array.isArray(p.atentie)?p.atentie:[]),p.oportunitate,
      ...(Array.isArray(p.motive)?p.motive:[])].filter(x=>typeof x==='string'&&faraSume(x)).map(curat).filter(Boolean))].slice(0,3);
    raport.push('- **'+p.symbol+': '+curat(p.semnal||'Oportunitate')+'.** '+procent(p.pondere)+' din portofoliu, țintă '+procent(p.tinta)+
      (motive.length?' · '+motive.join(' · '):''));
  }
  const schimbari = (Array.isArray(date.schimbari)?date.schimbari:[]).filter(x=>simbolValid(x?.symbol)&&x.eticheta);
  for (const x of schimbari.slice(0,6)) raport.push('Semnal schimbat la '+x.symbol+' · '+curat(x.eticheta)+'.');

  raport.push('## Mișcarea pozițiilor');
  const miscari = pozitii.filter(p=>dataIso(p.ind?.data)&&p.ind.data<=azi&&Number.isFinite(p.ind.r1z)&&!p.deVerificat);
  const cotatie = miscari.map(p=>p.ind.data).sort().at(-1);
  const comparate = miscari.filter(p=>p.ind.data===cotatie).sort((a,b)=>Math.abs(b.ind.r1z)-Math.abs(a.ind.r1z));
  if (comparate.length) {
    raport.push('Cotații din '+cotatie+' · '+comparate.length+' poziții comparabile. Variația prețului în moneda instrumentului.');
    for (const p of comparate.slice(0,5)) raport.push('- **'+p.symbol+' · '+(p.ind.r1z>0?'+':'')+procent(p.ind.r1z)+'.** Pondere '+procent(p.pondere)+'.');
  } else raport.push('Lipsesc variații cu dată verificabilă în această analiză.');

  raport.push('## Riscul portofoliului');
  for (const [t,p] of sectoare.slice(0,6)) raport.push('- **'+curat(t)+'.** '+procent(p)+
    (!/^ETF/i.test(t)&&Number.isFinite(date.plafonSector)&&p>date.plafonSector?' · peste plafonul de '+procent(date.plafonSector):''));
  for (const p of pozitii.filter(p=>!p.etf&&Number.isFinite(date.plafonPozitie)&&p.pondere>date.plafonPozitie).slice(0,4))
    raport.push('- **'+p.symbol+'.** Pondere '+procent(p.pondere)+' · plafon pe poziție '+procent(date.plafonPozitie)+'.');
  if (!sectoare.length) raport.push('Ponderile sectoarelor nu sunt disponibile.');
  if (Number.isFinite(date.valute?.USD)) raport.push('Expunere estimată pe instrumente în USD · '+procent(date.valute.USD)+'.');

  raport.push('## Planul lunii');
  if (Array.isArray(date.planLunii) && date.planLunii.length) {
    for (const p of date.planLunii.filter(p=>simbolValid(p?.symbol))) raport.push('- **'+p.symbol+'.** '+procent(p.ponderePct)+' din bugetul lunar setat.');
    raport.push('Propunerile presupun verificarea prețului și disponibilului la broker.');
  } else raport.push('Ultima analiză nu are alocări confirmate în planul automat. Deschide Planul lunii pentru situația bugetului.');

  raport.push('## De urmărit');
  const pana = ziBucuresti(new Date(ms+14*ZI));
  const rezultate = pozitii.filter(p=>dataIso(p.rezultate)&&p.rezultate>=azi&&p.rezultate<=pana).sort((a,b)=>a.rezultate.localeCompare(b.rezultate));
  if (rezultate.length) for (const p of rezultate) raport.push('- **'+p.symbol+'.** Rezultate în calendar la '+p.rezultate+' · data se poate modifica.');
  else raport.push('Calendarul disponibil nu listează rezultate în următoarele 14 zile. Acoperirea poate fi incompletă.');
  return raport.join('\n')+'\n';
}
