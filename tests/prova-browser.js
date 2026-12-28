// Prova nel browser (playwright-core):
// PLAYWRIGHT=<percorso> CHROME=/usr/bin/google-chrome node tests/prova-browser.js http://127.0.0.1:8000
// Una funzione async per area; ogni task aggiunge la sua e la chiama in fondo a main().
const { chromium } = require(process.env.PLAYWRIGHT);
const base = process.argv[2] || "http://127.0.0.1:8000";
const falli = [];
const ok = (c, msg) => { if (!c) falli.push(msg); };

// La data che vede il sito, ferma a quella che serve. Solo la data: timer e fotogrammi restano quelli veri (l'orologio finto di Playwright li imita, li rallenta con il computer carico, e nasconde gli errori che ci nascono dentro).
const fissa = (c, quando) => c.addInitScript(q => { const V = Date, D = function (...a) { return new.target ? Reflect.construct(V, a.length ? a : [q], new.target) : new V(q).toString(); }; D.prototype = V.prototype; Object.assign(D, { now: () => q, parse: V.parse, UTC: V.UTC }); window.Date = D; }, new Date(quando).getTime());

const visibili = () => [...document.querySelectorAll("main>section")]
  .filter(s => getComputedStyle(s).display !== "none").map(s => s.id);
const voceAttiva = () => { const a = document.querySelector(".barra a.on"); return a && a.getAttribute("href").slice(1); };
const sezione = () => "#" + document.querySelector("main>section.attiva").id;
const fuoco = () => {
  const e = document.activeElement;
  const s = e && e.closest("main>section");
  return { tag: e && e.tagName, href: e && e.getAttribute("href"), sezione: s && s.id, inBarra: !!(e && e.closest(".barra")) };
};

// Navigazione: sezioni, barra e tastiera.
async function navigazione(b) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));
  await p.goto(base + "/");
  let v = await p.evaluate(visibili);
  ok(v.length === 1 && v[0] === "home", `apertura: visibili ${JSON.stringify(v)}`);
  ok(await p.evaluate(voceAttiva) === "home", "apertura: .barra .on non è home");

  await p.keyboard.press("Tab");
  ok((await p.evaluate(sezione)) === "#whoami", "Tab: sezione non #whoami");
  ok((await p.title()) === "includej · /whoami", `Tab: titolo "${await p.title()}"`);
  v = await p.evaluate(visibili);
  ok(v.length === 1 && v[0] === "whoami", `Tab: visibili ${JSON.stringify(v)}`);

  // «enter» in barra: compare solo girando con Tab, sparisce entrando nella sezione o usando il mouse
  const indizio = () => p.evaluate(() => { const e = document.querySelector(".barra .invio"), r = e.getBoundingClientRect(); return !!r.width && r.right < document.querySelector(".barra .neve").getBoundingClientRect().left; });
  ok(await indizio(), "Tab: non dice come entrare nella sezione");
  await p.keyboard.press("Enter");
  ok((await p.evaluate(fuoco)).sezione === "whoami" && !(await indizio()), "Invio: non entra, o l'indizio resta");
  await p.keyboard.press("Escape");
  await p.keyboard.press("Tab");
  ok(await indizio(), "Tab dopo Esc: l'indizio non torna");
  await p.mouse.click(640, 400);
  ok(!(await indizio()), "clic: l'indizio resta");

  await p.keyboard.press("8");
  ok((await p.evaluate(sezione)) === "#projects", "8: apre qualcosa che non c'è");
  await p.keyboard.press("6");
  ok((await p.evaluate(sezione)) === "#library", "6: sezione non #library");
  ok(!(await indizio()), "cifra: l'indizio compare senza Tab");
  ok(await p.evaluate(voceAttiva) === "library", "6: voce attiva non library");

  await p.keyboard.press("ArrowDown");
  let f = await p.evaluate(fuoco);
  ok(f.sezione === "library" && (!!f.href || f.tag === "BUTTON"), `ArrowDown: fuoco ${JSON.stringify(f)}`);

  await p.evaluate(() => { window.__prima = document.activeElement; });
  await p.keyboard.press("Tab");
  f = await p.evaluate(fuoco);
  ok(await p.evaluate(() => document.activeElement !== window.__prima), "Tab in contenuto: il fuoco non si è mosso");
  ok(f.inBarra || f.sezione === "library", `Tab in contenuto: fuoco finito altrove ${JSON.stringify(f)}`);
  ok((await p.evaluate(sezione)) === "#library", "Tab in contenuto: l'hash è cambiato");

  await p.keyboard.press("Escape");
  f = await p.evaluate(fuoco);
  ok(f.inBarra && await p.evaluate(() => document.activeElement.classList.contains("on")), `Escape: fuoco ${JSON.stringify(f)}`);

  // Attivare «skip to content» porta al modo contenuto senza cambiare sezione.
  // (Non prova che si arrivi al link con Tab: in modo barra Tab cambia sezione, è voluto.)
  await p.goto(base + "/#whoami");
  await p.focus("a.salta");
  await p.keyboard.press("Enter");
  f = await p.evaluate(fuoco);
  ok(f.sezione === "whoami", `skip: fuoco ${JSON.stringify(f)}`);
  ok((await p.evaluate(sezione)) === "#whoami", "skip: hash cambiato");
  await p.keyboard.press("Escape");
  ok((await p.evaluate(fuoco)).inBarra, "skip: Escape non torna alla barra");

  // hash sconosciuto e «indietro»
  const arriva = id => p.waitForFunction(i => document.querySelector("main>section.attiva").id === i, id, { timeout: 2000 }).catch(() => {});
  await p.goto(base + "/#library");
  await p.goto(base + "/#foo");
  await arriva("home"); // hashchange e popstate arrivano dopo goto e goBack
  v = await p.evaluate(visibili);
  ok(v.length === 1 && v[0] === "home", `#foo: visibili ${JSON.stringify(v)}`);
  await p.goto(base + "/#library");
  await arriva("library");
  await p.keyboard.press("2");
  await p.goBack();
  await arriva("library");
  v = await p.evaluate(visibili);
  ok(v.length === 1 && v[0] === "library", `indietro: visibili ${JSON.stringify(v)}`);

  // Shift+Tab in modo barra: da home torna indietro a library (giro completo)
  await p.goto(base + "/#home");
  await p.keyboard.press("Shift+Tab");
  ok((await p.evaluate(sezione)) === "#library", "Shift+Tab da home: non va a #library");

  // una cifra in modo contenuto salta comunque di sezione
  await p.keyboard.press("ArrowDown");
  ok((await p.evaluate(fuoco)).sezione === "library", "cifra: ArrowDown non porta nel contenuto");
  await p.keyboard.press("3");
  ok((await p.evaluate(sezione)) === "#people", "cifra in contenuto: non salta a #people");

  // Alt+2: con un modificatore non cambia sezione
  await p.keyboard.press("Alt+2");
  ok((await p.evaluate(sezione)) === "#people", "Alt+2: ha cambiato sezione");

  ok(err.length === 0, `pageerror: ${err.join("; ")}`);
  await c.close();
}

// I quadri della home: dipinti su una tela, sempre dentro la colonna del sito; si muovono solo se li si guarda.
const spiaTela = p => p.addInitScript(() => { // conta i disegni e tiene leggibile la tela
  window.disegni = 0; const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, a) { return o.call(this, t, t === "webgl2" ? { ...a, preserveDrawingBuffer: true } : a); };
  for (const f of ["drawArrays", "drawArraysInstanced"]) { const d = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { window.disegni++; return d.apply(this, a); }; } });
// Quanto si aspetta al massimo che un disegno sia pronto. Con la grafica emulata e la macchina carica uno fine può volere otto secondi: il limite è largo, tanto chi arriva prima non lo consuma.
const ATTESA = 30000;
// Quieta davvero: mezzo secondo e venti fotogrammi di fila senza un disegno. Il tempo da solo inganna: con la grafica emulata un fotogramma può durare mezzo secondo, e a metà di un'animazione sembrerebbe già tutto fermo.
const quieta = p => p.evaluate(attesa => new Promise(r => { let prima = 0, giri = 0, da = performance.now(); const fine = da + attesa, guarda = () => { const ora = performance.now(); if (!window.disegni || window.disegni !== prima) { prima = window.disegni; giri = 0; da = ora; } if (++giri > 20 && ora - da >= 500) r(true); else if (ora > fine) r(false); else requestAnimationFrame(guarda); }; guarda(); }), ATTESA);
// Posato: la pagina ha deciso di disegnare, e il disegno è arrivato fin sullo schermo. Otto fotogrammi, perché a macchina carica un tempo fisso non basta e si fotograferebbe quello di prima.
const posa = p => p.evaluate(() => new Promise(r => { let n = 8; const g = () => n-- ? requestAnimationFrame(g) : setTimeout(r, 150); g(); }));
// dove cominciano e finiscono le lettere accese a destra della colonna dei nomi
const bordi = p => p.evaluate(() => { const c = document.querySelector("#home .tela"), T = c.getBoundingClientRect(), d = document.createElement("canvas"); d.width = c.width; d.height = c.height; const x = d.getContext("2d"); x.drawImage(c, 0, 0);
  const D = x.getImageData(0, 0, d.width, d.height).data, k = T.width / c.width, da = document.querySelector("#home .colonna").getBoundingClientRect().right, col = new Uint32Array(c.width); let n = 0;
  for (let j = 0; j < c.height; j++) for (let i = Math.ceil((da - T.left) / k); i < c.width; i++) { const o = (j * c.width + i) * 4; if (D[o + 3] > 40 && D[o] + D[o + 1] + D[o + 2] > 90) { col[i]++; n++; } }
  const s = col.findIndex(v => v > 1), e = col.findLastIndex(v => v > 1); return { n, sx: Math.round(T.left + s * k), dx: Math.round(T.left + (e + 1) * k), linea: Math.round(document.querySelector("header").getBoundingClientRect().right) }; });
// quanta luce resta nell'ultima fetta del quadro, rispetto a poco più su: 1 è un taglio netto
const coda = p => p.evaluate(() => { const c = document.querySelector("#home .tela"), T = c.getBoundingClientRect(), P = document.querySelector("#home .palco").getBoundingClientRect(), k = T.width / c.width, d = document.createElement("canvas"); d.width = P.width / k; d.height = P.height / k; const x = d.getContext("2d"); x.drawImage(c, (T.left - P.left) / k, (T.top - P.top) / k);
  const D = x.getImageData(0, 0, d.width, d.height).data, righe = Array.from({ length: d.height }, (_, j) => { let s = 0; for (let i = 0; i < d.width; i++) { const o = (j * d.width + i) * 4, l = (D[o] + D[o + 1] + D[o + 2]) * D[o + 3] / 255; if (l > 40) s += l; } return s; });
  const su = righe.findIndex(v => v > 200), giu = righe.findLastIndex(v => v > 200), h = giu - su, media = (da, a) => { const q = righe.slice(Math.round(giu - h * a), Math.round(giu - h * da) + 1); return q.reduce((s, v) => s + v, 0) / q.length; }; return media(0, .05) / media(.2, .35); });
