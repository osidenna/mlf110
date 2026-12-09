/* MLF110 · séances composées (structure officielle : syllabus.js, 8 CM de 1 h 30).
   Une page cmXX-lab.html charge plusieurs fichiers de séance ; chacun confie ses chapitres (Lab.run est intercepté),
   puis ce compositeur assemble ceux de la séance, dans l'ordre ci-dessous, avec couverture et diapos-titres.
   [source, titre du chapitre, minutes, « À retenir »] ; minutes 0 = « Pour aller plus loin ». À charger avant les fichiers lab-cmXX.js. */
(function () {
  'use strict';
  const LABS = {"3":{"title":"Généralisation : validation croisée et régularisation","td":"td03","take":[["CM 03","Trop simple, trop souple",20,"Trop simple : biais ; trop souple : variance. L’erreur de validation le montre."],["CM 03","Validation croisée",20,"K plis : chaque observation sert une fois à valider."],["CM 04","Les unités et la pénalité",10,"Une pénalité compare des coefficients : il faut des variables à la même échelle."],["CM 03","Risque",5,"Le risque : la perte moyenne sur de nouvelles données. La meilleure prévision est la moyenne conditionnelle."],["CM 03","Biais, variance, bruit",15,"L’erreur attendue = biais² + variance + bruit. Le bruit ne dépend pas du modèle."],["CM 03","Régularisation",20,"Pénaliser les coefficients contrôle la complexité : Ridge rétrécit, Lasso annule."]]},"4":{"title":"Classification : régression logistique","td":"td05","compact":true,"take":[["CM 04 spam","Une droite pour un oui/non ?",5,"Une droite sort de [0, 1] : il faut un autre modèle."],["CM 04 spam","Que modélise-t-on ?",20,"p(x) = la part de spams parmi les messages à x liens : une probabilité « sachant x », qui est aussi la moyenne des 0/1."],["CM 04 spam","Du score à la probabilité",20,"z = b + w·x, puis p = σ(z) ; un lien de plus multiplie les odds par e^w."],["CM 04 spam","La perte : la log-loss",15,"Vraisemblance : à quel point le modèle trouvait probable ce qui est arrivé. La log-loss la mesure à l’envers : plus petite = mieux."],["CM 04 spam","Descendre la pente",15,"Pas de formule : on descend la pente de la log-loss ; le pas η se règle."],["CM 04 spam","Décider : seuil et erreurs",15,"Compter TP, FP, FN, TN, puis choisir le seuil avec les coûts, sur la validation."],["CM 04 spam","Le fil du cours",0,"CM 1 → CM 4 : modèle, perte, entraînement, validation."]]},"5":{"title":"k-NN et arbres de décision","td":"td06","compact":true,"fit":true,"noSummary":true,"cover":"CM 05 plus","take":[["CM 05 plus","Introduction",5,"Les modèles linéaires ne suffisent plus ; deux méthodes non paramétriques."],["CM 05 plus","I.1 k-NN · Principe",4,"Prédire par le vote (ou la moyenne) des k plus proches voisins."],["CM 05 plus","I.2 k-NN · Définition et algorithme",8,"Voisinage V_k(x), vote majoritaire ou moyenne locale ; entraîner = mémoriser."],["CM 05 plus","I.3 k-NN · Distances",8,"La distance fait partie du modèle : euclidienne et Manhattan peuvent prédire différemment."],["CM 05 plus","I.4 k-NN · Choix de k",5,"k petit : variance ; k grand : biais ; k choisi par validation croisée."],["CM 05 plus","I.5 k-NN · Propriétés et code",7,"Simple mais coûteux à prédire et fragile en haute dimension ; Pipeline + GridSearchCV."],["CM 05 plus","II.1 Arbre · Principe",5,"Une suite de questions « variable < seuil » découpe le plan en rectangles."],["CM 05 plus","II.2 Arbre · Définition",6,"CART : moyennage local par partition, divisions successives parallèles aux axes."],["CM 05 plus","II.3 Arbre · Critère de découpe",13,"On choisit (j, s) qui maximise le gain d’impureté Δ(I) ; Gini = 2p(1 − p)."],["CM 05 plus","II.4 Arbre · Algorithme",7,"Construction récursive et gloutonne, avec critères d’arrêt."],["CM 05 plus","II.5 Arbre · Cas de la régression",5,"Impureté = variance ; on minimise la somme des carrés des deux fils."],["CM 05 plus","II.6 Arbre · Profondeur et élagage",9,"Profondeur = compromis biais/variance ; élagage par validation croisée."],["CM 05 plus","II.7 Arbre · Avantages et limites",3,"Interprétable mais instable : beaucoup d’arbres ensemble (forêts, boosting, CM 6) sont bien plus stables."],["CM 05 plus","III. Synthèse",5,"k-NN et CART côte à côte ; CM 1 → CM 5."]]},"6":{"title":"Forêts aléatoires et boosting","td":"td08","compact":true,"fit":true,"noSummary":true,"take":[["CM 06 plus","Ensemble Learning : principes généraux",18,"La moyenne d’estimateurs bruités est précise s’ils sont diversifiés et peu corrélés."],["CM 06 plus","Parallèles homogènes",24,"Bagging : bootstrap puis moyenne, variance ↓ ; forêt aléatoire : arbres randomisés, vote."],["CM 06 plus","Séquentiels adaptatifs",28,"Boosting : des classifieurs faibles qui se concentrent sur les erreurs ; AdaBoost pas à pas."],["CM 06 plus","Séquentiels par gradient",12,"Chaque arbre apprend les résidus ; XGBoost ajoute des garde-fous (arbres modestes, hasard, arrêt précoce)."],["CM 06 plus","Agrégation des prédictions",8,"Moyenne, vote majoritaire ou pondéré ; bagging : variance ↓, boosting : biais ↓."]]}};
  const n = +document.documentElement.dataset.cm, spec = LABS[n], pad = x => String(x).padStart(2, '0');
  const parts = window.LabCompose = [];
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
    const code = 'MLF110 · CM ' + pad(n), find = (src, t) => {
      const c = parts.find(p => p.code === 'MLF110 · ' + src);
      const ch = c && c.chapters.find(x => x.title === t);
      if (!ch) throw Error(`lab-compose : chapitre « ${t} » (${src}) introuvable`);
      return ch;
    };
    // 5e élément facultatif : {title, steps}. steps = titres d'étapes du même chapitre, ou [source, chapitre, étape] pris ailleurs.
    const step = (src, t, st) => {
      const x = find(src, t).steps.find(y => y.title === st);
      if (!x) throw Error(`lab-compose : étape « ${st} » (${src} · ${t}) introuvable`);
      return x;
    };
    const chapters = spec.take.map(([src, t, min, goal, o = {}]) => Object.assign({}, find(src, t),
      o.steps ? {steps: o.steps.map(x => (Array.isArray(x) ? step(...x) : step(src, t, x)))} : {},
      o.title ? {title: o.title} : {},
      min ? {minutes: min, goal} : {title: 'Pour aller plus loin · ' + t, minutes: 0, goal: goal + ' (hors séance)'}));
    const S = window.MLF110Schedule, held = !!(S && S.tdHeld && S.tdHeld(spec.td));
    const first = parts.find(p => p.code === 'MLF110 · ' + (spec.cover || spec.take[0][0])), bridge = first && first.coverBefore;
    if (spec.fit) document.getElementById('lab').dataset.fitDeep = 'side';
    window.Lab.run(document.getElementById('lab'), {composed: true, fit: !!spec.fit, noSummary: !!spec.noSummary, cover: true, compactChapters: !!spec.compact, coverBefore: bridge || '', coverPlan: !bridge, code, title: spec.title, home: './#cm' + pad(n), chapters,
      date: S ? S.label(S.cmDates()['cm' + pad(n)]) : '',
      coverAfter: `<p class="lab-next"><a class="lab-link" href="./#cm${pad(n)}">Notes du cours</a>${held ? '' : ` <a class="lab-link" href="./#td/${spec.td}">TD</a>`}</p>`,
      onFinish: () => (location.href = held ? './#cm' + pad(n) : './#td/' + spec.td)});
  }));
  window.MLF110LabSpec = LABS;
})();
