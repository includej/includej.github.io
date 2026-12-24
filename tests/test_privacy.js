// Privacy: nei file tracciati (tests/ esclusa) niente email vere né indirizzi Tailscale; fuori da docs/ nessun nome riservato, comunque sia scritto; e il README, che su GitHub si legge per primo, non svela la pagina che il sito non nomina.
// I nomi riservati stanno qui solo come impronta sha256, così il test non li rivela.
const assert = require("assert");
const { execSync } = require("child_process");
const { createHash } = require("crypto");
const fs = require("fs");
const path = require("path");

const radice = path.join(__dirname, "..");
const testi = execSync("git ls-files", { cwd: radice, encoding: "utf8" }).split("\n")
  .filter(f => f && !/\.(woff2|png|jpg|jpeg|webp|gif|ico)$/.test(f));
const file = testi.filter(f => !f.startsWith("tests/"));
assert.ok(file.length > 5, "git ls-files: troppo pochi file");

const ammessa = e => e === "noreply@anthropic.com" || /@users\.noreply\.github\.com$/.test(e);
const problemi = [];
for (const f of file) {
  const t = fs.readFileSync(path.join(radice, f), "utf8");
  for (const e of t.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || []) if (!ammessa(e)) problemi.push(`${f}: email ${e}`);
  if (/\b100\.\d+\.\d+\.\d+\b/.test(t)) problemi.push(`${f}: indirizzo Tailscale`);
}
const impronta = t => createHash("sha256").update(t.toLowerCase()).digest("hex");
const RISERVATI = new Set(["8db465bb659746402e645112247705cd6368e9f81fa6638168ce03267c1113f6", "c3c5f449bf6558220fc6787a2b6630fc65b5a4b2de1b2eb63f9326761c289e2b", "e8f5e19cd2bcfbdb5e8596117d1db7e4ccf414d95f367ca0424a9ceef84b7048"]);
const nomi = t => new Set([...t.matchAll(/([a-z0-9]+)(?=([-_ ][a-z0-9]+)?)/gi)].flatMap(([, a, b]) => b ? [a, a + "-" + b.slice(1)] : [a]).map(n => n.toLowerCase())); // una parola, o due unite da trattino, trattino basso o spazio
const riservato = t => [...nomi(t)].some(n => RISERVATI.has(impronta(n)));
assert.ok(!riservato("un-nome qualunque"));
if (/unsaid|sette\.js|sezione nascosta|tasto .?7/i.test(fs.readFileSync(path.join(radice, "README.md"), "utf8"))) problemi.push("README.md: svela la pagina che il sito non nomina (le sue note stanno in js/sette.js)");
for (const f of testi) if (!f.startsWith("docs/") && riservato(fs.readFileSync(path.join(radice, f), "utf8"))) problemi.push(`${f}: nome riservato`);
assert.deepStrictEqual(problemi, [], "privacy:\n" + problemi.join("\n"));
console.log("OK");