async function quadri(b) {
  const NOMI = ["whoami", "projects", "people", "tools", "now", "library"];
  const stato = p => p.evaluate(() => { const li = [...document.querySelectorAll("#home .voci li")], f = c => li.findIndex(l => l.classList.contains(c)); return { su: f("su"), ora: f("ora"), palco: document.querySelector("#home .palco").getAttribute("href"), semplice: document.querySelector("#home").matches(".semplice") }; });
  // con il movimento ridotto il cambio è immediato: qui si guardano tutti e sei i quadri, alla loro misura
  let c = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message)); await spiaTela(p);
  await p.goto(base + "/");
  ok(!(await stato(p)).semplice, "quadri: qui WebGL2 c'è, ma la home è quella semplice");
  for (const [i, n] of NOMI.entries()) {
    await p.hover(`#home .voci a[href="#${n}"]`); await p.waitForTimeout(300);
    const s = await stato(p), q = await bordi(p);
    ok(s.su === i && s.ora === i && s.palco === "#" + n, `quadri, ${n}: ${JSON.stringify(s)}`);
    ok(q.n > 3000 && q.dx <= q.linea + 1 && q.dx >= q.linea - 3, `quadri, ${n}: non finisce sulla linea di 2026© ${JSON.stringify(q)}`);
    if (["whoami", "projects", "people", "library"].includes(n)) { const f = await coda(p); ok(f < .4, `quadri, ${n}: in basso è tagliato invece di sfumare (${f.toFixed(2)})`); } // gli altri due finiscono da soli
  }
  ok(await quieta(p), "quadri, movimento ridotto: non si ferma"); ok(!err.length, "quadri: " + err.join("; ")); await c.close();
  // con il movimento: il quadro arriva, resta quando il mouse se ne va, e fermi vuol dire zero disegni
  c = await b.newContext({ viewport: { width: 1280, height: 720 } }); p = await c.newPage(); err = [];
  p.on("pageerror", e => err.push(e.message)); await spiaTela(p);
  await p.goto(base + "/"); ok(await quieta(p), "quadri: all'apertura non si ferma");
  await p.hover('#home .voci a[href="#people"]'); await p.waitForTimeout(250); const n0 = await p.evaluate(() => disegni); await p.waitForTimeout(400);
  ok(await p.evaluate(() => disegni) > n0, "quadri: passando su people non si muove niente");
  await p.mouse.move(600, 4); ok(await quieta(p), "quadri: via il mouse, non si ferma");
  const n1 = await p.evaluate(() => disegni); await p.waitForTimeout(900); let s = await stato(p);
  ok(await p.evaluate(() => disegni) === n1, "quadri: riparte da solo"); ok(s.su === -1 && s.ora === 2, `quadri: via il mouse, people non resta ${JSON.stringify(s)}`);
  await p.click("#home .palco"); ok(await p.evaluate(sezione) === "#people", "quadri: il clic sul quadro non apre people");
  ok(!err.length, "quadri: " + err.join("; ")); await c.close();
  // i quadri si scaricano solo quando si apre la home
  c = await b.newContext({ viewport: { width: 1280, height: 720 } }); p = await c.newPage(); let presi = 0; p.on("request", r => { if (r.url().includes("/img/home/")) presi++; });
  await p.goto(base + "/#tools"); await p.waitForTimeout(500); ok(!presi, `quadri: aprendo tools se ne scaricano ${presi}`);
  await p.keyboard.press("0"); await p.waitForFunction(() => document.querySelector("#home").matches(".viva"), null, { timeout: 15000 }).catch(() => {});
  ok(presi === 7 && await p.evaluate(() => document.querySelector("#home").matches(".viva")), `quadri: arrivando in home da tools, ${presi} immagini`); await c.close();
  // senza scheda video, o se le immagini non arrivano: un indice semplice, che si legge e funziona
  for (const caso of ["senza WebGL2", "senza immagini"]) {
    c = await b.newContext({ viewport: { width: 1280, height: 720 } }); p = await c.newPage();
    if (caso === "senza WebGL2") await p.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl2" ? null : o.call(this, t, ...a); }; }); else await p.route("**/img/home/**", r => r.abort());
    await p.goto(base + "/");
    const q = await p.evaluate(() => ({ semplice: document.querySelector("#home").matches(".semplice"), nomi: [...document.querySelectorAll("#home .voci b")].filter(e => e.getClientRects().length && getComputedStyle(e).color !== "rgba(0, 0, 0, 0)").length, note: [...document.querySelectorAll("#home .nota")].filter(e => e.getClientRects().length && getComputedStyle(e).opacity === "1").length }));
    ok(q.semplice && q.nomi === 6 && q.note === 6, `quadri, ${caso}: ${JSON.stringify(q)}`);
    await p.click('#home .voci a[href="#projects"]'); ok(await p.evaluate(sezione) === "#projects", `quadri, ${caso}: il clic non apre projects`); await c.close();
  }
}

// Al tocco: il primo mostra il libro, il secondo apre il link; il libro dei consigli si apre da solo.
async function tocco(b) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage();
  await p.goto(base + "/#library");
  const stretti = await p.evaluate(() => [...document.querySelectorAll(".mensola .dorso")].map(d => d.offsetWidth).filter(w => w && w < 24));
  ok(!stretti.length, `telefono: dorsi troppo stretti da toccare ${stretti}`);
  await p.evaluate(() => { window.aperti = []; addEventListener("click", e => { const a = e.target.closest(".dorso"); if (a) { if (!e.defaultPrevented) aperti.push(a.textContent); e.preventDefault(); } }); });
  const d = ".mensola li:nth-child(10) .dorso";
  await p.tap(d);
  const uno = await p.evaluate(() => [document.querySelector(".vista b")?.textContent, aperti.length].join());
  await p.waitForTimeout(400);
  await p.tap(d);
  const due = await p.evaluate(() => aperti.join());
  ok(uno === "Martin Eden,0" && due === "Martin Eden", `library al tocco: ${uno} / ${due}`);
  ok(await p.evaluate(() => new Set([...document.querySelectorAll(".mensola a.dorso")].map(l => { const r = l.getBoundingClientRect(); return Math.round(r.bottom); })).size === 2), "library al tocco: undici libri non su due ripiani");
  await p.waitForTimeout(1200);
  await p.tap("#c-titolo");
  await p.keyboard.type("Dune");
  ok(await p.evaluate(() => !document.querySelector(".chiuso") && document.querySelector("#c-titolo").value === "Dune" && document.querySelector("#c-perche").getClientRects().length === 1), "library al tocco: il libro dei consigli non si apre");
  await c.close();
}

async function libreria(b) {
  // si prepara mentre si guarda altro: arrivandoci non carica più niente. Chi arriva prima non vede le frasi senza i libri: affiorano insieme
  { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(); await p.addInitScript(() => { window.fogli = 0; window.stampe = 0; const P = WebGL2RenderingContext.prototype, f = P.texImage2D, d = P.drawArrays; P.texImage2D = function (...a) { if (this.canvas.closest(".scaffale")) fogli++; return f.apply(this, a); }; P.drawArrays = function (...a) { if (this.canvas.closest(".scaffale")) stampe++; return d.apply(this, a); }; });
    await p.goto(base + "/#now"); await p.evaluate(() => vai("whoami")); ok(await p.waitForFunction(() => stampe > 0, null, { timeout: ATTESA }).then(() => true, () => false), "library: non si prepara mentre si guarda altro"); const presi = []; p.on("request", r => { if (/libri|tela|copertina/.test(r.url())) presi.push(r.url()); });
    const prima = await p.evaluate(() => { stampe = 0; return fogli; }); await p.evaluate(() => vai("library")); await p.waitForFunction(() => stampe > 0, null, { timeout: ATTESA }).catch(() => {}); const dopo = await p.evaluate(() => fogli); ok(prima >= 5 && dopo === prima && !presi.length, `library: arrivandoci carica ancora (${prima}, ${dopo}, ${presi.length})`); await c.close();
    const c2 = await b.newContext({ viewport: { width: 1440, height: 900 } }), q = await c2.newPage(); let via; const ferme = new Promise(r => { via = r; }); await q.route(/img\/libri/, async r => { await ferme; await r.continue().catch(() => {}); }); await q.goto(base + "/#now"); await q.evaluate(() => vai("library")); await q.waitForTimeout(400); const vede = () => q.evaluate(() => +getComputedStyle(document.querySelector(".scaffale")).opacity);
    await q.setViewportSize({ width: 1366, height: 650 }); const scorre = await q.evaluate(() => document.documentElement.scrollHeight - innerHeight); ok(scorre <= 0, `library: prima che ci siano i libri si scorre di ${scorre}px`); const vuota = await vede(); via(); ok(vuota === 0 && await q.waitForFunction(() => +getComputedStyle(document.querySelector(".scaffale")).opacity === 1, null, { timeout: ATTESA }).then(() => true, () => false), `library: le frasi arrivano prima dei libri (${vuota})`); await c2.close(); }
  // lo scaffale scritto in lettere: quello che si guarda si gira e gli altri gli fanno posto; il libro dei consigli si tira fuori, si scrive, apre la posta e torna sullo scaffale. Fermo quando non lo si guarda
  const conta = () => { window.disegni = 0; const f = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { if (this.canvas.closest(".scaffale")) window.disegni++; return f.apply(this, a); }; window.lettere = []; HTMLAnchorElement.prototype.click = function () { lettere.push(this.href); }; };
  const quieto = async p => { await p.waitForTimeout(150); await p.waitForFunction(() => document.querySelector(".apre") && !document.getAnimations().some(a => a.effect.target && a.effect.target.closest("#library")), null, { timeout: 9000 }).catch(() => {}); }; // il libro ha finito di aprirsi
  const prova = async (width, height, reducedMotion) => {
    const tel = width < 900, c = await b.newContext({ viewport: { width, height }, reducedMotion }), p = await c.newPage(), err = [], dove = `${width}x${height} ${reducedMotion}`;
    p.on("pageerror", e => err.push(e.message)); await p.addInitScript(conta); await p.goto(base + "/#library"); await p.waitForFunction(() => window.disegni > 0, null, { timeout: ATTESA }).catch(() => {}); ok(await quieta(p), `scaffale (${dove}): da fermo continua a disegnare`);
    const m = await p.evaluate(() => { const r = e => e.getBoundingClientRect(), h = r(document.querySelector("header")), D = [...document.querySelectorAll(".mensola a.dorso")], v = document.querySelector(".dorso.vuoto"); return { nomi: D.map(a => a.textContent + "|" + a.getAttribute("aria-label") + "|" + a.target), dentro: [...D, document.querySelector(".scaffale canvas")].every(e => r(e).left >= h.left - 1 && r(e).right <= h.right + 1), liberi: D.every((a, i) => D.every((b, j) => i === j || r(a).right <= r(b).left + 1 || r(b).right <= r(a).left + 1 || r(a).bottom <= r(b).top || r(b).bottom <= r(a).top)), elenco: document.querySelector(".libri").getClientRects().length, largo: document.documentElement.scrollWidth <= innerWidth, alto: document.documentElement.scrollHeight - innerHeight, verde: !!v.getClientRects().length, titolo: getComputedStyle(document.querySelector("#t-library"), "::before").content }; });
    ok(m.nomi.length === 11 && m.nomi.every(d => d.endsWith("|_blank")) && m.nomi[0].startsWith("Letters to a Young Poet|Letters to a Young Poet, Rainer Maria Rilke|") && m.dentro && m.liberi && !m.elenco && m.largo && (tel || m.alto <= 0) && m.verde === !tel && m.titolo === "none", `scaffale (${dove}): ${JSON.stringify(m)}`);
    // passando da un libro all'altro, titolo, autore e la frase sua; il punto sotto il mouse resta sul libro che si guarda
    for (const n of [1, 5, 11]) {
      await p.hover(`.mensola li:nth-child(${n}) .dorso`); await p.waitForTimeout(60);
      const v = await p.evaluate(n => { const e = document.querySelector(`.mensola li:nth-child(${n}) .dorso`), t = document.querySelector(".vista"), r = t.getBoundingClientRect(), h = document.querySelector("header").getBoundingClientRect(); return { detto: [...t.querySelectorAll("b, span")].map(x => x.textContent).join(", "), eti: e.getAttribute("aria-label"), acceso: e.matches(".scelto"), frase: !!t.querySelector("i"), sue: [...document.querySelectorAll(".sussurri .sua")].every(i => i.dataset.libro === e.textContent) && document.querySelectorAll(".sussurri .sua").length > 0, dentro: r.left >= h.left - 1 && r.right <= h.right + 1 && r.top >= e.getBoundingClientRect().bottom - 1 }; }, n);
      ok(v.detto === v.eti && v.acceso && v.frase && v.sue && v.dentro, `scaffale, libro ${n} (${dove}): ${JSON.stringify(v)}`);
    }
    ok(await p.evaluate(() => { const L = new Set([...document.querySelectorAll(".mensola a.dorso")].map(a => a.textContent)); return [...document.querySelectorAll(".citazioni li[data-libro]")].every(li => L.has(li.dataset.libro)); }), `scaffale (${dove}): una frase non ha il suo libro`);
    if (!tel) {
      const q = await p.evaluate(() => { const s = document.querySelector(".sussurri").getBoundingClientRect(), i = [...document.querySelectorAll(".sussurri p:nth-child(2) i")].map(e => e.getBoundingClientRect()).find(r => r.left > s.left + 200); return [i.left + 20, i.top + 12]; }); await p.mouse.move(...q); await p.waitForTimeout(150);
      const a = await p.evaluate(() => document.querySelectorAll(".sussurri .accesa").length); ok(a > 0 && a < 14, `muro di frasi (${dove}): vicino al mouse ${a}`);
      await p.waitForTimeout(200); ok(await p.evaluate(() => !document.querySelector(".scelto") && !document.querySelector(".vista").childElementCount) && await quieta(p), `scaffale (${dove}): uscendo resta aperto o si muove`);
      // da tastiera, e il libro dei consigli: si apre con Invio, Esc lo rimette a posto con quello che c'era scritto
      await p.focus(".mensola li:nth-child(11) .dorso"); await p.keyboard.press("Tab"); ok(await p.evaluate(() => document.activeElement.matches(".dorso.vuoto.scelto") && document.querySelector(".vista b").textContent === "leave me a book"), `scaffale (${dove}): Tab non arriva al libro dei consigli`);
      ok(await p.evaluate(() => getComputedStyle(document.querySelector("#c-titolo")).visibility === "hidden"), `consiglia (${dove}): si vede prima di aprirlo`); await p.keyboard.press("Enter"); await p.waitForTimeout(80); await p.keyboard.type("6"); await quieto(p);
      const o = await p.evaluate(() => { const r = document.querySelector(".aperto").getBoundingClientRect(), h = document.querySelector("header").getBoundingClientRect(), k = document.querySelector(".consiglia button").getBoundingClientRect(); return { dentro: r.left >= h.left && r.right <= h.right && r.bottom < document.querySelector(".barra").getBoundingClientRect().top, sopra: document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2)?.tagName, titolo: document.querySelector("#c-titolo").value, chiuso: document.querySelector(".consiglia").matches(".chiuso") }; }); ok(o.dentro && o.sopra === "BUTTON" && o.titolo === "6" && !o.chiuso, `consiglia (${dove}): aperto ${JSON.stringify(o)}`);
      await p.keyboard.press("Escape"); await p.waitForFunction(() => !document.querySelector(".apre") && document.activeElement.matches(".dorso.vuoto"), null, { timeout: 9000 }).catch(() => {}); const e = await p.evaluate(() => [document.activeElement.className, document.querySelector("#c-titolo").value, document.querySelector("section.attiva").id, document.querySelector("#library").className].join("|")); ok(e === "dorso vuoto scelto|6|library|attiva viva", `consiglia (${dove}): Esc non lo rimette a posto: ${e}`);
      await p.evaluate(() => { document.querySelector("#c-titolo").value = ""; }); await p.click(".dorso.vuoto"); await quieto(p);
    } else {
      ok(await p.evaluate(() => !document.querySelector(".sussurri").getClientRects().length), `muro di frasi (${dove}): si vede`); await p.waitForFunction(() => !document.querySelector(".consiglia").matches(".chiuso"), null, { timeout: 6000 }).catch(() => {});
      ok(await p.evaluate(() => !document.querySelector(".chiuso") && document.querySelector(".consiglia h3").getBoundingClientRect().top > document.querySelector(".vista").getBoundingClientRect().bottom - 1), `consiglia (${dove}): non si apre da solo, o copre il titolo`);
    }
    // senza titolo non parte niente; Invio passa al campo dopo; scrivendo i tasti del sito non scattano
    await p.click(".consiglia button"); ok(await p.evaluate(() => lettere.length === 0 && document.activeElement.id === "c-titolo" && document.activeElement.matches(".manca") && !document.querySelector(".tuo")), `consiglia (${dove}): senza titolo parte lo stesso`);
    await p.keyboard.type("1984 * 0"); await p.keyboard.press("Enter"); await p.keyboard.type("Orwell"); await p.keyboard.press("Enter"); ok(await p.evaluate(() => document.activeElement.id) === "c-da", `consiglia (${dove}): Invio non passa al campo dopo`); await p.fill("#c-perche", "riga uno\nriga & due");
    ok(await p.evaluate(() => document.querySelector("section.attiva").id === "library" && !document.querySelector("#cielo-neve")), `consiglia (${dove}): scrivendo scattano i tasti del sito`);
    // non si scrive più della pagina: né a mano né incollando; niente scorre, resta l'inizio del testo e tutto sta dentro
    const scritto = await p.evaluate(() => ["c-titolo", "c-autore", "c-da", "c-perche"].map(i => document.getElementById(i).value));
    for (const id of ["c-titolo", "c-autore", "c-da", "c-perche"]) {
      const lungo = "parole che non finiscono mai ".repeat(27).slice(0, id === "c-perche" ? 790 : id === "c-da" ? 79 : 149); await p.fill("#" + id, id === "c-perche" ? lungo + "\n".repeat(9) : lungo); await p.locator("#" + id).press("End"); await p.keyboard.type(id === "c-perche" ? "\n\n\nfine" : " wwwwwwww");
      const f = await p.evaluate(([id, lungo]) => { const c = document.getElementById(id), r = c.getBoundingClientRect(), l = document.querySelector(innerWidth < 641 ? ".aperto" : ".pagina").getBoundingClientRect(), k = document.querySelector(".consiglia button").getBoundingClientRect(); return { n: c.value.length, inizio: lungo.startsWith(c.value.slice(0, 15)), scorre: c.scrollTop + c.scrollLeft, dentro: r.top >= l.top && r.bottom <= l.bottom + 1 && k.bottom <= document.querySelector(".aperto").getBoundingClientRect().bottom + 1 }; }, [id, lungo]); ok(f.n > 15 && f.inizio && !f.scorre && f.dentro, `consiglia (${dove}): ${id} pieno ${JSON.stringify(f)}`);
    }
    for (const [i, id] of ["c-titolo", "c-autore", "c-da", "c-perche"].entries()) await p.fill("#" + id, scritto[i]);
    await p.click(".consiglia button"); await p.waitForFunction(() => document.querySelector(".chiuso") && !document.querySelector(".apre"), null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(300);
    const l = await p.evaluate(() => ({ n: lettere.length, a: componiMail(document.querySelector("a.mail").dataset.u, document.querySelector("a.mail").dataset.d), u: decodeURIComponent(lettere[0] || ""), t: document.querySelector(".consiglia .esito").textContent, vede: getComputedStyle(document.querySelector(".esito")).visibility, tuo: [...document.querySelectorAll(".dorso.tuo")].map(e => e.textContent + !!e.getClientRects().length).join(), testo: document.querySelector("#c-perche").value, dorsi: document.querySelectorAll(".mensola .dorso").length }));
    ok(l.n === 1 && l.t === "your mail should be open now." && l.vede === "visible" && l.a.length > 5 && l.u === "mailto:" + l.a + "?subject=a book for you: 1984 * 0&body=1984 * 0, Orwell\r\n\r\nriga uno\r\nriga & due" && l.tuo === "1984 * 0true" && l.testo && l.dorsi === 13, `consiglia (${dove}): ${JSON.stringify(l)}`);
    if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/libreria-${width}.png`, fullPage: true });
    // da un'altra sezione e ritorno: chiuso, e lo scaffale si ferma
    await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press("0"); await p.keyboard.press("6"); ok(await p.evaluate(() => document.querySelector("section.attiva").id === "library" && !document.querySelector(".apre")) && await quieta(p), `scaffale (${dove}): tornando non si ferma`); ok(!err.length, `libreria pageerror (${dove}): ${err.join("; ")}`); await c.close();
  };
  // con più libri si vedono i primi undici, e lo scaffale resta nella colonna. Senza WebGL2 c'è l'elenco, e il libro dei consigli sotto
  const pieno = async width => {
    const c = await b.newContext({ viewport: { width, height: 740 } }), p = await c.newPage(); await p.route(base + "/", async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace('<ul class="libri">', '<ul class="libri">' + Array.from({ length: 13 }, (_, i) => `<li class="libro" data-stato="read"><span class="titolo">${["Dune", "One Hundred Years of Solitude", "Zen and the Art of Motorcycle Maintenance"][i % 3]} ${i}</span> <span class="autore">Someone</span></li>`).join("")) }); });
    await p.goto(base + "/#library"); await p.waitForFunction(() => document.querySelector(".mensola .dorso")?.offsetWidth > 0, null, { timeout: 15000 }).catch(() => {}); const m = await p.evaluate(() => { const D = [...document.querySelectorAll(".mensola .dorso:not(.vuoto)")], h = document.querySelector("header").getBoundingClientRect(); return { n: D.length, largo: document.documentElement.scrollWidth <= innerWidth, dentro: D.every(e => { const r = e.getBoundingClientRect(); return r.width > 20 && r.left >= h.left - 1 && r.right <= h.right + 1; }) }; }); ok(m.n === 11 && m.largo && m.dentro, `scaffale pieno a ${width}: ${JSON.stringify(m)}`); await c.close();
  };
  // cambiando idea a metà il libro si gira da dov'è, senza saltare: Esc mentre si apre, il libro mentre si chiude. E mentre torna a posto lo scaffale risponde già.
  // L'orologio delle animazioni lo muove la prova («a»): così vale anche dove i fotogrammi sono pochi
  const ripensa = async () => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(); await p.addInitScript(() => { const s = setTimeout; window.setTimeout = (f, ms, ...a) => ms === 1500 ? 0 : s(f, ms, ...a); }); // con l'orologio fermo il paracadute di library.js non deve scattare
    await p.goto(base + "/#library"); await p.waitForFunction(() => document.querySelector(".dorso.vuoto")?.offsetWidth > 0, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
    const r = await p.evaluate(async () => {
      const $ = s => document.querySelector(s), libro = $(".aperto"), S = $("#library"), F = $(".consiglia"), dorme = ms => new Promise(r => setTimeout(r, ms)), centro = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, esc = () => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      const a = ms => libro.getAnimations({ subtree: true }).forEach(x => { x.currentTime = ms; }), finito = async () => { a(5000); for (let i = 0; i < 400 && libro.getAnimations({ subtree: true }).length; i++) await dorme(20); await dorme(60); };
      const dove = () => { const r = libro.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, salto = fai => { const q = dove(); fai(); const z = dove(); return Math.round(Math.max(...q.map((v, i) => Math.abs(v - z[i])))); }, stato = () => [S.classList.contains("apre"), S.classList.contains("torna"), F.classList.contains("chiuso"), document.activeElement.id || document.activeElement.className].join();
      const out = {}; $(".lascia").click(); const da = dove(); a(270); out.mosso = Math.round(Math.abs(dove()[0] - da[0])); out.salto1 = salto(esc); out.stato1 = stato();
      a(120); out.salto2 = salto(() => $(".dorso.vuoto").click()); out.stato2 = stato(); await finito(); out.aperto = stato();
      esc(); a(300); const altro = $(".mensola li:nth-child(3) .dorso"); out.sotto = document.elementFromPoint(...centro(altro))?.closest(".dorso") === altro; out.salto3 = salto(() => $(".coperta").click()); out.stato3 = stato();
      a(250); out.salto4 = salto(esc); await finito(); out.chiuso = stato(); return out;
    });
    // il mouse su un altro libro mentre il verde torna: si apre, e resta aperto anche se il verde gli passa sopra
    const ferma = ms => p.evaluate(ms => document.querySelector(".aperto").getAnimations({ subtree: true }).forEach(x => { x.pause(); x.currentTime = ms; }), ms), scelto = () => p.evaluate(() => document.querySelector(".scelto")?.textContent + "|" + !!document.querySelector(".torna"));
    await p.click(".lascia"); await quieto(p); await p.keyboard.press("Escape"); await ferma(200); const [x, y] = await p.evaluate(() => { const r = document.querySelector(".mensola li:nth-child(10) .dorso").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.move(x - 12, y); await p.mouse.move(x, y); r.mentre = await scelto();
    r.coperto = false; for (const ms of [300, 400, 500, 600, 700, 800]) { await ferma(ms); await p.mouse.move(x, y + ms / 200); r.coperto ||= await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest(".consiglia"), [x, y]); }
    await p.evaluate(() => document.querySelector(".aperto").getAnimations({ subtree: true }).forEach(x => x.finish())); await p.waitForTimeout(400); r.poi = await scelto();
    ok(r.mosso > 50 && Math.max(r.salto1, r.salto2, r.salto3, r.salto4) <= 2 && r.stato1.startsWith("true,true,true,dorso vuoto") && r.stato2 === "true,false,false,c-titolo" && r.aperto === r.stato2 && r.stato3 === r.stato2 && r.sotto && r.chiuso.startsWith("false,false,true,dorso vuoto") && r.coperto && r.mentre === "Martin Eden|true" && r.poi === "Martin Eden|false", `consiglia, cambiando idea a metà: ${JSON.stringify(r)}`); await c.close();
  };
  const senza = async () => { const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); await p.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl2" ? null : f.call(this, t, ...a); }; }); await p.goto(base + "/#library"); await p.waitForFunction(() => !document.querySelector(".scaffale") && !document.querySelector(".chiuso"), null, { timeout: 8000 }).catch(() => {});
    ok(await p.evaluate(() => !document.querySelector(".scaffale") && document.querySelectorAll(".libri li").length === 11 && document.querySelector(".libri").getClientRects().length > 0 && document.querySelector("#c-titolo").getClientRects().length > 0 && getComputedStyle(document.querySelector("#c-titolo")).visibility === "visible" && !document.querySelector(".chiuso")), "library senza WebGL2: non resta l'elenco con il suo libro"); await c.close(); };
  await Promise.all([(async () => { await prova(1512, 830, "no-preference"); await pieno(1280); await senza(); await ripensa(); })(), (async () => { await prova(360, 640, "no-preference"); await prova(1280, 640, "reduce"); await pieno(360); })()]);
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage();
  const err = [];
  p.on("pageerror", e => err.push(e.message));
  const attesi = [["Letters to a Young Poet, Rainer Maria Rilke", /themarginalian\.org/], ["Wohpe, Salvatore Sanfilippo", /antirez\.com/]];
  for (const width of [1280, 390]) {
    await p.setViewportSize({ width, height: 800 });
    await p.goto(base + "/#home");
    const l = await p.evaluate(() => { const e = document.querySelector("#home .leggo"), r = e.getBoundingClientRect(); return { visibile: !e.hidden && r.height > 0 && r.left >= 0 && r.right <= innerWidth, et: e.querySelector("p").textContent, libri: [...e.querySelectorAll("li a")].map(a => [a.textContent, a.href, a.target, a.rel].join("|")), sc: document.documentElement.scrollWidth <= innerWidth }; });
    ok(l.visibile && l.sc && l.et === "currently reading" && l.libri.length === 2 && attesi.every(([t, u], i) => l.libri[i].startsWith(t + "|") && u.test(l.libri[i]) && l.libri[i].endsWith("|_blank|noopener")), `leggo a ${width}px: ${JSON.stringify(l)}`);
  }
  ok(err.length === 0, `libreria pageerror: ${err.join("; ")}`);
  await c.close();
}

// Neve: asterisco della barra e tasto «*».
async function neve(b) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));
  await p.goto(base + "/#whoami");
  const stato = () => p.evaluate(() => ({ tela: !!document.querySelector("#cielo-neve"), premuto: document.querySelector(".neve").getAttribute("aria-pressed") }));
  const senzaTela = () => p.waitForFunction(() => !document.querySelector("#cielo-neve"), null, { timeout: 4000 }).then(() => true, () => false);
  ok(!(await stato()).tela, "neve: canvas già presente all'apertura");
  await p.click(".neve");
  let s = await stato();
  ok(s.tela && s.premuto === "true", `neve: dopo il clic ${JSON.stringify(s)}`);
  const cv = await p.evaluate(() => { const e = document.querySelector("#cielo-neve"), cs = getComputedStyle(e);
    return { pe: cs.pointerEvents, z: cs.zIndex, bg: getComputedStyle(document.body).backgroundColor, cls: document.body.classList.contains("cielo") }; });
  ok(cv.pe === "none" && cv.z === "-1" && cv.cls && cv.bg === "rgba(0, 0, 0, 0)", `neve: stile canvas ${JSON.stringify(cv)}`);
  // il canvas non blocca i clic sul testo
  const sopra = await p.evaluate(() => { window.scrollTo(0, 0); const a = document.querySelector("header nav a"), r = a.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === a; });
  ok(sopra, "neve: il canvas copre un link della testata");
  // i fiocchi si disegnano davvero
  await p.waitForTimeout(1800);
  const px = await p.evaluate(() => { const e = document.querySelector("#cielo-neve"), d = e.getContext("2d").getImageData(0, 0, e.width, e.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  ok(px > 0, "neve: canvas vuoto, nessun fiocco disegnato");
  await p.evaluate(() => vai("home")); await p.waitForSelector("#home.viva");
  ok(await p.evaluate(() => { const r = document.querySelector("#home .palco").getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).matches(".palco"); }), "neve: copre il quadro");
  await p.keyboard.press("Tab");
  s = await stato();
  ok(s.tela && s.premuto === "true", `neve: Tab ha tolto la neve ${JSON.stringify(s)}`);
  await p.click(".neve");
  ok(await senzaTela(), "neve: secondo clic, il canvas resta oltre 4 s");
  ok((await stato()).premuto === "false", "neve: aria-pressed è ancora true dopo lo stop");
  ok(!(await p.evaluate(() => document.body.classList.contains("cielo"))), "neve: body.cielo resta dopo lo stop");

  // «*» da qualunque punto
  await p.click("header > span");
  await p.keyboard.press("*");
  s = await stato();
  ok(s.tela && s.premuto === "true", `neve: «*» non accende ${JSON.stringify(s)}`);
  await p.keyboard.press("*");
  ok(await senzaTela(), "neve: «*» non spegne");
  // «*» con Ctrl non fa nulla
  await p.keyboard.press("Control+*");
  ok(!(await stato()).tela, "neve: Ctrl+* accende");
  // Invio e Spazio sul tasto = clic del browser
  await p.focus(".neve");
  await p.keyboard.press("Enter");
  s = await stato();
  ok(s.tela && s.premuto === "true", `neve: Invio sul tasto non accende ${JSON.stringify(s)}`);
  ok(await p.evaluate(() => document.activeElement.classList.contains("neve")), "neve: Invio ha spostato il fuoco dal tasto");
  await p.keyboard.press("Space");
  ok(await senzaTela(), "neve: Spazio sul tasto non spegne");
  // «*» scritto in un campo non accende
  await p.evaluate(() => { const i = document.createElement("input"); i.id = "prova-campo"; document.body.append(i); i.focus(); });
  await p.keyboard.press("*");
  ok(!(await stato()).tela, "neve: «*» in un campo accende");
  ok((await p.inputValue("#prova-campo")) === "*", "neve: «*» in un campo non è stato scritto");
  ok(err.length === 0, `neve pageerror: ${err.join("; ")}`);
  await c.close();

  // movimento ridotto: niente canvas
  const r = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const q = await r.newPage();
  await q.goto(base + "/#home");
  await q.click(".neve");
  await q.keyboard.press("*");
  await q.waitForTimeout(300);
  const rr = await q.evaluate(() => ({ tela: !!document.querySelector("#cielo-neve"), premuto: document.querySelector(".neve").getAttribute("aria-pressed") }));
  ok(!rr.tela && rr.premuto === "false", `neve: con movimento ridotto ${JSON.stringify(rr)}`);
  await r.close();
}

// Koi: il clic sul nome lo avvia, Esc lo ferma senza toccare il testo.
// L'indirizzo resta sempre quello del sito; indietro, avanti, ricarica e i link con «#» funzionano.
async function indirizzo(b) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));
  const vedi = async (id, che) => { await p.waitForTimeout(150); const s = await p.evaluate(sezione);
    ok(s === "#" + id && p.url() === base + "/", `indirizzo, ${che}: ${s} su ${p.url()}`); };
  await p.goto(base + "/");
  await vedi("home", "apertura");
  // l'icona della scheda e quella per la schermata Home del telefono esistono davvero
  const icone = await p.evaluate(() => Promise.all([...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map(l => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = l.href; }))));
  ok(icone.join() === "64,180", `icone della scheda: ${icone}`);
  // e hanno i colori del ritratto di whoami: stesso ritaglio, sul fondo del sito
  const scarti = await p.evaluate(async () => {
    const carica = src => new Promise((r, no) => { const i = new Image(); i.onload = () => r(i); i.onerror = no; i.src = src; }), R = await carica("img/home/whoami.webp"), fondo = getComputedStyle(document.documentElement).backgroundColor;
    const punti = f => { const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.fillStyle = fondo; x.fillRect(0, 0, 32, 32); f(x); return x.getImageData(0, 0, 32, 32).data; };
    const vero = punti(x => x.drawImage(R, 100, 0, 600, 600, 0, 0, 32, 32));
    return Promise.all([...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map(async l => { const i = await carica(l.href), d = punti(x => x.drawImage(i, 0, 0, 32, 32)); return Math.round(d.reduce((s, v, k) => s + Math.abs(v - vero[k]), 0) / (32 * 32 * 3) * 10) / 10; }));
  });
  ok(scarti.every(s => s < 12), `icone con colori diversi dal ritratto di whoami: ${scarti}`);
  await p.click('.voci a[href="#tools"]'); await vedi("tools", "clic su un nome");
  await p.click('.barra a[href="#now"]'); await vedi("now", "clic nella barra");
  await p.keyboard.press("6"); await vedi("library", "cifra");
  await p.reload(); await vedi("library", "ricarica");
  await p.goBack(); await vedi("now", "indietro");
  await p.goBack(); await vedi("tools", "indietro due volte");
  await p.goForward(); await vedi("now", "avanti");
  await p.evaluate(() => { location.hash = "#people"; }); await vedi("people", "hash scritto a mano");
  await p.goBack(); await vedi("now", "indietro dopo l'hash");
  await p.click('.barra a[href="#now"]'); await p.goBack(); await vedi("tools", "clic sulla voce già attiva");
  const [nuova] = await Promise.all([c.waitForEvent("page"), p.click('.barra a[href="#library"]', { modifiers: ["Control"] })]);
  await nuova.waitForLoadState(); await nuova.waitForTimeout(150);
  ok(await nuova.evaluate(sezione) === "#library" && nuova.url() === base + "/", `indirizzo, altra scheda: ${nuova.url()}`);
  await vedi("tools", "dopo Ctrl+clic");
  // i link verso altri siti si aprono in una scheda nuova e la pagina resta dov'è
  const fuori = await p.evaluate(() => [...document.querySelectorAll("a[href^=http]")].map(a => [a.href, a.target, a.rel]));
  ok(fuori.length >= 10 && fuori.every(([, t, r]) => t === "_blank" && r === "noopener"), `link esterni: ${JSON.stringify(fuori.filter(x => x[1] !== "_blank" || x[2] !== "noopener"))} su ${fuori.length}`);
  await c.route(u => !u.href.startsWith(base), r => r.fulfill({ contentType: "text/html", body: "ok" })); // niente rete nelle prove
  const [app] = await Promise.all([c.waitForEvent("page"), p.click('.attrezzi a[href*="obsidian"]')]);
  await app.waitForLoadState();
  ok(/obsidian/.test(app.url()), `link esterno: aperto ${app.url()}`);
  await vedi("tools", "dopo un link esterno");
  const d = await c.newPage(); await d.goto(base + "/#whoami"); await d.waitForTimeout(150);
  ok(await d.evaluate(sezione) === "#whoami" && d.url() === base + "/", `indirizzo, link diretto: ${d.url()}`);
  ok(err.length === 0, `indirizzo pageerror: ${err.join("; ")}`);
  await c.close();
}

// Misteri: le mezze frasi e l'8 non nominato.
async function misteri(b) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));
  const una = s => p.evaluate(s => [...document.querySelectorAll(s + " li")].filter(e => e.getClientRects().length).map(e => e.textContent), s);
  await p.goto(base + "/");
  // una mezza frase ogni volta che si guarda un nome: solo quelle scritte in ul.mezze, muta per chi usa un lettore, e la carpa non la tocca
  const mezza = () => p.evaluate(() => { const e = document.querySelector("#home .mezza"); return { t: e.textContent, su: getComputedStyle(e).opacity > .3, muta: e.getAttribute("aria-hidden") === "true", sua: [...document.querySelectorAll(".mezze li")].flatMap(l => [l.textContent, l.dataset.poi]).includes(e.textContent) }; });
  ok(!(await mezza()).t, "mezze: all'apertura parla da sola");
  const dette = [];
  for (const n of ["projects", "now", "people"]) { await mezzaDopo(p, () => p.hover(`.voci a[href="#${n}"]`)); await p.waitForFunction(() => getComputedStyle(document.querySelector("#home .mezza")).opacity > .5, null, { timeout: 5000 }).catch(() => {}); const m = await mezza(); dette.push(m.t); ok(m.su && m.muta && m.sua, `mezze, su ${n}: ${JSON.stringify(m)}`); }
  ok(new Set(dette).size === 3, `mezze: si ripetono ${dette}`);
  await p.mouse.move(600, 4); await p.waitForTimeout(1200); ok((await mezza()).t === dette[2], "mezze: cambia da sola");
  ok(await p.evaluate(() => document.querySelectorAll(".mezze li").length === 30 && [...document.querySelectorAll(".mezze li[data-porta]")].length === 2), "mezze: ne manca qualcuna, o manca la porta");
  await p.click("button.nome");
  await p.waitForSelector("#koi-acqua", { timeout: 2000 }).catch(() => {});
  ok(await p.evaluate(() => !document.querySelector(".mezza .koi-testo, .mezza.koi-testo, .voci b .koi-testo, .voci b.koi-testo") && !!document.querySelector("#home .intro .koi-testo, #home .intro.koi-testo")), "koi: ridisegna la mezza frase o i nomi dipinti, o non tocca l'intro");
  await p.click("button.nome");
  await p.waitForSelector("#koi-acqua", { state: "detached", timeout: 15000 }).catch(() => {});
  await p.keyboard.press("1");
  ok(await p.evaluate(() => document.querySelector("#whoami h2").nextElementSibling.className === "presentazione"), "whoami: non parte dal testo");

  await p.keyboard.press("8"); ok(await p.evaluate(sezione) === "#whoami", "8: apre ancora qualcosa"); // la porta era lì finché le sezioni non sono diventate sette
  await p.keyboard.press("7");
  let q = await una(".pensieri");
  ok(await p.evaluate(sezione) === "#unsaid" && q.length === 1, `7: ${await p.evaluate(sezione)} ${JSON.stringify(q)}`);
  ok(p.url() === base + "/" && !/unsaid/.test(await p.title()), `7: indirizzo o titolo la nominano: ${p.url()} ${await p.title()}`);
  const pensiero = q[0];
  await p.reload();
  q = await una(".pensieri");
  ok(q[0] === pensiero, "7: nella stessa settimana il pensiero è cambiato");
  await fissa(c, "2026-07-06T00:01"); // lunedì
  await p.reload();
  q = await una(".pensieri");
  ok(q.length === 1 && q[0] !== pensiero, "7: il lunedì il pensiero non è cambiato");
  await p.keyboard.press("Tab");
  ok(await p.evaluate(sezione) === "#home", "7: Tab non torna a home");
  await p.keyboard.press("Shift+Tab");
  ok(await p.evaluate(sezione) === "#library", "Tab passa dalla sezione nascosta");
  // dalla barra non si capisce che esiste: né un numero, né una voce accesa; i tasti funzionano lo stesso
  await p.keyboard.press("7");
  const b7 = await p.evaluate(() => ({ testo: document.querySelector(".barra").textContent, on: document.querySelectorAll(".barra .on, .barra [aria-current]").length, link: document.querySelectorAll('a[href="#unsaid"]').length, fuoco: !!document.activeElement.closest(".barra") }));
  ok(!/7|unsaid/.test(b7.testo) && b7.on === 0 && b7.link === 0 && !b7.fuoco, `7: la barra la tradisce ${JSON.stringify(b7)}`);
  await p.keyboard.press("Shift+Tab");
  ok(await p.evaluate(sezione) === "#library", "7: Shift+Tab non torna a library");
  ok(err.length === 0, `misteri pageerror: ${err.join("; ")}`);
  await c.close();

}

// Le casette in fondo a whoami: ogni contatto ha la sua, si accende al passaggio, l'ottava porta alla sezione nascosta.
async function casette(b) {
  const colori = p => p.evaluate(() => { const c = document.querySelector(".molo canvas"), l = document.querySelector('[data-casa="3"]').getBoundingClientRect(), k = c.width / c.getBoundingClientRect().width, r = c.getBoundingClientRect(); // quanto giallo c'è nella casa di github
    const x = l.left - r.left, y = l.top - r.top + 90, d = c.getContext("2d").getImageData(x * k, y * k, l.width * k, (l.height - 90) * k).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 190 && d[i + 2] < 190) n++; return n; });
  // niente attese fisse: con il computer carico il disegno arriva più tardi, e le luci si spengono più piano
  const foto = p => p.evaluate(() => document.querySelector(".molo canvas").toDataURL()), quieta = async p => { let a = await foto(p); for (let i = 0; i < 30; i++) { await p.waitForTimeout(200); const z = await foto(p); if (z === a) return; a = z; } };
  const finche = async (p, f) => { let v = await colori(p); for (let i = 0; i < 60 && !f(v); i++) { await p.waitForTimeout(100); v = await colori(p); } return v; };
  for (const [w, h, reducedMotion] of [[1512, 830, "no-preference"], [1280, 640, "reduce"], [820, 1180, "no-preference"]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion }), p = await c.newPage(), err = [], m = `casette ${w}px: `;
    p.on("pageerror", e => err.push(e.message));
    await p.goto(base + "/#whoami"); await p.waitForTimeout(400); await quieta(p);
    const d = await p.evaluate(() => { const R = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, li = [...document.querySelectorAll(".recapiti li")], testi = [document.querySelector(".molo h3"), ...li].map(R);
      const tocca = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return { voci: li.map(l => [l.querySelector("b").textContent, ...(l.querySelector(".mail") ? [] : [l.children[1].textContent, l.children[1].getAttribute("href")])].join("|")).join(" "), mail: (() => { const a = document.querySelector("a.mail"), { u, d } = a.dataset; return !!u && !!d && a.textContent === componiMail(u, d) && a.getAttribute("href") === "mailto:" + a.textContent; })(), urti: testi.filter((a, i) => testi.some((b, j) => j > i && tocca(a, b))).length,
        largo: document.documentElement.scrollWidth <= innerWidth, vicino: document.querySelector(".recapiti li").getBoundingClientRect().top > R(document.querySelector("#whoami .presentazione")).bottom - 8 }; });
    ok(d.voci === "linkedin|dej|https://www.linkedin.com/in/dejan-n/ mail github|includej|https://github.com/includej instagram|dej|https://www.instagram.com/dejannuzzi/ twitch|i won't say where|" && d.mail, m + d.voci + " " + d.mail);
    ok(!d.urti && d.largo && d.vicino, m + JSON.stringify(d));
    const spenta = await colori(p);
    await p.hover('[data-casa="3"]', { position: { x: 60, y: 150 } });
    const accesa = await finche(p, v => v > spenta * 3 + 200);
    await p.mouse.move(2, 2); const dopo = await finche(p, v => Math.abs(v - spenta) < 40);
    ok(accesa > spenta * 3 + 200 && Math.abs(dopo - spenta) < 40, `${m}luci ${spenta} > ${accesa} > ${dopo}`); await quieta(p);
    const ferma = () => p.evaluate(() => document.querySelector(".molo canvas").toDataURL().length), f1 = await ferma(); await p.waitForTimeout(500);
    ok(f1 === await ferma(), m + "si muovono da sole");
    const casa = n => p.evaluate(n => { const c = document.querySelector(".molo canvas"); c.scrollIntoView({ block: "center" }); const t = document.querySelector('[data-casa="3"]').getBoundingClientRect(), k = t.width / 164; return [t.left + { 0: -160 - 150 - 68, 6: 164 + 164 + 160 + 75, 7: 164 + 164 + 160 + 150 + 68 }[n] * k, t.bottom - 20]; }, n);
    for (const vicino of [0, 6]) { await p.mouse.click(...await casa(vicino)); ok(await p.textContent(".colpo") === "nobody's home." && await p.evaluate(sezione) === "#whoami", m + "il vicino risponde " + vicino); await p.waitForSelector(".colpo", { state: "detached" }); }
    await p.mouse.click(...await casa(7)); await p.waitForTimeout(900); ok(await p.evaluate(sezione) === "#unsaid", m + "l'ottava casa non apre");
    ok(!err.length, m + err.join("; ")); await c.close();
  }
  // telefono: sei case, i nomi in lista; bussando alla porta di una casa si accende la sua voce, sopra i tetti non risponde nessuno
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage(), accese = () => p.evaluate(() => [...document.querySelectorAll(".recapiti li.su b")].map(b => b.textContent).join());
  await p.goto(base + "/#whoami"); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const c = document.querySelector(".molo canvas"); c.scrollIntoView({ block: "center" }); const r = c.getBoundingClientRect(), l = document.querySelector('[data-casa="3"]').getBoundingClientRect(), larghe = [150, 160, 164, 164, 160, 136], k = 358 / 934; let x = 16;
    return { porte: larghe.map(w => (x += w * k) - w * k / 2), porta: r.top + r.height * .62, cielo: r.top - 12, sotto: l.top >= r.bottom - 1, alto: l.height, largo: document.documentElement.scrollWidth }; });
  await p.touchscreen.tap(r.porte[2], r.cielo); await p.waitForTimeout(200); const sopra = await accese(), voci = [];
  for (const x of r.porte.slice(0, 5)) { await p.touchscreen.tap(x, r.porta); await p.waitForTimeout(200); voci.push(await accese()); }
  ok(r.sotto && r.alto >= 32 && r.largo === 390 && !sopra && voci.join(" ") === "linkedin mail github instagram twitch", `casette, telefono: ${JSON.stringify({ ...r, sopra, voci })}`);
  await c.close();
}

// L'aurora dietro whoami: quasi spenta, accesa solo attorno al puntatore, mai nelle altre sezioni.
async function aurora(b) {
  const pronta = p => p.waitForSelector("canvas.aurora.su:not(.lume)", { state: "attached", timeout: 8000 });
  const stato = p => p.evaluate(() => { const [c, l] = document.querySelectorAll("canvas.aurora"), r = l.getBoundingClientRect(), D = l.getContext("2d").getImageData(0, 0, l.width, l.height).data; let n = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 60) n++;
    return { cielo: +getComputedStyle(c).opacity, lume: +getComputedStyle(l).opacity, x: r.left + r.width / 2, y: r.top + r.height / 2, n, copre: Math.abs(c.getBoundingClientRect().height - document.body.getBoundingClientRect().bottom - scrollY) < 3, largo: document.documentElement.scrollWidth <= innerWidth }; });
  for (const [w, h, reducedMotion] of [[1512, 830, "no-preference"], [1280, 640, "reduce"]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion }), p = await c.newPage(), err = [], m = `aurora ${w}px: `;
    p.on("pageerror", e => err.push(e.message));
    await p.goto(base + "/#whoami"); await pronta(p); await p.waitForTimeout(900);
    let s = await stato(p); ok(Math.abs(s.cielo - .16) < .02 && !s.lume && s.copre && s.largo, m + "a riposo " + JSON.stringify(s));
    await p.mouse.move(w * .72, 320); await p.waitForTimeout(900);
    s = await stato(p); ok(s.lume > .95 && Math.abs(s.x - w * .72) < 2 && Math.abs(s.y - 320) < 2 && s.n > 2000, m + "col mouse " + JSON.stringify(s));
    await p.setViewportSize({ width: w, height: 430 }); await p.waitForTimeout(400); await pronta(p); await p.waitForTimeout(100); await p.mouse.move(w * .72, 321); await p.mouse.move(w * .72, 320); await p.waitForTimeout(500); // whoami sta tutta nella finestra: scorre solo se è molto bassa
    await p.mouse.wheel(0, 200); await p.waitForTimeout(400);
    s = await stato(p); ok(Math.abs(s.y - 320) < 2 && await p.evaluate(() => scrollY) > 100, m + "scorrendo il lume resta indietro " + JSON.stringify(s));
    const foto = () => p.evaluate(() => [...document.querySelectorAll("canvas.aurora")].map(c => c.toDataURL().length).join()), f = await foto(); await p.waitForTimeout(500); ok(f === await foto(), m + "si muove da sola");
    ok(await p.evaluate(() => document.elementFromPoint(innerWidth * .72, 320)?.className !== "aurora lume su"), m + "copre i clic");
    await p.evaluate(() => vai("home")); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll("canvas.aurora")].every(c => !c.getClientRects().length)), m + "resta fuori da whoami");
    ok(!err.length, m + err.join("; ")); await c.close();
  }
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage(), t = await c.newCDPSession(p);
  await p.goto(base + "/#whoami"); await pronta(p);
  await t.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 400 }] }); await p.waitForTimeout(900);
  const giu = await stato(p); await t.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(900); const su = await stato(p);
  ok(giu.lume > .95 && !su.lume && giu.largo && giu.copre, `aurora, telefono: ${JSON.stringify([giu, su])}`); await c.close();
}

// projects: la porta si apre, le parole se ne vanno, il pittore dipinge dove lo si guarda
const pronta = p => p.waitForSelector("#projects .studio.pronto", { state: "attached", timeout: 8000 }); // su un computer la terza figura c'è ma non si vede finché non si guarda la sua domanda
const guarda = async (p, id) => { await p.hover(`#${id} .risposta`, { position: { x: 60, y: 8 } }); await p.waitForFunction(id => { const f = document.querySelector(`#${id} .figura`); return document.querySelector("#" + id).matches(".su") && [...document.querySelectorAll("#projects .figura")].every(e => getComputedStyle(e).opacity === (e === f ? "1" : "0") && (e === f || getComputedStyle(e).visibility === "hidden")); }, id, { timeout: 4000 }); }; // passa su una domanda e aspetta la sua figura
const niente = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth); // niente esce di lato
const percento = async p => { const t = await p.textContent("#projects .stato"); return /finished/.test(t) ? 100 : +(t.match(/(\d+)%/) || [0, 0])[1]; };
const restano = p => p.evaluate(() => [...document.querySelectorAll(".pagina-eden i:not(.persa)")].map(e => e.textContent).join(" "));
const intera = (p, t) => p.waitForFunction(t => document.querySelector(".aggiunta").textContent === t, t, { timeout: 4000 });
async function progetti(b) {
  for (const [w, h, reducedMotion] of [[1512, 830, "no-preference"], [1024, 700, "reduce"]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion }), p = await c.newPage(), err = [], m = `projects ${w}px: `;
    p.on("pageerror", e => err.push(e.message)); p.on("console", e => e.type() === "error" && err.push(e.text()));
    await p.goto(base + "/#projects"); await pronta(p);
    // a riposo: porta chiusa, tutte le parole, quadro spento, e niente si muove da solo
    const foto = () => p.evaluate(() => [...document.querySelectorAll("#projects canvas")].map(c => c.toDataURL().length + getComputedStyle(c).transform).join()), f0 = await foto();
    ok(await p.evaluate(() => !document.querySelector(".uscio.aperta, .vie .su, .persa") && document.querySelectorAll(".pagina-eden i").length === 216), m + "a riposo non è tutto fermo");
    // la porta sta socchiusa, è di legno e non grigia, e la luce che ne esce resta nel suo foglio
    const uscio = await p.evaluate(() => { const u = document.querySelector(".uscio"), a = u.querySelector(".anta"), D = a.getContext("2d").getImageData(0, 0, a.width, a.height).data, U = u.getBoundingClientRect(); let r = 0, b = 0; for (let i = 0; i < D.length; i += 4) { r += D[i]; b += D[i + 2]; }
      const X = ["--stretto", "--largo"].flatMap(n => u.style.getPropertyValue(n).split(",").map(parseFloat)); return { caldo: r / b, spiraglio: (a.getBoundingClientRect().left - U.left) / U.width, luce: X.length === 10 && X.every(x => x >= 0 && x <= u.querySelector(".pavimento").offsetWidth) }; });
    ok(uscio.caldo > 1.8 && uscio.spiraglio > .15 && uscio.spiraglio < .4 && uscio.luce, m + "la porta a riposo " + JSON.stringify(uscio));
    await p.waitForTimeout(600); ok(f0 === await foto() && await percento(p) === 0, m + "si muove da sola"); ok(await niente(p), m + "scorre di lato");
    // tutto in una finestra: tre domande a sinistra, una figura alla volta a destra, dentro la colonna e sopra la barra
    const figure = () => p.evaluate(() => [...document.querySelectorAll("#projects .domanda")].map(a => { const f = a.querySelector(".figura"), r = f.getBoundingClientRect(), h = document.querySelector("header").getBoundingClientRect(), t = a.querySelector("h3").getBoundingClientRect(); return { su: a.matches(".su"), vede: getComputedStyle(f).visibility === "visible", detto: a.querySelector("h3 button").getAttribute("aria-expanded"), dentro: r.right <= h.right + 1 && r.left >= t.right && r.bottom <= document.querySelector(".barra").getBoundingClientRect().top }; }));
    const sola = async n => { const F = await figure(); ok(F.every((f, i) => f.dentro && f.su === (i === n) && f.vede === (i === n) && f.detto === String(i === n)), `${m}figura ${n + 1}: ${JSON.stringify(F)}`); }; await sola(0);
    ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), m + "si deve scorrere");
    // una domanda sfiorata di passaggio non cambia figura
    await p.evaluate(() => new Promise(r => { const h = document.querySelector("#looking h3"), via = n => h.dispatchEvent(new PointerEvent(n, { pointerType: "mouse" })); via("pointerenter"); setTimeout(() => { via("pointerleave"); setTimeout(r, 250); }, 40); })); await sola(0);
    // la prima domanda apre la porta
    await guarda(p, "one-door"); await intera(p, await p.getAttribute(".vie button", "data-riga")); ok(await p.evaluate(() => !!document.querySelector(".uscio.aperta")), m + "la prima domanda non apre la porta");
    // ogni via apre la porta e scrive la sua riga; se ne accende una alla volta
    for (const v of await p.$$("#projects .vie button")) {
      const [file, riga, nota] = await v.evaluate(e => [e.dataset.file, e.dataset.riga, e.dataset.nota || ""]); await v.hover(); await intera(p, riga);
      const s = await p.evaluate(() => ({ aperta: !!document.querySelector(".uscio.aperta"), file: document.querySelector(".scritto .file").textContent, nota: document.querySelector(".postilla").textContent, accese: document.querySelectorAll(".vie .su").length, fili: document.querySelectorAll(".ingresso path.su").length, voce: document.querySelector(".voce").textContent }));
      ok(s.aperta && s.file === file && s.nota === nota && s.accese === 1 && s.fili === 1 && s.voce.includes(riga), m + "via " + JSON.stringify([riga, s]));
    }
    // i fili partono dopo i nomi e finiscono alla porta
    ok(await p.evaluate(() => { const o = document.querySelector(".ingresso").getBoundingClientRect(), x = document.querySelector(".uscio").getBoundingClientRect().left - o.left; return [...document.querySelectorAll(".ingresso path")].every(e => { const b = e.getBBox(); return b.width > 20 && Math.abs(b.x + b.width - x) < 24; }); }), m + "i fili non arrivano alla porta");
    // le parole: chi se n'è andato non torna alla riga dopo, e al 95% resta una frase
    await guarda(p, "words"); await sola(1); await p.waitForFunction(() => document.querySelectorAll(".pagina-eden i:not(.persa)").length === 11, null, { timeout: 6000 }).catch(() => ok(false, m + "indicando la seconda domanda le parole non se ne vanno"));
    let prima = 217; const righe = await p.$$("#projects .oblio tbody tr"); ok(righe.length === 7, m + "righe " + righe.length);
    for (const r of righe) {
      await (await r.$("button")).hover(); const q = await r.evaluate(e => parseInt(e.textContent)), n = (await restano(p)).split(" ").length;
      ok(n === 216 - Math.floor(216 * q / 100) && n < prima, `${m}${q}%: restano ${n} parole`); prima = n;
      ok(await r.evaluate(e => e.matches(".su") && document.querySelectorAll(".oblio .su").length === 1 && document.querySelectorAll('.oblio [aria-pressed="true"]').length === 1), `${m}${q}%: riga accesa`);
    }
    ok(await restano(p) === "He never lost the old word He carried in his pockets,", m + "al 95% si legge: " + await restano(p));
    ok(await p.evaluate(() => { const t = [...document.querySelectorAll(".oblio td")].map(e => e.textContent); return t.length === 14 && t.every(x => /^\d(\.\d)?$|^10$/.test(x) && +x > 0 && +x <= 10); }), m + "la tabella non ha tutti i numeri");
    // il pittore: dipinge finché si resta sulla sua domanda o sul quadro, poi si ferma
    await guarda(p, "looking"); await sola(2); await p.waitForTimeout(400); const da = await percento(p); await p.mouse.move(3, 3); await p.waitForTimeout(150); const fermo = await percento(p); await p.waitForTimeout(400); ok(da > 0 && fermo === await percento(p), `${m}il pittore, dalla domanda: ${da}% poi ${fermo}% e ${await percento(p)}%`);
    const q = p.locator(".studio canvas"), r = await q.boundingBox();
    await p.mouse.move(r.x + r.width * .4, r.y + r.height * .5); await p.waitForTimeout(700); const uno = await percento(p); await p.waitForTimeout(500); const due = await percento(p);
    ok(uno > fermo && due > uno && due < 100, m + `il pittore: ${uno}% poi ${due}%`);
    await p.mouse.move(r.x - 40, r.y + 20); await p.waitForTimeout(150); const via = await percento(p); await p.waitForTimeout(500); ok(via === await percento(p), m + "dipinge anche se non lo si guarda");
    ok(await p.evaluate(() => { const c = document.querySelector(".studio canvas"), D = c.getContext("2d").getImageData(c.width * .4 - 60 | 0, c.height * .5 - 60 | 0, 120, 120).data; let n = 0; for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 120 && Math.abs(D[i] - D[i + 2]) > 30) n++; return n > 200; }), m + "dove si guarda non c'è colore");
    // una finestra più stretta: si ridisegna, niente esce
    await p.setViewportSize({ width: 700, height: h }); await p.waitForTimeout(350); await pronta(p);
    ok(await niente(p) && await p.evaluate(() => { const s = document.querySelector(".studio"), c = s.querySelector("canvas"); return s.clientWidth - c.clientWidth < 4 && c.width >= c.clientWidth - 1; }), m + "da stretta non si ridisegna");
    ok(await p.evaluate(() => !document.querySelector("#projects h3 button") && [...document.querySelectorAll("#projects .figura")].every((f, i, F) => getComputedStyle(f).visibility === "visible" && (!i || f.getBoundingClientRect().top > F[i - 1].getBoundingClientRect().bottom))), m + "da stretta le figure non sono una sotto l'altra");
    // la porta si apre anche passandoci sopra
    await p.setViewportSize({ width: w, height: h }); await p.reload(); await pronta(p); await p.hover(".uscio"); ok(await p.evaluate(() => !!document.querySelector(".uscio.aperta") && document.querySelector(".vie button").matches(".su")), m + "passando sulla porta non si apre");
    ok(!err.length, m + err.join("; ")); await c.close();
  }
}

// projects da tastiera, poi la pagina lunga (one-door/)
const accesa = p => p.evaluate(() => { const a = document.querySelector("#toc a.on"), t = a && a.parentElement.getBoundingClientRect(), r = a && a.getBoundingClientRect(); return !!a && a.hash === "#stack" && r.left >= t.left - 1 && r.right <= t.right + 1; });
const scendi = async p => { await p.evaluate(() => scrollTo({ top: document.querySelector("#stack").getBoundingClientRect().top + scrollY - 200, behavior: "instant" })); await p.waitForTimeout(250); };
async function unaporta(b) {
  const k = await b.newContext({ viewport: { width: 1280, height: 800 } }), t = await k.newPage();
  await t.goto(base + "/#projects"); await pronta(t); await t.focus(".vie button"); await intera(t, await t.getAttribute(".vie button", "data-riga")); await t.keyboard.press("Tab");
  ok(await t.evaluate(() => document.querySelector(".vie li:nth-child(2) button").matches(".su:focus")), "projects da tastiera: Tab non passa alla seconda via");
  // le domande con Invio, le frecce e Tab: si accende la figura, e quelle nascoste si saltano
  await t.keyboard.press("Escape"); await t.keyboard.press("Enter"); const su = () => t.evaluate(() => [document.querySelector("#projects .domanda.su").id, document.activeElement.closest(".domanda")?.id, document.activeElement.tagName].join()); ok(await su() === "one-door,one-door,BUTTON", "projects da tastiera: Invio va in " + await su());
  await t.keyboard.press("ArrowDown"); ok(await su() === "words,words,BUTTON", "projects da tastiera: ↓ va in " + await su()); await t.keyboard.press("ArrowDown"); await t.keyboard.press("ArrowDown"); ok(await su() === "one-door,one-door,BUTTON", "projects da tastiera: le frecce non girano in tondo, " + await su());
  await t.keyboard.press("ArrowUp"); await t.keyboard.press("ArrowUp"); await t.waitForTimeout(450); await t.keyboard.press("Tab"); ok(await t.evaluate(() => document.activeElement.getAttribute("href")) === "95-in-100/", "projects da tastiera: dalla domanda Tab non va al link");
  await t.keyboard.press("Tab"); ok(await t.evaluate(() => document.activeElement.matches(".oblio tbody tr:first-child button")), "projects da tastiera: dal link Tab non va alla sua figura");
  await t.focus(".oblio tbody tr:last-child button"); ok((await restano(t)).startsWith("He never lost the old word"), "projects da tastiera: la riga non risponde");
  // la pagina lunga: si apre, sta nella finestra, i puntini partono solo col mouse; Indietro e «← includej» riportano a projects
  const errori = []; t.on("pageerror", e => errori.push(e.message)); t.on("console", e => e.type() === "error" && errori.push(e.text()));
  const attiva = async () => (await t.waitForSelector("main>section.attiva")).getAttribute("id");
  await t.click('#projects a[href="one-door/"]'); await t.waitForURL("**/one-door/"); await t.waitForSelector("#steps li.on");
  ok(await t.title() === "includej · one door" && await niente(t), "one door: titolo o larghezza");
  ok(await t.evaluate(() => [...document.querySelectorAll(".scroll svg")].every(s => s.animationsPaused())), "one door: i puntini si muovono da soli");
  await t.hover("#system svg"); ok(await t.evaluate(() => !document.querySelector("#system svg").animationsPaused()), "one door: col mouse i puntini non partono");
  for (let i = 0; i < 6; i++) { await t.click(`#steps li:nth-child(${i + 1}) button`); ok(await t.evaluate(i => document.querySelectorAll("#steps li.on").length === 1 && document.querySelector("#cstep").textContent === `0${i + 1} / 06` && document.querySelector("#cbody").textContent.length > 20, i), `one door: passo ${i + 1}`); }
  ok(await t.evaluate(() => [...document.querySelectorAll("#toc a")].every(a => document.querySelector(a.getAttribute("href")))), "one door: l'indice porta a sezioni che non ci sono");
  // la voce accesa si vede intera, e su un computer ci stanno tutte
  await scendi(t); ok(await accesa(t) && await t.evaluate(() => { const e = document.querySelector("#toc"); return e.scrollWidth <= e.clientWidth; }), "one door: la voce accesa o l'indice non si vedono interi");
  await t.goBack(); ok(await attiva() === "projects", "Indietro da one door: si torna in " + await attiva());
  await t.goto(base + "/one-door/"); await t.click(".torna"); ok(await attiva() === "projects", "← includej: si torna in " + await attiva());
  ok(!errori.length, "one door: " + errori.join("; ")); await k.close();
}

