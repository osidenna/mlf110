/* MLF110 · CM 8 — cycle de vie du Machine Learning, préparation des données, feature engineering, hyperparamètres.
   Repris du CM 5 de SID34 (cm05.js, parties 1 à 4, figures assets/lecture5), aux couleurs de MLF110.
   Non repris car déjà vus : Ridge, Lasso, AIC/BIC (CM 3), MSE et R² (CM 2). */
(function () {
  'use strict';
  const L = window.Lab;
  const TEAL = '#0f766e', AMBER = '#b45309', ORANGE = '#c2410c', GREY = '#6b6f7a', INK = '#1d2433';
  const HEAD = {def: TEAL, warn: ORANGE, keep: AMBER};
  const BODY = {def: '#eef7f5', warn: '#fdf1ea', keep: '#fdf6e9'};
  const block = (title, html, kind = 'def') => `<div style="border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.12);margin:0 0 16px;font-size:clamp(15px,3.8vw,18px);line-height:1.65">` +
    (title ? `<div style="background:${HEAD[kind]};color:#fff;font-weight:700;padding:7px 16px">${title}</div>` : '') +
    `<div style="background:${BODY[kind]};padding:12px 16px">${html}</div></div>`;
  const fig = (src, alt, h = 40) => `<figure style="margin:0 auto;text-align:center"><img src="assets/cycle/${src}" alt="${alt}" style="display:inline-block;max-width:100%;width:auto;height:auto;max-height:min(${h}vh,${h * 10}px)"></figure>`;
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
        if (sheet.scrollHeight > availH || body.scrollWidth > visual.clientWidth + 2 || [...body.querySelectorAll('div,pre')].some(d => d.scrollWidth > d.clientWidth + 2)) body.style.zoom = '';   // trop haut ou trop large : taille normale
      }
      if (sheet.scrollHeight > availH) visual.style.minHeight = '';
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
    visual.querySelectorAll('img').forEach(img => img.complete || img.addEventListener('load', go, {once: true}));
  }
  const slide = (title, render, prompt = '') => ({title, free: true, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; centerLight(ctx.visual); }});
  /* Diapositive + question à 3 choix (comme aux CM précédents) : la suite se débloque après la bonne réponse ou deux essais. */
  const quiz = (title, render, prompt, items) => ({title, prompt, render(ctx) { ctx.visual.innerHTML = `<div class="cm6-body">${render()}</div>`; ctx.choices(items); centerLight(ctx.visual); }});
  const code = s => `<pre style="margin:0;font-size:clamp(12px,3.2vw,15px);line-height:1.5;background:#f6f8fa;border-radius:10px;padding:12px 16px;overflow-x:auto">${s}</pre>`;
  const fr2 = v => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const fr = (v, d = 2) => Number(v).toLocaleString('fr-FR', {minimumFractionDigits: 0, maximumFractionDigits: d});
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const py = s => code(esc(s));
  const out = s => `<pre style="margin:8px 0 0;font-size:clamp(12px,3.2vw,14px);line-height:1.45;background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:10px 14px;white-space:pre-wrap;word-break:break-word;color:${GREY}">${esc(s)}</pre>`;
  const cap = t => `<p style="text-align:center;margin:8px 0 0;font-size:15px;color:${GREY}">${t}</p>`;
  /* Matrice de corrélation de Pearson (figure du cours redessinée) : triangle inférieur, une seule teinte, plus foncé = plus corrélé.
     Cadres : variable 1 peu liée à la cible (rouille), variables 2 et 3 redondantes (vert). */
  function pearsSvg() {
    const names = ['cible', 'variable 1', 'variable 2', 'variable 3'];
    const R = {'1,0': .3, '2,0': .7, '3,0': .8, '2,1': .4, '3,1': .2, '3,2': .6};
    const C = 92, X0 = 112, Y0 = 16, mix = t => { const a = [255, 255, 255], b = [15, 118, 110]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`; };
    let g = '';
    for (let i = 1; i < 4; i++) for (let j = 0; j < i; j++) {
      const r = R[i + ',' + j], x = X0 + j * C, y = Y0 + (i - 1) * C;
      g += `<rect x="${x + 3}" y="${y + 3}" width="${C - 6}" height="${C - 6}" rx="10" fill="${mix(r * .95)}"/>`;
      g += `<text x="${x + C / 2}" y="${y + C / 2 + 8}" text-anchor="middle" font-size="24" font-weight="700" fill="${r >= .55 ? '#fff' : INK}">${fr(r, 1)}</text>`;
    }
    const box = (i, j, c) => `<rect x="${X0 + j * C}" y="${Y0 + (i - 1) * C}" width="${C}" height="${C}" rx="12" fill="none" stroke="${c}" stroke-width="3.5"/>`;
    g += box(1, 0, ORANGE) + box(3, 2, TEAL);
    for (let i = 1; i < 4; i++) g += `<text x="${X0 - 12}" y="${Y0 + (i - 1) * C + C / 2 + 6}" text-anchor="end" font-size="17" fill="${INK}">${names[i]}</text>`;
    for (let j = 0; j < 3; j++) g += `<text x="${X0 + j * C + C / 2}" y="${Y0 + 3 * C + 24}" text-anchor="middle" font-size="17" fill="${INK}">${names[j]}</text>`;
    const lx = X0, ly = Y0 + 3 * C + 50, lw = 3 * C;
    g += `<defs><linearGradient id="pearsScale"><stop offset="0" stop-color="${mix(0)}"/><stop offset="1" stop-color="${mix(.95)}"/></linearGradient></defs>`;
    g += `<rect x="${lx}" y="${ly}" width="${lw}" height="12" rx="6" fill="url(#pearsScale)" stroke="#e5e7eb"/><text x="${lx}" y="${ly + 30}" font-size="14" fill="${GREY}">0 : aucun lien</text><text x="${lx + lw}" y="${ly + 30}" text-anchor="end" font-size="14" fill="${GREY}">1 : lien parfait</text>`;
    return `<svg viewBox="0 0 ${X0 + 3 * C + 10} ${ly + 40}" style="width:100%;max-width:420px;display:block;margin:0 auto" role="img" aria-label="Corrélations de Pearson : cible–variable 1 : 0,3 ; cible–variable 2 : 0,7 ; cible–variable 3 : 0,8 ; variable 1–variable 2 : 0,4 ; variable 1–variable 3 : 0,2 ; variable 2–variable 3 : 0,6">${g}</svg>`;
  }

  /* Point-bisériale : 4 chats, 4 chiens, trois variables. Nombres vérifiés par scripts/check-cm08.cjs. */
  const BISER = [
    {n: 'Poids', u: 'kg', max: 14, chat: [2, 4, 4, 6], chien: [8, 10, 10, 12]},
    {n: 'Pelage', u: 'cm', max: 8, chat: [3, 5, 5, 7], chien: [1, 3, 3, 5]},
    {n: 'Âge', u: 'ans', max: 10, chat: [1, 4, 6, 9], chien: [2, 5, 6, 9]}];
  const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
  const biserial = v => { const all = [...v.chat, ...v.chien], m = mean(all), p = v.chien.length / all.length; return (mean(v.chien) - mean(v.chat)) / Math.sqrt(mean(all.map(x => (x - m) ** 2))) * Math.sqrt(p * (1 - p)); };
  function biserSvg() {
    const CAT = '#e07b39', DOG = '#2f62a3', X0 = 84, W = 400, RH = 142;
    let g = '';
    BISER.forEach((v, i) => {
      const X = x => X0 + x / v.max * W, y = 70 + i * RH, r = biserial(v), mc = mean(v.chat), md = mean(v.chien), weak = Math.abs(r) < .3;
      g += `<text x="0" y="${y + 1}" font-size="19" font-weight="700" fill="${INK}">${v.n}</text><text x="0" y="${y + 20}" font-size="14" fill="${GREY}">(${v.u})</text>`;
      g += `<line x1="${X0}" y1="${y}" x2="${X0 + W}" y2="${y}" stroke="#cbd2da" stroke-width="2"/>`;
      [['chat', -27, CAT, mc], ['chien', 27, DOG, md]].forEach(([k, dy, c, m]) => {
        const seen = {};
        v[k].forEach(x => { const d = seen[x] = (seen[x] || 0) + 1, twice = v[k].filter(t => t === x).length > 1; g += `<g transform="translate(${(X(x) + (twice ? (d === 1 ? -17 : 17) : 0)).toFixed(1)},${y + dy}) scale(1.15)">${window.Animals.head(k)}</g>`; });
        g += `<line x1="${X(m).toFixed(1)}" y1="${y}" x2="${X(m).toFixed(1)}" y2="${y + (dy < 0 ? -48 : 48)}" stroke="${c}" stroke-width="3" stroke-dasharray="4 3"/>`;
        g += `<text x="${X(m).toFixed(1)}" y="${y + (dy < 0 ? -52 : 61)}" text-anchor="middle" font-size="14" font-weight="700" fill="${c}">${fr(m, 1)}</text>`;
      });
      g += `<line x1="${X(mc).toFixed(1)}" y1="${y}" x2="${X(md).toFixed(1)}" y2="${y}" stroke="${weak ? ORANGE : TEAL}" stroke-width="7" stroke-linecap="round"/>`;
      g += `<text x="${X0 + W + 24}" y="${y + 8}" font-size="24" font-weight="800" fill="${weak ? ORANGE : TEAL}">${r > 0 ? '+' : ''}${fr2(r).replace('-', '−')}</text>`;
    });
    g += `<text x="${X0 + W + 52}" y="14" text-anchor="middle" font-size="16" font-weight="700" fill="${GREY}">r</text>`;
    return `<svg viewBox="-4 0 ${X0 + W + 104} ${RH * 3 + 4}" style="width:100%;max-width:640px;display:block;margin:0 auto" role="img" aria-label="Quatre chats et quatre chiens. Poids : moyennes 4 et 10 kg, r = +0,90. Pelage : 5 et 3 cm, r = −0,58. Âge : 5 et 5,5 ans, r = +0,09.">${g}</svg>`;
  }

  const etape = (src, alt) => slide('Où en est-on dans le cycle ?', () => fig(src, alt, 62));

  const chapters = [
    /* ================= 1. Cycle de vie ================= */
    {title: 'Cycle de vie du Machine Learning', minutes: 3, question: 'Pourquoi un modèle n’est-il jamais terminé ?', steps: [
      slide('Le cycle de vie', () => fig('cyc.png', 'Le cycle : problème métier, objectifs, collecte et préparation des données, feature engineering, entraînement, évaluation, déploiement, mise en service, suivi, maintenance, avec des retours en arrière', 60) +
        cap('Flèches en pointillé : retours en arrière. Le suivi renvoie vers les données, l’évaluation vers l’entraînement.'))
    ]},

    /* ================= 2. Préparation des données ================= */
    {title: 'Préparation des données', minutes: 20, question: 'Des données propres, bien découpées, avec les bonnes variables.', steps: [
      etape('cyc1.png', 'Le cycle de vie, étape « collecte et préparation des données » mise en évidence'),
      slide('Questions clés sur les données', () => `<div style="max-width:780px;margin:0 auto">` + block('Avant de modéliser', ul(['<b>Accessibilité</b> : aspects légaux, éthiques, coûts, confidentialité.', '<b>Taille</b> : données suffisantes ? évolution dans le temps ?',
          '<b>Utilisabilité</b> : qualité, valeurs manquantes, doublons, biais, données obsolètes.', '<b>Fiabilité</b> : qualité des labels, labels directs ou indirects, labels retardés.'])) + `</div>`),
      slide('Problèmes courants : la fuite de données', () => cols(fig('leak.png', 'Ligne du temps : à gauche l’information disponible au moment de la prédiction, à droite l’information non disponible ; une flèche « contamination » va de droite à gauche', 40),
        block('Data leakage', 'Le modèle apprend avec une information qu’il <b>n’aura pas</b> au moment de prédire.', 'warn') +
        block('Aussi', ul(['<b>Partitionnement</b> : mauvais ratio entraînement / validation / test.', '<b>Valeurs manquantes</b> : suppression ou imputation inadaptée.'])), 1.1, .9)),
      slide('Qualité et équilibre des données', () => cols(fig('aug.jpg', 'Une photo de camionnette déclinée en six versions : originale, retournée, tournée, recadrée, couleurs changées, bruit ajouté', 34) + cap('<b>Augmentation</b> : enrichir le jeu d’entraînement.'),
        fig('samp.png', 'Sur-échantillonnage : la petite classe est copiée jusqu’à la taille de la grande. Sous-échantillonnage : la grande classe est réduite à la taille de la petite', 34) + cap('<b>Classes déséquilibrées</b> : sur- ou sous-échantillonner, ou pondérer les classes.'))),
      slide('Sélection des variables', () => cols(fig('featse.png', 'Une matrice X de 5 lignes et 10 colonnes ; la sélection garde 3 colonnes : X_new de taille 5 × 3', 34) +
          block('Pourquoi ?', ul(['Réduire la dimension.', 'Mieux généraliser, mieux interpréter.', 'Supprimer les variables redondantes ou inutiles.'])),
        block('Trois familles', ul(['<b>Filtre</b> : corrélation ou test statistique, avant le modèle.', '<b>Wrapper</b> : on ajoute ou retire des variables, un modèle juge.', '<b>Intégrée</b> (embedded) : la sélection se fait dans le modèle.']), 'keep'))),
      slide('Méthodes de sélection des variables', () => fig('methods.png', 'Arbre des méthodes. Non supervisées : variables incomplètes, très colinéaires, de variance quasi nulle. Supervisées : wrappers (forward, backward, élimination récursive), filtres (Pearson, Kendall, Spearman, Chi2, information mutuelle, F-score, point-bisériale), intégrées (Lasso, auto-encodeur)', 64)),
      slide('Méthodes wrapper', () => cols(big('<p style="margin:0 0 8px">Une méthode <b>wrapper</b> évalue des sous-ensembles de variables avec un <b>modèle prédictif</b>.</p>' +
          ul(['Elle « enveloppe » un modèle autour de la sélection.', 'Elle garde les variables qui donnent la meilleure performance.'])),
        fig('hehe.jpg', 'Des arbres entièrement emballés dans de la toile', 40) + cap('Forêt aléatoire « enveloppée »'), 1, .9)),
      slide('Wrapper : forward search', () => cols(block('Algorithme', ol(['Commencer avec <b>aucune</b> variable.', '<b>Ajouter</b> la plus utile à chaque étape.', 'S’arrêter au nombre voulu.'])) +
          block('Attention', 'On peut rester « bloqué » par un mauvais choix fait plus tôt.', 'warn'),
        py(`from sklearn.feature_selection \\
    import SequentialFeatureSelector

forward = SequentialFeatureSelector(
    model,
    n_features_to_select=5,
    direction='forward')
forward.fit(X_train, y_train)`) + out(`# Churn : 30 variables
Selected forward: ['MonthlyCharges', 'TotalCharges', 'SeniorCitizen_Yes', 'OnlineBackup_Yes', 'TechSupport_Yes']
Accuracy (5 variables) : 0.802 | (30 variables) : 0.808
Feature selection time : 27.9 s`), .7, 1.4)),
      quiz('Wrapper : backward search', () => cols(block('Algorithme', ol(['Commencer avec <b>toutes</b> les variables.', '<b>Retirer</b> la moins utile à chaque étape.', 'S’arrêter au nombre voulu.'])),
        py(`backward = SequentialFeatureSelector(
    model,
    n_features_to_select=5,
    direction='backward')
backward.fit(X_train, y_train)`) + out(`Selected backward: ['tenure', 'PhoneService_Yes', 'MultipleLines_Yes', 'InternetService_Fiber optic', 'PaperlessBilling_Yes']
Accuracy (5 variables) : 0.801 | (30 variables) : 0.808
Feature selection time : 202.5 s`), .7, 1.4),
        'Même accuracy ou presque, mais 202 s de sélection contre 28 s en forward. Pourquoi ?', [
          {text: 'Le backward teste plus de modèles, et sur beaucoup de variables', right: true, why: 'Oui : de 30 à 5 variables, il faut 25 étapes et, à chacune, un modèle par variable à retirer (30 + 29 + … + 6 = 450 modèles), presque tous à 20 variables ou plus. Le forward : 30 + 29 + 28 + 27 + 26 = 140 petits modèles.'},
          {text: 'Le backward utilise un modèle plus lent', why: 'Non : même modèle (<code>model</code>) dans les deux cas. C’est le nombre et la taille des modèles testés qui changent.'},
          {text: 'Le backward choisit de meilleures variables, donc il calcule plus', why: 'Ses variables ne sont pas meilleures : accuracy 0,801 contre 0,802.'}]),
      slide('Méthodes filtre', () => cols(big('<p style="margin:0 0 8px">Une méthode <b>filtre</b> ne dépend d’aucun modèle : elle s’applique pendant le prétraitement.</p>' +
          ul(['On mesure le lien statistique entre chaque variable et la cible.', 'On garde les variables les plus liées.'])),
        table(['Cible ∼ variable', 'Méthode'], [['numérique ∼ numérique', 'corrélation de Pearson'], ['numérique ∼ catégorielle', 'ANOVA'], ['catégorielle ∼ catégorielle', 'V de Cramér, χ²'], ['binaire ∼ numérique', 'point-bisériale'], ['multiclasse ∼ numérique', 'ratio η, ANOVA']]), .9, 1.1)),
      slide('Filtre : corrélation de Pearson', () => cols(pearsSvg(),
        block('Peu liée à la cible', '<b>Variable 1</b> : 0,3 avec la cible : on peut la retirer.', 'warn') +
        block('Redondante', '<b>Variable 2</b> : 0,6 avec la variable 3, qui est plus liée à la cible (0,8 contre 0,7) : on peut retirer la variable 2.'), 1, 1)),
      slide('Filtre : corrélation point-bisériale', () => cols(biserSvg(),
        block('Cible à deux classes', '\\[r=\\frac{\\bar x_{\\text{chien}}-\\bar x_{\\text{chat}}}{s}\\,\\sqrt{p\\,(1-p)}\\]\\(p\\) : part de chiens, ici \\(\\tfrac12\\). C’est Pearson avec chat = 0, chien = 1.') +
        block('Exemple : le poids', '\\[r=\\frac{10-4}{3{,}32}\\times\\frac12\\approx 0{,}90\\]', 'keep') +
        block('', '<b>Garder</b> le poids et le pelage. <b>Retirer</b> l’âge : il ne distingue pas les espèces.'), 1.35, 1), 'Chat ou chien ? Une variable est utile si les deux moyennes sont éloignées par rapport à la dispersion \\(s\\).'),
      slide('Filtre : ANOVA (F-test)', () => `<div style="max-width:760px;margin:0 auto">` + block('Intuition', 'Une bonne variable <b>sépare les classes</b> : moyennes de classes éloignées, et chaque classe resserrée autour de sa moyenne.') +
        block('Score F', '\\[F=\\frac{\\text{variance inter-classe}}{\\text{variance intra-classe}}\\]Plus <b>F</b> est grand, mieux la variable sépare les classes.', 'keep') + `</div>`),
      slide('ANOVA sur les iris', () => cols(fig('iris.png', 'Nuages de points croisés des quatre mesures des iris, colorés par espèce ; les mesures du pétale séparent nettement les trois espèces', 52),
        table(['Variable', 'F', 'p-value'], [['longueur du pétale', '1180,16', '\\(2{,}86\\times10^{-91}\\)'], ['largeur du pétale', '960,01', '\\(4{,}17\\times10^{-85}\\)'], ['longueur du sépale', '119,26', '\\(1{,}67\\times10^{-31}\\)'], ['largeur du sépale', '49,16', '\\(4{,}49\\times10^{-17}\\)']]) +
        `<div style="margin-top:14px">${block('À retenir', 'Les deux meilleures variables : <b>longueur</b> et <b>largeur du pétale</b>.', 'keep')}</div>`))
    ]},

    /* ================= 3. Feature engineering ================= */
    {title: 'Feature engineering', minutes: 9, question: 'Transformer les variables pour que le modèle puisse s’en servir.', steps: [
      etape('cyc2.png', 'Le cycle de vie, étape « feature engineering » mise en évidence'),
      slide('Encoder une variable catégorielle', () => cols(fig('dummy.png', 'Encodage ordinal : Excellent, Good, Bad deviennent 3, 2, 1. Encodage one-hot : Red, Green, Yellow deviennent trois colonnes de 0 et de 1 ; la colonne Yellow est supprimée', 46),
        big(ul(['<b>Ordinal</b> : chaque catégorie devient un entier. Seulement s’il y a un <b>ordre</b>.', '<b>One-hot</b> : un vecteur de 0 et de 1 par catégorie.', 'En one-hot, on <b>supprime une colonne</b> pour éviter la redondance (colinéarité).'])), 1.1, .9)),
      slide('Discrétisation', () => cols(fig('bin.png', '25 valeurs d’une variable X découpées en 5 intervalles X1 à X5 de 5 valeurs chacun, qui deviennent 5 nouvelles variables', 30) +
          big(ul(['<b>Binning</b> : remplacer des intervalles de valeurs par des catégories.', 'Utile avec peu de données ; plus facile à interpréter.'])),
        fig('acc.jpg', 'Régression logistique sans discrétisation : frontière linéaire, accuracy 0,89. Avec discrétisation (KBinsDiscretizer) : frontière en escalier, accuracy 0,98', 40) + cap('Même régression logistique : accuracy 0,89 → 0,98 après discrétisation.'))),
      slide('Mise à l’échelle', () => cols(block('Normalisation', 'Valeurs ramenées dans \\([0,1]\\) :\\[X_{\\text{norm}}=\\frac{X-X_{\\min}}{X_{\\max}-X_{\\min}}\\]'),
        block('Standardisation', 'Moyenne 0, écart-type 1 :\\[X_{\\text{std}}=\\frac{X-\\mu}{\\sigma}\\]', 'keep'))),
      slide('Normaliser ou standardiser ?', () => cols(table(['Situation', 'Choix'], [['k-NN, k-means (distances)', 'l’une ou l’autre'], ['modèles linéaires / statistiques', 'standardisation'], ['forts outliers', 'standardisation'], ['données déjà bornées (images)', 'normalisation'], ['ACP', 'standardisation']]),
        block('Rappel', 'k-means sur les animaux : sans mise à l’échelle, le poids en grammes écrasait le pelage.', 'keep'), 1.2, .8))
    ]},

    /* ================= 4. Entraînement ================= */
    {title: 'Entraînement et hyperparamètres', minutes: 8, question: 'Les hyperparamètres ne s’apprennent pas : on les cherche.', steps: [
      etape('cyc3.png', 'Le cycle de vie, étape « entraînement du modèle » mise en évidence'),
      slide('Chercher les hyperparamètres', () => cols(big('<p style="margin:0 0 8px">Les <b>hyperparamètres</b> contrôlent le comportement du modèle.</p>' + ul(['<b>Grid Search</b> : toutes les combinaisons d’une grille.', '<b>Random Search</b> : des combinaisons tirées au hasard&nbsp;; souvent plus efficace.'])),
        fig('rand.png', 'Grid Search : les points évalués forment une grille régulière. Random Search : les points sont dispersés et plus de valeurs différentes de chaque paramètre sont essayées', 42), .9, 1.1)),
      quiz('Grid Search', () => cols(py(`from sklearn.model_selection \\
    import GridSearchCV
param_grid = {'C': [0.1, 1, 10, 100],
    'gamma': [0.1, 0.01, 0.001],
    'kernel': ['linear', 'rbf']}

grid = GridSearchCV(svm_model,
    param_grid, cv=5)
grid.fit(X_train, y_train)
print(grid.best_params_)`) + out(`{'C': 1, 'gamma': 0.1, 'kernel': 'linear'}`),
        table(['C', 'gamma', 'kernel', 'accuracy'], [['0,1', '0,1', 'linear', '0,950'], ['0,1', '0,1', 'rbf', '0,700'], ['1', '0,1', 'linear', '<b>0,983</b>'], ['1', '0,1', 'rbf', '0,933'], ['1', '0,001', 'rbf', '0,367'], ['10', '0,1', 'rbf', '0,967'], ['…', '…', '…', '…']]), 1.5, .7),
        'Avec une validation croisée à 5 plis, combien d’entraînements ?', [
          {text: '24', why: '24 combinaisons (4 × 3 × 2), mais chacune est entraînée 5 fois.'},
          {text: '9', why: '4 + 3 + 2 = 9 : on n’additionne pas, on multiplie les choix.'},
          {text: '120', right: true, why: 'Oui : 4 × 3 × 2 = 24 combinaisons, × 5 plis = 120 entraînements (plus un dernier sur tout X_train).'}]),
      slide('Random Search', () => cols(py(`from sklearn.model_selection \\
    import RandomizedSearchCV
param_dist = {'C': [0.1, 1, 10, 100],
    'gamma': [0.1, 0.01, 0.001],
    'kernel': ['linear', 'rbf']}

search = RandomizedSearchCV(svm_model,
    param_dist, n_iter=5, random_state=1)
search.fit(X_train, y_train)
print(search.best_params_)`) + out(`{'kernel': 'rbf', 'gamma': 0.1, 'C': 10}`),
        table(['C', 'gamma', 'kernel', 'accuracy'], [['10', '0,1', 'rbf', '<b>0,975</b>'], ['100', '0,1', 'linear', '0,933'], ['0,1', '0,01', 'rbf', '0,692'], ['10', '0,01', 'linear', '0,958'], ['100', '0,01', 'linear', '0,933']]) + cap('5 combinaisons sur 24.'), 1.5, .7))
    ]}
  ];

  document.addEventListener('DOMContentLoaded', () => L.run(document.getElementById('lab'), {code: 'MLF110 · CM 08 cycle', title: 'Cycle de vie du Machine Learning', home: './#cm08', chapters}));
  window.CM08Cycle = {BISER, biserial};
})();
