/* MLF110 · CM 6 — reprise fidèle du cours « Agrégation : Ensemble Learning » (SID34, 9 janvier 2026) :
   mêmes parties, mêmes diapositives, mêmes blocs, mêmes figures (dist/assets/lecture4).
   Ajout : l'exemple AdaBoost à 5 observations de l'enseignante, après l'algorithme. */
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
  const fig = (src, alt, h = 40) => `<figure style="margin:0 auto;text-align:center"><img src="assets/lecture4/${src}" alt="${alt}" style="display:inline-block;max-width:100%;width:auto;height:auto;max-height:min(${h}vh,${h * 10}px)"></figure>`;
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
        if (sheet.scrollHeight > availH || body.scrollWidth > visual.clientWidth + 2) body.style.zoom = '';   // trop haut ou trop large : taille normale
      }
      if (sheet.scrollHeight > availH) visual.style.minHeight = '';
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
    visual.querySelectorAll('img').forEach(img => img.complete || img.addEventListener('load', go, {once: true}));
  }
  const slide = (title, render, prompt = '') => ({title, free: true, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; centerLight(ctx.visual); }});
  /* Diapositive + question à 3 choix (comme aux CM précédents) : la suite se débloque après la bonne réponse ou deux essais. */
  const quiz = (title, render, prompt, items) => ({title, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; ctx.choices(items); centerLight(ctx.visual); }});

  /* ---------- Itérations du boosting (figures du cours). ---------- */
  const ITER = [
    ['<b>Initialisation</b> : toutes les instances ont le même poids (importance identique pour l’apprentissage).', 'Apprentissage d’un <i>stump</i> (arbre de décision de profondeur 1) : une instance rouge est mal classée.'],
    ['Augmentation du poids de cette instance rouge afin qu’elle ait un impact plus important sur l’apprentissage.', 'Apprentissage d’un <i>stump</i> : une instance rouge différente est mal classée.'],
    ['Mise à jour des poids afin d’intégrer cette nouvelle erreur pour l’apprentissage du classifieur suivant.', 'Apprentissage d’un <i>stump</i> : une instance bleue est mal classée.'],
    ['Mise à jour des poids : trois instances « difficiles » reçoivent un poids plus élevé.', 'Apprentissage d’un <i>stump</i> : une nouvelle instance bleue est mal classée.'],
    ['Mise à jour des poids.', 'Apprentissage d’un <i>stump</i> : retour au premier classifieur.']];


  /* ---------- Gradient boosting à la main : 4 points, une souche, pas ν = 0,5. ---------- */
  const GB = {x: [1, 2, 3, 4], y: [2, 4, 6, 12], F0: 6, F1: [5, 5, 5, 9]};
  function gbPlot() {
    const W = 340, H = 220, X = v => 40 + (v - .5) * 70, Y = v => 190 - v * 13.5;
    let g = `<line x1="40" y1="190" x2="320" y2="190" stroke="${INK}"/><line x1="40" y1="20" x2="40" y2="190" stroke="${INK}"/>`;
    for (const v of [0, 4, 8, 12]) g += `<text x="34" y="${Y(v) + 4}" font-size="11" text-anchor="end" fill="${GREY}">${v}</text>`;
    GB.x.forEach(v => (g += `<text x="${X(v)}" y="206" font-size="11" text-anchor="middle" fill="${GREY}">${v}</text>`));
    g += `<line x1="${X(.6)}" x2="${X(4.4)}" y1="${Y(GB.F0)}" y2="${Y(GB.F0)}" stroke="${GREY}" stroke-width="2" stroke-dasharray="6 4"/>`;
    g += `<path d="M${X(.6)} ${Y(5)} H${X(3.5)} V${Y(9)} H${X(4.4)}" fill="none" stroke="${TEAL}" stroke-width="3"/>`;
    GB.x.forEach((v, i) => (g += `<line x1="${X(v)}" x2="${X(v)}" y1="${Y(GB.y[i])}" y2="${Y(GB.F1[i])}" stroke="${ORANGE}" stroke-width="2"/><circle cx="${X(v)}" cy="${Y(GB.y[i])}" r="5.5" fill="${INK}"/>`));
    return `<div style="max-width:360px;margin:0 auto"><svg viewBox="0 0 ${W} ${H + 6}" role="img" aria-label="Quatre points, la prédiction constante F0 = 6 et la prédiction F1 en escalier après un arbre">${g}</svg>` +
      `<div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;font-size:13px;color:${GREY}"><span>● y</span><span style="color:${GREY}">– – F₀ = 6</span><span style="color:${TEAL}">━ F₁</span><span style="color:${ORANGE}">│ résidu restant</span></div></div>`;
  }


  /* ---------- Vote d'AdaBoost : les souches s'additionnent (AdaBoost réel sur les 11 points de la figure « Vote »).
     Tour 1 : x > 0,455 → bleu, ε = 1/11, α = ½ ln 10 ≈ 1,15 ; tour 2 : x > 0,59, ε = 0,05, α = ½ ln 19 ≈ 1,47 ;
     tour 3 : y < 0,375, ε ≈ 0,026, α ≈ 1,81. F = Σ α h ; bleu si F > 0 : 0 erreur après 3 tours. ---------- */
  const ADA_PTS = [[.1, .4, -1], [.15, .61, -1], [.2, .59, -1], [.35, .82, -1], [.44, .62, -1], [.58, .8, -1], [.47, .15, 1], [.6, .05, 1], [.7, .35, 1], [.85, .3, 1], [.9, .56, 1]];
  const ADA_STUMPS = [{f: (x, y) => x > .455, rule: 'x > 0,455 → bleu', a: 1.151, eps: '1/11'}, {f: (x, y) => x > .59, rule: 'x > 0,59 → bleu', a: 1.472, eps: '0,05'}, {f: (x, y) => y < .375, rule: 'y < 0,375 → bleu', a: 1.805, eps: '0,026'}];
  function adaPanel(sign, label, sub) {
    const W = 150, H = 132, N = 30, cw = W / N, ch = H / N;
    let g = '';
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = (i + .5) / N, y = .9 * (1 - (j + .5) / N);
      g += `<rect x="${(i * cw).toFixed(2)}" y="${(j * ch).toFixed(2)}" width="${(cw + .3).toFixed(2)}" height="${(ch + .3).toFixed(2)}" fill="${sign(x, y) > 0 ? '#b8c3ee' : '#ecc0b8'}"/>`;
    }
    ADA_PTS.forEach(([x, y, c]) => (g += `<circle cx="${(x * W).toFixed(1)}" cy="${((1 - y / .9) * H).toFixed(1)}" r="5" fill="${c > 0 ? '#4b5fc4' : '#b3263a'}" stroke="#fff" stroke-width="1"/>`));
    return `<figure style="margin:0;text-align:center;flex:0 0 auto"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}" style="border:1px solid #cfd4dc;border-radius:6px;display:block">${g}</svg><figcaption style="font-size:14px;line-height:1.35;margin-top:6px">${label}<br><span style="color:${GREY}">${sub}</span></figcaption></figure>`;
  }
  function adaSumViz() {
    const op = t => `<div style="font-size:28px;font-weight:700;color:${GREY};align-self:center;padding-bottom:40px">${t}</div>`;
    const F = (x, y) => ADA_STUMPS.reduce((a, s) => a + s.a * (s.f(x, y) ? 1 : -1), 0);
    return `<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:flex-start">` +
      ADA_STUMPS.map((s, k) => adaPanel((x, y) => (s.f(x, y) ? 1 : -1), `${fr(s.a, 2)} × <b>h<sub>${k + 1}</sub></b>`, `${s.rule}<br>ε = ${s.eps}`)).join(op('+')) + op('=') +
      adaPanel(F, '<b>vote : signe de F</b>', '0 erreur sur 11 points') + '</div>';
  }
  const fr = (v, d) => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});

  /* ---------- Animation du bootstrap : 10 observations, tirages avec remise déterministes (graine fixe). ---------- */
  function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const BOOT_N = 10, BOOT_SAMPLES = [23, 37, 58, 11, 41, 64].map(seed => { const r = rng(seed); return Array.from({length: BOOT_N}, () => 1 + Math.floor(r() * BOOT_N)); });
  const ball = (i, style = '') => `<span data-b="${i}" style="display:inline-grid;place-items:center;width:clamp(30px,6.4vw,46px);height:clamp(30px,6.4vw,46px);border-radius:50%;font-weight:700;font-size:clamp(13px,3vw,17px);transition:all .25s;${style}">${i}</span>`;
  const FULL = `background:${TEAL};color:#fff;border:2px solid ${TEAL};opacity:1`, EMPTY = 'background:#f3f4f6;color:transparent;border:2px dashed #d1d5db', OUT = `background:#fff;color:${GREY};border:2px dashed ${ORANGE};opacity:.55`;
  function bootstrapStep() {
    return {title: 'Le bootstrap en action', free: true, prompt: 'Chaque tirage est <b>avec remise</b> : une observation peut sortir plusieurs fois… ou jamais.', render(ctx) {
      const v = ctx.visual, btn = 'border:0;border-radius:999px;padding:9px 20px;font:inherit;font-weight:700;cursor:pointer';
      v.innerHTML = `<div style="max-width:760px;margin:0 auto;font-size:clamp(15px,3.6vw,18px)">
        <p style="margin:0 0 8px;font-weight:700">Données \\(\\mathcal D\\) (\\(n=10\\))</p><div data-d style="display:flex;flex-wrap:wrap;gap:8px">${Array.from({length: BOOT_N}, (_, i) => ball(i + 1, FULL)).join('')}</div>
        <div style="text-align:center;font-size:24px;color:${GREY};margin:6px 0">↓ <small style="font-size:14px">10 tirages au hasard, avec remise</small></div>
        <p style="margin:0 0 8px;font-weight:700">Échantillon bootstrap <span data-k>\\(\\mathcal D_1\\)</span></p><div data-s style="display:flex;flex-wrap:wrap;gap:8px">${Array.from({length: BOOT_N}, () => ball('', EMPTY)).join('')}</div>
        <p data-info style="min-height:2.6em;margin:14px 0 6px">&nbsp;</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button type="button" data-go style="${btn};background:${TEAL};color:#fff">Tirer \\(\\mathcal D_1\\)</button><span data-hist style="color:${GREY};font-size:15px"></span></div></div>`;
      const q = sel => v.querySelector(sel), D = [...q('[data-d]').children], S = q('[data-s]'), go = q('[data-go]'), hist = [];
      let k = 0, busy = false;
      const label = n => `\\(\\mathcal D_{${n}}\\)`, math = el => window.SID34Math?.render?.(el);
      function finish(sample) {
        const out = D.filter((_, i) => !sample.includes(i + 1)), reps = [...new Set(sample)].filter(x => sample.filter(y => y === x).length > 1);
        out.forEach(b => (b.style.cssText += ';' + OUT));
        q('[data-info]').innerHTML = `Sorties plusieurs fois : <b style="color:${TEAL}">${reps.join(', ') || 'aucune'}</b> · jamais tirées : <b style="color:${ORANGE}">${out.map(b => b.dataset.b).join(', ')}</b> (${out.length * 10} %)`;
        hist.push(`${label(k + 1)} : ${out.length} absentes`);
        q('[data-hist]').innerHTML = hist.join(' · ') + (hist.length >= 3 ? ' — chaque modèle voit des données différentes.' : '');
        k++; go.innerHTML = k < BOOT_SAMPLES.length ? 'Tirer ' + label(k + 1) : 'Recommencer'; busy = false; go.disabled = false; math(v);
      }
      go.addEventListener('click', () => {
        if (busy) return;
        if (k >= BOOT_SAMPLES.length) { k = 0; hist.length = 0; q('[data-hist]').innerHTML = ''; }
        busy = true; go.disabled = true;
        const sample = BOOT_SAMPLES[k]; q('[data-k]').innerHTML = label(k + 1);
        D.forEach(b => (b.style.cssText = b.getAttribute('style').split(';transition')[0] + ';transition:all .25s;' + FULL));
        S.innerHTML = Array.from({length: BOOT_N}, () => ball('', EMPTY)).join(''); q('[data-info]').innerHTML = '&nbsp;'; math(v);
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let j = 0;
        const tick = () => {
          if (!v.isConnected) return;
          if (j >= BOOT_N) return finish(sample);
          const x = sample[j], src = D[x - 1], slot = S.children[j];
          src.style.transform = 'scale(1.25)'; setTimeout(() => (src.style.transform = ''), 220);
          slot.textContent = x; slot.style.cssText += ';' + FULL; j++;
          setTimeout(tick, reduced ? 0 : 380);
        };
        tick();
      });
    }};
  }


  /* ---------- Un arbre ou une forêt : 80 points (disque, 12 % d'étiquettes bruitées), 100 arbres complets,
     bootstrap + une variable tirée au hasard à chaque nœud. Tout est déterministe (graines fixes). ---------- */
  function forestData(n, seed) { const r = rng(seed); return Array.from({length: n}, () => { const x = r(), y = r(); let c = (x - .5) ** 2 + (y - .5) ** 2 < .09 ? 1 : 0; if (r() < .12) c = 1 - c; return [x, y, c]; }); }
  const gini = a => { if (!a.length) return 0; const p = a.reduce((s, d) => s + d[2], 0) / a.length; return 2 * p * (1 - p); };
  function grow(D, r) {
    const p = D.reduce((s, d) => s + d[2], 0) / D.length;
    if (p === 0 || p === 1 || D.length < 2) return {leaf: p >= .5 ? 1 : 0};
    const f = r() < .5 ? 0 : 1, v = [...new Set(D.map(d => d[f]))].sort((a, b) => a - b); let best = null;
    for (let i = 0; i < v.length - 1; i++) { const t = (v[i] + v[i + 1]) / 2, L = D.filter(d => d[f] <= t), R = D.filter(d => d[f] > t), g = L.length * gini(L) + R.length * gini(R); if (!best || g < best.g) best = {g, t, L, R}; }
    return best ? {f, t: best.t, l: grow(best.L, r), r: grow(best.R, r)} : {leaf: p >= .5 ? 1 : 0};
  }
  const predict = (n, x) => (n.leaf !== undefined ? n.leaf : predict(x[n.f] <= n.t ? n.l : n.r, x));
  let FOREST = null;
  function buildForest() {
    if (FOREST) return FOREST;
    const train = forestData(80, 7), test = forestData(1000, 99), r = rng(3), G = 64;
    const trees = Array.from({length: 100}, () => grow(Array.from({length: 80}, () => train[Math.floor(r() * 80)]), r));
    const cells = Array.from({length: G * G}, (_, k) => [(k % G + .5) / G, (Math.floor(k / G) + .5) / G]);
    return (FOREST = {train, test, trees, G, grid: trees.map(t => cells.map(c => predict(t, c))), tp: trees.map(t => test.map(d => predict(t, d)))});
  }
  function forestStep() {
    return {title: 'Un arbre ou une forêt ?', free: true, prompt: 'Même données, mêmes arbres complets. Faites varier le nombre d’arbres qui votent.', render(ctx) {
      const F = buildForest(), S = 420;
      ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center">
        <canvas width="${S}" height="${S}" style="width:min(100%,38vh,380px);aspect-ratio:1;border-radius:10px;box-shadow:0 1px 4px rgba(0,0,0,.15)" role="img" aria-label="Frontière de décision du vote des arbres, avec les 80 points d’apprentissage"></canvas>
        <div style="flex:0 1 300px;font-size:clamp(15px,3.6vw,17px);line-height:1.6"><p style="margin:0 0 10px"><span style="color:${TEAL}">■</span> classe 1 (dans le disque) · <span style="color:${ORANGE}">■</span> classe 0</p>
        <p style="margin:0 0 10px;color:${GREY}">Couleur pâle = vote serré entre les arbres. 12 % des étiquettes sont bruitées : aucune méthode ne descend sous 12 % d’erreur.</p>
        <div data-ctl style="margin:0 0 12px"></div><div data-read></div></div></div>`;
      const cv = ctx.visual.querySelector('canvas'), g = cv.getContext('2d'), read = ctx.visual.querySelector('[data-read]'), cell = S / F.G;
      const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)), C1 = [15, 118, 110], C0 = [194, 65, 12], W = [255, 255, 255];
      function draw(B) {
        for (let k = 0; k < F.G * F.G; k++) {
          let v = 0; for (let i = 0; i < B; i++) v += F.grid[i][k];
          const p = v / B, c = p >= .5 ? mix(W, C1, .15 + .5 * (2 * p - 1)) : mix(W, C0, .15 + .5 * (1 - 2 * p));
          g.fillStyle = `rgb(${c})`; g.fillRect((k % F.G) * cell, S - (Math.floor(k / F.G) + 1) * cell, cell + .5, cell + .5);
        }
        F.train.forEach(([x, y, c]) => { g.beginPath(); g.arc(x * S, S - y * S, 5.5, 0, 7); g.fillStyle = c ? TEAL : ORANGE; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke(); });
        let wrong = 0; F.test.forEach((d, j) => { let v = 0; for (let i = 0; i < B; i++) v += F.tp[i][j]; const h = 2 * v > B ? 1 : 2 * v === B ? F.tp[0][j] : 0; if (h !== d[2]) wrong++; });
        read.innerHTML = `<div style="font-size:15px;color:${GREY}">Erreur sur 1000 nouveaux points</div><div style="font-size:clamp(28px,7vw,40px);font-weight:800;color:${INK}">${(wrong / 10).toFixed(1).replace('.', ',')} %</div>` +
          `<div style="font-size:15px;color:${GREY};margin-top:6px">${B === 1 ? 'Un seul arbre : il suit chaque point bruité, la frontière est morcelée.' : B < 10 ? 'Les erreurs des arbres commencent à se compenser.' : 'La frontière se lisse et se stabilise : la variance a baissé.'}</div>`;
      }
      ctx.slider({label: 'Nombre d’arbres B', values: [1, 2, 3, 5, 10, 25, 50, 100], value: 1, onInput: draw, into: ctx.visual.querySelector('[data-ctl]')});
    }};
  }


  /* ---------- Le golfeur du gradient boosting : chaque coup joue la moitié (ν = 0,5) de ce qui reste.
     Les erreurs affichées sont celles de l'exemple simplifié (MSE 14 → 5 → 2). ---------- */
  function golfStep() {
    const TEE = 70, HOLE = 500, GROUND = 200;
    const POS = [TEE, 330, 415, 457];          // départ, F0, F1, F2 : reste 170 → 85 → 43
    const TEXT = [
      'Le golfeur est au départ. Objectif : le trou, c’est-à-dire les vraies valeurs \\(y\\).',
      '<b>1er coup</b> : on prédit la moyenne \\(F_0=\\bar y\\). Il reste du chemin.',
      'La flèche pointillée, c’est <b>ce qui reste</b> : le <b>résidu</b> \\(r_i=y_i-F_0\\).',
      '<b>2e coup</b> : un petit arbre apprend ce reste ; on n’en joue que <b>la moitié</b> (\\(\\nu=0{,}5\\)).',
      '<b>3e coup</b> : nouvel arbre sur le nouveau reste. On se rapproche, coup après coup.'];
    const ERR = ['—', '14', '14', '5', '2'];
    return {title: 'Gradient boosting : l’idée', free: true, prompt: 'Un golfeur ne vise pas le trou d’un seul coup : chaque coup corrige ce qui reste.', render(ctx) {
      const v = ctx.visual, btn = 'border:0;border-radius:999px;padding:8px 18px;font:inherit;font-weight:700;cursor:pointer';
      const golfer = `<g data-golfer style="transition:transform .6s ease-in-out"><g stroke="${INK}" stroke-width="3" stroke-linecap="round" fill="none"><circle cx="${TEE - 22}" cy="${GROUND - 62}" r="8" fill="${INK}"/><line x1="${TEE - 22}" y1="${GROUND - 54}" x2="${TEE - 22}" y2="${GROUND - 24}"/>
        <line x1="${TEE - 22}" y1="${GROUND - 24}" x2="${TEE - 32}" y2="${GROUND}"/><line x1="${TEE - 22}" y1="${GROUND - 24}" x2="${TEE - 12}" y2="${GROUND}"/>
        <line x1="${TEE - 22}" y1="${GROUND - 46}" x2="${TEE - 6}" y2="${GROUND - 30}"/><line x1="${TEE - 6}" y1="${GROUND - 30}" x2="${TEE - 2}" y2="${GROUND - 4}" stroke="${GREY}" stroke-width="2.5"/></g></g>`;
      const svg = `<svg viewBox="0 0 560 250" style="width:100%;max-width:620px;display:block;margin:0 auto" role="img" aria-label="Un golfeur s’approche du trou en plusieurs coups ; chaque coup corrige la moitié de la distance restante">
        <rect x="0" y="${GROUND}" width="560" height="50" rx="8" fill="#dff1ec"/><ellipse cx="${HOLE}" cy="${GROUND + 2}" rx="34" ry="7" fill="#b7e2d6"/>
        <ellipse cx="${HOLE}" cy="${GROUND + 1}" rx="8" ry="3" fill="${INK}"/><line x1="${HOLE}" y1="${GROUND}" x2="${HOLE}" y2="${GROUND - 80}" stroke="${INK}" stroke-width="2.5"/><path d="M${HOLE} ${GROUND - 80} l30 10 l-30 10z" fill="${ORANGE}"/>
        <text x="${HOLE}" y="${GROUND + 30}" text-anchor="middle" font-size="14" fill="${INK}" font-weight="700">trou =  y</text>
        ${golfer}<g data-trail></g><g data-gap></g><circle data-ball cx="${TEE}" cy="${GROUND - 5}" r="6.5" fill="#fff" stroke="${INK}" stroke-width="2"/>
        <g transform="translate(18,22)"><rect width="150" height="46" rx="10" fill="#fff" stroke="#e5e7eb"/><text x="12" y="19" font-size="12" fill="${GREY}">Erreur (MSE)</text><text data-err x="12" y="39" font-size="20" font-weight="800" fill="${INK}">—</text></g></svg>`;
      v.innerHTML = cols(svg + `<p data-say style="min-height:3.4em;margin:10px 0 8px;font-size:clamp(15px,3.6vw,18px);line-height:1.55"></p>
          <div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" data-next style="${btn};background:${TEAL};color:#fff">Coup suivant</button><button type="button" data-again style="${btn};background:#eef7f5;color:${TEAL}">Rejouer</button></div>`,
        block('Gradient boosting', ul(['Premier modèle : la moyenne \\(\\bar y\\)', 'On calcule les <b>résidus</b> : \\(r_i=y_i-\\text{prédiction}\\) (ce qui reste à corriger)', 'Un petit arbre apprend ces résidus', 'On ajoute une <b>partie</b> de sa correction (pas \\(\\nu\\), par ex. 0,5), puis on recommence'])) +
        block('Différence avec AdaBoost', 'AdaBoost change les <b>poids</b> des observations ; le gradient boosting change la <b>cible</b> : chaque arbre apprend les erreurs restantes.', 'keep'), 1.8, 1);
      const q = x => v.querySelector(x), man = q('[data-golfer]'), ball = q('[data-ball]'), trail = q('[data-trail]'), gap = q('[data-gap]'), say = q('[data-say]'), err = q('[data-err]'), next = q('[data-next]');
      const NS = 'http://www.w3.org/2000/svg', reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let step = 0, busy = false, at = TEE;
      const show = () => { say.innerHTML = TEXT[step]; err.textContent = ERR[step]; next.disabled = step >= TEXT.length - 1; next.style.opacity = next.disabled ? .45 : 1; window.SID34Math?.render?.(say); };
      const drawGap = () => { gap.innerHTML = `<line x1="${at + 8}" y1="${GROUND - 18}" x2="${HOLE - 10}" y2="${GROUND - 18}" stroke="${ORANGE}" stroke-width="2.5" stroke-dasharray="6 5" marker-end="url(#none)"/><path d="M${HOLE - 10} ${GROUND - 23} l9 5 l-9 5z" fill="${ORANGE}"/><text x="${(at + HOLE) / 2}" y="${GROUND - 26}" text-anchor="middle" font-size="13" font-weight="700" fill="${ORANGE}">reste</text>`; };
      function shoot(to, done) {
        const from = at, h = Math.max(26, (to - from) * .45), path = document.createElementNS(NS, 'path');
        path.setAttribute('d', `M${from} ${GROUND - 5} Q${(from + to) / 2} ${GROUND - 5 - 2 * h} ${to} ${GROUND - 5}`);
        path.setAttribute('fill', 'none'); path.setAttribute('stroke', TEAL); path.setAttribute('stroke-width', '2'); path.setAttribute('stroke-dasharray', '3 5'); trail.append(path);
        const T = reduced ? 1 : 900, t0 = performance.now();
        const frame = now => {
          if (!v.isConnected) return;
          const t = Math.min(1, (now - t0) / T), x = from + (to - from) * t, y = GROUND - 5 - 4 * h * t * (1 - t);
          ball.setAttribute('cx', x); ball.setAttribute('cy', y);
          if (t < 1) requestAnimationFrame(frame); else { at = to; done(); }
        };
        requestAnimationFrame(frame);
      }
      next.addEventListener('click', () => {
        if (busy || step >= TEXT.length - 1) return;
        step++; gap.innerHTML = '';
        if (step === 2) { drawGap(); show(); return; }
        busy = true; say.innerHTML = '&nbsp;';
        // Le golfeur marche jusqu'à la balle, puis joue le coup suivant.
        const walk = at - TEE, wait = walk && !reduced ? 650 : 0;
        man.style.transform = `translateX(${walk}px)`;
        setTimeout(() => { if (v.isConnected) shoot(POS[step === 1 ? 1 : step - 1], () => { busy = false; show(); }); }, wait);
      });
      q('[data-again]').addEventListener('click', () => { if (busy) return; step = 0; at = TEE; man.style.transform = ''; trail.innerHTML = ''; gap.innerHTML = ''; ball.setAttribute('cx', TEE); ball.setAttribute('cy', GROUND - 5); show(); });
      show();
    }};
  }


  const chapters = [
    /* ================= 1. Principes généraux ================= */
    {title: 'Ensemble Learning : principes généraux', minutes: 18, question: 'Pourquoi agréger plusieurs modèles ?', steps: [
      slide('Motivation : Wisdom of the crowds', () => fig('bocal.jpg', 'Un bocal rempli de bonbons de couleur, un crayon à côté pour l’échelle', 46), 'Combien d’objets y a-t-il dans ce bocal ?'),
      slide('Wisdom of the crowds', () =>
        block('', 'Francis Galton montre que la moyenne d’estimations bruitées devient précise lorsque les erreurs sont peu corrélées.') +
        block('Lien avec l’Ensemble Learning', ul(['Chaque modèle ↔ un étudiant', 'Chaque prédiction est bruitée', 'L’agrégation stabilise la prédiction'])) +
        block('Attention', 'Cela fonctionne uniquement si les estimateurs sont <b>diversifiés</b> et peu corrélés.', 'warn')),
      quiz('Effet du moyennage', () => big(`<p style="margin:0 0 6px">Soient \\(M\\) estimateurs :</p>\\[\\hat f(x)=\\frac1M\\sum_{m=1}^{M}g_m(x)\\]
        <p style="margin:6px 0">Si :</p>\\[\\operatorname{Var}(g_m)=\\sigma^2,\\qquad\\operatorname{Corr}(g_m,g_{m'})=\\rho\\]<p style="margin:6px 0">Alors :</p>\\[\\operatorname{Var}(\\hat f)=\\rho\\,\\sigma^2+\\frac{1-\\rho}{M}\\,\\sigma^2\\]`) +
        block('Attention', 'Si \\(\\rho\\approx1\\), l’agrégation est inutile.', 'warn'), 'Les \\(M\\) modèles sont <b>identiques</b> (\\(\\rho=1\\)). Que vaut la variance de leur moyenne ?', [
        {text: 'σ²/M : elle est divisée par M', why: 'C’est le cas de modèles <b>indépendants</b> (\\(\\rho=0\\)). Ici ils font tous la même erreur.'},
        {text: 'σ² : la moyenne n’apporte rien', right: true, why: 'Avec \\(\\rho=1\\), il reste \\(\\rho\\sigma^2=\\sigma^2\\) : des modèles identiques se trompent ensemble. D’où l’importance de la <b>diversité</b>.'},
        {text: '0 : les erreurs s’annulent', why: 'Les erreurs ne s’annulent que si elles vont dans des sens différents. Des modèles identiques se trompent tous dans le même sens.'}]),
      quiz('But why ?', () => block('Classifieur instable', 'Un classifieur est dit <i>instable</i> lorsque de faibles modifications du jeu d’apprentissage entraînent des changements significatifs du modèle appris.') +
        fig('arbres-instables.png', 'Deux arbres de décision : un arbre entièrement sur-ajusté, aux régions de décision morcelées, et un arbre équilibré', 34), 'Quel modèle profite le <b>plus</b> de l’agrégation ?', [
        {text: 'Une régression linéaire', why: 'Un modèle linéaire est <b>stable</b> : changer quelques points bouge peu la droite. Les copies seraient presque identiques (\\(\\rho\\approx1\\)).'},
        {text: 'Un k-NN avec un grand k', why: 'Un grand \\(k\\) lisse déjà beaucoup : modèle stable, faible variance, peu de gain.'},
        {text: 'Un arbre de décision profond', right: true, why: 'Un arbre profond est <b>instable</b> : quelques points de plus changent toute sa structure. Forte variance, donc beaucoup à gagner en moyennant.'}]),
      slide('Taxonomie des méthodes d’agrégation', () => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:18px 40px">` + [
        ['Parallèles homogènes', 'parallele-homogene.png', 'Modèles identiques entraînés indépendamment.', 'bagging, forêts aléatoires'],
        ['Séquentiels adaptatifs', 'sequentiel-adaptatif.png', 'Apprentissage séquentiel corrigeant les erreurs précédentes.', 'AdaBoost, LogitBoost'],
        ['Parallèles hétérogènes', 'parallele-heterogene.png', 'Modèles de nature différente agrégés ensemble.', 'stacking, blending'],
        ['Séquentiels par gradient', 'sequentiel-gradient.png', 'Optimisation séquentielle d’une fonction de perte.', 'Gradient Boosting, XGBoost']].map(([t, img, txt, ex]) =>
        `<div style="display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:center"><div style="grid-column:1/-1;font-weight:700;font-size:17px">${t}</div><img src="assets/lecture4/${img}" alt="${t}" style="width:150px;height:auto"><div style="font-size:16px;line-height:1.55">${txt}<br><small style="color:${GREY}"><b>Exemples :</b> ${ex}</small></div></div>`).join('') + '</div>'),
      slide('Notre premier ensemble', () => block('Objectif', 'Surmonter le compromis <i>biais / variance</i> des modèles individuels en construisant un <b>ensemble de modèles</b>.') +
        fig('premier-ensemble.png', 'Six régresseurs différents (ridge à noyau, SVM, arbre, k plus proches voisins, processus gaussien, perceptron multicouche) entraînés sur les mêmes données ; leurs prédictions sont agrégées', 36))
    ]},

    /* ================= 2. Parallèles homogènes ================= */
    {title: 'Parallèles homogènes', minutes: 24, question: 'Bagging et forêts aléatoires.', steps: [
      slide('Parallèles homogènes : Bagging', () => block('Définition', 'Le <b>bagging</b> consiste à construire plusieurs estimateurs \\(g_1,\\dots,g_B\\) en entraînant le même algorithme sur des <b>échantillons bootstrap</b> du jeu de données, puis à agréger leurs prédictions.') +
        fig('bagging.png', 'Bagging : échantillons bootstrap des données d’entraînement, un modèle de base par échantillon, puis agrégation des prédictions', 36)),
      slide('Échantillonnage bootstrap : comment on construit les g_k ?', () => block('Bootstrap', 'À partir de l’échantillon d’apprentissage \\(\\mathcal D=\\{(X_i,Y_i)\\}_{i=1}^{n}\\), on génère \\(B\\) jeux bootstrap \\(\\mathcal D_1,\\dots,\\mathcal D_B\\) en tirant <b>avec remise</b> \\(n\\) observations parmi \\(\\mathcal D\\).') +
        block('Procédure Bagging', ol(['Pour \\(k=1,\\dots,B\\) : tirer \\(\\mathcal D_k\\) par bootstrap', 'Entraîner \\(g_k\\) sur \\(\\mathcal D_k\\)', 'Agréger : \\(\\hat g(x)=\\frac1B\\sum_{k=1}^{B}g_k(x)\\)'])) +
        block('À retenir', 'Le bootstrap crée de la <b>diversité</b> : les modèles voient des données légèrement différentes ⇒ erreurs moins corrélées.', 'keep')),
      bootstrapStep(),
      slide('Choix de B et du modèle de base', () => block('Choix du nombre d’itérations \\(B\\)', ul(['Plus \\(B\\) est grand, plus l’agrégation stabilise la prédiction.', 'En pratique : on prend \\(B\\) assez grand (coût calcul) et on observe la stabilisation.'])) +
        block('Quel modèle de base ?', 'Le bagging est particulièrement efficace pour des modèles <b>instables</b> (haute variance), par exemple :' + ul(['arbres de décision (CART)'])) +
        block('Attention', 'Si le modèle de base est déjà très stable (faible variance), le gain du bagging est souvent limité.', 'warn')),
      quiz('Bilan : ce qu’apporte le bagging', () => block('Conclusion', ul(['Le bagging vise principalement : <b>variance ↓</b>', 'Gain important si les erreurs des \\(g_k\\) sont <b>peu corrélées</b>', 'Très adapté aux estimateurs instables (arbres)'])) +
        block('Limite', 'Si les \\(g_k\\) sont trop similaires (\\(\\rho\\approx1\\)), l’agrégation apporte peu.', 'keep'), 'Le bagging réduit <b>surtout</b>…', [
        {text: 'la variance', right: true, why: 'Oui : chaque modèle a le même biais, mais leurs fluctuations se compensent dans la moyenne.'},
        {text: 'le biais', why: 'La moyenne de modèles ayant le même biais garde ce biais. Réduire le biais, c’est plutôt le rôle du <b>boosting</b>.'},
        {text: 'le temps de calcul', why: 'Au contraire : il faut entraîner \\(B\\) modèles (heureusement en parallèle).'}]),
      slide('From decision trees to decision forests', () => big(`<p style="margin:0 0 8px">Un <b>Random Forest (RF)</b> est un ensemble d’arbres de décision (DT), chacun étant « randomisé ».</p>` +
        ul(['Collection de \\(L\\) arbres de décision \\(\\{h_k=h(\\mathbf x,\\theta_k),\\ k=1,\\dots,L\\}\\)', 'Les \\(\\{\\theta_k\\}\\) sont des vecteurs aléatoires i.i.d. (indépendants et identiquement distribués)'])) +
        fig('foret.png', 'Plusieurs arbres de décision construits à partir du jeu d’entraînement et de vecteurs aléatoires θ1, θ2, …, θL', 30)),
      slide('Que contient θₖ ? Un exemple', () => big(`<p style="margin:0 0 10px">\\(\\theta_k\\) = <b>tout le hasard utilisé pour construire l’arbre \\(k\\)</b> : quelles lignes il voit (bootstrap) et quelles variables il a le droit de tester à chaque nœud.</p>`) +
        `<p style="margin:0 0 8px;font-size:16px">Exemple : 5 observations (lignes 1 à 5), 4 variables : <i>taille, poids, âge, couleur</i> ; 2 variables tirées par nœud.</p>` +
        table(['Arbre', 'Lignes tirées (bootstrap)', 'Variables permises à la racine', 'Racine choisie'], [
          ['\\(h_1\\) avec \\(\\theta_1\\)', '2, 5, 5, 1, 3', 'taille, âge', 'taille ≤ 40'],
          ['\\(h_2\\) avec \\(\\theta_2\\)', '4, 4, 2, 3, 1', 'poids, couleur', 'poids ≤ 12'],
          ['\\(h_3\\) avec \\(\\theta_3\\)', '1, 3, 3, 5, 2', 'âge, poids', 'âge ≤ 6']]) +
        `<div style="margin-top:14px">${block('', 'Même algorithme, mêmes données de départ, mais des \\(\\theta_k\\) différents ⇒ des arbres différents ⇒ des erreurs peu corrélées. « i.i.d. » : chaque arbre tire son \\(\\theta_k\\) avec le même dé, indépendamment des autres.', 'keep')}</div>`),
      slide('Random Forest : le vote', () => cols(fig('foret-vote.png', 'Une nouvelle instance x parcourt chaque arbre ; les votes des arbres donnent ŷ = argmax sur les classes de la somme des indicatrices h_k(x) = λ', 40),
        block('Lire la formule', ul(['\\(\\lambda_i\\) = une <b>classe possible</b> (ici : rouge ou bleu). Rien à voir avec le \\(\\lambda\\) de Ridge ou de XGBoost.', '\\(I(h_k(\\mathbf x)=\\lambda_i)\\) vaut 1 si l’arbre \\(k\\) vote pour la classe \\(\\lambda_i\\), 0 sinon.', 'La somme compte donc les <b>voix</b> de chaque classe ; \\(\\arg\\max\\) garde la classe qui en a le plus.'])) +
        block('Exemple', '5 arbres votent rouge, rouge, bleu, rouge, bleu.<br>Rouge : 3 voix ; bleu : 2 voix ⇒ \\(\\hat y=\\) <b>rouge</b>.', 'keep'), 1.3, 1),
        'Chaque arbre attribue un vote unitaire à la classe la plus populaire pour l’entrée \\(\\mathbf x\\).'),
      quiz('Random Forest : le tirage', () => big(ul(['Problème : on ne contrôle pas la taille de \\(\\mathcal D_k\\)', 'Solution : tirer aléatoirement \\(p\\) instances de \\(\\mathcal D\\), avec \\(p&lt;n\\)', 'Problème : la diversité est inversement proportionnelle à \\(p\\)', 'Solution : tirer aléatoirement <b>avec remise</b> \\(p\\) instances de \\(\\mathcal D\\)'])) +
        `<div style="margin-top:14px">${fig('foret-tirage.png', 'Tirage avec remise de p instances de D vers D_k', 26)}</div>`, 'Une forêt aléatoire, c’est du bagging d’arbres <b>plus</b>…', [
        {text: 'des arbres moins profonds', why: 'Non : les arbres d’une forêt sont en général profonds (instables) ; c’est la moyenne qui réduit leur variance.'},
        {text: 'un vote pondéré par la qualité de chaque arbre', why: 'Ça ressemble à AdaBoost. Dans une forêt, chaque arbre a <b>une voix</b>.'},
        {text: 'du hasard en plus : les \\(\\theta_k\\) randomisent chaque arbre', right: true, why: 'Oui : en plus du bootstrap, chaque arbre est « randomisé » (par exemple, un tirage des variables à chaque nœud). Les arbres sont plus différents, donc \\(\\rho\\) baisse.'}]),
      forestStep()
    ]},

    /* ================= 3. Séquentiels adaptatifs ================= */
    {title: 'Séquentiels adaptatifs', minutes: 28, question: 'Boosting et AdaBoost.', steps: [
      slide('Apprenabilité', () => cols(`<b style="font-size:18px">Apprenabilité forte</b>${ul(['Un problème est fortement apprenable si l’on peut apprendre un modèle aussi précis que souhaité', 'La probabilité d’échec est contrôlée'])}`,
        `<b style="font-size:18px">Apprenabilité faible</b>${ul(['Un problème est faiblement apprenable si l’on peut apprendre un modèle <i>juste un peu meilleur que le hasard</i>', 'Le classifieur n’est pas parfait, mais il fait mieux qu’une prédiction aléatoire', 'Ce type de classifieur est appelé <i>classifieur faible</i>'])}`) +
        `<div style="margin-top:14px">${fig('apprenabilite.png', 'Taux d’erreur entre 0 et 1 : un apprenant fort proche de 0, un apprenant faible juste sous 0,5', 26)}</div>`),
      slide('Introduction au boosting', () => big(ul(['<b>Question clé :</b> peut-on transformer un apprenant faible \\(\\mathcal A\\) en un apprenant fort \\(\\mathcal A\'\\) ?',
        '<b>Idée clé :</b> puisque \\(\\mathcal A\\) fournit un classifieur faible \\(h\\) pour un ensemble de données \\(\\mathcal D\\), on construit plusieurs ensembles \\(\\mathcal D_k\\) différents afin d’obtenir plusieurs classifieurs faibles \\(h_k\\), puis on les combine',
        'La différence avec le bagging est que les \\(\\mathcal D_k\\) sont construits de manière à se concentrer sur les erreurs de \\(h_{k-1}\\)'])) +
        `<div style="margin-top:12px">${fig('boosting-intro.png', 'Deux apprenants faibles à 33 % d’erreur combinés en un apprenant fort à 0 % d’erreur', 22)}</div>`),
      ...ITER.map(([a, b], i) => slide(`Illustration du boosting : itération ${i + 1}`, () => cols(fig(`boosting-${i + 1}.png`, `Itération ${i + 1} du boosting : souche et poids des instances`, 44), big(ul([a, b])), 1.1, 1))),
      slide('Illustration du boosting : vote', () => big(ul(['Combiner les classifieurs par un vote pondéré', 'La diversité est créée en faisant en sorte que les classifieurs se concentrent sur des instances différentes'])) +
        `<p style="margin:14px 0 10px;font-size:16px;text-align:center">Les mêmes 11 points, AdaBoost avec des souches : chaque souche vote <b>+1 (bleu)</b> ou <b>−1 (rouge)</b>, multiplié par son poids \\(\\alpha\\).</p>` + adaSumViz() +
        `<div style="margin-top:12px">${block('', 'Point rouge \\((0{,}58\\,;\\,0{,}8)\\) : \\(F=1{,}15-1{,}47-1{,}81=-2{,}13<0\\) ⇒ <b>rouge</b>. Seule, \\(h_1\\) se trompait sur ce point ; la somme le corrige.', 'keep')}</div>`),
      slide('AdaBoost', () => big(ul(['Ensemble d’apprentissage : \\(\\{(x_i,y_i)\\}_{i=1}^{n}\\) avec \\(y_i\\in\\{-1,+1\\}\\)', 'Apprenant faible \\(\\mathcal A\\) produisant un classifieur\\[h:\\mathcal X\\to\\{-1,+1\\}\\]',
        'Hypothèse : \\(\\mathcal A\\) est légèrement meilleur qu’un tirage aléatoire\\[\\mathbb P(h(x)=y)>\\frac12\\]', 'Objectif : construire un classifieur fort à partir de classifieurs faibles']))),
      quiz('Principe fondamental d’AdaBoost', () => big(ul(['Maintien d’une distribution de poids sur les exemples d’apprentissage',
        'À chaque itération :' + ul(['apprentissage d’un classifieur faible sur les données pondérées', 'augmentation du poids des exemples mal classés', 'diminution du poids des exemples bien classés']),
        'Chaque classifieur se concentre sur les erreurs des précédents', 'La prédiction finale repose sur un vote pondéré'])), 'Après un tour d’AdaBoost, que deviennent les poids des exemples <b>mal classés</b> ?', [
        {text: 'Ils diminuent', why: 'C’est le sort des exemples <b>bien</b> classés.'},
        {text: 'Ils augmentent', right: true, why: 'Oui : le classifieur suivant doit se concentrer sur ce que le précédent a raté.'},
        {text: 'Ils restent égaux', why: 'Alors tous les classifieurs apprendraient la même chose : pas de diversité, pas de boosting.'}]),
      slide('Algorithme AdaBoost', () => big(ol(['Initialisation des poids : \\(\\displaystyle w_i^{(1)}=\\frac1n\\)',
        'Pour \\(t=1,\\dots,T\\) :' + ul(['apprentissage du classifieur faible \\(h_t\\) avec les poids \\(w^{(t)}\\)', 'calcul de l’erreur pondérée : \\(\\displaystyle\\varepsilon_t=\\sum_{i=1}^{n}w_i^{(t)}\\,\\mathbb 1[h_t(x_i)\\neq y_i]\\)',
          'calcul du poids du classifieur : \\(\\displaystyle\\alpha_t=\\frac12\\ln\\Big(\\frac{1-\\varepsilon_t}{\\varepsilon_t}\\Big)\\)', 'mise à jour des poids : \\(w_i^{(t+1)}\\propto w_i^{(t)}\\,e^{-\\alpha_t y_i h_t(x_i)}\\)'])]).replace(/line-height:1\.(75|85)/g, 'line-height:2.3'))),

      // Exemple simplifié (document de l'enseignante).
      slide('AdaBoost : exemple simplifié', () => cols(big(`<p style="margin:0 0 8px">Classification binaire, \\(y_i\\in\\{-1,+1\\}\\), \\(i=1,\\dots,5\\).</p>` +
          ul(['\\(w_i^{(t)}\\) : le poids de l’observation \\(i\\) à l’itération \\(t\\)', '\\(h_t(x)\\) : le classifieur faible à l’itération \\(t\\)', '\\(\\alpha_t\\) : le poids associé au classifieur faible']) +
          `<p style="margin:12px 0 0"><b>1. Initialisation des poids.</b> À \\(t=1\\), poids uniformes :\\[w_i^{(1)}=\\tfrac15=0{,}2\\]</p>`),
        table(['\\(i\\)', '\\(y_i\\)', '\\(w_i^{(1)}\\)'], [['1', '+1', '0,2'], ['2', '+1', '0,2'], ['3', '−1', '0,2'], ['4', '−1', '0,2'], ['5', '+1', '0,2']]), 1.4, 1)),
      slide('Premier classifieur faible et erreur pondérée', () => cols(big(`<p style="margin:0 0 8px"><b>2. Premier classifieur faible.</b> Supposons que \\(h_1\\) produise les prédictions du tableau.</p>` +
          `<p style="margin:12px 0 0"><b>3. Erreur pondérée.</b>\\[\\varepsilon_1=\\sum_{i=1}^{5}w_i^{(1)}\\,\\mathbb 1\\big(h_1(x_i)\\neq y_i\\big)\\]Les observations mal classées sont 2 et 4 :\\[\\varepsilon_1=0{,}2+0{,}2=0{,}4\\]</p>`),
        table(['\\(i\\)', '\\(y_i\\)', '\\(h_1(x_i)\\)', 'Correct ?'], [['1', '+1', '+1', 'Oui'], ['2', '+1', '−1', '<b>Non</b>'], ['3', '−1', '−1', 'Oui'], ['4', '−1', '+1', '<b>Non</b>'], ['5', '+1', '+1', 'Oui']]), 1.3, 1)),
      slide('Poids du classifieur et mise à jour', () => cols(big(`<p style="margin:0"><b>4. Poids du classifieur.</b>\\[\\alpha_1=\\frac12\\ln\\Big(\\frac{1-\\varepsilon_1}{\\varepsilon_1}\\Big)=\\frac12\\ln\\Big(\\frac{0{,}6}{0{,}4}\\Big)\\approx0{,}203\\]</p>` +
          `<p style="margin:10px 0 0"><b>5. Mise à jour des poids.</b>\\[w_i^{(2)}\\propto w_i^{(1)}\\exp(-\\alpha_1y_ih_1(x_i))\\]avec \\(y_ih_1(x_i)=+1\\) si l’observation est bien classée, \\(-1\\) si elle est mal classée.</p>`),
        table(['\\(i\\)', '\\(y_ih_1(x_i)\\)', 'Expression', 'Poids non normalisé'], [['1', '+1', '\\(0{,}2\\,e^{-0{,}203}\\)', '0,163'], ['2', '−1', '\\(0{,}2\\,e^{+0{,}203}\\)', '0,245'], ['3', '+1', '\\(0{,}2\\,e^{-0{,}203}\\)', '0,163'], ['4', '−1', '\\(0{,}2\\,e^{+0{,}203}\\)', '0,245'], ['5', '+1', '\\(0{,}2\\,e^{-0{,}203}\\)', '0,163']]), 1.2, 1)),
      quiz('Poids normalisés', () => cols(big(`<p style="margin:0">La constante de normalisation est :\\[Z=\\sum_{i=1}^{5}w_i^{(1)}e^{-\\alpha_1y_ih_1(x_i)}\\approx0{,}980\\]</p>` +
          `<p style="margin:10px 0 0"><b>6. Poids normalisés.</b>\\[w_i^{(2)}=\\frac1Z\\,w_i^{(1)}e^{-\\alpha_1y_ih_1(x_i)}\\]</p>`) +
          block('', 'Les observations mal classées reçoivent désormais un poids plus élevé, ce qui incite le classifieur suivant à se concentrer sur ces exemples.', 'keep'),
        table(['\\(i\\)', '\\(w_i^{(2)}\\)'], [['1', '0,167'], ['2', '<b>0,250</b>'], ['3', '0,167'], ['4', '<b>0,250</b>'], ['5', '0,167']]), 1.4, 1), 'Un classifieur faible a une erreur pondérée \\(\\varepsilon=0{,}5\\). Quel poids \\(\\alpha\\) reçoit-il dans le vote ?', [
        {text: 'α = 0 : il ne fait pas mieux que le hasard', right: true, why: '\\(\\alpha=\\frac12\\ln\\frac{0{,}5}{0{,}5}=\\frac12\\ln1=0\\). Un pile ou face n’a aucune voix.'},
        {text: 'α = 0,5', why: '\\(\\alpha\\) n’est pas l’erreur : calculez \\(\\frac12\\ln\\frac{1-\\varepsilon}{\\varepsilon}\\) avec \\(\\varepsilon=0{,}5\\).'},
        {text: 'α = 1', why: '\\(\\frac{1-0{,}5}{0{,}5}=1\\) et \\(\\ln 1=0\\) : il ne reçoit aucun poids.'}])
    ]},

    /* ================= 3 bis. Séquentiels par gradient ================= */
    {title: 'Séquentiels par gradient', minutes: 12, question: 'Gradient boosting et XGBoost.', steps: [
      golfStep(),
      slide('Gradient boosting : exemple simplifié', () => cols(big(`<p style="margin:0 0 8px">On veut prédire le <b>prix de 4 maisons</b> : 2, 4, 6 et 12.</p>` +
          `<p style="margin:10px 0 0"><b>1. On commence simplement.</b> On prédit la <b>moyenne</b> pour toutes : \\(\\frac{2+4+6+12}{4}=6\\).</p>` +
          `<p style="margin:10px 0 0"><b>2. On regarde les erreurs (les résidus).</b> Résidu = vrai prix − prédiction.</p>` +
          `<p style="margin:10px 0 0"><b>3. Un petit arbre devine ces erreurs.</b> Une seule question : « petite maison (A, B, C) ou grande (D) ? »<br>petites → erreur d’environ \\(-2\\) (moyenne de \\(-4,-2,0\\)) ; grande → \\(+6\\).</p>`) +
          block('', 'L’arbre ne prédit pas le prix : il prédit <b>de combien corriger</b>.', 'keep'),
        table(['Maison', 'Vrai prix', 'Prédit', 'Erreur', 'Arbre'], [['A', '2', '6', '−4', '−2'], ['B', '4', '6', '−2', '−2'], ['C', '6', '6', '0', '−2'], ['D', '12', '6', '+6', '+6']]), 1.3, 1)),
      quiz('Gradient boosting : on corrige à moitié', () => cols(gbPlot(), big(`<p style="margin:0"><b>4. On corrige, mais seulement à moitié</b> (\\(\\nu=0{,}5\\)) : nouvelle prédiction = 6 + 0,5 × arbre.</p>`) +
          table(['Maison', 'Vrai prix', 'Avant', 'Après', 'Nouvelle erreur'], [['A', '2', '6', '6 − 1 = 5', '−3'], ['B', '4', '6', '5', '−1'], ['C', '6', '6', '5', '+1'], ['D', '12', '6', '6 + 3 = 9', '+3']]) +
          block('', '<b>5. On recommence</b> : un nouvel arbre apprend les erreurs \\(-3,-1,+1,+3\\), on corrige encore à moitié… Erreur quadratique moyenne : <b>14 → 5 → 2</b>.', 'keep'), 1, 1.1), 'Qu’apprend chaque nouvel arbre du gradient boosting ?', [
        {text: 'Les données d’origine, avec des poids', why: 'Ça, c’est AdaBoost : il change les poids des exemples.'},
        {text: 'Un échantillon bootstrap des données', why: 'Ça, c’est le bagging : les arbres sont indépendants, pas séquentiels.'},
        {text: 'Ce qui reste à corriger : les résidus', right: true, why: 'Oui, comme le golfeur : chaque coup part de là où est la balle. Ici \\(-4,-2,0,6\\) puis \\(-3,-1,1,3\\).'}]),
      slide('XGBoost', () => cols(block('XGBoost = e<b>X</b>treme <b>G</b>radient <b>Boost</b>ing', 'Le <b>même</b> gradient boosting, avec trois garde-fous contre le sur-apprentissage :' + ol([
          '<b>Des arbres modestes</b> : chaque feuille en plus coûte (\\(\\gamma\\)), et les corrections trop grandes sont freinées (\\(\\lambda\\), comme Ridge au CM 3)',
          '<b>Du hasard</b>, comme une forêt : chaque arbre ne voit qu’une partie des lignes et des colonnes',
          '<b>Arrêt précoce</b> : on arrête d’ajouter des arbres quand l’erreur de validation ne baisse plus'])) +
        `<p style="margin:0;color:${GREY};font-size:15px">Très rapide : souvent le premier choix sur des données en tableau.</p>`,
        `<pre style="margin:0;background:#fafafa;border:1px solid #e5e7eb;border-radius:10px;padding:12px 16px;font-size:14px;line-height:1.6;white-space:pre-wrap">from xgboost import XGBClassifier

xgb = XGBClassifier(
    n_estimators=500,       <span style="color:${GREY}"># nombre max d’arbres</span>
    learning_rate=0.1,      <span style="color:${GREY}"># le pas ν</span>
    max_depth=3,            <span style="color:${GREY}"># petits arbres</span>
    subsample=0.8,          <span style="color:${GREY}"># 80 % des lignes</span>
    colsample_bytree=0.8,   <span style="color:${GREY}"># 80 % des colonnes</span>
    reg_lambda=1.0,         <span style="color:${GREY}"># λ</span>
    early_stopping_rounds=20)
xgb.fit(X_train, y_train,
        eval_set=[(X_val, y_val)])</pre>`, 1.3, 1)),
      slide('XGBoost : exemple simplifié', () => cols(big(`<p style="margin:0 0 8px">On reprend <b>les 4 maisons</b> et le premier arbre : petites (A, B, C) / grande (D).</p>` +
          `<p style="margin:10px 0 0"><b>Gradient boosting :</b> une feuille prédit la <b>moyenne</b> de ses erreurs = somme ÷ nombre de points.</p>` +
          `<p style="margin:10px 0 0"><b>XGBoost :</b> on divise par <b>nombre de points + λ</b>. Avec \\(\\lambda=1\\), c’est comme ajouter à chaque feuille <b>un point imaginaire d’erreur 0</b>.</p>`) +
          block('', 'Grosse feuille (3 maisons) : −2 devient −1,5, elle bouge peu. Feuille d’<b>une seule maison</b> : 6 devient 3, sa correction est divisée par deux. XGBoost se méfie d’une feuille qui repose sur un seul point (peut-être du bruit).', 'keep'),
        table(['Feuille', 'Erreurs', 'Gradient<br>boosting', 'XGBoost<br>(λ = 1)'], [['A, B, C', '−4, −2, 0', '−6 ÷ 3 = −2', '−6 ÷ 4 = <b>−1,5</b>'], ['D', '+6', '6 ÷ 1 = 6', '6 ÷ 2 = <b>3</b>']]), 1, 1.1))
    ]},

    /* ================= 4. Agrégation des prédictions ================= */
    {title: 'Agrégation des prédictions', minutes: 8, question: 'Combiner, comparer, savoir quand cela échoue.', steps: [
      slide('Agrégation des prédictions', () => big(`<p style="margin:0 0 6px">Les approches que nous allons étudier reposent toutes sur le même schéma :</p>` +
        ul(['Construire un grand nombre de modèles simples \\(\\{g_1,g_2,\\dots,g_M\\}\\)', 'Combiner leurs prédictions'])) +
        cols(`<b>Régression</b>\\[\\hat f(x)=\\frac1M\\sum_{m=1}^{M}g_m(x)\\]`, `<b>Classification</b>${ul(['Vote majoritaire', 'Vote pondéré'])}`) +
        block('Questions', ul(['Pourquoi l’agrégation améliore-t-elle les performances ?', 'Comment construire les \\(g_k\\) pour que \\(\\hat h\\) soit performant ?']))),
      slide('Classifieurs par vote (Voting Classifiers)', () => cols(
        block('', 'On dispose de plusieurs classifieurs entraînés indépendamment. Chaque modèle est imparfait mais raisonnablement performant.') +
        block('Principe du vote', 'Pour une nouvelle observation, chaque classifieur prédit une classe. La prédiction finale est obtenue par <b>vote majoritaire</b>.'),
        fig('vote-diversite.png', 'Plusieurs prédicteurs divers : régression logistique, SVM, forêt aléatoire', 18) + `<div style="margin-top:10px">${fig('vote-majoritaire.png', 'Les prédictions 1, 1, 2, 1 donnent la prédiction de l’ensemble 1 par vote majoritaire', 22)}</div>`) +
        block('Idée clé', 'L’agrégation est efficace uniquement si les modèles sont <b>diversifiés</b>.', 'keep')),
      quiz('Bagging vs Boosting', () => `<div style="margin-top:20px">${table(['', 'Bagging', 'Boosting'], [['Entraînement', 'Parallèle', 'Séquentiel'], ['Effet principal', 'Variance ↓', 'Biais ↓'], ['Sensibilité au bruit', 'Faible', 'Élevée']])}</div>`, 'Vos données sont <b>très bruitées</b> (beaucoup d’étiquettes fausses). Que choisir ?', [
        {text: 'Le boosting', why: 'Le boosting augmente le poids des exemples mal classés… y compris les étiquettes fausses : il finit par apprendre le bruit.'},
        {text: 'Le bagging / une forêt aléatoire', right: true, why: 'Oui : sensibilité au bruit <b>faible</b>. Chaque arbre voit le bruit autrement et la moyenne l’atténue.'},
        {text: 'Peu importe, ils se valent', why: 'Le tableau dit le contraire : sensibilité au bruit faible pour le bagging, élevée pour le boosting.'}]),
      slide('Quand les ensembles échouent ?', () => `<div style="margin:30px auto 0;max-width:560px">${big(ul(['Données peu nombreuses', 'Modèles trop corrélés', 'Données fortement bruitées (boosting)']))}</div>`),
      slide('Prochain cours', () => `<p style="text-align:center;font-size:clamp(22px,5vw,30px);margin:60px 0">Next : SVM et évaluation des classifieurs</p>`)
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 06 plus', title: 'Forêts aléatoires et boosting', home: './#cm06', chapters}));
})();
