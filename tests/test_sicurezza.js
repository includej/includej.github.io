// La regola di sicurezza: è la stessa in ogni pagina, senza eccezioni per codice o stili scritti dentro, e il codice la rispetta.
const assert = require("assert");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const radice = path.join(__dirname, ".."), leggi = f => fs.readFileSync(path.join(radice, f), "utf8");
const file = (...quali) => execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", ...quali], { cwd: radice, encoding: "utf8" }).trim().split("\n");
const REGOLA = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types ";

for (const pagina of file("*.html", ":!docs")) {
  const h = leggi(pagina), regola = h.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)[1];
  assert.ok(regola.startsWith(REGOLA) && ["'none'", "pagina"].includes(regola.slice(REGOLA.length)), pagina + ": " + regola);
  // la regola vale solo per quello che viene dopo: prima ci può stare solo il charset
  assert.ok(!/<(script|link|style|title)\b/.test(h.slice(0, h.indexOf("Content-Security-Policy"))), pagina + ": la regola arriva tardi");
  assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>|<style\b|\sstyle="|\son[a-z]+="/.test(h), pagina + ": codice o stile scritto nella pagina, che la regola blocca");
  for (const [a, via] of h.matchAll(/<a\b[^>]*href="(\w+:[^"]*)"[^>]*>/g)) if (!via.startsWith("mailto:"))
    assert.ok(via.startsWith("https://") && a.includes('target="_blank"') && a.includes('rel="noopener"'), pagina + ": " + a);
}

// HTML costruito da una scritta: solo passando da H.createHTML, e solo dove la regola della pagina ha «pagina»
for (const f of file("js")) {
  const s = leggi(f);
  assert.ok(!/outerHTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function|DOMParser|createContextualFragment|srcdoc|set(Timeout|Interval)\(\s*["'`]/.test(s), f + ": un modo di eseguire testo come codice");
  for (const [, dopo] of s.matchAll(/innerHTML\s*=\s*(.{13})/g)) assert.strictEqual(dopo, "H.createHTML(", f + ": innerHTML senza passare da H.createHTML");
}
console.log("OK");