// projects sul telefono, dove si tocca invece di passarci sopra; e senza JavaScript
async function progettidito(b) {
  for (const w of [390, 320]) {
    const c = await b.newContext({ viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage(), m = `projects, telefono ${w}px: `, dito = await c.newCDPSession(p), err = [];
    p.on("pageerror", e => err.push(e.message)); await p.goto(base + "/#projects"); await pronta(p); ok(await niente(p), m + "scorre di lato");
    await p.tap(".uscio"); ok(await p.evaluate(() => !!document.querySelector(".uscio.aperta") && document.querySelector(".vie button").matches(".su")), m + "toccando la porta non si apre");
    await p.tap(".vie li:nth-child(4) button"); await intera(p, await p.getAttribute(".vie li:nth-child(4) button", "data-riga")); ok(await p.evaluate(() => !!document.querySelector(".uscio.aperta")), m + "la porta non si apre");
    ok(await p.evaluate(() => [...document.querySelectorAll(".vie button")].every(e => e.getBoundingClientRect().height >= 44)), m + "le vie sono basse da toccare");
    await p.tap(".oblio tbody tr:last-child td:last-child"); ok((await restano(p)).startsWith("He never lost the old word"), m + "la tabella non risponde");
    await p.evaluate(() => scrollTo(0, document.querySelector(".pagina-eden").getBoundingClientRect().bottom + scrollY - 420)); await p.waitForTimeout(100);
    ok(await p.evaluate(() => { const r = document.querySelector(".oblio table").getBoundingClientRect(); return Math.abs(r.top) < 2 && r.right <= innerWidth && document.querySelector(".oblio caption").getClientRects().length > 0; }), m + "la tabella non resta in alto, o non dice cosa conta");
    await p.locator(".studio canvas").scrollIntoViewIfNeeded(); const r = await p.locator(".studio canvas").boundingBox();
    await dito.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }] }); await p.waitForTimeout(500); await dito.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    ok(await percento(p) > 0, m + "il pittore non dipinge sotto il dito");
    await p.goto(base + "/one-door/"); await p.waitForSelector("#steps li.on"); ok(await niente(p), m + "one door scorre di lato"); await scendi(p); ok(await accesa(p), m + "one door: la voce accesa non si vede intera"); ok(!err.length, m + err.join("; ")); await c.close();
  }

  // senza JavaScript restano le domande, le risposte e i numeri; le figure non ci sono
  const s = await b.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false }), z = await s.newPage(); await z.goto(base + "/");
  ok(await z.evaluate(() => { const v = s => document.querySelector(s).getClientRects().length > 0; return v("#projects h3") && v(".oblio table") && v(".pagina-eden") && !v(".uscio") && !v(".scritto") && !v(".studio"); }), "projects senza JS: figure vuote"); await s.close();
}

