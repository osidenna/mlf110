/* MLF110 · CM 8 — k-means, ACP et synthèse, d'après les cours de l'enseignante :
   nonlinear.tex (k-means : intuition, WCSS, étapes, coude ; ACP : iris), linear.tex (ACP : principe et algorithme),
   SID34 chapitres 2 et 3 (animations k-means, ACP, chiffres ; exemples à la main) et SID34 TD 3 (k-means++).
   Les exemples à la main diffèrent de ceux du TD 10. Nombres vérifiés par scripts/check-cm08.cjs. */
(function () {
  'use strict';
  const L = window.Lab, A = window.Animals, C6 = window.CM06, F = window.LabFit, M = window.LabModels, IR = window.CM08Iris;
  const TEAL = '#0f766e', AMBER = '#b45309', ORANGE = '#c2410c', GREY = '#6b6f7a', INK = '#1d2433', BLUE = '#2f62a3', PURPLE = '#8a4f8c';
  const COL = [TEAL, BLUE, '#e07b39', PURPLE, '#3d8a5a', '#6b6f7a', '#c24a26', INK];

  /* ---------- Blocs et mise en page (comme CM 7). ---------- */
  const HEAD = {def: TEAL, warn: ORANGE, keep: AMBER};
  const BODY = {def: '#eef7f5', warn: '#fdf1ea', keep: '#fdf6e9'};
  const block = (title, html, kind = 'def') => `<div style="border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.12);margin:0 0 16px;font-size:clamp(15px,3.8vw,18px);line-height:1.6">` +
    (title ? `<div style="background:${HEAD[kind]};color:#fff;font-weight:700;padding:7px 16px">${title}</div>` : '') +
    `<div style="background:${BODY[kind]};padding:12px 16px">${html}</div></div>`;
  const ul = items => `<ul style="margin:0;padding-left:1.2em;line-height:1.7">${items.map(t => `<li>${t}</li>`).join('')}</ul>`;
  const ol = items => `<ol style="margin:0;padding-left:1.4em;line-height:1.75">${items.map(t => `<li>${t}</li>`).join('')}</ol>`;
  const big = html => `<div style="font-size:clamp(16px,4vw,19px);line-height:1.7">${html}</div>`;
  const cols = (a, b, wa = 1, wb = 1) => `<div style="display:flex;flex-wrap:wrap;gap:26px;align-items:center;justify-content:center"><div style="flex:${wa} 1 320px;min-width:0">${a}</div><div style="flex:${wb} 1 320px;min-width:0">${b}</div></div>`;
  const cap = t => `<p style="text-align:center;margin:4px 0 0;font-size:14px;color:${GREY}">${t}</p>`;
  const table = (head, rows, left) => `<div style="overflow-x:auto;max-width:100%"><table class="lab-bigtable" style="margin:0 auto;border-collapse:collapse;font-size:clamp(14px,3.8vw,17px)"><thead><tr>${head.map(h => `<th style="padding:6px 14px;border-bottom:2px solid ${INK};border-top:2px solid ${INK}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr>${r.map((c, j) => `<td style="padding:6px 14px;text-align:${left && j ? 'left' : 'center'};${i === rows.length - 1 ? `border-bottom:2px solid ${INK}` : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const code = s => `<pre style="margin:0;font-size:clamp(12px,3.2vw,15px);line-height:1.5;background:#f6f8fa;border-radius:10px;padding:12px 16px;overflow-x:auto">${s}</pre>`;
  const fr = (v, d = 2) => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: 0, maximumFractionDigits: d});
  const fx = (v, d) => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});
  const tx = (v, d = 2) => fr(v, d).replace(',', '{,}').replace('-', '-');
  const pct = (v, d = 0) => fr(100 * v, d) + ' %';
  const tex = n => window.SID34Math && window.SID34Math.render(n);
  function centerLight(visual) {
    const body = visual.querySelector('.cm6-body');
    const go = () => {
      if (!visual.isConnected || innerWidth < 720) return;
      const screen = visual.closest('.lab-screen'), sheet = visual.closest('.lab-sheet');
      if (!screen || !sheet) return;
      body.style.zoom = ''; Object.assign(visual.style, {minHeight: '', display: '', flexDirection: '', justifyContent: ''});
      const availH = screen.clientHeight - sheet.offsetTop - 16, h = body.offsetHeight, free = availH - (sheet.scrollHeight - visual.offsetHeight) - 4;
      if (h <= 0 || h >= free) return;
      Object.assign(visual.style, {minHeight: free + 'px', display: 'flex', flexDirection: 'column', justifyContent: 'center'});
      const z = Math.min(1.6, (free * .85) / h);
      if (z > 1.05) {
        body.style.zoom = z;
        if (sheet.scrollHeight > availH || body.scrollWidth > visual.clientWidth + 2 || [...body.querySelectorAll('div')].some(d => d.style.overflowX === 'auto' && d.scrollWidth > d.clientWidth + 2)) body.style.zoom = '';
      }
      if (sheet.scrollHeight > availH) visual.style.minHeight = '';
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
  }
  const slide = (title, render, prompt = '') => ({title, free: true, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; centerLight(ctx.visual); }});
  const quiz = (title, render, prompt, items) => ({title, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; ctx.choices(items); centerLight(ctx.visual); }});
  /* Diapo à molette : figure à gauche, lecture à droite. draw(valeur, q) remplit [data-fig] et [data-read]. */
  const live = (title, prompt, s, draw, o = {}) => ({title, free: true, prompt, render(ctx) {
    ctx.visual.innerHTML = `<div class="cm6-body"><div style="display:flex;flex-wrap:wrap;gap:26px;align-items:center;justify-content:center"><div style="flex:${o.wa || 1} 1 340px;max-width:${o.max || 520}px"><div data-fig></div><div data-ctl style="margin-top:8px"></div></div>
      <div data-read style="flex:${o.wb || 1} 1 320px;max-width:${o.maxr || 480}px;min-height:${o.minh || 0}px;font-size:clamp(15px,3.6vw,18px);line-height:1.6"></div></div></div>`;
    const q = k => ctx.visual.querySelector(k), go = v => { draw(v, q); tex(q('[data-read]')); };
    ctx.slider(Object.assign({onInput: go, into: q('[data-ctl]')}, s)); go(s.value); centerLight(ctx.visual);
  }});
  const story = (name, steps, h = 500) => `<iframe src="sid34-nonsup.html?story=${name}&steps=${steps}&v=2" title="Animation SID34" loading="lazy" style="display:block;width:100%;height:${h}px;border:0;border-radius:10px;background:#fff"></iframe>`;

  /* ---------- Repère simple : x et y en unités de données. ---------- */
  function plot(o, body) {
    const {x, y, w = 380, h = 280, xl = '', yl = '', xt = [], yt = [], max = 460, label = '', equal} = o, P = {l: yt.length ? 40 : yl ? 24 : 10, b: xt.length ? 38 : xl ? 24 : 10, t: 10, r: 12};
    const X = v => P.l + (v - x[0]) / (x[1] - x[0]) * (w - P.l - P.r), Y = v => h - P.b - (v - y[0]) / (y[1] - y[0]) * (h - P.t - P.b), id = 'p' + Math.random().toString(36).slice(2, 8);
    let g = `<defs><clipPath id="${id}"><rect x="${P.l}" y="${P.t}" width="${w - P.l - P.r}" height="${h - P.t - P.b}"/></clipPath></defs><rect x="${P.l}" y="${P.t}" width="${w - P.l - P.r}" height="${h - P.t - P.b}" fill="#fff" stroke="#d6dde6"/>`;
    xt.forEach(v => { g += `<text x="${X(v)}" y="${h - P.b + 15}" text-anchor="middle" font-size="11" fill="${GREY}">${fr(v)}</text>`; });
    yt.forEach(v => { g += `<text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="${GREY}">${fr(v)}</text>`; });
    if (xl) g += `<text x="${(P.l + w - P.r) / 2}" y="${h - 4}" text-anchor="middle" font-size="12.5" fill="${INK}">${xl}</text>`;
    if (yl) g += `<text transform="translate(12 ${(P.t + h - P.b) / 2}) rotate(-90)" text-anchor="middle" font-size="12.5" fill="${INK}">${yl}</text>`;
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:${max}px;display:block;margin:0 auto" role="img" aria-label="${label}"><g>${g}</g><g clip-path="url(#${id})">${body(X, Y)}</g></svg>`;
  }
  const line = (x1, y1, x2, y2, c, w = 1.5, dash = '') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''} stroke-linecap="round"/>`;
  const dot = (x, y, c, r = 6.5) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}" stroke="#fff" stroke-width="1.5"/>`;
  const cross = (x, y, c, s = 8) => `<path d="M${x - s} ${y - s}L${x + s} ${y + s}M${x - s} ${y + s}L${x + s} ${y - s}" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M${x - s} ${y - s}L${x + s} ${y + s}M${x - s} ${y + s}L${x + s} ${y - s}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
  const arrow = (x1, y1, x2, y2, c, w = 3) => { const a = Math.atan2(y2 - y1, x2 - x1), t = s => `${(x2 - 11 * Math.cos(a + s)).toFixed(1)} ${(y2 - 11 * Math.sin(a + s)).toFixed(1)}`; return line(x1, y1, x2 - 6 * Math.cos(a), y2 - 6 * Math.sin(a), c, w) + `<path d="M${t(-.42)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${t(.42)}Z" fill="${c}"/>`; };
  const txt = (x, y, t, c = INK, s = 13, a = 'middle', b = 700) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-size="${s}" font-weight="${b}" fill="${c}">${t}</text>`;

  /* =====================================================================
     1. k-means
     ===================================================================== */
  const P = [...C6.train, ...A.rabbits], XY = P.map(a => [a.x1, a.x2]);
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], best = {};
  const bestK = k => best[k] || (best[k] = M.bestOf(XY, k, SEEDS));
  const AX = {x: [1.5, 13], y: [0, 8], xl: 'poids (kg)', yl: 'pelage (cm)', xt: [2, 4, 6, 8, 10, 12], yt: [0, 2, 4, 6, 8]};
  /* o : lab, C (centroïdes), heads (têtes d'animaux), links (segments vers le centroïde), zones (régions) */
  function zoo(o = {}) {
    return plot(Object.assign({}, AX, {label: 'Animaux placés selon leur poids et leur pelage'}, o.small ? {w: 250, h: 190, xl: '', yl: '', xt: [], yt: [], max: 270} : {}, o.box || {}), (X, Y) => {
      let g = '';
      if (o.zones && o.C) { const n = 46, m = 32; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = 1.5 + (i + .5) / n * 11.5, y = (j + .5) / m * 8, k = M.assign([[x, y]], o.C)[0]; g += `<rect x="${(X(x) - (X(11.5) - X(0)) / n / 2).toFixed(1)}" y="${(Y(y) - (Y(0) - Y(8)) / m / 2).toFixed(1)}" width="${((X(11.5) - X(0)) / n + .4).toFixed(1)}" height="${((Y(0) - Y(8)) / m + .4).toFixed(1)}" fill="${COL[k]}" opacity=".1"/>`; } }
      if (o.links && o.C) XY.forEach(([x, y], i) => { const c = o.C[o.lab[i]]; g += line(X(x), Y(y), X(c[0]), Y(c[1]), COL[o.lab[i]], 1.2); });
      P.forEach((a, i) => { g += o.heads ? `<g transform="translate(${X(a.x1).toFixed(1)},${Y(a.x2).toFixed(1)}) scale(.8)">${A.head(a.kind)}</g>` : dot(X(a.x1), Y(a.x2), o.lab ? COL[o.lab[i]] : '#aab4c0', o.small ? 4.5 : 6.5); });
      (o.C || []).forEach((c, k) => { g += cross(X(c[0]), Y(c[1]), COL[k], o.small ? 6 : 8); });
      return g;
    });
  }

  /* Les quatre points du cours SID34 (« une itération »). */
  const Q4 = [[1, 1], [2, 1], [4, 3], [5, 4]], NAME = ['A', 'B', 'C', 'D'];
  const HAND = (() => {
    const out = []; let C = [[1, 1], [2, 1]], lab = null;
    const W = (l, c) => M.inertia(Q4, l, c);
    out.push({kind: 'init', C, lab: null});
    for (let i = 0; i < 6; i++) {
      const nl = M.assign(Q4, C), same = lab && nl.every((v, j) => v === lab[j]);
      out.push({kind: same ? 'stop' : 'assign', C, lab: nl, w: W(nl, C)}); if (same) break;
      lab = nl; C = M.recenter(Q4, lab, C); out.push({kind: 'update', C, lab, w: W(lab, C)});
    }
    return out;
  })();
  function four(o) {
    return plot({x: [0, 6], y: o.squares ? [-1, 6] : [0, 5], w: 380, h: o.squares ? 418 : 316, xl: 'x₁', yl: 'x₂', xt: [0, 1, 2, 3, 4, 5, 6], yt: [0, 1, 2, 3, 4, 5], max: o.max || 440, label: 'Quatre points et deux centroïdes'}, (X, Y) => {
      let g = '';
      if (o.squares) Q4.forEach(([x, y], i) => { const c = o.C[o.lab[i]], d = Math.hypot(x - c[0], y - c[1]); if (d < 1e-9) return;
        const ux = X(c[0]) - X(x), uy = Y(c[1]) - Y(y); g += `<path d="M${X(x)} ${Y(y)}l${ux} ${uy}l${-uy} ${ux}l${-ux} ${-uy}Z" fill="${COL[o.lab[i]]}" fill-opacity=".16" stroke="${COL[o.lab[i]]}" stroke-width="1.2"/>`; });
      else if (o.lab) Q4.forEach(([x, y], i) => { const c = o.C[o.lab[i]]; g += line(X(x), Y(y), X(c[0]), Y(c[1]), COL[o.lab[i]], 2); });
      if (o.lab) o.C.forEach((c, k) => { g += cross(X(c[0]), Y(c[1]), COL[k], 9); });
      Q4.forEach(([x, y], i) => { g += dot(X(x), Y(y), o.lab ? COL[o.lab[i]] : '#8b95a3', 8) + txt(X(x), Y(y) - 16, NAME[i], INK, 14); });
      if (!o.lab) o.C.forEach((c, k) => { g += cross(X(c[0]), Y(c[1]), COL[k], 9); });
      return g;
    });
  }
  const pt = ([a, b]) => `(${tx(a)}\\,;\\,${tx(b)})`;
  const grp = (l, k) => '\\{' + NAME.filter((_, i) => l[i] === k).join(',\\,') + '\\}';
  const mu = C => `\\[\\mu_1=${pt(C[0])}\\qquad \\mu_2=${pt(C[1])}\\]`;
  function handRead(s, i) {
    const d = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2;
    if (s.kind === 'init') return block('Départ', 'On cherche \\(k=2\\) groupes. Deux points sont tirés comme centroïdes : \\(A\\) et \\(B\\).' + mu(s.C));
    const wc = `<p style="text-align:center;margin:0;font-size:1.15em">WCSS = <b style="color:${TEAL}">${fr(s.w)}</b></p>`;
    if (s.kind === 'update') return block('Recalculer : la moyenne de chaque groupe', `Groupes \\(${grp(s.lab, 0)}\\) et \\(${grp(s.lab, 1)}\\).` + mu(s.C), 'keep') + wc;
    const rows = Q4.map((p, j) => { const a = d(p, s.C[0]), b = d(p, s.C[1]); return [`<b>${NAME[j]}</b>`, a <= b ? `<b>${fr(a)}</b>` : fr(a), b < a ? `<b>${fr(b)}</b>` : fr(b), `<b style="color:${COL[s.lab[j]]}">${s.lab[j] + 1}</b>`]; });
    return block(s.kind === 'stop' ? 'Affecter : plus rien ne change' : 'Affecter : le centroïde le plus proche', table(['', '\\(\\|x-\\mu_1\\|^2\\)', '\\(\\|x-\\mu_2\\|^2\\)', 'groupe'], rows), s.kind === 'stop' ? 'keep' : 'def') + wc +
      (s.kind === 'stop' ? '<p style="text-align:center;margin:6px 0 0"><b>Convergence</b> : l’algorithme s’arrête.</p>' : '');
  }
  const BADC = HAND[2], ENDC = HAND[HAND.length - 1];

  /* k-means++ : probabilités du 2e centroïde quand le premier est A. */
  const PP = Q4.map(p => (p[0] - 1) ** 2 + (p[1] - 1) ** 2), PPS = PP.reduce((a, b) => a + b, 0);
  const ppFig = () => plot({x: [0, 6], y: [0, 5], w: 380, h: 316, xl: 'x₁', yl: 'x₂', max: 400, label: 'Taille des disques proportionnelle à la probabilité'}, (X, Y) =>
    Q4.map(([x, y], i) => (i ? `<circle cx="${X(x)}" cy="${Y(y)}" r="${10 + 34 * Math.sqrt(PP[i] / PPS)}" fill="${BLUE}" fill-opacity=".2"/>` + dot(X(x), Y(y), BLUE, 7) : cross(X(x), Y(y), TEAL, 9)) +
      txt(X(x), Y(y) + (i > 1 ? 4 : -16) - (i > 1 ? 14 : 0), NAME[i], INK, 14)).join('') + txt(X(1), Y(1) + 26, '1er centroïde', TEAL, 12));

  /* Silhouette : k de 2 à 7 et exemple du point B. */
  const SIL = k => F.mean(M.silhouette(XY, bestK(k).lab));
  const silPts = M.silhouette(Q4, ENDC.lab);

  /* Limites : unités et formes. */
  const MO = M.moons(5, 60), MX = MO.map(p => [p.x1, p.x2]), ML = M.bestOf(MX, 2, [1, 2, 3]);
  const G3 = M.bestOf(XY.map(([a, b]) => [a * 1000, b]), 3, SEEDS);
  const moon = () => plot({x: [-1.3, 2.3], y: [-.8, 1.3], w: 330, h: 220, max: 380, label: 'Deux demi-lunes coupées par k-means'}, (X, Y) => MO.map((p, i) => dot(X(p.x1), Y(p.x2), COL[ML.lab[i]], 5)).join(''));

  /* Quatre vignettes de l'algorithme, sur les animaux. */
  const RUN = (() => { let C = [[3, 7], [4, 6.5], [12, 1]].map(c => c.slice()); const l1 = M.assign(XY, C), C2 = M.recenter(XY, l1, C); let c = C2, l = l1; for (let i = 0; i < 40; i++) { l = M.assign(XY, c); c = M.recenter(XY, l, c); } return [{C}, {C, lab: l1}, {C: C2, lab: l1}, {C: c, lab: l}]; })();
  const vig = (o, t) => `<figure style="margin:0;text-align:center">${zoo(Object.assign({small: true}, o))}<figcaption style="font-size:14px;font-weight:700;color:${INK}">${t}</figcaption></figure>`;

  const KM = {title: 'k-means : regrouper sans étiquettes', minutes: 28, question: 'Plus d’étiquettes : peut-on encore trouver des groupes ?', steps: [
    slide('Supervisé, non supervisé', () => cols(zoo({heads: true}) + cap('<b>CM 1 à 7</b> : on connaît l’espèce \\(y\\), on apprend à la prédire'), zoo() + cap('<b>Aujourd’hui</b> : seulement les mesures \\(x\\), rien à prédire')) +
      `<div style="max-width:760px;margin:18px auto 0">${block('Apprentissage non supervisé', 'Trouver une <b>structure</b> dans les données : des <b>groupes</b> (k-means) ou des <b>axes</b> qui les résument (ACP).', 'keep')}</div>`,
      'Les mêmes 37 animaux. À droite, combien de groupes voyez-vous ?'),
    slide('Intuition de l’algorithme k-means', () => cols(zoo({lab: bestK(3).lab, C: bestK(3).C, zones: true}), block('Idée', ul(['Regrouper des données <b>similaires</b> en un nombre fixé \\(k\\) de groupes : les <b>clusters</b>.', 'Chaque cluster est représenté par son centre : le <b>centroïde</b> (✕).', 'Chaque point va au centroïde le <b>plus proche</b>.'])) +
      block('Supposé connu', 'Le nombre de clusters \\(k\\) est choisi <b>à l’avance</b>. Ici, \\(k=3.\\)', 'keep'), 1.1, 1)),
    slide('Principe fondamental : la WCSS', () => block('', '\\[\\min_{C_1,\\dots,C_k}\\ \\sum_{i=1}^{k}\\ \\sum_{x\\in C_i}\\|x-\\mu_i\\|^2\\]<p style="text-align:center;margin:0"><i>Within-Cluster Sum of Squares</i>, ou <b>inertie</b> : la somme des distances au carré entre chaque point et son centroïde.</p>') +
      cols(four({C: BADC.C, lab: BADC.lab, squares: true, max: 330}) + cap(`mauvais groupes : WCSS = <b style="color:${ORANGE}">${fr(BADC.w)}</b>`), four({C: ENDC.C, lab: ENDC.lab, squares: true, max: 330}) + cap(`bons groupes : WCSS = <b style="color:${TEAL}">${fr(ENDC.w)}</b>`)),
      'La WCSS est l’aire totale des carrés. Moins d’aire : des groupes plus serrés.'),
    slide('Étapes de l’algorithme k-means', () => cols(block('Algorithme', ol(['Choisir le nombre de clusters \\(k\\).', 'Initialiser les \\(k\\) centroïdes (souvent au hasard).', '<b>Affecter</b> chaque point au centroïde le plus proche.', '<b>Recalculer</b> chaque centroïde : la moyenne de son cluster.', 'Répéter 3 et 4 jusqu’à la <b>convergence</b>.'])) + block('', 'Affecter et recalculer ne peuvent que faire <b>baisser</b> la WCSS : l’algorithme s’arrête toujours.', 'keep'),
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">${vig(RUN[0], '2. Initialiser')}${vig(RUN[1], '3. Affecter')}${vig(RUN[2], '4. Recalculer')}${vig(RUN[3], '5. Convergence')}</div>`, 1, 1.2)),
    slide('Pas à pas : k-means sur les animaux', () => story('kmeans', '1')),
    live('Exemple : k-means à la main', 'Quatre points, k = 2. Avancez d’une étape à la fois ; calculez avant de regarder.', {label: 'Étape', values: HAND.map((_, i) => i), value: 0, format: i => `${i} / ${HAND.length - 1}`},
      (i, q) => { const s = HAND[i]; q('[data-fig]').innerHTML = four(s); q('[data-read]').innerHTML = handRead(s, i); }, {minh: 330}),
    quiz('Ce que fait une étape', () => cols(four({C: BADC.C, lab: BADC.lab, max: 330}), block('On vient de recalculer', `\\(\\mu_1=${pt(BADC.C[0])}\\), \\(\\mu_2\\approx${pt(BADC.C[1])}\\).<br>\\(B\\) était dans le groupe 2.`, 'keep'), .9, 1),
      'À l’affectation suivante, où va le point <b>B</b> ?', [
        {text: 'Il reste dans le groupe 2 : il y était déjà', why: 'Une affectation n’a pas de mémoire : on recompare les distances à chaque fois.'},
        {text: 'Il est retiré : il est trop loin des deux', why: 'k-means affecte toujours tous les points, même les plus éloignés.'},
        {text: 'Il passe au groupe 1 : \\(\\mu_1\\) est maintenant plus proche', right: true, why: 'Oui : distance 1 à \\(\\mu_1\\) contre environ 2,36 à \\(\\mu_2\\). Le centroïde 2 est parti vers C et D, et B a changé de groupe.'}]),
    slide('Un mauvais départ', () => story('kmeans', '2')),
    slide('Mieux initialiser : k-means++', () => cols(ppFig() + cap('plus le disque est grand, plus le point a de chances d’être tiré'), block('Principe', ol(['Tirer le premier centroïde <b>au hasard</b>.', 'Tirer le suivant avec une probabilité proportionnelle à \\(D(x)^2\\), le carré de la distance au centroïde <b>déjà choisi le plus proche</b>.', 'Recommencer jusqu’à \\(k\\) centroïdes, puis lancer l’algorithme.'])) +
      table(['', ...NAME], [['\\(D(x)^2\\)', ...PP.map(v => fr(v))], ['probabilité', ...PP.map(v => fx(v / PPS, 2))]]) + `<p style="margin:12px 0 0">Les centroïdes de départ sont <b>dispersés</b>. Cela reste un tirage : on garde aussi le meilleur de plusieurs départs.</p>`, .9, 1.1),
      'Le premier centroïde est A. Qui sera le deuxième ?'),
    slide('Choisir k : la méthode du coude', () => story('kmeans', '3')),
    live('Une autre mesure : la silhouette', 'Pour chaque point : est-il bien dans son groupe, ou presque dans celui d’à côté ?', {label: 'k', values: [2, 3, 4, 5, 6, 7], value: 3, format: String},
      (k, q) => {
        const b = bestK(k), top = [2, 3, 4, 5, 6, 7].reduce((a, c) => (SIL(c) > SIL(a) ? c : a), 2);
        q('[data-fig]').innerHTML = zoo({lab: b.lab, C: b.C, box: {h: 270}});
        q('[data-read]').innerHTML = block('', '\\[s(x)=\\frac{b-a}{\\max(a,b)}\\in[-1,1]\\]<div>\\(a\\) : distance moyenne aux points de <b>son</b> groupe<br>\\(b\\) : distance moyenne au groupe <b>voisin</b> le plus proche</div>') +
          `<div style="display:flex;align-items:flex-end;gap:8px;height:104px;justify-content:center">${[2, 3, 4, 5, 6, 7].map(c => `<div style="text-align:center;font-size:13px;width:44px"><b>${fx(SIL(c), 2)}</b><div style="height:${Math.round(SIL(c) * 90)}px;background:${c === k ? TEAL : '#cfe4e0'};border-radius:4px 4px 0 0"></div>k = ${c}</div>`).join('')}</div>` +
          `<p style="margin:10px 0 0">${k === top ? `<b>La plus haute, de peu.</b> Le coude indiquait plutôt k = 3 : ces indices guident le choix, ils ne prouvent rien.` : 'Proche de 1 : groupes nets. Proche de 0 : point à la frontière. Négatif : sans doute mal placé.'}</p>`;
      }),
    slide('Un cluster n’est pas une classe', () => story('kmeans', '4')),
    slide('Deux pièges : les unités et les formes', () => cols(zoo({lab: G3.lab, box: {w: 330, h: 220, max: 380}}) + block('Poids en grammes', 'Le poids écrase le pelage : les groupes deviennent des <b>tranches</b> verticales. <b>Standardiser</b> d’abord.', 'warn'),
      moon() + block('Des groupes pas ronds', 'k-means coupe les demi-lunes par une <b>droite</b>. Il cherche des groupes compacts et ronds.', 'warn'))),
    slide('k-means : code', () => `<div style="max-width:760px;margin:0 auto">${code(`from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

Z = StandardScaler().fit_transform(X)        # mêmes unités

for k in range(2, 8):                        # coude et silhouette
    km = KMeans(n_clusters=k, init='k-means++',
                n_init=10, random_state=0).fit(Z)
    print(k, km.inertia_, silhouette_score(Z, km.labels_))

km = KMeans(n_clusters=3, n_init=10, random_state=0).fit(Z)
km.labels_            # le groupe de chaque animal
km.cluster_centers_   # les centroïdes (standardisés)`)}</div>`, 'n_init=10 : dix départs, on garde la plus petite WCSS.')
  ]};

  /* =====================================================================
     2. ACP
     ===================================================================== */
  /* Exemple à la main : Σ = (5 2 ; 2 2), λ = 6 et 1, axes (2,1)/√5 et (−1,2)/√5 (le TD 10 utilise une autre matrice).
     Le nuage dessiné a exactement cette covariance (diviseur n). */
  const SG = [[5, 2], [2, 2]], R5 = Math.sqrt(5), U1 = [2 / R5, 1 / R5], U2 = [-1 / R5, 2 / R5], PT = [3, 1];
  const CLOUD = (seed => {
    const r = F.rng(seed), n = 60, g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    let a = Array.from({length: n}, g), b = Array.from({length: n}, g); const m = v => v.reduce((s, x) => s + x, 0) / n, c = (u, v) => m(u.map((x, i) => x * v[i]));
    a = a.map((x => y => y - x)(m(a))); b = b.map((x => y => y - x)(m(b)));
    const sa = Math.sqrt(c(a, a)); a = a.map(x => x / sa); const k = c(a, b); b = b.map((x, i) => x - k * a[i]); const sb = Math.sqrt(c(b, b)); b = b.map(x => x / sb);
    return a.map((x, i) => [Math.sqrt(6) * x * U1[0] + b[i] * U2[0], Math.sqrt(6) * x * U1[1] + b[i] * U2[1]]);
  })(83);
  const varAt = d => { const t = d * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); return SG[0][0] * c * c + 2 * SG[0][1] * c * s + SG[1][1] * s * s; }, DEG = Math.atan2(1, 2) * 180 / Math.PI;
  /* o : ang (axe projeté), proj, axes, l1, point, hide */
  function cloud(o = {}) {
    return plot({x: [-7, 7], y: [-5, 5], w: 420, h: 300, max: o.max || 480, label: 'Nuage de points centré et ses axes principaux'}, (X, Y) => {
      let g = line(X(-7), Y(0), X(7), Y(0), '#dfe4ea', 1) + line(X(0), Y(-5), X(0), Y(5), '#dfe4ea', 1);
      if (o.ang != null) { const t = o.ang * Math.PI / 180, u = [Math.cos(t), Math.sin(t)]; g += line(X(-9 * u[0]), Y(-9 * u[1]), X(9 * u[0]), Y(9 * u[1]), TEAL, 2.2);
        CLOUD.forEach(([x, y]) => { const k = x * u[0] + y * u[1]; g += line(X(x), Y(y), X(k * u[0]), Y(k * u[1]), '#cfd6de', 1) + `<circle cx="${X(k * u[0]).toFixed(1)}" cy="${Y(k * u[1]).toFixed(1)}" r="3.4" fill="${TEAL}"/>`; }); }
      CLOUD.forEach(([x, y]) => { g += `<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="4.5" fill="#8b95a3" fill-opacity="${o.ang != null || o.point ? .45 : .85}"/>`; });
      if (o.axes) g += arrow(X(0), Y(0), X(2 * Math.sqrt(6) * U1[0]), Y(2 * Math.sqrt(6) * U1[1]), TEAL, 4) + txt(X(5.2), Y(2.9), 'axe 1', TEAL, 15) + arrow(X(0), Y(0), X(2 * U2[0]), Y(2 * U2[1]), ORANGE, 4) + txt(X(-1.5), Y(2.25), 'axe 2', ORANGE, 15);
      if (o.point) { const z = PT[0] * U1[0] + PT[1] * U1[1]; g += line(X(PT[0]), Y(PT[1]), X(z * U1[0]), Y(z * U1[1]), INK, 1.8, '4 4') + dot(X(PT[0]), Y(PT[1]), INK, 7) + dot(X(z * U1[0]), Y(z * U1[1]), TEAL, 7) + txt(X(PT[0]) + 12, Y(PT[1]) + 18, 'x = (3 ; 1)', INK, 14, 'start') + txt(X(z * U1[0]) - 8, Y(z * U1[1]) - 12, 'z', TEAL, 16); }
      return g;
    });
  }
  const varCurve = () => plot({x: [-90, 90], y: [0, 7], w: 420, h: 240, xl: 'angle de la direction w (degrés)', yl: 'variance de l’ombre', xt: [-90, -45, 0, 45, 90], yt: [0, 2, 4, 6], label: 'Variance projetée selon la direction'}, (X, Y) => {
    let d = ''; for (let a = -90; a <= 90; a += 2) d += (d ? 'L' : 'M') + X(a).toFixed(1) + ' ' + Y(varAt(a)).toFixed(1);
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.5"/>` + line(X(DEG), Y(0), X(DEG), Y(6), TEAL, 2, '5 4') + dot(X(DEG), Y(6), TEAL, 8) + txt(X(DEG), Y(6) - 12, 'λ₁ = 6', TEAL, 15) + line(X(DEG - 90), Y(0), X(DEG - 90), Y(1), ORANGE, 2, '5 4') + dot(X(DEG - 90), Y(1), ORANGE, 8) + txt(X(DEG - 90), Y(1) - 14, 'λ₂ = 1', ORANGE, 15);
  });

  const STEPS_ACP = [
    ['La forme du nuage', {}, 'Le nuage est centré. Sa matrice de covariance :\\[\\Sigma=\\begin{pmatrix}5&2\\\\2&2\\end{pmatrix}\\]Variance totale : \\(5+2=7\\).'],
    ['Les valeurs propres', {}, '\\[\\det(\\Sigma-\\lambda I)=(5-\\lambda)(2-\\lambda)-4=0\\]\\[\\lambda^2-7\\lambda+6=0\\ \\Rightarrow\\ \\lambda_1=6,\\ \\ \\lambda_2=1\\]'],
    ['Les vecteurs propres', {axes: true}, '\\[\\Sigma w=6w\\ \\Rightarrow\\ -w_x+2w_y=0\\ \\Rightarrow\\ w_1=\\frac1{\\sqrt5}\\begin{pmatrix}2\\\\1\\end{pmatrix}\\]Le second axe est perpendiculaire : \\(w_2=\\frac1{\\sqrt5}\\begin{pmatrix}-1\\\\2\\end{pmatrix}\\).'],
    ['La variance expliquée', {axes: true, ang: DEG}, '\\[\\frac{\\lambda_1}{\\lambda_1+\\lambda_2}=\\frac67\\approx86\\,\\%\\]Un seul axe garde 86 % de la variance.'],
    ['La projection', {ang: DEG, point: true}, 'Le point \\(x=(3\\,;\\,1)\\) devient <b>un seul nombre</b> :\\[z=w_1^\\top x=\\frac{2\\cdot3+1\\cdot1}{\\sqrt5}=\\frac7{\\sqrt5}\\approx3{,}13\\]']];

  /* Unités : ACP des animaux en kg, en grammes, standardisés. */
  const PCA2 = pts => { const n = pts.length, m = [0, 1].map(j => pts.reduce((s, p) => s + p[j], 0) / n); let a = 0, b = 0, c = 0; pts.forEach(p => { const u = p[0] - m[0], v = p[1] - m[1]; a += u * u; b += u * v; c += v * v; }); a /= n; b /= n; c /= n; const d = Math.sqrt(((a - c) / 2) ** 2 + b * b), l1 = (a + c) / 2 + d, t = .5 * Math.atan2(2 * b, a - c); return {share: l1 / (a + c), u: [Math.cos(t), Math.sin(t)], v: [a, c]}; };
  const DOGCAT = C6.train.map(a => [a.x1, a.x2]), zs = pts => { const n = pts.length, m = [0, 1].map(j => pts.reduce((s, p) => s + p[j], 0) / n), sd = [0, 1].map(j => Math.sqrt(pts.reduce((s, p) => s + (p[j] - m[j]) ** 2, 0) / n)); return pts.map(p => [(p[0] - m[0]) / sd[0], (p[1] - m[1]) / sd[1]]); };
  const UNIT = {kg: PCA2(DOGCAT), g: PCA2(DOGCAT.map(([a, b]) => [a * 1000, b])), z: PCA2(zs(DOGCAT))};
  const weights = u => ['poids', 'pelage'].map((n, j) => `<div style="display:flex;align-items:center;gap:10px;margin:4px 0"><span style="width:58px">${n}</span><span style="flex:1;height:14px;background:#eef1f5;border-radius:7px;overflow:hidden"><i style="display:block;height:100%;width:${(Math.abs(u[j]) * 100).toFixed(1)}%;background:${j ? '#e07b39' : BLUE}"></i></span><b style="width:52px;text-align:right">${fr(Math.abs(u[j]), 2)}</b></div>`).join('');
  const unitCard = (t, r, note, kind) => `<div style="flex:1 1 260px;max-width:330px">${block(t, `Poids de chaque variable dans l’axe 1 :${weights(r.u)}<p style="margin:8px 0 0">${note}</p>`, kind)}</div>`;

  /* Iris. */
  const VAR4 = ['long. sépale', 'larg. sépale', 'long. pétale', 'larg. pétale'], SPC = ['setosa', 'versicolor', 'virginica'], SCOL = [TEAL, '#e07b39', PURPLE];
  const heat = () => `<table style="margin:0 auto;border-collapse:separate;border-spacing:3px;font-size:clamp(13px,3.4vw,15px)"><tr><td></td>${VAR4.map(v => `<th style="padding:4px 6px;font-weight:600;max-width:74px">${v}</th>`).join('')}</tr>${IR.corr.map((r, i) => `<tr><th style="text-align:right;padding-right:8px;font-weight:600">${VAR4[i]}</th>${r.map((v, j) => `<td style="width:74px;height:46px;text-align:center;font-weight:700;border-radius:6px;background:${v > 0 ? `rgba(15,118,110,${(Math.abs(v) * .75).toFixed(2)})` : `rgba(194,65,12,${(Math.abs(v) * .75).toFixed(2)})`};color:${Math.abs(v) > .6 ? '#fff' : INK}">${fr(v)}</td>`).join('')}</tr>`).join('')}</table>`;
  const CUM = IR.ratio.map((_, i) => IR.ratio.slice(0, i + 1).reduce((a, b) => a + b, 0));
  const scree = k => plot({x: [.4, 4.6], y: [0, 105], w: 420, h: 280, xl: 'composante', yl: '% de la variance', xt: [1, 2, 3, 4], yt: [0, 25, 50, 75, 100], label: 'Variance expliquée par composante'}, (X, Y) =>
    IR.ratio.map((v, i) => `<rect x="${X(i + 1) - 26}" y="${Y(100 * v).toFixed(1)}" width="52" height="${(Y(0) - Y(100 * v)).toFixed(1)}" rx="3" fill="${i < k ? TEAL : '#cfd8e0'}"/>` + (100 * v > 8 ? '' : txt(X(i + 1), Y(100 * v) - 6, fr(100 * v, 1), GREY, 12)) + (100 * v > 8 ? txt(X(i + 1), Y(100 * v / 2) + 5, fr(100 * v, 0) + ' %', i < k ? '#fff' : INK, 14) : '')).join('') +
    `<polyline points="${CUM.map((v, i) => `${X(i + 1)},${Y(100 * v).toFixed(1)}`).join(' ')}" fill="none" stroke="${AMBER}" stroke-width="2.5"/>` + CUM.map((v, i) => dot(X(i + 1), Y(100 * v), AMBER, i === k - 1 ? 8 : 5)).join('') + txt(X(3.55), Y(88), 'cumul', AMBER, 13));
  function irisMap(sp) {
    return plot({x: [-3.4, 3.6], y: [-3, 3], w: 420, h: 330, xl: `axe 1 (${pct(IR.ratio[0])})`, yl: `axe 2 (${pct(IR.ratio[1])})`, label: '150 iris sur les deux premiers axes', max: 520}, (X, Y) =>
      line(X(-4), Y(0), X(4), Y(0), '#e3e8ee', 1) + line(X(0), Y(-3), X(0), Y(3), '#e3e8ee', 1) + IR.pts.map(([a, b, c]) => `<circle cx="${X(a).toFixed(1)}" cy="${Y(b).toFixed(1)}" r="4.6" fill="${sp ? SCOL[c] : '#8b95a3'}" fill-opacity=".8" stroke="#fff"/>`).join(''));
  }
  const irisSlide = {title: 'Quatre mesures, une carte', free: true, prompt: 'Chaque point est une fleur : 4 nombres résumés par 2. Combien de groupes voyez-vous ?', render(ctx) {
    ctx.visual.innerHTML = `<div class="cm6-body"><div style="display:flex;flex-wrap:wrap;gap:26px;align-items:center;justify-content:center"><div data-fig style="flex:1.2 1 360px;max-width:540px"></div><div style="flex:1 1 300px;max-width:420px">${block('Lire la carte', ul([`Elle garde <b>${pct(CUM[1])}</b> de la variance.`, 'Deux fleurs proches ont des mesures proches.', 'Les espèces n’ont <b>pas</b> servi à la construire.']))}<button type="button" class="lab-btn" data-b>Révéler les espèces</button><p data-read style="min-height:52px;margin:12px 0 0;font-size:clamp(15px,3.6vw,17px)"></p></div></div></div>`;
    let on = false; const q = k => ctx.visual.querySelector(k), draw = () => { q('[data-fig]').innerHTML = irisMap(on); q('[data-b]').textContent = on ? 'Masquer les espèces' : 'Révéler les espèces'; q('[data-read]').innerHTML = on ? SPC.map((s, i) => `<b style="color:${SCOL[i]}">● ${s}</b>`).join('  ') + '<br>Setosa est à part ; les deux autres se touchent.' : ''; };
    q('[data-b]').addEventListener('click', () => { on = !on; draw(); }); draw(); centerLight(ctx.visual);
  }};

  /* Les dimensions des matrices, dessinées. */
  const shapes = () => {
    const box = (x, y, w, h, n, d, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-width="2"/>${txt(x + w / 2, y + h / 2 + 6, n, c, 18)}${txt(x + w / 2, y + h + 17, d, GREY, 12.5, 'middle', 400)}`;
    return `<svg viewBox="0 0 420 200" style="width:100%;max-width:470px;display:block;margin:0 auto" role="img" aria-label="Z de taille n par p, multipliée par W de taille p par k, donne une matrice n par k">${box(20, 20, 110, 150, 'Z', 'n × p', BLUE)}${txt(152, 100, '×', INK, 24)}${box(176, 45, 52, 100, 'Wₖ', 'p × k', AMBER)}${txt(254, 100, '=', INK, 24)}${box(284, 20, 52, 150, 'Zₖ', 'n × k', TEAL)}</svg>`;
  };

  const ACP = {title: 'ACP : résumer en gardant l’essentiel', minutes: 24, question: 'Des dizaines de variables : comment les voir ?', steps: [
    slide('Pourquoi réduire la dimension ?', () => story('digits', '0,1')),
    slide('ACP : analyse en composantes principales', () => cols(cloud({axes: true}), block('Objectif', ul(['Méthode <b>non supervisée</b>, pour des données <b>quantitatives</b>.', '<b>Réduire la dimension</b> en gardant le plus de <b>variance</b> possible.'])) +
      block('Idée clé', 'L’ACP fait <b>tourner les axes</b> : le premier suit la direction où le nuage est le plus étalé, le second lui est perpendiculaire.', 'keep'), 1.1, 1)),
    slide('Pas à pas : l’ACP sur les animaux', () => story('pca', '1,2,3,4', 545)),
    slide('Principe fondamental', () => cols(block('La meilleure direction', '\\[w_1=\\arg\\max_{\\|w\\|=1}\\ \\operatorname{Var}(Xw)=\\arg\\max_{\\|w\\|=1}\\ w^\\top\\Sigma\\,w\\]') + block('Résultat clé', 'Les axes principaux sont les <b>vecteurs propres</b> de la matrice de covariance :\\[\\Sigma\\,w_i=\\lambda_i\\,w_i\\]\\(\\lambda_i\\) est la <b>variance</b> des données sur l’axe \\(i\\).', 'keep'),
      varCurve() + cap('la variance de l’ombre quand on fait tourner la direction : le sommet est l’axe 1'), 1, 1.1)),
    slide('Algorithme de l’ACP', () => cols(block('Algorithme', ol(['<b>Standardiser</b> : \\(z_{ij}=(x_{ij}-\\mu_j)/\\sigma_j\\)', '<b>Covariance</b> : \\(\\Sigma=\\frac1{n-1}Z^\\top Z\\)', '<b>Vecteurs propres</b> : \\(\\Sigma w_i=\\lambda_iw_i\\)', '<b>Sélection</b> : garder les \\(k\\) plus grandes \\(\\lambda_i\\)', '<b>Projection</b> : \\(Z_k=Z\\,W_k\\)'])),
      shapes() + cap('les colonnes de \\(W_k\\) sont \\(w_1,\\dots,w_k\\)') + cap('\\(p\\) variables deviennent \\(k\\) composantes ; les \\(n\\) lignes restent'), 1.1, 1), 'Diviser par n − 1 ou par n change les λ, pas les axes ni les pourcentages.'),
    live('Exemple : l’ACP à la main', 'Deux variables, un axe à trouver. Avancez pas à pas.', {label: 'Étape', values: [0, 1, 2, 3, 4], value: 0, format: i => `${i + 1} / 5`},
      (i, q) => { const [t, o, h] = STEPS_ACP[i]; q('[data-fig]').innerHTML = cloud(o); q('[data-read]').innerHTML = block(`${i + 1}. ${t}`, h, i > 2 ? 'keep' : 'def'); }, {minh: 220}),
    quiz('Lire les valeurs propres', () => block('Une ACP sur 4 variables', '\\[\\begin{array}{ll}\\lambda_1=5&\\quad\\lambda_2=3\\\\[4pt]\\lambda_3=1{,}5&\\quad\\lambda_4=0{,}5\\end{array}\\]', 'keep'),
      'Quelle part de la variance gardent les <b>deux premiers</b> axes ?', [
        {text: '30 %', why: 'C’est la part du deuxième axe seul : \\(3/10\\). Ajoutez le premier.'},
        {text: '80 %', right: true, why: 'Oui : \\(\\dfrac{5+3}{5+3+1{,}5+0{,}5}=\\dfrac8{10}=80\\,\\%\\).'},
        {text: '50 %', why: 'Deux axes sur quatre, mais ils ne pèsent pas pareil : chacun compte pour sa valeur propre.'}]),
    slide('Standardiser d’abord', () => `<div style="display:flex;flex-wrap:wrap;gap:20px;justify-content:center">${unitCard('Poids en kg', UNIT.kg, `L’axe 1 garde <b>${pct(UNIT.kg.share)}</b> de la variance.`, 'def')}${unitCard('Poids en grammes', UNIT.g, 'L’axe 1 <b>est</b> le poids. Le pelage a disparu.', 'warn')}${unitCard('Standardisé', UNIT.z, `Les deux variables comptent autant. L’axe 1 garde <b>${pct(UNIT.z.share)}</b>.`, 'keep')}</div>` +
      `<p style="text-align:center;margin:8px 0 0;font-size:clamp(16px,4vw,19px)">La standardisation est <b>indispensable</b> quand les variables n’ont pas la même unité.</p>`, 'Les mêmes chats et chiens, dans trois unités.'),
    slide('Exemple : les iris', () => cols(block('Données', '\\[X\\in\\mathbb R^{150\\times4}\\]150 fleurs, 4 mesures : longueur et largeur du <b>sépale</b> et du <b>pétale</b>.') + block('Corrélations élevées = redondance', `Longueur et largeur du pétale : <b>${fr(IR.corr[2][3])}</b>. Elles disent presque la même chose : l’ACP va les <b>fusionner</b> dans un seul axe.`, 'keep'),
      heat() + cap('matrice de covariance des variables standardisées'), 1, 1.2)),
    live('Variance expliquée : combien d’axes garder ?', 'Augmentez le nombre d’axes. À partir de quand cela n’apporte presque plus rien ?', {label: 'Axes gardés', values: [1, 2, 3, 4], value: 1, format: String},
      (k, q) => { q('[data-fig]').innerHTML = scree(k); q('[data-read]').innerHTML = `<div style="font-size:15px;color:${GREY}">Variance gardée</div><div style="font-size:clamp(30px,7vw,44px);font-weight:800;color:${TEAL}">${fr(100 * CUM[k - 1], 1)} %</div><p style="margin:6px 0 14px">${['Un seul axe résume déjà près des trois quarts des données.', '<b>Deux axes suffisent</b> : 4 variables deviennent 2, presque sans perte.', 'Le troisième axe ajoute moins de 4 points.', 'Tous les axes : 100 %, mais aucune réduction.'][k - 1]}</p>` + block('Choisir k', ul(['pour <b>voir</b> : 2 (ou 3) axes ;', 'pour <b>compresser</b> : cumul de 90 ou 95 % ;', 'avant un <b>modèle</b> : par validation croisée.'])); }),
    irisSlide,
    slide('Ce que la carte ne montre pas', () => story('digits', '4,5,6,7')),
    slide('ACP : code', () => `<div style="max-width:760px;margin:0 auto">${code(`from sklearn.datasets import load_iris
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA

X, y = load_iris(return_X_y=True)            # y ne sert pas

acp = make_pipeline(StandardScaler(), PCA(n_components=2))
Z = acp.fit_transform(X)                     # (150, 4) -> (150, 2)

r = acp[-1].explained_variance_ratio_
print(r)          # [0.7296 0.2285]
print(r.sum())    # 0.958

PCA(n_components=0.95)   # ou : assez d'axes pour garder 95 %`)}</div>`, 'Lisez toujours la variance expliquée avant de commenter la carte.')
  ]};

  /* =====================================================================
     5. Synthèse : la séance, puis le cours.
     ===================================================================== */
  const ROAD = [['1', 'Régression', 'une droite, une perte'], ['2', 'Régression multiple', 'plusieurs variables'], ['3', 'Généralisation', 'validation croisée, Ridge'], ['4', 'Logistique', 'une probabilité'], ['5', 'k-NN, arbres', 'sans droite'], ['6', 'Forêts, boosting', 'plusieurs modèles'], ['7', 'SVM, ROC, F1', 'la marge, l’évaluation'], ['8', 'k-means, ACP', 'sans étiquettes ; métier, calibration']];
  function road() {
    const W = 900, x = i => 70 + (i % 4) * 253, y = i => 62 + Math.floor(i / 4) * 150;
    let g = `<path d="M${x(0)} ${y(0)}H${x(3)}q70 0 70 75t-70 75H${x(0)}" fill="none" stroke="#cfe4e0" stroke-width="12" stroke-linecap="round"/>`;
    ROAD.forEach(([n, t, s], i) => { const cx = i < 4 ? x(i) : x(7 - i), cy = y(i), on = i === 7; g += `<circle cx="${cx}" cy="${cy}" r="24" fill="${on ? TEAL : '#fff'}" stroke="${TEAL}" stroke-width="3"/>${txt(cx, cy + 7, n, on ? '#fff' : TEAL, 20)}${txt(cx, cy + 46, t, INK, 16)}${txt(cx, cy + 65, s, GREY, 13, 'middle', 400)}`; });
    return `<svg viewBox="-60 20 ${W + 90} 270" style="width:100%;max-width:1000px;display:block;margin:0 auto" role="img" aria-label="Les huit cours, du premier au dernier">${g}</svg>`;
  }
  const SYN = {title: 'Synthèse', minutes: 5, question: 'Ce qu’il faut retenir de la séance et du cours.', steps: [
    slide('k-means et ACP côte à côte', () => table(['', 'k-means', 'ACP'], [['Question', 'Quels points vont <b>ensemble</b> ?', 'Quels axes <b>résument</b> les données ?'], ['On obtient', 'un numéro de groupe par ligne', 'quelques nouvelles variables'], ['Critère', '<b>minimiser</b> la WCSS', '<b>maximiser</b> la variance'], ['À choisir', '\\(k\\) groupes : coude, silhouette', '\\(k\\) axes : variance expliquée'], ['Avant', 'standardiser', 'standardiser'], ['Piège', 'départ, groupes pas ronds', 'étalé ne veut pas dire important']], true)),
    slide('Résumé', () => `<div style="max-width:840px;margin:0 auto">` + block('Sans étiquettes', ul(['<b>k-means</b> : affecter, recalculer, répéter ; plusieurs départs (k-means++).', '<b>ACP</b> : les vecteurs propres de \\(\\Sigma\\) ; \\(\\lambda_i\\) est la variance gardée par l’axe \\(i\\).'])) +
      block('Évaluer pour décider', ul(['<b>Matrice de gain</b> : elle chiffre chaque erreur et fixe le seuil.', '<b>Hors ligne puis en ligne</b> : le test A/B mesure l’effet réel.', '<b>Calibration</b> : annoncé 70 %, arrivé 7 fois sur 10 ; fiabilité, ECE, Brier.']), 'keep') +
      block('Attention', 'Un groupe n’est pas une classe, une carte n’est pas toutes les données, et un bon score n’est pas encore une bonne décision.', 'warn') + `</div>`),
    slide('Le cours en huit étapes', () => road() + `<p style="text-align:center;font-size:clamp(16px,4vw,19px);margin:14px 0 0">À chaque fois la même démarche : <b>un modèle, un critère, un réglage, une évaluation honnête.</b></p>`)
  ]};

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 08 nonsup', title: 'k-means et ACP', home: './#cm08', chapters: [KM, ACP, SYN]}));
  window.CM08NonSup = {HAND, PP, PPS, silPts, SIL, bestK, G3, CLOUD, UNIT, varAt, DEG, ML};
})();
