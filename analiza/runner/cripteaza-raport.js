// © 2026 Constantin Enache. Toate drepturile rezervate. Fără licență: vezi LICENSE.
// Criptează raportul de dimineață cu cheia publică a telefonului.
// Folosire (de către taskul programat): node runner/cripteaza-raport.js /tmp/raport.md
// Scrie rapoarte/ultimul.enc și rapoarte/AAAA-LL-ZZ.enc. Fișierul .md în clar NU intră în repo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cripteazaPentruTelefon } from './seif.js';
import { ziBucuresti } from './engine.js';
const radacina = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , sursa] = process.argv;
if (!sursa) { console.error('Folosire: node runner/cripteaza-raport.js <raport.md>'); process.exit(2); }
const pem = fs.readFileSync(path.join(radacina, 'date', 'cheie-publica.pem'), 'utf8');
const text = fs.readFileSync(sursa, 'utf8');
if (!text.trim()) { console.error('Raportul este gol. Ediția precedentă a fost păstrată.'); process.exit(2); }
const out = await cripteazaPentruTelefon(pem, text);
fs.mkdirSync(path.join(radacina, 'rapoarte'), { recursive: true });
const azi = ziBucuresti();
for (const f of [`${azi}.enc`, 'ultimul.enc']) {
  const tinta = path.join(radacina, 'rapoarte', f), temporar = `${tinta}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temporar, out);
    fs.renameSync(temporar, tinta);
  } finally { fs.rmSync(temporar, { force: true }); }
}
console.log(`Raport criptat: rapoarte/ultimul.enc, rapoarte/${azi}.enc (${text.length} caractere)`);