// la pagina lunga della seconda domanda (95-in-100/): mappa, grafici e riparazione, col mouse, da tastiera, col dito e senza JavaScript
async function novantacinque(b) {
  const detto = (p, id) => p.evaluate(id => document.querySelector("#detto-" + id).textContent, id), vedi = (p, s) => p.evaluate(s => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), s);
  const cercato = p => p.waitForFunction(() => /found/.test(document.querySelector("#detto-cerca").textContent)), indici = p => p.evaluate(() => [...document.querySelectorAll("#toc a")].every(a => document.querySelector(a.getAttribute("href"))));
  await Promise.all([[1280, 800], [1280, 800, "reduce"], [390, 844], [320, 700]].map(async ([w, h, reducedMotion = "no-preference"]) => {
    const dito = w < 600, c = await b.newContext({ viewport: { width: w, height: h }, isMobile: dito, hasTouch: dito, reducedMotion }), p = await c.newPage(), m = `95 in 100, ${w}px ${reducedMotion}: `, err = []; p.setDefaultTimeout(12000);
    p.on("pageerror", e => err.push(e.message)); p.on("console", e => e.type() === "error" && err.push(e.text()));
    await p.goto(base + "/95-in-100/"); ok(await p.title() === "includej · 95 in 100" && await indici(p), m + "titolo o indice");
    ok(await p.evaluate(() => [...document.querySelectorAll(".scroll svg")].every(s => s.animationsPaused())), m + "i puntini si muovono da soli");

    // la ricerca: si apre già fatta, risponde ai bottoni e a una parola toccata, e con più sforzo guarda più parole
    await vedi(p, "#mappa-cerca"); await cercato(p); const guardate = async () => +(await detto(p, "cerca")).match(/looked at (\d+)/)[1], prima = await guardate();
    await p.click('#sforzo [data-ef="40"]'); ok(await guardate() > prima, m + "con più sforzo non guarda più parole");
    await p.focus("#cercate button:nth-of-type(2)"); await p.keyboard.press("Enter"); await cercato(p); ok(/closest to china/.test(await detto(p, "cerca")), m + "da tastiera la ricerca non parte: " + await detto(p, "cerca"));
    const r = await p.locator("#mappa-cerca").boundingBox(); await p.locator("#mappa-cerca").click({ position: { x: r.width / 2, y: 200 } }); await cercato(p); ok(!/closest to china/.test(await detto(p, "cerca")), m + "toccando una parola non la cerca");

    // le parole che se ne vanno: a zero ci sono tutte, poi sempre meno
    await vedi(p, "#mappa-via"); await p.waitForFunction(() => /gone/.test(document.querySelector("#detto-via").textContent));
    for (const modo of ["a", "g"]) { await p.click(`#modo [data-modo="${modo}"]`); let ne = Infinity; for (let i = 2; i <= 7; i++) { await p.click(`#quanto button:nth-of-type(${i})`); const n = +(await detto(p, "via")).match(/: (\d+) of these/)[1]; ok(n <= ne && n > 0, m + `${modo}, passo ${i}: ${n} parole dopo ${ne}`); ne = n; } }

    // il rivale compare solo se lo si chiede; le linee sono disegnate con i numeri della tabella
    await vedi(p, "#rivale"); const mai = () => p.evaluate(() => +getComputedStyle(document.querySelector("#grafici-trappola g.mai")).opacity); ok(await mai() === 0, m + "la trappola si svela da sola");
    await p.click("#rivale"); await p.waitForFunction(() => +getComputedStyle(document.querySelector("#grafici-trappola g.mai")).opacity === 1);
    ok(await p.evaluate(() => { const g = document.querySelector("#grafici-trappola .redis"), y = [...g.querySelectorAll("circle")].map(c => +c.getAttribute("cy")), v = [...document.querySelectorAll("#tabella tr")].map(r => +r.cells[2].textContent); return y.length === 7 && v.every((a, i) => !i || Math.sign(v[i - 1] - a) === Math.sign(y[i] - y[i - 1])); }), m + "la linea non segue la tabella");
    ok(await p.evaluate(() => { const l = [...document.querySelectorAll("#grafico-fermo g")], ferma = [...document.querySelectorAll("#perse tr")].map(r => parseFloat(r.cells[3].textContent)); return l.length === 3 && l.every(g => g.querySelectorAll("circle").length === 7) && ferma.length === 7 && ferma[6] > 5; }) && await p.locator(".otto li").count() === 8, m + "Vespa ferma o l'isola non ci sono");
    ok(await p.evaluate(() => [...document.querySelectorAll(".grafico svg")].every(s => Math.abs(s.getBoundingClientRect().width - s.viewBox.baseVal.width) < 2)), m + "le scritte dei grafici sono rimpicciolite");
    // le prove venute dopo: ogni linea ha i punti della sua tabella, e nessun testo o numero è rimasto da scrivere
    const punti = s => p.evaluate(s => [...document.querySelectorAll(s + " svg")].map(v => [...v.querySelectorAll("g")].map(g => g.querySelectorAll("circle").length).join()).join(" "), s);
    for (const [s, n] of [["#grafico-rimedio", "7,7,7"], ["#grafici-quartieri", "7,4,4 7,4,4"], ["#grafico-immagini", "7,7,7"]]) ok(await punti(s) === n, m + `${s}: i punti sono ${await punti(s)}, non ${n}`);
    ok(await p.evaluate(() => { const y = [...document.querySelectorAll("#grafico-rimedio .redis.ferma circle")].map(c => +c.getAttribute("cy")), v = [...document.querySelectorAll("#perse tr")].map(r => parseFloat(r.cells[4].textContent.replace("−", "-"))); return y.every((a, i) => y.every((b, j) => (v[i] > v[j]) <= (a <= b))); }), m + "la linea di Redis riordinato non segue la tabella");
    ok(await p.evaluate(() => { const r = [...document.querySelectorAll("#quartieri tr")].at(-1), n = [...r.cells].map(c => parseFloat(c.textContent)); return [[0, 1], [1, 4]].every(([g, k]) => { const y = s => +document.querySelectorAll("#grafici-quartieri svg")[g].querySelector(s + " circle:last-of-type")?.getAttribute("cy"); return ((n[k] + n[k + 1]) / 2 > n[k + 2]) === (y("g:nth-of-type(2)") < y("g:nth-of-type(3)")); }); }), m + "mille quartieri e cento quartieri non seguono la tabella");
    ok(!await p.evaluate(() => /\[[A-Z]+(-[A-Z0-9]+)?\]/.test(document.querySelector("main").textContent)), m + "restano testi da scrivere"); ok(!await p.evaluate(() => [...document.querySelectorAll("tbody td")].some(d => /^–?$/.test(d.textContent.trim()))), m + "restano numeri da scrivere");
    ok(!await p.evaluate(() => document.querySelector(".altre").open), m + "le tabelle in più sono già aperte"); await p.click(".altre summary"); ok(await p.evaluate(() => document.querySelector("#immagini").getBoundingClientRect().height > 0) && await niente(p), m + "le tabelle in più non si aprono, o allargano la pagina"); await p.click(".altre summary");
    await vedi(p, "#grafico-costo svg"); const g = await p.locator("#grafico-costo svg").boundingBox(); if (dito) await p.touchscreen.tap(g.x + 40, g.y + 60); else await p.mouse.move(g.x + 40, g.y + 60);
    if (!dito) ok(/^0% gone · Redis -?\d/.test(await p.textContent("#grafico-costo .lettura")), m + "passando sul grafico non si leggono i numeri");

    // la riparazione: quattro passi, uno acceso, e quello acceso si vede insieme alla prima figura
    await vedi(p, "#avanti"); for (const passo of ["3", "0", "1", "2"]) { await p.click("#avanti"); ok(await p.evaluate(x => document.querySelector("#riparazioni").dataset.passo === x && document.querySelectorAll("#passi li.on").length === 1 && document.querySelector("#passi li.on").getClientRects().length > 0, passo), m + "riparazione, passo " + passo); }
    ok(await p.evaluate(() => { const a = document.querySelector("#passi li.on").getBoundingClientRect(), f = document.querySelector(".pannello").getBoundingClientRect(); return Math.max(a.bottom, f.bottom) - Math.min(a.top, f.top) < innerHeight - 52; }), m + "il passo e la figura non stanno nella stessa schermata");
    ok(await niente(p), m + "scorre di lato"); ok(!err.length, m + err.join("; ")); await c.close();
  }));

  // da projects ci si arriva, e si torna
  const k = await b.newContext({ viewport: { width: 1280, height: 800 } }), t = await k.newPage(); await t.goto(base + "/#projects"); await pronta(t);
  await t.click('#projects a[href="95-in-100/"]'); await t.waitForURL("**/95-in-100/"); await t.click(".torna"); ok(await (await t.waitForSelector("main>section.attiva")).getAttribute("id") === "projects", "95 in 100: «← includej» non torna a projects"); await k.close();
  // senza JavaScript restano il testo e la tabella dei numeri
  const s = await b.newContext({ javaScriptEnabled: false }), z = await s.newPage(); await z.goto(base + "/95-in-100/"); ok(await z.evaluate(() => document.querySelectorAll("#tabella td").length === 42 && document.querySelectorAll(".altre tbody tr").length === 16 && /needs JavaScript/.test(document.querySelector(".mappa").innerText)), "95 in 100 senza JS: mancano i numeri o l'avviso"); await s.close();
}

