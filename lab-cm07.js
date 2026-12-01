/* MLF110 · CM 07 — Arbres, forêts et probabilités, version « apprendre en faisant ».
   Arbres CART (Gini) sur les animaux SID34 ; forêt : bootstrap + une variable tirée par nœud ;
   calibration : 400 prévisions synthétiques d'un modèle trop confiant (graine 17). */
(function () {
  'use strict';
  const A = window.Animals, C = window.CM06, F = window.LabFit, M = window.LabModels, L = window.Lab, K = window.LabKit, fr = L.fr, {word, headSvg} = K;
  const train = C.train, dev = C.dev;
  const NAME = {x1: 'poids', x2: 'pelage'}, UNIT = {x1: 'kg', x2: 'cm'};
  const best = M.bestSplit(train);
  const looErr = d => dev.filter(a => (M.prob(M.cart(dev.filter(b => b.id !== a.id), {depth: d}), a) >= .5 ? 1 : 0) !== a.y).length;
  const trainErr = t => train.filter(a => (M.prob(t, a) >= .5 ? 1 : 0) !== a.y).length;

  // Petit schéma d'arbre : nœuds de décision et feuilles (fraction de chiens).
  function treeSvg(into, tree) {
    const s = L.svg(320, 230, 'Arbre de décision'); let leaves = 0, h = '';
    const depthOf = t => (t.leaf ? 0 : 1 + Math.max(depthOf(t.l), depthOf(t.r))), D = Math.max(1, depthOf(tree));
    const nLeaves = t => (t.leaf ? 1 : nLeaves(t.l) + nLeaves(t.r)), NL = nLeaves(tree);
    const place = (t, d) => {
      const y = 22 + d * (180 / D);
      if (t.leaf) { const x = 20 + (leaves++ + .5) * (280 / NL); h += `<g transform="translate(${x},${y})"><rect x="-17" y="-12" width="34" height="24" rx="7" fill="${t.p >= .5 ? '#e5eef9' : '#fdeee2'}" stroke="${t.p >= .5 ? '#2f62a3' : '#e07b39'}"/><text y="4" text-anchor="middle" font-size="11">${fr(t.p, 2)}</text></g>`; return x; }
      const xl = place(t.l, d + 1), xr = place(t.r, d + 1), x = (xl + xr) / 2, yc = 22 + (d + 1) * (180 / D);
      h = `<line x1="${x}" y1="${y}" x2="${xl}" y2="${yc}" stroke="#cbd5e1"/><line x1="${x}" y1="${y}" x2="${xr}" y2="${yc}" stroke="#cbd5e1"/>` + h +
        `<g transform="translate(${x},${y})"><rect x="-44" y="-12" width="88" height="24" rx="7" fill="#fff" stroke="#0f766e"/><text y="4" text-anchor="middle" font-size="11">${NAME[t.k]} < ${fr(t.t, 2)}</text></g>`;
      return x;
    };
    place(tree, 0); s.innerHTML = h; into.append(s);
  }
  const treeDecision = t => (x1, x2) => (M.prob(t, {x1, x2}) >= .5 ? 1 : 0);
  const mapOf = t => { const out = []; for (let x1 = 2.25; x1 < 13; x1 += .5) for (let x2 = .25; x2 < 8; x2 += .5) out.push(M.prob(t, {x1, x2}) >= .5 ? 1 : 0); return out; };

  // Boosting : souches (arbres à une séparation) ajustées aux résidus ; mêmes données que le CM 3 (graines 1 et 2), ν = 0,3.
  const BT = F.sample(1, 20), BV = F.sample(2, 60), NU = .3, BMAX = 300;
  const BOOST = (() => {
    const order = BT.map((p, i) => i).sort((a, b) => BT[a].x - BT[b].x), f0 = F.mean(BT.map(p => p.y));
    let ft = BT.map(() => f0), fv = BV.map(() => f0);
    const stumps = [], tr = [], va = [];
    for (let m = 0; m <= BMAX; m++) {
      tr.push(F.mean(BT.map((p, i) => (p.y - ft[i]) ** 2))); va.push(F.mean(BV.map((p, i) => (p.y - fv[i]) ** 2)));
      const r = BT.map((p, i) => p.y - ft[i]); let best = null;
      for (let k = 1; k < order.length; k++) {
        const Lw = order.slice(0, k), Rw = order.slice(k), mL = F.mean(Lw.map(i => r[i])), mR = F.mean(Rw.map(i => r[i]));
        const sse = Lw.reduce((s, i) => s + (r[i] - mL) ** 2, 0) + Rw.reduce((s, i) => s + (r[i] - mR) ** 2, 0);
        if (!best || sse < best.sse) best = {sse, t: (BT[order[k - 1]].x + BT[order[k]].x) / 2, mL, mR};
      }
      stumps.push(best);
      ft = ft.map((v, i) => v + NU * (BT[i].x <= best.t ? best.mL : best.mR)); fv = fv.map((v, i) => v + NU * (BV[i].x <= best.t ? best.mL : best.mR));
    }
    const predict = (x, m) => stumps.slice(0, m).reduce((s, h) => s + NU * (x <= h.t ? h.mL : h.mR), f0);
    return {f0, stumps, tr, va, predict};
  })();

  // Calibration : p̂ affichée par un modèle trop confiant ; vraie probabilité q = σ(logit(p̂)/2).
  const CAL = (() => { const r = F.rng(17); return Array.from({length: 400}, () => { const p = .02 + .96 * r(), q = A.sigmoid(Math.log(p / (1 - p)) / 2); return {p, y: r() < q ? 1 : 0}; }); })();
  const temper = (p, T) => A.sigmoid(Math.log(p / (1 - p)) / T);
  const brier = ps => F.mean(ps.map((p, i) => (p - CAL[i].y) ** 2));
  const logloss = ps => -F.mean(ps.map((p, i) => Math.log(CAL[i].y ? p : 1 - p)));
  const TS = Array.from({length: 26}, (_, i) => +(.5 + i * .1).toFixed(1));
  const bestT = TS.reduce((b, T) => (brier(CAL.map(c => temper(c.p, T))) < brier(CAL.map(c => temper(c.p, b))) ? T : b), 1);

  const chapters = [
    {title: 'Une question à la fois', minutes: 35, steps: [
      {title: 'La meilleure question', prompt: 'Une seule question « variable < seuil ? ». Choisissez la variable et glissez le seuil pour rendre les deux groupes les plus <b>purs</b>.',
        render(ctx) {
          let k = 'x2', t = 4;
          const sp = K.scatter(ctx, {pool: train, state: {k: 0, rings: false}}), f = sp.frame;
          const out = ctx.readout(), goal = ctx.goal('Atteignez le Gini pondéré minimal');
          const draw = () => {
            const Lf = train.filter(a => a[k] < t), R = train.filter(a => a[k] >= t), g = (Lf.length * M.gini(Lf) + R.length * M.gini(R)) / train.length;
            sp.set({extraLines: k === 'x1' ? `<line class="thr" x1="${f.X(t)}" x2="${f.X(t)}" y1="${f.Y(0)}" y2="${f.Y(8)}"/>` : `<line class="thr" x1="${f.X(2)}" x2="${f.X(13)}" y1="${f.Y(t)}" y2="${f.Y(t)}"/>`});
            const dogs = P => P.filter(a => a.y).length;
            out([['Question', `${NAME[k]} < ${fr(t, 2)} ${UNIT[k]}`], ['Groupe 1', `${dogs(Lf)} chiens / ${Lf.length}`], ['Groupe 2', `${dogs(R)} chiens / ${R.length}`], ['Gini pondéré', fr(g, 3)]]);
            if (Math.abs(g - best.g) < 1e-9) goal.met(`Gini ${fr(g, 3)} : la meilleure question unique est « ${NAME[best.k]} < ${fr(best.t, 2)} ${UNIT[best.k]} ». CART essaie toutes les variables et tous les seuils, et garde celle-ci.`);
          };
          K.draggable(f, p => { t = Math.round((k === 'x1' ? Math.min(12.8, Math.max(2.2, p.x)) : Math.min(7.8, Math.max(.2, p.y))) * 20) / 20; draw(); });
          ctx.seg([['x2', 'pelage'], ['x1', 'poids']], {value: 'x2', onChange: v => { k = v; t = k === 'x1' ? 6 : 4; draw(); }});
          draw();
        },
        details: String.raw`\[G(\text{nœud})=2p(1-p),\qquad G_{\text{coupure}}=\frac{n_g}{n}G_g+\frac{n_d}{n}G_d\]<p>p : proportion de chiens dans le nœud. Un nœud pur a G = 0.</p>`, hint: 'Glissez la ligne sur le nuage'},
      {title: 'Calculer un Gini', prompt: 'Un nœud contient 8 chiens et 12 chats. Que vaut son impureté de Gini ?',
        render(ctx) {
          ctx.visual.innerHTML = `<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:2px;padding:12px;max-width:420px;margin:0 auto">${Array.from({length: 20}, (_, i) => headSvg(i < 8 ? 'chien' : 'chat', 34)).join('')}</div>`;
          ctx.choices([
            {text: '0,48', right: true, why: 'p = 8/20 = 0,4 ; G = 2 × 0,4 × 0,6 = 0,48. Le maximum, 0,5, correspond à un nœud moitié-moitié.'},
            {text: '0,4', why: '0,4 est la proportion de chiens, pas l’impureté.'},
            {text: '0,24', why: 'Vous avez oublié le facteur 2 : G = 1 − p² − (1 − p)² = 2p(1 − p).'}
          ]);
        }},
      {title: 'Pousser l’arbre', prompt: 'Augmentez la profondeur. Comparez les erreurs d’apprentissage à celles sur des animaux non vus.',
        render(ctx) {
          const d0 = K.duo(ctx), l = K.half(d0, 330), r = K.half(d0, 240), out = ctx.readout(), goal = ctx.goal('Atteignez 0 erreur d’apprentissage');
          let sp;
          ctx.slider({label: 'profondeur', values: [1, 2, 3, 4], value: 1, onInput: d => {
            const t = M.cart(train, {depth: d});
            l.innerHTML = ''; r.innerHTML = '';
            sp = K.scatter({visual: l}, {pool: train, state: {k: 0, rings: false, lattice: true}, latticeKey: () => 'd' + d, decision: treeDecision(t)});
            treeSvg(r, t);
            const e = trainErr(t), lo = looErr(d);
            out([['Profondeur', d], ['Erreurs d’apprentissage', `${e} / 24`], ['Erreurs sur animaux non vus (LOO)', `${lo} / 32`]]);
            if (e === 0) goal.met(`Profondeur ${d} : 0 erreur d’apprentissage, mais encore ${lo} erreurs sur des animaux non vus. Des feuilles minuscules isolent les cas atypiques.`);
          }});
        }},
      {title: 'Un arbre instable', prompt: 'Touchez un animal pour le retirer. Trouvez-en un dont le retrait change <b>beaucoup</b> la carte de l’arbre profond.',
        render(ctx) {
          const base = M.cart(train, {depth: 6}), baseMap = mapOf(base), out = ctx.readout(), goal = ctx.goal('Changez plus de 10 % de la carte');
          const sp = K.scatter(ctx, {pool: train, state: {k: 0, rings: false, lattice: true}, latticeKey: s => s.key || 'base', decision: treeDecision(base), onTap(a, api) {
            const t = M.cart(train.filter(b => b.id !== a.id), {depth: 6}), m = mapOf(t), changed = m.filter((v, i) => v !== baseMap[i]).length / m.length;
            sp.frame.layer('lat').innerHTML = ''; api.set({key: 'w' + a.id, marks: `<circle class="pick-bad" cx="${api.X(a.x1)}" cy="${api.Y(a.x2)}" r="14"/>`});
            // carte recalculée pour l'arbre sans cet animal
            let h = ''; let i = 0; for (let x1 = 2.25; x1 < 13; x1 += .5) for (let x2 = .25; x2 < 8; x2 += .5) h += `<circle class="${m[i++] ? 'lattice-dog' : 'lattice-cat'}" cx="${api.X(x1)}" cy="${api.Y(x2)}" r="3.2"/>`;
            sp.frame.layer('lat').innerHTML = h;
            out([['Animal retiré', `${word(a.y)} ${fr(a.x1, 1)} kg`], ['Carte modifiée', fr(100 * changed, 0) + ' %']]);
            if (changed > .1) goal.met(`${fr(100 * changed, 0)} % de la carte change pour un seul animal retiré : un arbre profond a une <mark>variance</mark> élevée. D’où l’idée de faire voter beaucoup d’arbres.`);
          }});
        }}
    ]},
    {title: 'La forêt', minutes: 30, steps: [
      {title: 'Tirer avec remise', prompt: 'Un échantillon <b>bootstrap</b> tire 24 animaux parmi 24, avec remise. Tirez-en plusieurs : quelle part n’est jamais tirée, en moyenne ?',
        render(ctx) {
          let seed = 1, tot = 0, n = 0;
          const box = L.el('div'); box.style.cssText = 'display:grid;grid-template-columns:repeat(8,1fr);gap:6px;padding:12px;max-width:520px;margin:0 auto'; ctx.visual.append(box);
          const out = ctx.readout();
          const draw = () => {
            const r = F.rng(seed), cnt = new Array(24).fill(0); for (let i = 0; i < 24; i++) cnt[Math.floor(r() * 24)]++;
            const miss = cnt.filter(c => !c).length; tot += miss; n++;
            box.innerHTML = train.map((a, i) => `<div style="text-align:center;opacity:${cnt[i] ? 1 : .25}">${headSvg(a.kind, 30)}<div style="font-size:12px;font-weight:700">${cnt[i] ? '×' + cnt[i] : '—'}</div></div>`).join('');
            out([['Tirages', n], ['Jamais tirés (ce tirage)', `${miss} / 24`], ['Moyenne', fr(100 * tot / (24 * n), 0) + ' %']]);
          };
          const b = L.el('button', 'lab-btn', 'Nouveau tirage'); b.type = 'button'; b.addEventListener('click', () => { seed++; draw(); }); ctx.controls.append(b); draw();
          ctx.choices([
            {text: 'Environ un tiers (37 %)', right: true, why: 'Chaque animal a (1 − 1/n)ⁿ ≈ e⁻¹ ≈ 37 % de chances de n’être jamais tiré. Ces animaux « hors sac » servent à évaluer l’arbre sans données supplémentaires.'},
            {text: 'Aucun', why: 'Avec remise, certains sont tirés plusieurs fois, donc d’autres jamais.'},
            {text: 'La moitié', why: 'Tirez plusieurs fois : la moyenne tourne autour d’un tiers.'}
          ]);
        },
        details: String.raw`\[\Pr(\text{jamais tiré})=\Big(1-\frac1n\Big)^{n}\xrightarrow[n\to\infty]{} e^{-1}\approx 0{,}368\]`},
      {title: 'Faire voter les arbres', prompt: 'Chaque arbre voit un bootstrap et, à chaque nœud, une variable tirée au hasard. Ajoutez des arbres : que devient la carte ?',
        render(ctx) {
          const out = ctx.readout(); let sp;
          ctx.slider({label: 'arbres', values: [1, 3, 10, 30, 100], value: 1, onInput: B => {
            const fo = M.forest(dev, B, {seed: 3});
            ctx.visual.innerHTML = '';
            sp = K.scatter(ctx, {pool: dev, state: {k: 0, rings: false, lattice: true}, latticeKey: () => 'B' + B, decision: (x1, x2) => (fo.vote({x1, x2}) >= .5 ? 1 : 0)});
            const oob = dev.map((a, i) => fo.oob(i)), ev = oob.filter((v, i) => v != null && (v >= .5 ? 1 : 0) !== dev[i].y).length, nv = oob.filter(v => v != null).length;
            out([['Arbres', B], ['Erreurs hors sac', `${ev} / ${nv} animaux évalués`]]);
          }});
          ctx.choices([
            {text: 'Elle se stabilise et se lisse', right: true, why: 'La moyenne de nombreux votes varie bien moins qu’un arbre seul. Le tirage des variables rend les arbres moins semblables entre eux, ce qui renforce l’effet.'},
            {text: 'Elle devient de plus en plus découpée', why: 'Un arbre seul est découpé ; la moyenne des votes lisse ces découpes.'},
            {text: 'Elle ne change pas', why: 'Comparez 1 et 100 arbres : la carte se stabilise nettement.'}
          ]);
        }},
      {title: 'La limite de la moyenne', prompt: 'B prédicteurs de variance σ², corrélés à ρ. Avec ρ = 0,5, peut-on descendre sous <b>0,5 σ²</b> en ajoutant des arbres ?',
        render(ctx) {
          let rho = .5, B = 1;
          const f = K.frame(ctx, {x: [0, 100], y: [0, 1], w: 440, h: 220, xticks: 25, yticks: .25, xfmt: v => v, yfmt: v => fr(v, 2) + ' σ²', xl: 'nombre d’arbres B', yl: 'variance de la moyenne', label: 'Variance de la moyenne', layers: ['c', 'p']});
          const out = ctx.readout();
          const v = (r, b) => r + (1 - r) / b;
          const draw = () => { f.layer('c').innerHTML = `<line class="diag" x1="${f.X(0)}" x2="${f.X(100)}" y1="${f.Y(rho)}" y2="${f.Y(rho)}"/><path class="curve" d="${K.path(f, Array.from({length: 100}, (_, i) => [i + 1, v(rho, i + 1)]))}"/>`;
            f.layer('p').innerHTML = `<circle class="dot-now" cx="${f.X(B)}" cy="${f.Y(v(rho, B))}" r="7"/>`; out([['ρ', fr(rho, 1)], ['B', B], ['Variance', fr(v(rho, B), 3) + ' σ²']]); };
          ctx.slider({label: 'B', values: [1, 2, 5, 10, 25, 50, 100], value: 1, onInput: b => { B = b; draw(); }});
          ctx.slider({label: 'ρ', values: [0, .1, .25, .5, .75, 1], value: .5, format: x => fr(x, 2), onInput: r => { rho = r; draw(); }});
          ctx.choices([
            {text: 'Non : le plancher est ρσ²', right: true, why: 'Var = ρσ² + (1 − ρ)σ²/B. Le second terme disparaît quand B grandit, pas le premier. Pour descendre, il faut <mark>décorréler</mark> les arbres : c’est le rôle du tirage des variables.'},
            {text: 'Oui, avec assez d’arbres', why: 'Glissez B jusqu’à 100 : la courbe s’arrête sur la ligne ρσ².'}
          ]);
        },
        details: String.raw`\[\operatorname{Var}\Big(\frac1B\sum_{b=1}^B \hat f_b(x)\Big)=\rho\sigma^2+\frac{1-\rho}{B}\sigma^2\]<p>σ² : variance d’un prédicteur ; ρ : corrélation entre deux prédicteurs. La dispersion observée entre quelques prédicteurs n’est pas cette variance de la moyenne.</p>`}
    ]},
    {title: 'Corriger pas à pas', minutes: 25, steps: [
      {title: 'Un arbre pour les résidus', prompt: 'Le boosting part de la moyenne, puis ajoute des arbres à <b>une seule question</b>. Ajoutez des arbres : que vise chaque nouvel arbre ?',
        render(ctx) {
          const f = K.frame(ctx, {x: [0, 1], y: [-1.8, 1.8], w: 460, h: 230, xticks: .25, yticks: 1, xfmt: v => fr(v, 2), yfmt: v => v, xl: 'x', yl: 'y', label: 'Boosting', layers: ['r', 'c', 'p'], noclip: ['p']});
          f.layer('p').innerHTML = BT.map(p => `<circle cx="${f.X(p.x)}" cy="${f.Y(p.y)}" r="5" fill="#2f62a3"/>`).join('');
          const out = ctx.readout(), xs = Array.from({length: 401}, (_, i) => i / 400);
          ctx.slider({label: 'arbres', values: [0, 1, 2, 3, 5, 10], value: 0, onInput: m => {
            f.layer('c').innerHTML = `<path class="curve" d="${K.path(f, xs.map(x => [x, BOOST.predict(x, m)]))}"/>`;
            f.layer('r').innerHTML = BT.map(p => `<line x1="${f.X(p.x)}" x2="${f.X(p.x)}" y1="${f.Y(p.y)}" y2="${f.Y(BOOST.predict(p.x, m))}" stroke="#e07b39" stroke-width="2" opacity=".7"/>`).join('');
            out([['Arbres', m], ['Erreur d’apprentissage (MSE)', fr(BOOST.tr[m], 3)]]);
          }});
          ctx.choices([
            {text: 'Les valeurs y, comme le premier arbre', why: 'Seul le départ vise y (la moyenne). Ensuite, chaque arbre apprend ce qui reste à corriger.'},
            {text: 'Les résidus du modèle actuel (traits orange)', right: true, why: 'Chaque arbre est ajusté à y − F(x), puis ajouté avec un petit poids ν = 0,3. Les traits orange raccourcissent : l’erreur d’apprentissage baisse à chaque arbre.'},
            {text: 'Un échantillon tiré au hasard, comme une forêt', why: 'C’est le bagging : arbres indépendants et moyennés. Le boosting construit ses arbres l’un après l’autre.'}
          ]);
        },
        details: String.raw`\[F_0=\bar y,\qquad F_m(x)=F_{m-1}(x)+\nu\,h_m(x),\qquad h_m\ \text{ajusté à}\ y_i-F_{m-1}(x_i)\]`},
      {title: 'Quand s’arrêter ?', prompt: 'L’erreur d’apprentissage baisse toujours. Choisissez le nombre d’arbres qui donne la plus petite erreur de <b>validation</b>.',
        render(ctx) {
          const f = K.frame(ctx, {x: [0, BMAX], y: [0, .7], w: 460, h: 230, xticks: 50, yticks: .1, xfmt: v => v, yfmt: v => fr(v, 1), xl: 'nombre d’arbres', yl: 'MSE', label: 'Arrêt précoce', layers: ['c', 'p'], noclip: ['p']});
          const ms = Array.from({length: BMAX + 1}, (_, m) => m);
          f.layer('c').innerHTML = `<path fill="none" stroke="#6b6f7a" stroke-width="2.5" stroke-dasharray="5 4" d="${K.path(f, ms.map(m => [m, BOOST.tr[m]]))}"/><path class="curve" d="${K.path(f, ms.map(m => [m, BOOST.va[m]]))}"/>` +
            `<text x="${f.X(200)}" y="${f.Y(BOOST.va[200]) - 8}" font-size="12" font-weight="700" fill="#0f766e">validation</text><text x="${f.X(200)}" y="${f.Y(BOOST.tr[200]) - 8}" font-size="12" fill="#6b6f7a">apprentissage</text>`;
          const opts = [1, 5, 10, 30, 100, 300], best = opts.reduce((b, m) => (BOOST.va[m] < BOOST.va[b] ? m : b), opts[0]);
          const out = ctx.readout(), goal = ctx.goal('Validation minimale');
          ctx.slider({label: 'arbres', values: opts, value: 1, onInput: m => {
            f.layer('p').innerHTML = `<line class="nb-line" x1="${f.X(m)}" x2="${f.X(m)}" y1="${f.Y(0)}" y2="${f.Y(.7)}"/><circle class="dot-now" cx="${f.X(m)}" cy="${f.Y(BOOST.va[m])}" r="7"/>`;
            out([['Arbres', m], ['MSE apprentissage', fr(BOOST.tr[m], 3)], ['MSE validation', fr(BOOST.va[m], 3)]]);
            if (m === best) goal.met(`${m} arbres : validation ${fr(BOOST.va[m], 3)}. Au-delà, les arbres apprennent le bruit : l’apprentissage baisse encore, la validation remonte. C’est l’<mark>arrêt précoce</mark>, réglé sur la validation, jamais sur le test.`);
            else if (m > best) ctx.say('bad', `Apprentissage ${fr(BOOST.tr[m], 3)}, mais validation ${fr(BOOST.va[m], 3)} : trop d’arbres, le modèle surapprend.`);
          }});
        }}
    ]},
    {title: 'Des probabilités fiables ?', minutes: 20, steps: [
      {title: 'Lire un diagramme de fiabilité', prompt: '400 prévisions. Pour p̂ ≈ 0,9, la fréquence observée de Y = 1 est plus basse. Que fait le modèle ?',
        render(ctx) {
          const f = K.unitPlot(ctx.visual, {xl: 'p̂ moyenne du groupe', yl: 'fréquence observée de Y = 1', size: 320});
          const draw = ps => { const bins = Array.from({length: 10}, (_, b) => { const idx = ps.map((p, i) => i).filter(i => Math.min(9, Math.floor(ps[i] * 10)) === b); return idx.length ? [F.mean(idx.map(i => ps[i])), F.mean(idx.map(i => CAL[i].y)), idx.length] : null; }).filter(Boolean);
            f.g.innerHTML = `<line class="diag" x1="${f.X(0)}" y1="${f.Y(0)}" x2="${f.X(1)}" y2="${f.Y(1)}"/><path class="curve" d="${K.path(f, bins.map(b => [b[0], b[1]]))}"/>` + bins.map(b => `<circle class="dot-now" cx="${f.X(b[0])}" cy="${f.Y(b[1])}" r="${3 + Math.sqrt(b[2]) / 2}"/>`).join(''); return bins; };
          const bins = draw(CAL.map(c => c.p)), top = bins[bins.length - 1];
          ctx.readout()([['Groupe le plus haut', `p̂ = ${fr(top[0], 2)}`], ['Fréquence observée', fr(top[1], 2)]]);
          ctx.choices([
            {text: 'Il surestime P(Y = 1) : il est trop confiant', right: true, why: `Il annonce ${fr(top[0], 2)} mais l’événement arrive ${fr(100 * top[1], 0)} % du temps. En bas à gauche, c’est l’inverse : il sous-estime P(Y = 1), et là encore il est trop sûr de « Y = 0 ».`},
            {text: 'Il sous-estime P(Y = 1)', why: 'Sous la diagonale, la fréquence observée est plus basse que la prévision : il surestime.'},
            {text: 'Il est bien calibré', why: 'Bien calibré, les points suivraient la diagonale.'}
          ]);
        },
        details: '<p>Diagramme binaire : abscisse = moyenne de p̂ = P̂(Y = 1) dans chaque tranche de 0,1 ; ordonnée = fréquence observée de Y = 1. Au-dessus de la diagonale : P(Y = 1) sous-estimée ; en dessous : surestimée. La taille des points suit l’effectif de la tranche.</p>'},
      {title: 'Corriger la confiance', prompt: 'Une seule molette T adoucit (T > 1) ou durcit (T < 1) les probabilités. Trouvez le T qui minimise le <b>score de Brier</b>.',
        render(ctx) {
          const f = K.unitPlot(ctx.visual, {xl: 'p̂ corrigée', yl: 'fréquence observée de Y = 1', size: 320}), out = ctx.readout(), goal = ctx.goal('Minimisez le score de Brier');
          ctx.slider({label: 'T', values: TS, value: 1, format: v => fr(v, 1), onInput: T => {
            const ps = CAL.map(c => temper(c.p, T));
            const bins = Array.from({length: 10}, (_, b) => { const idx = ps.map((p, i) => i).filter(i => Math.min(9, Math.floor(ps[i] * 10)) === b); return idx.length ? [F.mean(idx.map(i => ps[i])), F.mean(idx.map(i => CAL[i].y))] : null; }).filter(Boolean);
            f.g.innerHTML = `<line class="diag" x1="${f.X(0)}" y1="${f.Y(0)}" x2="${f.X(1)}" y2="${f.Y(1)}"/><path class="curve" d="${K.path(f, bins)}"/>` + bins.map(b => `<circle class="dot-now" cx="${f.X(b[0])}" cy="${f.Y(b[1])}" r="5"/>`).join('');
            out([['T', fr(T, 1)], ['Brier', fr(brier(ps), 4)], ['Log-loss', fr(logloss(ps), 4)]]);
            if (T === bestT) goal.met(`T = ${fr(T, 1)} : Brier ${fr(brier(ps), 4)}, la courbe longe la diagonale. Le classement des prévisions n’a pas changé : seule leur <mark>valeur</mark> a été corrigée.`);
          }});
        },
        details: String.raw`\[\hat p_T=\sigma\!\big(\operatorname{logit}(\hat p)/T\big),\qquad \text{Brier}=\frac1n\sum_i(\hat p_i-y_i)^2\]<p>T se choisit sur des données de validation, pas sur le test. Brier et log-loss sont des règles de score propres : leur espérance est minimale pour la vraie probabilité.</p>`}
    ]},
    {title: 'Vérifier', minutes: 5, steps: [
      {title: 'Ce que vous avez fait', free: true, prompt: 'En une séance :',
        render(ctx) {
          ctx.visual.innerHTML = `<ul class="lab-recap"><li>trouvé la meilleure question d’un arbre avec le Gini ;</li><li>vu un arbre profond apprendre par cœur et changer pour un seul animal ;</li>
            <li>tiré des échantillons bootstrap ; ~37 % hors sac ;</li><li>vu la forêt lisser la carte, jusqu’au plancher ρσ² ;</li><li>lu un diagramme de fiabilité et corrigé la confiance.</li></ul>
            <p style="margin:6px 4px">Suite : <a href="./#td/td07">TD 7</a> · <a href="./#td/td08">TD 8</a> · <a href="cm08-lab.html">CM 8 interactif</a> · <a href="./#cm07">version texte</a></p>`;
          ctx.say('good', 'Prochaine étape : la frontière à la plus grande marge.');
        }}
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 07', title: 'Arbres, forêts et probabilités', home: './#cm07', chapters, onFinish: () => (location.href = 'cm08-lab.html')}));
})();
