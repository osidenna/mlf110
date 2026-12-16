/* MLF110 · CM 7 — SVM et évaluation des classifieurs, d'après les cours de l'enseignante :
   SVM linéaire (linear.tex : modèles linéaires supervisés), SVM à noyau (nonlinear.tex),
   courbe ROC (l1.tex, et les vidéos de R. Patwari « sensitivity/specificity » et « ROC curves ») et métriques avancées de classification (l5.tex, sans kappa ni MCC).
   Figures redessinées ; données affichées déterministes, vérifiées par scripts/check-cm07.cjs. */
(function () {
  'use strict';
  const L = window.Lab;
  const TEAL = '#0f766e', AMBER = '#b45309', ORANGE = '#c2410c', GREY = '#6b6f7a', INK = '#1d2433';

  /* ---------- Blocs (comme les blocs beamer du cours) et figures. ---------- */
  const HEAD = {def: TEAL, warn: ORANGE, keep: AMBER};
  const BODY = {def: '#eef7f5', warn: '#fdf1ea', keep: '#fdf6e9'};
  const block = (title, html, kind = 'def') => `<div style="border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.12);margin:0 0 16px;font-size:clamp(15px,3.8vw,18px);line-height:1.65">` +
    (title ? `<div style="background:${HEAD[kind]};color:#fff;font-weight:700;padding:7px 16px">${title}</div>` : '') +
    `<div style="background:${BODY[kind]};padding:12px 16px">${html}</div></div>`;
  const fig = (src, alt, h = 40) => `<figure style="margin:0 auto;text-align:center"><img src="assets/cm07/${src}" alt="${alt}" style="display:inline-block;max-width:100%;width:auto;height:auto;max-height:min(${h}vh,${h * 10}px)"></figure>`;
  const ul = items => `<ul style="margin:0;padding-left:1.2em;line-height:1.75">${items.map(t => `<li>${t}</li>`).join('')}</ul>`;
  const ol = items => `<ol style="margin:0;padding-left:1.4em;line-height:1.85">${items.map(t => `<li>${t}</li>`).join('')}</ol>`;
  const big = html => `<div style="font-size:clamp(16px,4vw,19px);line-height:1.75">${html}</div>`;
  const cols = (a, b, wa = 1, wb = 1) => `<div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:center"><div style="flex:${wa} 1 320px;min-width:0">${a}</div><div style="flex:${wb} 1 320px;min-width:0">${b}</div></div>`;
  const table = (head, rows) => `<div style="overflow-x:auto;max-width:100%"><table class="lab-bigtable" style="margin:0 auto;border-collapse:collapse;font-size:clamp(14px,3.8vw,17px)"><thead><tr>${head.map(h => `<th style="padding:6px 16px;border-bottom:2px solid ${INK};border-top:2px solid ${INK}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr>${r.map(c => `<td style="padding:5px 16px;text-align:center;white-space:nowrap;${i === rows.length - 1 ? `border-bottom:2px solid ${INK}` : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  /* Place libre sous le contenu : il est agrandi (jusqu'à ×1,6) et centré verticalement.
     Mesuré après le rendu des formules et le chargement des images ; inactif sous 720 px (défilement naturel). */
  function centerLight(visual) {
    const body = visual.querySelector('.cm6-body');
    const go = () => {
      if (!visual.isConnected || innerWidth < 720) return;
      const screen = visual.closest('.lab-screen'), sheet = visual.closest('.lab-sheet');
      if (!screen || !sheet) return;
      body.style.zoom = ''; Object.assign(visual.style, {minHeight: '', display: '', flexDirection: '', justifyContent: ''});
      // Même hauteur disponible que lab-viewport.js ; « free » = place laissée au contenu de la diapositive.
      const availH = screen.clientHeight - sheet.offsetTop - 16, h = body.offsetHeight, free = availH - (sheet.scrollHeight - visual.offsetHeight) - 4;
      if (h <= 0 || h >= free) return;
      Object.assign(visual.style, {minHeight: free + 'px', display: 'flex', flexDirection: 'column', justifyContent: 'center'});
      const z = Math.min(1.6, (free * .85) / h);
      if (z > 1.05) {
        body.style.zoom = z;
        if (sheet.scrollHeight > availH || body.scrollWidth > visual.clientWidth + 2 || [...body.querySelectorAll('div')].some(d => d.style.overflowX === 'auto' && d.scrollWidth > d.clientWidth + 2)) body.style.zoom = '';   // trop haut ou trop large : taille normale
      }
      if (sheet.scrollHeight > availH) visual.style.minHeight = '';
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
    visual.querySelectorAll('img').forEach(img => img.complete || img.addEventListener('load', go, {once: true}));
  }
  const slide = (title, render, prompt = '') => ({title, free: true, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; centerLight(ctx.visual); }});
  /* Diapositive + question à 3 choix (comme aux CM précédents) : la suite se débloque après la bonne réponse ou deux essais. */
  const quiz = (title, render, prompt, items) => ({title, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; ctx.choices(items); centerLight(ctx.visual); }});

  const BLUE = '#2f62a3', RED = '#c2410c', BLUE_SOFT = '#dce8f6', RED_SOFT = '#fbe3d6';
  const fr = (v, d = 2) => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: 0, maximumFractionDigits: d});
  const fr2 = v => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const code = s => `<pre style="margin:0;font-size:clamp(12px,3.2vw,15px);line-height:1.5;background:#f6f8fa;border-radius:10px;padding:12px 16px;overflow-x:auto">${s}</pre>`;
  const legend = (a, b) => `<div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;font-size:14px;color:${GREY};margin-top:4px"><span><b style="color:${BLUE}">●</b> ${a}</span><span><b style="color:${RED}">●</b> ${b}</span></div>`;

  /* ---------- Générateur pseudo-aléatoire à graine (données affichées déterministes). ---------- */
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- Données du SVM linéaire (plan 0–10 × 0–10). ---------- */
  const LIN = [[6, 7, 1], [7, 8.5, 1], [8, 6.5, 1], [7.5, 5.5, 1], [8.8, 8, 1], [6.5, 9, 1],
    [2, 2.5, -1], [3, 4, -1], [1.5, 4.5, -1], [3.5, 1.5, -1], [4, 3, -1], [2.5, 1, -1]].map(([x, z, y]) => ({x, z, y}));
  const OUTLIER = {x: 4.6, z: 3.6, y: 1};   // un point bleu égaré du côté rouge

  /* Nuage 2D + modèle linéaire (w, b) : frontière, marges w·x + b = ±1, vecteurs de support entourés. */
  function plot2d(points, m, o = {}) {
    const W = o.w || 300, P = 14, S = (W - 2 * P) / 10, X = v => P + v * S, Y = v => W - P - v * S, id = 'c' + Math.random().toString(36).slice(2, 8);
    let g = `<defs><clipPath id="${id}"><rect x="${P}" y="${P}" width="${W - 2 * P}" height="${W - 2 * P}"/></clipPath></defs><rect x="${P}" y="${P}" width="${W - 2 * P}" height="${W - 2 * P}" fill="#fff" stroke="#d6dde6"/>`;
    if (m) {
      const [w0, w1] = m.w, at = (c, x) => (c - m.b - w0 * x) / w1;
      const line = c => `M${X(-2)} ${Y(at(c, -2))} L${X(12)} ${Y(at(c, 12))}`;
      g += `<g clip-path="url(#${id})"><path d="M${X(-2)} ${Y(at(1, -2))} L${X(12)} ${Y(at(1, 12))} L${X(12)} ${Y(at(-1, 12))} L${X(-2)} ${Y(at(-1, -2))} Z" fill="#fff4c2" opacity=".85"/>` +
        `<path d="${line(1)}" stroke="${BLUE}" stroke-width="1.5" stroke-dasharray="6 4" fill="none"/><path d="${line(-1)}" stroke="${RED}" stroke-width="1.5" stroke-dasharray="6 4" fill="none"/>` +
        `<path d="${line(0)}" stroke="${INK}" stroke-width="2.5" fill="none"/></g>`;
    }
    (o.extraLines || []).forEach(([a, b, c, col]) => { g += `<g clip-path="url(#${id})"><path d="M${X(-2)} ${Y((c - a * -2) / b)} L${X(12)} ${Y((c - a * 12) / b)}" stroke="${col}" stroke-width="2.5" fill="none"/></g>`; });
    points.forEach((p, i) => {
      const sv = m && m.alpha && m.alpha[i] > 1e-6;
      g += (sv ? `<circle cx="${X(p.x)}" cy="${Y(p.z)}" r="11" fill="none" stroke="${INK}" stroke-width="1.6"/>` : '') +
        `<circle cx="${X(p.x)}" cy="${Y(p.z)}" r="6.5" fill="${p.y > 0 ? BLUE : RED}" stroke="#fff" stroke-width="1.5"/>`;
    });
    return `<svg viewBox="0 0 ${W} ${W}" style="width:min(100%,${o.max || 340}px);display:block;margin:0 auto" role="img" aria-label="${o.label || 'Nuage de points de deux classes'}">${g}</svg>`;
  }

  /* ---------- SVM à noyau : montée duale exacte par paires (même principe que svm-solver.js). ---------- */
  function ksvm(P, C, K) {
    const n = P.length, Km = P.map(a => P.map(b => K(a, b))), al = Array(n).fill(0), f = Array(n).fill(0);
    for (let it = 0; it < 4000; it++) {
      let best = null, bg = 1e-10;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const yi = P[i].y, yj = P[j].y;
        const lo = Math.max(yi > 0 ? -al[i] : al[i] - C, -yj > 0 ? -al[j] : al[j] - C);
        const hi = Math.min(yi > 0 ? C - al[i] : al[i], -yj > 0 ? C - al[j] : al[j]);
        const slope = yi - f[i] - yj + f[j], curve = Km[i][i] + Km[j][j] - 2 * Km[i][j];
        const d = curve > 1e-12 ? Math.max(lo, Math.min(hi, slope / curve)) : (slope > 0 ? hi : lo);
        const gain = d * slope - .5 * curve * d * d;
        if (gain > bg) { bg = gain; best = [i, j, d]; }
      }
      if (!best) break;
      const [i, j, d] = best;
      al[i] += P[i].y * d; al[j] -= P[j].y * d;
      for (let k = 0; k < n; k++) f[k] += d * (Km[i][k] - Km[j][k]);
    }
    const free = P.map((p, i) => al[i] > 1e-6 && al[i] < C - 1e-6 ? p.y - f[i] : null).filter(v => v !== null);
    // b : moyenne sur les vecteurs de support libres (0 < α < C) ; à défaut, milieu de l’intervalle admissible (comme svm-solver.js).
    let b;
    if (free.length) b = free.reduce((s, v) => s + v, 0) / free.length;
    else {
      let lo = -Infinity, hi = Infinity;
      P.forEach((p, i) => { const t = p.y - f[i], atC = al[i] >= C - 1e-6; if ((p.y > 0) !== atC) lo = Math.max(lo, t); else hi = Math.min(hi, t); });
      b = Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : Number.isFinite(lo) ? lo : Number.isFinite(hi) ? hi : 0;
    }
    const g = q => P.reduce((s, p, i) => s + (al[i] > 1e-9 ? al[i] * p.y * K(p, q) : 0), 0) + b;
    return {alpha: al, b, g, nsv: al.filter(a => a > 1e-6).length, err: P.filter(p => Math.sign(g(p)) !== p.y).length};
  }
  /* Deux anneaux : rouges au centre, bleus autour ; apprentissage 40 points (graine 7, 2 étiquettes bruitées), test 400 points (graine 99). */
  const rings = (seed, n, flips) => {
    const r = rng(seed), out = [];
    for (let i = 0; i < n; i++) { const t = r() * 6.283, d = Math.sqrt(r()) * 1.1; out.push({x: d * Math.cos(t), z: d * Math.sin(t), y: -1}); }
    for (let i = 0; i < n; i++) { const t = r() * 6.283, d = 1.5 + r() * 0.9; out.push({x: d * Math.cos(t), z: d * Math.sin(t), y: 1}); }
    flips.forEach(i => (out[i].y *= -1));
    return out;
  };
  const RING = rings(7, 20, [3, 25]), RING_TEST = rings(99, 200, []);
  const rbf = gamma => (a, b) => Math.exp(-gamma * ((a.x - b.x) ** 2 + (a.z - b.z) ** 2));
  function ringPanel(C, gamma) {
    const m = ksvm(RING, C, rbf(gamma)), W = 150, N = 50, R = 2.7, cw = W / N, X = v => (v + R) / (2 * R) * W, Y = v => W - (v + R) / (2 * R) * W;
    let g = '';
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const q = {x: -R + (i + .5) * 2 * R / N, z: R - (j + .5) * 2 * R / N}, s = m.g(q);
      g += `<rect x="${(i * cw).toFixed(1)}" y="${(j * cw).toFixed(1)}" width="${(cw + .3).toFixed(1)}" height="${(cw + .3).toFixed(1)}" fill="${s > 0 ? BLUE_SOFT : RED_SOFT}"${Math.abs(s) < .08 ? ' opacity=".2"' : ''}/>`;
    }
    RING.forEach(p => { g += `<circle cx="${X(p.x)}" cy="${Y(p.z)}" r="4" fill="${p.y > 0 ? BLUE : RED}" stroke="#fff" stroke-width="1"/>`; });
    m.test = RING_TEST.filter(p => Math.sign(m.g(p)) !== p.y).length / RING_TEST.length;
    return {svg: `<svg viewBox="0 0 ${W} ${W}" style="width:100%;display:block;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,.15)" role="img" aria-label="Frontière d’un SVM RBF avec C = ${C} et γ = ${gamma}">${g}</svg>`, m};
  }

  /* ---------- Courbe ROC : 6 spams et 6 messages normaux, scores du modèle. ---------- */
  const POS = [.95, .85, .8, .7, .55, .4], NEG = [.75, .6, .45, .3, .2, .1];
  const CUTS = [1, ...[...POS, ...NEG].sort((a, b) => b - a), 0];   // seuil : spam si score ≥ seuil (1 = personne, 0 = tout le monde)
  const rocAt = t => ({tp: POS.filter(s => s >= t).length, fp: NEG.filter(s => s >= t).length});
  const AUC_PAIRS = POS.reduce((s, p) => s + NEG.filter(q => q < p).length, 0);   // 30 paires sur 36
  function rocSvg(k) {
    const W = 260, P = 30, S = W - 2 * P, X = v => P + v * S, Y = v => W - P - v * S;
    const pts = CUTS.map(t => rocAt(t)).map(r => [r.fp / 6, r.tp / 6]);
    let g = `<rect x="${P}" y="${P}" width="${S}" height="${S}" fill="#fff" stroke="#d6dde6"/><line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" stroke="${GREY}" stroke-dasharray="5 4"/>`;
    g += `<path d="M${pts.map(([a, b]) => `${X(a)} ${Y(b)}`).join(' L')} L${X(1)} ${Y(0)} Z" fill="${TEAL}" opacity=".12"/>`;
    g += `<polyline points="${pts.map(([a, b]) => `${X(a)},${Y(b)}`).join(' ')}" fill="none" stroke="${TEAL}" stroke-width="3"/>`;
    const [a, b] = pts[k];
    g += `<circle cx="${X(a)}" cy="${Y(b)}" r="8" fill="${ORANGE}" stroke="#fff" stroke-width="2"/>`;
    g += `<text x="${W / 2}" y="${W - 6}" text-anchor="middle" font-size="12" fill="${GREY}">FPR = 1 − spécificité</text><text x="11" y="${W / 2}" text-anchor="middle" font-size="12" fill="${GREY}" transform="rotate(-90 11 ${W / 2})">TPR = sensibilité</text>`;
    g += `<text x="${X(0) - 4}" y="${Y(0) + 13}" font-size="11" fill="${GREY}" text-anchor="end">0</text><text x="${X(1)}" y="${Y(0) + 13}" font-size="11" fill="${GREY}" text-anchor="middle">1</text><text x="${X(0) - 5}" y="${Y(1) + 4}" font-size="11" fill="${GREY}" text-anchor="end">1</text>`;
    return `<svg viewBox="0 0 ${W} ${W}" style="width:min(100%,300px);display:block;margin:0 auto" role="img" aria-label="Courbe ROC du filtre à spams">${g}</svg>`;
  }
  function scoreStrip(t) {
    const all = [...POS.map(s => [s, 1]), ...NEG.map(s => [s, -1])].sort((a, b) => b[0] - a[0]);
    return `<div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin:6px 0">${all.map(([s, y]) => `<span style="display:inline-flex;flex-direction:column;align-items:center;font-size:12px;padding:4px 6px;border-radius:8px;border:2px solid ${s >= t ? INK : 'transparent'};background:${y > 0 ? BLUE_SOFT : RED_SOFT}"><b style="color:${y > 0 ? BLUE : RED}">${y > 0 ? 'spam' : 'normal'}</b>${fr2(s)}</span>`).join('')}</div>`;
  }

  /* ---------- Exemple multi-classes du cours : 45 exemples, 4 classes (lignes = vraie classe, colonnes = prédite). ---------- */
  const CLS = ['A', 'B', 'C', 'D'], CM = [[13, 2, 0, 0], [4, 1, 0, 0], [1, 0, 9, 0], [0, 0, 1, 14]];
  const SUP = CM.map(r => r.reduce((s, v) => s + v, 0)), PRED = CLS.map((_, j) => CM.reduce((s, r) => s + r[j], 0));
  const TP = CLS.map((_, k) => CM[k][k]), FN = SUP.map((s, k) => s - TP[k]), FP = PRED.map((s, k) => s - TP[k]);
  const PREC = TP.map((t, k) => t / PRED[k]), REC = TP.map((t, k) => t / SUP[k]), F1 = TP.map((t, k) => 2 * t / (PRED[k] + SUP[k]));
  const N45 = 45, sum = a => a.reduce((s, v) => s + v, 0), mean = a => sum(a) / a.length;
  const MACRO = {p: mean(PREC), r: mean(REC), f: mean(F1)}, WEIGHTED_F1 = sum(F1.map((f, k) => f * SUP[k])) / N45, MICRO = sum(TP) / N45;
  function cmTable(hl) {
    const cell = (v, i, j) => { const on = hl && hl(i, j); return `<td style="padding:6px 14px;text-align:center;font-weight:${i === j ? 700 : 400};background:${on ? '#ffe58f' : i === j ? '#e7f4f1' : '#fff'};border:1px solid #e2e8f0">${v}</td>`; };
    return `<div style="overflow-x:auto"><table style="margin:0 auto;border-collapse:collapse;font-size:clamp(14px,3.6vw,17px)"><tr><th style="padding:4px 10px;font-size:13px;color:${GREY}">vraie ↓ / prédite →</th>${CLS.map(c => `<th style="padding:4px 14px">${c}</th>`).join('')}<th style="padding:4px 10px;color:${GREY}">total</th></tr>` +
      CM.map((r, i) => `<tr><th style="padding:4px 10px">${CLS[i]}</th>${r.map((v, j) => cell(v, i, j)).join('')}<td style="padding:4px 10px;text-align:center;color:${GREY}">${SUP[i]}</td></tr>`).join('') +
      `<tr><th style="padding:4px 10px;color:${GREY}">total</th>${PRED.map(v => `<td style="padding:4px 14px;text-align:center;color:${GREY}">${v}</td>`).join('')}<td style="padding:4px 10px;text-align:center;font-weight:700">45</td></tr></table></div>`;
  }

  /* ---------- Cercles du cours (lecture5-6) : un cercle par exemple, rangé sous sa vraie classe,
     coloré par la classe prédite, ✓ si juste, ✗ sinon. Disposition fixe : les vues ne font que masquer ou estomper. ---------- */
  const DOT = {A: '#b9bdc4', B: '#f5a3a0', C: '#9fd98b', D: '#98c6ec'}, DOT_INK = {A: '#5b616b', B: '#c2410c', C: '#3f8f2a', D: '#2f62a3'};
  const ITEMS = (() => { const out = []; CM.forEach((row, t) => { const g = []; row.forEach((n, p) => { for (let i = 0; i < n; i++) g.push(p); });
    g.sort((a, b) => (b === t) - (a === t)); g.forEach((p, i) => out.push({t, p, i})); }); return out; })();
  /* view : 'true' | 'pred' | 'tp' | 'fn' | 'fp' ; rec / prec : classe mise en avant ; counts : nombre par groupe (en rouge). */
  function dotsSvg(o = {}) {
    const {view = 'pred', rec = -1, prec = -1, counts = null, max = 540, labels = true, cards = null} = o;
    const R = 13, ST = 31, PAD = 10, GAP = 14, TOP = (labels ? 30 : 8) + (counts ? 18 : 0), colsOf = k => Math.ceil(SUP[k] / 5);
    const x0 = []; let x = 4; CLS.forEach((_, k) => { x0.push(x); x += colsOf(k) * ST + 2 * PAD + GAP; });
    const W = x - GAP + 4, boxH = 5 * ST + 2 * PAD, H = TOP + boxH + 26 + (cards ? 74 : 0);
    let g = '';
    if (labels) CLS.forEach((c, k) => { g += `<circle cx="${x0[0] + k * 92 + 8}" cy="12" r="7" fill="${DOT[c]}"/><text x="${x0[0] + k * 92 + 19}" y="16" font-size="12" fill="${INK}">prédit « ${c} »</text>`; });
    CLS.forEach((c, k) => {
      const w = colsOf(k) * ST + 2 * PAD, focus = rec === k;
      g += `<rect x="${x0[k]}" y="${TOP}" width="${w}" height="${boxH}" rx="6" fill="${focus ? '#fff7d6' : '#fff'}" stroke="${focus ? '#d62828' : '#9aa1ab'}" stroke-width="${focus ? 2.5 : 1}"/>`;
      g += `<text x="${x0[k] + w / 2}" y="${TOP + boxH + 16}" text-anchor="middle" font-size="12" fill="${INK}">vrai « ${c} »</text>`;
      if (counts && counts[k] != null) g += `<text x="${x0[k] + w - 4}" y="${TOP - 4}" text-anchor="end" font-size="16" font-weight="700" fill="#d62828">${counts[k]}</text>`;
    });
    ITEMS.forEach(it => {
      const ok = it.t === it.p, cx = x0[it.t] + PAD + Math.floor(it.i / 5) * ST + ST / 2, cy = TOP + PAD + (it.i % 5) * ST + ST / 2;
      const show = view === 'true' || view === 'pred' || (view === 'tp' && ok) || ((view === 'fn' || view === 'fp') && !ok);
      if (!show) return;
      const faded = (rec >= 0 && it.t !== rec && prec < 0) || (prec >= 0 && it.p !== prec) || (cards && true);
      const fill = view === 'true' ? DOT[CLS[it.t]] : DOT[CLS[it.p]];
      g += `<g opacity="${faded ? .28 : 1}"><circle cx="${cx}" cy="${cy}" r="${R}" fill="${fill}" stroke="#fff" stroke-width="1.5"/>`;
      if (view !== 'true') g += ok ? `<path d="M${cx - 6},${cy} l4,5 l8,-10" fill="none" stroke="#15803d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<path d="M${cx - 5},${cy - 5} l10,10 M${cx + 5},${cy - 5} l-10,10" stroke="#d62828" stroke-width="2.6" stroke-linecap="round"/>`;
      g += '</g>';
    });
    if (cards) CLS.forEach((c, k) => {
      const w = colsOf(k) * ST + 2 * PAD, y = TOP + boxH + 26;
      g += `<rect x="${x0[k]}" y="${y}" width="${w}" height="66" rx="8" fill="#f6f8fa" stroke="#d5d9df"/><text x="${x0[k] + 8}" y="${y + 18}" font-size="13" font-weight="700" fill="${DOT_INK[c]}">${c}</text>` +
        `<text x="${x0[k] + 8}" y="${y + 37}" font-size="12" fill="${INK}">R ${cards.r[k]}</text><text x="${x0[k] + 8}" y="${y + 56}" font-size="12" fill="${INK}">P ${cards.p[k]}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${max}px;display:block;margin:0 auto" role="img" aria-label="45 exemples rangés par vraie classe, colorés par la classe prédite">${g}</svg>`;
  }
  const pc = v => Math.round(v * 100) + ' %';


  /* ---------- Solutions SVM linéaires (svm-solver.js, dual exact). ---------- */
  const HARD = window.SVMSolver.solve(LIN, 1000);   // C très grand ≈ hard margin (données séparables)
  const C_VALUES = [0.01, 0.05, 0.2, 1, 10, 100];
  const C_FITS = {};
  const fitC = c => C_FITS[c] || (C_FITS[c] = window.SVMSolver.solve([...LIN, OUTLIER], c));

  /* Distance d’un point à une droite : y = −2x, A(3,4), pied de la perpendiculaire H(−1,2). */
  function distSvg() {
    const U = 26, x = v => 20 + (v + 2.6) * U, y = v => 20 + (5 - v) * U, W = x(4.6) + 20, H = y(-4.6) + 10;   // même échelle en x et en y : l’angle droit se voit
    let g = `<line x1="${x(-2.6)}" y1="${y(0)}" x2="${x(4.6)}" y2="${y(0)}" stroke="#cbd5e1"/><line x1="${x(0)}" y1="${y(-4.6)}" x2="${x(0)}" y2="${y(5)}" stroke="#cbd5e1"/>`;
    g += `<line x1="${x(-2.3)}" y1="${y(4.6)}" x2="${x(2.3)}" y2="${y(-4.6)}" stroke="${INK}" stroke-width="2.5"/><text x="${x(1.3)}" y="${y(-4.1)}" font-size="14" fill="${INK}" text-anchor="end">y = −2x</text>`;
    g += `<line x1="${x(3)}" y1="${y(4)}" x2="${x(-1)}" y2="${y(2)}" stroke="${ORANGE}" stroke-width="2.5" stroke-dasharray="5 4"/>`;
    g += `<path d="M${x(-1) + 9 * .894} ${y(2) - 9 * .447} l${-9 * .447} ${-9 * .894} l${-9 * .894} ${9 * .447}" fill="none" stroke="${ORANGE}" stroke-width="1.5"/>`;
    g += `<circle cx="${x(3)}" cy="${y(4)}" r="6" fill="${BLUE}"/><text x="${x(3)}" y="${y(4) - 12}" font-size="14" font-weight="700" text-anchor="middle">A(3,4)</text>`;
    g += `<circle cx="${x(-1)}" cy="${y(2)}" r="4" fill="${INK}"/><text x="${x(1.4)}" y="${y(3.6) - 8}" font-size="14" fill="${ORANGE}" font-weight="700" text-anchor="middle">d = 2√5</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" style="width:min(100%,250px);display:block;margin:0 auto" role="img" aria-label="Droite y = −2x, point A(3,4) et sa distance perpendiculaire 2√5">${g}</svg>`;
  }

  /* Diapositive interactive : C varie, la frontière et la marge bougent (12 points + 1 bleu égaré). */
  // Animations du cours SID34 de l’enseignante (copiées dans sid34/), affichées telles quelles.
  const story = (name, h = 500) => `<iframe src="sid34-svm.html?story=${name}" title="Animation SID34" loading="lazy" style="display:block;width:100%;height:${h}px;border:0;border-radius:10px;background:#fff"></iframe>`;
  function cSlide() {
    return {title: 'Le rôle de C : un point bleu égaré', free: true, prompt: 'Faites varier C. Que deviennent la marge et le point bleu égaré ?', render(ctx) {
      ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div data-plot style="flex:0 1 360px"></div>
        <div style="flex:0 1 300px;font-size:clamp(15px,3.6vw,17px);line-height:1.6"><div data-ctl style="margin:0 0 12px"></div><div data-read></div></div></div>`;
      const plot = ctx.visual.querySelector('[data-plot]'), read = ctx.visual.querySelector('[data-read]');
      function draw(c) {
        const m = fitC(c), pts = [...LIN, OUTLIER], wrong = pts.filter((p, i) => p.y * m.scores[i] < 0).length, inside = pts.filter((p, i) => p.y * m.scores[i] < 1 - 1e-6).length;
        plot.innerHTML = plot2d(pts, m, {label: `SVM linéaire avec C = ${c}`}) + legend('classe +1', 'classe −1');
        read.innerHTML = `<div style="font-size:15px;color:${GREY}">Largeur de la marge 2 / ‖w‖</div><div style="font-size:clamp(28px,7vw,40px);font-weight:800;color:${INK}">${fr(2 / m.norm, 2)}</div>` +
          `<div style="margin-top:6px">Points dans la marge ou mal placés (ξ > 0) : <b>${inside}</b><br>Points mal classés : <b>${wrong}</b><br>Vecteurs de support : <b>${m.alpha.filter(a => a > 1e-6).length}</b></div>` +
          `<div style="font-size:15px;color:${GREY};margin-top:8px">${c <= .05 ? 'Petit C : marge large, beaucoup de points tolérés dans la zone neutre.' : c >= 10 ? 'Grand C : chaque écart coûte cher, la marge se resserre autour du point égaré.' : 'Compromis entre marge et erreurs.'}</div>`;
      }
      ctx.slider({label: 'C', values: C_VALUES, value: 1, format: v => fr(v, 2), onInput: draw, into: ctx.visual.querySelector('[data-ctl]')});
      draw(1);
    }};
  }

  /* Intuition du noyau : x sur une droite, puis (x, x²). */
  function liftSvg() {
    const red = [-1.1, -.6, -.1, .4, .9], blue = [-2.9, -2.3, -1.8, 1.7, 2.4, 2.9];
    const W = 330, H = 210, x = v => 25 + (v + 3.2) * 44, y0 = 120, yz = v => 190 - v * 18;
    let a = `<line x1="10" y1="${y0}" x2="${W - 10}" y2="${y0}" stroke="${INK}"/>` + [...red.map(v => [v, RED]), ...blue.map(v => [v, BLUE])].map(([v, c]) => `<circle cx="${x(v)}" cy="${y0}" r="7" fill="${c}" stroke="#fff" stroke-width="1.5"/>`).join('') +
      `<text x="${W / 2}" y="${y0 + 36}" text-anchor="middle" font-size="13" fill="${GREY}">une variable x : aucun seuil ne sépare</text>`;
    let b = `<line x1="10" y1="190" x2="${W - 10}" y2="190" stroke="${INK}"/><line x1="${x(0)}" y1="195" x2="${x(0)}" y2="10" stroke="#cbd5e1"/><text x="${x(0) + 6}" y="20" font-size="12" fill="${GREY}">x²</text>` +
      `<path d="M${Array.from({length: 61}, (_, i) => -3.1 + i * .103).map(v => `${x(v)} ${yz(v * v)}`).join(' L')}" fill="none" stroke="#cbd5e1" stroke-dasharray="4 4"/>` +
      `<line x1="10" y1="${yz(2.2)}" x2="${W - 10}" y2="${yz(2.2)}" stroke="${INK}" stroke-width="2.5"/>` +
      [...red.map(v => [v, RED]), ...blue.map(v => [v, BLUE])].map(([v, c]) => `<circle cx="${x(v)}" cy="${yz(v * v)}" r="7" fill="${c}" stroke="#fff" stroke-width="1.5"/>`).join('') +
      `<text x="${W - 14}" y="${yz(2.2) - 8}" text-anchor="end" font-size="13" fill="${INK}">frontière linéaire</text>`;
    const box = (svg, t) => `<figure style="margin:0;flex:1 1 300px;max-width:420px;text-align:center"><svg viewBox="0 0 ${W} ${H}" style="width:100%" role="img" aria-label="${t}">${svg}</svg><figcaption style="font-weight:700;color:${INK}">${t}</figcaption></figure>`;
    return `<div style="display:flex;flex-wrap:wrap;gap:20px;align-items:center;justify-content:center">${box(a, 'Espace de départ : x')}<div style="font-size:30px;color:${TEAL}">→ φ(x) = (x, x²) →</div>${box(b, 'Espace transformé : (x, x²)')}</div>`;
  }

  /* Réglage de C et γ : grille 3 × 3 de SVM RBF sur les deux anneaux (calculée à l’ouverture de la diapo). */
  function rbfSlide() {
    return {title: 'Tuning des hyperparamètres : C et γ', free: true, prompt: 'Même données, neuf réglages. Lequel généralisera le mieux ?', render(ctx) {
      const Cs = [0.1, 1, 100], Gs = [0.1, 1, 30];
      let h = `<div style="display:grid;grid-template-columns:auto repeat(3,minmax(0,min(15vh,160px)));gap:6px 10px;align-items:center;justify-content:center;font-size:14px"><div></div>${Gs.map(g => `<div style="text-align:center;font-weight:700">γ = ${fr(g)}</div>`).join('')}`;
      Cs.forEach(c => {
        h += `<div style="font-weight:700;text-align:right">C = ${fr(c)}</div>`;
        Gs.forEach(g => { const p = ringPanel(c, g); h += `<div>${p.svg}<div style="text-align:center;font-size:13px;white-space:nowrap"><b style="color:${p.m.test > .1 ? ORANGE : TEAL}">test : ${Math.round(p.m.test * 100)} %</b></div></div>`; });
      });
      h = `<div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div>${h}</div></div><div style="flex:0 1 330px">${block('Lire la grille', '\\(K(x,x\')=\\exp(-\\gamma\\|x-x\'\\|^2)\\)' + ul(['<b>\\(\\gamma\\) grand</b> : chaque point n’influence que son voisinage ; la frontière épouse les points (sur-apprentissage).', '<b>\\(\\gamma\\) petit</b> : frontière très lisse, presque linéaire (sous-apprentissage).', '<b>\\(C\\)</b> : même rôle qu’en linéaire.']) + '« test » = erreur sur 400 nouveaux points. On choisit \\((C,\\gamma)\\) par <b>validation croisée</b>.', 'keep')}</div></div>`;
      ctx.visual.innerHTML = h;
    }};
  }

  /* Multi-classe : 3 classes, frontières OvR. */
  function ovSvg() {
    const pts = [[2, 7.5, 0], [3, 8.5, 0], [1.5, 8.8, 0], [2.6, 6.8, 0], [7, 8, 1], [8, 7, 1], [8.5, 8.6, 1], [7.4, 6.6, 1], [5, 2, 2], [4.2, 1.4, 2], [6, 2.6, 2], [5.4, 1], [4.6, 3, 2]].map(p => (p.length === 2 ? [...p, 2] : p));
    const col = ['#2f62a3', '#c2410c', '#0f766e'], W = 240, X = v => 10 + v * 22, Y = v => 230 - v * 22;
    let g = `<rect x="10" y="10" width="220" height="220" fill="#fff" stroke="#d6dde6"/>`;
    g += `<line x1="${X(5)}" y1="${Y(10)}" x2="${X(5)}" y2="${Y(5)}" stroke="${INK}" stroke-width="2"/><line x1="${X(5)}" y1="${Y(5)}" x2="${X(0)}" y2="${Y(3)}" stroke="${INK}" stroke-width="2"/><line x1="${X(5)}" y1="${Y(5)}" x2="${X(10)}" y2="${Y(3)}" stroke="${INK}" stroke-width="2"/>`;
    pts.forEach(([a, b, c]) => { g += `<circle cx="${X(a)}" cy="${Y(b)}" r="6.5" fill="${col[c]}" stroke="#fff" stroke-width="1.5"/>`; });
    return `<svg viewBox="0 0 240 240" style="width:min(100%,260px);display:block;margin:0 auto" role="img" aria-label="Trois classes séparées par trois frontières">${g}</svg><p style="text-align:center;margin:4px 0 0;font-size:14px;color:${GREY}">3 classes : OvR = 3 SVM, OvO = 3 SVM</p>`;
  }

  /* Courbe ROC interactive : le seuil parcourt les 12 scores. */
  function rocSlide() {
    return {title: 'Courbe ROC : un point par seuil', free: true, prompt: 'Baissez le seuil : le point avance sur la courbe. Où se trouve un bon compromis ?', render(ctx) {
      ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div data-roc style="flex:0 1 300px"></div>
        <div style="flex:1 1 360px;max-width:520px;font-size:clamp(15px,3.6vw,17px);line-height:1.6"><p style="margin:0 0 6px">Un filtre à spams donne un <b>score</b> à 12 messages. On déclare « spam » si score ≥ seuil.</p><div data-strip></div><div data-ctl style="margin:8px 0"></div><div data-read></div></div></div>`;
      const roc = ctx.visual.querySelector('[data-roc]'), strip = ctx.visual.querySelector('[data-strip]'), read = ctx.visual.querySelector('[data-read]');
      const labels = CUTS.map((t, i) => (i === 0 ? 'personne' : i === CUTS.length - 1 ? 'tout' : fr2(t)));
      function draw(k) {
        const t = CUTS[k], r = rocAt(t);
        roc.innerHTML = rocSvg(k); strip.innerHTML = scoreStrip(t);
        read.innerHTML = `<div style="display:flex;gap:18px;flex-wrap:wrap"><div>TPR (sensibilité) = ${r.tp} / 6 = <b>${fr2(r.tp / 6)}</b></div><div>FPR (1 − spécificité) = ${r.fp} / 6 = <b>${fr2(r.fp / 6)}</b></div></div>`;
      }
      ctx.slider({label: 'Seuil', values: CUTS.map((_, i) => i), value: 5, format: i => labels[i], onInput: draw, into: ctx.visual.querySelector('[data-ctl]')});
      draw(5);
    }};
  }

  /* ---------- Deux populations, un seuil (d'après les vidéos de R. Patwari : sensibilité / spécificité, puis ROC).
     Valeur d'un test de 0 à 100 ; sains ~ N(μ0, σ), malades ~ N(μ1, σ). Tout est calculé avec la loi normale. ---------- */
  const SANE = '#2f62a3', SICK = TEAL;
  const ZC = {TN: '#cfdcef', TP: '#bfe3dc', FP: ORANGE, FN: AMBER};
  function Phi(z) { const t = 1 / (1 + .3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-z * z / 2); return z >= 0 ? (1 + y) / 2 : (1 - y) / 2; }
  const pdf = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
  /* Taux au seuil t : sensibilité = P(malade au-dessus), spécificité = P(sain en dessous). */
  const rates = (t, m0, m1, s) => ({sens: 1 - Phi((t - m1) / s), spec: Phi((t - m0) / s)});
  const aucOf = (d, s) => Phi(d / (s * Math.SQRT2));
  const pct = v => Math.round(v * 100) + ' %';
  let curvesSerial = 0;
  /* o : {t, m0, m1, s, w0, w1 (poids des deux groupes), zones, labels, small, noAxis} */
  function curvesSvg(o) {
    const {t = 50, m0 = 35, m1 = 65, s = 10, w0 = 1, w1 = 1, zones = true, labels = true, small = false} = o;
    const W = 460, H = small ? 170 : 230, base = H - 30, X = v => 20 + v * 4.2, top = 22;
    const peak = pdf(0, 0, s) * Math.max(w0, w1), Y = d => base - d / peak * (base - top);
    const id = 'cv' + (++curvesSerial);
    const area = (m, w, a, b) => { a = Math.max(0, a); b = Math.min(100, b); if (b <= a) return ''; let p = `M${X(a)},${base}`; for (let x = a; x <= b + 1e-9; x += .5) p += `L${X(x).toFixed(1)},${Y(w * pdf(x, m, s)).toFixed(1)}`; return p + `L${X(b)},${base}Z`; };
    const line = (m, w) => { let p = ''; for (let x = 0; x <= 100; x += .5) p += (x ? 'L' : 'M') + X(x).toFixed(1) + ',' + Y(w * pdf(x, m, s)).toFixed(1); return p; };
    let g = `<defs><pattern id="${id}fp" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#fff"/><line x1="0" y1="0" x2="0" y2="7" stroke="${ZC.FP}" stroke-width="3"/></pattern><pattern id="${id}fn" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="7" height="7" fill="#fff"/><line x1="0" y1="0" x2="0" y2="7" stroke="${ZC.FN}" stroke-width="3"/></pattern></defs>`;
    if (zones) {
      g += `<path d="${area(m0, w0, 0, t)}" fill="${ZC.TN}"/><path d="${area(m1, w1, t, 100)}" fill="${ZC.TP}" fill-opacity=".9"/>`;
      g += `<path d="${area(m0, w0, t, 100)}" fill="url(#${id}fp)" fill-opacity=".85"/><path d="${area(m1, w1, 0, t)}" fill="url(#${id}fn)" fill-opacity=".85"/>`;
    }
    g += `<path d="${line(m0, w0)}" fill="none" stroke="${SANE}" stroke-width="2.5"/><path d="${line(m1, w1)}" fill="none" stroke="${SICK}" stroke-width="2.5"/>`;
    g += `<line x1="${X(0)}" y1="${base}" x2="${X(100)}" y2="${base}" stroke="${INK}" stroke-width="1.5"/>`;
    [0, 25, 50, 75, 100].forEach(v => { g += `<line x1="${X(v)}" y1="${base}" x2="${X(v)}" y2="${base + 5}" stroke="${INK}"/><text x="${X(v)}" y="${base + 19}" text-anchor="middle" font-size="12" fill="${GREY}">${v}</text>`; });
    if (t > -1 && t < 101) g += `<line x1="${X(t)}" y1="8" x2="${X(t)}" y2="${base + 6}" stroke="#d62828" stroke-width="2.5" stroke-dasharray="7 5"/>`;
    if (labels) {
      const lab = (txt, x, y, c) => `<text x="${X(x)}" y="${y}" text-anchor="middle" font-size="${small ? 13 : 15}" font-weight="700" fill="${c}">${txt}</text>`;
      const h0 = Y(w0 * pdf(m0, m0, s)), h1 = Y(w1 * pdf(m1, m1, s));
      g += lab('sains', m0, h0 - 8, SANE) + lab('malades', m1, Math.max(h1 - 8, 14), SICK);
    }
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${small ? 300 : 520}px;display:block;margin:0 auto" role="img" aria-label="Deux courbes : valeurs du test chez les sains et chez les malades, avec un seuil">${g}</svg>`;
  }
  const zoneKey = `<div style="display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;font-size:14px;color:${GREY};margin-top:4px">
    <span><i style="display:inline-block;width:14px;height:12px;background:${ZC.TN};vertical-align:-1px"></i> VN : sain, test −</span>
    <span><i style="display:inline-block;width:14px;height:12px;background:repeating-linear-gradient(45deg,${ZC.FP} 0 3px,#fff 3px 6px);vertical-align:-1px"></i> FP : sain, test +</span>
    <span><i style="display:inline-block;width:14px;height:12px;background:repeating-linear-gradient(-45deg,${ZC.FN} 0 3px,#fff 3px 6px);vertical-align:-1px"></i> FN : malade, test −</span>
    <span><i style="display:inline-block;width:14px;height:12px;background:${ZC.TP};vertical-align:-1px"></i> VP : malade, test +</span></div>`;
  /* Tableau 2 × 2 aux couleurs des zones, en % de chaque groupe. */
  function zoneTable(r) {
    const c = (bg, txt, hatch) => `<td style="padding:8px 14px;text-align:center;font-weight:700;border:2px solid #fff;background:${hatch ? `repeating-linear-gradient(${hatch},${bg}33 0 4px,#fff 4px 8px)` : bg}">${txt}</td>`;
    return `<table style="border-collapse:collapse;margin:0 auto;font-size:clamp(14px,3.6vw,17px)"><tr><th></th><th style="padding:4px 12px;color:${SICK}">malade</th><th style="padding:4px 12px;color:${SANE}">sain</th></tr>
      <tr><th style="padding:4px 10px;text-align:right">test +</th>${c(ZC.TP, 'VP ' + pct(r.sens))}${c(ZC.FP, 'FP ' + pct(1 - r.spec), '45deg')}</tr>
      <tr><th style="padding:4px 10px;text-align:right">test −</th>${c(ZC.FN, 'FN ' + pct(1 - r.sens), '-45deg')}${c(ZC.TN, 'VN ' + pct(r.spec))}</tr></table>`;
  }
  /* Petit graphique : un point sur une courbe paramétrée par le seuil. */
  function miniPlot(pts, cur, xl, yl, diag, fill) {
    const S = 170, P = 30, X = v => P + v * S, Y = v => P + S - v * S;
    let g = `<rect x="${P}" y="${P}" width="${S}" height="${S}" fill="#fff" stroke="#cfd6df"/>`;
    if (fill) g += `<path d="M${X(0)},${Y(0)}${pts.map(([a, b]) => `L${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join('')}L${X(1)},${Y(0)}Z" fill="${TEAL}" fill-opacity=".14"/>`;
    if (diag) g += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" stroke="#9aa3ad" stroke-dasharray="5 4"/>`;
    g += `<path d="${pts.map(([a, b], i) => (i ? 'L' : 'M') + X(a).toFixed(1) + ',' + Y(b).toFixed(1)).join('')}" fill="none" stroke="${TEAL}" stroke-width="2.5"/>`;
    if (cur) g += `<circle cx="${X(cur[0])}" cy="${Y(cur[1])}" r="7" fill="#d62828" stroke="#fff" stroke-width="2"/>`;
    g += `<text x="${X(.5)}" y="${P + S + 22}" text-anchor="middle" font-size="13" fill="${INK}">${xl}</text><text transform="translate(${P - 12},${Y(.5)}) rotate(-90)" text-anchor="middle" font-size="13" fill="${INK}">${yl}</text>`;
    g += `<text x="${X(0)}" y="${P + S + 12}" text-anchor="middle" font-size="10" fill="${GREY}">0</text><text x="${X(1)}" y="${P + S + 12}" text-anchor="middle" font-size="10" fill="${GREY}">1</text><text x="${P - 4}" y="${Y(1) + 4}" text-anchor="end" font-size="10" fill="${GREY}">1</text>`;
    return `<svg viewBox="0 0 ${S + P + 12} ${S + P + 32}" style="width:100%;max-width:220px;display:block;margin:0 auto">${g}</svg>`;
  }
  const rocPts = (m0, m1, s) => { const a = []; for (let t = 130; t >= -30; t -= 1) { const r = rates(t, m0, m1, s); a.push([1 - r.spec, r.sens]); } return a; };
  const GRADE = a => (a = Math.round(a * 100) / 100, a >= .9 ? 'excellent' : a >= .8 ? 'bon' : a >= .7 ? 'passable' : a >= .6 ? 'médiocre' : 'échec : le hasard');

  /* Diapo : déplacer le seuil, lire la sensibilité et la spécificité. */
  function thresholdSlide() {
    return {title: 'Déplacer le seuil', free: true, prompt: 'Déplacez le seuil rouge. Que gagne-t-on, que perd-on ? Allez jusqu’aux deux bouts.', render(ctx) {
      ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div style="flex:1 1 380px;max-width:540px"><div data-fig></div>${zoneKey}<div data-ctl style="margin-top:8px"></div></div>
        <div style="flex:0 1 330px;font-size:clamp(15px,3.6vw,17px);line-height:1.6"><div data-tab></div><div data-read style="margin-top:10px"></div></div></div>`;
      const q = k => ctx.visual.querySelector(k);
      const draw = t => {
        const r = rates(t, 35, 65, 10);
        q('[data-fig]').innerHTML = curvesSvg({t}); q('[data-tab]').innerHTML = zoneTable(r);
        const msg = t <= 10 ? `<b style="color:${ORANGE}">Tout le monde est « positif ».</b> Aucun malade raté, mais le test ne distingue plus rien : inutile de le faire passer.`
          : t >= 90 ? `<b style="color:${ORANGE}">Tout le monde est « négatif ».</b> Aucun sain inquiété, mais on renvoie tous les malades chez eux.`
          : 'Seuil vers la droite : spécificité ↑, sensibilité ↓. Vers la gauche : l’inverse.';
        q('[data-read]').innerHTML = `<div>Sensibilité  = VP / malades = <b style="color:${SICK}">${pct(r.sens)}</b></div><div>Spécificité = VN / sains = <b style="color:${SANE}">${pct(r.spec)}</b></div><p style="margin:8px 0 0">${msg}</p>`;
      };
      const vals = []; for (let t = 0; t <= 100; t += 5) vals.push(t);
      ctx.slider({label: 'Seuil', values: vals, value: 50, format: v => String(v), onInput: draw, into: q('[data-ctl]')});
      draw(50);
    }};
  }

  /* Diapo : la même balance, tracée de deux façons ; la 2e est la courbe ROC. */
  function flipSlide() {
    return {title: 'De la balance à la courbe ROC', free: true, prompt: 'Le point rouge, c’est le seuil. Pourquoi met-on 1 − spécificité en abscisse ?', render(ctx) {
      const spPts = [], m0 = 35, m1 = 65, s = 10;
      for (let t = 130; t >= -30; t -= 1) { const r = rates(t, m0, m1, s); spPts.push([r.spec, r.sens]); }
      const roc = rocPts(m0, m1, s);
      ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:center"><div style="flex:1 1 340px;max-width:440px"><div data-fig></div><div data-ctl style="margin-top:6px"></div></div>
        <div style="flex:0 1 220px"><div data-a></div><p style="text-align:center;margin:2px 0 0;font-size:14px;color:${GREY}">une monte, l’autre descend</p></div>
        <div style="flex:0 1 220px"><div data-b></div><p style="text-align:center;margin:2px 0 0;font-size:14px;color:${TEAL};font-weight:700">courbe ROC : elles montent ensemble</p></div></div>
        <div data-read style="text-align:center;margin-top:10px;font-size:clamp(15px,3.6vw,17px)"></div>`;
      const q = k => ctx.visual.querySelector(k);
      const draw = t => {
        const r = rates(t, m0, m1, s);
        q('[data-fig]').innerHTML = curvesSvg({t, small: true});
        q('[data-a]').innerHTML = miniPlot(spPts, [r.spec, r.sens], 'spécificité', 'sensibilité');
        q('[data-b]').innerHTML = miniPlot(roc, [1 - r.spec, r.sens], '1 − spécificité (FPR)', 'sensibilité (TPR)', true);
        q('[data-read]').innerHTML = `Seuil ${t} : sensibilité <b>${pct(r.sens)}</b>, spécificité <b>${pct(r.spec)}</b>, donc 1 − spécificité = <b style="color:${ORANGE}">${pct(1 - r.spec)}</b> = la zone hachurée des sains (faux positifs).`;
      };
      const vals = []; for (let t = 10; t <= 90; t += 5) vals.push(t);
      ctx.slider({label: 'Seuil', values: vals, value: 50, format: v => String(v), onInput: draw, into: q('[data-ctl]')});
      draw(50);
    }};
  }

  /* Diapo : plus les courbes se séparent, plus l'AUC grandit. Écarts choisis pour AUC 0,5 / 0,7 / 0,8 / 0,9 / 0,98. */
  const GAPS = [0, 7.4, 11.9, 18.1, 30];
  function separationSlide() {
    return {title: 'Plus les courbes se séparent, plus l’AUC grandit', free: true, prompt: 'Quatre tests pour la même maladie. Lequel choisiriez-vous ?', render(ctx) {
      ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div style="flex:1 1 360px;max-width:500px"><div data-fig></div><div data-ctl style="margin-top:8px"></div></div>
        <div style="flex:0 1 240px"><div data-roc></div><div data-read style="text-align:center;font-size:clamp(16px,3.8vw,19px);margin-top:4px"></div></div>
        <div style="flex:0 1 230px">${table(['AUC', 'Test'], [['0,9 – 1', 'excellent'], ['0,8 – 0,9', 'bon'], ['0,7 – 0,8', 'passable'], ['0,6 – 0,7', 'médiocre'], ['0,5 – 0,6', 'échec']])}</div></div>`;
      const q = k => ctx.visual.querySelector(k);
      const draw = k => {
        const d = GAPS[k], m0 = 50 - d / 2, m1 = 50 + d / 2, a = aucOf(d, 10);
        q('[data-fig]').innerHTML = curvesSvg({t: -5, m0, m1, zones: false});
        q('[data-roc]').innerHTML = miniPlot(rocPts(m0, m1, 10), null, '1 − spécificité', 'sensibilité', true, true);
        q('[data-read]').innerHTML = `AUC ≈ <b style="color:${TEAL}">${fr2(a)}</b> · ${GRADE(a)}`;
      };
      ctx.slider({label: 'Écart entre les courbes', values: GAPS.map((_, i) => i), value: 3, format: i => ['aucun', 'faible', 'moyen', 'grand', 'énorme'][i], onInput: draw, into: q('[data-ctl]')});
      draw(3);
    }};
  }
  /* Trois tests à associer à leurs courbes ROC (quiz). */
  const MATCH = {tests: [['A', 30], ['B', 0], ['C', 11.9]], rocs: [['1', 30], ['2', 11.9], ['3', 0]]};
  const matchFig = () => `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,190px));gap:4px 18px;justify-content:center;align-items:end">` +
      MATCH.tests.map(([n, d]) => `<div style="text-align:center"><b style="font-size:20px">${n}</b>${curvesSvg({t: -5, m0: 50 - d / 2, m1: 50 + d / 2, zones: false, labels: false, small: true})}</div>`).join('') +
      MATCH.rocs.map(([n, d]) => `<div style="text-align:center;margin-top:8px"><b style="font-size:20px">${n}</b>${miniPlot(rocPts(50 - d / 2, 50 + d / 2, 10), null, 'FPR', 'TPR', true, true)}</div>`).join('') + `</div>`;

  /* Diapo : d'où vient le nom « ROC » ? Un écran radar, des avions et du bruit. */
  function radarSvg() {
    const c = 110, R = 96; let g = `<circle cx="${c}" cy="${c}" r="${R}" fill="#0b3b36"/>`;
    [32, 64, 96].forEach(r => { g += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#2f8f80" stroke-width="1"/>`; });
    g += `<line x1="${c}" y1="${c - R}" x2="${c}" y2="${c + R}" stroke="#2f8f80"/><line x1="${c - R}" y1="${c}" x2="${c + R}" y2="${c}" stroke="#2f8f80"/><path d="M${c},${c} L${c + R},${c} A${R},${R} 0 0,0 ${c + R * Math.cos(.6)},${c - R * Math.sin(.6)} Z" fill="#5eead4" fill-opacity=".25"/>`;
    [[60, 52, 1], [150, 70, 1], [140, 150, 1]].forEach(([x, y]) => { g += `<circle cx="${x}" cy="${y}" r="6" fill="#5eead4"/>`; });
    [[80, 140], [52, 100], [128, 40], [170, 118], [100, 170]].forEach(([x, y]) => { g += `<circle cx="${x}" cy="${y}" r="3" fill="#5eead4" fill-opacity=".55"/>`; });
    return `<svg viewBox="0 0 220 220" style="width:min(100%,240px);display:block;margin:0 auto" role="img" aria-label="Écran radar : trois avions et des échos de bruit">${g}</svg><p style="text-align:center;margin:4px 0 0;font-size:14px;color:${GREY}">gros points : avions · petits : bruit</p>`;
  }

  /* Diapo : maladie rare. Sensibilité et spécificité ne bougent pas ; la précision s'effondre. */
  const PREVS = [.5, .2, .1, .05, .01];
  function rareSlide() {
    return {title: 'Et si la maladie est rare ?', free: true, prompt: 'Même test, même seuil 50. On réduit la part de malades. Qu’est-ce qui change ?', render(ctx) {
      ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div style="flex:1 1 380px;max-width:520px"><div data-fig></div><div data-ctl style="margin-top:8px"></div></div>
        <div style="flex:0 1 360px;font-size:clamp(15px,3.6vw,17px);line-height:1.6"><div data-read></div></div></div>`;
      const q = k => ctx.visual.querySelector(k), r = rates(50, 35, 65, 10);
      const draw = k => {
        const p = PREVS[k], n1 = 1000 * p, n0 = 1000 - n1, tp = r.sens * n1, fp = (1 - r.spec) * n0, prec = tp / (tp + fp);
        q('[data-fig]').innerHTML = curvesSvg({t: 50, w0: 1 - p, w1: p});
        q('[data-read]').innerHTML = `<p style="margin:0 0 6px">Sur 1 000 personnes : <b>${fr(n1, 0)}</b> malades, <b>${fr(n0, 0)}</b> sains.</p>` +
          table(['', 'valeur'], [['Sensibilité (rappel)', pct(r.sens)], ['Spécificité', pct(r.spec)], [`Précision = VP / (VP + FP)`, `<b style="color:${prec < .5 ? ORANGE : TEAL}">${pct(prec)}</b>`], ['Accuracy de « tout négatif »', pct(1 - p)]]) +
          `<p style="margin:8px 0 0">${prec < .5 ? `Parmi les tests positifs, <b>${pct(1 - prec)}</b> sont des fausses alertes : ${fr(fp, 0)} FP contre ${fr(tp, 0)} VP.` : 'Sensibilité et spécificité se lisent dans chaque courbe séparément : elles ne dépendent pas de la part de malades.'}</p>`;
      };
      ctx.slider({label: 'Part de malades', values: PREVS.map((_, i) => i), value: 0, format: i => fr(PREVS[i] * 100, 0) + ' %', onInput: draw, into: q('[data-ctl]')});
      draw(0);
    }};
  }

  /* Effectifs par classe de l’exemple à 45 exemples. */
  function barSvg() {
    const W = 230, H = 170, bw = 36;
    let g = SUP.map((s, k) => `<rect x="${20 + k * 52}" y="${145 - s * 8}" width="${bw}" height="${s * 8}" rx="4" fill="${k === 1 ? ORANGE : TEAL}"/><text x="${20 + k * 52 + bw / 2}" y="${139 - s * 8}" text-anchor="middle" font-size="13" font-weight="700">${s}</text><text x="${20 + k * 52 + bw / 2}" y="162" text-anchor="middle" font-size="14">${CLS[k]}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" style="width:min(100%,240px);display:block;margin:0 auto" role="img" aria-label="Effectifs par classe : A 15, B 5, C 10, D 15">${g}</svg>`;
  }

  const chapters = [
    /* ================= 1. SVM linéaire ================= */
    {title: 'SVM linéaire : la marge maximale', minutes: 20, question: 'Plusieurs droites séparent les classes : laquelle choisir ?', steps: [
      slide('Quelle droite choisir ?', () => cols(plot2d(LIN, null, {extraLines: [[1, 1, 10.5, '#94a3b8'], [2.2, 1, 15.5, '#94a3b8'], [.35, 1, 7.6, '#94a3b8']], label: 'Trois droites qui séparent toutes les deux classes'}) + legend('classe +1', 'classe −1'),
        big(`<p style="margin:0 0 10px">Les trois droites séparent parfaitement les points d’apprentissage.</p><p style="margin:0">Laquelle classera le mieux un <b>nouveau</b> point ?</p>`) +
        block('Idée du SVM', 'Choisir la droite la plus <b>éloignée</b> des deux classes : celle qui laisse la plus large <b>zone neutre</b>.', 'keep'), 1, 1), 'Laquelle prendriez-vous, et pourquoi ?'),
      slide('Principe géométrique du SVM linéaire', () => block('Rappel', 'La distance entre un point \\((x_0,y_0)\\) et une droite d’équation \\(ax+by+c=0\\) se calcule par :\\[d=\\frac{|a x_0+b y_0+c|}{\\sqrt{a^2+b^2}}\\]') +
        cols(distSvg(), block('Exemple : droite \\(y=-2x\\)', 'On réécrit : \\(2x+y=0\\) ⇒ \\(a=2,\\ b=1,\\ c=0\\).<br>Pour le point \\(A(3,4)\\) :\\[d=\\frac{|2\\cdot3+1\\cdot4+0|}{\\sqrt{2^2+1^2}}=\\frac{10}{\\sqrt5}=2\\sqrt5\\approx4{,}47\\]', 'keep'), .8, 1.2)),
      slide('Pas à pas : la distance à la frontière', () => story('distance')),
      slide('Notion de marge', () => block('Principe', 'La <b>marge</b> correspond au <b>double de la distance</b> \\(d\\) :\\[\\text{marge}=2\\times d\\]Elle représente une <b>zone neutre</b> (<i>no man’s land</i>) : aucun point d’apprentissage ne doit se trouver à l’intérieur.') +
        cols(block('Exemple', 'Si \\(d=2\\sqrt5\\), alors \\(\\text{marge}=2\\times2\\sqrt5=4\\sqrt5\\approx8{,}94\\).', 'keep'),
          block('Attention', 'Cette marge n’est pas forcément optimale : l’hyperplan optimal est celui qui <b>maximise la marge</b> sur l’ensemble des données.', 'warn'))),
      slide('Marge maximale dans les SVM', () => cols(plot2d(LIN, HARD, {label: 'SVM linéaire à marge maximale : frontière, deux droites de marge, vecteurs de support entourés'}) +
          `<div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;font-size:13px;color:${GREY};margin-top:4px"><span>━ \\(w\\cdot x+b=0\\)</span><span style="color:${BLUE}">╌ \\(H_1\\)</span><span style="color:${RED}">╌ \\(H_2\\)</span><span>◯ vecteur de support</span></div>`,
        block('Objectif', 'Trouver l’<b>hyperplan optimal</b> qui maximise la marge entre les deux classes :\\[H_1: w\\cdot x+b=1\\qquad H_2: w\\cdot x+b=-1\\]') +
        block('Distance entre deux droites parallèles', '\\[m=\\frac{2}{\\|w\\|}\\]Maximiser la marge ⟺ <b>minimiser</b> \\(\\|w\\|\\).', 'keep') +
        `<p style="margin:0;font-size:15px;color:${GREY}">Ici : \\(\\|w\\|=${fr(HARD.norm, 3)}\\), marge \\(=${fr(2 / HARD.norm, 2)}\\) ; seuls ${HARD.alpha.filter(a => a > 1e-6).length} points touchent la marge.</p>`, 1, 1.1)),
      slide('Pas à pas : comprendre le SVM', () => story('svm')),
      slide('Formulation du problème', () => `<div style="max-width:720px;margin:0 auto">` + block('Pour des données séparables', 'On veut trouver \\(w\\) et \\(b\\) tels que :\\[y_i\\,(w\\cdot x_i+b)\\ge1\\quad\\forall i\\]et maximiser la marge \\(\\dfrac{2}{\\|w\\|}\\).') +
        block('Problème d’optimisation équivalent', '\\[\\min_{w,b}\\ \\frac12\\|w\\|^2\\quad\\text{sous les contraintes}\\quad y_i\\,(w\\cdot x_i+b)\\ge1\\]', 'keep') +
        `<p style="text-align:center;margin:0;font-style:italic">→ Problème quadratique convexe, à solution unique.</p></div>`),
      slide('Cas non parfaitement séparables', () => `<div style="max-width:760px;margin:0 auto">` + block('Données bruitées ou non linéaires', 'On introduit des <b>variables de relâchement</b> \\(\\xi_i\\ge0\\) :\\[y_i\\,(w\\cdot x_i+b)\\ge1-\\xi_i\\]Elles mesurent combien chaque point viole la marge.') +
        block('Problème régularisé (SVM souple)', '\\[\\min_{w,b,\\xi}\\ \\frac12\\|w\\|^2+C\\sum_{i=1}^{n}\\xi_i\\quad\\text{sous contraintes}\\quad y_i\\,(w\\cdot x_i+b)\\ge1-\\xi_i,\\ \\ \\xi_i\\ge0\\]', 'keep') +
        `<p style="text-align:center;margin:0;font-style:italic">→ L’hyperparamètre \\(C\\) contrôle le compromis entre marge et erreurs.</p></div>`),
      slide('Pas à pas : la marge souple', () => story('slack')),
      slide('Vecteurs de support et solution duale', () => `<div style="max-width:760px;margin:0 auto">` + block('Principe du Lagrangien', 'On introduit des multiplicateurs de Lagrange \\(\\alpha_i\\ge0\\) et on résout :\\[L(w,b,\\alpha)=\\frac12\\|w\\|^2-\\sum_i\\alpha_i\\big[y_i(w\\cdot x_i+b)-1\\big]\\]') +
        block('Problème dual', '\\[\\max_{\\alpha}\\ \\sum_i\\alpha_i-\\frac12\\sum_{i,j}\\alpha_i\\alpha_j y_i y_j\\,(x_i\\cdot x_j)\\quad\\text{sous}\\quad\\alpha_i\\ge0,\\ \\ \\sum_i\\alpha_i y_i=0\\]', 'keep') +
        big(`<p style="margin:0">Seuls les points avec \\(\\alpha_i>0\\) interviennent dans la solution : \\(w=\\sum_i\\alpha_i y_i x_i\\).</p><p style="margin:6px 0 0;text-align:center;font-style:italic">→ Ce sont les <b>vecteurs de support</b>.</p>`) + `</div>`),
      slide('Pas à pas : le dual et les vecteurs de support', () => story('dual')),
      cSlide(),
      slide('Hard margin vs Soft margin', () => big(ul(['L’hyperplan du SVM est déterminé uniquement par les <b>vecteurs de support</b>.', 'Maximiser la marge revient à <b>minimiser la complexité du modèle</b>.',
          'Le paramètre \\(C\\) règle le compromis : grand \\(C\\) → peu d’erreurs, marge étroite ; petit \\(C\\) → plus d’erreurs tolérées, marge large.'])) +
        `<div style="margin-top:14px">${cols(block('Hard margin SVM', '\\[\\min_{w,b}\\ \\frac12\\|w\\|^2\\]sous contraintes : \\(y_i(w\\cdot x_i+b)\\ge1,\\ \\forall i\\)'),
          block('Soft margin SVM', '\\[\\min_{w,b,\\xi}\\ \\frac12\\|w\\|^2+C\\sum_{i=1}^{m}\\xi_i\\]sous contraintes : \\(y_i(w\\cdot x_i+b)\\ge1-\\xi_i,\\ \\xi_i\\ge0\\)'))}</div>`),
      quiz('Le rôle de C', () => `<div style="margin-top:20px">${table(['', 'Petit \\(C\\)', 'Grand \\(C\\)'], [['Marge', 'large', 'étroite'], ['Erreurs tolérées', 'beaucoup', 'peu'], ['Risque', 'sous-apprentissage', 'sur-apprentissage']])}</div>`,
        'Un seul point <b>bruité</b> (étiquette fausse) est tombé du mauvais côté. Avec un <b>très grand</b> \\(C\\), que fait le SVM ?', [
          {text: 'Il ignore ce point : la marge reste large', why: 'C’est le comportement d’un <b>petit</b> \\(C\\) : chaque erreur coûte peu.'},
          {text: 'Il rétrécit la marge et tord sa frontière pour réduire l’erreur sur ce point', right: true, why: 'Oui : avec un grand \\(C\\), chaque \\(\\xi_i\\) coûte très cher. Le SVM sacrifie la marge pour un point qui n’est peut-être que du bruit : risque de sur-apprentissage.'},
          {text: 'Il supprime le point des données', why: 'Le SVM ne supprime jamais de point : il paie un coût \\(C\\,\\xi_i\\) pour lui.'}])
    ]},

    /* ================= 2. SVM à noyau ================= */
    {title: 'SVM non linéaire : l’astuce du noyau', minutes: 19, question: 'Et si aucune droite ne sépare les classes ?', steps: [
      slide('SVM avec noyau : intuition', () => liftSvg() + `<p style="text-align:center;margin:10px 0 0;font-size:clamp(15px,3.8vw,18px)">Sur la droite, aucun seuil ne sépare les rouges des bleus. En ajoutant la coordonnée \\(x^2\\), une simple droite horizontale suffit.</p>`),
      slide('Rappel SVM linéaire : primal', () => cols(block('Hard margin', '\\[\\min_{w,b}\\ \\frac12\\|w\\|^2\\]sous contraintes :\\[y_i(w^\\top x_i+b)\\ge1,\\quad\\forall i\\]'),
        block('Soft margin', '\\[\\min_{w,b,\\xi}\\ \\frac12\\|w\\|^2+C\\sum_{i=1}^{m}\\xi_i\\]sous contraintes :\\[y_i(w^\\top x_i+b)\\ge1-\\xi_i,\\quad\\xi_i\\ge0\\]'))),
      slide('Rappel SVM linéaire : dual', () => cols(block('Hard margin', '\\[\\max_{\\alpha}\\ \\sum_{i=1}^{m}\\alpha_i-\\frac12\\sum_{i=1}^{m}\\sum_{j=1}^{m}\\alpha_i\\alpha_j y_i y_j\\,(x_i^\\top x_j)\\]sous contraintes : \\(\\alpha_i\\ge0\\) et \\(\\sum_i\\alpha_i y_i=0\\)'),
        block('Soft margin', '\\[\\max_{\\alpha}\\ \\sum_{i=1}^{m}\\alpha_i-\\frac12\\sum_{i=1}^{m}\\sum_{j=1}^{m}\\alpha_i\\alpha_j y_i y_j\\,(x_i^\\top x_j)\\]sous contraintes : \\(0\\le\\alpha_i\\le C\\) et \\(\\sum_i\\alpha_i y_i=0\\)')) +
        `<div style="text-align:center;font-size:clamp(17px,4vw,21px)">Les données n’apparaissent que par des produits scalaires : \\(K(x_i,x_j)=x_i^\\top x_j\\)</div>`),
      slide('SVM non linéaire', () => cols(block('Hard margin', '\\[\\max_{\\alpha}\\ \\sum_{i=1}^{m}\\alpha_i-\\frac12\\sum_{i,j}\\alpha_i\\alpha_j y_i y_j\\,K(x_i,x_j)\\]sous contraintes : \\(\\alpha_i\\ge0\\) et \\(\\sum_i\\alpha_i y_i=0\\)'),
        block('Soft margin', '\\[\\max_{\\alpha}\\ \\sum_{i=1}^{m}\\alpha_i-\\frac12\\sum_{i,j}\\alpha_i\\alpha_j y_i y_j\\,K(x_i,x_j)\\]sous contraintes : \\(0\\le\\alpha_i\\le C\\) et \\(\\sum_i\\alpha_i y_i=0\\)')) +
        `<div style="text-align:center;font-size:clamp(17px,4vw,21px)">\\[K(x_i,x_j)=\\langle\\phi(x_i),\\phi(x_j)\\rangle\\]On remplace seulement le produit scalaire.</div>`),
      slide('Kernel trick : non-linéarité sans expliciter φ(x)', () => `<div style="max-width:760px;margin:0 auto">` + big(ul(['Idée : transformer \\(x\\mapsto\\phi(x)\\) dans un espace (très) grand où la séparation devient linéaire.',
          'Mais on évite de calculer \\(\\phi(x)\\) :\\[K(x,x\')=\\langle\\phi(x),\\phi(x\')\\rangle\\]'])) +
        block('Exemples de noyaux', ul(['RBF : \\(K(x,x\')=\\exp\\big(-\\gamma\\,\\|x-x\'\\|^2\\big)\\)', 'Polynomial : \\(K(x,x\')=(x^\\top x\'+c)^d\\)'])) + `</div>`),
      slide('Exemple : projection explicite (sans kernel trick)', () => `<div style="max-width:760px;margin:0 auto">` + big(`<p style="margin:0">Considérons un noyau polynomial de degré 2 :</p>\\[\\phi:\\mathbb R^2\\to\\mathbb R^6,\\qquad\\phi(x)=\\big(1,\\ \\sqrt2\\,x_1,\\ \\sqrt2\\,x_2,\\ x_1^2,\\ \\sqrt2\\,x_1x_2,\\ x_2^2\\big)\\]`) +
        block('Pour le vecteur \\(x=(1,2)\\)', '\\[\\phi(x)=\\big(1,\\ \\sqrt2,\\ 2\\sqrt2,\\ 1,\\ 2\\sqrt2,\\ 4\\big)\\]', 'keep') +
        block('Pour \\(x\'=(3,4)\\)', '\\[\\phi(x\')=\\big(1,\\ 3\\sqrt2,\\ 4\\sqrt2,\\ 9,\\ 12\\sqrt2,\\ 16\\big)\\]', 'keep') + `</div>`),
      slide('Produit scalaire dans l’espace transformé', () => `<div style="max-width:780px;margin:0 auto">` + big(`\\[\\langle\\phi(x),\\phi(x\')\\rangle=1\\cdot1+\\sqrt2\\cdot3\\sqrt2+2\\sqrt2\\cdot4\\sqrt2+1\\cdot9+2\\sqrt2\\cdot12\\sqrt2+4\\cdot16\\]\\[=1+6+16+9+48+64=\\mathbf{144}\\]`) +
        block('Coût', 'Construire deux vecteurs de dimension 6, puis 6 multiplications. Avec un degré plus grand ou plus de variables, la dimension de \\(\\phi\\) explose.', 'warn') + `</div>`),
      quiz('Utilisation du kernel trick', () => `<div style="max-width:780px;margin:0 auto">` + big(`<p style="margin:0">Au lieu de calculer la projection dans \\(\\mathbb R^6\\), on utilise directement le noyau polynomial :</p>\\[K(x,x\')=(x_1x_1\'+x_2x_2\'+1)^2\\]\\[K\\big((1,2),(3,4)\\big)=(1\\cdot3+2\\cdot4+1)^2=12^2=\\mathbf{144}\\]`) +
        block('', '<b>Même résultat, sans projection explicite.</b>', 'keep') + `</div>`,
        'Avec le même noyau, que vaut \\(K\\big((1,0),(2,1)\\big)\\) ?', [
          {text: '3', why: 'C’est \\(1\\cdot2+0\\cdot1+1\\) : il manque le carré.'},
          {text: '4', why: 'Vous avez oublié le \\(+1\\) : \\((2+0+1)^2\\).'},
          {text: '9', right: true, why: 'Oui : \\((1\\cdot2+0\\cdot1+1)^2=3^2=9\\). Un produit scalaire en dimension 2, puis un carré.'}]),
      rbfSlide(),
      slide('SVM non linéaire vs SVM linéaire', () => `<div style="margin-top:10px">${table(['', 'SVM linéaire', 'SVM noyau (non linéaire)'], [['Frontière', 'hyperplan', 'courbe (via noyau)'], ['Hyperparamètres', '\\(C\\)', '\\(C\\) + paramètres du noyau (\\(\\gamma\\), \\(d\\)…)'], ['Coût', 'faible à moyen', 'souvent plus élevé'], ['Interprétabilité', 'meilleure', 'plus faible']])}</div>` +
        `<div style="max-width:640px;margin:18px auto 0">${block('', 'Le noyau apporte de la flexibilité, mais augmente la sensibilité au tuning.', 'keep')}</div>`),
      quiz('SVM pour la discrimination multi-classe', () => cols(ovSvg(), block('Stratégies classiques', ul(['<b>One vs Rest (OvR)</b> : pour chaque classe \\(k\\), un SVM sépare « classe \\(k\\) » contre « toutes les autres ». On obtient \\(K\\) SVM ; on prédit la classe au <b>score le plus élevé</b>.',
          '<b>One vs One (OvO)</b> : un SVM pour chaque paire de classes \\((k,l)\\), soit \\(\\frac{K(K-1)}{2}\\) modèles ; la classe prédite gagne le plus de duels (vote majoritaire).'])), .8, 1.3),
        'Pour reconnaître les <b>10 chiffres</b> (0 à 9) en One vs One, combien de SVM faut-il entraîner ?', [
          {text: '10', why: 'C’est One vs Rest : un SVM par classe.'},
          {text: '45', right: true, why: 'Oui : \\(\\frac{10\\times9}{2}=45\\) paires de chiffres, un SVM par paire.'},
          {text: '90', why: 'Chaque paire n’est comptée qu’une fois : « 3 contre 7 » et « 7 contre 3 » sont le même duel.'}])
    ]},

    /* ================= 3. Courbe ROC ================= */
    {title: 'Courbe ROC et AUC', minutes: 24, question: 'Comparer des classifieurs sans choisir de seuil.', steps: [
      slide('Un test parfait', () => cols(curvesSvg({t: 50, m0: 25, m1: 78, s: 8}), big(ul(['Un test donne une <b>valeur de 0 à 100</b>. On le fait passer à des sains et à des malades.', 'Seuil à 50 : au-dessus, « positif » ; en dessous, « négatif ».', 'Ici, les deux courbes ne se touchent pas : <b>aucune erreur</b>.'])), 1.2, .9)),
      slide('La réalité : les courbes se chevauchent', () => cols(curvesSvg({t: 50}) + zoneKey, zoneTable(rates(50, 35, 65, 10)) +
          `<div style="margin-top:14px">${block('Deux taux, un par courbe', '\\[\\text{sensibilité}=\\frac{VP}{VP+FN}\\qquad\\text{spécificité}=\\frac{VN}{VN+FP}\\]Sensibilité : part de la courbe <b>malades</b> à droite du seuil. Spécificité : part de la courbe <b>sains</b> à gauche.')}</div>`, 1.2, 1)),
      thresholdSlide(),
      quiz('Où placer le seuil ?', () => cols(curvesSvg({t: 50}) + zoneKey, block('Deux erreurs, deux coûts', ul(['<b>FN</b> : un malade renvoyé chez lui.', '<b>FP</b> : un sain inquiété, examens en plus.']) + '<p style="margin:8px 0 0">Le bon seuil dépend de l’erreur la plus grave.</p>', 'keep'), 1.2, 1),
        'Dépistage d’une maladie grave ; le traitement est simple et sans danger. Où placer le seuil ?', [
          {text: 'Plutôt à droite : on veut surtout éviter les fausses alertes', why: 'Ce serait le bon choix si le traitement était lourd ou risqué. Ici, rater un malade coûte bien plus cher.'},
          {text: 'Toujours là où les deux courbes se croisent', why: 'Le croisement équilibre les deux erreurs, mais elles n’ont pas le même coût ici.'},
          {text: 'Plutôt à gauche : on accepte des fausses alertes pour ne rater aucun malade', right: true, why: 'Oui : rater un malade est grave, traiter un sain l’est peu. On monte la sensibilité, la spécificité baisse.'}]),
      flipSlide(),
      rocSlide(),
      separationSlide(),
      quiz('Associer chaque test à sa courbe ROC', matchFig, 'Le test C a des courbes qui se chevauchent en partie. Quelle est sa courbe ROC ?', [
          {text: 'Courbe 1', why: 'La courbe 1 colle au coin supérieur gauche : c’est le test A, aux courbes bien séparées.'},
          {text: 'Courbe 2', right: true, why: 'Oui : chevauchement partiel, courbe ROC au-dessus de la diagonale mais loin du coin (AUC ≈ 0,8).'},
          {text: 'Courbe 3', why: 'La courbe 3 est la diagonale : c’est le test B, aux courbes superposées (AUC = 0,5).'}]),
      slide('Lire une courbe ROC', () => cols(rocSvg(7), big(ul(['Chaque seuil de décision donne une paire (FPR, TPR) ; en faisant varier le seuil, on trace la courbe.',
          'Un bon classifieur se rapproche du <b>coin supérieur gauche</b>.', 'La <b>diagonale</b> (45°) représente un classifieur aléatoire : au-dessus, le modèle est utile ; proche d’elle, il est médiocre.'])), .9, 1.1)),
      slide('Pourquoi « ROC » ?', () => cols(radarSvg(), big(`<p style="margin:0 0 8px">Seconde Guerre mondiale : un <b>opérateur radar</b> (<i>receiver operator</i>) voit des échos sur l’écran. Avion ennemi ou simple bruit ?</p>` +
          ul(['Avion signalé : vrai positif.', 'Bruit signalé comme avion : <b>fausse alerte</b> (faux positif).', 'Chaque opérateur a son taux de vrais positifs et son taux de fausses alertes : sa <b>caractéristique</b>.']) +
          `<p style="margin:8px 0 0">D’où <b>R</b>eceiver <b>O</b>perating <b>C</b>haracteristic. La médecine l’a reprise ensuite pour juger des tests.</p>`), .8, 1.2)),
      quiz('Interpréter l’AUC', () => cols(block('Interprétation', 'L’AUC (aire sous la courbe ROC) est la <b>probabilité qu’un positif ait un score plus élevé qu’un négatif</b>.') +
          block('Repères', ul(['AUC \\(=0{,}5\\) : aléatoire', 'AUC \\(=1\\) : parfait', 'AUC \\(\\approx0{,}7\\)–\\(0{,}8\\) : souvent « acceptable » (dépend du domaine)']), 'keep'),
        block('Sur nos 12 messages', `6 spams × 6 normaux = <b>36 paires</b>. Le spam a le score le plus haut dans <b>${AUC_PAIRS}</b> paires :\\[\\text{AUC}=\\frac{${AUC_PAIRS}}{36}\\approx${fr(AUC_PAIRS / 36, 2)}\\]`, 'keep'), 1.1, 1),
        'Un modèle a une AUC de 0,5. Que peut-on en dire ?', [
          {text: 'Il classe les positifs et les négatifs comme au hasard', right: true, why: 'Oui : un positif pris au hasard a une chance sur deux d’avoir un score plus haut qu’un négatif. C’est la diagonale.'},
          {text: 'Il se trompe une fois sur deux, donc on peut l’améliorer en changeant le seuil', why: 'L’AUC ne dépend pas du seuil : aucun seuil ne rendra ce classement meilleur.'},
          {text: 'Son accuracy vaut 50 %', why: 'L’AUC mesure le classement des scores, pas l’accuracy à un seuil donné.'}]),
      rareSlide(),
      slide('Mêmes idées, plusieurs noms', () => `<div style="max-width:820px;margin:0 auto">${table(['Médecine', 'Machine learning', 'Formule', 'Se lit sur'], [
          ['Sensibilité', 'rappel (recall), TPR', '\\(\\dfrac{VP}{VP+FN}\\)', 'courbe des malades'],
          ['Spécificité', 'TNR', '\\(\\dfrac{VN}{VN+FP}\\)', 'courbe des sains'],
          ['1 − spécificité', 'FPR (axe x de la ROC)', '\\(\\dfrac{FP}{FP+VN}\\)', 'courbe des sains'],
          ['Valeur prédictive positive', 'précision', '\\(\\dfrac{VP}{VP+FP}\\)', '<b>les deux</b> courbes']])}` +
        `<p style="text-align:center;margin:14px 0 0;font-size:clamp(15px,3.8vw,18px)">La précision mélange les deux courbes : c’est elle qui souffre quand une classe est rare. Suite : les métriques <b>par classe</b>.</p></div>`)
    ]},

    /* ================= 4. Métriques avancées ================= */
    {title: 'Métriques avancées de classification', minutes: 22, question: 'Plus de deux classes, des classes rares : que mesurer ?', steps: [
      slide('Problèmes multi-classes', () => `<div style="max-width:720px;margin:0 auto">` + big(ul(['La matrice de confusion est maintenant \\(K\\times K\\) (\\(K\\) classes).', 'On calcule precision, recall, F1 <b>par classe</b>, puis on agrège.'])) +
        `<div style="margin-top:14px">${block('Trois stratégies d’agrégation', ul(['<b>Macro</b> : moyenne non pondérée, même poids pour chaque classe.', '<b>Weighted</b> : moyenne pondérée par le support de chaque classe.', '<b>Micro</b> : agrège les TP, FP, FN de toutes les classes avant de calculer.']))}</div></div>`),
      slide('Exemple : jeu de données déséquilibré (45 exemples)', () => dotsSvg({view: 'true', labels: false, max: 460}) +
        `<p style="text-align:center;margin:12px 0 0;font-size:clamp(15px,3.8vw,18px)">Classes <b>A</b> et <b>D</b> dominantes (15 chacune), <b>B</b> très rare (5). Ce déséquilibre va impacter les métriques différemment.</p>`,
        'Un cercle = un exemple, rangé sous sa vraie classe.'),
      slide('Prédictions du modèle', () => dotsSvg({view: 'pred'}) +
        `<p style="text-align:center;margin:10px 0 0;font-size:clamp(15px,3.8vw,18px)">Couleur = classe <b>prédite</b> ; <b style="color:#15803d">✓</b> juste, <b style="color:#d62828">✗</b> faux.</p>`,
        'Sous « vrai B » : quatre cercles gris, le modèle a dit « A ».'),
      slide('Accuracy globale : trompeuse', () => cols(dotsSvg({view: 'tp', counts: TP, labels: false}),
        block('Accuracy', `\\[\\text{Accuracy}=\\frac{\\text{cercles ✓}}{\\text{tous les cercles}}\\]\\[=\\frac{${TP.join('+')}}{45}=\\frac{37}{45}\\approx${fr(37 / 45, 2)}\\]Cela semble bon…`) +
        block('Mais', 'La classe B (rare) est presque entièrement ratée : <b>1 seul</b> B reconnu sur 5.', 'warn'), 1.3, 1)),
      {title: 'Précision et rappel par classe', free: true, prompt: 'Choisissez une classe. Le rappel regarde sa <b>colonne</b> ; la précision regarde sa <b>couleur</b>.', render(ctx) {
        ctx.visual.innerHTML = `<div class="cm6-body"><div style="display:flex;flex-wrap:wrap;gap:18px;justify-content:center;align-items:flex-start">
          <div style="flex:1 1 360px;max-width:500px"><div data-r></div><div data-rt style="text-align:center;font-size:clamp(15px,3.8vw,18px)"></div></div>
          <div style="flex:1 1 360px;max-width:500px"><div data-p></div><div data-pt style="text-align:center;font-size:clamp(15px,3.8vw,18px)"></div></div></div>
          <div data-ctl style="max-width:420px;margin:8px auto 0"></div><p data-msg style="text-align:center;margin:8px 0 0;font-size:clamp(15px,3.8vw,18px)"></p></div>`;
        const q = k => ctx.visual.querySelector(k);
        const draw = k => {
          const c = CLS[k];
          q('[data-r]').innerHTML = dotsSvg({view: 'pred', rec: k, labels: false});
          q('[data-p]').innerHTML = dotsSvg({view: 'pred', prec: k, labels: false});
          q('[data-rt]').innerHTML = `<b>Rappel</b> ${c} = ${TP[k]}/${SUP[k]} ≈ <b>${pc(REC[k])}</b><br><span style="color:${GREY};font-size:.85em">✓ de la colonne / taille de la colonne</span>`;
          q('[data-pt]').innerHTML = `<b>Précision</b> ${c} = ${TP[k]}/${PRED[k]} ≈ <b>${pc(PREC[k])}</b><br><span style="color:${GREY};font-size:.85em">✓ / tous les cercles de couleur « ${c} »</span>`;
          q('[data-msg]').innerHTML = k === 1 ? `<b style="color:${ORANGE}">Classe B : rappel 20 %, précision 33 %</b>, très faibles malgré une accuracy globale de 82 %.` : '';
        };
        ctx.slider({label: 'Classe', values: [0, 1, 2, 3], value: 0, format: v => CLS[v], onInput: draw, into: q('[data-ctl]')});
        draw(0); centerLight(ctx.visual);
      }},
      slide('Macro-average', () => cols(dotsSvg({view: 'pred', labels: false, cards: {r: REC.map(pc), p: PREC.map(pc)}}),
        block('Formule', '\\[\\text{Macro}=\\frac1K\\sum_{k=1}^{K}\\text{métrique}_k\\]') +
        block('Résultat', `\\[\\text{Macro R}=\\frac{${REC.map(v => fr2(v).replace(',', '{,}')).join('+')}}{4}\\approx${fr2(MACRO.r)}\\]\\[\\text{Macro P}=\\frac{${PREC.map(v => fr2(v).replace(',', '{,}')).join('+')}}{4}\\approx${fr2(MACRO.p)}\\]`, 'keep'), 1.1, 1) +
        `<p style="margin:8px 0 0;text-align:center">Chaque <b>colonne</b> compte autant : une erreur sur B (5 exemples) pèse autant qu’une erreur sur A (15). Macro <b>révèle les classes rares</b>.</p>`),
      {title: 'Micro-average pas à pas', free: true, prompt: 'Micro : on additionne d’abord les cercles de toutes les classes, puis on calcule. Avancez pas à pas.', render(ctx) {
        const STEPS = ['tous', 'vrais positifs', 'faux négatifs', 'faux positifs', 'résultat'];
        const FPBY = CLS.map((c, k) => `<span style="color:${DOT_INK[c]}">${FP[k]}</span>`).join(' + ');
        ctx.visual.innerHTML = `<div class="cm6-body"><div style="display:flex;flex-wrap:wrap;gap:18px;justify-content:center;align-items:center"><div style="flex:1 1 420px;max-width:560px"><div data-fig></div><div data-ctl style="margin-top:6px"></div></div>
          <div data-read style="flex:0 1 330px;font-size:clamp(15px,3.8vw,18px);line-height:1.6"></div></div></div>`;
        const q = k => ctx.visual.querySelector(k);
        const draw = i => {
          const v = ['pred', 'tp', 'fn', 'fp', 'pred'][i];
          q('[data-fig]').innerHTML = dotsSvg({view: v, counts: i === 1 ? TP : i === 2 ? FN : null});
          q('[data-read]').innerHTML = [
            'Toutes les prédictions, rangées par vraie classe.',
            `<b>Vrais positifs</b> (✓) : \\(${TP.join('+')}=${sum(TP)}\\)`,
            `<b>Faux négatifs</b> : les ✗ de chaque <b>colonne</b> (vraie classe ratée) : \\(${FN.join('+')}=${sum(FN)}\\)`,
            `<b>Faux positifs</b> : les ✗ comptés par <b>couleur</b> (classe prédite à tort) : ${FPBY} = <b>${sum(FP)}</b><br><span style="color:${GREY};font-size:.9em">gris (A) 5, rose (B) 2, vert (C) 1, bleu (D) 0</span>`,
            `\\[\\text{Micro P}=\\frac{37}{37+8}\\approx${fr2(MICRO)}\\qquad\\text{Micro R}=\\frac{37}{37+8}\\approx${fr2(MICRO)}\\]Chaque ✗ est à la fois un FN (de sa colonne) et un FP (de sa couleur) : micro P = micro R = <b>accuracy</b> (37/45).`][i];
          if (window.SID34Math) window.SID34Math.render(q('[data-read]'));
        };
        ctx.slider({label: 'Étape', values: [0, 1, 2, 3, 4], value: 0, format: v => STEPS[v], onInput: draw, into: q('[data-ctl]')});
        draw(0); centerLight(ctx.visual);
      }},
      quiz('Macro vs Micro vs Weighted', () => cols(block('Formules', '\\[F1_{\\text{macro}}=\\frac1K\\sum_{k=1}^{K}F1_k\\qquad F1_{\\text{weighted}}=\\frac1N\\sum_{k=1}^{K}n_k\\,F1_k\\]\\[F1_{\\text{micro}}=\\frac{2\\,\\overline{TP}}{2\\,\\overline{TP}+\\overline{FP}+\\overline{FN}},\\quad\\overline{TP}=\\sum_k TP_k\\]') +
          block('Quand utiliser quoi ?', ul(['<b>Macro</b> : toutes les classes sont importantes, même les rares.', '<b>Weighted</b> : classes fréquentes plus importantes.', '<b>Micro</b> : sensible aux classes dominantes (souvent ≈ accuracy).']), 'keep'),
        table(['F1', 'Valeur'], [['Macro', fr2(MACRO.f)], ['Weighted', fr2(WEIGHTED_F1)], ['Micro', fr2(MICRO)]]), 1.4, .6),
        'Vous détectez une maladie <b>rare</b> parmi 4 diagnostics. Quelle moyenne regarder en priorité ?', [
          {text: 'Micro : elle vaut l’accuracy, c’est la plus simple', why: 'Justement : micro est dominée par les classes fréquentes et cache la classe rare.'},
          {text: 'Weighted : elle tient compte de la taille des classes', why: 'Weighted donne peu de poids à une classe de 5 exemples : la maladie rare pèse presque rien.'},
          {text: 'Macro : chaque classe compte autant', right: true, why: 'Oui : ici F1 macro (' + fr2(MACRO.f) + ') est nettement plus bas que micro (' + fr2(MICRO) + ') parce que la classe rare B est mal reconnue.'}]),
      slide('Macro / Micro / Weighted : code', () => `<div style="max-width:720px;margin:0 auto">${code(`from sklearn.metrics import f1_score, classification_report

# Vue complète par classe + agrégats
print(classification_report(y_true, y_pred))

# Ou individuellement
f1_macro    = f1_score(y_true, y_pred, average='macro')
f1_weighted = f1_score(y_true, y_pred, average='weighted')
f1_micro    = f1_score(y_true, y_pred, average='micro')

print(f"Macro:    {f1_macro:.2f}")    # même poids par classe
print(f"Weighted: {f1_weighted:.2f}") # pondéré par le support
print(f"Micro:    {f1_micro:.2f}")    # agrège TP/FP/FN`)}<p style="text-align:center;color:${GREY};margin:10px 0 0">Sur l’exemple : macro ${fr2(MACRO.f)}, weighted ${fr2(WEIGHTED_F1)}, micro ${fr2(MICRO)}.</p></div>`),
      slide('Problèmes multi-labels', () => `<div style="max-width:800px;margin:0 auto">` + big(ul(['Chaque exemple peut appartenir à <b>plusieurs classes simultanément</b>.', 'Ex. : étiqueter une image avec {chien, herbe, extérieur}.'])) +
        `<div style="margin-top:12px">${block('Métriques spécifiques', ul(['<b>Hamming Loss</b> : \\(\\displaystyle\\frac{1}{N\\cdot L}\\sum_{i,j}\\mathbf 1[\\hat y_{ij}\\ne y_{ij}]\\) (\\(N\\) exemples, \\(L\\) labels).<br>Ex. : 4 labels, 1 erreur ⇒ Hamming \\(=0{,}25\\)',
          '<b>Jaccard</b> : \\(\\displaystyle J_i=\\frac{|Y_i\\cap\\hat Y_i|}{|Y_i\\cup\\hat Y_i|}\\) (\\(Y_i\\) : <b>ensemble</b> des vrais labels).<br>Ex. : {chien, herbe} et {chien, ciel} ⇒ \\(J=1/3\\)',
          '<b>Subset Accuracy</b> : correspondance exacte sur tous les labels.<br>Ex. : vrai {chien, herbe}, prédit {chien} ⇒ score \\(=0\\)']))}</div></div>`),
      slide('Multi-labels : code', () => `<div style="max-width:720px;margin:0 auto">${code(`from sklearn.metrics import hamming_loss, jaccard_score, f1_score

# Hamming loss : fraction de labels mal prédits
hl = hamming_loss(y_true, y_pred)        # ex : 0.25 = 1/4

# Jaccard (IoU) par échantillon
jac = jaccard_score(y_true, y_pred, average='samples')

# F1 par label (macro sur les labels)
f1 = f1_score(y_true, y_pred, average='macro')

print(f"Hamming: {hl:.2f} | Jaccard: {jac:.2f}")
print(f"F1-macro: {f1:.2f}")`)}</div>`),
    ]},

    /* ================= 5. Synthèse ================= */
    {title: 'Synthèse', minutes: 5, question: 'Ce qu’il faut retenir de la séance.', steps: [
      slide('Résumé', () => `<div style="max-width:820px;margin:0 auto">` + block('SVM', ul(['<b>SVM linéaire</b> : l’hyperplan de marge maximale, fixé par les seuls vecteurs de support ; \\(C\\) règle le compromis marge / erreurs.', '<b>SVM à noyau</b> : on remplace \\(x_i\\cdot x_j\\) par \\(K(x_i,x_j)\\) ; puissant, mais sensible au réglage de \\(C\\) et \\(\\gamma\\).', 'Plusieurs classes : One vs Rest (\\(K\\) modèles) ou One vs One (\\(K(K-1)/2\\) modèles).'])) +
        block('Évaluer', ul(['<b>ROC / AUC</b> : comparer des classifieurs sur tous les seuils.', '<b>Multi-classes</b> : macro (classes rares), weighted (classes fréquentes), micro (≈ accuracy).', '<b>Données déséquilibrées</b> : ne pas se fier à l’accuracy seule ; regarder chaque classe, F1 macro.']), 'keep') +
        block('Attention', 'Toujours clarifier : la tâche, la métrique d’évaluation, et les contraintes (interprétabilité, coût).', 'warn') + `</div>`),
      slide('Prochain cours', () => `<p style="text-align:center;font-size:clamp(22px,5vw,30px);margin:60px 0">Next : Clustering, ACP, métriques métier et calibration</p>`)
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 07 plus', title: 'SVM et évaluation des classifieurs', home: './#cm07', chapters}));
})();