// guarda un nome della home e aspetta che la mezza frase cambi
const mezzaDopo = async (p, gesto) => { const prima = await p.textContent("#home .mezza"); await gesto(); await p.waitForFunction(t => { const e = document.querySelector("#home .mezza"); return e.textContent !== t && !e.matches(".via"); }, prima, { timeout: 8000 }).catch(() => {}); return p.textContent("#home .mezza"); };
async function porta(b) {
  // la porta fra le mezze frasi: si apre toccandola, dal computer e dal telefono; un'altra frase non apre niente
  for (const o of [{ viewport: { width: 1280, height: 800 } }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]) {
    const cx = await b.newContext(o), q = await cx.newPage(), m = `porta (${o.viewport.width}px): `; await q.goto(base + "/");
    const premi = async s => { const r = await q.locator(s).boundingBox(), a = [r.x + r.width / 2, r.y + r.height / 2]; await (o.isMobile ? q.touchscreen.tap(...a) : q.mouse.click(...a)); };
    let aperta = false, provata = false;
    for (let k = 0; k < 8 && !aperta; k++) {
      const n = ["people", "now"][k % 2];
      await mezzaDopo(q, () => o.isMobile ? q.tap(`.voci a[href="#${n}"]`) : q.hover(`.voci a[href="#${n}"]`));
      await (o.isMobile ? q.tap("#home .piede") : q.mouse.move(700, 4)); // via dal nome: sul telefono la descrizione lascia il posto alla frase
      await q.waitForFunction(() => !document.querySelector("#home .voci .su") && getComputedStyle(document.querySelector("#home .mezza")).opacity > .5, null, { timeout: 8000 }).catch(() => ok(false, m + "la frase non torna"));
      const e = await q.evaluate(() => ({ porta: document.querySelector(".mezza").matches(".porta"), t: document.querySelector(".mezza").textContent, sua: document.querySelector(".mezze li[data-porta]").textContent }));
      if (!e.porta) { if (!provata) { provata = true; await premi(".mezza"); await q.waitForTimeout(100); ok(await q.evaluate(sezione) === "#home", m + "una frase qualunque apre la sezione"); } continue; }
      ok(e.t === e.sua, m + "la prima porta è " + e.t); await premi(".mezza"); await q.waitForTimeout(150); aperta = await q.evaluate(sezione) === "#unsaid" && q.url() === base + "/";
      if (!aperta) break;
    }
    ok(aperta, m + "non si trova"); await cx.close();
  }
}

// Neve di stagione: d'inverno parte da sola, il resto dell'anno no; la scelta con «*» resta dopo un ricaricamento.
async function stagione(b) {
  const apri = async (giorno, opz = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 800 }, ...opz }); await fissa(c, giorno); const p = await c.newPage(); await p.goto(base + "/"); return [c, p]; };
  const nevica = p => p.evaluate(() => !!document.querySelector("#cielo-neve") && document.querySelector(".neve").getAttribute("aria-pressed") === "true");
  let [c, p] = await apri("2027-01-15T12:00");
  ok(await nevica(p), "stagione: a gennaio non nevica da sola");
  await p.keyboard.press("*");
  ok(await p.waitForFunction(() => !document.querySelector("#cielo-neve"), null, { timeout: 12000 }).then(() => true, () => false), "stagione: «*» non ferma la neve") /* senza scheda video, mentre la home si apre, i fotogrammi sono lenti */;
  await p.reload();
  ok(!(await nevica(p)), "stagione: fermata con «*», torna al ricaricamento");
  await p.keyboard.press("*");
  ok(await nevica(p), "stagione: «*» non la riaccende");
  await c.close();
  [c, p] = await apri("2027-07-15T12:00");
  ok(!(await nevica(p)), "stagione: a luglio nevica da sola");
  await p.keyboard.press("*");
  ok(await nevica(p), "stagione: a luglio «*» non accende");
  await c.close();
  [c, p] = await apri("2027-01-15T12:00", { reducedMotion: "reduce" });
  ok(!(await nevica(p)), "stagione: nevica con il movimento ridotto");
  await c.close();
}

// Il prompt sulle app di tools: mouse e tastiera sì, tocco no; con movimento ridotto il testo è subito intero. Sulla home non c'è.
async function prompt(b) {
  const testo = p => p.evaluate(() => { const e = document.querySelector(".riga-prompt"); return e.hidden ? null : e.textContent; });
  const app = n => `.attrezzi [data-cmd="open ${n}"]`;
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));
  await p.goto(base + "/");
  await p.hover('.voci a[href="#whoami"]');
  await p.waitForTimeout(400);
  ok(await testo(p) === null, "prompt: compare sulla home"); await p.mouse.move(3, 3); // via dalle icone, che rispondono in tutta la loro colonna
  await p.goto(base + "/#tools");
  ok(await testo(p) === null, "prompt: visibile all'apertura");
  await p.hover(app("obsidian"));
  await p.waitForFunction(() => document.querySelector(".riga-prompt").textContent.endsWith("thinking?  "), null, { timeout: 5000 }).catch(() => {});
  ok(await testo(p) === "includej:~$ open obsidian  # what was i thinking?  ", `prompt: "${await testo(p)}"`);
  const g = await p.evaluate(() => { const r = document.querySelector(".riga-prompt").getBoundingClientRect(), q = document.querySelector(".barra").getBoundingClientRect(), i = document.querySelector(".riga-prompt .chi").getBoundingClientRect();
    return [r.bottom - q.top, i.left - document.querySelector("header").getBoundingClientRect().left].map(Math.round); });
  ok(g.every(d => Math.abs(d) <= 1), `prompt: non poggia sulla barra o non è in colonna ${g}`);
  // cambio rapido obsidian → raycast → forest: mai nascosto, mai un salto di più di 3 caratteri, «open » resta
  await p.evaluate(() => { const e = document.querySelector(".riga-prompt"); window.passi = [];
    new MutationObserver(() => window.passi.push(e.hidden ? null : e.textContent)).observe(e, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] }); });
  await p.hover(app("raycast"));
  await p.waitForTimeout(150);
  await p.hover(app("forest"));
  await p.waitForFunction(() => document.querySelector(".riga-prompt").textContent.endsWith("grows?  "), null, { timeout: 5000 }).catch(() => {});
  const passi = await p.evaluate(() => window.passi);
  ok(passi.length > 10 && passi.every((t, i) => t !== null && t.startsWith("includej:~$ open ") && (!i || Math.abs(t.length - passi[i - 1].length) <= 3)), `prompt: cambio a scatti ${JSON.stringify(passi.slice(0, 12))}`);
  ok(await testo(p) === "includej:~$ open forest  # can it wait until the tree grows?  ", `prompt cambiando app: "${await testo(p)}"`);
  await p.hover("header .nome");
  await p.waitForTimeout(800);
  ok(await testo(p) === null, "prompt: resta uscendo dall'app");
  await p.keyboard.press("ArrowDown");
  for (let i = 0; i < 6 && !(await p.evaluate(() => document.activeElement.matches("[data-cmd]"))); i++) await p.keyboard.press("Tab");
  await p.waitForTimeout(1000);
  ok(/open raycast/.test(await testo(p) || ""), `prompt da tastiera: "${await testo(p)}"`);
  await p.evaluate(() => vai("now"));
  await p.waitForTimeout(800);
  ok(await testo(p) === null, "prompt: resta cambiando sezione");
  ok(err.length === 0, `prompt pageerror: ${err.join("; ")}`);
  await c.close();
  const r = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }), q = await r.newPage();
  await q.goto(base + "/#tools");
  await q.hover(app("opal"));
  ok(/open opal  # do i really/.test(await testo(q) || ""), `prompt con movimento ridotto: "${await testo(q)}"`);
  await r.close();
  const t = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), z = await t.newPage();
  await z.goto(base + "/#tools");
  await z.evaluate(() => document.addEventListener("click", e => e.preventDefault()));
  await z.tap(app("obsidian"));
  ok(await testo(z) === null, "prompt: compare al tocco");
  await t.close();
}

