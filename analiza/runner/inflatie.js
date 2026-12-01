// Actualizare independentă a indicatorului public. Singurul fișier citit sau scris este date/inflatie.json.
import { readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { inflatieEurostat } from './sources.js';

const director = new URL('../date/',import.meta.url);
const fisier = new URL('inflatie.json',director);
let veche = null;
try { veche = JSON.parse(await readFile(fisier,'utf8')); }
catch (e) { if (e.code!=='ENOENT' && !(e instanceof SyntaxError)) throw e; }

try {
  const noua = await inflatieEurostat();
  if (Number.isFinite(veche?.an) && /^\d{4}-(0[1-9]|1[0-2])$/.test(veche.luna) &&
      (veche.luna>noua.luna || (veche.luna===noua.luna && veche.an===noua.an && veche.sursa===noua.sursa))) {
    console.log(`Ultima lună disponibilă: ${veche.luna}`);
  } else {
    await mkdir(director,{recursive:true});
    const temporar = new URL('inflatie.json.tmp',director);
    await writeFile(temporar,JSON.stringify({...noua,preluat:new Date().toISOString()},null,2)+'\n');
    await rename(temporar,fisier);
    console.log(`Actualizat IAPC pentru ${noua.luna}`);
  }
} catch (e) {
  console.log('::error::Actualizarea inflației a eșuat. Ultima valoare publicată rămâne disponibilă.');
  throw e;
}
