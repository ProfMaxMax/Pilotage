/* Correctifs de données, appliqués une seule fois par navigateur (identifiants gardés dans settings.patches).
   Chaque correctif vérifie d'abord qu'il s'applique bien aux données 2026-2027 ; sinon il ne touche à rien. */
window.PATCHES = [{
  id: '2026-11-08-a',
  label: 'Géométrie dans l’espace faite (2MV), statistique, évaluations CAP, formations des 10 et 17 nov.',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const seq2 = S.sequences.filter(q => q.classId === 'c2mv').sort(byOrder);
    const stats = seq2.find(q => norm(q.title) === norm('Statistique à une variable'));
    if (!stats || !S.initial.c2mv) return false;

    // 1. 2MV — séquence 1 « Géométrie dans l'espace » : faite et évaluée (21 sept. → vacances de la Toussaint)
    let geo = seq2.find(q => norm(q.title).startsWith('geometriedanslespace'));
    if (!geo) {
      seq2.forEach(q => { q.order++; });
      geo = { id: uid(), classId: 'c2mv', title: "Géométrie dans l'espace", convUrl: '', order: 0 };
      S.sequences.push(geo);
      S.classes.find(c => c.id === 'c2mv').startDate = '2026-09-21';
      bump();
      const n = (E.plan().classHours.c2mv || []).filter(x => x.date < '2026-11-02').length;
      for (let j = 0; j < n; j++) S.seances.push({
        id: uid(), sequenceId: geo.id, order: j, prepared: true,
        title: j === n - 1 ? "Évaluation : géométrie dans l'espace" : `Géométrie dans l'espace — séance ${j + 1}`,
        kind: j === n - 1 ? 'evaluation' : 'cours',
      });
    }

    // 2. 2MV — statistique : séances telles que faites / prévues
    const titles = ['Médiane et quartiles', 'Moyenne et écart type', 'Boîte à moustaches et comparaison de deux séries', 'Exercices de révision', 'Évaluation de statistique'];
    const ss = S.seances.filter(s => s.sequenceId === stats.id).sort(byOrder);
    ss.forEach((s, i) => { if (titles[i]) s.title = titles[i]; });
    if (ss[2]) ss[2].kind = 'cours';
    if (ss[3]) ss[3].kind = 'revision';
    if (ss[4]) ss[4].kind = 'evaluation';

    // 3. Absences pour formation : mardi 10 nov. après-midi, mardi 17 nov. ; co-interventions maintenues
    S.events = S.events.filter(ev => !(ev.type === 'sanscours' && ev.start === '2026-11-17'));
    S.events.push(
      { id: uid(), type: 'formation', label: 'Formation', start: '2026-11-10', end: '2026-11-10', startTime: '13:30', endTime: '18:00', keepCoint: true, classIds: [], noClass: true },
      { id: uid(), type: 'formation', label: 'Formation', start: '2026-11-17', end: '2026-11-17', startTime: '', endTime: '', keepCoint: true, classIds: [], noClass: true });

    // 4. CAP — évaluation du chapitre 1 le mardi 10 nov. au matin, pendant la co-intervention (1re heure)
    const coint = S.slots.find(s => s.type === 'coint' && s.day === 2 && s.weeks === '1' && s.classIds.includes('ccap1m'));
    if (coint) { const k = `${coint.id}@2026-11-10#0`; S.occ[k] = { ...(S.occ[k] || {}), counts: true }; }
    const met1 = S.sequences.filter(q => q.classId === 'ccap1m').sort(byOrder)[0];
    const metEval = met1 && S.seances.find(s => s.sequenceId === met1.id && s.kind === 'evaluation');
    const metTitle = 'Évaluation : pourcentages, proportionnalité et non-proportionnalité (30 min)';
    if (metEval) metEval.title = metTitle;

    // 5. 2MV — tout ce qui était prévu jusqu'au vendredi 6 nov. est réalisé
    bump();
    for (const [hid, o] of Object.entries(E.plan().occ))
      if (o.classId === 'c2mv' && o.seanceId && !o.status && hid.split('@')[1].split('#')[0] <= '2026-11-06')
        S.occ[hid] = { ...(S.occ[hid] || {}), status: 'realisee' };

    // 6. Progression initiale figée : ajout de la séquence 1 et des titres corrigés
    bump();
    const p = E.plan(), ini = S.initial.c2mv;
    if (!ini.sequences.some(q => norm(q.title).startsWith('geometriedanslespace'))) {
      const seances = S.seances.filter(s => s.sequenceId === geo.id).sort(byOrder).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).firstDate || null }));
      ini.sequences.unshift({ title: geo.title, hours: seances.length, start: seances[0] && seances[0].date, end: seances.length ? seances[seances.length - 1].date : null, seances });
    }
    const iq = ini.sequences.find(q => norm(q.title) === norm(stats.title));
    if (iq) iq.seances.forEach((s, i) => { if (titles[i]) s.title = titles[i]; });
    ini.capacity = (p.perClass.c2mv || {}).capacity || ini.capacity;
    ini.text = h.iniText(ini);
    const im = S.initial.ccap1m;
    if (im && im.sequences[0] && im.sequences[0].seances[0]) { im.sequences[0].seances[0].title = metTitle; im.text = h.iniText(im); }
    return true;
  },
}, {
  id: '2026-11-08-b',
  label: 'Cours depuis le 21 sept. ; séances déjà faites en 2MV et en CAP',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const seqsOf = cid => S.sequences.filter(q => q.classId === cid).sort(byOrder);
    const geo = seqsOf('c2mv').find(q => norm(q.title).startsWith('geometriedanslespace'));
    const stats = seqsOf('c2mv').find(q => norm(q.title) === norm('Statistique à une variable'));
    if (!geo || !stats || !S.initial.c2mv) return false;
    const setSeances = (seq, list) => {
      S.seances = S.seances.filter(s => s.sequenceId !== seq.id);
      list.forEach(([title, kind], j) => S.seances.push({ id: uid(), sequenceId: seq.id, title, kind, prepared: true, order: j }));
    };
    const iniSeq = (q, p) => {
      const se = S.seances.filter(s => s.sequenceId === q.id).sort(byOrder).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).firstDate || null }));
      return { title: q.title, hours: se.length, start: se[0] ? se[0].date : null, end: se.length ? se[se.length - 1].date : null, seances: se };
    };
    const dateOf = hid => hid.split('@')[1].split('#')[0];

    // Les cours ont commencé le 21 septembre
    S.settings.rentree = '2026-09-21';

    // 2MV — géométrie dans l'espace (21 sept. → 6 oct.), statistique depuis le 12 oct.
    setSeances(geo, [['Reconnaître les figures et les solides usuels', 'cours'], ['Calculer des périmètres et des aires', 'cours'],
      ['Agrandissements et réductions', 'cours'], ['Exercices de révision', 'revision'], ["Évaluation : géométrie dans l'espace", 'evaluation']]);
    const slots2 = new Set(S.slots.filter(s => s.classIds.includes('c2mv')).map(s => s.id));
    for (const k of Object.keys(S.occ)) {
      if (slots2.has(k.split('@')[0]) && dateOf(k) < '2026-11-07' && S.occ[k].status) { delete S.occ[k].status; if (!Object.keys(S.occ[k]).length) delete S.occ[k]; }
    }
    const done2 = {
      '2026-09-21': 'realisee', '2026-09-22': 'non_terminee', '2026-09-28': 'realisee', '2026-09-29': 'realisee', '2026-10-05': 'realisee', '2026-10-06': 'realisee',
      '2026-10-12': 'non_terminee', '2026-10-13': 'non_terminee', '2026-11-02': 'realisee', '2026-11-03': 'realisee', '2026-11-06': 'realisee',
    };
    bump();
    for (const [hid, o] of Object.entries(E.plan().occ))
      if (o.classId === 'c2mv' && o.seanceId && done2[dateOf(hid)]) S.occ[hid] = { ...(S.occ[hid] || {}), status: done2[dateOf(hid)] };

    // CAP — depuis le 2 nov. : proportionnalité, échelles, révision, puis interro mardi 10 en co-intervention
    const ap = (day, weeks, cid) => S.slots.find(s => s.type === 'ap' && s.day === day && s.weeks === weeks && s.classIds.includes(cid));
    for (const [sl, d] of [[ap(2, '2', 'ccap1m'), '2026-11-03'], [ap(5, '2', 'ccap1m'), '2026-11-06']])
      if (sl) { const k = `${sl.id}@${d}#0`; S.occ[k] = { ...(S.occ[k] || {}), counts: true }; }
    const capList = [['Proportionnalité', 'cours'], ['Échelles', 'cours'], ['Exercices de révision : proportionnalité et échelles', 'revision'],
      ['Évaluation : pourcentages, proportionnalité et non-proportionnalité (30 min)', 'evaluation']];
    for (const cid of ['ccap1p', 'ccap1m']) {
      const q1 = seqsOf(cid)[0]; if (!q1) continue;
      setSeances(q1, capList);
      S.classes.find(c => c.id === cid).startDate = '2026-11-02';
    }
    bump();
    for (const [hid, o] of Object.entries(E.plan().occ))
      if ((o.classId === 'ccap1p' || o.classId === 'ccap1m') && o.seanceId && !o.status && dateOf(hid) <= '2026-11-06') S.occ[hid] = { ...(S.occ[hid] || {}), status: 'realisee' };

    // Progressions initiales figées : séances passées telles qu'elles ont eu lieu
    bump();
    const p = E.plan();
    const ini2 = S.initial.c2mv;
    for (const q of [geo, stats]) { const i = ini2.sequences.findIndex(x => norm(x.title) === norm(q.title)); if (i >= 0) ini2.sequences[i] = iniSeq(q, p); }
    ini2.capacity = (p.perClass.c2mv || {}).capacity || ini2.capacity; ini2.text = h.iniText(ini2);
    for (const cid of ['ccap1p', 'ccap1m']) {
      const ini = S.initial[cid], q1 = seqsOf(cid)[0];
      if (!ini || !q1) continue;
      ini.sequences[0] = iniSeq(q1, p);
      ini.capacity = (p.perClass[cid] || {}).capacity || ini.capacity; ini.text = h.iniText(ini);
    }
    return true;
  },
}, {
  id: '2026-11-08-c',
  label: 'Séances à venir des CAP : « à préparer »',
  apply(S) {
    let n = 0;
    for (const cid of ['ccap1p', 'ccap1m']) {
      const q1 = S.sequences.filter(q => q.classId === cid).sort((a, b) => a.order - b.order)[0];
      if (!q1) continue;
      for (const s of S.seances) if (s.sequenceId === q1.id && (s.kind === 'revision' || s.kind === 'evaluation')) { s.prepared = false; n++; }
    }
    return n > 0;
  },
}, {
  id: '2026-11-08-d',
  label: 'Plus de cours « libres » : la marge est en fin d’année',
  apply(S) {
    let n = 0;
    for (const [k, r] of Object.entries(S.occ)) if (r.reserved) {
      delete r.reserved; delete r.imp; n++;
      if (!Object.keys(r).length) delete S.occ[k];
    }
    for (const [k, v] of Object.entries(S.notes || {})) if (/^s[ée]ance libre/i.test(v)) { delete S.notes[k]; n++; }
    return n > 0;
  },
}, {
  id: '2026-11-08-e',
  label: 'Progressions 1MV Maths et 1MV PC',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const m = S.classes.find(c => c.id === 'c1mvm'), pc = S.classes.find(c => c.id === 'c1mvpc');
    if (!m || !pc || S.initial.c1mvm || S.initial.c1mvpc) return false;
    if (S.sequences.some(q => q.classId === 'c1mvm' || q.classId === 'c1mvpc')) return false;
    const C = 'cours', R = 'revision', V = 'evaluation';
    const build = (cid, seqs) => seqs.forEach(([title, list], i) => {
      const q = { id: uid(), classId: cid, title, convUrl: '', order: i };
      S.sequences.push(q);
      list.forEach(([t, kind], j) => S.seances.push({ id: uid(), sequenceId: q.id, title: t, kind: kind || C, prepared: false, order: j }));
    });

    build('c1mvm', [
      ['Probabilités', [['Probabilité d’un événement, événement contraire'], ['Réunion et intersection d’événements'], ['Tableaux croisés et probabilité conditionnelle'], ['Évaluation de probabilités', V]]],
      ['Géométrie dans l’espace', [['Solides usuels : aires et volumes'], ['Exploiter la représentation d’un solide ou d’un assemblage'], ['Section d’un solide par un plan : découverte'],
        ['Section d’un solide par un plan : construire'], ['Représenter un solide avec GeoGebra 3D (salle informatique)'], ['Sections avec GeoGebra'], ['Section passant par des points donnés'],
        ['Exercices de révision', R], ['Évaluation : géométrie dans l’espace', V]]],
      ['Statistique à deux variables', [['Nuage de points avec un outil numérique'], ['Droite d’ajustement par les moindres carrés'], ['Interpoler et extrapoler'],
        ['Coefficient de détermination R²'], ['Corrélation et causalité : exercices d’atelier'], ['Exercices de révision', R], ['Évaluation : statistique à deux variables', V]]],
      ['Fonctions polynômes de degré 2', [['Parabole : nombre de solutions de f(x) = 0'], ['Forme factorisée : signe de a, sommet, axe de symétrie'], ['Tester une racine, factoriser'],
        ['Signe d’un polynôme factorisé, deuxième racine'], ['Exercices de révision', R], ['Évaluation : polynômes de degré 2', V]]],
      ['Fonction dérivée et étude des variations', [['Sécantes et tangente, nombre dérivé (GeoGebra)'], ['Tracer une tangente, équation réduite'], ['Dérivées à connaître, dériver un polynôme de degré 2'],
        ['Signe de f′ et tableau de variations'], ['Extremum local et global'], ['Fonction inverse'], ['Exercices de révision', R], ['Évaluation : dérivée et variations', V]]],
      ['Suites numériques', [['Notation u(n), générer des termes'], ['Sens de variation d’une suite'], ['Suite arithmétique : premier terme et raison'],
        ['Terme de rang n, nuage de points (n ; un)'], ['Sens de variation d’une suite arithmétique'], ['Somme de termes (tableur, Python)'], ['Exercices de révision', R], ['Évaluation de CCF : suites numériques', V]]],
      ['Résolution graphique d’équations et d’inéquations', [['Résoudre f(x) = g(x) graphiquement ou à l’outil numérique'], ['Inéquation f(x) ⩾ g(x), balayage'], ['Révision et évaluation courte', V]]],
      ['Vecteurs du plan', [['Vecteur : direction, sens, norme ; vecteurs égaux, opposés'], ['Somme de vecteurs, produit par un réel, colinéarité'], ['Coordonnées d’un vecteur'],
        ['Norme ; alignement et parallélisme'], ['Exercices de révision', R], ['Évaluation : vecteurs du plan', V]]],
      ['Trigonométrie', [['Cercle trigonométrique, radians'], ['Cosinus, sinus, fonction sinus'], ['Révision et évaluation courte', V]]],
    ]);
    build('c1mvpc', [
      ['Ondes électromagnétiques', [['Le spectre électromagnétique'], ['Longueur d’onde : λ = c / f'], ['Le visible ; sources et détecteurs de la vie courante'], ['Bilan : conversions, écriture scientifique (devoir maison)']]],
      ['Pression et force pressante', [['Force pressante et pression'], ['Mesurer une pression'], ['TP — Loi de Boyle-Mariotte'], ['Révision et évaluation courte', V]]],
      ['Énergie électrique : puissance, énergie et transport', [['Puissance d’un appareil'], ['Énergie électrique'], ['Du réseau à la prise'], ['Le transformateur et la sécurité'], ['Exercices de révision', R], ['Évaluation : énergie électrique', V]]],
      ['Combustion et transferts thermiques', [['Combustion d’un hydrocarbure'], ['Équation de combustion et CO2'], ['Les trois modes de transfert thermique'], ['Révision et évaluation courte', V]]],
      ['Vitesse et accélération', [['Mesurer une vitesse et une accélération'], ['Nature d’un mouvement'], ['Révision et évaluation courte', V]]],
      ['Moment d’une force et équilibre', [['Le moment d’une force'], ['TP — Équilibre d’un solide autour d’un axe'], ['Centre de gravité et basculement'], ['Exercices de révision', R], ['Évaluation : moment d’une force', V]]],
      ['Solutions aqueuses', [['Préparer une solution'], ['TP — Titrage'], ['Révision et évaluation courte', V]]],
      ['Force d’Archimède', [['Mesurer la poussée d’Archimède'], ['Flotter ou couler'], ['Révision et évaluation courte', V]]],
    ]);
    m.startDate = '2026-09-21'; pc.startDate = '2026-09-28';

    // Stages des 1MV
    S.events.push(
      { id: uid(), type: 'pfmp', label: 'Stage 1MV', start: '2026-11-02', end: '2026-11-28', classIds: ['c1mvm', 'c1mvpc'], noClass: true },
      { id: uid(), type: 'pfmp', label: 'Stage 1MV', start: '2027-06-07', end: '2027-07-03', classIds: ['c1mvm', 'c1mvpc'], noClass: true });

    // Co-intervention du vendredi (S2) : heure de maths du programme
    const ci = S.slots.find(s => s.type === 'coint' && s.day === 5 && s.semester === 'S2' && s.classIds.includes('c1mvm'));
    if (ci) { ci.classIds = ['c1mvm']; ci.classLabel = '1MV'; ci.counts = true; }

    // Déjà fait avant le stage
    bump();
    const dateOf = hid => hid.split('@')[1].split('#')[0];
    const doneM = { '2026-10-06': 'non_terminee' }, donePC = { '2026-09-29': 'non_terminee' };
    for (const [hid, o] of Object.entries(E.plan().occ)) {
      const d = dateOf(hid);
      if (!o.seanceId || d > '2026-10-16') continue;
      if (o.classId === 'c1mvm') S.occ[hid] = { ...(S.occ[hid] || {}), status: doneM[d] || 'realisee' };
      if (o.classId === 'c1mvpc') S.occ[hid] = { ...(S.occ[hid] || {}), status: donePC[d] || 'realisee' };
    }

    // Progressions initiales figées (dates calculées sur l'emploi du temps)
    bump();
    const p = E.plan();
    for (const c of [m, pc]) {
      const seqs = S.sequences.filter(q => q.classId === c.id).sort((a, b) => a.order - b.order).map(q => {
        const se = S.seances.filter(s => s.sequenceId === q.id).sort((a, b) => a.order - b.order).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).firstDate || null }));
        return { title: q.title, hours: se.length, start: se[0] && se[0].date, end: se.length ? se[se.length - 1].date : null, seances: se };
      });
      const ini = { importedAt: '2026-11-08', source: c.id === 'c1mvm' ? 'Progression_annuelle_Maths_1MV_2026-2027.docx' : 'Plan_des_seances_PC_1MV_2026-2027.docx', capacity: (p.perClass[c.id] || {}).capacity || 0, sequences: seqs };
      ini.text = h.iniText(ini);
      S.initial[c.id] = ini;
    }
    return true;
  },
}, {
  id: '2026-11-08-f',
  label: 'Titres « Révision : thème » et « Évaluation : thème »',
  apply(S, h) {
    const lc = t => /^(Pythagore|Thalès|Archimède)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
    const rename = (s, seqTitle) => {
      const theme = lc(seqTitle);
      if (s.kind === 'revision' || /^(exercices? de )?r[ée]vision\b(?!.*[ée]valuation)/i.test(s.title)) return `Révision : ${theme}`;
      if (s.kind !== 'evaluation') return s.title;
      if (/r[ée]vision et [ée]valuation/i.test(s.title)) return `Révision et évaluation : ${theme}`;
      if (/ccf/i.test(s.title)) return `Évaluation de CCF : ${theme}`;
      if (/^[ée]valuation\s*:\s*\S/i.test(s.title) && !/^[ée]valuation\s*:\s*(g[ée]om[ée]trie dans|statistique|polyn|d[ée]riv|vecteurs|[ée]nergie|moment)/i.test(s.title)) return s.title; // thème précis déjà donné
      return `Évaluation : ${theme}`;
    };
    let n = 0;
    for (const q of S.sequences) {
      const ss = S.seances.filter(s => s.sequenceId === q.id).sort((a, b) => a.order - b.order);
      const ini = S.initial[q.classId], iq = ini && ini.sequences.find(x => x.title === q.title);
      ss.forEach((s, i) => {
        const t = rename(s, q.title);
        if (t !== s.title) { s.title = t; n++; }
        if (iq && iq.seances[i]) iq.seances[i].title = s.title;
      });
    }
    for (const ini of Object.values(S.initial)) if (ini && ini.sequences) ini.text = h.iniText(ini);
    return n > 0;
  },
}, {
  id: '2026-11-08-g',
  label: 'Majuscule : Pythagore',
  apply(S, h) {
    let n = 0;
    const fix = o => { if (/: pythagore/.test(o.title)) { o.title = o.title.replace(': pythagore', ': Pythagore'); n++; } };
    S.seances.forEach(fix);
    for (const ini of Object.values(S.initial)) if (ini && ini.sequences) { ini.sequences.forEach(q => q.seances.forEach(fix)); ini.text = h.iniText(ini); }
    return n > 0;
  },
}, {
  id: '2026-11-08-h',
  label: 'CAP : séquence 1 depuis le 21 septembre',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const caps = ['ccap1p', 'ccap1m'];
    const firstSeq = cid => S.sequences.filter(q => q.classId === cid).sort(byOrder)[0];
    if (!caps.every(cid => firstSeq(cid) && norm(firstSeq(cid).title).startsWith('proportionnalite'))) return false;
    const dateOf = hid => hid.split('@')[1].split('#')[0];
    // Statuts des cours CAP avant le 7 nov. : on repart de zéro
    const capSlots = new Set([...S.slots, ...S.extras].filter(s => s.classIds.some(c => caps.includes(c))).map(s => s.id));
    for (const k of Object.keys(S.occ)) if (capSlots.has(k.split('@')[0]) && dateOf(k) < '2026-11-07' && S.occ[k].status) {
      delete S.occ[k].status; if (!Object.keys(S.occ[k]).length) delete S.occ[k];
    }
    // Séquence 1 : pourcentages, produit en croix, proportionnalité, échelles, puis révision et évaluation
    const titles = ['Pourcentages', 'Produit en croix', 'Proportionnalité', 'Échelles'];
    for (const cid of caps) {
      const q = firstSeq(cid);
      const keep = S.seances.filter(s => s.sequenceId === q.id && (s.kind === 'revision' || s.kind === 'evaluation')).sort(byOrder);
      S.seances = S.seances.filter(s => s.sequenceId !== q.id || keep.includes(s));
      titles.forEach((t, j) => S.seances.push({ id: uid(), sequenceId: q.id, title: t, kind: 'cours', prepared: true, order: j }));
      keep.forEach((s, j) => { s.order = titles.length + j; });
      S.classes.find(c => c.id === cid).startDate = '2026-09-21';
    }
    // Heures déjà faites : réparties sur les 4 notions ; révision des métalliers le vendredi 6 nov. (2e heure)
    bump();
    const p = E.plan();
    const before = { ccap1p: x => x.date < '2026-11-09', ccap1m: x => x.date < '2026-11-06' || (x.date === '2026-11-06' && x.start < '14:25') };
    for (const cid of caps) {
      const hrs = (p.classHours[cid] || []).filter(x => !(S.occ[x.id] && S.occ[x.id].cancelled));
      const done = hrs.filter(before[cid]);
      const k = done.length, base = Math.floor(k / titles.length), extra = k % titles.length;
      let i = 0;
      for (let j = 0; j < titles.length; j++) {
        const n = base + (j < extra ? 1 : 0);
        for (let m = 0; m < n; m++, i++) S.occ[done[i].id] = { ...(S.occ[done[i].id] || {}), status: m === n - 1 ? 'realisee' : 'non_terminee' };
      }
      if (cid === 'ccap1m') { const rev = hrs.find(x => x.date === '2026-11-06' && x.start >= '14:25'); if (rev) S.occ[rev.id] = { ...(S.occ[rev.id] || {}), status: 'realisee' }; }
    }
    // Progression initiale figée : séquence 1 telle qu'elle a eu lieu
    bump();
    const p2 = E.plan();
    for (const cid of caps) {
      const ini = S.initial[cid], q = firstSeq(cid);
      if (!ini) continue;
      const se = S.seances.filter(s => s.sequenceId === q.id).sort(byOrder).map(s => ({ title: s.title, date: (p2.seance[s.id] || {}).firstDate || null }));
      ini.sequences[0] = { title: q.title, hours: se.length, start: se[0] && se[0].date, end: se.length ? se[se.length - 1].date : null, seances: se };
      ini.capacity = (p2.perClass[cid] || {}).capacity || ini.capacity;
      ini.text = h.iniText(ini);
    }
    return true;
  },
}, {
  id: '2026-11-10-i',
  label: '2MV : lecture graphique en co-intervention, Pythagore et Thalès raccourci ; CAP1 Mét : formation civique le 13 nov.',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const seqs = S.sequences.filter(q => q.classId === 'c2mv').sort(byOrder);
    const pyth = seqs.find(q => norm(q.title) === norm('Pythagore et Thalès'));
    if (!pyth || seqs.some(q => norm(q.title).startsWith('lecturegraphique'))) return false;

    // Séquence « Lecture graphique » sur les co-interventions des 13, 20 et 27 nov.
    seqs.forEach((q, i) => { q.order = i; });
    const at = pyth.order;
    seqs.filter(q => q.order >= at).forEach(q => { q.order++; });
    const lg = { id: uid(), classId: 'c2mv', title: 'Lecture graphique (co-intervention)', convUrl: '', order: at };
    S.sequences.push(lg);
    const lgS = ['Lire une courbe d’atelier', 'Image et antécédent', 'Tracer une courbe']
      .map((t, j) => ({ id: uid(), sequenceId: lg.id, title: t, kind: 'cours', prepared: false, order: j }));
    S.seances.push(...lgS);
    const ci = S.slots.find(s => s.type === 'coint' && s.day === 5 && s.classIds.includes('c2mv'));
    if (ci) ['2026-11-13', '2026-11-20', '2026-11-27'].forEach((d, j) => {
      const k = `${ci.id}@${d}#0`; S.occ[k] = { ...(S.occ[k] || {}), counts: true, pin: lgS[j].id };
    });

    // Pythagore et Thalès : sans la découverte (vu au collège) ni l'heure de révision, fini le mardi 24 nov.
    S.seances = S.seances.filter(s => !(s.sequenceId === pyth.id && (/d[ée]couverte/i.test(s.title) || s.kind === 'revision' || /^r[ée]vision/i.test(s.title))));
    S.seances.filter(s => s.sequenceId === pyth.id).sort(byOrder).forEach((s, j) => { s.order = j; });
    // AP du lundi utilisées pour les maths : 2MV1 le 16 nov., 2MV2 le 23 nov.
    for (const [g, d] of [['2MV1', '2026-11-16'], ['2MV2', '2026-11-23']]) {
      const sl = S.slots.find(s => s.type === 'ap' && s.day === 1 && s.group === g && s.classIds.includes('c2mv'));
      if (sl) { const k = `${sl.id}@${d}#0`; S.occ[k] = { ...(S.occ[k] || {}), counts: true }; }
    }

    // CAP1 Mét : pas de cours le vendredi 13 nov. (formation civique, accompagnement des élèves)
    S.events.push({ id: uid(), type: 'autre', label: 'Formation civique (accompagnement)', start: '2026-11-13', end: '2026-11-13', classIds: ['ccap1m'], noClass: true });

    // Progression initiale 2MV : nouvelle organisation de novembre
    bump();
    const p = E.plan(), ini = S.initial.c2mv;
    const iniSeq = q => {
      const se = S.seances.filter(s => s.sequenceId === q.id).sort(byOrder).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).firstDate || null }));
      return { title: q.title, hours: se.length, start: se[0] && se[0].date, end: se.length ? se[se.length - 1].date : null, seances: se };
    };
    if (ini) {
      const i = ini.sequences.findIndex(x => norm(x.title) === norm(pyth.title));
      if (i >= 0) ini.sequences.splice(i, 1, iniSeq(lg), iniSeq(pyth));
      ini.text = h.iniText(ini);
    }
    return true;
  },
}, {
  id: '2026-11-11-j',
  label: '1MV PC : révision des ondes avant la Toussaint, pression à partir du 30 nov.',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const pc = S.classes.find(c => c.id === 'c1mvpc');
    const seqs = S.sequences.filter(q => q.classId === 'c1mvpc').sort(byOrder);
    const ondes = seqs[0];
    if (!pc || !ondes || !norm(ondes.title).startsWith('ondes')) return false;
    const ss = S.seances.filter(s => s.sequenceId === ondes.id).sort(byOrder);
    if (ss.some(s => s.kind === 'revision' || /^r[ée]vision/i.test(s.title))) return false;
    S.seances.push({ id: uid(), sequenceId: ondes.id, title: 'Révision : ondes électromagnétiques', kind: 'revision', prepared: true, order: ss.length });
    // Les cours ont commencé le 21 septembre : 6 h par groupe avant la Toussaint pour les 4 activités et la révision
    pc.startDate = '2026-09-21';
    const dateOf = hid => hid.split('@')[1].split('#')[0];
    const pcSlots = new Set(S.slots.filter(s => s.classIds.includes('c1mvpc')).map(s => s.id));
    for (const k of Object.keys(S.occ)) if (pcSlots.has(k.split('@')[0]) && dateOf(k) < '2026-11-01' && S.occ[k].status) {
      delete S.occ[k].status; if (!Object.keys(S.occ[k]).length) delete S.occ[k];
    }
    bump();
    const byGroup = {};
    for (let d = '2026-09-21'; d <= '2026-10-16'; d = h.addDays(d, 1))
      for (const b of E.blocksOn(d)) if (b.classIds.includes('c1mvpc') && !b.blocked) for (const x of b.hours) if (x.counts) (byGroup[b.group || ''] ||= []).push(x.id);
    // Première activité sur 2 h (non terminée puis réalisée), le reste réalisé
    for (const list of Object.values(byGroup)) list.forEach((hid, i) => { S.occ[hid] = { ...(S.occ[hid] || {}), status: i === 0 && list.length > 5 ? 'non_terminee' : 'realisee' }; });
    // Progression initiale : dates recalculées (pression à partir du 30 nov., la suite se décale)
    bump();
    const p = E.plan();
    const ini = S.initial.c1mvpc;
    if (ini) {
      ini.sequences = S.sequences.filter(q => q.classId === 'c1mvpc').sort(byOrder).map(q => {
        const se = S.seances.filter(s => s.sequenceId === q.id && !s.skipped).sort(byOrder).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).firstDate || null }));
        return { title: q.title, hours: se.length, start: se[0] ? se[0].date : null, end: se.length ? se[se.length - 1].date : null, seances: se };
      });
      ini.capacity = (p.perClass.c1mvpc || {}).capacity || ini.capacity;
      ini.text = h.iniText(ini);
    }
    return true;
  },
}, {
  id: '2026-11-16-k',
  label: 'Fin de période au 15 déc., CAP1 Mét le 30 nov., géométrie (1) des CAP, co-interventions',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const caps = ['ccap1p', 'ccap1m'];
    const geoSeq = cid => S.sequences.filter(q => q.classId === cid).sort(byOrder).find(q => norm(q.title).startsWith('geometrie1'));
    if (!caps.every(geoSeq)) return false;
    const dateOf = hid => hid.split('@')[1].split('#')[0];
    const slotOf = hid => S.slots.find(s => s.id === hid.split('@')[0]);

    // 1. AP de CAP transformées en maths par l'import (vendredi 4 juin, mardi 29 juin…) : redeviennent des AP
    for (const [k, r] of Object.entries(S.occ)) {
      const sl = slotOf(k);
      if (r.imp && r.counts && sl && sl.type === 'ap' && sl.classIds.some(c => caps.includes(c)) && dateOf(k) >= '2026-11-16') {
        delete r.counts; delete r.imp; if (!Object.keys(r).length) delete S.occ[k];
      }
    }

    // 2. Dernier jour de cours avant Noël : mardi 15 déc.
    S.events.push({ id: uid(), type: 'sanscours', label: 'Fin de période (dernier jour : mardi 15 déc.)', start: '2026-12-16', end: '2026-12-18', classIds: [], noClass: true });
    // Les 2 h de CAP1 Mét du vendredi 18 déc. après-midi passent au lundi 30 nov.
    S.extras.push(
      { id: uid(), date: '2026-11-30', start: '15:30', end: '16:30', type: 'ap', classIds: ['ccap1m'], classLabel: '', group: '', colleague: '', label: '', semester: '', weeks: '12' },
      { id: uid(), date: '2026-11-30', start: '16:30', end: '17:30', type: 'cours', classIds: ['ccap1m'], classLabel: '', group: '', colleague: '', label: '', semester: '', weeks: '12' });

    // 3. Mardi 17 nov. : pas de co-intervention non plus (formation)
    const f17 = S.events.find(ev => ev.type === 'formation' && ev.start === '2026-11-17');
    if (f17) f17.keepCoint = false;

    // 4. Géométrie (1), mêmes séances pour les deux CAP
    const titles = [['Figures planes et propriétés', 'cours'], ['Angles (sans rapporteur), somme des angles = 180°', 'cours'], ['Périmètres', 'cours'], ['Aires', 'cours'],
      ['Conversions de longueurs et d’aires', 'cours'], ['Révision de géométrie', 'revision'], ['Évaluation de géométrie', 'evaluation']];
    for (const cid of caps) {
      const q = geoSeq(cid);
      S.seances = S.seances.filter(s => s.sequenceId !== q.id);
      titles.forEach(([t, kind], j) => S.seances.push({ id: uid(), sequenceId: q.id, title: t, kind, prepared: j === 0, order: j }));
    }
    // Mardi 10 nov., co-intervention : l'interro (1re heure), puis G1 et le début de G2 (2e heure), pour les deux classes
    const ci1 = S.slots.find(s => s.type === 'coint' && s.day === 2 && s.weeks === '1' && s.classIds.includes('ccap1m'));
    const ci2 = S.slots.find(s => s.type === 'coint' && s.day === 2 && s.weeks === '2' && s.classIds.includes('ccap1m'));
    if (ci1) {
      for (const i of [0, 1]) { const k = `${ci1.id}@2026-11-10#${i}`; S.occ[k] = { ...(S.occ[k] || {}), counts: true, status: 'realisee' }; }
      // Contenus des co-interventions (hors progression)
      S.notes[`${ci1.id}@2026-11-24`] = 'Entraînement 1 – figures et angles, avec le rapporteur';
      S.notes[`${ci1.id}@2026-12-08`] = 'Entraînement 2 – exercices 6 à 12 (cercle, disque, triangle, parallélogramme, problèmes)';
    }
    if (ci2) {
      S.notes[`${ci2.id}@2026-12-01`] = 'Entraînement 2 – exercices 1 à 5 (conversions, rectangle, carré)';
      S.notes[`${ci2.id}@2026-12-15`] = 'Possible évaluation';
      delete S.notes[`${ci2.id}@2026-11-17`];
    }

    // 5. Progression initiale figée des CAP : géométrie (1) aux nouvelles dates
    bump();
    const p = E.plan();
    for (const cid of caps) {
      const ini = S.initial[cid], q = geoSeq(cid);
      if (!ini) continue;
      const i = ini.sequences.findIndex(x => norm(x.title) === norm(q.title));
      const se = S.seances.filter(s => s.sequenceId === q.id).sort(byOrder).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).firstDate || null }));
      const nq = { title: q.title, hours: se.length, start: se[0] && se[0].date, end: se.length ? se[se.length - 1].date : null, seances: se };
      if (i >= 0) ini.sequences[i] = nq;
      ini.text = h.iniText(ini);
    }
    return true;
  },
}, {
  id: '2026-11-16-l',
  label: 'Évaluation de géométrie commune aux deux CAP, mardi 15 déc. en co-intervention',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const caps = ['ccap1p', 'ccap1m'];
    const geoSeq = cid => S.sequences.filter(q => q.classId === cid).sort(byOrder).find(q => norm(q.title).startsWith('geometrie1'));
    const ci2 = S.slots.find(s => s.type === 'coint' && s.day === 2 && s.weeks === '2' && s.classIds.includes('ccap1m'));
    if (!ci2 || !caps.every(geoSeq)) return false;
    // L'heure de co-intervention du 15 déc. porte l'évaluation des deux classes
    const k = `${ci2.id}@2026-12-15#0`;
    S.occ[k] = { ...(S.occ[k] || {}), counts: true };
    S.notes[`${ci2.id}@2026-12-15`] = 'Évaluation de géométrie (CAP1 Peint et CAP1 Mét ensemble)';
    // Les heures entre la dernière notion et l'évaluation : interros intermédiaires de 30 min et exercices
    const interro = n => `Interro intermédiaire ${n} (30 min) et exercices`;
    const extra = { ccap1p: 1, ccap1m: 2 };
    for (const cid of caps) {
      const q = geoSeq(cid);
      const ss = S.seances.filter(s => s.sequenceId === q.id).sort(byOrder);
      const rev = ss.findIndex(s => s.kind === 'revision');
      if (rev < 0 || ss.some(s => /^interro interm/i.test(s.title))) continue;
      const added = Array.from({ length: extra[cid] }, (_, j) => ({ id: uid(), sequenceId: q.id, title: interro(j + 1), kind: 'revision', prepared: false, order: 0 }));
      [...ss.slice(0, rev), ...added, ...ss.slice(rev)].forEach((s, j) => { s.order = j; });
      S.seances.push(...added);
    }
    // Progressions initiales figées : géométrie (1) aux nouvelles dates
    bump();
    const p = E.plan();
    for (const cid of caps) {
      const ini = S.initial[cid], q = geoSeq(cid);
      if (!ini) continue;
      const i = ini.sequences.findIndex(x => norm(x.title) === norm(q.title));
      const se = S.seances.filter(s => s.sequenceId === q.id).sort(byOrder).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).firstDate || null }));
      if (i >= 0) ini.sequences[i] = { title: q.title, hours: se.length, start: se[0] && se[0].date, end: se.length ? se[se.length - 1].date : null, seances: se };
      ini.text = h.iniText(ini);
    }
    return true;
  },
}, {
  id: '2026-12-02-n',
  label: 'Mise à jour du 2 décembre : 2MV, CAP (maths et physique-chimie), 1MV PC et maths',
  apply(S, h) {
    const { E, uid, norm, bump } = h;
    const byOrder = (a, b) => a.order - b.order;
    const seqsOf = cid => S.sequences.filter(q => q.classId === cid).sort(byOrder);
    const R = 'revision', V = 'evaluation';
    const dateOf = k => k.split('@')[1].split('#')[0];
    const setO = (k, f) => { S.occ[k] = { ...(S.occ[k] || {}), ...f }; };
    const slot = pred => S.slots.find(pred);
    const K = (sl, d, i) => `${sl.id}@${d}#${i || 0}`;
    if (!['c2mv', 'ccap1p', 'ccap1m', 'c1mvm', 'c1mvpc'].every(cid => seqsOf(cid).length)) return false;

    // Garde les N premières séquences d'une classe, remplace les suivantes par la nouvelle progression
    const rebuild = (cid, keepN, specs) => {
      const seqs = seqsOf(cid), drop = seqs.slice(keepN), dropIds = new Set(drop.map(q => q.id));
      S.seances = S.seances.filter(s => !dropIds.has(s.sequenceId));
      S.sequences = S.sequences.filter(q => !dropIds.has(q.id));
      for (const k of ['evaluations', 'exercises', 'quizzes']) if (Array.isArray(S[k])) S[k] = S[k].filter(x => !dropIds.has(x.sequenceId));
      seqs.slice(0, keepN).forEach((q, i) => { q.order = i; });
      const out = [];
      specs.forEach(([title, list, extra], i) => {
        const prev = drop.find(o => norm(o.title) === norm(title));
        const q = { id: uid(), classId: cid, title, convUrl: prev ? prev.convUrl : '', order: keepN + i, ...(extra || {}) };
        S.sequences.push(q);
        out.push(list.map(([t, kind], j) => { const s = { id: uid(), sequenceId: q.id, title: t, kind: kind || 'cours', prepared: false, order: j }; S.seances.push(s); return s; }));
      });
      return out;
    };
    // Remplace les séances d'une séquence à partir de la position `from` (les premières, déjà faites, restent)
    const reseances = (q, from, list) => {
      const ss = S.seances.filter(s => s.sequenceId === q.id).sort(byOrder);
      const gone = new Set(ss.slice(from).map(s => s.id));
      S.seances = S.seances.filter(s => !gone.has(s.id));
      return list.map(([t, kind], j) => { const s = { id: uid(), sequenceId: q.id, title: t, kind: kind || 'cours', prepared: false, order: from + j }; S.seances.push(s); return s; });
    };

    /* ---------- 2MV ---------- */
    const m2 = seqsOf('c2mv');
    const lg2 = m2.find(q => norm(q.title).startsWith('lecturegraphique')), py = m2.find(q => norm(q.title).startsWith('pythagore'));
    if (lg2 && py) {
      py.title = 'Pythagore';
      const ps = S.seances.filter(s => s.sequenceId === py.id).sort(byOrder);
      S.seances = S.seances.filter(s => !(s.sequenceId === py.id && /thal/i.test(s.title) && s.kind !== V));
      for (const s of ps) {
        if (/^r[ée]ciproque/i.test(s.title)) s.title = 'Réciproque de Pythagore ; périmètre du cercle';
        if (s.kind === V) s.title = 'Évaluation : Pythagore';
      }
      S.seances.filter(s => s.sequenceId === py.id).sort(byOrder).forEach((s, j) => { s.order = j; });
      const ls = S.seances.filter(s => s.sequenceId === lg2.id).sort(byOrder);
      if (ls[2]) ls[2].title = 'Tracer une courbe + évaluation courte';
      // Les AP des 16 et 23 nov. sont restées des AP (Thalès et la somme des angles n'ont pas été vus)
      for (const [k, r] of Object.entries(S.occ)) {
        const sl = S.slots.find(x => x.id === k.split('@')[0]);
        if (sl && sl.type === 'ap' && sl.classIds.includes('c2mv') && ['2026-11-16', '2026-11-23'].includes(dateOf(k)) && r.counts) { delete r.counts; if (!Object.keys(r).length) delete S.occ[k]; }
      }
      const keep = m2.indexOf(py) + 1;
      const [th] = rebuild('c2mv', keep, [
        ['Thalès et somme des angles (sur l’AP)', [['Thalès dans le triangle : calculer une longueur'], ['Somme des angles d’un triangle ; exercices']]],
        ['Résolution d’un problème du premier degré', [['Mettre un problème en équation'], ['Résoudre ax = b, a + x = b et ax + b = c'], ['Problèmes d’atelier mis en équation'], ['Résoudre une inéquation ; solution sous forme d’intervalle'], ['Résolution graphique, à la calculatrice et au tableur'], ['Révision : résolution d’un problème du premier degré', R], ['Évaluation : résolution d’un problème du premier degré', V]]],
        ['Fluctuation, simulation et probabilités', [['Expérience à deux issues ; échantillon ; fluctuation des fréquences'], ['Simulation (calculatrice, tableur, Python) ; étendue des fréquences'], ['Stabilisation des fréquences ; estimer une probabilité'], ['Expérience aléatoire, univers, issue, événement'], ['Calculer une probabilité'], ['Compter les issues : tableau à double entrée, arbre'], ['Révision : fluctuation, simulation et probabilités', R], ['Évaluation : fluctuation, simulation et probabilités', V]]],
        ['Notion de fonction', [['Fonction, image, antécédent, f(x) ; expression, tableau de valeurs ; intervalles'], ['Tracer une courbe à la calculatrice ; un point est-il sur la courbe ?'], ['Sens de variation ; tableau de variations à partir d’un graphique ; maximum, minimum'], ['Fonction linéaire et proportionnalité'], ['Révision et évaluation : notion de fonction', V]]],
        ['Fonction affine', [['Fonction affine : courbe, ordonnée à l’origine'], ['Coefficient directeur : lecture graphique, pente, taux d’accroissement'], ['Équation réduite, sens de variation, droites parallèles'], ['Trouver ax + b à partir de deux nombres et de leurs images'], ['Révision : fonction affine', R], ['Évaluation : fonction affine', V]]],
        ['Équations, systèmes et fonction carré', [['Résoudre f(x) = c par le calcul et sur le graphique'], ['Résoudre f(x) < c'], ['Système de deux équations : résolution graphique'], ['Système de deux équations : à la calculatrice'], ['Fonction carré : tableau de valeurs, parabole, variations ; allure de kx²'], ['Courbe de f(x) + k ; variations de k × f'], ['Résoudre kx² = c et kx² < c'], ['Révision : équations, systèmes et fonction carré', R], ['Évaluation : équations, systèmes et fonction carré', V]]],
      ]);
      // Thalès et la somme des angles sur l'AP du lundi, pour chaque groupe (2MV2 : 4 et 18 janv. ; 2MV1 : 11 et 25 janv.)
      const ap = g => slot(s => s.type === 'ap' && s.day === 1 && s.group === g && s.classIds.includes('c2mv'));
      for (const [g, d1, d2] of [['2MV2', '2027-01-04', '2027-01-18'], ['2MV1', '2027-01-11', '2027-01-25']]) {
        const sl = ap(g); if (!sl) continue;
        setO(K(sl, d1), { counts: true, pin: th[0].id }); setO(K(sl, d2), { counts: true, pin: th[1].id });
      }
    }

    /* ---------- CAP1 Peint et CAP1 Mét ---------- */
    const caps = ['ccap1p', 'ccap1m'];
    const ci1 = slot(s => s.type === 'coint' && s.day === 2 && s.weeks === '1' && s.classIds.includes('ccap1m'));
    const ci2 = slot(s => s.type === 'coint' && s.day === 2 && s.weeks === '2' && s.classIds.includes('ccap1m'));
    const apOf = (cid, day, w) => slot(s => s.type === 'ap' && s.day === day && s.weeks === w && s.classIds.length === 1 && s.classIds[0] === cid);
    const lgCap = {}, cap = {};
    for (const cid of caps) {
      const seqs = seqsOf(cid), geo = seqs.find(q => norm(q.title).startsWith('geometrie1'));
      if (!geo) continue;
      // Géométrie (1) terminée et évaluée fin novembre : plus d'interros intermédiaires
      S.seances = S.seances.filter(s => !(s.sequenceId === geo.id && /^interro interm/i.test(s.title)));
      S.seances.filter(s => s.sequenceId === geo.id).sort(byOrder).forEach((s, j) => { s.order = j; });
      const PC = { subject: 'Physique-chimie' };
      cap[cid] = rebuild(cid, seqs.indexOf(geo) + 1, [
        ['Lire un graphique (co-intervention)', [['Repère, placer un point'], ['Image, antécédent, tableau de valeurs'], ['Révision et évaluation : lire un graphique (30 min)', V]]],
        ['PC — Forces et poids', [['Actions mécaniques et forces'], ['Poids et équilibre'], ['Révision : forces et poids', R], ['Évaluation : forces et poids', V]], PC],
        ['PC — Mouvement et vitesse', [['Mouvement et trajectoire'], ['Vitesse : v = d / t ; km/h et m/s'], ['Révision et évaluation : mouvement et vitesse', V]], PC],
        ['Statistique à une variable (avec les fractions)', [['Effectifs, fréquences et fractions'], ['Diagrammes en bâtons et circulaires'], ['Moyenne ; tableur'], ['Révision et évaluation : statistique (30 min)', V]]],
        ['Pythagore et racines carrées', [['Carré et racine carrée d’un nombre'], ['Théorème de Pythagore : calculer une longueur'], ['Réciproque de Pythagore'], ['Révision : Pythagore et racines carrées', R], ['Évaluation : Pythagore et racines carrées', V]]],
        ['Résolution d’un problème du premier degré', [['Équations ax = b et a + x = b'], ['Équations ax + b = c'], ['Mettre en équation, formules'], ['Révision : résolution d’un problème du premier degré', R], ['Évaluation : résolution d’un problème du premier degré', V]]],
        ['PC — Température, chaleur et capteurs', [['Température et thermomètre'], ['Chaleur et changements d’état'], ['Capteur de température : circuit, ampèremètre, voltmètre'], ['Évaluation : température, chaleur et capteurs', V]], PC],
        ['Géométrie (2) : solides, volumes, contenances', [['Solides usuels'], ['Volumes : cube, pavé, cylindre'], ['Boule, contenances'], ['Conversions de volumes et litres'], ['Problèmes : litres de peinture, pièces de métal'], ['Révision : géométrie (2)', R], ['Évaluation : géométrie (2) (CCF possible)', V]]],
        ['Constructions et symétries', [['Médiatrice, parallèle, perpendiculaire'], ['Symétrie axiale'], ['Symétrie centrale'], ['Révision et évaluation : constructions et symétries', V]]],
        ['Probabilités', [['Vocabulaire, calculer une probabilité'], ['Fluctuation : expériences, simulation'], ['Tableau à double entrée, arbre, événement contraire'], ['Révision et évaluation : probabilités (30 min)', V]]],
      ]);
      lgCap[cid] = cap[cid][0];
    }
    if (ci1 && ci2 && lgCap.ccap1p && lgCap.ccap1m) {
      // Fin de la géométrie (1) sur les heures de novembre (AP et co-intervention comprises)
      for (const [sl, d] of [[apOf('ccap1p', 1, '1'), '2026-11-23'], [apOf('ccap1p', 5, '1'), '2026-11-27'], [apOf('ccap1m', 5, '2'), '2026-11-20']]) if (sl) setO(K(sl, d), { counts: true });
      setO(K(ci1, '2026-11-24', 0), { counts: true }); setO(K(ci1, '2026-11-24', 1), { counts: true });
      // Décembre : lire un graphique en co-intervention (les deux classes), physique-chimie sur les autres heures
      const pin = i => ({ ccap1p: lgCap.ccap1p[i].id, ccap1m: lgCap.ccap1m[i].id });
      setO(K(ci2, '2026-12-01', 0), { counts: true, pin: pin(0) });
      setO(K(ci1, '2026-12-08', 0), { counts: true, pin: pin(1) }); setO(K(ci1, '2026-12-08', 1), { counts: true, pin: pin(1) });
      setO(K(ci2, '2026-12-15', 0), { counts: true, pin: pin(2) });
      for (const d of ['2026-12-01', '2026-12-08', '2026-12-15']) { delete S.notes[`${ci1.id}@${d}`]; delete S.notes[`${ci2.id}@${d}`]; }
      // Révision de forces et poids sur l'AP : peintures lundi 7 déc., métalliers vendredi 4 déc. (2e heure)
      const p7 = apOf('ccap1p', 1, '1'), m4 = apOf('ccap1m', 5, '2');
      if (p7) setO(K(p7, '2026-12-07'), { counts: true });
      if (m4) setO(K(m4, '2026-12-04'), { counts: true });
      // À partir de janvier : la co-intervention du mardi fait avancer la progression de maths
      for (let d = '2026-12-16'; d <= S.settings.finAnnee; d = h.addDays(d, 1))
        for (const sl of [ci1, ci2]) for (const b of E.blocksOn(d)) if (b.srcId === sl.id) b.hours.forEach((x, i) => setO(K(sl, d, i), { counts: true }));
    }

    /* ---------- 1MV PC : pression et force pressante ---------- */
    const pcq = seqsOf('c1mvpc').find(q => norm(q.title).startsWith('pression'));
    if (pcq) {
      const ss = S.seances.filter(s => s.sequenceId === pcq.id).sort(byOrder);
      const ev = ss.find(s => s.kind === V);
      if (ev && /r[ée]vision/i.test(ev.title)) {
        ev.title = 'Évaluation : pression et force pressante';
        S.seances.push({ id: uid(), sequenceId: pcq.id, title: 'Révision : pression et force pressante', kind: R, prepared: false, order: ev.order });
        ev.order += 1;
      }
      // Mardi 15 déc. : l'heure de maths du groupe 1MV2 sert à l'évaluation de physique-chimie
      const mt = slot(s => s.type === 'cours' && s.day === 2 && s.group === '1MV2' && s.classIds.includes('c1mvm'));
      if (mt) {
        setO(K(mt, '2026-12-15'), { cancelled: true });
        S.notes[`${mt.id}@2026-12-15`] = 'Heure donnée à la physique-chimie (évaluation pression, 1MV2)';
        S.extras.push({ id: uid(), date: '2026-12-15', start: mt.start, end: mt.end, type: 'cours', classIds: ['c1mvpc'], classLabel: '', group: '1MV2', colleague: '', label: '', semester: '', weeks: '12' });
      }
    }

    /* ---------- 1MV Maths : progression du 30 nov. ---------- */
    const m1 = seqsOf('c1mvm'), g1 = m1.find(q => norm(q.title).startsWith('geometriedanslespace'));
    if (g1) {
      reseances(g1, 3, [['Reprise et sections d’un solide'], ['Représenter et sectionner un solide avec GeoGebra 3D'], ['Révision : géométrie dans l’espace (fin des exercices et bilan)', R], ['Évaluation : géométrie dans l’espace', V]]);
      const [, , rg] = rebuild('c1mvm', m1.indexOf(g1) + 1, [
        ['Fonctions polynômes de degré 2', [['Découvrir la parabole à l’outil numérique'], ['Parabole : nombre de solutions de f(x) = 0'], ['Forme factorisée : signe de a, sommet, axe de symétrie'], ['Tester une racine, factoriser'], ['Signe d’un polynôme factorisé, deuxième racine'], ['Balayage et solveur ; exercices'], ['Révision : polynômes de degré 2', R], ['Évaluation : polynômes de degré 2', V]]],
        ['Statistique à deux variables', [['Nuage de points avec un outil numérique'], ['Droite d’ajustement par les moindres carrés'], ['Interpoler et extrapoler'], ['Coefficient de détermination R²'], ['Corrélation et causalité : exercices d’atelier'], ['Révision : statistique à deux variables', R], ['Évaluation : statistique à deux variables', V]]],
        ['Résolution graphique (co-intervention)', [['Exercices en situation d’atelier (1)'], ['Exercices en situation d’atelier (2)'], ['Révision et évaluation : résolution graphique', V]]],
        ['Fonction dérivée et étude des variations', [['Sécantes et tangente, nombre dérivé (GeoGebra)'], ['Tracer une tangente, équation réduite'], ['Dérivées à connaître'], ['Dériver un polynôme de degré 2 : exercices'], ['Signe de f′ et tableau de variations'], ['Extremum local et global'], ['Fonction inverse'], ['Problèmes d’optimisation (atelier)'], ['Révision : dérivée et variations', R], ['Évaluation : dérivée et variations', V]]],
        ['Suites numériques', [['Notation u(n), générer des termes'], ['Sens de variation d’une suite'], ['Suite arithmétique : premier terme et raison'], ['Terme de rang n, nuage de points (n ; un)'], ['Sens de variation d’une suite arithmétique'], ['Somme de termes (tableur, Python)'], ['Révision : suites numériques', R], ['Évaluation de CCF : suites numériques', V]]],
        ['Vecteurs du plan', [['Vecteur : direction, sens, norme ; vecteurs égaux, opposés'], ['Somme de vecteurs, produit par un réel, colinéarité'], ['Coordonnées d’un vecteur'], ['Norme d’un vecteur'], ['Applications : alignement, parallélisme, nature d’une figure'], ['Révision : vecteurs du plan', R], ['Évaluation : vecteurs du plan', V]]],
        // (révision et évaluation dans la même séance : l'heure du mardi 15 déc. du groupe 1MV2 va à la physique-chimie)
        ['Trigonométrie', [['Cercle trigonométrique, radians'], ['Conversions degrés ↔ radians'], ['Cosinus et sinus d’un réel, valeurs particulières'], ['Fonction sinus (GeoGebra) et fonction cosinus'], ['Révision et évaluation : trigonométrie', V]]],
      ]);
      // Résolution graphique en co-intervention, vendredis 5, 12 et 19 févr.
      const ci = slot(s => s.type === 'coint' && s.day === 5 && s.classIds.includes('c1mvm'));
      if (ci) ['2027-02-05', '2027-02-12', '2027-02-19'].forEach((d, j) => setO(K(ci, d), { counts: true, pin: rg[j].id }));
    }

    /* ---------- Ce qui a été fait (jusqu'au mardi 1er déc.) ---------- */
    bump();
    // Tout cours passé encore « à valider » est réalisé (les statuts déjà saisis, comme « non terminée », sont gardés)
    for (const [hid, o] of Object.entries(E.plan().occ))
      if (o.seanceId && !o.status && dateOf(hid) <= '2026-12-01') setO(hid, { status: 'realisee' });

    /* ---------- Aucune séance sans créneau : dernières AP de l'année si besoin ---------- */
    const converted = [];
    for (const c of S.classes) for (const k of E.fillWithLastAP(c.id, bump)) { S.occ[k].apToMaths = true; converted.push(k); }

    /* ---------- Progressions figées : nouvelle référence au 2 déc. ---------- */
    bump();
    const p = E.plan();
    for (const c of S.classes) {
      const seqs = seqsOf(c.id).map(q => {
        // date de référence = quand tous les groupes ont fini la séance
        const se = S.seances.filter(s => s.sequenceId === q.id && !s.skipped).sort(byOrder).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).date || null }));
        return { title: q.title, hours: se.length, start: se[0] ? se[0].date : null, end: se.length ? se[se.length - 1].date : null, seances: se };
      }).filter(q => q.seances.length);
      if (!seqs.length) continue;
      const ini = { importedAt: '2026-12-02', source: 'progressions du 29 nov. – 2 déc.', capacity: (p.perClass[c.id] || {}).capacity || 0, sequences: seqs };
      ini.text = h.iniText(ini);
      S.initial[c.id] = ini;
    }
    S.settings.apConvertedOn2Dec = converted;
    return true;
  },
}, {
  id: '2026-12-02-o',
  label: 'Mardi 1er déc. : séances faites, et tout cours passé compté comme réalisé',
  apply(S, h) {
    const { E, bump } = h;
    const dateOf = k => k.split('@')[1].split('#')[0];
    const setO = (k, f) => { S.occ[k] = { ...(S.occ[k] || {}), ...f }; };
    const m = S.sequences.find(q => q.classId === 'ccap1m' && /forces et poids/i.test(q.title));
    if (!m) return false;
    // CAP1 Mét : séance 1 de forces et poids faite le mardi 1er déc. (heure d'accompagnement de l'après-midi), pas le lundi 30 nov.
    const s1 = S.seances.filter(s => s.sequenceId === m.id).sort((a, b) => a.order - b.order)[0];
    const ap = E.blocksOn('2026-12-01').find(b => b.type === 'ap' && b.classIds.length === 1 && b.classIds[0] === 'ccap1m');
    const lun = E.blocksOn('2026-11-30').find(b => b.type === 'cours' && b.classIds.length === 1 && b.classIds[0] === 'ccap1m');
    if (ap) setO(ap.hours[0].id, { counts: true, status: 'realisee', pin: s1.id });
    if (lun) for (const x of lun.hours) { const r = { ...(S.occ[x.id] || {}) }; delete r.status; delete r.pin; r.reserved = true; S.occ[x.id] = r; S.notes[x.id.split('#')[0]] = 'Accompagnement (pas de séance de progression)'; }
    // Tout cours passé jusqu'au mercredi 2 déc. est réalisé (les statuts déjà saisis sont gardés)
    bump();
    for (const [hid, o] of Object.entries(E.plan().occ))
      if (o.seanceId && !o.status && dateOf(hid) <= '2026-12-02') setO(hid, { status: 'realisee' });
    // Ensuite, chaque cours passé compte comme réalisé, sauf indication contraire
    S.settings.autoDone = true;
    // Nouvelle référence des progressions figées
    bump();
    const p = E.plan();
    for (const c of S.classes) {
      const seqs = S.sequences.filter(q => q.classId === c.id).sort((a, b) => a.order - b.order).map(q => {
        const se = S.seances.filter(s => s.sequenceId === q.id && !s.skipped).sort((a, b) => a.order - b.order).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).date || null }));
        return { title: q.title, hours: se.length, start: se[0] ? se[0].date : null, end: se.length ? se[se.length - 1].date : null, seances: se };
      }).filter(q => q.seances.length);
      if (!seqs.length) continue;
      const ini = { importedAt: '2026-12-02', source: 'progressions du 29 nov. – 2 déc.', capacity: (p.perClass[c.id] || {}).capacity || 0, sequences: seqs };
      ini.text = h.iniText(ini);
      S.initial[c.id] = ini;
    }
    return true;
  },
}, {
  id: '2026-12-02-p',
  label: 'AP 2TB2E du vendredi : pas de cours pendant le stage de décembre',
  apply(S) {
    const sl = S.slots.find(s => s.type === 'ap' && s.day === 5 && /2TB2E/i.test(s.classLabel || ''));
    if (!sl) return false;
    S.events.push({ id: 'tb2e-stage-dec', type: 'pfmp', label: 'Stage 2TB2E', start: '2026-11-30', end: '2026-12-18', classIds: [], slotIds: [sl.id], noClass: true, startTime: '', endTime: '' });
    return true;
  },
}, {
  id: '2026-12-02-q',
  label: 'Lundi 30 nov. : pas de cours métalliers (1MV PC puis 1MV maths à ces heures)',
  apply(S) {
    const gone = S.extras.filter(x => x.date === '2026-11-30' && x.classIds.length === 1 && x.classIds[0] === 'ccap1m').map(x => x.id);
    if (!gone.length) return false;
    S.extras = S.extras.filter(x => !gone.includes(x.id));
    for (const k of Object.keys(S.occ)) if (gone.includes(k.split('@')[0])) delete S.occ[k];
    for (const k of Object.keys(S.notes)) if (gone.includes(k.split('@')[0])) delete S.notes[k];
    return true;
  },
}, {
  id: '2026-12-02-r',
  label: 'Lundi 30 nov. : plus aucun cours CAP de 15h30 à 17h30 (vérification)',
  apply(S) {
    const isCap = x => (x.classIds || []).some(c => /^ccap/.test(c)) || /cap/i.test(x.classLabel || '');
    const gone = S.extras.filter(x => x.date === '2026-11-30' && isCap(x) && x.start >= '15:00').map(x => x.id);
    if (!gone.length) return false;
    S.extras = S.extras.filter(x => !gone.includes(x.id));
    for (const k of Object.keys(S.occ)) if (gone.includes(k.split('@')[0])) delete S.occ[k];
    for (const k of Object.keys(S.notes)) if (gone.includes(k.split('@')[0])) delete S.notes[k];
    return true;
  },
}, {
  id: '2026-12-02-s',
  label: '1MV, mardi 15 déc. : évaluation de PC l\'après-midi pour les deux groupes, accompagnement le matin',
  apply(S, h) {
    const { E, uid, bump } = h;
    const D = '2026-12-15';
    const pcSlot = S.slots.find(s => s.type === 'cours' && s.day === 2 && s.group === '1MV1' && s.classIds.includes('c1mvpc'));
    const mSlot = S.slots.find(s => s.type === 'cours' && s.day === 2 && s.group === '1MV1' && s.classIds.includes('c1mvm'));
    if (!pcSlot || !mSlot) return false;
    const K = sl => `${sl.id}@${D}#0`;
    const extra = (o) => S.extras.push({ id: uid(), date: D, classLabel: '', colleague: '', label: '', semester: '', weeks: '12', ...o });
    // Matin (heure de PC du 1MV1) : accompagnement exceptionnel, pas de séance de progression
    S.occ[K(pcSlot)] = { ...(S.occ[K(pcSlot)] || {}), cancelled: true };
    S.notes[`${pcSlot.id}@${D}`] = 'Remplacé par une heure d\'accompagnement (les deux groupes au même point en maths avant les vacances)';
    extra({ start: pcSlot.start, end: pcSlot.end, type: 'ap', classIds: ['c1mvm'], group: '1MV1' });
    // Après-midi : l'heure de maths du 1MV1 sert à l'évaluation de PC (le 1MV2 la passe à l'heure suivante)
    S.occ[K(mSlot)] = { ...(S.occ[K(mSlot)] || {}), cancelled: true };
    S.notes[`${mSlot.id}@${D}`] = 'Heure donnée à la physique-chimie (évaluation pression, 1MV1)';
    extra({ start: mSlot.start, end: mSlot.end, type: 'cours', classIds: ['c1mvpc'], group: '1MV1' });
    // Nouvelle référence des progressions figées (1MV maths et PC)
    bump();
    const p = E.plan();
    for (const cid of ['c1mvm', 'c1mvpc']) {
      const seqs = S.sequences.filter(q => q.classId === cid).sort((a, b) => a.order - b.order).map(q => {
        const se = S.seances.filter(s => s.sequenceId === q.id && !s.skipped).sort((a, b) => a.order - b.order).map(s => ({ title: s.title, date: (p.seance[s.id] || {}).date || null }));
        return { title: q.title, hours: se.length, start: se[0] ? se[0].date : null, end: se.length ? se[se.length - 1].date : null, seances: se };
      }).filter(q => q.seances.length);
      if (!seqs.length) continue;
      const ini = { importedAt: '2026-12-02', source: 'progressions du 29 nov. – 2 déc.', capacity: (p.perClass[cid] || {}).capacity || 0, sequences: seqs };
      ini.text = h.iniText(ini);
      S.initial[cid] = ini;
    }
    return true;
  },
}, {
  id: '2026-12-02-t',
  label: '1MV, mardi 15 déc. : plus de « cours annulé » (AP le matin, PC ponctuelle l\'après-midi)',
  apply(S) {
    const D = '2026-12-15';
    const hrs = S.slots.filter(s => s.type === 'cours' && s.day === 2 && ['c1mvm', 'c1mvpc'].some(c => s.classIds.includes(c)))
      .map(s => `${s.id}@${D}#0`).filter(k => S.occ[k] && S.occ[k].cancelled);
    if (!hrs.length) return false;
    for (const k of hrs) { S.occ[k] = { ...S.occ[k], replaced: true }; delete S.notes[k.split('#')[0]]; }
    return true;
  },
}];