// Tools: sei icone sull'acqua, scritte in lettere. Quella che si guarda cresce e diventa vera; ferma quando non la si guarda; con il dito il primo tocco la mostra e il secondo la apre. Senza WebGL2, l'elenco.
async function attrezzi(b) {
  const conta = () => { window.disegni = 0; const f = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { if (this.canvas.closest(".riva")) window.disegni++; return f.apply(this, a); }; };
  const app = n => `.attrezzi [data-cmd="open ${n}"]`, prompt = p => p.evaluate(() => document.querySelector(".riga-prompt").textContent);
  await Promise.all([0, 1].map(async g => { for (const [w, h] of [[1280, 800], [390, 844], [1280, 640], [320, 640]].filter((_, i) => i % 2 === g)) {
    const tel = w < 900, c = await b.newContext({ viewport: { width: w, height: h }, ...(tel ? { isMobile: true, hasTouch: true } : {}) }), p = await c.newPage(), err = [], m = `tools ${w}x${h}: `; p.on("pageerror", e => err.push(e.message)); await p.addInitScript(conta);
    await p.goto(base + "/#tools"); await p.waitForFunction(() => window.disegni > 0, null, { timeout: ATTESA }).catch(() => {}); ok(await quieta(p), m + "da ferma continua a disegnare");
    const v = await p.evaluate(() => { const A = [...document.querySelectorAll(".attrezzi li")], R = A.map(e => e.querySelector(".et").getBoundingClientRect()), h = document.querySelector("header").getBoundingClientRect(), k = document.querySelector(".riva canvas").getBoundingClientRect();
      return { nomi: A.map(e => e.textContent.trim()).join(), link: A.every(e => e.querySelector("a").hostname && e.querySelector("a").target === "_blank"), dentro: [...R, k].every(r => r.left >= h.left - 1 && r.right <= h.right + 1), liberi: R.every((r, i) => R.every((q, j) => i === j || r.right <= q.left || q.right <= r.left || r.bottom <= q.top || q.bottom <= r.top)), largo: document.documentElement.scrollWidth <= innerWidth, alto: document.documentElement.scrollHeight - innerHeight }; });
    ok(v.nomi === "raycast,iterm,obsidian,opal,forest,learn harness" && v.link && v.dentro && v.liberi && v.largo && (tel || v.alto <= 0), m + JSON.stringify(v));
    if (!tel) {
      const n = await p.evaluate(() => disegni); await p.hover(app("iterm")); await p.waitForFunction(() => /open iterm  # what's really/.test(document.querySelector(".riga-prompt").textContent), null, { timeout: 8000 }).catch(() => {});
      ok(/open iterm  # what's really/.test(await prompt(p)), m + `prompt "${await prompt(p)}"`); ok(await p.evaluate(n => disegni > n + 6 && document.querySelector(".attrezzi .su [data-cmd]").dataset.cmd === "open iterm", n), m + "passandoci sopra iterm non cresce"); ok(await p.evaluate(() => !document.querySelector("#tools .dice").getClientRects().length && document.querySelector('.attrezzi [data-cmd="open iterm"]').getAttribute("aria-description") === "what's really going on in there?"), m + "la nota si legge due volte, o un lettore di schermo non la sente");
      await p.mouse.move(3, 3); ok(await quieta(p), m + "uscendo con il mouse non si ferma"); ok(await p.evaluate(() => !document.querySelector(".attrezzi .su")), m + "resta accesa dopo l'uscita");
      await p.focus(app("raycast")); await p.keyboard.press("Tab"); ok(await p.evaluate(() => document.querySelector(".attrezzi .su [data-cmd]")?.dataset.cmd) === "open iterm", m + "Tab non cambia icona");
    } else {
      await p.evaluate(() => { window.aperti = 0; document.addEventListener("click", e => { if (!e.defaultPrevented) window.aperti++; e.preventDefault(); }); });
      const detta = () => p.evaluate(() => { const d = document.querySelector("#tools .dice"), r = d.getBoundingClientRect(); return r.height > 10 && r.top >= document.querySelector(".riva").getBoundingClientRect().bottom && d.textContent === document.querySelector(".attrezzi .su [data-cmd]").dataset.nota; }); ok(await detta(), m + "la nota dell'icona aperta non si legge");
      ok(await p.evaluate(() => document.querySelectorAll(".attrezzi .su").length) === 1, m + "nessuna icona aperta all'inizio"); await p.tap(app("raycast")); ok(await detta(), m + "toccando un'altra icona la nota non cambia"); ok(await p.evaluate(() => aperti === 0 && document.querySelector(".attrezzi .su [data-cmd]").dataset.cmd === "open raycast"), m + "il primo tocco non la mostra e basta"); await p.tap(app("raycast")); ok(await p.evaluate(() => aperti) === 1, m + "il secondo tocco non la apre");
    }
    await p.evaluate(() => vai("now")); ok(await p.evaluate(() => !document.querySelector("#tools").offsetHeight), m + "resta visibile nelle altre sezioni"); ok(err.length === 0, m + err.join("; ")); await c.close();
  } }));
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); await p.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl2" ? null : f.call(this, t, ...a); }; });
  await p.goto(base + "/#tools"); await p.waitForFunction(() => !document.querySelector(".riva"), null, { timeout: 5000 }).catch(() => {}); ok(await p.evaluate(() => { const I = [...document.querySelectorAll(".attrezzi img")]; return !document.querySelector(".riva") && I.length === 6 && I.every(i => i.naturalWidth && i.getBoundingClientRect().width === 72); }), "tools senza WebGL2: non resta l'elenco"); await c.close();
}

// People: quattordici nomi intorno a un mare di lettere, che si riscrive in un disegno. Fermo quando non lo si guarda; senza WebGL2 o senza JavaScript, l'elenco.
async function people(b) {
  const conta = () => { window.disegni = 0; const f = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { if (this.canvas.closest(".mare") && !this.getParameter(this.FRAMEBUFFER_BINDING)) window.disegni++; return f.apply(this, a); }; }; // solo quelli sullo schermo: le lettere fini si preparano di nascosto
  const casi = [[1440, 900], [1280, 640], [900, 700], [390, 844]];
  await Promise.all([0, 1].map(async g => { for (const [width, height] of casi.filter((_, i) => i % 2 === g)) {
    const tel = width < 900, c = await b.newContext({ viewport: { width, height }, ...(tel ? { isMobile: true, hasTouch: true } : {}) }), p = await c.newPage(), err = [], m = `people ${width}x${height}: `; p.on("pageerror", e => err.push(e.message)); await p.addInitScript(conta);
    await p.goto(base + "/#people"); await p.waitForFunction(() => document.querySelector(".dice")?.textContent, null, { timeout: 10000 }).catch(() => {});
    const v = await p.evaluate(() => { const B = [...document.querySelectorAll(".gente button")], R = B.map(e => e.getBoundingClientRect()), h = document.querySelector("header").getBoundingClientRect(), d = document.querySelector(".dice").getBoundingClientRect(), k = document.querySelector(".mare canvas").getBoundingClientRect();
      return { n: B.length, dice: document.querySelector(".dice").textContent, prima: getComputedStyle(document.querySelector(".dice"), "::before").content, dentro: [...R, k].every(r => r.left >= h.left - 1 && r.right <= h.right + 1), liberi: R.every((r, i) => R.every((q, j) => i === j || r.right <= q.left || q.right <= r.left || r.bottom <= q.top || q.bottom <= r.top)), sotto: d.top >= k.bottom - 1 && d.bottom <= document.querySelector(".barra").getBoundingClientRect().top, largo: document.documentElement.scrollWidth <= innerWidth, alto: document.documentElement.scrollHeight - innerHeight }; });
    ok(v.n === 14 && /sunflowers\?/.test(v.dice) && /i'd ask: /.test(v.prima) && v.dentro && v.liberi && (tel || v.sotto) && v.largo && (tel || v.alto <= 0), m + JSON.stringify(v));
    ok(await quieta(p), m + "da fermi continua a disegnare");
    const prima = await p.evaluate(() => disegni); await (tel ? p.tap("[data-chi=godel] button") : p.hover("[data-chi=godel] button")); await p.waitForFunction(n => disegni > n + 3, prima, { timeout: 8000 }).catch(() => {});
    ok(await p.evaluate(() => /can't prove\?/.test(document.querySelector(".dice").textContent) && document.querySelector(".gente .su").dataset.chi === "godel" && document.querySelectorAll('.gente [aria-pressed="true"]').length === 1) && await p.evaluate(() => disegni) > prima + 3, m + "guardando Gödel il mare non si riscrive");
    if (!tel) { await p.mouse.move(3, 3); ok(await quieta(p), m + "uscendo con il mouse non si ferma"); await p.focus("[data-chi=hotz] button"); await p.keyboard.press("Tab"); ok(await p.evaluate(() => document.querySelector(".gente .su").dataset.chi) === "karpathy", m + "Tab non cambia disegno"); }
    await p.evaluate(() => vai("tools")); ok(await p.evaluate(() => !document.querySelector("#people").offsetHeight), m + "resta visibile nelle altre sezioni"); ok(err.length === 0, m + err.join("; ")); await c.close();
  } }));
  // tutti e quattordici i disegni, uno dopo l'altro e senza movimento: nessun errore, e ognuno diverso dagli altri
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }), p = await c.newPage(), err = []; p.on("pageerror", e => err.push(e.message)); await p.addInitScript(conta); await p.goto(base + "/#people"); await p.waitForFunction(() => window.disegni > 0, null, { timeout: 10000 }).catch(() => {});
  const visti = new Set(); for (const n of await p.evaluate(() => [...document.querySelectorAll(".gente li")].map(l => l.dataset.chi))) { if (!await p.evaluate(n => { const l = document.querySelector(`[data-chi=${n}]`), su = l.matches(".su"); window.era = disegni; l.querySelector("button").click(); return su; }, n)) await p.waitForFunction(() => disegni > era, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(250); visti.add((await p.locator(".mare").screenshot()).toString("base64")); }
  ok(visti.size === 14 && err.length === 0, `people: disegni diversi ${visti.size}, errori ${err.join("; ")}`); const n = await p.evaluate(() => disegni); await p.waitForTimeout(600); ok(n < 40 && n === await p.evaluate(() => disegni), `people: con movimento ridotto si muove (${n} disegni)`); await c.close();
  for (const [come, o] of [["senza WebGL2", {}], ["senza JavaScript", { javaScriptEnabled: false }]]) { const c = await b.newContext({ viewport: { width: 1280, height: 800 }, ...o }), p = await c.newPage(); if (!o.javaScriptEnabled && come === "senza WebGL2") await p.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl2" ? null : f.call(this, t, ...a); }; });
    await p.goto(base + "/#people"); await p.waitForTimeout(300); ok(await p.evaluate(() => { const N = [...document.querySelectorAll(".gente li")]; return N.length === 14 && !document.querySelector(".mare") && N.every(l => l.querySelector("b") && l.querySelector(".nota").getBoundingClientRect().width > 40); }), `people ${come}: non resta l'elenco`); await c.close(); }
}

// «currently building in»: due coordinate che si alternano, appena sopra la * dove c'è spazio e solo in home; sotto i 1040px in fondo alla colonna.
async function dove(b) {
  const T = "63.4305°, 10.3951°", R = "41.9028°, 12.4964°";
  const stato = p => p.evaluate(() => { const e = document.querySelector(".piede"), r = e.getBoundingClientRect(), n = document.querySelector(".barra .neve").getBoundingClientRect(), h = document.querySelector("header").getBoundingClientRect(), k = document.querySelector("#home .leggo").getBoundingClientRect(); return { t: e.textContent, su: r.height > 0, sopra: Math.round(document.querySelector(".barra").getBoundingClientRect().top - r.bottom), accanto: Math.round(h.right - r.right), libero: r.left >= k.right || r.top >= k.bottom || r.bottom <= k.top, dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, stella: Math.round(n.right), linea: Math.round(h.right) }; });
  const misure = [[1440, 900, "no-preference"], [1040, 700, "no-preference"], [390, 844, "no-preference"], [1280, 800, "reduce"]];
  await Promise.all([0, 1].map(async g => { for (const [width, height, reducedMotion] of misure.filter((_, i) => i % 2 === g)) {
    const c = await b.newContext({ viewport: { width, height }, reducedMotion }), p = await c.newPage(), m = `dove (${width}px, ${reducedMotion}): `; await p.goto(base + "/");
    await p.keyboard.press("Shift+Tab"); await p.keyboard.press("Tab"); // con «enter» in barra: il caso più stretto
    let s = await stato(p); ok(s.t.startsWith("currently building in: ") && (s.t.endsWith(T) || s.t.endsWith(R)) && s.su && s.dentro && s.libero, m + JSON.stringify(s));
    if (width >= 1040) ok(s.accanto >= 0 && s.accanto <= 8 && s.sopra >= 4 && s.sopra <= 24 && Math.abs(s.stella - s.linea) <= 1, m + "non è appena sopra la * " + JSON.stringify(s));
    if (reducedMotion === "reduce") { await p.waitForTimeout(8500); ok((await stato(p)).t === s.t, m + "cambia con il movimento ridotto"); }
    else { const visti = await p.evaluate(() => new Promise(r => { const e = document.querySelector(".piede"), v = [e.textContent], fine = () => r(v); new MutationObserver(m => { for (const x of m) for (const n of x.addedNodes) v.push(n.textContent); if (v.length > 2) fine(); }).observe(e, { subtree: true, childList: true }); setTimeout(fine, 25000); })); ok([T, R].every(u => visti.some(v => v.endsWith(u))), m + "non si alternano " + JSON.stringify(visti)); }
    if (width >= 1040) { await p.keyboard.press("2"); ok(!(await stato(p)).su, m + "resta nelle altre sezioni"); }
    await c.close();
  } }));
}

// Prima che arrivino gli script: si vede la home e basta, o niente se si va altrove; mai tutte le sezioni in fila. E quando arrivano i nomi non si spostano.
async function lampo(b) {
  await Promise.all([["", "home"], ["#now", ""]].map(async ([dove, attesa]) => {
    const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); let apri; const porta = new Promise(r => { apri = r; }); await p.route(u => /\.js$/.test(u.pathname) && !/subito/.test(u.pathname), async r => { await porta; await r.continue(); });
    const arrivo = p.goto(base + "/" + dove); await p.waitForFunction(() => document.querySelector(".barra") && document.styleSheets.length && document.fonts.status === "loaded"); const nomi = () => p.evaluate(() => Math.round(document.querySelector("#home .voci").getBoundingClientRect().top));
    const visibili = await p.evaluate(() => [...document.querySelectorAll("main>section")].filter(e => e.getBoundingClientRect().height).map(e => e.id).join()), prima = await nomi(); ok(visibili === attesa, `lampo: prima degli script con «${dove}» si vede «${visibili}»`);
    apri(); await arrivo; await p.waitForFunction(() => document.querySelector("main>section.attiva") && !document.documentElement.classList.contains("altrove")); if (!dove) { await p.waitForSelector("#home.viva"); ok(Math.abs(await nomi() - prima) <= 2, `lampo: i nomi si spostano da ${prima} a ${await nomi()}`); } else ok(await p.evaluate(() => document.querySelector("main>section.attiva").id) === "now", "lampo: non arriva a now");
    await c.close();
  }));
}

// La sezione nascosta: l'occhio si apre se si sta fermi e si chiude se ci si muove; aperto del tutto, o da un'altra pagina, non disegna più. La pelle arriva fino ai bordi dello schermo.
async function occhio(b) {
  const conta = () => { window.disegni = 0; const f = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { if (this.canvas.className === "occhio") window.disegni++; return f.apply(this, a); }; const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return g.call(this, t, t === "webgl2" ? { ...o, preserveDrawingBuffer: true } : o); }; };
  const luce = p => p.evaluate(() => +getComputedStyle(document.querySelector("#unsaid .detto")).opacity), disegni = p => p.evaluate(() => window.disegni);
  await Promise.all([[{ viewport: { width: 1500, height: 640 } }, "largo"], [{ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, "telefono"], [{ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, "fermo"]].map(async ([o, come]) => {
    const c = await b.newContext(o), p = await c.newPage(), m = `occhio (${come}): `, err = []; p.on("pageerror", e => err.push(e.message)); await p.addInitScript(conta); await p.goto(base + "/#unsaid"); await p.waitForSelector("#unsaid.viva .occhio");
    if (come === "fermo") { await p.waitForTimeout(900); ok(await luce(p) > .9 && await disegni(p) <= 8, m + "con il movimento ridotto non è già aperto " + await luce(p) + " " + await disegni(p)); }
    ok(await quieta(p), m + "non smette di disegnare"); ok(await luce(p) > .9, m + "da fermi non si apre " + await luce(p));
    const s = await p.evaluate(() => { const d = document.querySelector("#unsaid .detto"), r = d.getBoundingClientRect(), t = document.querySelector("#unsaid .occhio").getBoundingClientRect(), li = document.querySelector("#unsaid .pensieri li:not([hidden])"); return { stesso: d.textContent === li.textContent.trim(), nascosto: d.getAttribute("aria-hidden"), dentro: r.left >= 0 && r.right <= innerWidth && r.top > 0 && r.bottom < innerHeight, copre: t.left <= 0 && t.right >= innerWidth && t.bottom >= innerHeight - document.querySelector(".barra").offsetHeight, larga: document.documentElement.scrollWidth - innerWidth }; });
    ok(s.stesso && s.nascosto === "true" && s.dentro && s.copre && s.larga <= 0, m + JSON.stringify(s));
    if (come === "largo") {
      // la palpebra di sotto sfiora l'iride senza tagliarla: scendendo dalla pupilla si incontrano il nero, il verde dell'iride e il rosa della palpebra
      const giu = await p.evaluate(() => { const t = document.querySelector("#unsaid .occhio"), k = document.createElement("canvas"); k.width = 1; k.height = 225; const g = k.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(t, t.width / 2 - 24, 0, 48, t.height, 0, 0, 1, 225); const d = g.getImageData(0, 0, 1, 225).data, v = Array.from({ length: 105 }, (_, y) => d.slice((y + 120) * 4, (y + 120) * 4 + 3)), nero = v.findLastIndex(([r, g, b]) => r + g + b < 40), resto = v.slice(nero + 1), verdi = resto.findLastIndex(([r, g]) => g > r + 6) + 1; return { nero, verde: resto.filter(([r, g]) => g > r + 6).length, rosa: resto.slice(verdi, verdi + 12).filter(([r, g]) => r > g + 14).length }; });
      ok(giu.nero > 0 && giu.verde >= 4 && giu.rosa >= 4, m + "sotto l'occhio non è reale " + JSON.stringify(giu));
      const lati = await p.evaluate(() => { const t = document.querySelector("#unsaid .occhio"), k = document.createElement("canvas"); k.width = 96; k.height = 45; const g = k.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(t, 0, 0, 96, 45); const d = g.getImageData(0, 0, 96, 45).data, v = []; for (const x of [0, 95]) for (let y = 0; y < 45; y++) { const i = (y * 96 + x) * 4; v.push([d[i], d[i + 1], d[i + 2], d[i + 3]]); } return { pieni: v.every(q => q[3] === 255), caldi: v.every(q => q[0] >= q[2] - 6), salto: Math.max(...v.map((q, i) => i % 45 ? Math.abs(q[0] - v[i - 1][0]) : 0)) }; });
      ok(lati.pieni && lati.caldi && lati.salto < 40, m + "ai lati si vede lo stacco " + JSON.stringify(lati));
      for (let i = 0; i < 12; i++) await p.mouse.move(300 + i * 60, 300 + (i % 2) * 40); await p.waitForTimeout(600); ok(await luce(p) < .3, m + "muovendosi non si chiude " + await luce(p));
      await p.evaluate(() => vai("now")); await p.waitForTimeout(200); const d = await disegni(p); await p.mouse.move(500, 500); await p.waitForTimeout(500); ok(await disegni(p) === d, m + "disegna anche da un'altra pagina");
    }
    ok(!err.length, m + err.join("; ")); await c.close();
  }));
  for (const [come, o] of [["senza WebGL2", {}], ["senza JavaScript", { javaScriptEnabled: false }]]) { const c = await b.newContext(o), p = await c.newPage(); if (!o.javaScriptEnabled && come === "senza WebGL2") await p.addInitScript(() => { delete window.WebGL2RenderingContext; }); await p.goto(base + "/#unsaid"); await p.waitForTimeout(300);
    ok(await p.evaluate(js => { const li = [...document.querySelectorAll("#unsaid .pensieri li")].filter(e => e.getBoundingClientRect().height); return !document.querySelector(".occhio") && (js ? li.length === 1 && li[0].getBoundingClientRect().width > 80 : !li.length); }, come === "senza WebGL2"), `occhio ${come}: non resta il pensiero scritto`); await c.close(); }
}

// Ogni scheda sta tutta nella finestra: niente da scorrere, e la barra resta ferma. In whoami case e nomi non si toccano. E la frase sotto il titolo di library apre il libro dei consigli.
async function finestra(b) {
  await Promise.all([[1440, 900], [1440, 789], [1366, 650], [1920, 1080], [1024, 700]].map(async ([w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.goto(base + "/#whoami"); await p.waitForTimeout(900);
    const s = await p.evaluate(() => { const R = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, q = e => document.querySelector(e).getBoundingClientRect(), N = [document.querySelector(".molo h3"), ...document.querySelectorAll(".recapiti li")].map(R), barra = q(".barra").top, colonna = q("header"); // la colonna del sito: dalla linea di includej a quella di 2026©
      return { scorre: document.documentElement.scrollHeight - innerHeight, urti: N.filter((a, i) => N.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length, testo: q(".presentazione").bottom < N[0].top, case: q(".molo canvas").bottom <= barra + 1, dentro: N.every(r => r.left >= colonna.left && r.right <= colonna.right + 1), larga: document.documentElement.scrollWidth - innerWidth }; });
    ok(s.scorre <= 0 && !s.urti && s.testo && s.case && s.dentro && s.larga <= 0, `finestra (${w}x${h}): ${JSON.stringify(s)}`); await c.close();
  }));
  // premendo Tab da una scheda all'altra: nessuna scorre, le voci della barra non si spostano e restano al centro
  const schede = [[1440, 900], [1440, 789], [1366, 650], [1920, 1080], [1024, 700], [900, 700]]; await Promise.all([0, 1].map(async g => { for (const [w, h] of schede.filter((_, i) => i % 2 === g)) {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(), V = []; await p.goto(base + "/");
    for (let i = 0; i < 7; i++) { if (i) await p.keyboard.press("Tab"); await p.waitForTimeout(350); V.push(await p.evaluate(() => { const E = document.documentElement, A = [...document.querySelectorAll(".barra .schede a")].map(a => a.getBoundingClientRect()); return { id: document.querySelector("section.attiva").id, giu: E.scrollHeight - innerHeight, lato: E.scrollWidth - innerWidth, voci: A.map(r => Math.round(r.left)).join(), mezzo: Math.round((A[0].left + A[6].right) / 2 - innerWidth / 2) }; })); }
    ok(V.map(v => v.id).join() === "home,whoami,projects,people,tools,now,library", `schede (${w}x${h}): ${V.map(v => v.id)}`); ok(V.every(v => v.giu <= 0 && v.lato <= 0), `schede (${w}x${h}): si deve scorrere ${JSON.stringify(V.map(v => [v.id, v.giu, v.lato]))}`);
    ok(new Set(V.map(v => v.voci)).size === 1 && V.every(v => Math.abs(v.mezzo) <= 1), `schede (${w}x${h}): la barra si sposta ${JSON.stringify(V.map(v => [v.voci, v.mezzo]))}`); await c.close();
  } }));
  await Promise.all([[1280, 800], [390, 844]].map(async ([w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, reducedMotion: "reduce" }), p = await c.newPage(), err = []; p.on("pageerror", e => err.push(e.message)); await p.goto(base + "/#library"); await p.waitForSelector("#library.viva .mensola .dorso"); await p.waitForTimeout(1500);
    await p.click(".lascia"); await p.waitForTimeout(700); const s = await p.evaluate(() => { const r = document.querySelector(".aperto").getBoundingClientRect(); return { aperto: !document.querySelector(".consiglia").matches(".chiuso"), si: r.bottom > 0 && r.top < innerHeight, visibile: getComputedStyle(document.querySelector("#c-titolo")).visibility }; });
    ok(s.aperto && s.si && s.visibile === "visible" && !err.length, `library, la frase non apre il libro (${w}): ${JSON.stringify(s)} ${err.join("; ")}`); await c.close();
  }));
}

// People, i disegni fini (Medusa, Chopin, il volante, il girasole). Con un orologio finto a 30 fotogrammi al secondo: la pagina di Chopin scivola di pochi pixel alla volta e le lettere non cambiano; chi se ne va resta intero finché l'onda non lo copre; tornandoci, la musica riprende da dove era. Il girasole sboccia aprendo la pagina, si volta verso il puntatore e poi sta fermo.
async function fini(b) {
  const nome = (n, p) => p.evaluate(n => document.querySelector(`[data-chi=${n}] button`).click(), n), senza = [];
  const orologio = async err => { const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); p.on("pageerror", e => err.push(e.message)); p.on("console", e => e.type() === "warning" && /people|webgl/i.test(e.text()) && err.push(e.text()));
    await p.addInitScript(attesa => { let t = 0, finto = false, coda = []; const vero = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); performance.now = () => finto ? t : vero(); window.requestAnimationFrame = f => finto ? coda.push(f) : raf(f); window.inizia = () => { t = vero(); finto = true; };
      window.avanza = dt => { t += dt; const q = coda; coda = []; q.forEach(f => f(t)); return coda.length; }; window.pronto = async n => { const m = document.querySelector(".mare").dataset; for (const fine = vero() + attesa; vero() < fine;) { if (m.chi === n && m.lettere === "fini") return true; avanza(1000 / 30); await new Promise(r => setTimeout(r, 25)); } return false; };
      window.foto = () => { const t = document.querySelector(".mare canvas"), k = foto.k ||= document.createElement("canvas"); k.width = t.width; k.height = t.height; const g = k.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#101314"; g.fillRect(0, 0, k.width, k.height); g.drawImage(t, 0, 0); const d = g.getImageData(0, 0, k.width, k.height).data, v = new Float32Array(k.width * k.height); for (let i = 0; i < v.length; i++) v[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; return { v, w: k.width, h: k.height }; };
      // quanto sono diverse due foto in un riquadro (0-1 di larghezza e altezza), con la seconda spostata a sinistra di s pixel; 0 = uguali
      window.scarto = (A, B, s = 0, [x0, y0, x1, y1] = [.3, .2, .7, .8]) => { let n = 0, q = 0; for (let y = A.h * y0 | 0; y < A.h * y1; y += 2) for (let x = A.w * x0 | 0; x < A.w * x1; x++) { n += Math.abs(A.v[y * A.w + x + s] - B.v[y * A.w + x]); q += A.v[y * A.w + x + s] + B.v[y * A.w + x]; } return n / q; }; }, ATTESA);
    return [c, p]; };
  await Promise.all([async () => {
    const err = [], [c, p] = await orologio(err); await p.goto(base + "/#people"); await p.waitForSelector("#people.viva .gente .su"); await p.waitForTimeout(400); await p.evaluate(() => inizia()); await p.waitForTimeout(100);
    await nome("chopin", p); ok(await p.evaluate(() => pronto("chopin")), "fini: Chopin non parte");
    const v = await p.evaluate(() => { for (let i = 0; i < 40; i++) avanza(1000 / 30); const passi = []; let A = foto(); for (let k = 0; k < 14; k++) { avanza(1000 / 30); const B = foto(); let meglio = 9, s = 0; for (let j = 0; j < 9; j++) { const e = scarto(A, B, j); if (e < meglio) { meglio = e; s = j; } } passi.push([s, meglio]); A = B; } let n = 0; while (avanza(1000 / 30) && n < 200) n++; window.P1 = foto(); return { passi, n, chi: document.querySelector(".gente .su").dataset.chi, luce: P1.v.reduce((a, x) => Math.max(a, x)) }; });
    ok(v.chi === "chopin" && v.luce > 120 && v.passi.every(([s, e]) => s >= 1 && s <= 4 && e < .05), "fini: la pagina di Chopin non scivola " + v.passi.map(([s, e]) => s + "px " + e.toFixed(2)).join(", ")); ok(v.n < 199, "fini: Chopin non si ferma mai");
    await nome("hotz", p); ok(await p.evaluate(() => pronto("hotz")), "fini: Hotz non parte");
    const h = await p.evaluate(() => { avanza(1000 / 30); avanza(1000 / 30); const P2 = foto(), lontano = scarto(P1, P2, 0, [.62, .3, .95, .95]); for (let i = 0; i < 40; i++) avanza(1000 / 30); const P3 = foto(); for (let i = 0; i < 20; i++) avanza(1000 / 30); const P4 = foto(); while (avanza(1000 / 30)); return { lontano, tutto: scarto(P1, P3), gira: scarto(P3, P4) }; });
    ok(h.lontano < .02, `fini: chi se ne va cambia prima che arrivi l'onda (${h.lontano.toFixed(2)})`); ok(h.tutto > .3 && h.gira > .05, `fini: il volante non si vede o non gira ${JSON.stringify(h)}`);
    await nome("chopin", p); await p.evaluate(() => pronto("chopin"));
    const r = await p.evaluate(() => { for (let i = 0; i < 45; i++) avanza(1000 / 30); const P5 = foto(); let meglio = 9, s = 0; for (let j = -160; j <= 160; j++) { const e = scarto(P1, P5, j, [.42, .25, .72, .75]); if (e < meglio) { meglio = e; s = j; } } return [s, meglio]; }); ok(r[0] > 20 && r[1] < .4, `fini: tornando su Chopin la musica non riprende da dove era (${r[0]}px, ${r[1].toFixed(2)})`);
    ok(!err.length, "fini: " + err.join("; ")); await c.close();
  }, async () => { // il girasole: l'orologio è finto da subito, così si vede sbocciare
    const err = [], [c, p] = await orologio(err); await p.addInitScript(() => inizia()); await p.goto(base + "/#people"); await p.waitForSelector("#people.viva .gente .su"); await p.waitForFunction(() => { const m = document.querySelector(".mare").dataset; return m.chi === "fibonacci" && m.lettere === "fini"; }, null, { timeout: ATTESA, polling: 40 }).catch(() => ok(false, "fini: il girasole non parte"));
    const g = await p.evaluate(() => { const vai = s => { for (let i = 0; i < s * 30; i++) avanza(1000 / 30); return foto(); }, fermati = () => { let n = 0; while (avanza(1000 / 30) && n < 300) n++; return n; }, mare = document.querySelector(".mare"), r = mare.querySelector("canvas").getBoundingClientRect();
      const guarda = ({ v, w, h }) => { let n = 0, x = 0; for (let j = 0; j < h; j += 2) for (let i = w * .2 | 0; i < w * .8; i += 2) { const l = v[j * w + i]; if (l > 70) { n += l; x += l * i; } } return { luce: n, x: x / n / w }; };
      const punta = x => mare.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX: r.x + r.width / 2 + x * r.height / 2, clientY: r.y + r.height * .5 }));
      const aperto = [.5, .7, 1.4].map(s => guarda(vai(s)).luce), fermo = fermati(), A = foto(); punta(-.7); const sinistra = guarda(vai(1)).x, B = foto(); punta(.7); const destra = guarda(vai(1)).x, C = foto(); mare.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" })); const via = fermati(); // quante immagini tiene insieme la stampa: una scheda video ne garantisce sedici
      const gl = mare.querySelector("canvas").getContext("webgl2"), P = gl.getParameter(gl.CURRENT_PROGRAM); let immagini = 0; for (let i = 0; i < gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i++) if (gl.getActiveUniform(P, i).type === gl.SAMPLER_2D) immagini++;
      return { aperto, fermo, via, sinistra, destra, volta: scarto(B, C), dafermo: scarto(A, B), immagini }; });
    ok(g.aperto[0] * 1.5 < g.aperto[1] && g.aperto[1] < g.aperto[2], "fini: il girasole non sboccia " + g.aperto.map(Math.round)); ok(g.fermo < 200 && g.via < 200, `fini: il girasole non si ferma (${g.fermo}, ${g.via})`); ok(g.destra > g.sinistra + .01 && g.volta > .15 && g.dafermo > .05, "fini: il girasole non segue il puntatore " + JSON.stringify(g)); ok(g.immagini > 9 && g.immagini <= 16, `fini: la stampa usa ${g.immagini} immagini`);
    ok(!err.length, "fini, girasole: " + err.join("; ")); await c.close();
  }, async () => { // la fotografia arriva tardi, o non arriva: il nome e la domanda cambiano subito, e il disegno comincia lo stesso con le lettere grandi
    let libera; const cancello = new Promise(r => libera = r), foto = p => p.locator(".mare canvas").screenshot().then(x => x.toString("base64")), vede = (p, chi, lettere) => p.waitForFunction(([c, l]) => { const m = document.querySelector(".mare").dataset; return m.chi === c && m.lettere === l; }, [chi, lettere], { timeout: ATTESA }).then(() => posa(p)).then(() => true, () => false);
    const apri = async (come, k) => { const c = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }), p = await c.newPage(); p.on("pageerror", e => senza.push(k + ": " + e.message)); await p.route("**/img/people/chopin.webp", come); await p.goto(base + "/#people"); await p.waitForSelector("#people.viva .gente .su"); await nome("chopin", p);
      ok(await p.evaluate(() => document.querySelector(".gente .su").dataset.chi === "chopin" && /same way twice/.test(document.querySelector(".dice").textContent)), `fini (${k}): la domanda non cambia subito`); return p; };
    const [giusta, lenta, manca] = await Promise.all([apri(r => r.continue(), "rete buona"), apri(r => cancello.then(() => r.continue()).catch(() => {}), "rete lenta"), apri(r => r.abort(), "senza fotografia")]);
    ok(await vede(giusta, "chopin", "fini"), "fini: il disegno di Chopin non arriva"); ok(await vede(lenta, "chopin", "grandi"), "fini: con la rete lenta si resta a guardare il disegno di prima"); const presto = await foto(lenta), g = await foto(giusta); libera();
    ok(await vede(lenta, "chopin", "fini") && await foto(lenta) === g && presto !== g, "fini: con la rete lenta il disegno di Chopin non arriva dopo"); ok(await vede(manca, "chopin", "grandi"), "fini: senza fotografia non si vede niente"); await nome("hotz", manca); ok(await vede(manca, "hotz", "fini"), "fini: senza la fotografia di Chopin non si passa agli altri");
    for (const p of [giusta, lenta, manca]) await p.context().close();
  }, async () => { // si passa su un nome quando il carattere non è ancora arrivato: la domanda cambia subito, e si comincia da quel disegno
    let libera; const cancello = new Promise(r => libera = r), c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), aspetta = f => p.waitForFunction(f, null, { timeout: ATTESA }).then(h => h.jsonValue(), () => ""); p.on("pageerror", e => senza.push("prima del carattere: " + e.message));
    await p.route("**/fonts/*", r => cancello.then(() => r.continue()).catch(() => {})); await p.goto(base + "/#people", { waitUntil: "domcontentloaded" }); await p.waitForSelector("#people.viva .gente button"); await p.locator('[data-chi="hotz"] button').hover();
    ok(await aspetta(() => /hands off/.test(document.querySelector(".dice").textContent)), "fini: senza il carattere la domanda non cambia"); libera(); const chi = await aspetta(() => document.querySelector(".mare").dataset.chi); ok(chi === "hotz", `fini: il nome scelto prima che arrivi il carattere si perde (${chi})`); await c.close();
  }].map(f => f())); ok(!senza.length, "fini: " + senza.join("; "));
}
// People: intorno ai nomi e ai bordi il disegno sfuma. Si guarda quanto cambia la luce da una striscia di 12px alla successiva, all'altezza di un nome: un salto grande è un rettangolo che si vede. I nomi stanno nella colonna e non si toccano.
async function sfumature(b) {
  await Promise.all([[1440, 900], [920, 760], [390, 844], [320, 640]].map(async ([w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900, reducedMotion: "reduce" }), p = await c.newPage(), m = `sfumature (${w}): `, err = []; p.on("pageerror", e => err.push(e.message));
    await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return g.call(this, t, t === "webgl2" ? { ...o, preserveDrawingBuffer: true } : o); }; }); await p.goto(base + "/#people"); await p.waitForSelector("#people.viva .gente .su"); await p.waitForTimeout(500);
    const s = await p.evaluate(() => { const R = [...document.querySelectorAll(".gente button")].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }), q = document.querySelector("#people h2").getBoundingClientRect(), T = []; R.forEach((a, i) => R.forEach((b, j) => { if (j > i && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 8 && b.top < a.bottom - 8) T.push(i + "-" + j); })); return { fuori: R.filter(r => r.left < q.left - 2 || r.right > q.right + 2).length, sopra: T.join() }; });
    ok(!s.fuori && !s.sopra, m + JSON.stringify(s));
    if (w === 1440) for (const [chi, vicino, limite] of [["chopin", "chopin", 10], ["chopin", "leonardo", 45], ["hotz", "leonardo", 26], ["rani", "caravaggio", 26]]) {
      await p.evaluate(chi => document.querySelector(`.gente [data-chi="${chi}"] button`).click(), chi); await p.waitForTimeout(900);
      const salto = await p.evaluate(vicino => { const t = document.querySelector("#people canvas"), T = t.getBoundingClientRect(), n = document.querySelector(`.gente [data-chi="${vicino}"] button`).getBoundingClientRect(), L = Math.floor(T.width / 12), d = t.width / T.width, piena = document.createElement("canvas"); piena.width = T.width; piena.height = 20; const z = piena.getContext("2d", { willReadFrequently: true }); z.fillStyle = "#101314"; z.fillRect(0, 0, T.width, 20); z.drawImage(t, 0, ((n.top + n.bottom) / 2 - 10 - T.top) * d, t.width, 20 * d, 0, 0, T.width, 20);
        const D = z.getImageData(0, 0, Math.floor(T.width), 20).data, W = Math.floor(T.width), v = Array.from({ length: L }, (_, i) => { let s = 0; for (let y = 0; y < 20; y++) for (let x = i * 12; x < i * 12 + 12; x++) { const o = (y * W + x) * 4; s += D[o] * .3 + D[o + 1] * .59 + D[o + 2] * .11; } return s / 240; }), da = Math.floor((n.left - T.left) / 12) - 3, a = Math.ceil((n.right - T.left) / 12) + 3; let max = 0; for (let i = Math.max(1, da); i < Math.min(L, a); i++) max = Math.max(max, Math.abs(v[i] - v[i - 1])); return Math.round(max); }, vicino); ok(salto < limite, `${m}con ${chi} intorno a ${vicino} c'è un bordo netto (${salto})`);
    }
    ok(!err.length, m + err.join("; ")); await c.close();
  }));
}

