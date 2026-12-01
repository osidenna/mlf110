/* MLF110 · CM 06 — k-NN et qualité du classement, version « apprendre en faisant ».
   Tous les nombres affichés sont calculés par lab-cm06-data.js (vérifiés par scripts/check-cm06-lab.py). */
(function () {
  'use strict';
  const A = window.Animals, C = window.CM06, L = window.Lab, fr = L.fr;
  const kindOf = y => (y ? 'chien' : 'chat');
  const word = y => (y ? '<span class="dog-t">chien</span>' : '<span class="cat-t">chat</span>');
  const headSvg = (kind, size = 28) => `<svg viewBox="-13 -17 26 27" width="${size}" height="${size}" aria-hidden="true">${A.head(kind)}</svg>`;

  const K = window.LabKit, scatter = K.scatter;

  const voteChips = nb => `<div style="display:flex;gap:2px;flex-wrap:wrap">${nb.map(n => headSvg(n.a.kind, 30)).join('')}</div>`;

  /* ---------- Classement : colonnes de scores (k = 5, sans lui-même), seuil déplaçable. ---------- */
  const RANK = (() => {
    const scores = C.looScores(C.RANK_K, 'kg'), labels = C.dev.map(a => a.y);
    const values = [...new Set(scores)].sort((a, b) => b - a);
    const cols = values.map(v => C.dev.map((a, i) => ({a, s: scores[i]})).filter(e => e.s === v).sort((u, w) => w.a.y - u.a.y || u.a.id - w.a.id));
    return {scores, labels, values, cols, cur: C.curves(labels, scores)};
  })();

  function ranking(ctx, o = {}) {
    const CW = 84, RW = 28, top = 34, rows = Math.max(...RANK.cols.map(c => Math.ceil(c.length / 2)));
    const w = 30 + RANK.cols.length * CW, h = top + rows * RW + 40;
    const s = L.svg(w, h, 'Animaux rangés par score décroissant');
    const colX = j => 30 + j * CW;
    let base = RANK.values.map((v, j) => `<text class="tick" x="${colX(j) + CW / 2}" y="20" text-anchor="middle" font-size="13">${fr(o.transform ? o.transform(v) : v, 2)}</text>`).join('');
    base += `<text class="ax-label" x="${w / 2}" y="${h - 8}" text-anchor="middle">score décroissant →</text>`;
    s.innerHTML = '<g class="g-zone"></g>' + base + '<g class="g-pts"></g><g class="g-marks"></g><g class="g-thr"></g>';
    const pts = [];
    RANK.cols.forEach((col, j) => col.forEach((e, r) => {
      const x = colX(j) + 22 + (r % 2) * 38, y = top + Math.floor(r / 2) * RW + 14;
      pts.push({e, x, y});
    }));
    s.querySelector('.g-pts').innerHTML = pts.map(p => `<g class="${o.onTap ? 'tap' : ''}" data-id="${p.e.a.id}" transform="translate(${p.x},${p.y}) scale(.9)">${A.head(p.e.a.kind)}</g>`).join('');
    (o.into || ctx.visual).append(s);
    let j = o.threshold ?? null;
    function draw() {
      if (j == null) return;
      const bx = colX(j) - 1;
      s.querySelector('.g-zone').innerHTML = j ? `<rect class="pos-zone" x="${colX(0)}" y="28" width="${bx - colX(0)}" height="${h - 64}" rx="8"/>` : '';
      s.querySelector('.g-thr').innerHTML = `<line class="thr" x1="${bx}" x2="${bx}" y1="26" y2="${h - 34}"/><rect class="thr-handle" x="${bx - 9}" y="${h - 40}" width="18" height="18" rx="5"/>`;
      o.onThreshold?.(j, RANK.cur.pts[j]);
    }
    if (o.onTap) s.addEventListener('click', ev => { const t = ev.target.closest('[data-id]'); if (t) o.onTap(pts.find(p => p.e.a.id === +t.dataset.id), api); });
    if (j != null) {
      let on = false;
      const move = ev => { const p = L.svgPoint(s, ev); const nj = Math.max(0, Math.min(RANK.cols.length, Math.round((p.x - 30) / CW))); if (nj !== j) { j = nj; draw(); } };
      s.addEventListener('pointerdown', ev => { if (ev.target.closest('.tap')) return; on = true; s.setPointerCapture(ev.pointerId); move(ev); });
      s.addEventListener('pointermove', ev => { if (on) move(ev); });
      s.addEventListener('pointerup', () => (on = false));
      const nav = L.el('div', 'lab-seg');
      const mk = (t, d) => { const b = L.el('button', '', t); b.type = 'button'; b.addEventListener('click', () => { j = Math.max(0, Math.min(RANK.cols.length, j + d)); draw(); }); return b; };
      nav.append(mk('◀ seuil', -1), mk('seuil ▶', 1)); ctx.controls.append(nav);
    }
    const api = {mark(id, cls) { const p = pts.find(q => q.e.a.id === id); s.querySelector('.g-marks').innerHTML += `<circle class="${cls}" cx="${p.x}" cy="${p.y}" r="14"/>`; }, draw, svg: s};
    draw();
    return api;
  }

  /* ---------- Petits graphiques : ROC, PR (boîte à outils partagée), erreur selon k. ---------- */
  const plot = (ctx, o) => K.unitPlot(o.into || ctx.visual, o);
  const pathOf = (pl, pts) => K.path(pl, pts);
  const duo = K.duo, half = K.half;

  function errorChart(ctx, series, into) {
    const w = 560, h = 300, ml = 46, mb = 40, P = {w: w - ml - 16, h: h - mb - 14};
    const ks = C.K_RANGE, maxE = Math.max(...series.flatMap(s => s.err), 6);
    const px = i => ml + i / (ks.length - 1) * P.w, py = e => 14 + (1 - e / maxE) * P.h;
    const s = L.svg(w, h, 'Erreurs leave-one-out selon k');
    let b = `<line class="ax" x1="${ml}" x2="${ml + P.w}" y1="${py(0)}" y2="${py(0)}"/><line class="ax" x1="${ml}" x2="${ml}" y1="14" y2="${py(0)}"/>`;
    ks.forEach((k, i) => (b += `<text class="tick" x="${px(i)}" y="${py(0) + 16}" text-anchor="middle">${k}</text>`));
    for (let e = 0; e <= maxE; e += 2) b += `<text class="tick" x="${ml - 8}" y="${py(e) + 4}" text-anchor="end">${e}</text>`;
    b += `<text class="ax-label" x="${ml + P.w / 2}" y="${h - 4}" text-anchor="middle">k (nombre de voisins)</text><text class="ax-label" x="13" y="${14 + P.h / 2}" text-anchor="middle" transform="rotate(-90 13 ${14 + P.h / 2})">erreurs sur 32</text>`;
    b += series.map(sr => `<path fill="none" stroke="${sr.color}" stroke-width="2.6" ${sr.dash ? 'stroke-dasharray="6 4"' : ''} d="M${sr.err.map((e, i) => `${px(i)},${py(e)}`).join('L')}"/>` +
      `<text x="${px(ks.length - 1) - 4}" y="${py(sr.err[sr.err.length - 1]) - 8}" text-anchor="end" font-size="13" font-weight="700" fill="${sr.color}">${sr.label}</text>`).join('');
    s.innerHTML = b + '<g class="g-now"></g>';
    (into || ctx.visual).append(s);
    return k => { const i = ks.indexOf(k); s.querySelector('.g-now').innerHTML = `<line x1="${px(i)}" x2="${px(i)}" y1="14" y2="${py(0)}" stroke="#0f766e" stroke-dasharray="3 3"/>` + series.map(sr => `<circle class="dot-now" cx="${px(i)}" cy="${py(sr.err[i])}" r="6"/>`).join(''); };
  }

  /* ---------- Les étapes. ---------- */
  const nearestK = C.neighbors(C.QUERY_K, 1)[0];
  const firstDogK = [1, 3, 5, 7, 9].find(k => C.decide(C.score(C.QUERY_K, k)) === 1);
  const ERR = Object.fromEntries(C.UNITS.map(u => [u, C.K_RANGE.map(k => C.looErrors(k, u))]));
  const minErr = Math.min(...ERR.kg), bestKs = C.K_RANGE.filter((k, i) => ERR.kg[i] === minErr);
  const thrAll = RANK.cur.pts.findIndex(p => p.tpr === 1);
  const topCat = RANK.cols[0].find(e => e.a.y === 0);

  const chapters = [
    {title: 'Qui sont mes voisins ?', minutes: 15, steps: [
      {title: 'Chat ou chien ?', prompt: 'Un animal inconnu <b>?</b> pèse 7,2 kg, avec un pelage de 1,4 cm. D’après le nuage, chat ou chien ?',
        render(ctx) {
          scatter(ctx, {query: C.QUERY_K, state: {rings: false}});
          const box = L.el('div', 'lab-choices');
          [['chat', 'Plutôt un chat'], ['chien', 'Plutôt un chien']].forEach(([k, t]) => {
            const b = L.el('button', 'lab-choice', `${headSvg(k, 26)} ${t}`); b.type = 'button';
            b.addEventListener('click', () => { box.querySelectorAll('button').forEach(x => (x.disabled = true)); b.classList.add('right');
              ctx.say('info', 'Pour répondre, votre œil a cherché les animaux <mark>proches</mark> du ?. C’est exactement la règle de k-NN.'); ctx.unlock(); });
            box.append(b);
          });
          ctx.extra.append(box);
        }},
      {title: 'Le plus proche', prompt: 'Touchez l’animal le plus proche du <b>?</b> (distance en ligne droite).',
        render(ctx) {
          let tries = 0;
          const sp = scatter(ctx, {query: C.QUERY_K, state: {rings: false}, onTap(a, api) {
            const d = Math.hypot(a.x1 - C.QUERY_K.x1, a.x2 - C.QUERY_K.x2);
            if (a.id === nearestK.a.id) {
              api.set({k: 1, rings: true, marks: ''});
              ctx.say('good', `Oui : un ${word(a.y)} à d = ${fr(d)}. Avec <mark>k = 1</mark>, k-NN prédit donc ${word(a.y)}.`); ctx.unlock();
            } else {
              tries++;
              api.set({marks: (api.state.marks || '') + `<circle class="pick-bad" cx="${api.X(a.x1)}" cy="${api.Y(a.x2)}" r="13"/>`});
              ctx.say('bad', `Celui-ci est à d = ${fr(d)}. Un autre animal est plus près.`);
              if (tries >= 2) { api.set({k: 1, rings: true}); ctx.say('info', `Le plus proche est ce ${word(nearestK.a.y)}, à d = ${fr(nearestK.d)}.`); ctx.unlock(); }
            }
          }});
          if (ctx.solved) sp.set({k: 1, rings: true});
        },
        details: String.raw`<p>Distance euclidienne entre deux animaux :</p>\[d(x,z)=\sqrt{(x_1-z_1)^2+(x_2-z_2)^2}\]<p>Le graphique utilise la même échelle sur les deux axes : la distance vue est la distance calculée.</p>`},
      {title: 'Faire voter k voisins', prompt: 'Augmentez <b>k</b>. À partir de quel k le vote bascule-t-il vers « chien » ?',
        render(ctx) {
          const out = ctx.readout(), goal = ctx.goal(`Trouvez le plus petit k qui donne « chien »`);
          const sp = scatter(ctx, {query: C.QUERY_K, state: {k: 1, hood: true}, onDraw(nb) {
            const dogs = nb.filter(n => n.a.y).length;
            out([['Voisins', voteChips(nb)], ['Chiens / k', `${dogs} / ${nb.length}`], ['Décision', word(dogs / nb.length >= .5 ? 1 : 0)]]);
            if (nb.length === firstDogK) goal.met(`k = ${firstDogK} : ${dogs} chiens sur ${firstDogK}. Un seul ${word(0)} tout proche ne suffit plus.`);
          }});
          ctx.slider({label: 'k', values: [1, 3, 5, 7, 9], value: 1, onInput: k => sp.set({k})});
        }},
      {title: 'Le vote devient un score', prompt: 'Avec k = 5, quel <b>score</b> k-NN donne-t-il au ? ?',
        render(ctx) {
          const nb = C.neighbors(C.QUERY_K, 5), dogs = nb.filter(n => n.a.y).length, sc = dogs / 5;
          ctx.visual.innerHTML = `<div style="display:flex;justify-content:center;gap:10px;padding:18px 0">${nb.map(n => headSvg(n.a.kind, 64)).join('')}</div>`;
          ctx.choices([
            {text: fr(sc), right: true, why: `Oui : ${dogs} chiens sur 5 → score ${fr(sc)}. Décision « chien » si score ≥ 0,5.`},
            {text: String(dogs), why: 'C’est le nombre de chiens. Le score est une fraction : on divise par k.'},
            {text: '0,5', why: '0,5 est le seuil de décision, pas le score de ce point.'}
          ]);
        },
        details: String.raw`\[\widehat p_k(\text{chien}\mid x)=\frac1k\sum_{i\in N_k(x)}\mathbf 1\{y_i=\text{chien}\}\]<p>Avec k = 5, les scores possibles sont 0 ; 0,2 ; … ; 1. Ce score n’est pas automatiquement une probabilité bien calibrée.</p>`},
      {title: 'Toute la carte', prompt: 'Faites glisser le <b>?</b>. Trouvez un endroit où k = 1 et k = 15 ne sont pas d’accord.',
        render(ctx) {
          const out = ctx.readout(), goal = ctx.goal('Trouvez un désaccord entre k = 1 et k = 15');
          const sp = scatter(ctx, {query: {x1: 4, x2: 6.6, id: -3}, drag: true, state: {k: 1, lattice: true, rings: false}, onDraw(nb, q) {
            const d1 = C.decide(C.score(q, 1)), d15 = C.decide(C.score(q, 15));
            out([['k = 1', word(d1)], ['k = 15', word(d15)]]);
            if (d1 !== d15) goal.met('Désaccord ! Près d’un animal isolé, k = 1 le suit ; k = 15 lisse la frontière.');
          }});
          ctx.seg([[1, 'carte k = 1'], [15, 'carte k = 15']], {value: 1, onChange: k => sp.set({k: +k})});
        },
        hint: 'Déplacez le ? (souris, doigt ou flèches du clavier)'}
    ]},
    {title: 'Les unités décident', minutes: 15, steps: [
      {title: 'Kilogrammes ou grammes ?', prompt: 'On note le poids en <b>grammes</b>. Les 5 voisins du ? changent-ils ?',
        render(ctx) {
          const out = ctx.readout();
          const sp = scatter(ctx, {query: C.QUERY_UNITS, state: {k: 5, hood: true}, onDraw(nb, q, st) {
            const s = C.score(q, 5, st.unit); out([['Unité', st.unit === 'g' ? 'grammes' : 'kg'], ['Score', fr(s)], ['Décision', word(C.decide(s))]]);
          }});
          const seg = ctx.seg([['kg', 'kg'], ['g', 'grammes']], {value: 'kg', disabled: !ctx.solved, onChange: u => sp.set({unit: u})});
          const sKg = C.score(C.QUERY_UNITS, 5, 'kg'), sG = C.score(C.QUERY_UNITS, 5, 'g');
          ctx.choices([
            {text: 'Oui', right: true, why: `Basculez en grammes : la zone des voisins devient une bande verticale. Score ${fr(sKg)} → ${fr(sG)} : la décision change.`},
            {text: 'Non : c’est le même animal', why: '1 kg = 1 000 g : l’écart de poids écrase alors l’écart de pelage dans la distance.'}
          ], {onRight: () => seg.enable()});
        }},
      {title: 'Centrer-réduire', prompt: 'Exprimez chaque variable en écarts-types (z). Puis : où calcule-t-on moyenne et écart-type ?',
        render(ctx) {
          const sp = scatter(ctx, {query: C.QUERY_UNITS, state: {k: 5, hood: true}});
          ctx.seg([['kg', 'kg'], ['g', 'grammes'], ['z', 'centré-réduit']], {value: 'kg', onChange: u => sp.set({unit: u})});
          ctx.choices([
            {text: 'Sur l’apprentissage seulement (dans chaque pli)', right: true, why: 'Oui. Validation et test ne doivent influencer ni les voisins ni les échelles.'},
            {text: 'Sur toutes les données, test compris', why: 'Fuite : les animaux du test déplaceraient déjà la géométrie, même sans leurs étiquettes.'},
            {text: 'Sur la validation', why: 'La validation sert à juger un réglage, pas à l’ajuster.'}
          ]);
        },
        details: String.raw`\[z_j=\frac{x_j-\bar x_j}{s_j}\]<p>La standardisation ne suppose pas une distribution symétrique et ne résiste pas aux valeurs extrêmes.</p>`}
    ]},
    {title: 'Choisir k', minutes: 15, steps: [
      {title: 'Ni trop petit, ni trop grand', prompt: 'Chacun des 32 animaux (test mis de côté) est prédit par ses voisins, <b>sans lui-même</b>. Où l’erreur est-elle minimale ?',
        render(ctx) {
          const out = ctx.readout(), goal = ctx.goal('Trouvez un k avec le moins d’erreurs');
          const mark = errorChart(ctx, [{err: ERR.kg, color: '#0f766e', label: 'kg'}]);
          ctx.slider({label: 'k', values: C.K_RANGE, value: 1, onInput: k => {
            mark(k); const e = ERR.kg[C.K_RANGE.indexOf(k)]; out([['k', k], ['Erreurs', `${e} / 32`]]);
            if (e === minErr) goal.met(`${minErr} erreur sur 32 pour k ∈ {${bestKs.join(', ')}}. Plusieurs k se valent : l’écart n’est que d’un animal.`);
          }});
        },
        details: '<p>Chaque animal est prédit sans lui-même (leave-one-out, CM 3). Le test reste fermé jusqu’à l’évaluation finale. Avec k pair, une égalité de vote est tranchée « chien » (score ≥ 0,5) : le curseur n’utilise que des k impairs.</p>'},
      {title: 'Quelle échelle ?', prompt: 'Les trois courbes utilisent la même règle. Laquelle ne descend <b>jamais</b> sous 3 erreurs ?',
        render(ctx) {
          const mark = errorChart(ctx, [{err: ERR.kg, color: '#1d2433', label: 'kg'}, {err: ERR.g, color: '#c24a26', label: 'grammes', dash: true}, {err: ERR.z, color: '#2f62a3', label: 'centré-réduit'}]);
          ctx.slider({label: 'k', values: C.K_RANGE, value: 5, onInput: mark});
          ctx.choices([
            {text: 'grammes', right: true, why: `Minimum ${Math.min(...ERR.g)} erreurs en grammes, contre ${Math.min(...ERR.kg)} en kg et ${Math.min(...ERR.z)} en centré-réduit. L’unité fait partie du modèle.`},
            {text: 'kg', why: 'En kg, la courbe descend à 1 erreur.'},
            {text: 'centré-réduit', why: 'Centré-réduit atteint aussi 1 erreur ; son échelle est réajustée dans chaque pli.'}
          ]);
        }}
    ]},
    {title: 'Du score au classement', minutes: 20, steps: [
      {title: 'Un intrus en haut', prompt: 'Avec k = 5, chaque animal reçoit un score, puis on les range. Un <b>chat</b> s’est glissé tout en haut : touchez-le.',
        render(ctx) {
          let tries = 0;
          const r = ranking(ctx, {onTap(p, api) {
            if (p.e.a.id === topCat.a.id) { api.mark(p.e.a.id, 'pick-ok'); ctx.say('good', `${fr(p.e.a.x1, 1)} kg, pelage ${fr(p.e.a.x2, 1)} cm : ce ${word(0)} ressemble à un chien. Ses 5 voisins sont des chiens → score 1.`); ctx.unlock(); }
            else { tries++; api.mark(p.e.a.id, 'pick-bad'); ctx.say('bad', `Ce ${word(p.e.a.y)} a un score de ${fr(p.e.s)}. Cherchez dans la colonne la plus à gauche.`);
              if (tries >= 2) { api.mark(topCat.a.id, 'pick-ok'); ctx.unlock(); } }
          }});
          if (ctx.solved) r.mark(topCat.a.id, 'pick-ok');
        }},
      {title: 'Placer le seuil', prompt: 'À gauche du seuil : décision « chien ». Ne ratez <b>aucun chien</b>, avec le moins de fausses alertes.',
        render(ctx) {
          const out = ctx.readout(), goal = ctx.goal('Rappel = 1 avec le moins de faux positifs');
          ranking(ctx, {threshold: 1, onThreshold(j, p) {
            out([['Chiens trouvés (TP)', p.tp], ['Fausses alertes (FP)', p.fp], ['Chiens ratés (FN)', p.fn], ['Rappel', fr(p.tpr)], ['Taux FP', fr(p.fpr)]]);
            if (j === thrAll) goal.met(`Seuil ${fr(p.t)} : les ${p.tp} chiens sont trouvés, au prix de ${p.fp} chats signalés. Un pas de plus n’ajoute que des fausses alertes.`);
          }});
        },
        hint: 'Glissez la ligne bordeaux ou utilisez ◀ ▶'},
      {title: 'Un seuil = un point', prompt: 'Parcourez <b>tous</b> les seuils. Chacun place un point (taux de faux positifs, rappel) : c’est la courbe ROC.',
        render(ctx) {
          const d = duo(ctx), left = half(d, 330), right = half(d, 260), seen = new Set();
          const pl = plot(ctx, {title: 'Courbe ROC', xl: 'taux de faux positifs', yl: 'rappel', into: right});
          const goal = ctx.goal(`Visitez les ${RANK.cur.pts.length} seuils`);
          ranking(ctx, {into: left, threshold: 0, onThreshold(j, p) {
            seen.add(j);
            const vis = RANK.cur.pts.filter((_, i) => seen.has(i)).map(q => [q.fpr, q.tpr]);
            pl.g.innerHTML = `<line class="diag" x1="${pl.px(0)}" y1="${pl.py(0)}" x2="${pl.px(1)}" y2="${pl.py(1)}"/>` +
              (seen.size === RANK.cur.pts.length ? `<path class="curve" d="${pathOf(pl, RANK.cur.pts.map(q => [q.fpr, q.tpr]))}"/>` : '') +
              vis.map(([x, y]) => `<circle class="dot-seen" cx="${pl.px(x)}" cy="${pl.py(y)}" r="5"/>`).join('') +
              `<circle class="dot-now" cx="${pl.px(p.fpr)}" cy="${pl.py(p.tpr)}" r="7"/>`;
            if (seen.size === RANK.cur.pts.length) goal.met('La diagonale correspond à un classement au hasard. Plus la courbe monte vite, mieux les chiens passent avant les chats.');
          }});
        },
        details: String.raw`\[\mathrm{FPR}=\frac{FP}{FP+TN},\qquad \mathrm{TPR}=\frac{TP}{TP+FN}\]<p>Le taux de faux positifs (abscisse) n’est pas le taux de faux négatifs.</p>`},
      {title: 'L’AUC compte des paires', prompt: 'Chaque case oppose un chien (ligne) à un chat (colonne). Vert : le chien a le meilleur score. Touchez une case <b>rouge</b>.',
        render(ctx) {
          const dogs = C.dev.map((a, i) => ({a, s: RANK.scores[i]})).filter(e => e.a.y).sort((u, v) => v.s - u.s || u.a.id - v.a.id);
          const cats = C.dev.map((a, i) => ({a, s: RANK.scores[i]})).filter(e => !e.a.y).sort((u, v) => v.s - u.s || u.a.id - v.a.id);
          const cs = 19, o = 30, s = L.svg(o + cats.length * cs + 4, o + dogs.length * cs + 4, 'Paires chien–chat');
          let h = cats.map((c, j) => `<g transform="translate(${o + j * cs + cs / 2},14) scale(.62)">${A.head('chat')}</g>`).join('') +
            dogs.map((d, i) => `<g transform="translate(14,${o + i * cs + cs / 2}) scale(.62)">${A.head('chien')}</g>`).join('');
          dogs.forEach((d, i) => cats.forEach((c, j) => {
            const cls = d.s > c.s ? 'cell-good' : d.s === c.s ? 'cell-tie' : 'cell-bad';
            h += `<rect class="${cls} tap" data-i="${i}" data-j="${j}" x="${o + j * cs}" y="${o + i * cs}" width="${cs - 2}" height="${cs - 2}" rx="3"/>`;
          }));
          s.innerHTML = h + '<g class="g-sel"></g>';
          const wrap = L.el('div'); wrap.style.cssText = 'max-width:430px;margin:0 auto'; wrap.append(s); ctx.visual.append(wrap);
          const out = ctx.readout(), goal = ctx.goal('Trouvez une paire mal ordonnée');
          out([['Paires', `${RANK.cur.P} × ${RANK.cur.N} = ${RANK.cur.P * RANK.cur.N}`], ['Bien ordonnées', fr(RANK.cur.goodPairs, 1)], ['AUC', fr(RANK.cur.auc, 3)]]);
          s.addEventListener('click', ev => {
            const t = ev.target.closest('[data-i]'); if (!t) return;
            const d = dogs[+t.dataset.i], c = cats[+t.dataset.j];
            s.querySelector('.g-sel').innerHTML = `<rect class="cell-sel" x="${t.getAttribute('x') - 1}" y="${t.getAttribute('y') - 1}" width="${cs}" height="${cs}" rx="4"/>`;
            const verdict = d.s > c.s ? 'bien ordonnés (1 point)' : d.s === c.s ? 'à égalité (½ point)' : 'mal ordonnés (0 point)';
            ctx.say(d.s < c.s ? 'good' : 'info', `Chien ${fr(d.s)} contre chat ${fr(c.s)} : ${verdict}.` + (d.s < c.s ? ` AUC = ${fr(RANK.cur.goodPairs, 1)} / ${RANK.cur.P * RANK.cur.N} ≈ ${fr(RANK.cur.auc, 3)} : la part des paires bien ordonnées.` : ''));
            if (d.s < c.s) goal.met();
          });
        },
        details: String.raw`\[\mathrm{AUC}=\Pr\big(s(X^+)>s(X^-)\big)+\tfrac12\Pr\big(s(X^+)=s(X^-)\big)\]<p>C’est aussi l’aire sous la courbe ROC de l’étape précédente.</p>`},
      {title: 'Changer les valeurs, pas l’ordre', prompt: 'On remplace chaque score s par <b>s²</b>. L’AUC change-t-elle ?',
        render(ctx) {
          const holder = L.el('div'); ctx.visual.append(holder);
          const out = ctx.readout();
          const show = sq => {
            holder.innerHTML = '';
            ranking({visual: holder, controls: L.el('div')}, {transform: sq ? v => v * v : null});
            const t = RANK.scores.map(s => (sq ? s * s : s)), cu = C.curves(RANK.labels, t);
            const tp = RANK.labels.filter((y, i) => y && t[i] >= .5).length;
            out([['Scores', sq ? 's²' : 's'], ['AUC', fr(cu.auc, 3)], ['Chiens trouvés à 0,5', `${tp} / ${cu.P}`]]);
          };
          show(false);
          const seg = ctx.seg([['s', 's'], ['s2', 's²']], {value: 's', disabled: !ctx.solved, onChange: v => show(v === 's2')});
          const tp1 = RANK.labels.filter((y, i) => y && RANK.scores[i] >= .5).length, tp2 = RANK.labels.filter((y, i) => y && RANK.scores[i] ** 2 >= .5).length;
          ctx.choices([
            {text: 'Elle reste identique', right: true, why: `L’ordre ne bouge pas, donc l’AUC non plus. Mais au seuil 0,5, on passe de ${tp1} à ${tp2} chiens trouvés : <mark>classer</mark> et <mark>décider</mark> sont deux questions.`},
            {text: 'Elle baisse', why: 'Les scores baissent tous, mais leur ordre est conservé. L’AUC ne regarde que l’ordre.'},
            {text: 'Elle augmente', why: 'Aucune paire ne change d’ordre : rien ne peut améliorer l’AUC.'}
          ], {onRight: () => seg.enable()});
        }}
    ]},
    {title: 'Quand les chiens sont rares', minutes: 15, steps: [
      {title: 'Dix chats pour un chien', prompt: 'Imaginez <b>10 chats pour 1 chien</b> dans la population. Laquelle des deux courbes va bouger ?',
        render(ctx) {
          const d = duo(ctx), l = half(d, 250), r = half(d, 250);
          const roc = plot(ctx, {title: 'ROC', xl: 'taux de faux positifs', yl: 'rappel', into: l, size: 280});
          const pr = plot(ctx, {title: 'Précision–rappel', xl: 'rappel', yl: 'précision', into: r, size: 280});
          const out = ctx.readout(), base = C.curves(RANK.labels, RANK.scores);
          const draw = w => {
            const c = C.curves(RANK.labels, RANK.scores, w), at = c.pts[thrAll];
            roc.g.innerHTML = `<line class="diag" x1="${roc.px(0)}" y1="${roc.py(0)}" x2="${roc.px(1)}" y2="${roc.py(1)}"/><path class="curve" d="${pathOf(roc, c.pts.map(p => [p.fpr, p.tpr]))}"/>`;
            const prPts = c.pts.slice(1).map(p => [p.tpr, p.precision]);
            pr.g.innerHTML = (w > 1 ? `<path class="curve-ghost" d="${pathOf(pr, base.pts.slice(1).map(p => [p.tpr, p.precision]))}"/>` : '') +
              `<path class="curve" d="${pathOf(pr, prPts)}"/>` + prPts.map(([x, y]) => `<circle class="dot-seen" cx="${pr.px(x)}" cy="${pr.py(y)}" r="4"/>`).join('');
            out([['Population', w > 1 ? '1 chien / 10 chats' : '1 / 1'], ['AUC', fr(c.auc, 3)], [`Précision au seuil ${fr(at.t)}`, fr(at.precision, 2)], ['AP', fr(c.ap, 2)]]);
          };
          draw(1);
          const seg = ctx.seg([[1, '1 : 1'], [10, '1 : 10']], {value: 1, disabled: !ctx.solved, onChange: w => draw(+w)});
          const c10 = C.curves(RANK.labels, RANK.scores, 10);
          ctx.choices([
            {text: 'La courbe précision–rappel', right: true, why: `Basculez en 1 : 10. La ROC ne bouge pas (taux calculés à l’intérieur de chaque classe). La précision chute : chaque chat signalé compte 10 fois. AP ${fr(base.ap, 2)} → ${fr(c10.ap, 2)}.`},
            {text: 'La ROC', why: 'Rappel et taux de faux positifs sont des taux internes à chaque classe : la proportion de chiens ne les change pas.'},
            {text: 'Les deux', why: 'Seule la précision mélange chiens et chats signalés : seule la courbe PR dépend de la rareté.'}
          ], {onRight: () => seg.enable()});
        },
        details: '<p>Pondération : chaque chat compte 10 fois, les scores et l’ordre ne changent pas. La précision de référence d’un classement au hasard vaut la proportion de chiens.</p>'},
      {title: 'Average Precision à la main', prompt: 'Quatre scores rangés : chien, chat, chien, chat. Touchez les rangs où le <b>rappel augmente</b>.',
        render(ctx) {
          const seq = [1, 0, 1, 0], picked = new Set();
          const row = L.el('div'); row.style.cssText = 'display:flex;justify-content:center;gap:14px;padding:16px 0;flex-wrap:wrap';
          const goal = ctx.goal('Touchez les deux bons rangs');
          let asked = false;
          const ask = () => { if (asked) return; asked = true; ctx.choices([
            {text: '5/6 ≈ 0,83', right: true, why: 'Rang 1 : gain ½ à précision 1. Rang 3 : gain ½ à précision ⅔. AP = ½ × 1 + ½ × ⅔ = 5/6.'},
            {text: '3/4 = 0,75', why: '3/4 est l’AUC de ce classement (3 paires bien ordonnées sur 4) : une autre question.'},
            {text: '1/2 = 0,50', why: '1/2 est la proportion de chiens, la référence d’un classement au hasard.'}
          ]); ctx.say('info', 'Maintenant, l’AP : somme des gains de rappel × la précision au moment du gain.'); };
          seq.forEach((y, i) => {
            const b = L.el('button', 'lab-choice', `<div style="text-align:center">${headSvg(kindOf(y), 54)}<div><b>rang ${i + 1}</b></div><small class="info"></small></div>`);
            b.type = 'button'; b.style.minWidth = '110px';
            b.addEventListener('click', () => {
              const tp = seq.slice(0, i + 1).filter(Boolean).length;
              b.querySelector('.info').innerHTML = `rappel ${tp}/2 · précision ${tp}/${i + 1}`;
              if (y) { b.classList.add('right'); picked.add(i); if (picked.size === 2) { goal.el.classList.add('met'); ask(); } }
              else { b.classList.add('wrong'); ctx.say('bad', 'Un chat ne trouve aucun nouveau chien : le rappel stagne, la précision baisse.'); }
            });
            row.append(b);
          });
          ctx.visual.append(row);
          if (ctx.solved) { goal.el.classList.add('met'); ask(); }
        },
        details: String.raw`\[\mathrm{AP}=\sum_j (R_j-R_{j-1})\,P_j\]<p>Convention du cours : gains de rappel × précision après chaque groupe de scores égaux ; pas d’aire par trapèzes.</p>`}
    ]},
    {title: 'Vérifier', minutes: 10, steps: [
      {title: 'Le bon protocole', prompt: 'Touchez les étapes <b>dans l’ordre</b> où on les réalise.',
        render(ctx) {
          const steps = ['Mettre le test de côté', 'Ajuster l’échelle sur l’apprentissage', 'Choisir k et le seuil par validation', 'Évaluer une seule fois sur le test'];
          const order = [2, 0, 3, 1]; let next = 0;
          const box = L.el('div', 'lab-choices'), goal = ctx.goal('Remettez les 4 étapes dans l’ordre');
          order.forEach(i => {
            const b = L.el('button', 'lab-choice', steps[i]); b.type = 'button';
            b.addEventListener('click', () => {
              if (i === next) { b.classList.add('right'); b.disabled = true; b.innerHTML = `<b>${next + 1}.</b> ${steps[i]}`; next++;
                if (next === steps.length) goal.met('Le test reste fermé jusqu’au bout : c’est la seule estimation honnête du modèle choisi.'); }
              else { b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 500); ctx.say('bad', next === 0 ? 'Avant tout calcul, on met le test à l’abri.' : 'Pas encore : quelle étape doit précéder celle-ci ?'); }
            });
            box.append(b);
          });
          ctx.visual.append(box); ctx.visual.style.padding = '14px';
        }},
      {title: 'Ce que vous avez fait', free: true, prompt: 'En 90 minutes, sans formule apprise par cœur :',
        render(ctx) {
          ctx.visual.innerHTML = `<ul class="lab-recap">
            <li>voter avec k voisins et lire un score ;</li>
            <li>vu une unité changer les voisins et la décision ;</li>
            <li>choisi k sans ouvrir le test ;</li>
            <li>tracé une ROC seuil par seuil et compté l’AUC en paires ;</li>
            <li>vu la précision chuter quand les chiens deviennent rares ;</li>
            <li>calculé une Average Precision à la main.</li></ul>
            <p style="margin:6px 4px">Suite : <a href="./#td/td06">TD 6</a> · <a href="./#cm06">version texte de la séance</a></p>`;
          ctx.say('good', 'Bravo ! Le TD 6 reprend ces calculs sur papier.');
        }}
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => {
    L.run(document.getElementById('lab'), {code: 'MLF110 · CM 06', title: 'k-NN et qualité du classement', home: './#cm06', chapters,
      onFinish: () => { location.href = './#td/td06'; }});
  });
})();
