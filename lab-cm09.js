/* MLF110 · CM 09 — Clustering et évaluation des groupes, version « apprendre en faisant ».
   37 animaux sans étiquette (24 chats et chiens d'apprentissage + 13 lapins), poids (kg) et pelage (cm).
   Les espèces ne servent qu'à la fin, comme étiquettes externes. Demi-lunes : graine 5. */
(function () {
  'use strict';
  const A = window.Animals, C = window.CM06, F = window.LabFit, M = window.LabModels, L = window.Lab, K = window.LabKit, fr = L.fr;
  const P = [...C.train, ...A.rabbits], X = P.map(a => [a.x1, a.x2]), SPEC = P.map(a => a.y);
  const COL = ['#0f766e', '#2f62a3', '#e07b39', '#3d8a5a', '#6b6f7a', '#c24a26', '#8a4f8c', '#1d2433'];
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const BEST = Array.from({length: 8}, (_, i) => M.bestOf(X, i + 1, SEEDS));
  const SIL = BEST.map((r, i) => (i ? F.mean(M.silhouette(X, r.lab)) : null));
  const ARI = BEST.map(r => M.ari(r.lab, SPEC));
  const kSil = SIL.indexOf(Math.max(...SIL.slice(1))) + 1, kAri = ARI.indexOf(Math.max(...ARI)) + 1;

  function plane(into, o = {}) {
    const f = K.frame(into, {x: [2, 13], y: [0, 8], w: 11 * 40, h: 8 * 40, xticks: 2, yticks: 2, xfmt: v => v, yfmt: v => v, xl: 'Poids (kg)', yl: 'Pelage (cm)', label: 'Animaux sans étiquette', layers: ['lnk', 'pts', 'ctr'], noclip: ['pts', 'ctr', 'lnk']});
    const draw = (lab, C0, {species = false} = {}) => {
      f.layer('pts').innerHTML = P.map((a, i) => species ? `<g transform="translate(${f.X(a.x1)},${f.Y(a.x2)}) scale(.8)">${A.head(a.kind)}</g>` :
        `<circle class="${o.tap ? 'tap' : ''}" data-i="${i}" cx="${f.X(a.x1)}" cy="${f.Y(a.x2)}" r="6.5" fill="${lab ? COL[lab[i]] : '#cbd5e1'}" stroke="#fff" stroke-width="1.5"/>`).join('');
      f.layer('ctr').innerHTML = (C0 || []).map((c, j) => `<g transform="translate(${f.X(c[0])},${f.Y(c[1])})"><path d="M-9 0H9M0-9V9" stroke="${COL[j]}" stroke-width="4" stroke-linecap="round"/><circle r="11" fill="none" stroke="${COL[j]}" stroke-width="2"/></g>`).join('');
    };
    return {f, draw};
  }

  const chapters = [
    {title: 'k-means pas à pas', minutes: 40, steps: [
      {title: 'Des groupes sans étiquette', prompt: 'Ces 37 animaux n’ont <b>aucune étiquette</b>. Combien de groupes voyez-vous ?',
        render(ctx) {
          plane(ctx).draw(null);
          const box = L.el('div', 'lab-choices');
          ['2', '3', '4 ou plus'].forEach(t => { const b = L.el('button', 'lab-choice', t + ' groupes'); b.type = 'button';
            b.addEventListener('click', () => { box.querySelectorAll('button').forEach(x => (x.disabled = true)); b.classList.add('right');
              ctx.say('info', 'Il n’y a pas de bonne réponse fournie : <mark>sans étiquette</mark>, le nombre de groupes est une décision à justifier. k-means va en trouver autant qu’on lui en demande.'); ctx.unlock(); });
            box.append(b); });
          ctx.extra.append(box);
        }},
      {title: 'Affecter, recentrer', prompt: 'Trois centres (croix). Alternez <b>Affecter</b> (chaque animal va au centre le plus proche) et <b>Recentrer</b> (chaque centre va au milieu de son groupe) jusqu’à ce que plus rien ne bouge.',
        render(ctx) {
          const pl = plane(ctx), out = ctx.readout(), goal = ctx.goal('Atteignez la convergence');
          let Cs = [[3, 7], [4, 6.5], [12, 1]], lab = null, phase = 'assign', it = 0;
          const show = () => { pl.draw(lab, Cs); out([['Itération', it], ['Inertie', lab ? fr(M.inertia(X, lab, Cs), 2) : '—'], ['Prochaine étape', phase === 'assign' ? 'Affecter' : 'Recentrer']]); };
          const a = L.el('button', 'lab-btn', 'Affecter'), r = L.el('button', 'lab-btn', 'Recentrer'); a.type = r.type = 'button';
          const sync = () => { a.disabled = phase !== 'assign'; r.disabled = phase !== 'recenter'; };
          a.addEventListener('click', () => {
            const nl = M.assign(X, Cs), same = lab && nl.every((v, i) => v === lab[i]); lab = nl; it++; phase = 'recenter'; show(); sync();
            if (same) { goal.met(`Plus aucun animal ne change de groupe : convergence en ${it} affectations. Inertie ${fr(M.inertia(X, lab, Cs), 2)} : somme des carrés des distances aux centres.`); a.disabled = r.disabled = true; }
          });
          r.addEventListener('click', () => { Cs = M.recenter(X, lab, Cs); phase = 'assign'; show(); sync(); });
          ctx.controls.append(a, r); show(); sync();
        },
        details: String.raw`\[\min_{C_1,\dots,C_k}\ \sum_{j=1}^k\sum_{x\in C_j}\lVert x-\mu_j\rVert^2\]<p>Chaque étape fait baisser (ou garder) l’inertie : l’algorithme s’arrête toujours, mais pas forcément au meilleur minimum.</p>`},
      {title: 'Un départ malchanceux', prompt: 'Relancez k-means (k = 3) avec des centres de départ tirés au hasard. Trouvez un départ qui aboutit à un <b>mauvais</b> résultat.',
        render(ctx) {
          const pl = plane(ctx), out = ctx.readout(), goal = ctx.goal('Trouvez un minimum local (inertie ≥ 10 % au-dessus du meilleur)');
          let seed = 2, best = Infinity;   // premier départ affiché : un bon résultat
          const run = () => { seed++; const r = M.kmeans(X, M.randomInit(X, 3, F.rng(seed))); best = Math.min(best, r.inertia); pl.draw(r.lab, r.C);
            out([['Départ n°', seed], ['Inertie finale', fr(r.inertia, 1)], ['Meilleure vue', fr(best, 1)]]);
            if (r.inertia > 1.1 * BEST[2].inertia) goal.met(`Inertie ${fr(r.inertia, 1)} contre ${fr(BEST[2].inertia, 1)} au mieux : k-means s’est arrêté dans un <mark>minimum local</mark>. En pratique : plusieurs départs (k-means++), on garde la plus petite inertie.`); };
          const b = L.el('button', 'lab-btn', 'Nouveau départ'); b.type = 'button'; b.addEventListener('click', run); ctx.controls.append(b); run();
        },
        details: '<p>k-means++ : le premier centre est tiré au hasard ; chaque centre suivant est tiré avec une probabilité proportionnelle à D(x)², où D(x) est la distance au centre <em>le plus proche parmi tous ceux déjà choisis</em>.</p>'},
      {title: 'Les unités, encore', prompt: 'On exprime le poids en <b>grammes</b>. Les groupes trouvés (k = 3) correspondent-ils encore aux espèces ?',
        render(ctx) {
          const pl = plane(ctx), out = ctx.readout();
          const show = u => { const Xu = u === 'g' ? P.map(a => [a.x1 * 1000, a.x2]) : X, r = M.bestOf(Xu, 3, [1, 2, 3, 4, 5]); pl.draw(r.lab, u === 'g' ? null : r.C);
            out([['Unité', u === 'g' ? 'grammes' : 'kg'], ['Accord avec les espèces (ARI)', fr(M.ari(r.lab, SPEC), 2)]]); };
          show('kg');
          const seg = ctx.seg([['kg', 'kg'], ['g', 'grammes']], {value: 'kg', disabled: !ctx.solved, onChange: show});
          ctx.choices([
            {text: 'Non : seul le poids compte, les groupes deviennent des tranches', right: true, why: 'Basculez : les groupes deviennent des tranches verticales de poids. Comme pour k-NN, centrer-réduire (sur les données utilisées) rend les variables comparables.'},
            {text: 'Oui, l’unité ne change rien', why: 'L’inertie additionne des écarts au carré : en grammes, l’écart de poids écrase celui du pelage.'}
          ], {onRight: () => seg.enable()});
        }},
      {title: 'Des groupes pas ronds', prompt: 'Deux demi-lunes emboîtées. Que fait k-means avec k = 2 ?',
        render(ctx) {
          const mo = M.moons(5, 60), Xm = mo.map(p => [p.x1, p.x2]), r = M.bestOf(Xm, 2, [1, 2, 3]);
          const f = K.frame(ctx, {x: [-1.3, 2.3], y: [-1, 1.3], w: 440, h: 280, xticks: 1, yticks: 1, xfmt: v => v, yfmt: v => v, label: 'Demi-lunes', layers: ['p']});
          const show = which => { f.layer('p').innerHTML = mo.map((p, i) => `<circle cx="${f.X(p.x1)}" cy="${f.Y(p.x2)}" r="5.5" fill="${COL[which === 'true' ? p.y : r.lab[i]]}" stroke="#fff"/>`).join(''); };
          show('km'); ctx.seg([['km', 'groupes k-means'], ['true', 'vraies formes']], {value: 'km', onChange: show});
          ctx.readout()([['Accord avec les formes (ARI)', fr(M.ari(r.lab, mo.map(p => p.y)), 2)]]);
          ctx.choices([
            {text: 'Il coupe en deux par une droite, à travers les lunes', right: true, why: 'Affecter au centre le plus proche découpe le plan en régions séparées par des droites : k-means cherche des groupes compacts et ronds. Pour d’autres formes, d’autres méthodes (DBSCAN, hiérarchique à lien simple).'},
            {text: 'Il retrouve les deux lunes', why: 'Comparez avec « vraies formes » : la coupure traverse les lunes.'}
          ]);
        }}
    ]},
    {title: 'Regrouper pas à pas', minutes: 10, steps: [
      {title: 'Fusionner les plus proches', prompt: 'Lien simple : à chaque étape, on fusionne les deux groupes les plus proches. Touchez deux points des groupes à fusionner.',
        render(ctx) {
          const pts = [[1, 1], [1.5, 1.2], [4, 4], [4.4, 4.1], [4.2, 5], [8, 2]], name = 'ABCDEF';
          let groups = pts.map((_, i) => [i]), sel = null, merges = []; const height = {};
          const dist = (g, h) => Math.min(...g.flatMap(i => h.map(j => Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]))));
          const d0 = K.duo(ctx), l = K.half(d0, 260), r = K.half(d0, 260);
          const f = K.frame(l, {x: [0, 9], y: [0, 6], w: 270, h: 180, xticks: 3, yticks: 2, xfmt: v => v, yfmt: v => v, label: 'Six points', layers: ['g', 'p']});
          const dg = K.frame(r, {x: [0, 6], y: [0, 4.5], w: 240, h: 180, xticks: 1, yticks: 1, xfmt: () => '', yfmt: v => v, yl: 'distance de fusion', label: 'Dendrogramme', layers: ['d'], noclip: ['d']});
          const out = ctx.readout(), goal = ctx.goal('Réalisez les 5 fusions');
          const gi = i => groups.findIndex(g => g.includes(i));
          const draw = () => {
            f.layer('p').innerHTML = pts.map(([x, y], i) => `<g class="tap" data-i="${i}"><circle cx="${f.X(x)}" cy="${f.Y(y)}" r="9" fill="${COL[gi(i) % 8]}" stroke="${sel === i ? '#1d2433' : '#fff'}" stroke-width="3"/><text x="${f.X(x)}" y="${f.Y(y) - 13}" text-anchor="middle" font-size="12" font-weight="700">${name[i]}</text></g>`).join('');
            dg.layer('d').innerHTML = [...name].map((c, i) => `<text x="${dg.X(i + .5)}" y="${dg.Y(0) + 16}" text-anchor="middle" font-size="12" font-weight="700">${c}</text>`).join('') + merges.map(m => `<path d="M${dg.X(m.x1)},${dg.Y(m.h1)}V${dg.Y(m.d)}H${dg.X(m.x2)}V${dg.Y(m.h2)}" fill="none" stroke="#0f766e" stroke-width="2"/><text x="${dg.X((m.x1 + m.x2) / 2)}" y="${dg.Y(m.d) - 4}" text-anchor="middle" font-size="11">${fr(m.d, 2)}</text>`).join('');
            out([['Groupes', groups.length], ['Fusions', merges.length + ' / 5']]);
          };
          const pos = {}; [0, 1, 2, 3, 4, 5].forEach(i => (pos[i] = i + .5));
          f.svg.addEventListener('click', ev => {
            const t = ev.target.closest('[data-i]'); if (!t) return; const i = +t.dataset.i;
            if (sel == null || gi(sel) === gi(i)) { sel = i; draw(); return; }
            const a = gi(sel), b = gi(i), d = dist(groups[a], groups[b]);
            let bestD = Infinity; for (let x = 0; x < groups.length; x++) for (let y = x + 1; y < groups.length; y++) bestD = Math.min(bestD, dist(groups[x], groups[y]));
            if (d > bestD + 1e-9) { ctx.say('bad', `Distance ${fr(d, 2)} : une autre paire de groupes est plus proche (${fr(bestD, 2)}).`); sel = null; draw(); return; }
            const ga = groups[a], gb = groups[b], xa = F.mean(ga.map(k => pos[k])), xb = F.mean(gb.map(k => pos[k]));
            const hk = g => height[[...g].sort().join()] || 0;
            merges.push({x1: xa, x2: xb, h1: hk(ga), h2: hk(gb), d}); height[[...ga, ...gb].sort().join()] = d; groups = groups.filter((_, k) => k !== a && k !== b).concat([[...ga, ...gb]]); sel = null;
            ctx.say('info', `Fusion à la distance ${fr(d, 2)}.`); draw();
            if (groups.length === 1) goal.met('Le dendrogramme garde toute l’histoire des fusions. Couper à une hauteur donne un nombre de groupes ; un grand saut de hauteur suggère où couper.');
          });
          draw();
        }, hint: 'Touchez deux points de groupes différents'}
    ]},
    {title: 'Évaluer des groupes', minutes: 30, steps: [
      {title: 'L’inertie baisse toujours', prompt: 'Inertie de la meilleure partition pour chaque k. Choisir k au <b>minimum</b> de l’inertie, est-ce une bonne idée ?',
        render(ctx) {
          const f = K.frame(ctx, {x: [1, 8], y: [0, 380], w: 440, h: 230, xticks: 1, yticks: 100, xfmt: v => v, yfmt: v => v, xl: 'k', yl: 'inertie', label: 'Méthode du coude', layers: ['c', 'p']});
          f.layer('c').innerHTML = `<path class="curve" d="${K.path(f, BEST.map((r, i) => [i + 1, r.inertia]))}"/>` + BEST.map((r, i) => `<circle class="dot-seen" cx="${f.X(i + 1)}" cy="${f.Y(r.inertia)}" r="5"/>`).join('');
          const pl = L.el('div'); ctx.extra.before(pl);
          ctx.slider({label: 'k', values: [1, 2, 3, 4, 5, 6, 7, 8], value: 3, onInput: k => { f.layer('p').innerHTML = `<circle class="dot-now" cx="${f.X(k)}" cy="${f.Y(BEST[k - 1].inertia)}" r="7"/>`; }});
          ctx.choices([
            {text: 'Non : elle diminue toujours, jusqu’à 0 avec un groupe par animal', right: true, why: `Inertie ${BEST.slice(0, 4).map(r => fr(r.inertia, 0)).join(' → ')}… On cherche plutôt un <mark>coude</mark>, où ajouter un groupe rapporte peu (ici vers k = 3).`},
            {text: 'Oui, c’est le critère de k-means', why: 'k-means minimise l’inertie pour un k fixé ; comparer des k différents avec elle favorise toujours le plus grand.'}
          ]);
        }},
      {title: 'La silhouette', prompt: 'La silhouette compare la distance à son groupe et au groupe voisin. Trouvez le k qui donne la meilleure silhouette moyenne.',
        render(ctx) {
          const pl = plane(ctx), out = ctx.readout(), goal = ctx.goal('Trouvez le k de silhouette maximale');
          ctx.slider({label: 'k', values: [2, 3, 4, 5, 6, 7, 8], value: 2, onInput: k => {
            const r = BEST[k - 1]; pl.draw(r.lab, r.C);
            out([['k', k], ['Silhouette moyenne', fr(SIL[k - 1], 3)]]);
            if (k === kSil) goal.met(`k = ${k} : silhouette ${fr(SIL[k - 1], 3)}, la plus haute… de peu (k = 3 : ${fr(SIL[2], 3)}). Un indice interne mesure une géométrie, pas l’utilité des groupes.`);
          }});
        },
        details: String.raw`\[s(i)=\frac{b(i)-a(i)}{\max\{a(i),b(i)\}}\in[-1,1]\]<p>a(i) : distance moyenne aux autres membres de son groupe ; b(i) : distance moyenne au groupe voisin le plus proche.</p>`},
      {title: 'Révéler les espèces', prompt: 'Exceptionnellement, on connaît les espèces. Comparez groupes et espèces selon k. Faut-il choisir k ainsi en pratique ?',
        render(ctx) {
          const pl = plane(ctx), out = ctx.readout(); let k = 3, sp = false;
          const show = () => { const r = BEST[k - 1]; pl.draw(r.lab, sp ? null : r.C, {species: sp}); out([['k', k], ['Silhouette', fr(SIL[k - 1] ?? 0, 3)], ['Accord avec les espèces (ARI)', fr(ARI[k - 1], 3)]]); };
          ctx.slider({label: 'k', values: [2, 3, 4, 5, 6, 7, 8], value: 3, onInput: v => { k = v; show(); }});
          ctx.seg([['g', 'groupes'], ['s', 'espèces']], {value: 'g', onChange: v => { sp = v === 's'; show(); }});
          ctx.choices([
            {text: 'Non : en vrai problème non supervisé, ces étiquettes n’existent pas', right: true, why: `Ici l’accord est maximal pour k = ${kAri} (ARI ${fr(ARI[kAri - 1], 2)}), alors que la silhouette préférait k = ${kSil}. L’ARI sert à <mark>valider</mark> une méthode quand des étiquettes externes existent ; sinon, on juge l’utilité des groupes avec le métier.`},
            {text: 'Oui, on choisit toujours le k d’ARI maximal', why: 'Pour calculer l’ARI, il faut déjà connaître la bonne réponse : ce n’est plus du non supervisé.'}
          ]);
        },
        details: '<p>ARI = 1 : partitions identiques ; ≈ 0 : accord attendu par hasard. Il ne dépend pas des noms donnés aux groupes.</p>'}
    ]},
    {title: 'Vérifier', minutes: 10, steps: [
      {title: 'Ce que vous avez fait', free: true, prompt: 'En une séance :',
        render(ctx) {
          ctx.visual.innerHTML = `<ul class="lab-recap"><li>fait tourner k-means à la main jusqu’à la convergence ;</li><li>trouvé un minimum local ;</li><li>vu les unités et les formes tromper k-means ;</li>
            <li>construit un dendrogramme fusion par fusion ;</li><li>vu l’inertie baisser toujours et la silhouette hésiter ;</li><li>distingué indices internes et accord avec des étiquettes externes.</li></ul>
            <p style="margin:6px 4px">Suite : <a href="./#td/td11">TD 11</a> · <a href="cm10-lab.html">CM 10 interactif</a> · <a href="./#cm09">version texte</a></p>`;
          ctx.say('good', 'Prochaine étape : résumer deux variables en une seule.');
        }}
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 09', title: 'Clustering et évaluation des groupes', home: './#cm09', chapters, onFinish: () => (location.href = 'cm10-lab.html')}));
})();