// L'occhio si apre con un movimento solo. Con un orologio finto a 30 fotogrammi al secondo si misura quanto cambia l'immagine da uno all'altro: un picco isolato è uno scatto, un vuoto in mezzo è una pausa. Una mano che trema di 2px non deve cambiare niente.
async function palpebra(b) {
  const c = await b.newContext({ viewport: { width: 760, height: 480 } }), p = await c.newPage(), err = []; p.on("pageerror", e => err.push(e.message));
  await p.addInitScript(() => { let t = 0, finto = false, coda = []; const vero = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); performance.now = () => finto ? t : vero(); window.requestAnimationFrame = f => finto ? coda.push(f) : raf(f); window.avanza = dt => { t += dt; const q = coda; coda = []; q.forEach(f => f(t)); }; window.inizia = () => { t = vero(); finto = true; }; });
  await p.goto(base + "/#now"); await p.evaluate(() => { inizia(); vai("unsaid"); }); await p.waitForSelector("#unsaid.desta .occhio", { timeout: ATTESA }).catch(() => ok(false, "palpebra: l'occhio si mostra prima di essere disegnato"));
  const V = await p.evaluate(async () => { const t = document.querySelector(".occhio"), k = document.createElement("canvas"); k.width = 190; k.height = 112; const g = k.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; let prima = null; const v = [];
    for (let i = 0; i < 200; i++) { if (i >= 40 && i < 110 && i % 12 === 0) dispatchEvent(new PointerEvent("pointermove", { clientX: 380 + (i % 24 ? 2 : 0), clientY: 230, pointerType: "mouse" })); avanza(1000 / 30); g.drawImage(t, 0, 0, 190, 112); const d = g.getImageData(0, 0, 190, 112).data, q = new Float32Array(190 * 112); for (let j = 0; j < q.length; j++) q[j] = d[j * 4] * .3 + d[j * 4 + 1] * .59 + d[j * 4 + 2] * .11; if (prima) { let s = 0; for (let j = 0; j < q.length; j++) s += Math.abs(q[j] - prima[j]); v.push(s / q.length); } prima = q; } return v; });
  const scatti = V.map((v, i) => [i, v, ((V[i - 2] ?? v) + (V[i - 1] ?? v) + (V[i + 1] ?? v) + (V[i + 2] ?? v)) / 4]).filter(([, v, m]) => v > 1.6 * m + .15).map(([i, v, m]) => `${((i + 1) / 30).toFixed(2)}s ${v.toFixed(2)} contro ${m.toFixed(2)}`); ok(!scatti.length, "palpebra: scatta a " + scatti.join(", "));
  const terzi = Array.from({ length: 19 }, (_, i) => V.slice(i * 10, i * 10 + 10).reduce((a, v) => a + v) / 10), via = terzi.findIndex(v => v > .5), vuoto = Math.min(...terzi.slice(via, 16)); ok(via > 0 && via < 9 && vuoto > .4, "palpebra: si ferma a metà " + terzi.map(v => v.toFixed(2)).join(" "));
  ok(!err.length, "palpebra: " + err.join("; ")); await c.close();
}

// Tutte le pagine nella stessa cornice: cambiando sezione il titolo, l'inizio del testo e la riga di mezzo restano dove sono. Con le barre di scorrimento vere, che di solito qui sono nascoste.
async function livelli(b) {
  const vero = await b.browserType().launch({ executablePath: process.env.CHROME, args: ["--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist"], ignoreDefaultArgs: ["--hide-scrollbars"] });
  await Promise.all([[1440, 900], [1920, 1080], [1366, 650], [1366, 540]].map(async ([width, height]) => { // l'ultima è bassa: qualche pagina scorre
    const c = await vero.newContext({ viewport: { width, height }, reducedMotion: "reduce" }), p = await c.newPage(), m = `livelli (${width}x${height}): `, V = {}; await p.goto(base + "/");
    for (const s of ["home", "whoami", "projects", "people", "tools", "now", "library", "unsaid"]) {
      await p.evaluate(s => vai(s), s); await p.waitForFunction(s => { const e = document.querySelector("#" + s); return e.matches(".attiva") && (!["home", "people", "tools", "library", "unsaid"].includes(s) || e.matches(".viva")); }, s); await p.waitForTimeout(500);
      V[s] = await p.evaluate(s => { const q = e => document.querySelector(e)?.getBoundingClientRect(), h = q(`#${s} h2`), mezzo = r => r && Math.round((r.top + r.bottom) / 2), primo = { home: "#home .intro", whoami: "#whoami .presentazione", projects: "#projects .perche", now: "#now h2 + *", tools: ".riva", library: ".scaffale" }[s], libri = [...document.querySelectorAll("#library .dorso")].map(e => e.getBoundingClientRect()).filter(r => r.height);
        return { lati: [q("header .nome").left, q("header > span").right, q(".barra a").left, q(".barra .neve").right].map(Math.round), scorre: innerWidth - document.documentElement.clientWidth, titolo: s === "home" || s === "unsaid" ? null : [h.left, h.top].map(Math.round), inizio: primo ? [q(primo).left, q(primo).top].map(Math.round) : null,
          meta: { home: mezzo(q("#home .palco")), people: mezzo(q(".mare")), tools: mezzo(q(".riva")), library: libri.length ? Math.round((Math.min(...libri.map(r => r.top)) + Math.max(...libri.map(r => r.bottom)) + 22) / 2) : 0 }[s] }; }, s);
    }
    const v = Object.values(V), uguali = (k, n = 1) => { const x = v.map(o => o[k]).filter(Boolean); return x.every(a => [a].flat().every((y, i) => Math.abs(y - [x[0]].flat()[i]) <= n)); };
    ok(uguali("lati", 0), m + "le linee ai lati si spostano " + JSON.stringify(v.map(o => o.lati))); if (height < 600) { ok(v.some(o => o.scorre) && v.some(o => !o.scorre), m + "la prova non vede la barra di scorrimento " + v.map(o => o.scorre)); return c.close(); }
    ok(uguali("titolo"), m + "i titoli non sono alla stessa altezza " + JSON.stringify(v.map(o => o.titolo))); ok(uguali("inizio", height < 700 ? 40 : 2), m + "le pagine non cominciano insieme " + JSON.stringify(v.map(o => o.inizio)));
    ok(uguali("meta", 6), m + "la riga di mezzo cambia " + JSON.stringify(v.map(o => o.meta))); await c.close();
  })); await vero.close();
}

// La home sta nella finestra senza scorrere, niente si sovrappone e niente diventa minuscolo.
async function schermata(b) {
  const misure = [[1280, 560], [1366, 650], [1440, 640], [1440, 720], [1536, 730], [1440, 899], [1512, 830], [1440, 900], [1920, 950], [1920, 1080], [1920, 1199], [1920, 1200], [2560, 1300], [900, 760], [768, 1024], [820, 1100], [360, 640], [390, 664], [390, 740], [430, 850]];
  await Promise.all([0, 1, 2].map(async g => { for (const [w, h] of misure.filter((_, i) => i % 3 === g)) {
    const tel = w < 641, c = await b.newContext({ viewport: { width: w, height: h }, isMobile: tel, hasTouch: tel, reducedMotion: "reduce" }), p = await c.newPage();
    await p.goto(base + "/");
    const m = await p.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect(), k = r("#home .colonna"), q = r("#home .palco"), H = r("header"), ali = innerWidth >= 900, piede = r("#home .piede"), sopra = getComputedStyle(document.querySelector("#home .piede")).position === "fixed"; // le coordinate sopra la *: stanno sotto il quadro, non sotto la colonna
      const pezzi = ["header", "#home .intro", ...(ali ? [] : ["#home .palco"]), "#home .voci", "#home .leggo", ...(sopra ? [] : ["#home .piede"]), ".barra"].map(r).filter(x => x.height);
      return { ali, scorre: document.documentElement.scrollHeight - innerHeight, larga: document.documentElement.scrollWidth - innerWidth, vuoti: [...pezzi.slice(1).map((x, i) => Math.round(x.top - pezzi[i].bottom)), sopra ? Math.round(piede.top - q.bottom) : 0],
        fianco: Math.round(q.left - k.right), destra: Math.round(q.right - H.right), sinistra: Math.round(k.left - H.left), corpo: parseFloat(getComputedStyle(document.querySelector("#home .intro")).fontSize), nome: parseFloat(getComputedStyle(document.querySelector("#home .voci b")).fontSize), quadro: Math.round(Math.min(q.width, q.height)),
        fuori: [...document.querySelectorAll("#home .voci :is(b, .n), #home .leggo a")].some(e => { const x = e.getBoundingClientRect(); return x.left < 0 || x.right > innerWidth; }), fondo: innerHeight - (piede.height ? piede : r("#home .leggo")).bottom };
    });
    ok(m.scorre <= 0 && m.larga <= 0 && !m.fuori && m.fondo >= 0, `${w}x${h}: la home non sta nella finestra ${JSON.stringify(m)}`);
    ok(m.vuoti.every(v => v >= 0), `${w}x${h}: pezzi sovrapposti ${JSON.stringify(m)}`);
    ok(m.sinistra === 0 && m.destra === 0 && (!m.ali || m.fianco >= 20), `${w}x${h}: quadro o colonna fuori dalle linee ${JSON.stringify(m)}`);
    ok(m.corpo >= 16 && m.nome >= 24 && m.quadro >= 180, `${w}x${h}: troppo piccolo ${JSON.stringify(m)}`);
    await c.close();
  } }));
  // finestra bassissima: si scorre, niente si taglia
  const c = await b.newContext({ viewport: { width: 1280, height: 420 } }), p = await c.newPage();
  await p.goto(base + "/");
  ok(await p.evaluate(() => document.documentElement.scrollHeight > innerHeight + 40 && document.documentElement.scrollWidth <= innerWidth), "420px: la home dovrebbe scorrere");
  await c.close();
}

async function koi(b) { // quando se ne va nuota fino al bordo: il tempo dipende da quanti fotogrammi riesce a fare chi prova
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));
  await p.goto(base + "/#home");
  // modo contenuto prima del clic: così Esc, senza R3, lo riporterebbe alla barra
  await p.focus("main>section.attiva a");
  ok((await p.evaluate(() => MODO.modo)) === "contenuto", "koi: prova non in modo contenuto");
  await p.click("button.nome");
  await p.waitForSelector("#koi-acqua", { timeout: 2000 }).catch(() => {});
  const su = await p.evaluate(() => ({
    tela: !!document.querySelector("#koi-acqua"),
    fuori: document.querySelectorAll("#contenuto .koi-testo").length,
  }));
  ok(su.tela, "koi: il clic sul nome non crea #koi-acqua");
  ok(su.fuori > 0, "koi: nessuna lettera del testo è segnata");
  await p.keyboard.press("Escape");
  const modoDopo = await p.evaluate(() => MODO.modo);
  ok(modoDopo === "contenuto", `koi: Esc con il koi nuota ha cambiato modo (ora ${modoDopo})`);
  await p.waitForSelector("#koi-acqua", { state: "detached", timeout: 15000 }).catch(() => {});
  const giu = await p.evaluate(() => ({ tela: !!document.querySelector("#koi-acqua"), segnati: document.querySelectorAll(".koi-testo").length }));
  ok(!giu.tela, "koi: dopo Esc il canvas non sparisce entro 15 s");
  ok(giu.segnati === 0, "koi: restano elementi koi-testo dopo l'uscita");
  // il clic sul nome fa partire, un secondo clic ferma
  await p.click("button.nome");
  await p.waitForSelector("#koi-acqua", { timeout: 2000 }).catch(() => {});
  await p.click("button.nome");
  await p.waitForSelector("#koi-acqua", { state: "detached", timeout: 15000 }).catch(() => {});
  ok(!(await p.evaluate(() => !!document.querySelector("#koi-acqua"))), "koi: il secondo clic sul nome non lo ferma");
  // Esc senza koi passa a site.js: da contenuto torna alla barra
  await p.focus("main>section.attiva a");
  await p.keyboard.press("Escape");
  ok((await p.evaluate(() => MODO.modo)) === "barra", "koi: Esc senza koi non è arrivato a site.js");
  // da tastiera: Invio sul nome avvia il koi, Invio di nuovo lo ferma
  await p.focus("button.nome");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#koi-acqua", { timeout: 2000 }).catch(() => {});
  ok(await p.evaluate(() => !!document.querySelector("#koi-acqua")), "koi: Invio sul nome non lo avvia");
  await p.keyboard.press("Enter");
  await p.waitForSelector("#koi-acqua", { state: "detached", timeout: 15000 }).catch(() => {});
  ok(!(await p.evaluate(() => !!document.querySelector("#koi-acqua"))), "koi: il secondo Invio sul nome non lo ferma");
  ok(err.length === 0, `koi pageerror: ${err.join("; ")}`);
  await c.close();

  // movimento ridotto: non parte
  const r = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const q = await r.newPage();
  await q.goto(base + "/#home");
  await q.click("button.nome");
  await q.waitForTimeout(400);
  ok(!(await q.evaluate(() => !!document.querySelector("#koi-acqua"))), "koi: con movimento ridotto è partito");
  await r.close();
}

// Il dito non è un mouse: nessun colore resta acceso dopo un tocco, e due tocchi vicini non ingrandiscono la pagina (home e library chiedono il secondo tocco). Con due dita invece si ingrandisce sempre
async function dito(b) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage();
  for (const via of ["/", "/one-door/", "/95-in-100/"]) {
    await p.goto(base + via); await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const nome = e => e.tagName.toLowerCase() + "." + (e.className.baseVal ?? e.className), stile = e => getComputedStyle(e), tutti = [...document.querySelectorAll("body *")], premi = tutti.filter(e => e.matches("a[href], button, summary")), senza = f => [...new Set(premi.filter(f).map(nome))].slice(0, 5);
      const mouse = [], cerca = (R, dentro) => { for (const x of R) { if (!dentro && (x.selectorText || "").replaceAll(":not(:hover)", "").includes(":hover")) mouse.push(x.selectorText); if (x.cssRules) cerca(x.cssRules, dentro || (x.conditionText || "").includes("hover: hover")); } }; for (const f of document.styleSheets) cerca(f.cssRules, false);
      const m = n => document.querySelector(`meta[name="${n}"]`)?.content || "", prova = document.createElement("i"); prova.style.color = m("theme-color"); document.body.append(prova); const barra = stile(prova).color, fondo = [document.documentElement, document.body].map(e => stile(e).backgroundColor).find(v => v !== "rgba(0, 0, 0, 0)"); prova.remove();
      return { mouse, doppio: senza(e => stile(e).touchAction !== "manipulation"), lampo: senza(e => stile(e).webkitTapHighlightColor !== "rgba(0, 0, 0, 0)"), scelta: senza(e => e.tagName === "BUTTON" && stile(e).userSelect !== "none"), pizzico: [...new Set(tutti.filter(e => !/auto|manipulation|pinch-zoom/.test(stile(e).touchAction)).map(nome))], bloccato: /user-scalable|maximum-scale/.test(m("viewport")), campi: tutti.filter(e => e.matches("input, textarea") && parseFloat(stile(e).fontSize) < 16).length, colore: barra === fondo && m("color-scheme") === "dark", testo: stile(document.body).webkitTextSizeAdjust || stile(document.body).textSizeAdjust };
    });
    ok(!r.mouse.length && !r.doppio.length && !r.lampo.length && !r.scelta.length && !r.pizzico.length && !r.bloccato && !r.campi && r.colore && r.testo === "100%", `il dito (${via}): ${JSON.stringify(r)}`);
  }
  // scrivendo dal telefono, Invio porta al campo dopo: anche dalla firma al perché, che lì sta sotto
  await p.goto(base + "/#library"); await p.waitForFunction(() => document.querySelector(".consiglia") && !document.querySelector(".chiuso"), null, { timeout: 15000 }).catch(() => {}); await p.fill("#c-da", "io"); await p.press("#c-da", "Enter"); const f = await p.evaluate(() => [document.activeElement.id, ...["c-titolo", "c-autore", "c-da"].map(i => document.getElementById(i).enterKeyHint)].join()); ok(f === "c-perche,next,next,next", `il dito: dalla firma, Invio porta a ${f}`);
  await c.close();
}

// Telefono, larghezze intermedie e senza JavaScript.
async function telefono(b) {
  const sezioni = ["home", "whoami", "projects", "people", "tools", "now", "library", "unsaid"];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));
  for (const id of sezioni) {
    await p.goto(base + "/#" + id);
    await p.waitForTimeout(150);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= 390, `390px #${id}: scrollWidth ${sw}`);
  }
  await p.goto(base + "/#home");
  const m = await p.evaluate(() => {
    const dim = e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
    const vis = e => getComputedStyle(e).display !== "none";
    const cols = new Set([...document.querySelectorAll("#home .voci li")].map(li => Math.round(li.getBoundingClientRect().left))).size;
    return {
      barra: vis(document.querySelector(".barra")), sopra: [...document.querySelectorAll("header nav a")].map(a => { const r = a.getBoundingClientRect(), x = (r.left + r.right) / 2, qui = y => document.elementFromPoint(x, y) === a; return [a.textContent, r.width + 16, [...Array(80).keys()].filter(qui).length]; }),
      nome: dim(document.querySelector("button.nome")), cols,
      hero: document.querySelector("#home .intro").getBoundingClientRect().right <= innerWidth,
    };
  });
  ok(!m.barra, "390px: la barra si vede");
  m.sopra.forEach(([t, w, h]) => ok(w >= 44 && h >= 44, `390px "${t}" ${w}x${h}: scomodo da toccare`));
  ok(m.nome[0] >= 44 && m.nome[1] >= 44, `390px .nome ${m.nome}`);
  ok(m.cols === 2, `390px nomi: ${m.cols} colonne`);
  ok(m.hero, "390px: intro più largo della finestra");
  // sicurezza: uno script scritto dentro la pagina non parte, e il sito non chiede niente ad altri
  ok(await p.evaluate(() => { try { const e = document.createElement("script"); e.textContent = "window.intruso = 1"; document.body.append(e); e.remove(); } catch (e) { /* fermato ancora prima (Trusted Types) */ } return !window.intruso; }), "sicurezza: uno script scritto dentro la pagina parte");
  ok(await p.evaluate(() => performance.getEntriesByType("resource").every(r => new URL(r.name).origin === location.origin)), "sicurezza: richieste ad altri siti");
  // senza barra si gira lo stesso: da un nome alla sezione (il primo tocco lo mostra, il secondo apre), poi /home e /whoami dalla testata
  const attiva = () => p.evaluate(() => document.querySelector("main>section.attiva").id);
  for (const [dove, id] of [['.voci a[href="#projects"]', "home"], ['.voci a[href="#projects"]', "projects"], ['header a[href="#home"]', "home"], ['header a[href="#whoami"]', "whoami"], ['header a[href="#home"]', "home"]]) {
    await p.tap(dove);
    ok(await attiva() === id, `telefono: toccando ${dove} si va a ${await attiva()}`);
  }
  await p.setViewportSize({ width: 844, height: 390 });
  ok(await p.evaluate(() => getComputedStyle(document.querySelector(".barra")).display === "none" && document.documentElement.scrollWidth <= innerWidth), "telefono girato: la barra si vede o la pagina scorre di lato");
  ok(err.length === 0, `telefono pageerror: ${err.join("; ")}`);
  await c.close();

  // 320px: niente scorrimento orizzontale (ritratti)
  const s = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  const q = await s.newPage();
  for (const id of ["home", "whoami"]) {
    await q.goto(base + "/#" + id);
    await q.waitForTimeout(150);
    const sw = await q.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= 320, `320px #${id}: scrollWidth ${sw}`);
  }
  await s.close();

  // 780 e 1024: la barra sta nella finestra, .neve visibile a destra, nessuno scorrimento della pagina
  for (const w of [780, 1024]) {
    const d = await b.newContext({ viewport: { width: w, height: 800 } });
    const r = await d.newPage();
    for (const id of ["home", "whoami"]) {
      await r.goto(base + "/#" + id);
      await r.waitForTimeout(150);
      const v = await r.evaluate(() => {
        const n = document.querySelector(".barra .neve").getBoundingClientRect();
        return { sw: document.documentElement.scrollWidth, iw: innerWidth, dentro: n.left >= 0 && n.right <= innerWidth && n.width > 0,
          num: [...document.querySelectorAll(".barra .num")].every(e => getComputedStyle(e).display !== "none") };
      });
      ok(v.sw <= v.iw, `${w}px #${id}: scrollWidth ${v.sw} > ${v.iw}`);
      ok(v.dentro, `${w}px #${id}: .neve non interamente nella finestra`);
      ok(v.num, `${w}px: i numeri sono spariti`);
    }
    await d.close();
  }

  // senza JavaScript: tutte le sezioni di seguito, niente riquadro libri, email in chiaro
  const n = await b.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const z = await n.newPage();
  await z.goto(base + "/");
  const j = await z.evaluate(() => ({
    sez: [...document.querySelectorAll("main>section")].map(s => getComputedStyle(s).display !== "none"),
    leggo: getComputedStyle(document.querySelector(".leggo")).display,
    mail: (a => a.textContent === a.dataset.u + " [at] " + a.dataset.d)(document.querySelector("a.mail")),
  }));
  ok(j.sez.length === 8 && j.sez.every((v, i) => v === (i < 7)), `senza JS: sezioni visibili ${JSON.stringify(j.sez)}`);
  ok(j.leggo === "none", `senza JS: .leggo display ${j.leggo}`);
  ok(j.mail, "senza JS: l'indirizzo scritto con [at] non è quello vero");
  await n.close();
}

