// Uno stormo di lettere. Ognuna ha la sua ora di partenza, la sua ora di arrivo e un posto dove andare.
// Chi va verso il quadro atterra sul quadro vivo: prende segno e colori da quello che c'è lì in quel momento, e appena arriva è il quadro stesso a continuare a scriverla.
// Così non c'è un istante in cui finisce il volo e comincia il quadro. Chi cambia strada a metà conserva la velocità che aveva.
window.Stormo = (m, { durata = 1.5, ritardo = 1.1, ordine }) => {
  const { gl } = m, N = 13, PASSO = 28, VOLO = durata / (1 + ritardo), ATTESA = durata - VOLO, T = gl.TEXTURE_2D; // una lettera ferma: x, y, segno, 4 di inchiostro, 4 di sfondo, 2 di velocità
  // come: ora di partenza, ora di arrivo, un numero a caso, e dove va: 0 al suo nome, 1 nel quadro, 2 nel quadro partendo dal nome
  const sciame = m.sciame({ da: 3, a: 3, cd0: 4, cb0: 4, cd1: 4, cb1: 4, come: 4, slancio: 2 }, `
    float D = come.y - come.x, u = clamp((adesso - come.x) / D, 0., 1.), r = 1. - u, k = 1. - r * r * r * (1. + 3. * u), arco = sin(3.14159 * u); arco *= arco; vec2 via = a.xy - da.xy; // parte svelta e atterra piano
    pos = da.xy + via * k + slancio * D * u * r * r * r + vec2(-via.y, via.x) * arco * (come.z - .5) * .5; giro = arco * (come.z - .5) * 2.4; grande = 1. + arco * .35;
    vec4 d = cd1, b = cb1; float s = a.z; if (come.w > .5) { ivec2 q = ivec2(a.xy / casella); vec4 g = texelFetch(lettera, q, 0); float c = g.a > .5 ? cd1.a : 0.; s = g.r * 255.; d = texelFetch(davanti, q, 0) * c; b = texelFetch(dietro, q, 0) * c; }
    segno = u < .5 ? da.z : s; cd = mix(cd0, d, u); cb = mix(cb0, b, u) * (1. - .92 * smoothstep(0., .3, arco));
    float v = come.w > .5 ? (adesso >= come.y ? 0. : 1.) : cd1.a > 0. ? 1. - smoothstep(.86, 1., u) : 1. - smoothstep(.15, .55, u); if (come.w > 1.5) v *= smoothstep(0., .07, u); cd *= v; cb *= v;`, "uniform float adesso; uniform sampler2D davanti, dietro, lettera;"); // vicino ai nomi le lettere sfumano (quelle di troppo già per strada): il nome ha il bordo netto
  const ta = gl.createTexture(), gruppi = new Map(); let tab = null, quante = 0, fine = 0, cambiato = false, t = 0;
  // l'ordine in cui si prendono le lettere: da sinistra in alto a destra in basso, con un po' di disordine
  const fila = L => { const n = L.length / N, k = new Float64Array(n), f = new Uint32Array(n); for (let i = 0; i < n; i++) k[i] = Math.round((L[i * N] + L[i * N + 1] * .6 + Math.random() * 130 + 9000) * 64) * 1048576 + i; k.sort(); for (let i = 0; i < n; i++) f[i] = k[i] % 1048576; return f; };
  const s = {
    get t() { return t; }, get vola() { return t < fine; },
    // un elenco pronto da usare più volte: l'ordine e l'ingombro si calcolano una volta sola
    pronto(L) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < L.length; i += N) { x0 = Math.min(x0, L[i]); x1 = Math.max(x1, L[i]); y0 = Math.min(y0, L[i + 1]); y1 = Math.max(y1, L[i + 1]); } return { L, n: L.length / N, f: fila(L), x0, y0, w: x1 - x0 || 1, h: y1 - y0 || 1 }; },
    // le caselle scritte di una griglia, dentro [x0, y0, x1, y1] px. arrivate: solo quelle dove la lettera è già atterrata
    elenco({ davanti: f, dietro: b, lettera: l, C, R }, zona = null, arrivate = false) {
      const x0 = zona ? Math.max(0, Math.floor(zona[0] / m.cw)) : 0, x1 = zona ? Math.min(C, Math.ceil(zona[2] / m.cw)) : C, y0 = zona ? Math.max(0, Math.floor(zona[1] / m.ch)) : 0, y1 = zona ? Math.min(R, Math.ceil(zona[3] / m.ch)) : R, L = new Float32Array(Math.max(0, (x1 - x0) * (y1 - y0)) * N); let o = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const q = y * C + x, i = q * 4; if (!l[i + 3] || (arrivate && s.vola && tab[q] > t)) continue; L[o] = (x + .5) * m.cw; L[o + 1] = (y + .5) * m.ch; L[o + 2] = l[i]; for (let c = 0; c < 4; c++) { L[o + 3 + c] = f[i + c] / 255; L[o + 7 + c] = b[i + c] / 255; } o += N; }
      return L.slice(0, o);
    },
    // le lettere del gruppo j ancora in aria: dove sono, di che colore, e quanto vanno veloci. viva: il quadro com'è adesso
    inAria(j, viva) {
      const g = gruppi.get(j); if (!g) return new Float32Array(0); const d = g.dati, L = new Float32Array(g.n * N); let o = 0;
      for (let i = 0; i < d.length; i += PASSO) {
        if (t >= d[i + 23]) continue; const D = d[i + 23] - d[i + 22], u = Math.max(0, Math.min(1, (t - d[i + 22]) / D)), r = 1 - u, k = 1 - r * r * r * (1 + 3 * u), s1 = Math.sin(Math.PI * u), l = (d[i + 24] - .5) * .5, vx = d[i + 3] - d[i], vy = d[i + 4] - d[i + 1], in0 = d[i + 25] > 1.5 ? Math.min(1, u / .07) : d[i + 25] < .5 && !d[i + 17] ? 1 - Math.max(0, Math.min(1, (u - .15) / .4)) : 1;
        let c = i + 14, v = d, z = 1, segno = d[i + 5]; const q = d[i + 25] > .5 ? (Math.floor(d[i + 4] / m.ch) * viva.C + Math.floor(d[i + 3] / m.cw)) * 4 : -1; if (q >= 0) { z = viva.lettera[q + 3] ? d[i + 17] / 255 : 0; segno = viva.lettera[q]; }
        const tinta = (n, a, b) => (d[i + n] + ((q < 0 ? d[i + n + 8] : (a ? viva.davanti : viva.dietro)[q + b] * z) - d[i + n]) * u) * in0; if (tinta(9, 1, 3) < .05) continue;
        L[o] = d[i] + vx * k + d[i + 26] * D * u * r * r * r - vy * s1 * s1 * l; L[o + 1] = d[i + 1] + vy * k + d[i + 27] * D * u * r * r * r + vx * s1 * s1 * l; L[o + 2] = u < .5 ? d[i + 2] : segno; const e = Math.min(1, s1 * s1 / .3), nudo = 1 - .92 * e * e * (3 - 2 * e); for (let c = 0; c < 4; c++) { L[o + 3 + c] = tinta(6 + c, 1, c); L[o + 7 + c] = tinta(10 + c, 0, c) * nudo; }
        if (u > 0) { const dk = 12 * u * r * r / D, ds = r * r * (1 - 4 * u), da = Math.PI * Math.sin(2 * Math.PI * u) * l / D; L[o + 11] = vx * dk + d[i + 26] * ds - vy * da; L[o + 12] = vy * dk + d[i + 27] * ds + vx * da; } o += N;
      } return L.slice(0, o);
    },
    // il gruppo j va dalle lettere A ai posti B. Quelle in più nascono, o si spengono, sopra una vicina. dove: 0 il suo nome, 1 il quadro (da: 2 se parte dal nome)
    // insieme: si aggiunge a quelle già mandate, invece di prenderne il posto. coppie: la prima lettera va al primo posto, la seconda al secondo...
    manda(j, A, B, dove, { insieme = false, coppie = false } = {}) {
      const quadro = dove > .5, na = A.length / N, n = na && B.n ? Math.max(na, B.n) : 0, fa = na && !coppie ? fila(A) : null, d = new Float32Array(n * PASSO); let ia = -1, ib = -1, ultima = t;
      if (quadro && !insieme) { if (!tab || tab.length !== m.C * m.R) tab = new Float32Array(m.C * m.R); for (let y = 0, q = 0; y < m.R; y++) for (let x = 0; x < m.C; x++, q++) tab[q] = t + VOLO + ATTESA * Math.max(0, Math.min(1, ordine(Math.max(0, Math.min(1, ((x + .5) * m.cw - B.x0) / B.w)), Math.max(0, Math.min(1, ((y + .5) * m.ch - B.y0) / B.h)), Math.random()))); }
      for (let i = 0, o = 0; i < n; i++, o += PASSO) {
        const a = Math.floor(i * na / n), b = Math.floor(i * B.n / n), x = (coppie ? a : fa[a]) * N, y = (coppie ? b : B.f[b]) * N, L = B.L, primaA = a !== ia, primaB = b !== ib, caso = Math.random(); ia = a; ib = b;
        d[o] = A[x]; d[o + 1] = A[x + 1]; d[o + 2] = A[x + 2]; d[o + 3] = L[y]; d[o + 4] = L[y + 1]; d[o + 5] = L[y + 2]; if (primaA) for (let c = 0; c < 8; c++) d[o + 6 + c] = A[x + 3 + c]; if (quadro) d[o + 17] = primaB ? 1 : 0; else if (primaB) for (let c = 0; c < 8; c++) d[o + 14 + c] = L[y + 3 + c];
        const mossa = A[x + 11] || A[x + 12], attesa = ATTESA * Math.max(0, Math.min(1, ordine((L[y] - B.x0) / B.w, (L[y + 1] - B.y0) / B.h, caso))); d[o + 22] = mossa ? t : t + attesa; d[o + 23] = t + attesa + VOLO; d[o + 24] = Math.random(); d[o + 25] = dove; d[o + 26] = A[x + 11]; d[o + 27] = A[x + 12];
        if (quadro && primaB) tab[Math.floor(L[y + 1] / m.ch) * m.C + Math.floor(L[y] / m.cw)] = d[o + 23]; ultima = Math.max(ultima, d[o + 23]);
      }
      if (quadro) { ultima = Math.max(ultima, t + durata); m.lega(9, T, ta); gl.texImage2D(T, 0, gl.R32F, m.C, m.R, 0, gl.RED, gl.FLOAT, tab); m.regole(T, gl.NEAREST); }
      const g = insieme && gruppi.get(j); if (g) { const c = new Float32Array(g.dati.length + d.length); c.set(g.dati); c.set(d, g.dati.length); gruppi.set(j, { dati: c, n: g.n + n, fine: Math.max(g.fine, ultima) }); } else gruppi.set(j, { dati: d, n, fine: ultima });
      fine = Math.max(fine, ultima); cambiato = true;
    },
    // Si torna su un quadro che si stava sciogliendo. aria: le sue lettere, dove sono adesso; P: i suoi posti. Chi non era ancora partito resta lì, chi era in volo si volta, e per gli altri posti le lettere escono dal nome.
    // Risponde [chi resta, i suoi posti, chi si volta, i posti per loro, i posti rimasti]
    ritorna(aria, P) {
      const posto = new Int32Array(m.C * m.R).fill(-1), qui = [], suoi = [], volta = [], a = [], b = []; for (let i = 0; i < P.n; i++) posto[Math.floor(P.L[i * N + 1] / m.ch) * m.C + Math.floor(P.L[i * N] / m.cw)] = i;
      for (let i = 0; i < aria.length / N; i++) { const o = i * N, q = aria[o + 11] || aria[o + 12] ? -1 : Math.floor(aria[o + 1] / m.ch) * m.C + Math.floor(aria[o] / m.cw), p = q < 0 ? -1 : posto[q]; if (p >= 0) { posto[q] = -2 - p; qui.push(i); suoi.push(p); } else volta.push(i); }
      const presi = new Uint8Array(P.n); suoi.forEach(p => { presi[p] = 1; }); let liberi = P.n - suoi.length; for (let i = 0; i < P.n; i++) if (!presi[i]) (Math.random() * liberi-- < volta.length - a.length ? a : b).push(i);
      const scegli = (L, q) => { const r = new Float32Array(q.length * N); q.forEach((i, o) => r.set(L.subarray(i * N, i * N + N), o * N)); return r; }, come = q => { const L = scegli(P.L, q); return { L, n: q.length, f: fila(L), x0: P.x0, y0: P.y0, w: P.w, h: P.h }; };
      return [scegli(aria, qui), come(suoi), scegli(aria, volta), come(a), come(b)];
    },
    ferma() { gruppi.clear(); fine = t; cambiato = true; },
    passo(dt) { if (gruppi.size) t += dt; if (t >= fine) { gruppi.clear(); cambiato = true; t = fine = 0; } }, // atterrate tutte: l'orologio riparte da zero
    // per la stampa: dove la lettera non è ancora atterrata, il quadro non si vede
    valori() { if (!tab) { tab = new Float32Array(m.C * m.R); m.lega(9, T, ta); gl.texImage2D(T, 0, gl.R32F, m.C, m.R, 0, gl.RED, gl.FLOAT, tab); m.regole(T, gl.NEAREST); } m.lega(9, T, ta); return { arrivi: 9, adesso: s.vola ? t : 1e9, casella2: [m.cw, m.ch] }; },
    disegna() {
      if (!s.vola) return; if (cambiato) { for (const [j, g] of gruppi) if (t >= g.fine) gruppi.delete(j); quante = 0; for (const g of gruppi.values()) quante += g.n; const tutte = new Float32Array(quante * PASSO); let o = 0; for (const g of gruppi.values()) { tutte.set(g.dati, o); o += g.dati.length; } sciame.carica(tutte); cambiato = false; }
      m.celle.t.forEach((x, i) => m.lega(4 + i, T, x)); sciame.disegna(quante, { adesso: t, davanti: 4, dietro: 5, lettera: 6 });
    },
  };
  return s;
};
// Le forbici della stampa, da dare a Nomi.stampa
Stormo.UNIFORMI = "uniform sampler2D arrivi; uniform float adesso; uniform vec2 casella2;"; Stormo.RESTO = "return texelFetch(arrivi, ivec2(p / casella2), 0).r <= adesso ? 1. : 0.;";
