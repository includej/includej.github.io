// Gli indirizzi: ogni collegamento interno porta a qualcosa che c'è, la mappa per i motori di ricerca elenca le pagine vere e la 404 funziona da qualunque cartella.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const radice = path.join(__dirname, ".."), SITO = "https://includej.github.io/", PAGINE = ["index.html", "one-door/index.html", "95-in-100/index.html", "404.html"];
const leggi = f => fs.readFileSync(path.join(radice, f), "utf8");
const canonico = h => (h.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];

for (const pagina of PAGINE) for (const [, via] of leggi(pagina).matchAll(/\s(?:href|src)="([^"]+)"/g)) {
  if (/^(https?|mailto):/.test(via)) continue;
  const u = new URL(via, SITO + pagina), file = u.pathname.slice(1).replace(/(^|\/)$/, "$1index.html");
  assert.ok(fs.existsSync(path.join(radice, file)), `${pagina}: ${via} non c'è`);
  if (u.hash) assert.ok(leggi(file).includes(`id="${u.hash.slice(1)}"`), `${pagina}: ${via} non porta a niente`);
}

// la mappa: tutte le pagine da trovare e nient'altro
const mappa = [...leggi("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.deepStrictEqual(mappa, PAGINE.map(p => canonico(leggi(p))).filter(Boolean), "sitemap.xml non elenca le pagine del sito");
const robot = leggi("robots.txt");
assert.ok(robot.includes(`Sitemap: ${SITO}sitemap.xml`) && !/^Disallow: *\S/m.test(robot), "robots.txt non indica la mappa o chiude qualcosa");

// la 404 risponde a indirizzi di ogni profondità: con percorsi relativi resterebbe senza stile
const persa = leggi("404.html"), regola = h => h.match(/Content-Security-Policy" content="([^"]+)"/)[1];
for (const [, via] of persa.matchAll(/\s(?:href|src)="([^"]+)"/g)) assert.ok(/^(\/|#)/.test(via), "404.html: percorso relativo " + via);
assert.ok(persa.includes('<meta name="robots" content="noindex">') && !canonico(persa), "404.html non va trovata cercando");
assert.strictEqual(regola(persa), regola(leggi("index.html")), "404.html: la regola di sicurezza non è quella del sito");

// chi cerca il sito non deve leggere nel riassunto le frasi che si trovano solo da dentro
assert.ok(/<section id="unsaid"[^>]* data-nosnippet[ >]/.test(leggi("index.html")), "la pagina 7 può finire nei riassunti delle ricerche");
console.log("OK");
