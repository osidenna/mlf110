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
    f.layer('p').innerHTML = HAND.map(a => `<g transform="translate(${f.X(a.x1)},${f.Y(a.x2)}) scale(1.1)">${window.Animals.head(a.y ? 'chien' : 'chat')}</g>`).join('') +
      `<g transform="translate(${f.X(Q.x1)},${f.Y(Q.x2)}) scale(1.25)">${window.Animals.head('inconnu')}</g>` + (o.labels ? HAND.map(a => `<text x="${f.X(a.x1) + 16}" y="${f.Y(a.x2) - 12}" font-size="12" fill="${GREY}">(${a.x1} ; ${a.x2})</text>`).join('') + `<text x="${f.X(Q.x1) + 16}" y="${f.Y(Q.x2) - 14}" font-size="12" font-weight="700" fill="${RED}">? (6 ; 3)</text>` : '');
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
    ['Le modèle', 'un score <b>b + w·x</b> : la frontière est une droite', '<b>pas de formule</b> : demander aux voisins (k-NN) ou poser des questions (arbre)', 0],
    ['Ce qu’on garde après l’entraînement', 'quelques nombres : b et w', 'k-NN : <b>tous les animaux</b> ; arbre : <b>ses questions</b>', 0],
    ['Les unités', 'la mise à l’échelle aide (CM 2, CM 3)', 'k-NN : <b>indispensable</b> ; arbre : inutile', 8],
    ['Régler sur la validation', 'λ (CM 3), le seuil (CM 4)', 'le nombre de voisins <b>k</b>, la <b>profondeur</b> de l’arbre', 5],
    ['La perte', 'MSE, log-loss', 'arbre : l’<b>impureté</b> (Gini) de chaque groupe', 2]];
  const coverBefore = `<div style="margin:6px 0 4px">
    <p style="margin:0 0 12px;font-size:17px">Même question qu’au CM 4 : <b>oui ou non ?</b> Mais quand la frontière n’est pas une droite, on change de modèle : <b>ressembler à ses voisins</b>, ou <b>répondre à une suite de questions</b>.</p>
    <div style="display:grid;grid-template-columns:minmax(110px,.8fr) 1fr 1fr;gap:0;border-top:2px solid ${INK};font-size:15px">
      <div style="padding:8px 6px"></div><div style="padding:8px 6px;font-weight:700;color:${GREY};font-size:13px">DÉJÀ VU · CM 1–4</div><div style="padding:8px 6px;font-weight:700;color:${RED};font-size:13px">AUJOURD’HUI · CM 5</div>
      ${ROWS.map(([k, a, b, ci]) => `<div style="padding:8px 6px;border-top:1px solid #e5e7eb;font-weight:700">${k}</div><div style="padding:8px 6px;border-top:1px solid #e5e7eb;color:#4a5060">${a}</div><button type="button" data-ci="${ci}" style="all:unset;cursor:pointer;padding:8px 6px;border-top:1px solid #e5e7eb;background:#e3f3f0">${b}</button>`).join('')}
    </div>
    <p style="margin:12px 0 0;color:${GREY}">On commence par vous : <button type="button" data-ci="0" style="all:unset;cursor:pointer;color:${RED};font-weight:700">partie 1, quand la droite ne suffit plus →</button></p></div>`;

  const chapters = [
    {title: 'Quand la droite ne suffit plus', minutes: 5, question: 'Pourquoi une droite ne peut-elle pas isoler une région entourée par l’autre classe ?', steps: [
      {title: 'Le refuge s’agrandit', prompt: 'Le même problème qu’au CM 4, avec quelques animaux de plus : les chats au centre, les chiens autour. Une droite peut-elle séparer les deux espèces ?',
        render(ctx) {
          ctx.visual.innerHTML = fig('cart-donnees.svg', 'Les 46 animaux du cours : chats au centre, chiens autour', 'Les 46 animaux du cours : poids et pelage.');
          ctx.choices([
            {text: 'Non : chaque côté de la droite garde des chiens', right: true, why: 'Une droite coupe le plan en deux demi-plans. Les chats sont <b>entourés</b> par les chiens : quel que soit le côté, il reste des chiens. La droite ne suit plus.'},
            {text: 'Oui, avec un bon seuil', why: 'Un seuil sur le score b + w·x reste une droite : il la déplace sans la plier.'},
            {text: 'Oui, si on standardise', why: 'Standardiser change les unités, pas la forme : une droite reste une droite.'}]);
        }},
      {title: 'Qu’est-ce que le non-linéaire ?', free: true, prompt: '<b>Non linéaire</b> : une relation ou une structure qu’une transformation linéaire simple ne peut pas représenter. Ces méthodes reposent sur des <b>distances</b>, des <b>voisinages</b> ou des <b>partitions</b>.',
        render(ctx) {
          ctx.visual.innerHTML = table(['', 'Paramétrique', 'Non paramétrique'], [
            ['Exemples', 'régression linéaire, logistique', 'k-NN, arbre'],
            ['Gardé pour prédire', 'quelques nombres appris', 'les points (k-NN), les nœuds (arbre)'],
            ['Avec plus de données', 'toujours autant de nombres', 'ce qui est gardé peut grossir'],
            ['Réglages choisis avant l’entraînement', 'oui : λ (CM 3)', 'oui : k, profondeur']]) +
            `<p style="text-align:center;margin:12px 0 0">On passe du <b>sous-espace</b> (linéaire) à la <b>géométrie des données</b> (non linéaire).</p>`;
        }}
    ]},

    {title: 'Arbres de décision (CART)', minutes: 10, question: 'Couper l’espace par une suite de questions simples : une variable, un seuil.', steps: [
      {title: 'Arbres de décision', free: true, prompt: '<b>CART</b> = <i>Classification And Regression Trees</i>, la méthode la plus répandue (CHAID et ID3 sont des alternatives). Classifieur et régresseur : mêmes principes, critères différents.',
        render(ctx) {
          ctx.visual.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;max-width:760px;margin:0 auto">` +
            card(`<b>Notations</b>${list(['On cherche à expliquer une variable \\(Y\\) par \\(p\\) variables explicatives \\(X_1,\\dots,X_p\\).', '\\(Y\\) peut avoir un nombre quelconque de modalités.', 'Les variables explicatives peuvent être qualitatives et/ou quantitatives.'])}`) +
            card(`<b>Ici : discrimination binaire</b>${list(['\\(Y\\in\\{-1,1\\}\\) : chat ou chien.', 'Deux variables quantitatives : poids, pelage.', '\\(n\\) observations \\((X_1,Y_1),\\dots,(X_n,Y_n)\\), \\(X_i\\in\\mathbb R^2\\).'])}`) + `</div>` +
            `<p style="text-align:center;margin:12px 0 0"><i>Approche par arbres :</i> trouver une <b>partition</b> de l’espace qui sépare au mieux les chats des chiens.</p>`;
        }},
      {title: 'Définition : arbre binaire', free: true, prompt: 'Un arbre de décision CART est :',
        render(ctx) {
          ctx.visual.innerHTML = card(list(['un algorithme de <b>moyennage local par partition</b> : moyenne en régression, vote majoritaire en discrimination ;', 'une méthode construisant la partition par <b>divisions successives</b> ;', 'utilisant des <b>hyperplans orthogonaux aux axes</b> de \\(\\mathbb R^p\\) ;', 'dépendant des données \\((X_i,Y_i)\\).'])) +
            `<div style="margin-top:12px">${fig('cart-partitions.svg', 'Deux partitions du plan par des coupes parallèles aux axes', 'Deux partitions par des divisions parallèles aux axes.')}</div>`;
        }},
      {title: 'Une division à chaque étape', free: true, prompt: 'À chaque étape, la méthode cherche une nouvelle division : <b>une variable</b> et <b>un seuil de coupure</b>.',
        render(ctx) {
          ctx.visual.innerHTML = fig('cart-etapes.svg', 'Quatre étapes de découpage, la dernière coupe en gras') + `<div style="margin-top:14px">${fig('cart-arbre.svg', 'Le découpage du plan et l’arbre binaire correspondant', 'Le découpage du plan et l’arbre binaire correspondant.')}</div>`;
        }},
      {title: 'Des questions qui découpent', prompt: 'Un arbre de profondeur 2, appris sur nos 24 animaux. Un animal pèse <b>8 kg</b> avec un pelage de <b>2 cm</b>. Suivez les questions : chat ou chien ?',
        render(ctx) {
          const d = K.duo(ctx), l = K.half(d, 330), r = K.half(d, 260);
          const sp = K.scatter({visual: l}, {pool: train, state: {k: 0, rings: false, lattice: true}, latticeKey: () => 't2', decision: (x1, x2) => (M.prob(T2, {x1, x2}) >= .5 ? 1 : 0)});
          const f = sp.frame;
          sp.set({extraLines: cutLines(f, cutsOf(T2)), marks: `<g transform="translate(${f.X(8)},${f.Y(2)}) scale(1.2)">${window.Animals.head('inconnu')}</g>`});
          treeSvg(r, T2);
          const dog = M.prob(T2, {x1: 8, x2: 2}) >= .5;
          ctx.choices([
            {text: 'Chat', right: !dog, why: dog ? 'Reprenez la première question, puis la seconde : on arrive dans une feuille « chien ».' : 'Les deux questions mènent à une feuille « chat ».'},
            {text: 'Chien', right: dog, why: dog ? 'Les deux questions mènent à une feuille « chien ». Chaque feuille est un <b>rectangle</b> du plan : l’arbre découpe l’espace par des coupes <b>parallèles aux axes</b>.' : 'Reprenez la première question, puis la seconde : on arrive dans une feuille « chat ».'}]);
        }},
    ]},

    {title: 'Choix des découpes', minutes: 15, question: 'Comment choisir les découpes ? Faut-il les stopper, et quand ?', steps: [
      {title: 'Une question = une variable et un seuil', prompt: `À chaque nœud, CART choisit une variable \\(j\\) et un seuil \\(s\\). Combien de questions différentes peut-il essayer pour la <b>première</b> coupe de nos 24 animaux ?`,
        render(ctx) {
          ctx.visual.innerHTML = card(`<p style="margin:0 0 8px;text-align:center">\\(\\mathcal N_1(j,s)=\\{x\\in\\mathcal N : x_j\\le s\\}\\qquad\\mathcal N_2(j,s)=\\{x\\in\\mathcal N : x_j> s\\}\\)</p><p style="margin:0">\\(j\\) : <b>quelle variable</b> (poids ou pelage). \\(s\\) : <b>le seuil</b>, entre deux valeurs observées. Avec 24 animaux, il y a ${new Set(train.map(a => a.x1)).size} poids différents et ${new Set(train.map(a => a.x2)).size} pelages différents.</p>`);
          ctx.choices([
            {text: String(NCAND), right: true, why: `Un seuil entre deux valeurs voisines : ${new Set(train.map(a => a.x1)).size - 1} pour le poids, ${new Set(train.map(a => a.x2)).size - 1} pour le pelage. CART les <b>essaie toutes</b> et garde celle qui rend les deux groupes les plus purs.`},
            {text: '2', why: '2 variables, mais pour chacune beaucoup de seuils possibles.'},
            {text: '48', why: '24 animaux × 2 variables compte les valeurs, pas les seuils entre deux valeurs différentes.'}]);
        }},
      {title: 'Critère de découpe', free: true, prompt: 'La sélection du couple \\((j,s)\\) optimise un critère qui mesure l’<b>impureté</b> des deux nœuds fils. L’impureté \\(\\mathcal I\\) d’un nœud doit être <b>faible</b> quand le nœud est homogène, <b>élevée</b> quand il est hétérogène.',
        render(ctx) {
          ctx.visual.innerHTML = card(`<p style="margin:0 0 8px"><b>L’idée : gain d’impureté.</b> On choisit le couple \\((j,s)\\) qui maximise</p><p style="text-align:center;margin:0">\\[\\Delta(\\mathcal I)=\\mathbb P(\\mathcal N)\\,\\mathcal I(\\mathcal N)-\\Big(\\mathbb P(\\mathcal N_1)\\,\\mathcal I\\big(\\mathcal N_1(j,s)\\big)+\\mathbb P(\\mathcal N_2)\\,\\mathcal I\\big(\\mathcal N_2(j,s)\\big)\\Big)\\]</p><p style="margin:8px 0 0;color:${GREY}">\\(\\mathbb P(\\mathcal N)\\) : proportion d’observations dans le nœud \\(\\mathcal N\\).</p>`);
        }},
      {title: 'Piocher deux animaux', prompt: 'Un groupe de 10 animaux. On en tire deux au hasard (avec remise). L’<b>impureté de Gini</b> est la chance qu’ils soient d’<b>espèces différentes</b>. Pour quel mélange est-elle la plus grande ?',
        render(ctx) {
          const box = L.el('div'); ctx.visual.append(box);
          const out = ctx.readout(), goal = ctx.goal('Trouvez le groupe le plus impur');
          ctx.slider({label: 'chiens sur 10', values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], value: 2, onInput: n => {
            const p = n / 10, g = 2 * p * (1 - p);
            box.innerHTML = heads(n, 10 - n, 34) + `<p style="text-align:center;margin:10px 0 0">chien puis chat : ${fr(p, 1)} × ${fr(1 - p, 1)} &nbsp;+&nbsp; chat puis chien : ${fr(1 - p, 1)} × ${fr(p, 1)} &nbsp;=&nbsp; <b>${fr(g, 2)}</b></p>`;
            out([['p (part de chiens)', fr(p, 1)], ['Gini = 2p(1 − p)', fr(g, 2)]]);
            if (n === 5) goal.met('Moitié-moitié : Gini = 0,5, le maximum. Un groupe d’une seule espèce donne 0 : il est <b>pur</b>, on ne peut pas tirer deux espèces différentes.');
          }});
        },
        details: String.raw`\[\mathcal I(\mathcal N)=2\,p(\mathcal N)\big(1-p(\mathcal N)\big)\]<p>\(p(\mathcal N)\) : part de chiens dans le nœud. 0 = pur, 0,5 = le plus mélangé.</p>`},
      {title: 'Les 46 animaux', prompt: 'Cas de la discrimination : \\(\\mathcal I(\\mathcal N)=2\\,p(\\mathcal N)\\big(1-p(\\mathcal N)\\big)\\). Sur les 46 animaux, \\(\\mathcal I(\\mathcal N)=0{,}485\\). Deux découpes candidates : laquelle choisir ?',
        render(ctx) {
          ctx.visual.innerHTML = fig('cart-gini.svg', 'Deux découpes candidates : poids inférieur à 7 kg à gauche, pelage inférieur à 4,25 cm à droite', 'Gauche : poids &lt; 7 kg. Droite : pelage &lt; 4,25 cm.') +
            `<div style="margin-top:10px">${table(['', '\\(\\mathcal I(\\mathcal N_1)\\)', '\\(\\mathcal I(\\mathcal N_2)\\)'], [['Gauche', '0,498', '0,305'], ['Droite', '0,266', '0,483']])}</div>`;
          ctx.choices([
            {text: 'La découpe de droite (pelage)', right: true, why: 'En pondérant par la taille des nœuds : \\(\\Delta(\\mathcal I)=0{,}054\\) à gauche, <b>0,092</b> à droite. On choisit la découpe de droite.'},
            {text: 'La découpe de gauche (poids)', why: 'Ses deux fils restent très mélangés (0,498 et 0,305) : gain 0,054 seulement, contre 0,092 à droite.'},
            {text: 'Celle qui a le plus petit \\(\\mathcal I(\\mathcal N_1)\\), sans calcul', why: 'Il faut pondérer les deux fils par leur proportion \\(\\mathbb P(\\mathcal N_k)\\) : c’est le gain qui décide.'}]);
        }},
      {title: 'Le gain d’une coupe', prompt: 'Un nœud de 10 animaux, 5 chiens et 5 chats (Gini 0,5). Deux coupes possibles. Laquelle choisir ?',
        render(ctx) {
          const side = (t, a, b) => card(`<b>${t}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">${card(heads(a[0], a[1], 26), '#fff')}${card(heads(b[0], b[1], 26), '#fff')}</div>`);
          ctx.visual.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;max-width:700px;margin:0 auto">${side('Coupe A', [4, 1], [1, 4])}${side('Coupe B', [3, 3], [2, 2])}</div>`;
          ctx.choices([
            {text: 'Coupe B', why: 'Coupe B : (3 chiens, 3 chats) et (2, 2) sont encore moitié-moitié, Gini 0,5 de chaque côté. Gain = 0,5 − 0,5 = 0 : elle ne purifie rien.'},
            {text: 'Coupe A', right: true, why: 'Coupe A : chaque côté a 4 animaux sur 5 d’une espèce, Gini = 2 × 0,8 × 0,2 = 0,32. Gain = 0,5 − (5/10 × 0,32 + 5/10 × 0,32) = <b>0,18</b>. Coupe B : gain 0. On garde la coupe au plus grand gain.'},
            {text: 'Les deux se valent', why: 'Comparez les Gini des deux côtés : B reste moitié-moitié.'}]);
        },
        details: String.raw`\[\Delta=\mathcal I(\mathcal N)-\Big(\tfrac{n_1}{n}\,\mathcal I(\mathcal N_1)+\tfrac{n_2}{n}\,\mathcal I(\mathcal N_2)\Big)\]<p>Chaque côté pèse selon sa taille : un petit groupe pur compte moins qu’un grand.</p>`}
    ]},

    {title: 'Cas de la régression', minutes: 5, question: 'Et si on prédit un nombre au lieu d’un oui/non ?', steps: [
      {title: 'Prédire un poids', prompt: 'En régression, l’impureté naturelle d’un nœud est sa <b>variance</b> : \\(\\mathcal I(\\mathcal N)=\\frac1{|\\mathcal N|}\\sum_{i:X_i\\in\\mathcal N}(Y_i-\\bar Y_{\\mathcal N})^2\\). Poids de 14 chiens selon leur taille : trouvez le seuil qui <b>minimise</b> la somme des carrés des deux côtés.',
        render(ctx) {
          const f = K.frame(ctx.visual, {x: [15, 80], y: [0, 48], w: 460, h: 260, xticks: 10, yticks: 10, xfmt: v => v, yfmt: v => v, xl: 'Taille (cm)', yl: 'Poids (kg)', label: 'Poids de 14 chiens selon leur taille', layers: ['m', 'p'], noclip: ['m', 'p']});
          f.layer('p').innerHTML = DOGS.map(([x, y]) => `<circle cx="${f.X(x)}" cy="${f.Y(y)}" r="5" fill="${BLUE}" stroke="#fff"/>`).join('');
          const out = ctx.readout(), goal = ctx.goal('Trouvez la coupe à la plus petite somme des carrés');
          ctx.slider({label: 'seuil (cm)', values: CUTS, value: CUTS[4], format: v => fr(v, 1), onInput: s => {
            const r = regSplit(s);
            f.layer('m').innerHTML = `<line x1="${f.X(s)}" x2="${f.X(s)}" y1="${f.Y(0)}" y2="${f.Y(48)}" stroke="${RED}" stroke-width="2" stroke-dasharray="5 4"/>` +
              `<line x1="${f.X(15)}" x2="${f.X(s)}" y1="${f.Y(r.ml)}" y2="${f.Y(r.ml)}" stroke="${RED}" stroke-width="3"/><line x1="${f.X(s)}" x2="${f.X(80)}" y1="${f.Y(r.mr)}" y2="${f.Y(r.mr)}" stroke="${RED}" stroke-width="3"/>`;
            out([['Moyennes', `${fr(r.ml, 1)} kg | ${fr(r.mr, 1)} kg`], ['Somme des carrés', `${fr(r.sl, 1)} + ${fr(r.sr, 1)} = ${fr(r.sl + r.sr, 1)}`]]);
            if (s === BEST_CUT) goal.met(`Seuil ${fr(s, 1)} cm : ${fr(r.sl + r.sr, 1)}, le minimum. Même idée qu’en classification, avec une autre impureté : la <b>variance</b> de chaque groupe. Une feuille prédit la moyenne de ses chiens : la prédiction est un <b>escalier</b>.`);
          }});
        },
        details: String.raw`\[\sum_{x_i\in\mathcal N_1}(y_i-\bar y_1)^2+\sum_{x_i\in\mathcal N_2}(y_i-\bar y_2)^2\]<p>C’est la MSE du CM 1, calculée dans chaque groupe.</p>`}
    ]},
    {title: 'Biais, variance et élagage', minutes: 10, question: 'Construire l’arbre maximal ? Se donner un critère d’arrêt ? Ou construire un grand arbre et choisir un sous-arbre ?', steps: [
      {title: 'L’arbre maximal', prompt: 'On découpe les nœuds jusqu’à ce qu’on ne puisse plus. Pourquoi cet arbre maximal a-t-il toujours 100 % sur les données d’apprentissage ?',
        render(ctx) {
          ctx.visual.innerHTML = fig('cart-etapes.svg', 'Quatre étapes de découpage');
          ctx.choices([
            {text: 'Chaque feuille finit par être pure', right: true, why: 'On coupe tant qu’un nœud mélange les classes : à la fin, chaque animal d’apprentissage est dans une feuille de sa propre classe (sauf deux animaux identiques d’espèces différentes). 100 % sur l’apprentissage ne dit rien sur de nouveaux animaux.'},
            {text: 'Le Gini garantit la meilleure généralisation', why: 'Le Gini choisit les coupes sur l’apprentissage ; il ne voit pas de nouvelles données.'},
            {text: 'L’arbre a vu les données de test', why: 'Non : seulement l’apprentissage. C’est justement pourquoi ce 100 % est trompeur.'}]);
        }},
      {title: 'Biais et variance', free: true, prompt: 'La profondeur régule le compromis biais/variance.',
        render(ctx) {
          ctx.visual.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;max-width:760px;margin:0 auto">` +
            card(`<b>Peu de découpes</b> (arbre peu profond)<br>arbres stables, peu de variance… mais beaucoup de <b>biais</b>.`) +
            card(`<b>Beaucoup de découpes</b> (arbre profond)<br>arbres instables, peu de biais… mais beaucoup de <b>variance</b>.`) + `</div>` +
            `<div style="margin-top:12px">${card(`<b>Principe d’élagage</b> (<i>pruning</i>). Plutôt que de choisir « quand couper », on raisonne en 3 temps :<ol style="margin:8px 0 0;padding-left:1.3em;line-height:1.6"><li>on construit un arbre maximal (très profond) \\(\\mathcal T_{\\max}\\) ;</li><li>on sélectionne une suite d’arbres emboîtés : \\(\\mathcal T_{\\max}=\\mathcal T_0\\supset\\mathcal T_1\\supset\\dots\\supset\\mathcal T_K\\) ;</li><li>on sélectionne un arbre dans cette sous-suite.</li></ol>`)}</div>`;
        }},
      {title: 'Choisir la profondeur', prompt: 'Un arbre maximal a 100 % sur l’apprentissage. Dans ce code, qu’est-ce qui est choisi par validation croisée ?',
        render(ctx) {
          ctx.visual.innerHTML = code(`from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import GridSearchCV

grille = {"max_depth": [1, 2, 3, 4, 5, 6, None]}
recherche = GridSearchCV(DecisionTreeClassifier(random_state=0),
                         grille, cv=5)
recherche.fit(X_train, y_train)
recherche.best_params_`);
          ctx.choices([
            {text: 'Les questions de l’arbre (variables et seuils)', why: 'Les questions sont apprises sur les données d’apprentissage, à chaque fit.'},
            {text: 'La profondeur maximale', right: true, why: 'La profondeur est un <b>hyperparamètre</b>, comme k pour le k-NN ou λ au CM 3 : on la choisit sur la validation. Autre méthode, l’<b>élagage</b> : construire un grand arbre, puis couper les branches qui n’améliorent pas la validation (<code>ccp_alpha</code>).'},
            {text: 'Le Gini', why: 'Le Gini mesure la pureté d’un groupe ; il sert à choisir les questions, il n’est pas réglé.'}]);
        }},
    ]},

    {title: 'Distances à la main', minutes: 10, question: 'Qui est « le plus proche » ? Tout dépend de la façon de mesurer.', steps: [
      {title: 'Pythagore entre deux animaux', prompt: 'L’inconnu <b>?</b> pèse 6 kg, pelage 3 cm. Le chat en haut à gauche : 4 kg, 5 cm. Quelle est leur distance ?',
        render(ctx) {
          const f = handPlot(ctx.visual, {labels: true}), c = HAND[0];
          f.layer('l').innerHTML = `<line x1="${f.X(Q.x1)}" y1="${f.Y(Q.x2)}" x2="${f.X(c.x1)}" y2="${f.Y(c.x2)}" stroke="${RED}" stroke-width="2.5"/>` +
            `<line x1="${f.X(c.x1)}" y1="${f.Y(Q.x2)}" x2="${f.X(Q.x1)}" y2="${f.Y(Q.x2)}" stroke="${BLUE}" stroke-width="2" stroke-dasharray="5 4"/><line x1="${f.X(c.x1)}" y1="${f.Y(Q.x2)}" x2="${f.X(c.x1)}" y2="${f.Y(c.x2)}" stroke="${BLUE}" stroke-width="2" stroke-dasharray="5 4"/>` +
            `<text x="${(f.X(c.x1) + f.X(Q.x1)) / 2}" y="${f.Y(Q.x2) + 18}" text-anchor="middle" font-size="13" fill="${BLUE}">2 kg d’écart</text><text x="${f.X(c.x1) - 8}" y="${(f.Y(Q.x2) + f.Y(c.x2)) / 2}" text-anchor="end" font-size="13" fill="${BLUE}">2 cm</text>`;
          ctx.choices([
            {text: '8', why: '2² + 2² = 8, mais il manque la racine : la distance est √8.'},
            {text: '≈ 2,83', right: true, why: 'Les deux écarts forment un triangle rectangle : d = √(2² + 2²) = √8 ≈ 2,83. C’est la distance <b>euclidienne</b>, « à vol d’oiseau ».'},
            {text: '4', why: '2 + 2 = 4, c’est le trajet en suivant la grille (distance de Manhattan). On y revient dans deux diapos.'}]);
        },
        details: String.raw`\[d(x,x')=\sqrt{(x_1-x_1')^2+(x_2-x_2')^2}\]<p>Avec plus de variables, on ajoute un carré par variable sous la racine.</p>`},
      {title: 'Faire voter les voisins', prompt: 'Distances de l’inconnu aux quatre animaux, ci-dessous. Que prédit le k-NN avec <b>k = 1</b> ?',
        render(ctx) {
          const dd = HAND.map(a => ({a, d: euc(a)})).sort((u, v) => u.d - v.d);
          const left = K.duo(ctx), l = K.half(left, 300), r = K.half(left, 260);
          handPlot(l, {labels: true});
          r.innerHTML = table(['Animal', '(poids ; pelage)', 'distance'], dd.map(({a, d}) => [word(a.y), `(${a.x1} ; ${a.x2})`, fr(d, 2)]));
          ctx.choices([
            {text: 'Chat', why: 'Le chat (5 ; 4) est à 1,41, mais le chien (7 ; 2) aussi : il y a égalité.'},
            {text: 'Égalité : il faut une règle pour départager', right: true, why: 'Deux voisins à 1,41 : un chat et un chien. Le logiciel départage selon l’ordre des données ; mieux vaut un k impair et des égalités rares. Avec <b>k = 3</b> : chat, chien, puis le chat (4 ; 5) à 2,83 → <b>chat</b>, 2 voix contre 1.'},
            {text: 'Chien', why: 'Le chien (7 ; 2) est à 1,41, mais le chat (5 ; 4) aussi : il y a égalité.'}]);
        }},
      {title: 'À vol d’oiseau ou par les rues ?', prompt: 'En taxi à Nouakchott, on ne traverse pas les pâtés de maisons : on suit les rues. Quelle est la distance <b>de Manhattan</b> entre ? et le chat (4 ; 5) ?',
        render(ctx) {
          const f = handPlot(ctx.visual, {labels: true}), c = HAND[0];
          f.layer('l').innerHTML = `<line x1="${f.X(Q.x1)}" y1="${f.Y(Q.x2)}" x2="${f.X(c.x1)}" y2="${f.Y(c.x2)}" stroke="${GREY}" stroke-width="2" stroke-dasharray="3 4"/>` +
            `<path d="M${f.X(Q.x1)},${f.Y(Q.x2)}H${f.X(c.x1)}V${f.Y(c.x2)}" fill="none" stroke="${RED}" stroke-width="3"/>`;
          ctx.choices([
            {text: '2,83', why: 'C’est la distance euclidienne (en pointillés).'},
            {text: '4', right: true, why: '|6 − 4| + |3 − 5| = 2 + 2 = 4 : on additionne les écarts, sans racine. Le classement des voisins peut changer avec la distance choisie : c’est un réglage, comme k.'},
            {text: '2', why: '2 est un seul des deux écarts. Il faut additionner les deux.'}]);
        },
        details: String.raw`\[d_{\text{Manhattan}}(x,x')=|x_1-x_1'|+|x_2-x_2'|\]<p>Euclidienne : des mesures de même échelle. Manhattan : moins sensible à un seul grand écart. Les deux exigent des variables à la même échelle.</p>`},
      {title: 'Quelle distance choisir ?', free: true, prompt: 'Euclidienne et Manhattan ne sont pas les seules. Le choix dépend des données.',
        render(ctx) {
          ctx.visual.innerHTML = table(['Distance', 'Formule', 'Pour…'], [
            ['Euclidienne', '\\(\\sqrt{\\sum_j(x_j-x_j\')^2}\\)', 'des mesures de même échelle'],
            ['Manhattan', '\\(\\sum_j|x_j-x_j\'|\\)', 'un déplacement sur une grille, données creuses'],
            ['Minkowski', '\\(\\big(\\sum_j|x_j-x_j\'|^q\\big)^{1/q}\\)', 'généraliser les deux précédentes (\\(q=1,2\\))'],
            ['Tchebychev', '\\(\\max_j|x_j-x_j\'|\\)', 'le plus grand écart compte seul'],
            ['Cosinus', '\\(1-\\dfrac{x^{\\top}x\'}{\\|x\\|\\,\\|x\'\\|}\\)', 'la direction plutôt que la taille, textes'],
            ['Hamming', 'nombre de positions différentes', 'des codes de même longueur'],
            ['Jaccard, Dice', 'à partir de \\(|A\\cap B|\\) et \\(|A\\cup B|\\)', 'des ensembles'],
            ['Haversine', 'distance sur une sphère', 'des latitudes et longitudes']]) +
            `<div style="margin-top:12px">${card('<b>Piège : la haute dimension.</b> Quand le nombre de variables augmente, les distances deviennent presque toutes semblables : le « plus proche » voisin n’est plus vraiment proche. Le k-NN y est fragile.', '#e3f3f0')}</div>`;
        }},
      {title: 'En code', prompt: 'Le k-NN dans scikit-learn. Que fait <code>model.fit(X_train, y_train)</code> ?',
        render(ctx) {
          ctx.visual.innerHTML = code(`from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

model = make_pipeline(StandardScaler(),
                      KNeighborsClassifier(n_neighbors=5))
model.fit(X_train, y_train)
model.predict(X_new)        # vote des 5 plus proches`);
          ctx.choices([
            {text: 'Il calcule b et w, comme la régression logistique', why: 'Le k-NN n’a ni b ni w : aucun nombre n’est appris.'},
            {text: 'Il calcule toutes les distances entre animaux', why: 'Les distances se calculent au moment de prédire, entre le nouvel animal et ceux qui sont gardés.'},
            {text: 'Il garde les animaux (et la moyenne et l’écart-type pour l’échelle)', right: true, why: 'Entraîner un k-NN, c’est mémoriser. Tout le travail se fait à la prédiction : il faut garder les données, et prédire coûte plus cher quand il y en a beaucoup.'}]);
        }}
    ]},
    {title: 'Le fil du cours', minutes: 0, steps: [
      {title: 'Résumé', free: true, prompt: 'Avant de choisir : clarifier la <b>tâche</b> (classification ou régression), la <b>métrique</b> d’évaluation, et les <b>contraintes</b> (interprétabilité, coût).',
        render(ctx) {
          ctx.visual.innerHTML = table(['Méthode', 'Tâche', 'Force', 'Limite'], [
            ['CART', 'classification, régression', 'très interprétable', 'risque de surapprentissage'],
            ['k-NN', 'classification, régression', 'simple, fondé sur les distances', 'fragile en haute dimension']]) +
            `<p style="text-align:center;margin:12px 0 0">Séance suivante : l’<b>agrégation</b>. Un arbre seul est instable ; beaucoup d’arbres ensemble, beaucoup moins.</p>`;
        }},
      {title: 'CM 1 → CM 5', free: true, prompt: 'La même chaîne, cinq modèles.',
        render(ctx) {
          ctx.visual.innerHTML = table(['', 'Modèle', 'Ce qu’on réduit', 'Entraînement', 'Choisi sur la validation'], [
            ['CM 1', 'droite b + wx', 'MSE', 'formule', '—'],
            ['CM 2', 'plusieurs variables', 'MSE', 'formule', 'variables, préparation'],
            ['CM 3', 'linéaire + pénalité', 'MSE + λ‖w‖²', 'formule ou itératif', 'degré, λ'],
            ['CM 4', 'σ(b + wᵀx)', 'log-loss', 'descente de gradient', 'seuil'],
            ['CM 5', 'k-NN, arbre', 'Gini, variance (arbre)', 'mémoriser ; coupes gloutonnes', 'k, profondeur']]) +
            `<p style="text-align:center;margin:10px 0 0"><a href="./#cm05">Notes du cours</a></p>`;
        }}
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 05 plus', title: 'k-NN et arbres de décision', home: './#cm05', coverBefore, chapters}));
})();