// Revisione finale: fuoco dai nomi della home, link a fondo pagina, accessibilità, barra stretta, senza JS.
async function revisione(b) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage(), err = [];
  p.on("pageerror", e => err.push(e.message));

  // I1: Invio su un nome della home porta il fuoco nella nuova sezione, in modo contenuto
  await p.goto(base + "/");
  await p.keyboard.press("ArrowDown");
  await p.focus('#home .voci a[href="#tools"]');
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => document.querySelector("#tools").classList.contains("attiva"));
  await p.waitForTimeout(100);
  const f = await p.evaluate(() => ({ modo: MODO.modo, dentro: !!document.activeElement.closest("#tools") }));
  ok(f.dentro, `nome+Invio: fuoco fuori da #tools ${JSON.stringify(f)}`);
  ok(f.modo === "contenuto", `nome+Invio: modo ${f.modo}`);
  await p.keyboard.press("Escape");
  ok((await p.evaluate(fuoco)).inBarra, "nome+Invio: Esc non torna alla barra");
  // dalla barra il fuoco resta sulla barra
  await p.keyboard.press("Tab");
  const fb = await p.evaluate(() => ({ b: !!document.activeElement.closest(".barra"), modo: MODO.modo }));
  ok(fb.b && fb.modo === "barra", `Tab dalla barra: ${JSON.stringify(fb)}`);

  // I2: apertura diretta con hash: la pagina parte dall'alto (anche con una sezione più alta della finestra)
  for (const id of ["home", "library", "whoami"]) {
    await p.goto(base + "/#" + id);
    await p.waitForTimeout(400);
    const y = await p.evaluate(() => scrollY);
    ok(y === 0, `apertura /#${id}: scrollY ${y}`);
  }

  await p.goto(base + "/#home");
  // M6: descrizione del nome, aria-current, «*» fuori dal nome accessibile
  const a11 = await p.evaluate(() => ({
    desc: document.querySelector("button.nome").getAttribute("aria-description"),
    correnti: [...document.querySelectorAll(".barra a")].filter(a => a.getAttribute("aria-current") === "page").map(a => a.getAttribute("href")),
    dopo: getComputedStyle(document.querySelector(".barra a.on"), "::after").content,
  }));
  ok(a11.desc === "a koi swims by", `nome aria-description "${a11.desc}"`);
  ok(JSON.stringify(a11.correnti) === '["#home"]', `aria-current ${JSON.stringify(a11.correnti)}`);
  ok(/\/\s*""$/.test(a11.dopo), `«*» senza testo alternativo vuoto: ${a11.dopo}`);
  await p.keyboard.press("2");
  const cur = await p.evaluate(() => [...document.querySelectorAll(".barra a")].filter(a => a.getAttribute("aria-current") === "page").map(a => a.getAttribute("href")));
  ok(JSON.stringify(cur) === '["#projects"]', `aria-current dopo 2: ${JSON.stringify(cur)}`);

  // M2: la barra sta nella sua larghezza anche con la voce attiva più larga
  for (const w of [660, 700, 745, 760, 960, 1000, 1120, 1150, 1600]) {
    await p.setViewportSize({ width: w, height: 800 });
    for (const id of ["home", "library"]) {
      await p.goto(base + "/#" + id);
      await p.waitForTimeout(100);
      const v = await p.evaluate(() => { const e = document.querySelector(".barra"); return { sw: e.scrollWidth, cw: e.clientWidth, pg: document.documentElement.scrollWidth, iw: innerWidth }; });
      ok(v.sw <= v.cw, `${w}px #${id}: la barra trabocca (${v.sw} > ${v.cw})`);
      ok(v.pg <= v.iw, `${w}px #${id}: la pagina scorre in orizzontale`);
    }
  }
  ok(err.length === 0, `revisione pageerror: ${err.join("; ")}`);
  await c.close();

  // M5: senza JS .neve non si mostra, i nomi sono link con la loro descrizione e il nome non sembra un bottone
  const n = await b.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const z = await n.newPage();
  await z.goto(base + "/");
  const j = await z.evaluate(() => ({ link: [...document.querySelectorAll("#home .voci a")].filter(a => [...a.children].every(e => e.getClientRects().length && getComputedStyle(e).opacity > .5 && getComputedStyle(e).color !== "rgba(0, 0, 0, 0)")).map(a => a.getAttribute("href") + a.querySelector(".n").textContent + a.querySelector("b").textContent).join(), neve: getComputedStyle(document.querySelector(".neve")).display,
    cursore: getComputedStyle(document.querySelector("button.nome")).cursor }));
  ok(j.neve === "none" && j.link === ["whoami", "projects", "people", "tools", "now", "library"].map((n, i) => `#${n}0${i + 1}.${n}`).join(), `senza JS: neve ${j.neve}, nomi ${j.link}`);
  ok(j.cursore !== "pointer", `senza JS: il nome ha il cursore ${j.cursore}`);
  await n.close();
}

// Accessibilità: un titolo principale e nessun salto fra i livelli, tutto il testo dentro un punto di riferimento, le zone che scorrono di lato raggiungibili
// da tastiera e, nelle pagine lunghe, contrasto vero (colore per opacità) mentre si scende.
async function accesso(b) {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 });
    for (const u of ["/", "/#whoami", "/#projects", "/#people", "/#tools", "/#now", "/#library", "/#unsaid", "/one-door/", "/95-in-100/"]) {
      const p = await c.newPage(), m = `${u} a ${w}px: `; await p.goto(base + u); await p.waitForTimeout(u.endsWith("0/") ? 900 : 300);
      const r = await p.evaluate(() => {
        const si = e => e.checkVisibility({ visibilityProperty: true }), dice = e => e.tagName.toLowerCase() + "." + e.className + " «" + e.textContent.trim().slice(0, 24) + "»";
        const H = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(si).map(e => +e.tagName[1]), scorre = e => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1 || /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1; };
        return { H: H.join(""), fuori: [...document.body.children].filter(e => !e.matches("header,nav,main,footer,script,noscript,.salta,[aria-hidden=true]") && si(e) && e.textContent.trim()).map(dice),
          mute: [...document.body.querySelectorAll("*")].filter(e => si(e) && scorre(e) && e.tabIndex < 0 && !e.querySelector("a[href],button,input,textarea,[tabindex='0']")).map(dice) };
      });
      ok(/^1[^1]*$/.test(r.H) && [...r.H].every((l, i, A) => !i || +l <= +A[i - 1] + 1), m + "livelli dei titoli " + r.H); ok(!r.fuori.length, m + "testo fuori dai punti di riferimento: " + r.fuori); ok(!r.mute.length, m + "scorrono ma non si raggiungono con Tab: " + r.mute);
      if (!u.includes("#") && u !== "/") {
        const poco = await p.evaluate(async () => {
          const due = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), lin = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
          const num = s => { const n = s.match(/[\d.]+/g).map(Number); return n.length < 4 ? [...n, 1] : n; }, su = (a, b, o) => a.slice(0, 3).map((v, i) => v * o + b[i] * (1 - o)), out = {}, pagina = num(getComputedStyle(document.body).backgroundColor);
          const T = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), nodi = []; /* .lei: la parola tolta, sbiadita apposta */ while (T.nextNode()) if (T.currentNode.textContent.trim() && !T.currentNode.parentElement.closest("script,noscript,style,.salta,.lei")) nodi.push(T.currentNode);
          for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(innerHeight * .3)) {
            scrollTo({ top: y, behavior: "instant" }); await due();
            for (const n of nodi) {
              const e = n.parentElement; if (!e) continue; const q = e.getBoundingClientRect(); if (q.bottom < 0 || q.top > innerHeight || !q.width || !e.checkVisibility({ visibilityProperty: true })) continue;
              let o = 1, f = null, of = 1; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x), b = num(s.backgroundColor); if (!f && b[3] === 1) { f = b; of = 1; } o *= +s.opacity; if (f) of *= +s.opacity; }
              if (o < .06) continue; const s = getComputedStyle(e), t = num(e.closest("svg") ? s.fill : s.color); if (t.length < 3) continue;
              const dietro = su(f || pagina, pagina, of), davanti = su(su(t, f || pagina, t[3] * o / of), pagina, of), k = (Math.max(L(dietro), L(davanti)) + .05) / (Math.min(L(dietro), L(davanti)) + .05), px = parseFloat(s.fontSize);
              if (k < (px >= 24 || px >= 18.66 && +s.fontWeight >= 700 ? 3 : 4.5)) { const id = n.textContent.trim().slice(0, 22); if (!out[id] || k < out[id]) out[id] = Math.round(k * 100) / 100; }
            }
          } return Object.entries(out).sort((a, b) => a[1] - b[1]);
        });
        ok(!poco.length, m + `contrasto basso in ${poco.length} punti: ${JSON.stringify(poco.slice(0, 4))}`);
      }
      await p.close();
    }
    await c.close();
  }
}

// Ritocchi di Dejan: colonna centrata, titoli senza «#»; e «6↓» senza corsa con hashchange.
async function ritocchi(b) {
  for (const w of [1280, 1600, 900]) {
    const c = await b.newContext({ viewport: { width: w, height: 800 } });
    const p = await c.newPage();
    await p.goto(base + "/");
    await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const h = document.querySelector("header").getBoundingClientRect();
      const g = document.querySelector("#home").getBoundingClientRect();
      const mezzo = s => { const r = document.querySelector(s).getBoundingClientRect(); return (r.left + r.right) / 2; };
      return { sx: h.left, dx: innerWidth - document.documentElement.clientWidth + (document.documentElement.clientWidth - h.right), gl: g.left, gr: g.right, hr: h.right, w: h.width, barra: mezzo(".barra .schede"), nav: mezzo("header nav") };
    });
    ok(Math.abs(m.sx - (w - m.hr)) <= 2, `${w}px: spazio ai lati diverso ${JSON.stringify(m)}`);
    ok(Math.abs(m.gl + m.gr - m.sx - m.hr) <= 2 && m.gl >= 40 && m.gr - m.gl <= 1120, `${w}px: la home non è al centro ${JSON.stringify(m)}`);
    if (w >= 1280) ok(m.sx >= 90 && Math.abs(m.sx - m.gl) <= 1, `${w}px: testata e home non partono dallo stesso bordo ${JSON.stringify(m)}`);
    ok(Math.abs(m.barra - w / 2) <= 1, `${w}px: le voci della barra non sono al centro (${m.barra} vs ${w / 2})`); ok(Math.abs(m.nav - w / 2) <= 1, `${w}px: /home e /whoami non sono al centro (${m.nav})`);
    if (w === 1280) {
      const t = await p.evaluate(() => [...document.querySelectorAll("main h2")].filter(h => h.textContent.includes("#")).map(h => h.textContent));
      ok(t.length === 0, `titoli con «#»: ${JSON.stringify(t)}`);
      // «7» e «↓» nello stesso istante: hashchange arriva dopo e non deve spostare il fuoco dal link scelto
      await p.evaluate(() => {
        for (const k of ["6", "ArrowDown"]) document.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        window.__dopo = document.activeElement;
      });
      await p.waitForTimeout(150);
      const f = await p.evaluate(() => ({ stesso: document.activeElement === window.__dopo, dentro: !!document.activeElement.closest("#library") }));
      ok(f.stesso && f.dentro, `6↓: hashchange ha spostato il fuoco ${JSON.stringify(f)}`);
    }
    await c.close();
  }
}

// Con poca rete niente si sposta da solo: né aprendo il sito, né arrivando dritti a una sezione, né passandoci dalla home. Script e immagini arrivano apposta in ritardo, a pagina già disegnata.
// E il telefono scarica i quadri della home a metà grandezza, che devono restare la copia di quelli grandi.
async function lenta(b) {
  const tel = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, basso = { ...tel, viewport: { width: 360, height: 640 } }, pc = { viewport: { width: 1440, height: 900 } }, TUTTE = ["", "#whoami", "#projects", "#people", "#tools", "#now", "#library", "#unsaid"];
  const prove = [...TUTTE.flatMap(s => [[tel, s], [pc, s]]), [basso, ""], [basso, "#library"], ...["whoami", "projects", "people", "tools", "library", "unsaid"].map(s => [tel, s])]; // senza #: ci si passa dalla home
  await Promise.all([0, 1, 2, 3].map(async () => { while (prove.length) {
    const [o, dove] = prove.shift(), passa = dove && dove[0] !== "#", c = await b.newContext(o), p = await c.newPage(), m = `lenta (${o.viewport.width}, ${passa ? "dalla home a " : ""}${dove || "home"}): `, err = []; p.on("pageerror", e => err.push(e.message));
    const dopo = ms => async r => { await new Promise(f => setTimeout(f, ms)); await r.continue().catch(() => {}); }; await p.route(u => /\.js$/.test(u.pathname) && !/subito/.test(u.pathname), dopo(700)); await p.route(u => /\/img\//.test(u.pathname), dopo(700));
    await p.addInitScript(() => { window.salti = []; new PerformanceObserver(l => { for (const e of l.getEntries()) salti.push([e.value, e.sources.slice(0, 3).map(s => { const n = s.node && (s.node.nodeType === 3 ? s.node.parentElement : s.node); return (n ? n.tagName.toLowerCase() + "." + n.className : "?") + " " + Math.round(s.previousRect.y) + "→" + Math.round(s.currentRect.y); }).join(", ")]); }).observe({ type: "layout-shift", buffered: true }); });
    await p.goto(base + "/" + (passa ? "" : dove)); if (passa) { await p.evaluate(s => { salti.length = 0; vai(s); }, dove); } await p.waitForTimeout(2600);
    const S = await p.evaluate(() => salti), somma = S.reduce((a, [v]) => a + v, 0); ok(somma < .01, `${m}la pagina si sposta (${somma.toFixed(3)}) ${S.filter(([v]) => v > .002).map(([, q]) => q).slice(0, 3).join(" ; ")}`); ok(!err.length, m + err.join("; ")); await c.close();
  } }));
  const c = await b.newContext(tel), p = await c.newPage(), presi = []; p.on("request", r => { if (/img\/home\//.test(r.url())) presi.push(r.url().split("/").pop()); }); await p.goto(base + "/");
  ok(presi.length === 7 && presi.every(n => /-tel\.webp$|^forme/.test(n)), "lenta: sul telefono i quadri non sono quelli piccoli " + presi.join(" "));
  const copie = await p.evaluate(async nomi => { const prendi = async n => { const r = await fetch(`img/home/${n}.webp`), q = await r.blob(), i = await createImageBitmap(q), t = document.createElement("canvas"); t.width = t.height = 48; const g = t.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, 48, 48); return { w: i.width, h: i.height, kb: q.size / 1024, d: g.getImageData(0, 0, 48, 48).data }; };
    return Promise.all(nomi.map(async n => { const [a, z] = await Promise.all([prendi(n), prendi(n + "-tel")]); let s = 0; for (let i = 0; i < a.d.length; i += 4) for (let k = 0; k < 3; k++) s += Math.abs(a.d[i + k] * a.d[i + 3] - z.d[i + k] * z.d[i + 3]) / 255; return { n, meta: z.w === a.w >> 1 && z.h === a.h >> 1, diverso: s / (a.d.length * .75), kb: z.kb }; })); }, ["whoami", "projects", "people", "tools", "now", "library"]);
  for (const q of copie) ok(q.meta && q.diverso < 4, `lenta: ${q.n}-tel.webp non è la metà di ${q.n}.webp (diverso di ${q.diverso.toFixed(1)}): va rifatto`); const kb = copie.reduce((a, q) => a + q.kb, 0); ok(kb < 450, `lenta: i quadri del telefono pesano ${kb.toFixed(0)} KB`); await c.close();
}

// Fermo vuol dire fermo: se nessuno tocca niente, dopo un po' nessuna pagina chiede più fotogrammi (chi ne chiede sempre scalda il computer e scarica il telefono). L'occhio no: si apre proprio quando si sta fermi.
async function ozio(b, anche = []) {
  const coda = [{ width: 1440, height: 900 }, { width: 390, height: 844 }].flatMap(v => ["#home", "#whoami", "#projects", "#people", "#tools", "#now", "#library", "one-door/", "95-in-100/", ...anche].map(dove => [v, dove]));
  await Promise.all([0, 1, 2].map(async () => { while (coda.length) {
    const [viewport, dove] = coda.shift(), tel = viewport.width < 600, c = await b.newContext({ viewport, isMobile: tel, hasTouch: tel }), p = await c.newPage();
    await p.addInitScript(() => { window.ultimo = 0; const r = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => { ultimo = performance.now(); return r(f); }; });
    await p.goto(base + "/" + dove); ok(await p.waitForFunction(() => performance.now() > 2500 && performance.now() - ultimo > 1000, null, { timeout: ATTESA, polling: 200 }).then(() => true, () => false), `ozio (${viewport.width}, ${dove}): non si ferma mai`); await c.close();
  } }));
}

// Senza una scheda video Chrome la imita con il processore: un fotogramma può durare secondi, e la home resterebbe bloccata. Ogni sezione deve mostrare subito la sua versione semplice.
async function imitata() {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--enable-unsafe-swiftshader"] });
  await Promise.all([["home", "#home.semplice"], ["people", "#people:not(:has(.mare))"], ["tools", "#tools:not(:has(.riva))"], ["library", "#library:not(:has(.scaffale))"], ["unsaid", "#unsaid:not(:has(.occhio))"]].map(async ([dove, semplice]) => {
    const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), err = []; p.on("pageerror", e => err.push(e.message)); await fissa(c, "2026-07-01T12:00");
    await p.addInitScript(() => { window.bloccata = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) bloccata = Math.max(bloccata, e.duration); }).observe({ entryTypes: ["longtask"] }); });
    await p.goto(base + "/#" + dove); const si = await p.waitForSelector(semplice, { state: "attached", timeout: 6000 }).then(() => true, () => false); await p.waitForTimeout(600); const r = await p.evaluate(d => ({ bloccata: Math.round(bloccata), testo: document.querySelector("#" + d).innerText.trim().length }), dove);
    ok(si && r.testo > 20 && r.bloccata < 700, `imitata: ${dove} ${si ? "" : "non è quella semplice, "}bloccata per ${r.bloccata} ms, ${r.testo} caratteri`); ok(!err.length, `imitata: ${dove} ${err.join("; ")}`); await c.close();
  })); await b.close();
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist"] }); // senza scheda video disegna Mesa, quattro volte più svelto di quello di Chrome
  // la home è pronta quando i nomi sono dipinti (.viva) o quando ripiega sull'indice semplice: ogni goto e reload la aspetta
  const aspetta = pg => { for (const k of ["goto", "reload"]) { const f = pg[k].bind(pg); pg[k] = async (...x) => { const r = await f(...x); await pg.waitForFunction(() => { const h = document.querySelector("#home"); return !h || !document.documentElement.classList.contains("js") || h.matches(":not(.attiva), .viva, .semplice"); }, null, { timeout: 15000 }).catch(() => ok(false, "home: non è mai pronta")); return r; }; } return pg; };
  const contesto = b.newContext.bind(b), pagina = b.newPage.bind(b);
  b.newContext = async (...x) => { const c = await contesto(...x), n = c.newPage.bind(c); c.newPage = async () => aspetta(await n()); return c; };
  b.newPage = async (...x) => aspetta(await pagina(...x));
  // Le prove girano in luglio, così la neve d'inverno non parte da sola (stagione() sceglie la sua data).
  const nuovo = b.newContext.bind(b);
  // Ogni errore non gestito conta, in qualunque area e qualunque pagina
  const errori = new Set();
  b.newContext = async o => { const c = await nuovo(o); c.on("weberror", w => { const e = w.error(), m = (e.stack || e.message || String(e)).split("\n").slice(0, 2).join(" ").slice(0, 200); if (!errori.has(m)) { errori.add(m); ok(false, "errore nella pagina: " + m); } }); await fissa(c, "2026-07-01T12:00"); return c; };
  // terzo argomento facoltativo: solo queste aree, es. neve,koi (per lanciarle in parallelo)
  const aree = { navigazione, misteri, porta, casette, aurora, progetti, unaporta, novantacinque, progettidito, indirizzo, quadri, libreria, tocco, neve, stagione, prompt, attrezzi, people, fini, livelli, lampo, finestra, sfumature, occhio, palpebra, dove, schermata, koi, telefono, revisione, ritocchi, accesso, dito, lenta, ozio, imitata };
  const scelte = process.argv[3] ? process.argv[3].split(",") : Object.keys(aree);
  for (const a of scelte) {
    if (!aree[a]) throw new Error("area sconosciuta: " + a);
    await aree[a](b);
  }
  await b.close();
  console.log(`fallimenti ${falli.length}`);
  falli.slice(0, 30).forEach(f => console.log(" - " + f));
  process.exit(falli.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
