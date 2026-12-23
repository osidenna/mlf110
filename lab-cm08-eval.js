/* MLF110 · CM 8 — « Métriques métier » et « Calibration des probabilités », d'après les cours de l'enseignante :
   lecture3-4 (Choisir la métrique, évaluation hors ligne / en ligne, FP vs FN), lecture5-6 = l5.tex (matrice de gain, exemple crédit)
   et l7.tex (calibration : diagramme de fiabilité, ECE, Brier, log-loss, Platt / isotonique / température).
   Figures redessinées ; nombres calculés par lab-cm08-eval-data.js et vérifiés par scripts/check-cm08.cjs. */
(function () {
  'use strict';
  const L = window.Lab, E = window.CM08Eval;
  const TEAL = '#0f766e', AMBER = '#b45309', ORANGE = '#c2410c', GREY = '#6b6f7a', INK = '#1d2433', BLUE = '#2f62a3', GREEN = '#15803d';

  /* ---------- Blocs et mise en page (comme CM 7). ---------- */
  const HEAD = {def: TEAL, warn: ORANGE, keep: AMBER};
  const BODY = {def: '#eef7f5', warn: '#fdf1ea', keep: '#fdf6e9'};
  const block = (title, html, kind = 'def') => `<div style="border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.12);margin:0 0 16px;font-size:clamp(15px,3.8vw,18px);line-height:1.65">` +
    (title ? `<div style="background:${HEAD[kind]};color:#fff;font-weight:700;padding:7px 16px">${title}</div>` : '') +
    `<div style="background:${BODY[kind]};padding:12px 16px">${html}</div></div>`;
  const ul = items => `<ul style="margin:0;padding-left:1.2em;line-height:1.75">${items.map(t => `<li>${t}</li>`).join('')}</ul>`;
  const ol = items => `<ol style="margin:0;padding-left:1.4em;line-height:1.85">${items.map(t => `<li>${t}</li>`).join('')}</ol>`;
  const big = html => `<div style="font-size:clamp(16px,4vw,19px);line-height:1.75">${html}</div>`;
  const cols = (a, b, wa = 1, wb = 1) => `<div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:center"><div style="flex:${wa} 1 320px;min-width:0">${a}</div><div style="flex:${wb} 1 320px;min-width:0">${b}</div></div>`;
  const table = (head, rows, left = false) => `<div style="overflow-x:auto;max-width:100%"><table class="lab-bigtable" style="margin:0 auto;border-collapse:collapse;font-size:clamp(14px,3.8vw,17px)"><thead><tr>${head.map(h => `<th style="padding:6px 16px;border-bottom:2px solid ${INK};border-top:2px solid ${INK}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr>${r.map((c, j) => `<td style="padding:5px 16px;text-align:${left && j === 0 ? 'left' : 'center'};${i === rows.length - 1 ? `border-bottom:2px solid ${INK}` : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const code = s => `<pre style="margin:0;font-size:clamp(12px,3.2vw,15px);line-height:1.5;background:#f6f8fa;border-radius:10px;padding:12px 16px;overflow-x:auto">${s}</pre>`;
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
  const fr = (v, d = 2) => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: 0, maximumFractionDigits: d});
  const fx = (v, d) => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});
  const eur = v => (v < 0 ? '−' : '') + Math.abs(Math.round(v)).toLocaleString('fr-FR') + ' €';
  const pct = v => Math.round(v * 100) + ' %', pct1 = v => fx(v * 100, 1) + ' %';

  /* =====================================================================
     Partie A : métriques métier.
     ===================================================================== */
  const C = E.CREDIT, BEST_ACC = E.best('acc'), BEST_GAIN = E.best('gain');
  const G300 = {TP: 200, FN: -300, FP: -500, TN: 0}, BEST_300 = E.best('gain', G300);
  const pdf = (x, m, s) => Math.exp(-.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));

  /* Deux courbes d'effectifs : bons clients (800) et mauvais (200), seuil d'approbation. */
  function creditSvg(t) {
    const W = 460, H = 236, base = H - 30, top = 36, X = v => 20 + v * 4.2;
    const peak = C.ng * pdf(0, 0, C.s), Y = d => base - d / peak * (base - top);
    const line = (m, n) => { let p = ''; for (let x = 0; x <= 100; x += .5) p += (x ? 'L' : 'M') + X(x).toFixed(1) + ',' + Y(n * pdf(x, m, C.s)).toFixed(1); return p; };
    const area = (m, n) => { let p = `M${X(t)},${base}`; for (let x = t; x <= 100; x += .5) p += `L${X(x).toFixed(1)},${Y(n * pdf(x, m, C.s)).toFixed(1)}`; return p + `L${X(100)},${base}Z`; };
    let g = `<rect x="${X(t)}" y="4" width="${X(100) - X(t)}" height="${base - 4}" fill="#eef7f5"/>`;
    g += `<text x="${(X(t) + X(100)) / 2}" y="22" text-anchor="middle" font-size="13" fill="${TEAL}" font-weight="700">approuvé</text>`;
    if (t > 12) g += `<text x="${(X(0) + X(t)) / 2}" y="22" text-anchor="middle" font-size="13" fill="${GREY}" font-weight="700">refusé</text>`;
    g += `<path d="${area(C.mg, C.ng)}" fill="${TEAL}" fill-opacity=".25"/><path d="${area(C.mb, C.nb)}" fill="${ORANGE}" fill-opacity=".35"/>`;
    g += `<path d="${line(C.mg, C.ng)}" fill="none" stroke="${TEAL}" stroke-width="2.5"/><path d="${line(C.mb, C.nb)}" fill="none" stroke="${ORANGE}" stroke-width="2.5"/>`;
    g += `<line x1="${X(0)}" y1="${base}" x2="${X(100)}" y2="${base}" stroke="${INK}" stroke-width="1.5"/>`;
    [0, 25, 50, 75, 100].forEach(v => { g += `<line x1="${X(v)}" y1="${base}" x2="${X(v)}" y2="${base + 5}" stroke="${INK}"/><text x="${X(v)}" y="${base + 19}" text-anchor="middle" font-size="12" fill="${GREY}">${v}</text>`; });
    g += `<line x1="${X(t)}" y1="8" x2="${X(t)}" y2="${base + 6}" stroke="#d62828" stroke-width="2.5" stroke-dasharray="7 5"/>`;
    g += `<text x="${X(C.mg + 13)}" y="${Y(.75 * C.ng * pdf(0, 0, C.s))}" text-anchor="start" font-size="14" font-weight="700" fill="${TEAL}">800 bons</text>`;
    g += `<text x="${X(16)}" y="${Y(C.nb * pdf(0, 0, C.s)) - 10}" text-anchor="middle" font-size="14" font-weight="700" fill="${ORANGE}">200 mauvais</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:520px;display:block;margin:0 auto" role="img" aria-label="Scores de crédit des bons et des mauvais clients, avec un seuil d'approbation">${g}</svg>`;
  }
  /* Tableau 2 × 2 : effectif × gain unitaire. */
  function gainTable(r, G = C.G) {
    const c = (bg, n, g) => `<td style="padding:8px 12px;text-align:center;border:2px solid #fff;background:${bg};line-height:1.35"><b>${n}</b> × ${g >= 0 ? '+' : '−'}${Math.abs(g)} €</td>`;
    return `<table style="border-collapse:collapse;margin:0 auto;font-size:clamp(14px,3.6vw,16px)"><tr><th></th><th style="padding:4px 10px;color:${TEAL}">bon client</th><th style="padding:4px 10px;color:${ORANGE}">mauvais client</th></tr>
      <tr><th style="padding:4px 8px;text-align:right">approuver</th>${c('#bfe3dc', 'VP ' + r.TP, G.TP)}${c('#f8d7c4', 'FP ' + r.FP, G.FP)}</tr>
      <tr><th style="padding:4px 8px;text-align:right">refuser</th>${c('#fbe9c6', 'FN ' + r.FN, G.FN)}${c('#e6ecf3', 'VN ' + r.TN, G.TN)}</tr></table>`;
  }
  function creditSlide() {
    return {title: 'Le seuil qui rapporte le plus', free: true, prompt: 'La banque approuve si le score ≥ seuil. Cherchez le seuil de la meilleure <b>accuracy</b>, puis celui du meilleur <b>gain</b>. Sont-ils les mêmes ?', render(ctx) {
      ctx.visual.innerHTML = `<div class="cm6-body"><div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div style="flex:1 1 380px;max-width:540px"><div data-fig></div><div data-ctl style="margin-top:8px"></div></div>
        <div style="flex:0 1 340px;font-size:clamp(15px,3.6vw,17px);line-height:1.6"><div data-tab></div><div data-read style="margin-top:10px"></div></div></div></div>`;
      const q = k => ctx.visual.querySelector(k);
      const draw = t => {
        const r = E.credit(t);
        q('[data-fig]').innerHTML = creditSvg(t); q('[data-tab]').innerHTML = gainTable(r);
        const msg = t === BEST_GAIN.t ? `<b style="color:${GREEN}">Meilleur gain.</b> L’accuracy n’est pas la meilleure (${pct1(r.acc)} contre ${pct1(BEST_ACC.acc)} au seuil ${BEST_ACC.t}), mais chaque mauvais client approuvé coûte 500 € : on en approuve moins.`
          : t === BEST_ACC.t ? `<b style="color:${AMBER}">Meilleure accuracy</b>… mais pas le meilleur gain. Essayez un peu plus à droite.`
          : '';
        q('[data-read]').innerHTML = `<div>Accuracy = <b>${pct1(r.acc)}</b></div><div>Gain total = <b style="color:${r.gain >= 0 ? TEAL : ORANGE}">${eur(r.gain)}</b></div><p style="margin:8px 0 0">${msg}</p>`;
      };
      ctx.slider({label: 'Seuil', values: E.CUTS, value: 35, format: v => String(v), onInput: draw, into: q('[data-ctl]')});
      draw(35);
      centerLight(ctx.visual);
    }};
  }

  /* Bulles « faux positif / faux négatif » (fraude bancaire, d'après le cours lecture3-4). */
  /* Petits dessins (pas d'emoji : leur aspect change d'un ordinateur à l'autre). */
  const PERSON = c => `<circle cx="12" cy="7" r="5" fill="${c}"/><path d="M2 26c0-8 4-12 10-12s10 4 10 12z" fill="${c}"/>`;
  const person = c => `<svg viewBox="0 0 24 26" width="34" height="37" aria-hidden="true">${PERSON(c)}</svg>`;
  const bubble = (who, txt, c) => `<div style="flex:1 1 220px;max-width:300px;text-align:center"><div style="background:${c};color:#fff;border-radius:18px;padding:14px 16px;font-weight:700;font-size:clamp(15px,3.8vw,18px);position:relative">${txt}<span style="position:absolute;left:50%;bottom:-12px;margin-left:-10px;border:10px solid transparent;border-top-color:${c};border-bottom:0"></span></div><div style="margin-top:14px">${person(c)}</div><div style="font-weight:700;color:${c}">${who}</div></div>`;

  const METIER = {title: 'Métriques métier', minutes: 15, question: 'Une erreur coûte-t-elle toujours la même chose ?', steps: [
    slide('Une métrique encode une priorité', () =>
      `<div style="display:flex;flex-wrap:wrap;gap:28px;justify-content:center;margin-bottom:18px">${bubble('Faux positif', 'Pourquoi ma carte est bloquée ? Je voulais juste payer !', BLUE)}${bubble('Faux négatif', 'Je n’ai pas fait ce paiement ! Qui a pris mon argent ?', ORANGE)}</div>` +
      block('', ul(['Une métrique encode une <b>priorité</b> : coût d’un FP contre coût d’un FN, robustesse aux valeurs extrêmes…',
        'Mauvaise métrique ⇒ modèle « excellent » sur le papier, mais <b>inutile</b> en pratique.',
        'Exemple : 99 % de négatifs ⇒ « toujours négatif » a 99 % d’accuracy… et détecte <b>0 %</b> des positifs.'])),
      'Détection de fraude : les deux erreurs ne fâchent pas le client de la même façon.'),
    slide('Matrice de gain', () =>
      block('Structure (classification binaire)', String.raw`\[G=\begin{pmatrix}G(+\mid +) & G(-\mid +)\\ G(+\mid -) & G(-\mid -)\end{pmatrix}=\begin{pmatrix}\text{gain VP} & \text{coût FN}\\ \text{coût FP} & \text{gain VN}\end{pmatrix}\]`) + cols(
      block('Exemple : crédit', table(['', 'approuver', 'refuser'], [[`<b style="color:${TEAL}">bon client</b>`, '<b>+200 €</b>', '−50 €'], [`<b style="color:${ORANGE}">mauvais client</b>`, '<b>−500 €</b>', '0 €']], true), 'keep'),
      block('', big(String.raw`\[\text{Gain}=200\,\mathrm{VP}-50\,\mathrm{FN}-500\,\mathrm{FP}\]`) + `<p style="margin:6px 0 0">Toutes les erreurs ne coûtent pas la même chose. Sans matrice de gain, on ignore les <b>enjeux économiques</b> réels.</p>`, 'warn')),
      'Ici, « positif » = bon client, « prédit positif » = approuver.'),
    creditSlide(),
    quiz('Si le refus coûte plus cher', () => cols(
      block('Nouvelle situation', `Un bon client refusé part chez le concurrent : <b>refuser un bon client</b> coûte maintenant <b>−300 €</b> au lieu de −50 €. Les autres gains ne changent pas.`, 'keep'),
      gainTable(E.credit(BEST_GAIN.t, G300), G300) + `<p style="text-align:center;margin:8px 0 0;color:${GREY}">au seuil ${BEST_GAIN.t} : ${eur(E.credit(BEST_GAIN.t, G300).gain)}</p>`),
      'Le seuil qui rapporte le plus…', [
        {text: 'Monte : on doit approuver moins', why: 'Monter le seuil refuse plus de bons clients : c’est justement l’erreur devenue chère.'},
        {text: 'Baisse : on approuve plus de clients', right: true, why: `Oui : le meilleur seuil passe de ${BEST_GAIN.t} à ${BEST_300.t} (gain ${eur(BEST_300.gain)}). Les FN coûtent plus, on en accepte moins, quitte à approuver quelques mauvais clients de plus.`},
        {text: 'Ne change pas : le modèle est le même', why: 'Le modèle (les scores) est le même, mais le seuil dépend des coûts. Changer la matrice de gain change le meilleur seuil.'}
      ]),
    slide('Choisir la métrique', () =>
      table(['Tâche', 'Métriques principales', 'Quand l’utiliser ?'], [
        ['Classif. équilibrée', 'Accuracy, ROC-AUC', 'Vue globale'],
        ['Classif. déséquilibrée', 'F1, précision–rappel', 'Fraudes, maladies rares'],
        ['Décision avec coûts', 'Gain (€), coût moyen', 'Crédit, fraude, assurance'],
        ['Probabilités utilisées telles quelles', 'Brier, log-loss, ECE', 'Risque médical, météo, tarifs'],
        ['Régression standard', 'RMSE, \\(R^2\\)', 'Grandes erreurs punies'],
        ['Régression robuste', 'MAE', 'Beaucoup de valeurs extrêmes']], true) +
      `<div style="margin-top:16px">${block('Attention', 'La métrique doit refléter l’<b>objectif métier</b>, pas seulement une « performance » abstraite.', 'warn')}</div>`,
      'La ligne « probabilités » est la suite de la séance : la calibration.'),
    slide('Hors ligne ou en ligne ?', () => cols(
      block('Évaluation hors ligne (offline)', ul(['Sur des données <b>historiques</b> (train / validation / test).', 'Accuracy, précision, rappel, RMSE…', 'Rapide, contrôlée, mais ne reflète pas toujours le comportement réel des utilisateurs.'])),
      block('Évaluation en ligne (online)', ul(['En <b>production</b>, sur des données réelles.', '<b>Test A/B</b> : la moitié des utilisateurs voit l’ancien modèle (A), l’autre moitié le nouveau (B).', 'Mesure l’impact réel : clics, conversions, revenus.']), 'keep')) +
      `<svg viewBox="0 0 520 110" style="width:100%;max-width:520px;display:block;margin:10px auto 0" role="img" aria-label="Test A/B : les utilisateurs sont répartis au hasard entre deux modèles">
        <g transform="translate(36,38) scale(1.05)">${PERSON('#8b95a3')}</g><g transform="translate(58,38) scale(1.05)">${PERSON(INK)}</g><text x="60" y="92" text-anchor="middle" font-size="13" fill="${GREY}">utilisateurs</text>
        <text x="190" y="58" text-anchor="middle" font-size="13" fill="${GREY}">au hasard</text>
        <path d="M100 48 L300 22" stroke="${GREY}" stroke-width="2" marker-end="url(#ab)"/><path d="M100 60 L300 86" stroke="${GREY}" stroke-width="2" marker-end="url(#ab)"/>
        <defs><marker id="ab" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${GREY}"/></marker></defs>
        <rect x="306" y="6" width="96" height="34" rx="8" fill="${BLUE}"/><text x="354" y="28" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">modèle A</text>
        <rect x="306" y="70" width="96" height="34" rx="8" fill="${TEAL}"/><text x="354" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">modèle B</text>
        <text x="420" y="28" font-size="14" fill="${INK}">→ ventes ?</text><text x="420" y="92" font-size="14" fill="${INK}">→ ventes ?</text></svg>`),
    quiz('Le meilleur sur le papier ?', () => block('Situation', `Hors ligne, le nouveau modèle de recommandation a un meilleur F1 que l’ancien. En test A/B pendant deux semaines, il fait <b>moins de ventes</b>.`, 'keep'),
      'Que faire ?', [
        {text: 'Garder le nouveau : son F1 est meilleur', why: 'Le F1 hors ligne n’est qu’un indicateur. L’objectif de l’entreprise, ce sont les ventes.'},
        {text: 'Refaire le test A/B jusqu’à ce que le nouveau gagne', why: 'Relancer jusqu’à obtenir le résultat voulu, c’est tricher avec le hasard.'},
        {text: 'Garder l’ancien, et chercher pourquoi le F1 ne suit pas les ventes', right: true, why: 'Oui : l’évaluation en ligne mesure l’impact réel. Si les deux ne vont pas dans le même sens, la métrique hors ligne ne reflète pas bien l’objectif métier.'}
      ])
  ]};

  /* =====================================================================
     Partie B : calibration (l7.tex).
     ===================================================================== */
  /* Diagramme de fiabilité : barres = fréquence observée de Y = 1 par tranche ; diagonale = calibration parfaite. */
  function relSvg(bs, o = {}) {
    const S = o.size || 300, P = 52, W = S + P + 14, H = S + P + 10, X = v => P + v * S, Y = v => 8 + (1 - v) * S;
    let g = `<rect x="${X(0)}" y="${Y(1)}" width="${S}" height="${S}" fill="#fff" stroke="#d5d9df"/>`;
    [0, .25, .5, .75, 1].forEach(v => { g += `<text x="${X(v)}" y="${Y(0) + 17}" text-anchor="middle" font-size="12" fill="${GREY}">${fr(v)}</text><text x="${X(0) - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="${GREY}">${fr(v)}</text>`; });
    bs.forEach(b => {
      const x0 = X(b.lo) + 1.5, w = X(b.hi) - X(b.lo) - 3;
      if (!b.n) { g += `<text x="${x0 + w / 2}" y="${Y(0) - 6}" text-anchor="middle" font-size="11" fill="${ORANGE}">vide</text>`; return; }
      g += `<rect x="${x0}" y="${Y(b.freq)}" width="${w}" height="${Y(0) - Y(b.freq)}" fill="${TEAL}" fill-opacity=".75"/>`;
      if (o.gap !== false) { const a = Math.min(b.freq, b.conf), c = Math.max(b.freq, b.conf); g += `<rect x="${x0}" y="${Y(c)}" width="${w}" height="${Y(a) - Y(c)}" fill="${b.freq < b.conf ? ORANGE : AMBER}" fill-opacity=".35" stroke="${b.freq < b.conf ? ORANGE : AMBER}" stroke-width="1"/>`; }
      if (o.counts) g += `<text x="${x0 + w / 2}" y="${Y(b.freq) - 4}" text-anchor="middle" font-size="11" fill="${INK}">${b.n}</text>`;
    });
    g += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" stroke="${GREEN}" stroke-width="2" stroke-dasharray="6 5"/>`;
    g += `<text x="${X(.5)}" y="${H - 2}" text-anchor="middle" font-size="13" fill="${INK}">confiance : p̂ moyen de la tranche</text>`;
    g += `<text transform="translate(12 ${Y(.5)}) rotate(-90)" text-anchor="middle" font-size="13" fill="${INK}">fréquence observée de Y = 1</text>`;
    return `<svg viewBox="0 0 ${W} ${H + 8}" style="width:100%;max-width:${o.max || 360}px;display:block;margin:0 auto" role="img" aria-label="Diagramme de fiabilité">${g}</svg>`;
  }
  const relKey = `<div style="display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;font-size:14px;color:${GREY};margin-top:4px">
    <span><i style="display:inline-block;width:14px;height:12px;background:${TEAL};opacity:.75;vertical-align:-1px"></i> fréquence observée</span>
    <span><i style="display:inline-block;width:18px;border-top:2px dashed ${GREEN};vertical-align:3px"></i> calibration parfaite</span>
    <span><i style="display:inline-block;width:14px;height:12px;background:${ORANGE};opacity:.4;vertical-align:-1px"></i> surestime P(Y = 1)</span>
    <span><i style="display:inline-block;width:14px;height:12px;background:${AMBER};opacity:.4;vertical-align:-1px"></i> sous-estime P(Y = 1)</span></div>`;
  const BINS10 = E.bins(E.ps0, E.ys, 10), TOP = BINS10[9], LOW = BINS10[0];
  const B0 = E.brier(E.ps0, E.ys), ECE0 = E.ece(E.ps0, E.ys, 10);

  /* Météo : 10 jours annoncés à 70 % (calibré) et 10 jours annoncés à 90 % par un modèle trop sûr. */
  const SUN = `<svg viewBox="0 0 32 32" width="34" height="34" style="margin:2px" role="img" aria-label="soleil"><circle cx="16" cy="16" r="6.5" fill="#f0b840"/>${Array.from({length: 8}, (_, i) => `<line x1="16" y1="3" x2="16" y2="6.5" stroke="#f0b840" stroke-width="2.4" stroke-linecap="round" transform="rotate(${45 * i} 16 16)"/>`).join('')}</svg>`;
  const RAIN = `<svg viewBox="0 0 32 32" width="34" height="34" style="margin:2px" role="img" aria-label="pluie"><path d="M9 19a5.5 5.5 0 0 1 .6-11 7.5 7.5 0 0 1 14 2.2A4.6 4.6 0 0 1 23 19z" fill="#8fa3b8"/><path d="M11 23l-1.6 5M17 23l-1.6 5M23 23l-1.6 5" stroke="#2f62a3" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  const days = (n, rain) => Array.from({length: n}, (_, i) => (i < rain ? RAIN : SUN)).join('');

  function binsSlide() {
    const sy = E.SMALL.map(c => c.y), sp = E.SMALL.map(c => c.p);
    return {title: 'Combien de tranches ?', free: true, prompt: 'Seulement 60 prévisions. Augmentez le nombre de tranches B : que deviennent les barres et l’ECE ?', render(ctx) {
      ctx.visual.innerHTML = `<div class="cm6-body"><div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div style="flex:1 1 320px;max-width:400px"><div data-fig></div><div data-ctl style="margin-top:6px"></div></div>
        <div style="flex:0 1 320px;font-size:clamp(15px,3.6vw,17px);line-height:1.6" data-read></div></div></div>`;
      const q = k => ctx.visual.querySelector(k);
      const draw = B => {
        const bs = E.bins(sp, sy, B), small = bs.filter(b => b.n <= 2).length;
        q('[data-fig]').innerHTML = relSvg(bs, {counts: true, size: 280});
        q('[data-read]').innerHTML = `<div>B = <b>${B}</b> tranches</div><div>ECE = <b>${fx(E.ece(sp, sy, B), 3)}</b></div><div>Tranches avec 0 à 2 prévisions : <b style="color:${small ? ORANGE : TEAL}">${small}</b></div>
          <p style="margin:8px 0 0">${B === 5 ? 'Peu de tranches : estimations robustes mais grossières.' : 'Plus de tranches : plus fin, mais des tranches presque vides ⇒ barres et ECE <b>bruités</b>.'}</p>`;
      };
      ctx.slider({label: 'B', values: E.BS, value: 5, format: v => String(v), onInput: draw, into: q('[data-ctl]')});
      draw(5);
      centerLight(ctx.visual);
    }};
  }

  function brierSlide() {
    return {title: 'Brier et log-loss', free: true, prompt: 'La vraie réponse est y = 1. Baissez p̂ : quelle pénalité explose ?', render(ctx) {
      const tab = table(['\\(y\\)', '\\(\\hat p\\)', '\\((\\hat p-y)^2\\)'], E.BRIER4.map(r => [r.y, fr(r.p), fr(r.e)]).concat([['', '<b>BS</b>', `<b>${fr(E.BRIER4.reduce((a, r) => a + r.e, 0) / 4, 4)}</b>`]]));
      ctx.visual.innerHTML = `<div class="cm6-body">${block('', String.raw`\[\mathrm{BS}=\frac1n\sum_{t=1}^{n}(\hat p_t-y_t)^2\qquad \mathcal L_{\log}=-\frac1n\sum_{t=1}^{n}\bigl[y_t\log\hat p_t+(1-y_t)\log(1-\hat p_t)\bigr]\]`)}
        <div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div style="flex:0 1 240px">${tab}</div><div style="flex:1 1 340px;max-width:430px"><div data-fig></div><div data-ctl></div><div style="font-size:clamp(15px,3.6vw,17px);line-height:1.5;text-align:center" data-read></div></div></div></div>`;
      const q = k => ctx.visual.querySelector(k);
      const W = 360, H = 200, X = p => 40 + p * 300, Y = v => 170 - Math.min(v, 4.8) / 4.8 * 150;
      const path = f => { let s = ''; for (let p = .01; p <= 1.0001; p += .01) s += (s ? 'L' : 'M') + X(p).toFixed(1) + ',' + Y(f(p)).toFixed(1); return s; };
      const draw = p => {
        const b = (1 - p) ** 2, l = -Math.log(p);
        let g = `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(0)}" stroke="${INK}"/><line x1="${X(0)}" y1="${Y(0)}" x2="${X(0)}" y2="${Y(4.8)}" stroke="${INK}"/>`;
        [0, .5, 1].forEach(v => { g += `<text x="${X(v)}" y="${Y(0) + 16}" text-anchor="middle" font-size="12" fill="${GREY}">${fr(v)}</text>`; });
        [0, 1, 2, 3, 4].forEach(v => { g += `<text x="${X(0) - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="${GREY}">${v}</text>`; });
        g += `<path d="${path(p => -Math.log(p))}" fill="none" stroke="${ORANGE}" stroke-width="2.5"/><path d="${path(p => (1 - p) ** 2)}" fill="none" stroke="${BLUE}" stroke-width="2.5"/>`;
        g += `<circle cx="${X(p)}" cy="${Y(l)}" r="6" fill="${ORANGE}"/><circle cx="${X(p)}" cy="${Y(b)}" r="6" fill="${BLUE}"/><line x1="${X(p)}" y1="${Y(0)}" x2="${X(p)}" y2="${Y(4.8)}" stroke="#d62828" stroke-dasharray="5 4"/>`;
        g += `<text x="${X(.55)}" y="${Y(1.3)}" font-size="14" font-weight="700" fill="${ORANGE}">log-loss</text><text x="${X(.55)}" y="${Y(.45)}" font-size="14" font-weight="700" fill="${BLUE}">Brier</text>`;
        g += `<text x="${X(.5)}" y="${H - 2}" text-anchor="middle" font-size="13" fill="${INK}">p̂ annoncé pour y = 1</text>`;
        q('[data-fig]').innerHTML = `<svg viewBox="0 0 ${W} ${H + 6}" style="width:100%;display:block" role="img" aria-label="Pénalités de Brier et de log-loss selon p̂">${g}</svg>`;
        q('[data-read]').innerHTML = `<span style="color:${BLUE}">Brier = <b>${fx(b, 2)}</b></span> · <span style="color:${ORANGE}">log-loss = <b>${fx(l, 2)}</b></span>` +
          (p <= .01 ? `<div>Sûr de lui <b>et</b> faux : \\(-\\log(0{,}01)\\approx 4{,}6\\) ; Brier reste ≤ 1.</div>` : '');
        if (window.SID34Math) window.SID34Math.render(q('[data-read]'));
      };
      ctx.slider({label: 'p̂', values: [.01, .05, .1, .2, .3, .4, .5, .6, .7, .8, .9, .99], value: .9, format: v => fr(v), onInput: draw, into: q('[data-ctl]')});
      draw(.9);
      centerLight(ctx.visual);
    }};
  }

  function temperatureSlide() {
    const auc = (() => { let w = 0, c = 0; for (const a of E.CAL) if (a.y) for (const b of E.CAL) if (!b.y) { c++; w += a.p > b.p ? 1 : a.p === b.p ? .5 : 0; } return w / c; })();
    return {title: 'Recalibrer : la température', free: true, prompt: 'Une seule molette T. Trouvez le T qui minimise le <b>score de Brier</b>. L’AUC change-t-elle ?', render(ctx) {
      ctx.visual.innerHTML = `<div class="cm6-body"><div style="display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:center"><div style="flex:1 1 300px;max-width:340px"><div data-fig></div><div data-ctl style="margin-top:6px"></div></div>
        <div style="flex:0 1 360px;font-size:clamp(15px,3.6vw,17px);line-height:1.6">${block('', String.raw`\[\hat p_k=\frac{e^{z_k/T}}{\sum_j e^{z_j/T}}\]<div style="text-align:center">binaire : \(\hat p_T=\sigma(z/T)\)</div>`)}<div data-read></div></div></div></div>`;
      const q = k => ctx.visual.querySelector(k);
      const draw = T => {
        const ps = E.ps0.map(p => E.temper(p, T));
        q('[data-fig]').innerHTML = relSvg(E.bins(ps, E.ys, 10), {size: 230});
        const msg = T === E.bestT ? `<b style="color:${GREEN}">Meilleur Brier.</b> Les barres longent la diagonale. Le classement n’a pas bougé : l’AUC reste ${fx(auc, 2)}. Seules les <b>valeurs</b> des probabilités sont corrigées.`
          : T < 1 ? '<b>T &lt; 1</b> : probabilités encore plus extrêmes, le modèle devient plus sûr de lui.'
          : T === 1 ? '<b>T = 1</b> : le modèle tel quel, trop sûr de lui.' : '<b>T &gt; 1</b> : probabilités adoucies, rapprochées de 0,5.';
        q('[data-read]').innerHTML = `<div>T = <b>${fr(T, 1)}</b> · Brier = <b>${fx(E.brier(ps, E.ys), 4)}</b> · ECE = <b>${fx(E.ece(ps, E.ys, 10), 3)}</b> · AUC = <b>${fx(auc, 2)}</b></div><p style="margin:8px 0 0">${msg}</p>`;
      };
      ctx.slider({label: 'T', values: E.TS, value: 1, format: v => fr(v, 1), onInput: draw, into: q('[data-ctl]')});
      draw(1);
      centerLight(ctx.visual);
    }};
  }

  /* ECE pas à pas : 10 prévisions sur un axe [0, 1] coupé en 5 tranches. */
  function eceStepSvg() {
    const W = 520, H = 110, X = v => 20 + v * 480, cy = 52;
    let g = '';
    for (let b = 0; b < 5; b++) g += `<rect x="${X(b / 5)}" y="20" width="${X(.2) - X(0)}" height="64" fill="${b % 2 ? '#eef7f5' : '#f6f8fa'}"/><text x="${X(b / 5 + .1)}" y="14" text-anchor="middle" font-size="12" font-weight="700" fill="${GREY}">tranche ${b + 1}</text>`;
    g += `<line x1="${X(0)}" y1="84" x2="${X(1)}" y2="84" stroke="${INK}" stroke-width="1.5"/>`;
    [0, .2, .4, .6, .8, 1].forEach(v => { g += `<text x="${X(v)}" y="101" text-anchor="middle" font-size="12" fill="${GREY}">${fr(v)}</text>`; });
    E.STEP.forEach((s, i) => { const yy = cy + (i % 2 ? 12 : -12); g += `<circle cx="${X(s.p)}" cy="${yy}" r="9" fill="${s.y ? TEAL : '#fff'}" stroke="${TEAL}" stroke-width="2.5"/>`; });
    return `<svg viewBox="0 0 ${W} ${H + 4}" style="width:100%;max-width:560px;display:block;margin:0 auto" role="img" aria-label="Dix prévisions placées dans cinq tranches">${g}</svg>
      <div style="display:flex;gap:16px;justify-content:center;font-size:14px;color:${GREY}"><span><b style="color:${TEAL}">●</b> y = 1</span><span><b style="color:${TEAL}">○</b> y = 0</span></div>`;
  }
  const STEP_BINS = E.bins(E.STEP.map(s => s.p), E.STEP.map(s => s.y), 5), STEP_ECE = E.ece(E.STEP.map(s => s.p), E.STEP.map(s => s.y), 5);

  const CALIB = {title: 'Calibration des probabilités', minutes: 20, question: 'Quand le modèle annonce 70 %, est-ce vrai 7 fois sur 10 ?', steps: [
    slide('Pourquoi la calibration ?', () => cols(
      block('Bien calibré : annonce 70 % de pluie', `<div style="text-align:center">${days(10, 7)}</div><p style="margin:6px 0 0;text-align:center">il pleut <b>7 jours sur 10</b></p>`) +
      block('Trop sûr de lui : annonce 90 % de pluie', `<div style="text-align:center">${days(10, 7)}</div><p style="margin:6px 0 0;text-align:center">il pleut aussi <b>7 jours sur 10</b></p>`, 'warn'),
      block('', ul(['L’accuracy juge l’<b>étiquette</b> prédite. Les deux modèles disent « pluie » : même accuracy.',
        'Mais souvent on utilise la <b>probabilité</b> elle-même : risque médical, prix d’une assurance, décision avec une matrice de gain.',
        String.raw`Crédit (gains +200 / −50 / −500) : approuver si \(\hat p>\tfrac{500}{750}=\tfrac23\)… <b>seulement si \(\hat p\) dit vrai</b>.`])), 1, 1.1),
      'Calibré : parmi les cas annoncés à p, une part p se réalise vraiment.'),
    slide('Diagramme de fiabilité', () => cols(
      block('Protocole', ol(['Diviser \\([0,1]\\) en \\(B\\) tranches de même largeur.', 'Pour chaque tranche \\(b\\) : \\(\\mathrm{conf}(b)\\) = \\(\\hat p\\) moyen, \\(\\mathrm{acc}(b)\\) = fréquence observée de \\(Y=1\\).', 'Tracer \\(\\mathrm{acc}(b)\\) contre \\(\\mathrm{conf}(b)\\).'])) +
      block('Lecture', ul(['Barre <b>plus haute</b> que la diagonale : il <b>sous-estime</b> P(Y = 1).', 'Barre <b>plus basse</b> : il la <b>surestime</b>.']), 'keep'),
      relSvg(BINS10, {size: 250}) + relKey, 1.15, 1),
      `400 prévisions d’un modèle, B = 10 tranches.`),
    quiz('Lire le diagramme', () => cols(relSvg(BINS10, {size: 150, max: 200}),
      block('Deux tranches', `<div>Tranche du haut : annonce <b>${fx(TOP.conf, 2)}</b>, observé <b>${fx(TOP.freq, 2)}</b>.</div><div>Tranche du bas : annonce <b>${fx(LOW.conf, 2)}</b>, observé <b>${fx(LOW.freq, 2)}</b>.</div>`, 'keep')),
      'Que fait ce modèle ?', [
        {text: 'Il est trop sûr de lui : ses probabilités sont trop proches de 0 et de 1', right: true, why: `En haut il annonce ${fx(TOP.conf, 2)} mais l’événement arrive ${pct(TOP.freq)} du temps ; en bas il annonce ${fx(LOW.conf, 2)} mais c’est ${pct(LOW.freq)}. Des deux côtés, il exagère : <b>sur-confiant</b>.`},
        {text: 'Il n’est pas assez sûr de lui', why: 'Pas assez sûr de lui, ses probabilités resteraient trop près de 0,5 : en haut les barres dépasseraient la diagonale, en bas elles seraient dessous. Ici c’est l’inverse.'},
        {text: 'Il est bien calibré', why: 'Bien calibré, les barres suivraient la diagonale.'}
      ]),
    slide('ECE : Expected Calibration Error', () =>
      block('', String.raw`\[\mathrm{ECE}=\sum_{b=1}^{B}\frac{|S_b|}{n}\,\bigl|\mathrm{acc}(S_b)-\mathrm{conf}(S_b)\bigr|\]`) +
      cols(eceStepSvg(), table(['tranche', '\\(|S_b|\\)', 'conf', 'acc', 'poids × écart'],
        STEP_BINS.map((b, i) => [i + 1, b.n, fx(b.conf, 2), fx(b.freq, 2), fx(b.n / 10 * Math.abs(b.freq - b.conf), 3)])
          .concat([['', '', '', '<b>ECE</b>', `<b>${fx(STEP_ECE, 2)}</b>`]])), 1.1, 1),
      'ECE = 0,05 : les probabilités s’écartent en moyenne de 5 points des fréquences réelles. Ici, 10 prévisions et B = 5.'),
    binsSlide(),
    brierSlide(),
    quiz('Bien classer, mal calibrer', () => block('Forêt aléatoire', `AUC \\(=0{,}92\\) mais ECE \\(=0{,}15\\).`, 'keep'),
      'Que conclure ?', [
        {text: 'Le modèle est mauvais : il faut en changer', why: 'Une AUC de 0,92 : il sépare très bien les classes. Le problème est ailleurs.'},
        {text: 'Il classe bien, mais ses probabilités ne sont pas fiables : on le recalibre', right: true, why: 'L’AUC ne regarde que l’<b>ordre</b> des scores ; l’ECE regarde leur <b>valeur</b>. On peut corriger les valeurs sans toucher à l’ordre : c’est la recalibration.'},
        {text: 'Une des deux mesures est fausse', why: 'Les deux sont justes : elles mesurent deux choses différentes, discriminer et calibrer.'}
      ]),
    temperatureSlide(),
    slide('Platt, isotonique, température', () =>
      table(['', 'Platt', 'Isotonique', 'Température'], [
        ['Paramètres', '\\(A, B\\) (2)', 'non paramétrique', '\\(T\\) (1)'],
        ['Données requises', 'peu', 'beaucoup', 'peu'],
        ['Risque de surapprentissage', 'faible', 'élevé', 'très faible'],
        ['Flexibilité', 'faible', 'élevée', 'faible'],
        ['Domaine typique', 'SVM, général', 'gradient boosting', 'réseaux de neurones']], true) +
      `<div style="margin-top:14px">${block('Démarche', ol(['Entraîner sur le train, calibrer sur la validation.', 'Mesurer fiabilité, ECE et Brier.', 'Recalibrer si l’écart compte pour le métier.', 'Rapporter les scores avant / après sur le test.']), 'keep')}</div>`,
      'Peu de données : Platt ou température ; beaucoup : isotonique.'),
    slide('Calibration : code', () => [
      code(`from sklearn.metrics import brier_score_loss, log_loss
import numpy as np

y_true = np.array([0, 0, 1, 1, 0, 1, 0, 1])
y_prob = np.array([0.1, 0.2, 0.7, 0.9, 0.3, 0.6, 0.4, 0.8])

print(brier_score_loss(y_true, y_prob))  # 0.075
print(log_loss(y_true, y_prob))          # 0.299`),
      code(`from sklearn.calibration import CalibratedClassifierCV
from sklearn.frozen import FrozenEstimator

# Platt ('sigmoid') ou isotonique, modèle déjà entraîné
for method in ['sigmoid', 'isotonic']:
    cal = CalibratedClassifierCV(FrozenEstimator(model),
                                 method=method)
    cal.fit(X_val, y_val)
    p = cal.predict_proba(X_test)[:, 1]
    print(method, brier_score_loss(y_test, p))`)].join('<div style="height:12px"></div>'),
      'On calibre sur la validation, on mesure sur le test.')
  ]};

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 08 plus', title: 'Métriques métier et calibration', home: './#cm08', chapters: [METIER, CALIB]}));
})();
