// La pagina lunga della seconda domanda (95-in-100/): la mappa delle parole, i grafici e la riparazione.
// I conti stanno in js/rete.js, le parole in js/parole.js. Niente si muove da solo: tutto parte da un tocco o dal passaggio.
// la regola di sicurezza della pagina accetta HTML solo da «pagina» (Trusted Types): qui entrano solo frasi scritte in questo file
const H = (window.trustedTypes || { createPolicy: (_, regola) => regola }).createPolicy("pagina", { createHTML: s => s });
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const stile = getComputedStyle(document.documentElement), tinta = n => stile.getPropertyValue("--" + n).trim();
  const quando = (e, f) => new IntersectionObserver((v, o) => { if (v.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: "500px" }).observe(e);
  const premi = (gruppo, b) => gruppo.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));

  // ---- i numeri della prova stanno nelle due tabelle in fondo alla pagina: i grafici leggono da lì
  const cifre = c => (c.textContent.replace(/−/g, "-").replace(/,/g, "").match(/-?\d+(\.\d+)?/g) || []).map(Number), righe = id => $$(id + " tr").map(r => [...r.cells].map(cifre));
  const colonna = (id, k) => righe(id).map(r => r[k]), una = (id, k) => colonna(id, k).map(v => v[0]), P = una("#tabella", 0);
  const D = { redis: { nome: "Redis", dopo: una("#tabella", 2), mai: una("#tabella", 3) }, vespa: { nome: "Vespa", dopo: una("#tabella", 4), mai: una("#tabella", 5) } };
  const perse = k => { const c = colonna("#perse", k); return { y: c.map(v => v[0]), min: c.map(v => v[1] ?? v[0]), max: c.map(v => v[2] ?? v[0]) }; };   // media, migliore e peggiore
  const insieme = (id, ks) => { const v = P.map(p => { const r = righe(id).find(r => r[0][0] === p); return r ? ks.flatMap(k => r[k]) : []; }); return { y: v.map(a => a.length ? a.reduce((s, x) => s + x) / a.length : undefined), min: v.map(a => a.length ? Math.min(...a) : undefined), max: v.map(a => a.length ? Math.max(...a) : undefined) }; };   // più prove di una sola volta: la media e i due estremi

  // ---- la mappa: quante parole ci stanno, e dove, senza che si coprano
  const CORPO = 11, RIGA = 15, W = PAROLE.w;
  let V, Q;
  const vettori = () => { if (!V) { V = Rete.vettori(PAROLE.v, W.length); Q = Rete.vettori(PAROLE.qv, PAROLE.q.length); } };

  let ultima = {};
  function disponi(w, h, g) {
    if (ultima.w === w) return ultima;   // le due mappe sono la stessa
    const n = Math.min(W.length, Math.round(w * h / 1450)), l = [], x = [], y = [];
    for (let i = 0; i < n; i++) { l[i] = g.measureText(W[i]).width / 2 + 3; x[i] = 20 + PAROLE.x[i] / 999 * (w - 40); y[i] = 14 + PAROLE.y[i] / 999 * (h - 28); }
    for (let giro = 0, mosse = 1; giro < 140 && mosse; giro++) {
      mosse = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const dx = x[j] - x[i], ox = l[i] + l[j] - Math.abs(dx); if (ox <= 0) continue;
        const dy = y[j] - y[i], oy = RIGA - Math.abs(dy); if (oy <= 0) continue;
        mosse++; const giu = dy || (i % 2 ? 1 : -1), qua = dx || 1;
        if (oy * 1.6 < ox) { y[i] -= Math.sign(giu) * oy * .52; y[j] += Math.sign(giu) * oy * .52; } else { x[i] -= Math.sign(qua) * ox * .52; x[j] += Math.sign(qua) * ox * .52; }
      }
      for (let i = 0; i < n; i++) { x[i] = Math.min(w - l[i] - 4, Math.max(l[i] + 4, x[i])); y[i] = Math.min(h - 10, Math.max(10, y[i])); }
    }
    // chi si copre ancora lascia il posto: k dice quale parola dell'elenco è la i-esima della mappa
    const k = []; for (let i = 0; i < n; i++) if (k.every(j => Math.abs(x[i] - x[j]) >= l[i] + l[j] - 4 || Math.abs(y[i] - y[j]) >= 12)) k.push(i);
    return ultima = { w, h, k, n: k.length, l: k.map(i => l[i]), x: k.map(i => x[i]), y: k.map(i => y[i]) };
  }

  function mappa(id, dipingi, scelta) {
    const c = $(id), g = c.getContext("2d"), m = { c, g, w: 0, h: 0, n: 0, k: [], x: [], y: [], l: [], sotto: -1, nome: i => W[m.k[i]] };
    m.misura = () => {
      const w = c.parentElement.clientWidth; if (w === m.w) return false;
      const h = w < 700 ? 540 : 560, d = devicePixelRatio || 1;
      c.width = w * d; c.height = h * d; c.style.height = h + "px";
      g.setTransform(d, 0, 0, d, 0, 0); g.font = `${CORPO}px "JetBrains Mono", monospace`; g.textAlign = "center"; g.textBaseline = "middle";
      Object.assign(m, disponi(w, h, g)); m.sotto = -1; return true;
    };
    m.scrivi = (i, colore, fondo) => { if (fondo) { g.fillStyle = fondo; g.fillRect(m.x[i] - m.l[i], m.y[i] - RIGA / 2, m.l[i] * 2, RIGA); } g.fillStyle = colore; g.fillText(m.nome(i), m.x[i], m.y[i] + .5); };
    m.filo = (a, b, colore, largo = 1, tratti = []) => { g.strokeStyle = colore; g.lineWidth = largo; g.setLineDash(tratti); g.beginPath(); g.moveTo(m.x[a], m.y[a]); g.lineTo(m.x[b], m.y[b]); g.stroke(); g.setLineDash([]); };
    m.dipingi = () => { g.clearRect(0, 0, m.w, m.h); dipingi(m); };
    const presso = e => { const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let k = -1, v = 26; for (let i = 0; i < m.n; i++) { const d = Math.max(0, Math.abs(px - m.x[i]) - m.l[i]) + Math.abs(py - m.y[i]); if (d < v) { v = d; k = i; } } return k; };
    c.addEventListener("pointermove", e => { if (e.pointerType === "touch") return; const k = presso(e); if (k !== m.sotto) { m.sotto = k; c.style.cursor = k >= 0 && scelta ? "pointer" : ""; m.dipingi(); } });
    c.addEventListener("pointerleave", () => { if (m.sotto >= 0) { m.sotto = -1; m.dipingi(); } });
    if (scelta) c.addEventListener("click", e => { const k = presso(e); if (k >= 0) scelta(k); });
    return m;
  }

  // ---- 1. una ricerca, passo per passo
  const S = { ef: 10, domanda: 0, parola: -1, r: null, passo: 0, orologio: 0 };
  const mc = mappa("#mappa-cerca", m => {
    const spento = tinta("lontano"), testo = tinta("fg"), forte = tinta("strong"), caldo = tinta("caldo"), fondo = tinta("panel"), e = S.r, fine = e && S.passo >= e.passi.length;
    const viste = new Set(e && fine ? e.viste : []), passi = e ? e.passi.slice(0, S.passo) : [], trovate = new Set(fine ? e.trovate : []), perse = new Set(fine ? e.perse : []), sopra = m.sotto;
    if (sopra >= 0) for (const k of S.rete.fili[sopra][0]) m.filo(sopra, k, tinta("muted"));
    for (let i = 0; i < m.n; i++) if (!trovate.has(i) && !perse.has(i)) m.scrivi(i, viste.has(i) ? tinta("vista") : spento);
    passi.forEach(([k, p], i) => { if (i) m.filo(passi[i - 1][0], k, caldo, 1.6, p ? [5, 5] : []); });
    trovate.forEach(i => m.scrivi(i, forte, fondo));
    perse.forEach(i => { m.scrivi(i, forte, fondo); m.g.fillStyle = tinta("bad"); m.g.fillRect(m.x[i] - m.l[i], m.y[i] + 6, m.l[i] * 2, 1.5); });
    passi.forEach(([k]) => m.scrivi(k, caldo, fondo));
    if (S.parola >= 0) { m.scrivi(S.parola, caldo, fondo); m.g.strokeStyle = caldo; m.g.strokeRect(m.x[S.parola] - m.l[S.parola] - 2, m.y[S.parola] - 9, m.l[S.parola] * 2 + 4, 18); }
    if (sopra >= 0) { S.rete.fili[sopra][0].forEach(k => m.scrivi(k, testo, fondo)); m.scrivi(sopra, forte, fondo); }
  }, k => { premi($("#cercate"), null); cerca(-1, k); });

  function cerca(domanda, parola, subito) {
    clearInterval(S.orologio); S.domanda = domanda; S.parola = parola;
    const q = parola >= 0 ? S.vicine[parola] : Q[domanda], nome = parola >= 0 ? mc.nome(parola) : PAROLE.q[domanda], esatte = Rete.esatte(S.vicine, q, 10, parola);
    S.r = Rete.cerca(S.rete, q, S.ef, 10, parola); S.r.perse = esatte.filter(i => !S.r.trovate.includes(i));
    const b = esatte.length - S.r.perse.length, detto = $("#detto-cerca");
    const strada = k => S.r.passi.slice(0, k).map(([i]) => mc.nome(i)).join(" → ");
    const fine = () => { detto.innerHTML = H.createHTML(`<span class="strada">${strada()}</span> looked at <b>${S.r.viste.length}</b> of ${mc.n} words, found <b>${b === 10 ? "all ten" : b + " of the ten"}</b> closest to <b>${nome}</b>.${b < 10 ? ` <span>missed: ${S.r.perse.map(mc.nome).join(", ")}.</span>` : ""}`); };
    if (subito || still) { S.passo = S.r.passi.length; fine(); return mc.dipingi(); }
    S.passo = 1; const cammina = () => { detto.innerHTML = H.createHTML(`<span class="strada">${strada(S.passo)} →</span> looking for <b>${nome}</b>…`); }; cammina(); mc.dipingi();
    S.orologio = setInterval(() => { S.passo++; if (S.passo >= S.r.passi.length) { clearInterval(S.orologio); fine(); } else cammina(); mc.dipingi(); }, 480);
  }
  PAROLE.q.forEach((w, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = w; b.setAttribute("aria-pressed", i === 0); b.onclick = () => { premi($("#cercate"), b); cerca(i, -1); }; $("#cercate").append(b); });
  { const b = document.createElement("button"); b.type = "button"; b.textContent = "surprise me"; b.onclick = () => { premi($("#cercate"), b); cerca(-1, Math.floor(Math.random() * mc.n)); }; $("#cercate").append(b); }
  $("#sforzo").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; premi($("#sforzo"), b); S.ef = +b.dataset.ef; cerca(S.domanda, S.parola, true); });
  function apriCerca() {
    const prima = mc.k[S.parola]; if (!mc.misura()) return;
    vettori(); S.vicine = mc.k.map(i => V[i]); S.rete = Rete.tessi(S.vicine); $$(".quante").forEach(e => e.textContent = mc.n);
    S.parola = mc.k.indexOf(prima); if (S.parola < 0 && prima !== undefined) premi($("#cercate"), $("#cercate button"));
    cerca(Math.max(0, S.domanda), S.parola, true);
  }

  // ---- 2. le parole che se ne vanno, nell'ordine della prova
  const T = { modo: "a", p: 75, luce: [], giro: 0 };
  const mv = mappa("#mappa-via", m => {
    const g = m.g, c = tinta("fg"), forte = tinta("strong");
    for (let i = 0; i < m.n; i++) { g.globalAlpha = .07 + .93 * T.luce[i]; m.scrivi(i, i === m.sotto ? forte : c); }
    g.globalAlpha = 1;
  });
  const resta = i => PAROLE[T.modo][mv.k[i]] >= T.p * 10;
  function svuota(subito) {
    cancelAnimationFrame(T.giro);
    let n = 0; for (let i = 0; i < mv.n; i++) n += resta(i);
    $("#detto-via").innerHTML = H.createHTML(T.p === 0 ? `nothing gone yet: all <b>${mv.n}</b> words are here.` : T.modo === "a"
      ? `<b>${T.p}% gone</b>, picked at random: <b>${n}</b> of these ${mv.n} words are left, spread all over the map.`
      : `<b>${T.p}% gone</b>, one neighbourhood at a time: <b>${n}</b> of these ${mv.n} words are left. whole areas go, and the others don't notice.`);
    const passo = () => { let ancora = false; for (let i = 0; i < mv.n; i++) { const a = resta(i) ? 1 : 0, d = a - (T.luce[i] ?? 1); T.luce[i] = subito || still || Math.abs(d) < .03 ? a : (T.luce[i] ?? 1) + d * .14; if (T.luce[i] !== a) ancora = true; } mv.dipingi(); if (ancora) T.giro = requestAnimationFrame(passo); };
    passo();
  }
  P.forEach(p => { const b = document.createElement("button"); b.type = "button"; b.textContent = p + "%"; b.setAttribute("aria-pressed", p === T.p); b.onclick = () => { premi($("#quanto"), b); T.p = p; svuota(); }; $("#quanto").append(b); });
  $("#modo").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; premi($("#modo"), b); T.modo = b.dataset.modo; svuota(); });
  const apriVia = () => { if (mv.misura()) svuota(true); };

  // ---- 3. i grafici, disegnati alla larghezza vera: così le scritte restano grandi uguali anche sul telefono
  const disegni = [];
  function grafico(dove, { titolo, serie, da, a, tacche, dice, alto = 300, destra = 104 }) {
    const ultimo = s => s.y.findLastIndex(v => v !== undefined); serie = serie.filter(s => ultimo(s) >= 0);
    const f = document.createElement("div"); f.className = "grafico";
    f.innerHTML = H.createHTML(`<div class="testa"><p class="titolo">${titolo}</p><p class="lettura" aria-hidden="true"></p></div><svg role="img" aria-label="${dice}"></svg>`); dove.append(f);
    const svg = f.querySelector("svg"), letto = f.querySelector(".lettura"), L = 30, S = 16, G = 34; let X, largo = 0;
    const disegna = () => {
      const w = f.clientWidth - 32; if (w === largo || w < 120) return; largo = w;
      X = p => L + p / 95 * (largo - L - destra); const Y = v => S + (a - v) / (a - da) * (alto - S - G), punto = (v, i) => X(P[i]).toFixed(1) + "," + Y(v).toFixed(1), linea = y => "M" + y.map(punto).filter((_, i) => y[i] !== undefined).join("L"), stretto = X(95) - X(90) < 17;
      const nomi = serie.map(s => ({ s, y: Y(s.y[ultimo(s)]) + 4 })).sort((u, v) => u.y - v.y); for (let giro = 0; giro < 5; giro++) nomi.forEach((n, i) => { const q = nomi[i - 1]; if (q && n.y - q.y < 15) { const m = (n.y + q.y) / 2; q.y = m - 7.5; n.y = m + 7.5; } }); const riga = s => nomi.find(n => n.s === s).y;
      const fascia = (su, giu) => linea(su) + "L" + giu.map(punto).filter((_, i) => giu[i] !== undefined).reverse().join("L") + "Z";
      svg.setAttribute("viewBox", `0 0 ${largo} ${alto}`);
      svg.innerHTML = H.createHTML(`${tacche.map(t => `<line class="griglia" x1="${L}" x2="${largo - destra}" y1="${Y(t)}" y2="${Y(t)}"/><text class="t-m" x="${L - 8}" y="${Y(t) + 4}" text-anchor="end" font-size="11">${t}</text>`).join("")}
        ${P.filter(p => p !== 90 || !stretto).map(p => `<text class="t-m" x="${X(p)}" y="${alto - 12}" text-anchor="middle" font-size="11">${p}</text>`).join("")}<text class="t-m" x="${largo - destra + 12}" y="${alto - 12}" font-size="11">% gone</text>
        ${serie[1]?.area ? `<path class="fra ${serie[1].cl}" d="${fascia(serie[1].y, serie[0].y)}"/>` : ""}${serie.filter(s => s.min).map(s => `<path class="banda ${s.cl}" d="${fascia(s.max, s.min)}"/>`).join("")}
        ${serie.map(s => `<g class="${s.cl}"><path class="linea" d="${linea(s.y)}"/>${s.y.map((v, i) => v === undefined ? "" : `<circle cx="${X(P[i])}" cy="${Y(v)}" r="4.5"/>`).join("")}<text x="${largo - destra + 12}" y="${riga(s)}" font-size="12">${s.nome}</text></g>`).join("")}
        <line class="mira" y1="${S - 6}" y2="${alto - G}"/>`);
    };
    const leggi = e => { const b = svg.getBoundingClientRect(), px = e.clientX - b.left, mira = svg.querySelector(".mira"); let k = 0; P.forEach((p, i) => { if (Math.abs(X(p) - px) < Math.abs(X(P[k]) - px)) k = i; }); mira.setAttribute("x1", X(P[k])); mira.setAttribute("x2", X(P[k])); mira.style.opacity = 1; letto.textContent = `${P[k]}% gone · ` + serie.filter(s => !dove.classList.contains("solo") || s.cl !== "mai").filter(s => s.y[k] !== undefined).map(s => `${s.corto || s.nome} ${s.y[k].toFixed(1)}${s.min && s.min[k] !== s.max[k] ? ` (${s.min[k].toFixed(1)} to ${s.max[k].toFixed(1)})` : ""}`).join(" · "); };
    svg.addEventListener("pointermove", leggi); svg.addEventListener("pointerdown", leggi);
    svg.addEventListener("pointerleave", () => { svg.querySelector(".mira").style.opacity = 0; letto.textContent = ""; });
    disegna(); disegni.push(disegna);
  }
  const trappola = $("#grafici-trappola"); trappola.classList.add("solo");
  for (const k of ["redis", "vespa"]) grafico(trappola, { titolo: D[k].nome, da: 7.8, a: 9, tacche: [7.8, 8, 8.2, 8.4, 8.6, 8.8, 9], serie: [{ nome: "after", corto: "after forgetting", y: D[k].dopo, cl: k }, { nome: "never forgot", y: D[k].mai, cl: "mai", area: true }],
    dice: `${D[k].nome}: of the ten closest words it finds ${D[k].dopo[0].toFixed(1)} with nothing deleted and ${D[k].dopo[6].toFixed(1)} with 95% deleted. A web that never forgot finds ${D[k].mai[6].toFixed(1)}.` });
  $("#rivale").onclick = e => { const su = trappola.classList.toggle("solo"); e.currentTarget.setAttribute("aria-pressed", !su); e.currentTarget.textContent = su ? "Show the web that never forgot" : "Hide it"; };
  const costo = { redis: perse(1), vespa: perse(2) }, detta = y => y.filter(v => v !== undefined).map(v => v.toFixed(1)).join(", ");
  grafico($("#grafico-costo"), { titolo: "missed, out of 100", da: -.5, a: 6, tacche: [0, 1, 2, 3, 4, 5, 6], alto: 320, destra: 72, serie: [{ nome: "Redis", cl: "redis", ...costo.redis }, { nome: "Vespa", cl: "vespa", ...costo.vespa }],
    dice: `Words missed because of the deletions, out of a hundred. Redis: ${detta(costo.redis.y)}. Vespa: ${detta(costo.vespa.y)}. The steps are 0, 10, 25, 50, 75, 90 and 95% gone.` });

  const ferma = perse(3);
  grafico($("#grafico-fermo"), { titolo: "missed, out of 100", da: -.5, a: 7, tacche: [0, 1, 2, 3, 4, 5, 6, 7], alto: 320, destra: 88, serie: [{ nome: "Redis", cl: "redis", y: costo.redis.y }, { nome: "Vespa", cl: "vespa", y: costo.vespa.y }, { nome: "kept still", corto: "Vespa, kept still", cl: "vespa ferma", y: ferma.y }],
    dice: `Words missed because of the deletions, out of a hundred. Vespa kept still: ${detta(ferma.y)}. Vespa: ${detta(costo.vespa.y)}. Redis: ${detta(costo.redis.y)}. The steps are 0, 10, 25, 50, 75, 90 and 95% gone.` });

  // lo stesso riordino, fatto a Redis
  const riordino = perse(4);
  grafico($("#grafico-rimedio"), { titolo: "missed, out of 100", da: -.5, a: 6, tacche: [0, 1, 2, 3, 4, 5, 6], alto: 320, destra: 88, serie: [{ nome: "Redis", cl: "redis", y: costo.redis.y }, { nome: "tidied", corto: "Redis, tidied", cl: "redis ferma", ...riordino }, { nome: "Vespa", cl: "vespa", y: costo.vespa.y }],
    dice: `Words missed because of the deletions, out of a hundred. Redis with the words put back: ${detta(riordino.y)}. Redis: ${detta(costo.redis.y)}. Vespa: ${detta(costo.vespa.y)}. The steps are 0, 10, 25, 50, 75, 90 and 95% gone.` });

  // i quartieri accanto alle parole a caso: mille per volta, sorteggiati due volte (la media e la fascia), e cento grandi. Non si fa la media di misure diverse: si annullano
  for (const [k, mille, cento] of [["redis", [1, 2], 3], ["vespa", [4, 5], 6]]) { const m = insieme("#quartieri", mille), c = insieme("#quartieri", [cento]); grafico($("#grafici-quartieri"), { titolo: D[k].nome + ": missed, out of 100", da: -.5, a: 8, tacche: [0, 2, 4, 6, 8], destra: 88, serie: [{ nome: "at random", cl: "mai", ...costo[k] }, { nome: "a thousand", cl: k, ...m }, { nome: "a hundred", cl: k + " ferma", y: c.y }],
    dice: `${D[k].nome}: words missed out of a hundred when whole neighbourhoods leave, from 50% gone on. A thousand of them, average of two draws: ${detta(m.y)}. A hundred large ones: ${detta(c.y)}. At random: ${detta(costo[k].y.slice(3))}.` }); }

  // le fotografie: quello che manca è la distanza fra le due colonne, come per le parole. La scala è la stessa dei grafici delle parole, per confrontarli a occhio
  const foto = (dopo, mai) => ({ y: P.map((p, i) => { const r = righe("#immagini")[i]; return r[dopo].length && r[mai].length ? (r[mai][0] - r[dopo][0]) * 10 : undefined; }) }), F = { redis: foto(1, 3), riordino: foto(2, 3), vespa: foto(4, 5) };
  grafico($("#grafico-immagini"), { titolo: "missed, out of 100", da: -.5, a: 6, tacche: [0, 1, 2, 3, 4, 5, 6], alto: 320, destra: 88, serie: [{ nome: "Redis", cl: "redis", ...F.redis }, { nome: "tidied", corto: "Redis, tidied", cl: "redis ferma", ...F.riordino }, { nome: "Vespa", cl: "vespa", ...F.vespa }],
    dice: `Details of photos missed because of the deletions, out of a hundred. Redis: ${detta(F.redis.y)}. Redis with the last ones put back: ${detta(F.riordino.y)}. Vespa: ${detta(F.vespa.y)}. The steps are 0, 10, 25, 50, 75, 90 and 95% gone.` });

  // ---- 4. "gloves" se ne va. le coppie vengono da js/rete.js
  const VIA = Rete.esempio;
  function riparazione(chi) {
    const cx = 210, cy = 142, at = Object.fromEntries(VIA.vicine.map((w, i) => { const t = -Math.PI / 2 - .45 + i / 7 * 2 * Math.PI; return [w, [cx + Math.cos(t) * 118, cy + Math.sin(t) * 92, t]]; }));
    const filo = (a, b, cl) => `<line class="${cl}" x1="${at[a][0].toFixed(1)}" y1="${at[a][1].toFixed(1)}" x2="${at[b][0].toFixed(1)}" y2="${at[b][1].toFixed(1)}"/>`;
    const lista = chi === "vespa" ? `<g class="lista"><text class="t-m" x="20" y="286" font-size="11">its list of places</text>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<rect class="${i === 3 ? "buco" : i === 9 ? "ultima" : ""}" x="${20 + i * 38}" y="296" width="34" height="18"/>`).join("")}<path class="sposta" d="M379,294 C360,262 168,262 151,292" marker-end="url(#m-sposta)"/></g>` : `<text class="t-m finito" x="210" y="308" text-anchor="middle" font-size="12">nothing else happens</text>`;
    return `<figure class="pannello ${chi}"><p class="titolo">${D[chi].nome}</p><svg viewBox="0 0 420 326" role="img" aria-label="${D[chi].nome}: when ${VIA.parola} is deleted, ${VIA.coppie.map(([a, b], i) => a + (i ? " to " : " is tied to ") + b).join(", ")}. ${chi === "redis" ? `The word ${VIA.sola}, left alone, is tied to ${VIA.posto}.` : `The word ${VIA.sola} stays with one tie less. Later, words from the end of the list move into the empty places and are tied again from nothing.`}">
      <defs><marker id="m-sposta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>
      ${VIA.vicine.map(w => `<line class="suo" x1="${cx}" y1="${cy}" x2="${at[w][0].toFixed(1)}" y2="${at[w][1].toFixed(1)}"/>`).join("")}${VIA.legate.map(([a, b]) => filo(a, b, "gia")).join("")}
      ${VIA.coppie.map(([a, b]) => filo(a, b, "nuovo")).join("")}${chi === "redis" ? filo(VIA.sola, VIA.posto, "nuovo tardi") : ""}
      ${VIA.vicine.map(w => { const [x, y, t] = at[w], c = Math.cos(t); return `<g class="${w === VIA.sola ? "sola" : ""}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"/><text x="${(x + c * 12).toFixed(1)}" y="${(y + Math.sin(t) * 16 + 4).toFixed(1)}" text-anchor="${c > .3 ? "start" : c < -.3 ? "end" : "middle"}" font-size="13">${w}</text></g>`; }).join("")}
      <g class="lei"><rect x="${cx - 42}" y="${cy - 12}" width="84" height="24"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="13">${VIA.parola}</text></g>${lista}</svg></figure>`;
  }
  const due = $("#riparazioni"), passi = $$("#passi li"); due.innerHTML = H.createHTML(riparazione("redis") + riparazione("vespa"));
  let ora = 0; const vai = i => { ora = i; due.dataset.passo = i; passi.forEach((li, k) => { li.classList.toggle("on", k === i); li.firstElementChild.setAttribute("aria-current", k === i ? "step" : "false"); }); $("#avanti").textContent = i === 3 ? "Start again" : "Next step"; };
  passi.forEach((li, i) => li.firstElementChild.addEventListener("click", () => vai(i))); $("#avanti").onclick = () => vai((ora + 1) % 4); vai(2);

  document.fonts.load(`${CORPO}px "JetBrains Mono"`).then(() => {
    quando($("#mappa-cerca"), apriCerca); quando($("#mappa-via"), apriVia);
    addEventListener("resize", () => { disegni.forEach(f => f()); if (mc.w) apriCerca(); if (mv.w) apriVia(); });
  });
})();
