/* MLF110 · CM 10 — PCA et synthèse de l'évaluation, version « apprendre en faisant ».
   PCA sur les 24 animaux d'apprentissage (poids, pelage) ; éboulis sur 6 variables issues de 2 facteurs
   (graine 33) ; comparaison finale k-NN / logistique / forêt sur les mêmes 4 plis des 32 animaux de développement. */
(function () {
  'use strict';
  const A = window.Animals, C = window.CM06, F = window.LabFit, M = window.LabModels, L = window.Lab, K = window.LabKit, fr = L.fr;
  const train = C.train, sc = C.scaler(train);
  const Z = train.map(a => [(a.x1 - sc.m1) / sc.s1, (a.x2 - sc.m2) / sc.s2]);
  const EZ = M.eigSym(M.cov(Z)), TOT = EZ[0].value + EZ[1].value;
  const share = rows => { const e = M.eigSym(M.cov(rows)); return {e, pct: e[0].value / (e[0].value + e[1].value)}; };
  const captured = th => { const u = [Math.cos(th), Math.sin(th)]; return F.mean(Z.map(z => (z[0] * u[0] + z[1] * u[1]) ** 2)); };

  // Six variables mesurées, deux facteurs cachés.
  const SIX = (() => { const r = F.rng(33), load = [[.9, .1], [.8, .3], [.85, -.2], [.1, .9], [-.2, .8], [.3, .7]], D = [];
    for (let i = 0; i < 60; i++) { const f1 = F.normal(r), f2 = F.normal(r); D.push(load.map(([a, b]) => a * f1 + b * f2 + .45 * F.normal(r))); }
    const mu = [0, 1, 2, 3, 4, 5].map(j => F.mean(D.map(x => x[j]))), sd = mu.map((m, j) => Math.sqrt(F.mean(D.map(x => (x[j] - m) ** 2))));
    return M.eigSym(M.cov(D.map(x => x.map((v, j) => (v - mu[j]) / sd[j])))).map(e => e.value); })();

  // Comparaison finale : mêmes 4 plis (animal i dans le pli i mod 4).
  const DEV = C.dev, FOLD = DEV.map((_, i) => i % 4);
  const cv = pred => [0, 1, 2, 3].map(k => { const te = DEV.filter((_, i) => FOLD[i] === k), tr = DEV.filter((_, i) => FOLD[i] !== k), p = pred(tr); return te.filter(a => p(a) === a.y).length / te.length; });
  const RES = [
    ['k-NN (k = 5, centré-réduit)', cv(tr => a => C.decide(C.score(a, 5, 'z', tr))), '#2f62a3'],
    ['Logistique (C = 1)', cv(tr => { const m = A.fitLogistic(tr, 1); return a => (A.prob(m, a) >= .5 ? 1 : 0); }), '#e07b39'],
    ['Forêt (50 arbres)', cv(tr => { const fo = M.forest(tr, 50, {seed: 3}); return a => (fo.vote(a) >= .5 ? 1 : 0); }), '#3d8a5a']];

  function zPlane(into) {
    return K.frame(into, {x: [-2.6, 2.6], y: [-2.6, 2.6], w: 330, h: 330, xticks: 1, yticks: 1, xfmt: v => v, yfmt: v => v, xl: 'poids (centré-réduit)', yl: 'pelage (centré-réduit)', label: 'Animaux centrés-réduits', layers: ['axis', 'proj', 'pts']});
  }
  const heads = f => train.map((a, i) => `<g transform="translate(${f.X(Z[i][0])},${f.Y(Z[i][1])}) scale(.75)">${A.head(a.kind)}</g>`).join('');

  const chapters = [
    {title: 'Résumer deux variables en une', minutes: 60, steps: [
      {title: 'Le meilleur axe', prompt: 'Faites tourner l’axe. Chaque animal est projeté dessus. Trouvez l’orientation qui garde le <b>plus de variance</b>.',
        render(ctx) {
          const f = zPlane(ctx); f.layer('pts').innerHTML = heads(f);
          const out = ctx.readout(), goal = ctx.goal('Gardez au moins 99,5 % de la variance maximale sur un axe');
          ctx.slider({label: 'angle', values: Array.from({length: 36}, (_, i) => i * 5), value: 30, format: v => v + '°', onInput: deg => {
            const th = deg * Math.PI / 180, u = [Math.cos(th), Math.sin(th)], v = captured(th);
            f.layer('axis').innerHTML = `<line class="thr" x1="${f.X(-3 * u[0])}" y1="${f.Y(-3 * u[1])}" x2="${f.X(3 * u[0])}" y2="${f.Y(3 * u[1])}"/>`;
            f.layer('proj').innerHTML = Z.map(z => { const t = z[0] * u[0] + z[1] * u[1]; return `<circle cx="${f.X(t * u[0])}" cy="${f.Y(t * u[1])}" r="3.5" fill="#0f766e"/>`; }).join('');
            out([['Angle', deg + '°'], ['Variance gardée', `${fr(v, 3)} sur ${fr(TOT, 2)}`], ['Part', fr(100 * v / TOT, 1) + ' %']]);
            if (v >= .995 * EZ[0].value) goal.met(`${fr(100 * v / TOT, 1)} % de la variance sur un seul axe : c’est la <mark>première composante principale</mark>. Plus gros poids, poil plus court : l’axe « chat → chien ».`);
          }});
        }},
      {title: 'Ce que l’axe oublie', prompt: 'Les traits relient chaque animal à sa projection. Quand la variance gardée est maximale, que devient la somme des carrés de ces traits ?',
        render(ctx) {
          const f = zPlane(ctx); f.layer('pts').innerHTML = heads(f); const out = ctx.readout();
          ctx.slider({label: 'angle', values: Array.from({length: 36}, (_, i) => i * 5), value: 30, format: v => v + '°', onInput: deg => {
            const th = deg * Math.PI / 180, u = [Math.cos(th), Math.sin(th)], v = captured(th);
            f.layer('axis').innerHTML = `<line class="thr" x1="${f.X(-3 * u[0])}" y1="${f.Y(-3 * u[1])}" x2="${f.X(3 * u[0])}" y2="${f.Y(3 * u[1])}"/>`;
            f.layer('proj').innerHTML = Z.map(z => { const t = z[0] * u[0] + z[1] * u[1]; return `<line x1="${f.X(z[0])}" y1="${f.Y(z[1])}" x2="${f.X(t * u[0])}" y2="${f.Y(t * u[1])}" stroke="#c24a26" stroke-width="1.6"/>`; }).join('');
            out([['Variance gardée', fr(v, 3)], ['Erreur de reconstruction', fr(TOT - v, 3)], ['Somme', fr(TOT, 3)]]);
          }});
          ctx.choices([
            {text: 'Elle est minimale', right: true, why: 'Variance gardée + erreur de reconstruction = variance totale (constante, ici 2). Maximiser l’une, c’est minimiser l’autre : la PCA est la meilleure approximation par un axe, au sens des moindres carrés.'},
            {text: 'Elle est maximale', why: 'Leur somme est constante : quand la variance gardée monte, l’erreur baisse.'},
            {text: 'Elle ne dépend pas de l’axe', why: 'Tournez l’axe : les traits rouges s’allongent ou raccourcissent.'}
          ]);
        }},
      {title: 'Les unités, toujours', prompt: 'Même PCA, poids en kg, en grammes, ou centré-réduit. En grammes, que mesure la première composante ?',
        render(ctx) {
          const out = ctx.readout();
          const show = u => { const rows = train.map(a => (u === 'g' ? [a.x1 * 1000, a.x2] : u === 'z' ? [(a.x1 - sc.m1) / sc.s1, (a.x2 - sc.m2) / sc.s2] : [a.x1, a.x2])), s = share(rows), v = s.e[0].vector;
            out([['Unités', {kg: 'kg et cm', g: 'grammes et cm', z: 'centré-réduit'}[u]], ['PC1', `${fr(v[0], 3)} × poids ${v[1] < 0 ? '−' : '+'} ${fr(Math.abs(v[1]), 3)} × pelage`], ['Variance sur PC1', fr(100 * s.pct, 1) + ' %']]); };
          ctx.visual.innerHTML = `<div style="padding:14px;text-align:center;font-size:18px">Changez les unités et lisez les poids de PC1.</div>`;
          show('kg'); ctx.seg([['kg', 'kg'], ['g', 'grammes'], ['z', 'centré-réduit']], {value: 'kg', onChange: show});
          ctx.choices([
            {text: 'Presque uniquement le poids', right: true, why: 'En grammes, la variance du poids écrase celle du pelage : PC1 ≈ « poids » et « explique » 100 %. Sans standardisation, la PCA reflète d’abord les unités.'},
            {text: 'Un mélange équilibré des deux', why: 'C’est le cas centré-réduit, où les deux variables pèsent à égalité.'},
            {text: 'Surtout le pelage', why: 'Regardez les coefficients en grammes : celui du poids vaut presque 1.'}
          ]);
        }},
      {title: 'Valeurs propres', prompt: 'Matrice de covariance des données centrées-réduites ci-dessous. Quelle part de variance porte PC1 ?',
        render(ctx) {
          const Cm = M.cov(Z);
          ctx.visual.innerHTML = `<div style="padding:16px;text-align:center;overflow-x:auto">\\[\\begin{gathered}\\Sigma=\\begin{pmatrix}${fr(Cm[0][0], 2)} & ${fr(Cm[0][1], 3)}\\\\ ${fr(Cm[1][0], 3)} & ${fr(Cm[1][1], 2)}\\end{pmatrix}\\\\ \\lambda_1=${fr(EZ[0].value, 3)},\\ \\lambda_2=${fr(EZ[1].value, 3)}\\end{gathered}\\]</div>`;
          ctx.choices([
            {text: `${fr(100 * EZ[0].value / TOT, 0)} %`, right: true, why: `λ₁ / (λ₁ + λ₂) = ${fr(EZ[0].value, 3)} / ${fr(TOT, 2)}. L’axe de PC1 est le vecteur propre associé à λ₁ ; ici (${fr(EZ[0].vector[0], 3)} ; ${fr(EZ[0].vector[1], 3)}).`},
            {text: `${fr(100 * EZ[0].value, 0)} %`, why: 'Il faut diviser par la variance totale λ₁ + λ₂ (= 2 en centré-réduit).'},
            {text: '50 %', why: 'Ce serait le cas sans corrélation entre poids et pelage.'}
          ]);
        },
        details: String.raw`\[w_1=\arg\max_{\lVert w\rVert=1} w^\top\Sigma w,\qquad \Sigma w_1=\lambda_1 w_1\]<p>Rappel d’algèbre linéaire (C4) : pour une matrice symétrique, les vecteurs propres sont orthogonaux et les valeurs propres réelles.</p>`},
      {title: 'Combien de composantes ?', prompt: 'Six variables mesurées. Gardez le <b>moins</b> de composantes possible pour conserver au moins 80 % de la variance.',
        render(ctx) {
          const tot = SIX.reduce((s, v) => s + v, 0);
          const f = K.frame(ctx, {x: [.4, 6.6], y: [0, 3.2], w: 440, h: 230, xticks: 1, yticks: 1, xfmt: v => v, yfmt: v => v, xl: 'composante', yl: 'valeur propre', label: 'Éboulis', layers: ['b', 'c']});
          const out = ctx.readout(), goal = ctx.goal('≥ 80 % avec le moins de composantes');
          ctx.slider({label: 'composantes', values: [1, 2, 3, 4, 5, 6], value: 1, onInput: q => {
            f.layer('b').innerHTML = SIX.map((v, i) => `<rect x="${f.X(i + .65)}" y="${f.Y(v)}" width="${f.X(1.35) - f.X(.65)}" height="${f.Y(0) - f.Y(v)}" fill="${i < q ? '#0f766e' : '#b6ddd7'}" rx="4"/>`).join('');
            const cum = SIX.slice(0, q).reduce((s, v) => s + v, 0) / tot;
            out([['Composantes gardées', q], ['Variance cumulée', fr(100 * cum, 1) + ' %']]);
            if (cum >= .8 && SIX.slice(0, q - 1).reduce((s, v) => s + v, 0) / tot < .8) goal.met(`${q} composantes gardent ${fr(100 * cum, 1)} % : les six mesures reflètent surtout <mark>deux facteurs</mark> cachés. Le reste ressemble à du bruit.`);
          }});
        }},
      {title: 'PCA et classes', prompt: 'La PCA a été calculée sans regarder les espèces. PC1 est-il garanti d’être la meilleure direction pour séparer chats et chiens ?',
        render(ctx) {
          const u = EZ[0].vector, t = Z.map(z => z[0] * u[0] + z[1] * u[1]);
          const f = K.frame(ctx, {x: [-3, 3], y: [0, 1], w: 460, h: 110, xticks: 1, yticks: 1, xfmt: v => v, yfmt: () => '', xl: 'coordonnée sur PC1', label: 'Projection sur PC1', layers: ['p'], noclip: ['p']});
          f.layer('p').innerHTML = train.map((a, i) => `<g transform="translate(${f.X(t[i])},${f.Y(a.y ? .3 : .7)}) scale(.8)">${A.head(a.kind)}</g>`).join('');
          ctx.choices([
            {text: 'Non : la PCA maximise la variance, pas la séparation des classes', right: true, why: 'Ici PC1 sépare plutôt bien les espèces, parce que la plus grande variation vient justement d’elles. Ce n’est pas garanti : une variable très variable mais sans lien avec la cible dominerait PC1.'},
            {text: 'Oui, c’est son objectif', why: 'La PCA n’utilise jamais y : elle ne peut pas viser la séparation des classes.'}
          ]);
        }},
      {title: 'PCA sans fuite', prompt: 'On enchaîne PCA puis k-NN, et on choisit k par validation croisée. Où ajuste-t-on la PCA ?',
        render(ctx) {
          ctx.visual.innerHTML = `<div style="display:flex;gap:8px;justify-content:center;align-items:center;padding:18px;flex-wrap:wrap;font-weight:700"><span class="lab-goal" style="margin:0">standardiser</span>→<span class="lab-goal" style="margin:0">PCA</span>→<span class="lab-goal" style="margin:0">k-NN</span></div>`;
          ctx.choices([
            {text: 'Sur la partie apprentissage de chaque pli, comme le reste du pipeline', right: true, why: 'Moyennes, écarts-types et axes appris ne doivent rien devoir au pli de validation ni au test.'},
            {text: 'Une fois sur toutes les données : elle n’utilise pas les étiquettes', why: 'Même sans étiquettes, les axes calculés avec le test contiennent de l’information sur le test : c’est une fuite.'},
            {text: 'Sur le test, pour qu’il soit bien représenté', why: 'Le test ne sert qu’à l’évaluation finale.'}
          ]);
        }}
    ]},
    {title: 'Audit final', minutes: 25, steps: [
      {title: 'Quel protocole croire ?', prompt: 'Trois équipes annoncent un score. Touchez le seul protocole <b>valide</b>.',
        render(ctx) {
          const items = [
            ['Standardise toutes les données, découpe, puis teste : 97 %.', false, 'Le standardiseur a vu le test avant le découpage.'],
            ['Essaie 40 réglages et rapporte le meilleur score obtenu sur le test : 96 %.', false, 'Choisir sur le test rend son score optimiste : c’est devenu une validation.'],
            ['Choisit les réglages par validation croisée sur l’apprentissage, puis évalue une fois sur le test : 91 %.', true, 'Le score le plus bas est ici le seul crédible.']];
          let tries = 0;
          K.cards(ctx, items.map(i => i[0]), (j, b) => {
            if (items[j][1]) { b.classList.add('right'); ctx.say('good', items[j][2] + ' Un score honnête vaut mieux qu’un score flatteur.'); ctx.unlock(); }
            else { b.classList.add('wrong'); b.disabled = true; ctx.say('bad', items[j][2]); if (++tries >= 2) ctx.unlock(); }
          });
          ctx.visual.style.padding = '14px';
        }},
      {title: 'Comparer trois familles', prompt: 'Mêmes 4 plis de 8 animaux. Chaque ligne relie les scores d’un modèle. Que peut-on annoncer ?',
        render(ctx) {
          const f = K.frame(ctx, {x: [.6, 4.4], y: [.6, 1.02], w: 440, h: 240, xticks: 1, yticks: .1, xfmt: v => 'pli ' + v, yfmt: v => fr(100 * v, 0) + ' %', yl: 'exactitude', label: 'Scores par pli', layers: ['l']});
          f.layer('l').innerHTML = RES.map(([n, s, c], m) => `<path fill="none" stroke="${c}" stroke-width="2.6" d="${K.path(f, s.map((v, k) => [k + 1 + (m - 1) * .06, v]))}"/>` + s.map((v, k) => `<circle cx="${f.X(k + 1 + (m - 1) * .06)}" cy="${f.Y(v)}" r="5" fill="${c}"/>`).join('')).join('');
          ctx.readout()(RES.map(([n, s]) => [n, `${fr(100 * F.mean(s), 1)} %`]));
          const diff = Math.round((F.mean(RES[0][1]) - F.mean(RES[1][1])) * 32);
          ctx.choices([
            {text: `k-NN devance de ${diff} animaux sur 32 : écart réel mais fragile, à confirmer une fois sur le test`, right: true, why: 'Tout l’écart vient d’un seul pli. Avec 32 animaux, on garde k-NN comme candidat, on note l’incertitude, on ouvre le test une seule fois — et on rapporte aussi la baseline (50 %).'},
            {text: 'k-NN est le meilleur modèle pour ce problème, en général', why: 'Quatre plis de 8 animaux ne suffisent pas à une conclusion générale.'},
            {text: 'Les trois se valent : on choisit sur le test', why: 'Choisir sur le test, c’est le transformer en validation.'}
          ]);
        }}
    ]},
    {title: 'Vérifier', minutes: 5, steps: [
      {title: 'Ce que vous avez fait', free: true, prompt: 'En une séance, et en dix :',
        render(ctx) {
          ctx.visual.innerHTML = `<ul class="lab-recap"><li>trouvé l’axe de variance maximale en le faisant tourner ;</li><li>vu que variance gardée et erreur de reconstruction se complètent ;</li>
            <li>lu les valeurs propres et un éboulis ;</li><li>placé la PCA dans un pipeline sans fuite ;</li><li>audité des protocoles et comparé trois familles sur les mêmes plis.</li></ul>
            <p style="margin:6px 4px">Suite : <a href="./#td/td12">TD 12</a> · <a href="cm01-lab.html">recommencer au CM 1</a> · <a href="./#cm10">version texte</a></p>`;
          ctx.say('good', 'Fin du parcours MLF110. Le TD 12 reprend la PCA à la main et l’audit final.');
        }}
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 10', title: 'PCA et synthèse de l’évaluation', home: './#cm10', chapters, onFinish: () => (location.href = './#cours')}));
})();
