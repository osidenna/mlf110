/* MLF110 · CM 8 — données et calculs des parties « Métriques métier » et « Calibration ».
   Fichier sans DOM : chargé par la page (window.CM08Eval) et par scripts/check-cm08.cjs (require). */
(function (root) {
  'use strict';
  const erf = x => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + .3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x)); };
  const Phi = z => .5 * (1 + erf(z / Math.SQRT2));

  /* ---------- Crédit (matrice de gain du cours l5) : 1000 demandes, 800 bons clients, 200 mauvais.
     Score des bons ~ N(65, 12), des mauvais ~ N(40, 12) ; on approuve si score ≥ seuil.
     Positif = « bon client » ; prédit positif = « approuver ». ---------- */
  const CREDIT = {mg: 65, mb: 40, s: 12, ng: 800, nb: 200, G: {TP: 200, FN: -50, FP: -500, TN: 0}};
  const CUTS = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
  function credit(t, G = CREDIT.G) {
    const c = CREDIT, TP = Math.round(c.ng * (1 - Phi((t - c.mg) / c.s))), FP = Math.round(c.nb * (1 - Phi((t - c.mb) / c.s)));
    const FN = c.ng - TP, TN = c.nb - FP;
    return {t, TP, FN, FP, TN, acc: (TP + TN) / (c.ng + c.nb), gain: G.TP * TP + G.FN * FN + G.FP * FP + G.TN * TN};
  }
  const best = (key, G) => CUTS.map(t => credit(t, G)).reduce((a, b) => (b[key] > a[key] ? b : a));

  /* ---------- Fiabilité : 400 prévisions d'un modèle trop sûr de lui.
     Vraie probabilité q, annonce p = σ(1,8 · logit q), Y ~ Bernoulli(q) (graine fixe). ---------- */
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const sig = z => 1 / (1 + Math.exp(-z)), logit = p => Math.log(p / (1 - p));
  const CAL = (() => { const r = rng(1320), out = [];
    for (let i = 0; i < 400; i++) { const q = .04 + .92 * r(); out.push({p: sig(1.8 * logit(q)), y: r() < q ? 1 : 0}); }
    return out; })();
  const temper = (p, T) => sig(logit(Math.min(1 - 1e-9, Math.max(1e-9, p))) / T);
  const brier = (ps, ys) => ps.reduce((a, p, i) => a + (p - ys[i]) ** 2, 0) / ps.length;
  const logloss = (ps, ys) => -ps.reduce((a, p, i) => a + (ys[i] ? Math.log(p) : Math.log(1 - p)), 0) / ps.length;
  /* B tranches égales de [0, 1] : effectif, confiance moyenne, fréquence de Y = 1 ; ECE pondérée. */
  function bins(ps, ys, B) {
    const out = Array.from({length: B}, (_, b) => ({lo: b / B, hi: (b + 1) / B, n: 0, conf: 0, freq: 0}));
    ps.forEach((p, i) => { const o = out[Math.min(B - 1, Math.floor(p * B))]; o.n++; o.conf += p; o.freq += ys[i]; });
    out.forEach(o => { if (o.n) { o.conf /= o.n; o.freq /= o.n; } });
    return out;
  }
  const ece = (ps, ys, B) => bins(ps, ys, B).reduce((a, o) => a + (o.n / ps.length) * Math.abs(o.freq - o.conf), 0);
  const TS = [.6, .8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 3];
  const ys = CAL.map(c => c.y), ps0 = CAL.map(c => c.p);
  const bestT = TS.reduce((a, T) => (brier(CAL.map(c => temper(c.p, T)), ys) < brier(CAL.map(c => temper(c.p, a)), ys) ? T : a));

  /* Petit jeu de 60 prévisions (les 60 premières) : sensibilité au nombre de tranches B. */
  const SMALL = CAL.slice(0, 60), BS = [5, 10, 15, 20];

  /* ECE pas à pas : 10 prévisions, B = 5 (la tranche 5 reprend 0,92 / 0,85 / 0,83 du cours, 2 justes sur 3). */
  const STEP = [[.05, 0], [.15, 0], [.25, 1], [.35, 0], [.45, 0], [.55, 1], [.70, 1], [.83, 1], [.85, 0], [.92, 1]].map(([p, y]) => ({p, y}));

  /* Brier, exemple du cours (4 prévisions). */
  const BRIER4 = [[1, .9], [1, .4], [0, .1], [0, .7]].map(([y, p]) => ({y, p, e: (p - y) ** 2}));

  root.CM08Eval = {Phi, CREDIT, CUTS, credit, best, CAL, temper, brier, logloss, bins, ece, TS, bestT, ys, ps0, SMALL, BS, STEP, BRIER4, sig, logit};
  if (typeof module !== 'undefined') module.exports = root.CM08Eval;
})(typeof window !== 'undefined' ? window : globalThis);
