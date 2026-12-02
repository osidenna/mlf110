/* MLF110 · CM 5 — d’après le chapitre 3 de SID34 (« Algorithmes non linéaires », parties 1 à 3 ; figures assets/lecture3).
   Couverture « déjà vu / aujourd'hui », distances à la main, partition CART, Gini et gain en comptant,
   arbres de régression (14 chiens du support SID34), élagage et code. Les chapitres interactifs
   « Qui sont mes voisins ? », « Les unités décident », « Choisir k » (lab-cm06.js) et « Une question à la fois »
   (lab-cm07.js) sont repris tels quels par lab-compose.js. */
(function () {
  'use strict';
  const L = window.Lab, K = window.LabKit, M = window.LabModels, C = window.CM06, fr = L.fr, {word, headSvg} = K;
  const RED = '#0f766e', BLUE = '#2f62a3', GREY = '#6b6f7a', INK = '#1d2433', GREEN = '#2e7d4f';
  const train = C.train;
  const NAME = {x1: 'poids', x2: 'pelage'}, UNIT = {x1: 'kg', x2: 'cm'};
  const card = (html, bg = '#ffffff') => `<div style="border:1.5px solid #d1d5db;border-radius:12px;padding:10px 14px;background:${bg}">${html}</div>`;
  const table = (head, rows) => `<div style="overflow-x:auto;max-width:100%"><table class="lab-data" style="margin:0 auto;border-collapse:collapse;font-size:clamp(12.5px,3.6vw,15px)"><thead><tr>${head.map(h => `<th style="padding:4px 10px;border-bottom:2px solid ${INK}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td style="padding:4px 10px;text-align:center;border-bottom:1px solid #e5e7eb">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const code = s => `<pre style="margin:0 auto;max-width:640px;background:#fafafa;border:1px solid #e5e7eb;border-radius:10px;padding:12px 16px;font-size:clamp(12.5px,3.4vw,14.5px);line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;overflow-x:auto">${s}</pre>`;
  const heads = (dogs, cats, size = 30) => `<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:2px">${Array.from({length: dogs}, () => headSvg('chien', size)).join('')}${Array.from({length: cats}, () => headSvg('chat', size)).join('')}</div>`;
  const fig = (src, alt, cap = '') => `<figure style="margin:0 auto;max-width:760px"><img src="assets/lecture3/${src}" alt="${alt}" style="display:block;margin:0 auto;max-width:100%;width:auto;height:auto;max-height:min(44vh,400px)">${cap ? `<figcaption style="text-align:center;color:${GREY};font-size:14px;margin-top:6px">${cap}</figcaption>` : ''}</figure>`;
  // Deux colonnes sur grand écran (la diapositive tient sans défiler), empilées sur téléphone.
  const cols = (a, b, wa = 1.6) => `<div style="display:flex;flex-wrap:wrap;gap:24px;align-items:center;justify-content:center"><div style="flex:${wa} 1 400px;min-width:0">${a}</div><div style="flex:1 1 260px;min-width:0">${b}</div></div>`;
  const list = items => `<ul style="margin:0;padding-left:1.2em;line-height:1.6">${items.map(t => `<li>${t}</li>`).join('')}</ul>`;

  /* ---------- k-NN à la main : quatre animaux connus, un inconnu (exercice du cours SID34). ---------- */
  const HAND = [{x1: 4, x2: 5, y: 0}, {x1: 5, x2: 4, y: 0}, {x1: 9, x2: 3, y: 1}, {x1: 7, x2: 2, y: 1}], Q = {x1: 6, x2: 3};
  const euc = a => Math.hypot(a.x1 - Q.x1, a.x2 - Q.x2), man = a => Math.abs(a.x1 - Q.x1) + Math.abs(a.x2 - Q.x2);
  function handPlot(into, o = {}) {
    const f = K.frame(into, {x: [2, 11], y: [0, 7], w: 360, h: 280, xticks: 1, yticks: 1, xfmt: v => v, yfmt: v => v, xl: 'Poids (kg)', yl: 'Pelage (cm)', label: 'Quatre animaux connus et un inconnu', layers: ['g', 'l', 'p'], noclip: ['l', 'p']});
    let g = '';
    for (let v = 2; v <= 11; v++) g += `<line x1="${f.X(v)}" x2="${f.X(v)}" y1="${f.Y(0)}" y2="${f.Y(7)}" stroke="#eee"/>`;
    for (let v = 0; v <= 7; v++) g += `<line x1="${f.X(2)}" x2="${f.X(11)}" y1="${f.Y(v)}" y2="${f.Y(v)}" stroke="#eee"/>`;
    f.layer('g').innerHTML = g;
    const pts = o.pts || HAND;
    f.layer('p').innerHTML = pts.map(a => `<g transform="translate(${f.X(a.x1)},${f.Y(a.x2)}) scale(1.1)">${window.Animals.head(a.y ? 'chien' : 'chat')}</g>`).join('') +
      `<g transform="translate(${f.X(Q.x1)},${f.Y(Q.x2)}) scale(1.25)">${window.Animals.head('inconnu')}</g>` + (o.labels ? pts.map(a => `<text x="${f.X(a.x1) + 16}" y="${f.Y(a.x2) - 12}" font-size="12" fill="${GREY}">(${a.x1} ; ${a.x2})</text>`).join('') + `<text x="${f.X(Q.x1) + 16}" y="${f.Y(Q.x2) - 14}" font-size="12" font-weight="700" fill="${RED}">? (6 ; 3)</text>` : '');
    return f;
  }

  /* ---------- Partition CART : coupes d'un arbre dessinées dans leur boîte, et l'arbre lui-même. ---------- */
  function cutsOf(t, box = {x1: [2, 13], x2: [0, 8]}, out = []) {
    if (t.leaf) return out;
    out.push({k: t.k, t: t.t, box});
    const lb = Object.assign({}, box, {[t.k]: [box[t.k][0], t.t]}), rb = Object.assign({}, box, {[t.k]: [t.t, box[t.k][1]]});
    cutsOf(t.l, lb, out); cutsOf(t.r, rb, out);
    return out;
  }
  const cutLines = (f, cuts) => cuts.map((c, i) => c.k === 'x1'
    ? `<line x1="${f.X(c.t)}" x2="${f.X(c.t)}" y1="${f.Y(c.box.x2[0])}" y2="${f.Y(c.box.x2[1])}" stroke="${RED}" stroke-width="${i ? 2 : 3.2}"/>`
    : `<line x1="${f.X(c.box.x1[0])}" x2="${f.X(c.box.x1[1])}" y1="${f.Y(c.t)}" y2="${f.Y(c.t)}" stroke="${RED}" stroke-width="${i ? 2 : 3.2}"/>`).join('');
  function treeSvg(into, tree) {
    const s = L.svg(340, 220, 'Arbre de décision'); let leaves = 0, h = '';
    const depthOf = t => (t.leaf ? 0 : 1 + Math.max(depthOf(t.l), depthOf(t.r))), D = Math.max(1, depthOf(tree));
    const nLeaves = t => (t.leaf ? 1 : nLeaves(t.l) + nLeaves(t.r)), NL = nLeaves(tree);
    const place = (t, d) => {
      const y = 22 + d * (170 / D);
      if (t.leaf) {
        const x = 20 + (leaves++ + .5) * (300 / NL), dog = t.p >= .5;
        h += `<g transform="translate(${x},${y})"><rect x="-26" y="-13" width="52" height="26" rx="7" fill="${dog ? '#e5eef9' : '#fdeee2'}" stroke="${dog ? BLUE : '#e07b39'}"/><text y="4" text-anchor="middle" font-size="11">${dog ? 'chien' : 'chat'} ${Math.round(t.p * t.n)}/${t.n}</text></g>`;
        return x;
      }
      const xl = place(t.l, d + 1), xr = place(t.r, d + 1), x = (xl + xr) / 2, yc = 22 + (d + 1) * (170 / D);
      h = `<line x1="${x}" y1="${y}" x2="${xl}" y2="${yc}" stroke="#cbd5e1"/><line x1="${x}" y1="${y}" x2="${xr}" y2="${yc}" stroke="#cbd5e1"/>` +
        `<text x="${(x + xl) / 2 - 8}" y="${(y + yc) / 2}" font-size="10" fill="${GREY}" text-anchor="end">oui</text><text x="${(x + xr) / 2 + 8}" y="${(y + yc) / 2}" font-size="10" fill="${GREY}">non</text>` + h +
        `<g transform="translate(${x},${y})"><rect x="-52" y="-12" width="104" height="24" rx="7" fill="#fff" stroke="${RED}"/><text y="4" text-anchor="middle" font-size="11">${NAME[t.k]} &lt; ${fr(t.t, 2)} ${UNIT[t.k]} ?</text></g>`;
      return x;
    };
    place(tree, 0); s.innerHTML = h; into.append(s);
  }
  const T2 = M.cart(train, {depth: 2});
  const NCAND = ['x1', 'x2'].reduce((s, k) => s + new Set(train.map(a => a[k])).size - 1, 0);

  /* ---------- Arbre de régression : poids de 14 chiens selon leur taille (support SID34). ---------- */
  const DOGS = [[22, 3.4], [25, 4.1], [27, 3.8], [30, 6.2], [32, 5.4], [35, 7.1], [37, 6.5], [52, 24], [55, 27.5], [58, 26], [61, 33], [64, 31], [68, 38], [72, 41]];
  const mean = xs => xs.reduce((s, v) => s + v, 0) / xs.length;
  const sse = ys => { const m = mean(ys); return ys.reduce((s, v) => s + (v - m) ** 2, 0); };
  const CUTS = DOGS.slice(1).map((d, i) => (DOGS[i][0] + d[0]) / 2);
  const regSplit = s => { const l = DOGS.filter(d => d[0] <= s).map(d => d[1]), r = DOGS.filter(d => d[0] > s).map(d => d[1]); return {l, r, ml: mean(l), mr: mean(r), sl: sse(l), sr: sse(r)}; };
  const BEST_CUT = CUTS.reduce((b, s) => { const a = regSplit(s), c = regSplit(b); return a.sl + a.sr < c.sl + c.sr ? s : b; }, CUTS[0]);



  /* ---------- Couverture : ce qu'on a vu (CM 1–4), ce qu'on voit aujourd'hui. ---------- */
  const ROWS = [
    ['Ce qu’on prédit', 'un oui/non : spam ou pas (CM 4)', 'un oui/non : <b>chat ou chien</b>', 0],
    ['Le modèle', 'un score <b>b + w·x</b> : la frontière est une droite', '<b>pas de formule</b> : demander aux voisins (k-NN), puis poser des questions (arbre)', 1],
    ['Ce qu’on garde après l’entraînement', 'quelques nombres : b et w', 'k-NN : <b>tous les animaux</b> ; arbre : <b>ses questions</b>', 2],
    ['Régler sur la validation', 'λ (CM 3), le seuil (CM 4)', 'le nombre de voisins <b>k</b>, la <b>profondeur</b> de l’arbre', 4],
    ['La perte', 'MSE, log-loss', 'arbre : l’<b>impureté</b> (Gini) de chaque nœud', 8]];
  const coverBefore = `<div style="margin:6px 0 4px">
    <p style="margin:0 0 12px;font-size:17px">Même question qu’au CM 4 : <b>oui ou non ?</b> Mais quand la frontière n’est pas une droite, on change de modèle : <b>ressembler à ses voisins</b>, ou <b>répondre à une suite de questions</b>.</p>
    <div style="display:grid;grid-template-columns:minmax(110px,.8fr) 1fr 1fr;gap:0;border-top:2px solid ${INK};font-size:15px">
      <div style="padding:8px 6px"></div><div style="padding:8px 6px;font-weight:700;color:${GREY};font-size:13px">DÉJÀ VU · CM 1–4</div><div style="padding:8px 6px;font-weight:700;color:${RED};font-size:13px">AUJOURD’HUI · CM 5</div>
      ${ROWS.map(([k, a, b, ci]) => `<div style="padding:8px 6px;border-top:1px solid #e5e7eb;font-weight:700">${k}</div><div style="padding:8px 6px;border-top:1px solid #e5e7eb;color:#4a5060">${a}</div><button type="button" data-ci="${ci}" style="all:unset;cursor:pointer;padding:8px 6px;border-top:1px solid #e5e7eb;background:#e3f3f0">${b}</button>`).join('')}
    </div>
    <p style="margin:12px 0 0;color:${GREY}">On commence par vous : <button type="button" data-ci="0" style="all:unset;cursor:pointer;color:${RED};font-weight:700">introduction →</button></p></div>`;

  /* ---------- Cours magistral : introduction, I. k-NN, II. CART, III. synthèse.
     Chaque méthode suit le même fil : principe, formalisation, algorithme, exemple à la main,
     hyperparamètre, propriétés, code. Une question de vérification par grande étape. ---------- */
  // Version aérée pour les diapositives de cours : texte plus grand, plus d'espace.
  const bigTable = (head, rows) => `<div style="overflow-x:auto;max-width:100%"><table class="lab-bigtable" style="width:100%;max-width:none;border-collapse:collapse;font-size:clamp(14px,3.8vw,18px);line-height:1.5"><thead><tr>${head.map(h => `<th style="padding:12px 18px;text-align:left;border-bottom:2px solid ${INK}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td style="padding:14px 18px;vertical-align:top;border-bottom:1px solid #e5e7eb">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const box = (title, html, bg = '#ffffff') => `<div style="border:1.5px solid #d1d5db;border-radius:14px;padding:20px 24px;background:${bg};font-size:clamp(15px,3.8vw,18px);line-height:1.8">${title ? `<b style="color:${RED};display:block;margin-bottom:8px">${title}</b>` : ''}${html}</div>`;
  const grid = (items, min = 300) => `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(${min}px,1fr));gap:24px">${items.join('')}</div>`;
  /* ---------- Figures du cours magistral. ---------- */
  const svgBox = (into, maxW) => { const d = L.el('div'); d.style.cssText = `max-width:${maxW}px;margin:0 auto`; into.append(d); return d; };
  const legend = items => `<div style="display:flex;gap:18px;justify-content:center;flex-wrap:wrap;font-size:14px;margin-top:4px">${items.map(([c, t, dash]) => `<span><svg width="26" height="10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="${c}" stroke-width="3" ${dash ? 'stroke-dasharray="5 4"' : ''}/></svg> ${t}</span>`).join('')}</div>`;
  // Gini et entropie en fonction de p.
  function impurityPlot(into) {
    const f = K.frame(svgBox(into, 420), {x: [0, 1], y: [0, 1], w: 320, h: 200, xticks: .25, yticks: .25, xfmt: v => fr(v, 2), yfmt: v => fr(v, 2), xl: 'p : proportion de chiens dans le nœud', yl: 'impureté', label: 'Gini et entropie en fonction de p', layers: ['c'], noclip: ['c']});
    const pts = fn => Array.from({length: 101}, (_, i) => i / 100).map(p => `${f.X(p)},${f.Y(fn(p))}`).join(' ');
    const H = p => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p));
    f.layer('c').innerHTML = `<polyline points="${pts(p => 2 * p * (1 - p))}" fill="none" stroke="${RED}" stroke-width="3"/>` +
      `<polyline points="${pts(H)}" fill="none" stroke="${BLUE}" stroke-width="3" stroke-dasharray="7 5"/>` +
      [[0, '0', 10, -8, 'start'], [.2, '0,32', 12, 18, 'start'], [.5, '0,5', 0, 22, 'middle']].map(([p, t, dx, dy, a]) => {
        const x = f.X(p), y = f.Y(2 * p * (1 - p));
        return `<circle cx="${x}" cy="${y}" r="5.5" fill="${RED}" stroke="#fff" stroke-width="2"/><text x="${x + dx}" y="${y + dy}" font-size="13" font-weight="700" fill="${RED}" text-anchor="${a}">${t}</text>`;
      }).join('');
    (into.lastChild).insertAdjacentHTML('beforeend', legend([[RED, 'Gini 2p(1 − p)'], [BLUE, 'entropie', true]]));
  }
  // Données simulées : chats au centre, chiens autour, 15 % d'étiquettes bruitées.
  function noisyAnimals(seed, n) {
    const r = window.LabFit.rng(seed);
    return Array.from({length: n}, () => {
      const x1 = 2 + 11 * r(), x2 = 8 * r(), inside = ((x1 - 6.5) / 2.6) ** 2 + ((x2 - 4.5) / 2.2) ** 2 < 1;
      let y = inside ? 0 : 1; if (r() < .15) y = 1 - y;
      return {x1, x2, y};
    });
  }
  let depthCache = null;
  function depthCurve() {
    if (depthCache) return depthCache;
    const tr = noisyAnimals(2, 150), va = noisyAnimals(102, 3000);
    const err = (t, P) => P.filter(a => (M.prob(t, a) >= .5 ? 1 : 0) !== a.y).length / P.length;
    return (depthCache = Array.from({length: 10}, (_, i) => { const t = M.cart(tr, {depth: i + 1}); return {d: i + 1, tr: err(t, tr), va: err(t, va)}; }));
  }
  function depthPlot(into) {
    const c = depthCurve(), best = c.reduce((b, x) => (x.va < b.va ? x : b), c[0]);
    const f = K.frame(svgBox(into, 460), {x: [1, 10], y: [0, .4], w: 360, h: 210, xticks: 1, yticks: .1, xfmt: v => v, yfmt: v => fr(v * 100, 0) + ' %', xl: 'profondeur de l’arbre', yl: 'erreur', label: 'Erreur d’apprentissage et de validation selon la profondeur', layers: ['c'], noclip: ['c']});
    const line = (k, col, dash) => `<polyline points="${c.map(x => `${f.X(x.d)},${f.Y(x[k])}`).join(' ')}" fill="none" stroke="${col}" stroke-width="3" ${dash ? 'stroke-dasharray="7 5"' : ''}/>` + c.map(x => `<circle cx="${f.X(x.d)}" cy="${f.Y(x[k])}" r="3.5" fill="${col}"/>`).join('');
    f.layer('c').innerHTML = `<line x1="${f.X(best.d)}" x2="${f.X(best.d)}" y1="${f.Y(0)}" y2="${f.Y(.4)}" stroke="${GREEN}" stroke-width="2" stroke-dasharray="4 4"/>` +
      `<text x="${f.X(best.d) + 6}" y="${f.Y(.38)}" font-size="12" font-weight="700" fill="${GREEN}">profondeur choisie : ${best.d}</text>` +
      `<text x="${f.X(1.1)}" y="${f.Y(.015)}" font-size="12" fill="${GREY}">← biais</text><text x="${f.X(9.9)}" y="${f.Y(.015)}" font-size="12" fill="${GREY}" text-anchor="end">variance →</text>` +
      line('tr', BLUE, true) + line('va', RED, false);
    into.lastChild.insertAdjacentHTML('beforeend', legend([[BLUE, 'apprentissage', true], [RED, 'validation']]) + `<p style="text-align:center;color:${GREY};font-size:13px;margin:4px 0 0">150 animaux simulés, 15 % d’étiquettes bruitées ; validation sur 3 000.</p>`);
  }
  // Boules de rayon 1 : Manhattan (losange), euclidienne (cercle), Tchebychev (carré).
  function ballsPlot(into) {
    const s = 64, cx = 110, cy = 100, X = v => cx + v * s, Y = v => cy - v * s;
    into.insertAdjacentHTML('beforeend', `<div style="max-width:240px;margin:0 auto"><svg viewBox="0 0 220 210" role="img" aria-label="Points à distance 1 de l’origine pour trois distances">
      <line x1="${X(-1.45)}" x2="${X(1.45)}" y1="${cy}" y2="${cy}" stroke="#cbd5e1"/><line x1="${cx}" x2="${cx}" y1="${Y(1.45)}" y2="${Y(-1.45)}" stroke="#cbd5e1"/>
      <rect x="${X(-1)}" y="${Y(1)}" width="${2 * s}" height="${2 * s}" fill="none" stroke="${GREY}" stroke-width="2.5"/>
      <circle cx="${cx}" cy="${cy}" r="${s}" fill="none" stroke="${RED}" stroke-width="3"/>
      <polygon points="${X(1)},${cy} ${cx},${Y(1)} ${X(-1)},${cy} ${cx},${Y(-1)}" fill="none" stroke="${BLUE}" stroke-width="3" stroke-dasharray="6 4"/>
      <circle cx="${cx}" cy="${cy}" r="3.5" fill="${INK}"/><text x="${X(1) + 4}" y="${cy + 14}" font-size="12" fill="${GREY}">1</text>
    </svg>${legend([[BLUE, 'Manhattan', true], [RED, 'euclidienne'], [GREY, 'Tchebychev']])}<p style="text-align:center;color:${GREY};font-size:13px;margin:6px 0 0">Points à distance 1 du centre.</p></div>`);
  }

  const lead = html => `<p style="margin:0 0 10px">${html}</p>`;
  const algo = (title, lines) => card(`<b>${title}</b><ol style="margin:8px 0 0;padding-left:1.4em;line-height:1.75">${lines.map(l => `<li>${l}</li>`).join('')}</ol>`, '#fafafa');
  const def = (title, html) => card(`<b style="color:${RED}">${title}</b><div style="margin-top:6px;line-height:1.65">${html}</div>`, '#ffffff');
  const keep = html => card(`<b>À retenir.</b> ${html}`, '#e3f3f0');
  // Les quatre animaux connus, l'inconnu, et la boule des k plus proches voisins (en unités des données).
  function knnFigure(into, {k = 0, metric = 'euc', labels = true, pts = HAND} = {}) {
    into.style.maxWidth = '380px';
    const f = handPlot(into, {labels, pts});
    if (k) {
      const d = metric === 'euc' ? euc : man, ds = pts.map(d).sort((a, b) => a - b), r = k < ds.length ? (ds[k - 1] + ds[k]) / 2 : ds[k - 1] + .3;
      const shape = metric === 'euc'
        ? `<ellipse cx="${f.X(Q.x1)}" cy="${f.Y(Q.x2)}" rx="${f.X(Q.x1 + r) - f.X(Q.x1)}" ry="${f.Y(Q.x2) - f.Y(Q.x2 + r)}"/>`
        : `<polygon points="${[[r, 0], [0, r], [-r, 0], [0, -r]].map(([a, b]) => `${f.X(Q.x1 + a)},${f.Y(Q.x2 + b)}`).join(' ')}"/>`;
      f.layer('l').innerHTML = `<g fill="${RED}" fill-opacity=".07" stroke="${RED}" stroke-width="1.6" stroke-dasharray="5 4">${shape}</g>`;
    }
    return f;
  }

  const chapters = [
    {title: 'Introduction', minutes: 5, question: 'Pourquoi changer de modèle ?', steps: [
      {title: 'Où en est-on ?', free: true, prompt: 'Depuis le CM 1, nos modèles sont <b>linéaires</b> : \\(b+w^{\\top}x\\). La frontière est un <b>hyperplan</b>.',
        render(ctx) {
          ctx.visual.innerHTML = cols(fig('cart-donnees.svg', 'Les 46 animaux du cours : chats au centre, chiens autour', 'Les 46 animaux : poids et pelage.'),
            def('Constat', 'Les chats sont <b>entourés</b> par les chiens : de chaque côté d’une droite, il reste des chiens.') +
            `<div style="margin-top:12px">${def('Non linéaire', 'Une relation ou une structure qu’une transformation linéaire simple ne peut pas représenter.')}</div>`, 1.2);
        }},
      {title: 'Objectifs et plan', free: true, prompt: 'Deux méthodes <b>non paramétriques</b>, qui reposent sur la géométrie des données plutôt que sur un vecteur de poids.',
        render(ctx) {
          ctx.visual.innerHTML = cols(table(['', 'Paramétrique', 'Non paramétrique'], [
            ['Exemples', 'régression linéaire, logistique', 'k-NN, arbre'],
            ['Gardé pour prédire', 'quelques nombres appris', 'les points (k-NN), les nœuds (arbre)'],
            ['Avec plus de données', 'toujours autant de nombres', 'ce qui est gardé peut grossir'],
            ['Réglage choisi sur la validation', 'λ (CM 3), seuil (CM 4)', 'k, profondeur']]),
            card(`<b>Plan</b><ol style="margin:8px 0 0;padding-left:1.4em;line-height:1.8"><li><b>k plus proches voisins</b> : principe, définition, distances, mise à l’échelle, choix de k.</li><li><b>Arbres de décision (CART)</b> : principe, définition, critère de découpe, algorithme, régression, élagage.</li><li><b>Synthèse</b> : comparer les deux méthodes.</li></ol>`, '#fafafa'), 1.4);
        }}
    ]},

    /* ================= I. k plus proches voisins ================= */
    {title: 'I.1 k-NN · Principe', minutes: 4, question: 'Prédire comme ses voisins.', steps: [
      {title: 'Prédire comme ses voisins', free: true, prompt: 'On regarde les <b>k animaux connus les plus proches</b> et on prend leur classe majoritaire.',
        render(ctx) {
          const d = K.duo(ctx, 24), l = K.half(d, 340), r = K.half(d, 260);
          knnFigure(l, {k: 3, labels: false, pts: HAND.map(a => (a.x1 === 9 ? {x1: 10, x2: 3, y: 1} : a))});
          r.innerHTML = card(list(['Données connues : 2 chats, 2 chiens.', 'Nouvel animal <b>?</b> : 6 kg, pelage 3 cm.', 'Avec \\(k=3\\) : on garde les 3 plus proches (zone en pointillés) et on fait <b>voter</b>.', 'En régression, on prend la <b>moyenne</b> des voisins au lieu du vote.']));
        }}
    ]},
    {title: 'I.2 k-NN · Définition et algorithme', minutes: 7, question: 'Écrire la règle de décision.', steps: [
      {title: 'Définition', free: true, prompt: 'Données d’apprentissage \\(\\mathcal D_n=\\{(X_1,Y_1),\\dots,(X_n,Y_n)\\}\\), \\(X_i\\in\\mathbb R^p\\). Une distance \\(d\\) sur \\(\\mathbb R^p\\). Un entier \\(k\\ge1\\).',
        render(ctx) {
          ctx.visual.innerHTML = def('Voisinage', 'On note \\(\\mathcal V_k(x)\\) l’ensemble des indices des \\(k\\) observations les plus proches de \\(x\\) :\\[\\mathcal V_k(x)=\\{i_1,\\dots,i_k\\}\\quad\\text{avec}\\quad d(x,X_{i_1})\\le\\dots\\le d(x,X_{i_k})\\le d(x,X_j)\\ \\ \\forall j\\notin\\mathcal V_k(x)\\]') +
            `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-top:12px">` +
            def('Classification : vote majoritaire', '\\[\\hat y(x)=\\arg\\max_{c}\\ \\sum_{i\\in\\mathcal V_k(x)}\\mathbb 1\\{Y_i=c\\}\\]') +
            def('Régression : moyenne locale', '\\[\\hat y(x)=\\frac1k\\sum_{i\\in\\mathcal V_k(x)}Y_i\\]') + `</div>`;
        }},
      {title: 'Algorithme', free: true, prompt: 'Le k-NN est un algorithme <b>paresseux</b> : l’entraînement ne fait que mémoriser, tout le calcul a lieu au moment de prédire.',
        render(ctx) {
          ctx.visual.innerHTML = cols(
            algo('Entraînement', ['Stocker \\(\\mathcal D_n\\).', 'Stocker la moyenne et l’écart-type de chaque variable, pour standardiser les nouveaux points.']) +
            `<div style="margin-top:12px">${algo('Prédiction pour un nouveau \\(x\\)', ['Calculer \\(d(x,X_i)\\) pour \\(i=1,\\dots,n\\).', 'Garder les \\(k\\) plus petites distances : \\(\\mathcal V_k(x)\\).', 'Renvoyer le vote majoritaire (ou la moyenne) des \\(Y_i\\), \\(i\\in\\mathcal V_k(x)\\).'])}</div>`,
            def('Coût', 'Entraînement : rien.<br>Prédiction : \\(n\\) distances, soit \\(\\approx n\\times p\\) opérations, et toutes les données en mémoire.') +
            `<div style="margin-top:12px">${def('En cas d’égalité', '\\(k\\) impair en binaire, ou départager par le plus proche.')}</div>`, 1.3);
        }}
    ]},
    {title: 'I.3 k-NN · Distances', minutes: 8, question: 'Le voisinage dépend de la distance choisie.', steps: [
      {title: 'Distances usuelles', free: true, prompt: 'Le « plus proche » n’a de sens qu’une fois la distance choisie. Le choix dépend de la nature des données.',
        render(ctx) {
          ctx.visual.innerHTML = cols(table(['Distance', 'Formule', 'Pour…'], [
            ['Euclidienne', '\\(\\sqrt{\\sum_j(x_j-x_j\')^2}\\)', 'des mesures de même échelle'],
            ['Manhattan', '\\(\\sum_j|x_j-x_j\'|\\)', 'un déplacement sur une grille, données creuses'],
            ['Minkowski', '\\(\\big(\\sum_j|x_j-x_j\'|^q\\big)^{1/q}\\)', 'généraliser les deux précédentes (\\(q=1,2\\))'],
            ['Tchebychev', '\\(\\max_j|x_j-x_j\'|\\)', 'le plus grand écart compte seul'],
            ['Cosinus', '\\(1-\\dfrac{x^{\\top}x\'}{\\|x\\|\\,\\|x\'\\|}\\)', 'la direction plutôt que la taille, textes'],
            ['Hamming', 'nombre de positions différentes', 'des codes de même longueur'],
            ['Jaccard, Dice', 'à partir de \\(|A\\cap B|\\) et \\(|A\\cup B|\\)', 'des ensembles'],
            ['Haversine', 'distance sur une sphère', 'des latitudes et longitudes']]), '<div data-balls></div>', 2.2);
          ballsPlot(ctx.visual.querySelector('[data-balls]'));
        }},
      {title: 'Exemple à la main', free: true, prompt: 'Animaux connus (poids, pelage) : chat \\((4,5)\\), chat \\((5,4)\\), chien \\((9,3)\\), chien \\((7,2)\\). Nouvel animal \\(x=(6,3)\\).',
        render(ctx) {
          const d = K.duo(ctx, 24), l = K.half(d, 340), r = K.half(d, 300);
          knnFigure(l, {k: 3});
          r.innerHTML = table(['Animal', 'Euclidienne'], HAND.map(a => [`${a.y ? 'chien' : 'chat'} (${a.x1} ; ${a.x2})`, `\\(\\sqrt{${(a.x1 - Q.x1) ** 2}+${(a.x2 - Q.x2) ** 2}}\\approx${fr(euc(a), 2)}\\)`])) +
            `<div style="margin-top:12px">${card('\\(k=1\\) : égalité entre chat \\((5,4)\\) et chien \\((7,2)\\), tous deux à \\(1{,}41\\) : il faut une règle pour départager.<br>\\(k=3\\) : \\(1{,}41\\), \\(1{,}41\\), \\(2{,}83\\) → 2 chats, 1 chien : <b>chat</b>.')}</div>`;
        }},
      {title: 'Et avec Manhattan ?', prompt: 'Même exemple, distance de Manhattan \\(|x_1-x_1\'|+|x_2-x_2\'|\\). Que prédit le k-NN avec \\(k=3\\) ?',
        render(ctx) {
          const d = K.duo(ctx, 24), l = K.half(d, 340), r = K.half(d, 260);
          knnFigure(l, {k: 3, metric: 'man'});
          r.innerHTML = table(['Animal', 'Manhattan'], HAND.map(a => [`${a.y ? 'chien' : 'chat'} (${a.x1} ; ${a.x2})`, `${Math.abs(a.x1 - Q.x1)} + ${Math.abs(a.x2 - Q.x2)} = ${man(a)}`]));
          ctx.choices([
            {text: 'Chien', right: true, why: 'Les 3 plus proches sont à 2, 2 et 3 : chat \\((5,4)\\), chien \\((7,2)\\), chien \\((9,3)\\). Vote : <b>chien</b>, alors que la distance euclidienne donnait chat. <b>La distance fait partie du modèle.</b> La boule de Manhattan est un losange.'},
            {text: 'Chat', why: 'C’était la réponse avec la distance euclidienne. Ici le chat \\((4,5)\\) est à \\(2+2=4\\), plus loin que le chien \\((9,3)\\) à \\(3\\).'},
            {text: 'Égalité', why: 'Avec \\(k=3\\) impair et deux classes, le vote ne peut pas être nul.'}]);
        }}
    ]},
    {title: 'I.4 k-NN · Choix de k', minutes: 5, question: 'k règle le compromis biais/variance.', steps: [
      {title: 'Biais et variance', prompt: 'Pourquoi un k-NN à \\(k=1\\) a-t-il toujours 100 % sur les données d’apprentissage ?',
        render(ctx) {
          const d = K.duo(ctx, 20);
          [[1, 'k = 1 : la frontière suit chaque point. Peu de biais, <b>beaucoup de variance</b>.'], [15, 'k = 15 : frontière lisse. Peu de variance, <b>plus de biais</b>.']].forEach(([k, cap]) => {
            const h = K.half(d, 240); h.style.maxWidth = '280px';
            K.scatter({visual: h}, {pool: C.train, unitPx: 21, state: {k, rings: false, lattice: true}, latticeKey: () => 'cm5k' + k});
            h.insertAdjacentHTML('beforeend', `<p style="text-align:center;margin:6px 0 0;font-size:15px">${cap}</p>`);
          });
          ctx.visual.insertAdjacentHTML('beforeend', `<div style="margin-top:16px">${card('<b>Choix de k</b> : par <b>validation croisée</b>, comme λ au CM 3. Jamais sur le test, jamais sur l’erreur d’apprentissage.', '#fafafa')}</div>`);
          ctx.choices([
            {text: 'Chaque point d’apprentissage est son propre plus proche voisin', right: true, why: 'Distance 0 : le point se prédit lui-même (sauf doublons de classes différentes). L’erreur d’apprentissage ne dit donc rien ; il faut une validation.'},
            {text: 'Parce que k = 1 a le moins de biais possible', why: 'Peu de biais, oui, mais la raison du 100 % est plus simple : chaque point est à distance 0 de lui-même.'},
            {text: 'Parce que les données sont standardisées', why: 'La standardisation ne change pas le fait qu’un point est à distance 0 de lui-même.'}]);
        }}
    ]},
    {title: 'I.5 k-NN · Propriétés et code', minutes: 5, question: 'Quand l’utiliser, et comment.', steps: [
      {title: 'Avantages et limites', free: true, prompt: 'Une méthode simple, fondée sur les distances, dont la qualité dépend de la géométrie des données.',
        render(ctx) {
          ctx.visual.innerHTML = bigTable(['Avantages', 'Limites'], [
            ['aucun apprentissage, une seule idée', 'prédiction coûteuse : \\(n\\) distances'],
            ['frontières de forme quelconque', 'toutes les données à garder'],
            ['classification et régression', 'sensible aux unités et aux variables inutiles'],
            ['un seul réglage : \\(k\\) (et la distance)', 'fragile en haute dimension']]) +
            `<div style="margin-top:24px">${box('Piège : la haute dimension', '\\(n=1000\\) points, \\(k=10\\) : le cube des 10 voisins a pour côté \\(0{,}1\\) si \\(d=2\\), mais \\(0{,}955\\) si \\(d=100\\). Les voisins ne sont plus proches.', '#fafafa')}</div>`;
        }},
      {title: 'En pratique', free: true, prompt: 'Standardisation et k-NN dans un même <code>Pipeline</code>.',
        render(ctx) {
          ctx.visual.innerHTML = code(`from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import GridSearchCV

modele = make_pipeline(StandardScaler(), KNeighborsClassifier(metric="euclidean"))
grille = {"kneighborsclassifier__n_neighbors": [1, 3, 5, 7, 9, 15]}
recherche = GridSearchCV(modele, grille, cv=5).fit(X_train, y_train)
recherche.best_params_, recherche.score(X_test, y_test)`);
        }}
    ]},

    /* ================= II. Arbres de décision (CART) ================= */
    {title: 'II.1 Arbre · Principe', minutes: 5, question: 'Décider par une suite de questions.', steps: [
      {title: 'Une suite de questions', free: true, prompt: 'Le k-NN garde toutes les données. Un arbre ne garde que des <b>questions</b> « variable &lt; seuil ? » ; chaque suite de réponses mène à une <b>feuille</b>.',
        render(ctx) {
          ctx.visual.innerHTML = cols(fig('cart-arbre.svg', 'Le découpage du plan et l’arbre binaire correspondant', 'Le découpage du plan et l’arbre binaire correspondant.'),
            card(list(['Chaque question coupe le plan par une droite <b>parallèle à un axe</b>.', 'Chaque feuille est un <b>rectangle</b> du plan.', 'L’arbre est <b>appris à partir des données</b> : l’algorithme choisit les questions.'])) +
            `<div style="margin-top:12px">${card('<b>À ne pas confondre</b> avec l’arbre de l’aide à la décision, dessiné à la main pour choisir une action : ici, l’arbre est <b>appris</b> pour <b>prédire</b>.', '#fafafa')}</div>`, 1.3);
        }}
    ]},
    {title: 'II.2 Arbre · Définition', minutes: 6, question: 'Notations et définition de CART.', steps: [
      {title: 'Notations', free: true, prompt: '<b>CART</b> = <i>Classification And Regression Trees</i> (Breiman et al., 1984), la méthode la plus répandue.',
        render(ctx) {
          const ul = items => `<ul style="margin:0;padding-left:1.2em">${items.map(t => `<li style="margin:6px 0">${t}</li>`).join('')}</ul>`;
          ctx.visual.innerHTML = grid([
            box('Cadre général', ul(['On explique \\(Y\\) par \\(p\\) variables \\(X_1,\\dots,X_p\\).', '\\(Y\\) peut avoir un nombre quelconque de modalités.', 'Les variables explicatives peuvent être qualitatives et/ou quantitatives.'])),
            box('Ici : discrimination binaire', ul(['\\(Y\\in\\{-1,1\\}\\) : chat ou chien.', 'Deux variables quantitatives : poids, pelage.', '\\(n\\) observations \\((X_i,Y_i)\\), \\(X_i\\in\\mathbb R^2\\).']))], 320);
        }},
      {title: 'Définition : arbre binaire', free: true, prompt: 'Un arbre de décision CART est :',
        render(ctx) {
          ctx.visual.innerHTML = cols(card(list(['un algorithme de <b>moyennage local par partition</b> : moyenne en régression, vote majoritaire en discrimination ;', 'une méthode construisant la partition par <b>divisions successives</b> ;', 'utilisant des <b>hyperplans orthogonaux aux axes</b> de \\(\\mathbb R^p\\) ;', 'dépendant des données \\((X_i,Y_i)\\).'])) +
            `<div style="margin-top:12px">${def('Prédiction', 'Les feuilles \\(R_1,\\dots,R_M\\) forment une partition de l’espace. Pour \\(x\\in R_m\\) : vote majoritaire (classification) ou moyenne (régression) des \\(Y_i\\) tels que \\(X_i\\in R_m\\).')}</div>`,
            fig('cart-partitions.svg', 'Deux partitions du plan par des coupes parallèles aux axes', 'Deux partitions par des divisions parallèles aux axes.'), 1);
        }}
    ]},
    {title: 'II.3 Arbre · Critère de découpe', minutes: 12, question: 'Comment choisir les découpes ?', steps: [
      {title: 'Découper un nœud', free: true, prompt: 'À chaque étape, on cherche un couple \\((j,s)\\), une variable et un seuil, qui coupe un nœud \\(\\mathcal N\\) en deux nœuds fils :',
        render(ctx) {
          ctx.visual.innerHTML = def('Deux fils', '\\[\\mathcal N_1(j,s)=\\{X\\in\\mathcal N\\mid X_j\\le s\\}\\qquad\\mathcal N_2(j,s)=\\{X\\in\\mathcal N\\mid X_j>s\\}\\]') +
            `<div style="margin-top:12px">${card(list(['\\(j\\in\\{1,\\dots,p\\}\\) : quelle variable.', '\\(s\\) : un seuil, pris au milieu de deux valeurs observées consécutives de \\(X_j\\) ; seuls ces seuils changent la partition. Une division est <b>admissible</b> si aucun des deux fils n’est vide.', 'Nombre de divisions admissibles : variable quantitative ou ordinale à \\(m\\) valeurs distinctes : \\(m-1\\) ; variable nominale à \\(m\\) modalités : \\(2^{m-1}-1\\).', 'La sélection de \\((j,s)\\) optimise un critère qui mesure l’<b>impureté</b> des deux fils.']))}</div>`;
        }},
      {title: 'Impureté', free: true, prompt: 'L’impureté mesure à quel point un nœud est <b>mélangé</b> : 0 s’il ne contient qu’une classe, maximale s’il en contient autant de chaque. \\(p\\) : proportion de chiens dans le nœud.',
        render(ctx) {
          ctx.visual.innerHTML = cols('<div data-imp></div>', def('Gini', '\\[\\mathcal I(\\mathcal N)=2\\,p(\\mathcal N)\\big(1-p(\\mathcal N)\\big)\\]<table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:15px"><tr style="color:#6e7380"><td>nœud de 10</td><td>\\(p\\)</td><td>Gini</td></tr><tr><td>10 chats</td><td>0</td><td><b>0</b></td></tr><tr><td>2 chiens, 8 chats</td><td>0,2</td><td><b>0,32</b></td></tr><tr><td>5 chiens, 5 chats</td><td>0,5</td><td><b>0,5</b></td></tr></table>') + `<div style="margin-top:12px">${def('Entropie', '\\[\\mathcal H(\\mathcal N)=-p\\log_2p-(1-p)\\log_2(1-p)\\]Même forme, autre échelle (maximum 1). Les deux choisissent presque toujours la même coupe.')}</div>`, 1);
          impurityPlot(ctx.visual.querySelector('[data-imp]'));
        }},
      {title: 'Gain d’impureté', free: true, prompt: 'Une coupe est bonne si ses deux fils sont <b>plus purs</b> que le nœud, en tenant compte de leur taille.',
        render(ctx) {
          ctx.visual.innerHTML = box('Gain d’impureté', 'On choisit le couple \\((j,s)\\) qui <b>maximise</b>\\[\\Delta(\\mathcal I)=\\mathbb P(\\mathcal N)\\,\\mathcal I(\\mathcal N)-\\Big(\\mathbb P(\\mathcal N_1)\\,\\mathcal I(\\mathcal N_1)+\\mathbb P(\\mathcal N_2)\\,\\mathcal I(\\mathcal N_2)\\Big)\\]\\(\\mathbb P(\\mathcal N)\\) : proportion des observations dans le nœud \\(\\mathcal N\\).');
        }},
      {title: 'Exemple : calcul d’un gain', free: true, prompt: 'Un nœud de 10 animaux, 5 chiens et 5 chats. Deux coupes candidates. On prend \\(\\mathbb P(\\mathcal N)=1\\).',
        render(ctx) {
          ctx.visual.innerHTML = bigTable(['', 'Fils 1', 'Fils 2', 'Gini de chaque fils', 'Gain \\(\\Delta\\)'], [
            ['<b>Coupe A</b>', '4 chiens, 1 chat', '1 chien, 4 chats', '\\(2\\times0{,}8\\times0{,}2=0{,}32\\)', '\\(0{,}5-0{,}32=\\mathbf{0{,}18}\\)'],
            ['<b>Coupe B</b>', '3 chiens, 3 chats', '2 chiens, 2 chats', '\\(2\\times0{,}5\\times0{,}5=0{,}5\\)', '\\(0{,}5-0{,}5=0\\)']]) +
            `<div style="margin-top:24px">${grid([
              box('Nœud de départ', 'Gini \\(=0{,}5\\). Chaque fils pèse \\(\\tfrac5{10}\\).'),
              box('Conclusion', 'On garde la <b>coupe A</b>. La coupe B ne purifie rien : ses fils sont aussi mélangés que le nœud.', '#e3f3f0')], 300)}</div>`;
        }},
      {title: 'Exemple : les 46 animaux', prompt: 'Sur les 46 animaux, \\(\\mathcal I(\\mathcal N)=0{,}485\\). Deux découpes candidates, gauche : poids &lt; 7 kg ; droite : pelage &lt; 4,25 cm. Laquelle choisir ?',
        render(ctx) {
          ctx.visual.innerHTML = cols(fig('cart-gini.svg', 'Deux découpes candidates : poids inférieur à 7 kg à gauche, pelage inférieur à 4,25 cm à droite'),
            table(['', '\\(\\mathbb P(\\mathcal N_1)\\)', '\\(\\mathcal I(\\mathcal N_1)\\)', '\\(\\mathbb P(\\mathcal N_2)\\)', '\\(\\mathcal I(\\mathcal N_2)\\)'], [['Gauche', '30/46 ≈ 0,65', '0,498', '16/46 ≈ 0,35', '0,305'], ['Droite', '19/46 ≈ 0,41', '0,266', '27/46 ≈ 0,59', '0,483']]) +
            `<p style="margin:12px 0 0;line-height:1.6">\\(\\Delta=0{,}485-\\big(\\mathbb P(\\mathcal N_1)\\,\\mathcal I(\\mathcal N_1)+\\mathbb P(\\mathcal N_2)\\,\\mathcal I(\\mathcal N_2)\\big)\\)</p>`, 1.4);
          ctx.choices([
            {text: 'La découpe de droite (pelage)', right: true, why: 'Gauche : \\(0{,}485-(0{,}65\\times0{,}498+0{,}35\\times0{,}305)\\approx0{,}054\\). Droite : \\(0{,}485-(0{,}41\\times0{,}266+0{,}59\\times0{,}483)\\approx\\mathbf{0{,}09}\\). On choisit la découpe de droite.'},
            {text: 'La découpe de gauche (poids)', why: 'Ses deux fils restent très mélangés (0,498 et 0,305) : gain 0,054 seulement, contre 0,092 à droite.'},
            {text: 'Celle qui a le plus petit \\(\\mathcal I(\\mathcal N_1)\\)', why: 'Il faut pondérer les deux fils par leur proportion \\(\\mathbb P(\\mathcal N_k)\\) : c’est le gain qui décide.'}]);
        }}
    ]},
    {title: 'II.4 Arbre · Algorithme', minutes: 5, question: 'Construire l’arbre de proche en proche.', steps: [
      {title: 'Construction gloutonne', free: true, prompt: 'De la racine vers les feuilles, <b>récursivement</b>, sans revenir en arrière.',
        render(ctx) {
          ctx.visual.innerHTML = box('Construire(\\(\\mathcal N\\))', `<ol style="margin:0;padding-left:1.4em">${[
            'Si un critère d’arrêt est atteint (nœud pur, profondeur maximale, trop peu d’observations) : \\(\\mathcal N\\) devient une <b>feuille</b>.',
            'Sinon, pour chaque variable \\(j\\) et chaque seuil candidat \\(s\\) : calculer \\(\\Delta(\\mathcal I)\\).',
            'Garder le couple \\((j^*,s^*)\\) de plus grand gain.',
            'Construire(\\(\\mathcal N_1(j^*,s^*)\\)) puis Construire(\\(\\mathcal N_2(j^*,s^*)\\)).'].map(t => `<li style="margin:10px 0">${t}</li>`).join('')}</ol>`, '#fafafa') +
            `<div style="margin-top:24px">${box('', '<b>Glouton</b> : à chaque nœud, on prend la coupe qui purifie le plus <b>tout de suite</b>, sans regarder les coupes suivantes. Essayer tous les arbres possibles prendrait beaucoup trop de temps.')}</div>`;
        }},
      {title: 'Une division à chaque étape', free: true, prompt: 'Sur nos données : chaque étape ajoute une coupe parallèle à un axe, et l’arbre grandit d’un niveau.',
        render(ctx) {
          ctx.visual.innerHTML = `<figure style="margin:0 auto;max-width:980px"><img src="assets/lecture3/cart-etapes.svg" alt="Quatre étapes de découpage, la dernière coupe en gras" style="display:block;width:100%;height:auto;max-height:min(62vh,560px);object-fit:contain"><figcaption style="text-align:center;color:${GREY};font-size:15px;margin-top:10px">Quatre étapes de découpage : à chaque étape, une nouvelle coupe (en gras), donc une variable et un seuil \\(s_1, s_2, s_3, s_4\\).</figcaption></figure>`;
        }}
    ]},
    {title: 'II.5 Arbre · Cas de la régression', minutes: 5, question: 'Prédire un nombre.', steps: [
      {title: 'L’impureté devient la variance', free: true, prompt: 'L’impureté est la <b>variance</b> ; une feuille prédit la <b>moyenne</b>.',
        render(ctx) {
          ctx.visual.innerHTML = cols(
            def('Impureté', '\\[\\mathcal I(\\mathcal N)=\\frac1{|\\mathcal N|}\\sum_{i:X_i\\in\\mathcal N}\\big(Y_i-\\bar Y_{\\mathcal N}\\big)^2\\]') +
            `<div style="margin-top:12px">${def('Découpe', 'On choisit \\((j,s)\\) qui <b>minimise</b>\\[\\sum_{X_i\\in\\mathcal N_1}\\big(Y_i-\\bar Y_1\\big)^2+\\sum_{X_i\\in\\mathcal N_2}\\big(Y_i-\\bar Y_2\\big)^2\\]La MSE du CM 1, dans chaque fils.')}</div>`,
            fig('cart-regression.svg', 'Deux seuils candidats sur 14 chiens, avec la somme des carrés de chaque côté', 'Poids de 14 chiens selon leur taille. Gauche : 5,5 + 1 186,7 = 1 192,2. Droite : 12,7 + 237,5 = 250,2 : on choisit le seuil de droite.'), 1);
        }}
    ]},
    {title: 'II.6 Arbre · Profondeur et élagage', minutes: 8, question: 'Quand arrêter de couper ?', steps: [
      {title: 'L’arbre maximal', prompt: 'Pourquoi l’arbre maximal a-t-il toujours 100 % sur les données d’apprentissage ?',
        render(ctx) {
          ctx.visual.innerHTML = box('Quand arrêter de couper ? Trois options', `<ol style="margin:0;padding-left:1.4em">${['<b>Ne jamais s’arrêter</b> : arbre maximal. Risque : sur-apprentissage.', 'S’arrêter <b>avant</b> : critère d’arrêt (profondeur maximale, effectif minimal par feuille).', 'S’arrêter <b>après</b> : construire un grand arbre, puis le tailler (élagage). C’est l’option de CART.'].map(t => `<li style="margin:12px 0">${t}</li>`).join('')}</ol>`);
          ctx.choices([
            {text: 'Chaque feuille finit par être pure', right: true, why: 'On coupe tant qu’un nœud mélange les classes : chaque observation d’apprentissage finit dans une feuille de sa classe (sauf doublons de classes différentes). Comme pour le 1-NN, ce 100 % ne dit rien sur de nouvelles données.'},
            {text: 'Le Gini garantit la meilleure généralisation', why: 'Le Gini choisit les coupes sur l’apprentissage ; il ne voit pas de nouvelles données.'},
            {text: 'L’arbre a vu les données de test', why: 'Non : seulement l’apprentissage. C’est pourquoi ce 100 % est trompeur.'}]);
        }},
      {title: 'Biais, variance, élagage', free: true, prompt: 'La profondeur régule le compromis biais/variance, comme \\(k\\) pour le k-NN.',
        render(ctx) {
          ctx.visual.innerHTML = cols('<div data-depth></div>', box('Option 3 en détail : l’élagage (<i>pruning</i>)', `<ol style="margin:0;padding-left:1.4em">${['Construire un arbre maximal \\(\\mathcal T_{\\max}\\).', 'Extraire une suite d’arbres emboîtés \\(\\mathcal T_{\\max}=\\mathcal T_0\\supset\\mathcal T_1\\supset\\dots\\supset\\mathcal T_K\\) (racine seule).', 'Choisir un arbre de cette suite par <b>validation croisée</b>.'].map(t => `<li style="margin:8px 0">${t}</li>`).join('')}</ol>`, '#fafafa'), 1.2);
          depthPlot(ctx.visual.querySelector('[data-depth]'));
        }},
      {title: 'En pratique', free: true, prompt: 'La profondeur maximale se choisit par validation croisée.',
        render(ctx) {
          ctx.visual.innerHTML = code(`from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import GridSearchCV

arbre = DecisionTreeClassifier(criterion="gini", random_state=0)
grille = {"max_depth": [1, 2, 3, 4, 5, 6, None]}
recherche = GridSearchCV(arbre, grille, cv=5).fit(X_train, y_train)
recherche.best_params_, recherche.score(X_test, y_test)`) +
            `<p style="text-align:center;margin:12px 0 0">Pas de <code>StandardScaler</code> : un seuil ne dépend pas de l’unité.</p>`;
        }}
    ]},
    {title: 'II.7 Arbre · Avantages et limites', minutes: 3, question: 'Quand l’utiliser.', steps: [
      {title: 'Avantages et limites', free: true, prompt: 'Une méthode très interprétable, mais instable.',
        render(ctx) {
          ctx.visual.innerHTML = bigTable(['Avantages', 'Limites'], [
            ['se lit comme une suite de règles', 'frontières en escalier, parallèles aux axes'],
            ['pas de mise à l’échelle', 'surapprentissage si trop profond'],
            ['variables qualitatives et quantitatives', '<b>instable</b> : un point en moins peut changer tout l’arbre'],
            ['prédiction rapide', 'coupes gloutonnes : pas l’arbre optimal']]);
        }}
    ]},

    /* ================= III. Synthèse ================= */
    {title: 'III. Synthèse', minutes: 5, question: 'Comparer les deux méthodes.', steps: [
      {title: 'k-NN et CART', free: true, prompt: 'Avant de choisir : clarifier la <b>tâche</b> (classification ou régression), la <b>métrique</b> d’évaluation, et les <b>contraintes</b> (interprétabilité, coût).',
        render(ctx) {
          ctx.visual.innerHTML = table(['', 'k-NN', 'CART'], [
            ['Idée', 'ressembler à ses voisins', 'répondre à une suite de questions'],
            ['Entraînement', 'mémoriser les données', 'coupes gloutonnes (gain de Gini ou de variance)'],
            ['Prédiction', 'vote ou moyenne des \\(k\\) voisins', 'vote ou moyenne de la feuille'],
            ['Hyperparamètre', '\\(k\\) (et la distance)', 'profondeur, ou élagage'],
            ['Mise à l’échelle', 'indispensable', 'inutile'],
            ['Force', 'simple, frontières quelconques', 'très interprétable'],
            ['Limite', 'coût de prédiction, haute dimension', 'instabilité, surapprentissage']]);
        }},
      {title: 'CM 1 → CM 5', free: true, prompt: 'La même démarche, cinq modèles. TD 6 : arbres et distances à la main, puis k-NN contre arbre en code.',
        render(ctx) {
          ctx.visual.innerHTML = table(['', 'Modèle', 'Ce qu’on réduit', 'Entraînement', 'Choisi sur la validation'], [
            ['CM 1', 'droite b + wx', 'MSE', 'formule', '—'],
            ['CM 2', 'plusieurs variables', 'MSE', 'formule', 'variables, préparation'],
            ['CM 3', 'linéaire + pénalité', 'MSE + λ‖w‖²', 'formule ou itératif', 'degré, λ'],
            ['CM 4', 'σ(b + wᵀx)', 'log-loss', 'descente de gradient', 'seuil'],
            ['CM 5', 'k-NN, arbre', 'Gini, variance (arbre)', 'mémoriser ; coupes gloutonnes', 'k, profondeur']]);
        }}
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 05 plus', title: 'k-NN et arbres de décision', home: './#cm05', coverBefore, chapters}));
})();
