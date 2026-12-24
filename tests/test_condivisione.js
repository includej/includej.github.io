// Il link condiviso: la descrizione è fatta con le parole della pagina, l'immagine c'è, è della misura giusta e non pesa troppo.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const radice = path.join(__dirname, ".."), SITO = "https://includej.github.io/", PESO = 300 * 1024; // oltre, alcune chat non la mostrano
const testo = h => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// larghezza e altezza di un jpg: stanno nel primo segmento SOF
function misura(b) {
  assert.ok(b[0] === 0xff && b[1] === 0xd8, "non è un jpg");
  for (let i = 2; i < b.length;) {
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
}

for (const [pagina, via, frase] of [["index.html", "", "intro"], ["one-door/index.html", "one-door/", "lede"], ["95-in-100/index.html", "95-in-100/", "lede"]]) {
  const h = fs.readFileSync(path.join(radice, pagina), "utf8");
  const meta = n => (h.match(new RegExp(`<meta (?:name|property)="${n}" content="([^"]*)"`)) || [])[1];
  const parole = testo(h.match(new RegExp(`<p class="${frase}">([^]*?)</p>`))[1]);
  assert.strictEqual(meta("description"), parole, pagina + ": la descrizione non è più la prima frase della pagina");
  assert.strictEqual(meta("og:description"), parole, pagina + ": og:description");
  assert.strictEqual(meta("og:title"), testo(h.match(/<title>(.*?)<\/title>/)[1]), pagina + ": og:title");
  assert.strictEqual(meta("og:url"), SITO + via, pagina + ": og:url");
  assert.ok(h.includes(`<link rel="canonical" href="${SITO + via}">`), pagina + ": canonical");
  const immagine = meta("og:image");
  assert.ok(immagine.startsWith(SITO), pagina + ": l'immagine vuole l'indirizzo intero");
  const b = fs.readFileSync(path.join(radice, immagine.slice(SITO.length)));
  assert.deepStrictEqual(misura(b), [+meta("og:image:width"), +meta("og:image:height")], pagina + ": misure dell'immagine");
  assert.ok(b.length < PESO && meta("og:image:alt"), pagina + ": immagine pesante o senza descrizione");
  assert.ok(!b.includes("Exif") && !b.includes("ns.adobe.com"), pagina + ": l'immagine ha dei metadati");
}
console.log("OK");
