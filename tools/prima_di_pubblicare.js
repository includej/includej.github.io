#!/usr/bin/env node
// Controllo prima di pubblicare: elenca i segnaposto e le frasi in bozza rimasti nelle pagine.
// Esce con 1 se ce n'è almeno uno, con 0 altrimenti. Non fa parte dei test: fallisce finché i testi non sono scritti.
// Uso: node tools/prima_di_pubblicare.js
const fs = require('fs');
const path = require('path');

const { execFileSync } = require('child_process');

const radice = path.join(__dirname, '..');
// le pagine le dice git, così una nuova non resta fuori
const pagine = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.html', ':!docs'], { cwd: radice, encoding: 'utf8' }).trim().split('\n');

// Segnaposto fra parentesi quadre: [city], [title], [... written by dejan], ... Sono ammessi
// [at] (l'email scritta a parole), [ image soon ] (le tessere senza disegno, vedi README) e i campi [date:: ...] delle righe d'esempio in projects.
const QUADRE = /\[(?!at\]|\s*image soon\s*\]|\w+:: )[^\]]+\]/g;
const trovati = [];
for (const pagina of pagine) {
  const segna = (i, cosa) => trovati.push(`${pagina}:${i + 1}: ${cosa}`);
  let inScript = false;
  fs.readFileSync(path.join(radice, pagina), 'utf8').split('\n').forEach((riga, i) => {
    if (/<script\b/.test(riga)) inScript = true;
    if (!inScript) {
      if (pagina === 'index.html') for (const m of riga.matchAll(QUADRE)) segna(i, m[0]); // nelle altre le quadre sono codice d'esempio
      if (/\bdata-[ud]=""/.test(riga)) segna(i, 'data-u / data-d vuoti (email)');
      if (/\bdata-bozza\b/.test(riga)) segna(i, 'frasi in bozza da approvare (poi togli data-bozza)');
      if (/name \[at\] domain/.test(riga)) segna(i, 'testo senza JS «name [at] domain»');
    }
    if (/<\/script>/.test(riga)) inScript = false;
  });
}

if (!trovati.length) {
  console.log('nessun segnaposto: si può pubblicare (con il tuo OK esplicito)');
  process.exit(0);
}
console.log(trovati.length + ' segnaposto:');
for (const t of trovati) console.log('  ' + t);
process.exit(1);
