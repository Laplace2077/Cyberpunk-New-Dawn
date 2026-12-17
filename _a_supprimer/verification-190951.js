/* ==================== core.js ==================== */
/* ============================================================
   NOYAU : données, règles, stockage, rendu, routeur
   ============================================================ */
'use strict';

/* ---------- Données ----------
   Les tables du livre vivent dans data/*.json ; app.js les charge au démarrage
   et remplit cet objet avant le premier rendu. */
const DB = {};

/* ---------- Micro-DOM ---------- */
function h(tag, attrs, ...kids) {
  const parts = tag.split(/(?=[.#])/);
  const el = document.createElement(parts[0] || 'div');
  parts.slice(1).forEach(p => p[0] === '.' ? el.classList.add(p.slice(1)) : (el.id = p.slice(1)));
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = k => {
    if (k === null || k === undefined || k === false) return;
    if (Array.isArray(k)) return k.forEach(add);
    el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  };
  kids.forEach(add);
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

/* ---------- Utilitaires ---------- */
const uid = () => 'c' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const d = n => 1 + Math.floor(Math.random() * n);
const d10 = () => d(10);
const d100 = () => d(100);
const d6 = () => d(6);
const pick = a => a[Math.floor(Math.random() * a.length)];
const eb = n => (n === null || n === undefined || isNaN(n)) ? '—' : Number(n).toLocaleString('fr-FR') + ' €$';
const noAcc = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = s => String(s === null || s === undefined ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const today = () => new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });

/** Markdown très léger → HTML (titres, listes, gras, italique, sauts) */
function md(src) {
  if (!src) return '';
  const lines = String(src).replace(/\r/g, '').split('\n');
  let out = '', list = null;
  const inline = t => esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*]+)\*/g, '$1<em>$2</em>');
  const closeList = () => { if (list) { out += `</${list}>`; list = null; } };
  for (let raw of lines) {
    const l = raw.trim();
    if (!l) { closeList(); continue; }
    let m;
    if ((m = l.match(/^###\s+(.*)/))) { closeList(); out += `<h3>${inline(m[1])}</h3>`; }
    else if ((m = l.match(/^##\s+(.*)/))) { closeList(); out += `<h2>${inline(m[1])}</h2>`; }
    else if ((m = l.match(/^#\s+(.*)/))) { closeList(); out += `<h2>${inline(m[1])}</h2>`; }
    else if ((m = l.match(/^[-–•*]\s+(.*)/))) { if (list !== 'ul') { closeList(); out += '<ul>'; list = 'ul'; } out += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { closeList(); out += '<ol>'; list = 'ol'; } out += `<li>${inline(m[1])}</li>`; }
    else { closeList(); out += `<p>${inline(l)}</p>`; }
  }
  closeList();
  return out;
}

/* ---------- Notifications ---------- */
function toast(msg, kind) {
  const box = $('#toasts') || document.body.appendChild(h('div#toasts'));
  const t = h('div.toast' + (kind ? '.' + kind : ''), msg);
  box.appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 2900);
}

/* ---------- Modale ---------- */
function modal({ title, body, actions, wide }) {
  const ovl = h('div.ovl', { onclick: e => { if (e.target === ovl) close(); } });
  const close = () => { ovl.remove(); document.body.style.overflow = ''; };
  const m = h('div.modal', wide ? { style: { maxWidth: '900px' } } : null,
    h('div.mh', h('h3', title), h('button.btn.g.sm', { onclick: close, 'aria-label': 'Fermer' }, '✕')),
    h('div.mb', body),
    actions ? h('div.mf', ...actions.map(a =>
      h('button.btn' + (a.cls || '.g'), { onclick: () => { if (a.fn && a.fn() === false) return; if (a.keep !== true) close(); } }, a.label))) : null
  );
  ovl.appendChild(m);
  document.body.appendChild(ovl);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  return { close, el: m };
}
const confirmer = (title, text, onOk) => modal({
  title, body: h('p', { style: { margin: 0, color: 'var(--txt-2)' } }, text),
  actions: [{ label: 'Annuler' }, { label: 'Confirmer', cls: '.d', fn: onOk }]
});

/* ============================================================
   RÈGLES — Cyberpunk : New Dawn
   ============================================================ */
const RULES = {
  STATS: ['INT', 'EMP', 'REF', 'TECH', 'MV', 'BT', 'CON', 'SF', 'CH'],
  STAT_NAMES: {
    INT: 'Intelligence', EMP: 'Empathie', REF: 'Réflexe', TECH: 'Technique', MV: 'Mouvement',
    BT: 'Beauté', CON: 'Constitution', SF: 'Sang-froid', CH: 'Chance'
  },
  STAT_HINT: {
    INT: 'Comprendre, résoudre, retenir',
    EMP: 'Relations, charisme, humanité',
    REF: 'Dextérité, coordination, combat',
    TECH: 'Matériel, réparation, cyber',
    MV: 'Course, saut, initiative',
    BT: 'Aspect, impression, prestance',
    CON: 'Force, endurance, encaissement',
    SF: 'Stress, peur, douleur, torture',
    CH: 'Points de chance par partie'
  },
  POOL: 60, STAT_MIN: 2, STAT_MAX: 10,
  SKILL_BASE: 40,
  PA_START: 2, DEF_MAX_COUNT: 3, DEF_MAX_POINTS: 15,
  SACRIFICE_ADVISED: 5,

  /** Table de l'âge : [PC/an, total PC, niveau de compétence max] */
  AGE: {
    14: [4, 4, 4], 15: [4, 8, 4], 16: [3, 11, 5], 17: [3, 14, 5], 18: [3, 17, 6],
    19: [3, 20, 6], 20: [2, 22, 6], 21: [2, 24, 7], 22: [2, 26, 7], 23: [2, 28, 7],
    24: [1, 29, 7], 25: [1, 30, 8], 26: [1, 31, 8], 27: [1, 32, 8], 28: [1, 33, 8]
  },
  ageRow(age) {
    const a = clamp(Math.round(age || 18), 14, 90);
    if (a <= 28) return { an: RULES.AGE[a][0], tpc: RULES.AGE[a][1], max: RULES.AGE[a][2], extrapole: false };
    return { an: 1, tpc: 33 + (a - 28), max: 8, extrapole: true };
  },
  /** Points de compétence totaux : 40 + [INT+REF] + TPc de l'âge */
  skillPoints(ch) {
    const c = ch.caracs;
    return RULES.SKILL_BASE + (c.INT || 0) + (c.REF || 0) + RULES.ageRow(ch.age).tpc + (ch.pcBonus || 0);
  },
  /** Plafond de niveau à la création */
  skillCap(ch, nom) {
    if (noAcc(nom) === 'adrenaline') return 2;
    if (ch.regleStricte) return ch.specialite === nom ? 5 : 3;
    return RULES.ageRow(ch.age).max;
  },
  skillCoeff(nom) {
    const s = DB.skills.find(x => x.nom === nom);
    return s ? (s.coeff || 1) : 1;
  },
  /** Coût à la création : 1 point par niveau, × coefficient */
  skillCost(nom, niv) { return niv * RULES.skillCoeff(nom); },
  /** Coût en PC pour passer de `niv` à `niv+1` après la création */
  upCost(nom, niv) { return Math.max(1, niv) * 10 * RULES.skillCoeff(nom); },

  /** Modificateur de constitution (bandes de la p.11, qui lèvent le chevauchement de la p.12) */
  mc(con) {
    if (con >= 11) return 5;
    if (con >= 10) return 4;
    if (con >= 7) return 3;
    if (con >= 5) return 2;
    if (con >= 3) return 1;
    return 0;
  },
  mcLabel(con) {
    if (con >= 11) return 'Surhumaine';
    if (con >= 10) return 'Très forte';
    if (con >= 7) return 'Forte';
    if (con >= 5) return 'Moyenne';
    if (con >= 3) return 'Faible';
    return 'Très faible';
  },

  /** Points de caractéristiques alloués (60 − points sacrifiés pour de l'argent) */
  pool(ch) { return RULES.POOL - (ch.sacrifice || 0); },
  statSpent(ch) { return RULES.STATS.reduce((n, s) => n + (ch.caracs[s] || 0), 0); },

  /** Argent de départ : (INT + BT) × 1000, + 1000 par point de carac sacrifié */
  money(ch) { return ((ch.caracs.INT || 0) + (ch.caracs.BT || 0)) * 1000 + (ch.sacrifice || 0) * 1000; },

  /** Valeurs dérivées de la fiche */
  derived(ch) {
    const c = ch.caracs, mc = RULES.mc(c.CON || 0);
    const humMax = (c.EMP || 0) * 10;
    const humPerdue = RULES.humanityLost(ch);
    const empPerte = Math.floor(humPerdue / 10);
    const empAct = Math.max(0, (c.EMP || 0) - empPerte);
    const course = (c.MV || 0) * 5;
    return {
      mc, mcLabel: RULES.mcLabel(c.CON || 0),
      humMax, humPerdue, humRestante: Math.max(0, humMax - humPerdue), empPerte, empAct,
      sauvegarde: c.CON || 0,
      course, saut: Math.ceil(course / 3),
      porte: (c.CON || 0) * 5, deplace: (c.CON || 0) * 10,
      chance: c.CH || 0,
      seuilFracture: 4 + mc, seuilAmputation: 8 + mc,
      argent: RULES.money(ch),
      depense: RULES.spent(ch),
      reste: RULES.money(ch) - RULES.spent(ch),
      pcTotal: RULES.skillPoints(ch),
      pcDepense: RULES.skillSpent(ch),
      pcReste: RULES.skillPoints(ch) - RULES.skillSpent(ch),
      paTotal: RULES.PA_START + RULES.paGained(ch),
      paDepense: RULES.paSpent(ch),
      paReste: RULES.PA_START + RULES.paGained(ch) - RULES.paSpent(ch),
      nbEvenements: Math.max(0, (ch.age || 18) - 14 + 1)
    };
  },

  skillSpent(ch) { return (ch.competences || []).reduce((n, s) => n + RULES.skillCost(s.nom, s.niv), 0); },

  /** Toutes les lignes de cyber, pièces installées et options rattachées confondues */
  cyberFlat(ch) {
    const out = [];
    (ch.cyber || []).forEach(b => {
      out.push(b);
      (b.options || []).forEach(o => out.push(o));
    });
    return out;
  },
  /** Emplacements d'options consommés / disponibles sur une pièce */
  slotsUsed(rig) {
    return (rig.options || []).reduce((n, o) => n + (o.cout_slot === null || o.cout_slot === undefined ? 1 : Number(o.cout_slot)), 0);
  },
  slotsMax(rig) { return (rig.slots === null || rig.slots === undefined) ? null : Number(rig.slots); },
  slotsLeft(rig) {
    const m = RULES.slotsMax(rig);
    return m === null ? Infinity : m - RULES.slotsUsed(rig);
  },

  humanityLost(ch) {
    return Math.round(RULES.cyberFlat(ch).reduce((n, x) => n + (Number(x.humanite_moy) || 0) * (x.qte || 1), 0)
      + (ch.humaniteManuelle || 0));
  },
  spent(ch) {
    const s = a => (a || []).reduce((n, x) => n + (Number(x.prix) || 0) * (x.qte || 1), 0);
    return s(ch.inventaire) + s(RULES.cyberFlat(ch)) + (ch.depensesLibres || 0);
  },
  /** PA gagnés par les défauts (valeurs stockées négatives → gain positif) */
  paGained(ch) { return (ch.traits || []).filter(t => t.type === 'defaut').reduce((n, t) => n + Math.abs(t.cout), 0); },
  paSpent(ch) { return (ch.traits || []).filter(t => t.type === 'avantage').reduce((n, t) => n + Math.abs(t.cout), 0); },
  defectCount(ch) { return (ch.traits || []).filter(t => t.type === 'defaut').length; },
  defectPoints(ch) { return RULES.paGained(ch); },

  /** Contrôles de légalité de la création */
  audit(ch) {
    const dv = RULES.derived(ch), out = [];
    const spent = RULES.statSpent(ch), pool = RULES.pool(ch);
    if (spent !== pool) out.push({ k: 'caracs', bad: true, m: `Caractéristiques : ${spent} / ${pool} points alloués (${spent > pool ? 'dépassement de ' + (spent - pool) : 'reste ' + (pool - spent)}).` });
    RULES.STATS.forEach(s => {
      const v = ch.caracs[s];
      if (v < RULES.STAT_MIN || v > RULES.STAT_MAX) out.push({ k: 'caracs', bad: true, m: `${s} = ${v} : hors des bornes 2–10.` });
    });
    if ((ch.sacrifice || 0) > RULES.SACRIFICE_ADVISED) out.push({ k: 'caracs', bad: false, m: `${ch.sacrifice} points sacrifiés pour de l'argent : le livre conseille de ne pas dépasser 5.` });
    if (dv.pcReste < 0) out.push({ k: 'competences', bad: true, m: `Compétences : ${-dv.pcReste} points de trop.` });
    else if (dv.pcReste > 0) out.push({ k: 'competences', bad: false, m: `${dv.pcReste} point(s) de compétence non dépensés sur ${dv.pcTotal}. Rien ne l'interdit — l'exemple du livre en laisse 16 — mais tu peux encore les placer.` });
    (ch.competences || []).forEach(s => {
      const cap = RULES.skillCap(ch, s.nom);
      if (s.niv > cap) out.push({ k: 'competences', bad: true, m: `${s.nom} à ${s.niv} : le plafond est ${cap}.` });
    });
    if (ch.regleStricte && !ch.specialite && (ch.competences || []).length) out.push({ k: 'competences', bad: false, m: `Règle stricte active : désigne une compétence « spécialité » (la seule autorisée à 5).` });
    if (dv.paReste < 0) out.push({ k: 'traits', bad: true, m: `Avantages : ${-dv.paReste} PA de trop.` });
    if (RULES.defectCount(ch) > RULES.DEF_MAX_COUNT) out.push({ k: 'traits', bad: true, m: `${RULES.defectCount(ch)} défauts : le maximum est 3.` });
    if (RULES.defectPoints(ch) > RULES.DEF_MAX_POINTS) out.push({ k: 'traits', bad: true, m: `${RULES.defectPoints(ch)} points de défauts : le maximum est 15.` });
    if (dv.reste < 0) out.push({ k: 'achats', bad: true, m: `Budget dépassé de ${eb(-dv.reste)}.` });
    (ch.cyber || []).forEach(rig => {
      const m = RULES.slotsMax(rig);
      if (m !== null && RULES.slotsUsed(rig) > m)
        out.push({ k: 'achats', bad: true, m: `${rig.nom} : ${RULES.slotsUsed(rig)} emplacements d'options utilisés pour ${m} disponibles.` });
    });
    if (dv.empAct <= 0 && dv.humPerdue > 0) out.push({ k: 'achats', bad: true, m: `Empathie tombée à 0 : le personnage est un cyberpsychopathe, injouable en tant que PJ.` });
    else if (dv.empPerte > 0) out.push({ k: 'achats', bad: false, m: `${dv.humPerdue} points d'humanité perdus → EMP ${ch.caracs.EMP} ⇒ ${dv.empAct}. Pense aux compétences liées à l'EMP.` });
    const nbEv = (ch.evenements || []).length;
    if (nbEv < dv.nbEvenements) out.push({ k: 'evenements', bad: false, m: `${nbEv} / ${dv.nbEvenements} années d'événements tirées (une par année depuis 14 ans).` });
    return out;
  },

  /** Un personnage vierge */
  blank(over) {
    const c = {};
    RULES.STATS.forEach(s => c[s] = 5);
    return Object.assign({
      id: uid(), v: 1, cree: new Date().toISOString(),
      nom: '', joueur: '', concept: '', nature: '', attitude: '', age: 18,
      caracs: c, sacrifice: 0,
      competences: [], specialite: null, regleStricte: false,
      evenements: [], traits: [], inventaire: [], cyber: [], arts: [],
      humaniteManuelle: 0, depensesLibres: 0, pcBonus: 0,
      description: '', notes: '', journal: [],
      etape: 0, termine: false, quiz: null
    }, over || {});
  }
};

/* ---------- Tirages sur les tables d'événements de vie ----------
   Certaines tables du livre (4A, 5A, 6A) ne sont que des renvois :
   pas de plage de dés, mais une liste de tables à enchaîner.        */
function rollTable(id, ctx) {
  ctx = ctx || { depth: 0, steps: 0 };
  const t = DB.lifepath.tables[id];
  if (!t || ctx.depth > 10 || ctx.steps > 40) return [];
  const chain = nx => {
    const ids = Array.isArray(nx) ? nx : (nx ? [nx] : []);
    let acc = [];
    ids.forEach(nid => { acc = acc.concat(rollTable(nid, { depth: ctx.depth + 1, steps: ctx.steps + acc.length })); });
    return acc;
  };
  if (!(t.lignes || []).length) {
    const head = t.instruction ? [{ table: id, titre: t.titre, des: '—', jet: '—', texte: t.instruction }] : [];
    ctx.steps += head.length;
    return head.concat(chain(t.chaine));
  }
  const faces = /1D100|D100/i.test(t.des || '') ? 100 : 10;
  const r = d(faces);
  const line = t.lignes.find(l => r >= (l.min || 0) && r <= (l.max || 0)) || t.lignes[t.lignes.length - 1];
  if (!line) return [];
  ctx.steps++;
  const step = { table: id, titre: t.titre, des: t.des || `1D${faces}`, jet: r, texte: line.resultat };
  return [step].concat(chain(line.suite || line.chaine));
}
function rollLifeYear(annee) { return { annee, etapes: rollTable('1A') }; }

/* ============================================================
   STOCKAGE
   ============================================================ */
const STORE = {
  KEY: 'cpnd.v1',
  mem: null,
  /** Le profil connecté, s'il y en a un : ses données vivent dans leur propre
      tiroir « cpnd.v1:<profil> ». Sans compte, on écrit dans le tiroir commun. */
  profil: null,
  cle() { return this.profil ? this.KEY + ':' + this.profil : this.KEY; },
  /** À la connexion comme à la déconnexion, on repart du tiroir voulu. */
  changerProfil(id) { this.profil = id || null; this.mem = null; this.warned = 0; },
  _read() {
    if (this.mem) return this.mem;
    let raw = null;
    try { raw = localStorage.getItem(this.cle()); } catch (e) { }
    try { this.mem = raw ? JSON.parse(raw) : { chars: [], current: null, prefs: {} }; }
    catch (e) { this.mem = { chars: [], current: null, prefs: {} }; }
    if (!Array.isArray(this.mem.chars)) this.mem.chars = [];
    return this.mem;
  },
  _write() {
    try { localStorage.setItem(this.cle(), JSON.stringify(this.mem)); return true; }
    catch (e) {
      // Mémoire pleine : on le dit à chaque fois, puisque rien n'est enregistré.
      if (/quota|exceed/i.test(String((e && e.name) + ' ' + (e && e.message)))) {
        toast("La mémoire du navigateur est pleine : rien n’a été enregistré. Exporte tes "
          + "personnages, puis supprime ceux dont tu n’as plus besoin.", 'no');
        return false;
      }
      STORE.warned || toast("Sauvegarde locale indisponible ici : pense à exporter en JSON.", 'no');
      STORE.warned = 1;
      return false;
    }
  },
  all() { return this._read().chars; },
  get(id) { return this.all().find(c => c.id === id) || null; },
  current() { const s = this._read(); return s.current ? this.get(s.current) : null; },
  setCurrent(id) { this._read().current = id; this._write(); },
  save(ch) {
    const s = this._read(), i = s.chars.findIndex(c => c.id === ch.id);
    ch.maj = new Date().toISOString();
    if (i < 0) s.chars.unshift(ch); else s.chars[i] = ch;
    s.current = ch.id; this._write(); return ch;
  },
  remove(id) {
    const s = this._read();
    s.chars = s.chars.filter(c => c.id !== id);
    if (s.current === id) s.current = s.chars[0] ? s.chars[0].id : null;
    this._write();
  },
  prefs() { return this._read().prefs || (this._read().prefs = {}); },
  setPref(k, v) { this.prefs()[k] = v; this._write(); },

  exportAll() {
    const blob = new Blob([JSON.stringify({ app: 'cyberpunk-new-dawn', v: 1, date: new Date().toISOString(), chars: this.all() }, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `cpnd-persos-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.appendChild(a); a.click(); a.remove();
  },
  exportOne(ch) {
    const blob = new Blob([JSON.stringify({ app: 'cyberpunk-new-dawn', v: 1, chars: [ch] }, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `${(ch.nom || 'perso').replace(/[^\w\-]+/g, '_')}.json` });
    document.body.appendChild(a); a.click(); a.remove();
  },
  importFile() {
    const inp = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const o = JSON.parse(fr.result);
          const list = Array.isArray(o) ? o : (o.chars || [o]);
          let n = 0;
          list.forEach(c => {
            if (!c || !c.caracs) return;
            const ch = Object.assign(RULES.blank(), c);
            if (STORE.get(ch.id)) ch.id = uid();
            STORE.save(ch); n++;
          });
          toast(n ? `${n} personnage(s) importé(s).` : "Aucun personnage valide dans ce fichier.", n ? 'ok' : 'no');
          route();
        } catch (e) { toast("Fichier illisible.", 'no'); }
      };
      fr.readAsText(f);
    };
    document.body.appendChild(inp); inp.click(); setTimeout(() => inp.remove(), 1000);
  }
};

/* ============================================================
   ROUTEUR
   ============================================================ */
const VIEWS = {};
/** Les sous-sections : questionnaire, création et tirage forment la section Personnage ;
    feuille et progression forment la section Fiche. Chaque fichier de js/ pose sa vue ici,
    et core.js fabrique la section qui les regroupe. */
const SOUS = {};
const NAV = [
  { r: 'accueil', ic: '◈', t: 'Accueil', s: 'Accueil' },
  { r: 'personnage', ic: '⬢', t: 'Personnage', s: 'Perso' },
  { r: 'fiche', ic: '▤', t: 'Fiche', s: 'Fiche' },
  { r: 'univers', ic: '◎', t: 'Univers', s: 'Monde' },
  { r: 'net', ic: '⌗', t: 'Carte du Net', s: 'Net' },
  { r: 'codex', ic: '❑', t: 'Codex', s: 'Codex' },
  { r: 'compte', ic: '◍', t: 'Compte', s: 'Compte' }
];
/** Le fichier qui porte chaque section du site */
const PAGES = {
  accueil: 'index.html', personnage: 'personnage.html', fiche: 'fiche.html',
  univers: 'univers.html', net: 'carte-net.html', codex: 'codex.html',
  compte: 'compte.html'
};
/** Les onglets de chaque section à plusieurs volets */
const ONGLETS = {
  personnage: [
    { id: 'creation', t: 'Création assistée', c: 'Création', d: 'Les neuf étapes du livre' },
    { id: 'quiz', t: 'Questionnaire', c: 'Quiz', d: 'Trouver qui jouer' },
    { id: 'aleatoire', t: 'Aléatoire', c: 'Hasard', d: 'Tirer un personnage complet' }
  ],
  fiche: [
    { id: 'resume', t: 'Résumé de jeu', c: 'Résumé', d: 'L\'essentiel, lisible au téléphone' },
    { id: 'feuille', t: 'Feuille', c: 'Feuille', d: 'Remplir et imprimer' },
    { id: 'progression', t: 'Progression', c: 'Progrès', d: 'Points, âge, argent, journal' }
  ]
};
/** Anciennes routes, gardées pour que tous les renvois du site continuent de marcher */
const ALIAS = {
  quiz: 'personnage/quiz', creation: 'personnage/creation', aleatoire: 'personnage/aleatoire',
  progression: 'fiche/progression', feuille: 'fiche/feuille'
};
function resoudre(r) {
  const seg = String(r).split('/');
  const a = ALIAS[seg[0]];
  return a ? a + (seg.length > 1 ? '/' + seg.slice(1).join('/') : '') : String(r);
}
/** Le site existe en deux formes : un vrai site (une page par section) et un fichier
    unique hors ligne, où la navigation se fait par le fragment d'adresse. */
const MONO = !!(document.body && document.body.dataset.mono === '1');
/** Vrai sur un écran de téléphone : quelques vues s'y présentent autrement. */
const AU_POUCE = typeof matchMedia === 'function' && matchMedia('(max-width:720px)').matches;
/** La section affichée par la page courante, déclarée par <body data-page="…"> */
const PAGE = MONO ? null : ((document.body && document.body.dataset.page) || 'accueil');

/** L'adresse d'une route : « codex/armures » → « codex.html#armures » */
function lien(r) {
  r = resoudre(r);
  if (MONO) return '#/' + r;
  const seg = String(r).split('/');
  const f = PAGES[seg[0]] || 'index.html';
  return f + (seg.length > 1 ? '#' + seg.slice(1).join('/') : '');
}
/** Aller à une route : on reste dans la page si c'est la même section, sinon on change de page. */
function go(r) {
  r = resoudre(r);
  if (MONO) {
    if (location.hash === '#/' + r) route(); else location.hash = '/' + r;
    return;
  }
  const seg = String(r).split('/');
  if (seg[0] !== PAGE) { location.href = lien(r); return; }
  const frag = seg.slice(1).join('/');
  const vise = frag ? '#' + frag : '';
  if (vise === location.hash) route();          // même fragment : pas d'événement, on redessine
  else if (frag) location.hash = frag;          // hashchange → route()
  else { history.replaceState(null, '', location.pathname + location.search); route(); }
}
/* ---------- Sections à onglets ----------
   « Personnage » réunit le questionnaire, la création et le tirage : c'est le même
   travail en trois entrées. « Fiche » réunit la feuille et la progression, qui portent
   sur le même personnage. La barre d'onglets ci-dessous est leur sommaire. */
function barreOnglets(cle, actif) {
  return h('div.onglets.no-print', ...ONGLETS[cle].map(o =>
    h('a' + (o.id === actif ? '.on' : ''), {
      href: lien(cle + '/' + o.id),
      onclick: e => { e.preventDefault(); go(cle + '/' + o.id); }
    }, h('b', h('span.long', o.t), h('span.court', o.c || o.t)), h('span', o.d))));
}
function sectionOnglets(cle, defaut) {
  return function (args) {
    const dispo = ONGLETS[cle].map(o => o.id);
    const sous = (args && args[0] && dispo.indexOf(args[0]) >= 0) ? args[0] : defaut;
    const wrap = h('div');
    wrap.appendChild(barreOnglets(cle, sous));
    const titre = $('#topTitle'), onglet = ONGLETS[cle].find(o => o.id === sous);
    if (titre && onglet) titre.textContent = (NAV.find(n => n.r === cle) || {}).t + ' · '
  + (AU_POUCE ? (onglet.c || onglet.t) : onglet.t);
    const v = SOUS[sous];
    wrap.appendChild((v && v((args || []).slice(1))) || h('div'));
    return wrap;
  };
}
VIEWS.personnage = sectionOnglets('personnage', 'creation');
VIEWS.fiche = sectionOnglets('fiche', AU_POUCE ? 'resume' : 'feuille');

function currentRoute() {
  const frag = (location.hash || '').replace(/^#\/?/, '');
  if (MONO) {
    const seg = frag.split('/');
    return { r: seg[0] || 'accueil', a: seg.slice(1) };
  }
  return { r: PAGE, a: frag ? frag.split('/') : [] };
}
/** Rafraîchit le bandeau du haut et le pied de page, sans redessiner la vue.
    À utiliser pendant la frappe : redessiner ferait perdre le curseur. */
function majEntete() {
  const ch = STORE.current(), r = currentRoute().r;
  const who = $('#topWho');
  if (who) {
    clear(who);
    if (ch) who.appendChild(h('span', h('b', ch.nom || 'Sans nom'), ' · ',
      (ch.concept || 'sans concept'), ' · ', ch.age + ' ans'));
  }
  const fl = $('#footLabel');
  if (fl) fl.textContent = ch && r !== 'codex' && r !== 'accueil'
    ? (ch.nom || 'Sans nom') : 'Cyberpunk : New Dawn';
}

/* ---------- Où se trouve la page après un redessin ----------
   La vue entière est reconstruite à chaque changement de route, mais aussi à chaque
   clic qui modifie son contenu : cocher une compétence, poser une case sur la carte
   du Net, changer un filtre, supprimer un personnage. Remonter en haut à chacun de
   ces clics rend le site pénible dès qu'une page est longue.
   On ne remonte donc qu'en changeant vraiment de route. Sinon on repose la page
   exactement où elle était. */
let ROUTE_AFFICHEE = null;

function hauteurDefilement() {
  return window.pageYOffset
    || (document.documentElement && document.documentElement.scrollTop)
    || (document.body && document.body.scrollTop) || 0;
}

/** Redessine la vue courante.
    @param forcerHaut  vrai pour remonter en haut même sans changer de route :
                       à réserver aux endroits qui changent vraiment de page
                       (la question suivante du questionnaire, par exemple).
                       Attention : route() sert aussi d'écouteur d'événement,
                       d'où le test strict — un objet Event ne force rien. */
function route(forcerHaut) {
  const { r, a } = currentRoute();
  const v = VIEWS[r] || VIEWS.accueil;
  const host = $('#view');
  if (!host) return;
  const cle = r + '/' + a.join('/');
  const surPlace = forcerHaut !== true && cle === ROUTE_AFFICHEE;
  const y = surPlace ? hauteurDefilement() : 0;
  ROUTE_AFFICHEE = cle;
  clear(host);
  $('#topTitle').textContent = (NAV.find(n => n.r === r) || {}).t || 'Accueil';
  try { majEntete(); } catch (e) { console.error(e); }
  $$('#rail a').forEach(el => el.classList.toggle('on', el.dataset.r === r));
  let contenu;
  try { contenu = v(a) || h('div'); }
  catch (e) { console.error(e); contenu = panneauPanne(e, r, a); }
  host.appendChild(contenu);
  const net = 'instant' in window ? 'instant' : 'auto';
  window.scrollTo({ top: y, behavior: net });
  /* Les images et les polices finissent de se charger après coup et changent la
     hauteur de la page : on repose la page une seconde fois à l'image suivante. */
  if (surPlace && y && typeof requestAnimationFrame === 'function')
    requestAnimationFrame(() => { if (hauteurDefilement() !== y) window.scrollTo({ top: y, behavior: net }); });
}

/* ---------- Filet de sécurité ----------
   Un personnage enregistré peut contenir une donnée que le code n'attend pas
   (fichier importé d'une ancienne version, enregistrement interrompu…). Sans filet,
   la page resterait vide et sans explication, et comme la donnée est enregistrée,
   elle le resterait à chaque visite. On affiche donc l'erreur et, surtout, de quoi
   s'en sortir sans passer par la console du navigateur. */

/** Redessine la vue en isolant chaque personnage, pour repérer celui qui fait planter.
    Aucune écriture pendant le test : la sauvegarde est neutralisée le temps de l'essai. */
function personnagesFautifs(r, a) {
  const v = VIEWS[r] || VIEWS.accueil;
  const s = STORE._read();
  const tous = s.chars.slice(), courant = s.current, ecrire = STORE._write;
  const fautifs = [];
  STORE._write = () => true;
  try {
    tous.forEach(c => {
      s.chars = [c]; s.current = c && c.id;
      try { v(a); } catch (e) { fautifs.push({ ch: c, err: e }); }
    });
  } catch (e) { /* on renvoie ce qu'on a */ }
  finally { s.chars = tous; s.current = courant; STORE._write = ecrire; }
  return fautifs;
}

function panneauPanne(err, r, a) {
  let fautifs = [];
  try { fautifs = personnagesFautifs(r, a); } catch (e) { }
  const nomDe = c => (c && c.nom) || 'Sans nom';
  const detail = String((err && err.message) || err) +
    ((err && err.stack) ? ' — ' + String(err.stack).split('\n')[1].trim() : '');

  const ecarter = c => {
    try { STORE.exportOne(c); } catch (e) { }
    STORE.remove(c.id);
    toast(`« ${nomDe(c)} » a été écarté ; son fichier JSON vient d'être téléchargé.`, 'ok');
    route();
  };

  const p = h('div.panel.rise',
    h('div.tag.a', 'Affichage interrompu'),
    h('h3', { style: { marginTop: '10px' } }, 'Cette page n’a pas pu s’afficher'),
    h('p', { style: { color: 'var(--txt-2)' } },
      fautifs.length
        ? "Un personnage enregistré contient une donnée que le code n’attend pas. Le reste du site fonctionne : il suffit de mettre ce personnage de côté."
        : "Le site a rencontré une erreur en construisant cette page. Tes personnages sont intacts — commence par les exporter, par précaution."),
    h('p.mono', { style: { fontSize: '12px', color: 'var(--txt-2)', wordBreak: 'break-word' } }, detail));

  if (fautifs.length) {
    p.appendChild(h('div.row.wrap', { style: { marginTop: '12px' } },
      ...fautifs.map(f => h('span.chip.m', nomDe(f.ch)))));
  }

  const boutons = h('div.row.wrap', { style: { marginTop: '14px' } },
    h('button.btn.p', { onclick: () => STORE.exportAll() }, 'Tout exporter'),
    ...fautifs.map(f => h('button.btn.d', { onclick: () => ecarter(f.ch) },
      `Écarter « ${nomDe(f.ch)} »`)),
    h('button.btn.g', { onclick: () => route() }, 'Réessayer'),
    h('a.btn.g', { href: lien('accueil') }, 'Accueil'));
  p.appendChild(boutons);

  p.appendChild(h('p.muted', { style: { marginBottom: 0, marginTop: '12px' } },
    "« Écarter » télécharge le personnage en JSON avant de le retirer d’ici : rien n’est perdu, "
    + "et tu peux me le renvoyer pour que la cause soit corrigée. En dernier recours, ",
    h('a', {
      href: 'javascript:void 0',
      onclick: () => confirmer('Tout effacer',
        "Effacer tous les personnages enregistrés dans ce navigateur ? À ne faire qu’après un export.",
        () => { try { localStorage.removeItem(STORE.cle()); } catch (e) { } STORE.mem = null; route(); })
    }, 'tout effacer'), '.'));
  return p;
}
window.addEventListener('hashchange', route);

/* ---------- Fragments partagés ---------- */
function sectionTitle(k, title, desc) {
  return h('div.sect', h('div.k', k), h('h2', title), desc ? h('p', desc) : null);
}
/** Intercalaire noir, repris des pages de chapitre du livre */
function chapDiv(num, titre, sous) {
  return h('div.chapdiv',
    h('div.cw', 'Chapitre'),
    h('div.cb',
      h('div.cn', '- ' + num + ' -'),
      h('div.ct', titre),
      sous ? h('div.cs', sous) : null));
}
function meter(pct, kind) {
  return h('div.meter' + (kind ? '.' + kind : ''), h('i', { style: { width: clamp(pct, 0, 100) + '%' } }));
}
function needChar(msg) {
  return h('div.panel.rise',
    h('div.tag.a', 'Aucun personnage actif'),
    h('p', { style: { color: 'var(--txt-2)' } }, msg || "Crée un personnage ou sélectionnes-en un dans le roster de l'accueil."),
    h('div.row.wrap',
      h('button.btn.p', { onclick: () => { STORE.save(RULES.blank()); go('creation'); } }, 'Nouveau personnage'),
      h('button.btn.g', { onclick: () => go('quiz') }, 'Passer le questionnaire'),
      h('button.btn.g', { onclick: () => go('accueil') }, 'Voir le roster'))
  );
}
/** Tableau générique { colonnes:[], lignes:[[]] } */
function dataTable(cols, rows, numericFrom) {
  return h('div.dt-wrap', h('table.dt',
    h('thead', h('tr', ...cols.map(c => h('th', c)))),
    h('tbody', ...rows.map(r => h('tr', ...r.map((c, i) =>
      h('td' + (numericFrom !== undefined && i >= numericFrom ? '.n' : ''), { html: md(String(c === null || c === undefined ? '—' : c)).replace(/^<p>|<\/p>$/g, '') })))))
  ));
}


/* ==================== quiz.js ==================== */
/* ============================================================
   QUESTIONNAIRE D'ORIENTATION
   Objectif : sortir un CONCEPT jouable et une construction chiffrée.
   3 blocs : 10 situations de jeu concrètes, une grille de domaines,
   5 réglages pratiques. ~5 minutes.
   ============================================================ */
'use strict';

const AXES = {
  COMBAT: 'Combat',
  NET: 'Réseau & électronique',
  TECH: 'Technique & fabrication',
  SOIN: 'Médecine',
  SOCIAL: 'Relations & influence',
  RUE: 'Rue & infiltration',
  CORPO: 'Institution & argent',
  SCENE: 'Scène & médias',
  MOBIL: 'Conduite & pilotage'
};

/* ---------- BLOC A : 10 situations de jeu ---------- */
const SITUATIONS = [
  {
    q: "Le groupe doit entrer dans un entrepôt gardé. Concrètement, tu fais quoi ?",
    hint: "Réponds par ce que ton personnage ferait à la table, pas par ce qui serait le plus malin.",
    o: [
      { t: "J'enfonce la porte et je tire", d: "Entrée directe, on gère la suite après.", w: { COMBAT: 3 } },
      { t: "Je coupe les caméras et l'alarme", d: "Sécurité électronique, puis tout le monde entre tranquillement.", w: { NET: 2, TECH: 2 } },
      { t: "Je passe seul par la ventilation", d: "Discrétion, repérage, j'ouvre de l'intérieur.", w: { RUE: 3 } },
      { t: "J'arrive en camion avec un faux bon de livraison", d: "Le gardien nous ouvre lui-même.", w: { SOCIAL: 2, MOBIL: 1, CORPO: 1 } }
    ]
  },
  {
    q: "Une fusillade éclate à dix mètres. Ton premier geste ?",
    o: [
      { t: "Je dégaine et je tire le premier", w: { COMBAT: 3 } },
      { t: "Je me mets à couvert et je couvre les autres", w: { COMBAT: 2, SOIN: 1 } },
      { t: "Je fonce au contact", w: { COMBAT: 2, SCENE: 1 } },
      { t: "Je recule et je prépare l'extraction", d: "Moteur qui tourne, portière ouverte.", w: { MOBIL: 3 } }
    ]
  },
  {
    q: "Il vous faut le plan d'un immeuble corpo. Tu t'en occupes comment ?",
    o: [
      { t: "Je le sors du réseau", w: { NET: 3 } },
      { t: "Je l'achète à un contact", w: { RUE: 3 } },
      { t: "Je vais le photographier sur place", d: "Repérage physique, deux jours de planque.", w: { RUE: 2, MOBIL: 1 } },
      { t: "Je le fais donner par quelqu'un qui l'a", d: "Un architecte, un stagiaire, un employé bavard.", w: { SOCIAL: 3 } }
    ]
  },
  {
    q: "Un coéquipier prend une balle dans le torse, en pleine mission.",
    o: [
      { t: "Je le stabilise moi-même", d: "Compétence Medtech, sur place, tout de suite.", w: { SOIN: 3 } },
      { t: "Je le porte pendant que les autres couvrent", w: { COMBAT: 1, SOIN: 1 } },
      { t: "J'appelle Trauma Team et je paye", w: { CORPO: 2, SOCIAL: 1 } },
      { t: "On termine d'abord, il tiendra", w: { COMBAT: 2, RUE: 1 } }
    ]
  },
  {
    q: "L'équipe a 5 000 €$ à dépenser. Tu votes pour quoi ?",
    o: [
      { t: "Des armes et des munitions", w: { COMBAT: 3 } },
      { t: "Du matériel électronique et de surveillance", w: { NET: 2, TECH: 1 } },
      { t: "De la cybernétique", w: { TECH: 1, COMBAT: 1, NET: 1 }, cy: 3 },
      { t: "Un véhicule correct", w: { MOBIL: 3 } }
    ]
  },
  {
    q: "Une porte verrouillée électroniquement, personne pour t'aider.",
    o: [
      { t: "Je pirate le lecteur", w: { NET: 3 } },
      { t: "Je démonte le mécanisme", d: "Crocheter, Électronique, tournevis.", w: { TECH: 3 } },
      { t: "Je la fais sauter", w: { COMBAT: 2, TECH: 1 } },
      { t: "Je vole un badge à quelqu'un", w: { RUE: 2, SOCIAL: 1 } }
    ]
  },
  {
    q: "Une négociation tourne mal. L'autre se lève et hausse le ton.",
    o: [
      { t: "Je hausse le ton plus fort", d: "Intimidation.", w: { COMBAT: 1, SOCIAL: 1, RUE: 1 } },
      { t: "Je désamorce et je recadre", d: "Éloquence, Baratin & Persuasion.", w: { SOCIAL: 3 } },
      { t: "Je pose mon arme sur la table", w: { COMBAT: 3 } },
      { t: "Je note tout et je m'en servirai plus tard", w: { CORPO: 2, NET: 1, SCENE: 1 } }
    ]
  },
  {
    q: "Entre deux contrats, ton personnage passe son temps à…",
    o: [
      { t: "Entretenir et modifier son matériel", w: { TECH: 3 } },
      { t: "Traîner là où on parle", d: "Bars, marchés, arrière-salles : les infos circulent.", w: { RUE: 3 } },
      { t: "Surveiller le réseau", w: { NET: 3 } },
      { t: "S'entraîner", d: "Salle, stand de tir, tatami.", w: { COMBAT: 3 } }
    ]
  },
  {
    q: "Sur ta fiche, tu veux voir en priorité…",
    hint: "Ça détermine si l'application te propose un personnage pointu ou polyvalent.",
    o: [
      { t: "Un très gros score de combat", w: { COMBAT: 3 } },
      { t: "Un très gros score technique ou informatique", w: { TECH: 2, NET: 2 } },
      { t: "Un très gros score social", w: { SOCIAL: 2, SCENE: 1, CORPO: 1 } },
      { t: "Des scores corrects partout", d: "Utile dans toutes les scènes, dominant dans aucune.", w: {} }
    ]
  },
  {
    q: "Ton MJ demande : « qu'est-ce que ton perso sait faire que personne d'autre du groupe ne sait faire ? »",
    hint: "C'est la question qui définit vraiment ta place à la table.",
    o: [
      { t: "Tuer, proprement et sans hésiter", w: { COMBAT: 3 } },
      { t: "Entrer dans n'importe quel système", w: { NET: 3 } },
      { t: "Réparer ou fabriquer n'importe quoi", w: { TECH: 3 } },
      { t: "Obtenir n'importe quoi de n'importe qui", w: { SOCIAL: 2, RUE: 2 } },
      { t: "Ramener quelqu'un que la médecine légale attendait", w: { SOIN: 3 } },
      { t: "Conduire ou piloter n'importe quoi, n'importe où", w: { MOBIL: 3 } }
    ]
  }
];

/* ---------- BLOC B : grille de domaines ---------- */
const DOMAINES = [
  { n: "Armes à feu", d: "Pistolets, fusils, armes automatiques.", w: { COMBAT: 3 } },
  { n: "Corps à corps", d: "Bagarre, mêlée, arts martiaux.", w: { COMBAT: 2, SCENE: 1 } },
  { n: "Réseau & intrusion", d: "Interface, piratage, data-havens.", w: { NET: 3 } },
  { n: "Électronique & sécurité", d: "Alarmes, caméras, systèmes de sécurité.", w: { NET: 2, TECH: 2 } },
  { n: "Mécanique & fabrication", d: "Réparer, modifier, bricoler, cyber-tech.", w: { TECH: 3 } },
  { n: "Médecine & biologie", d: "Medtech, diagnostic, pharmacologie.", w: { SOIN: 3 } },
  { n: "Négociation & séduction", d: "Convaincre, mentir, charmer.", w: { SOCIAL: 3 } },
  { n: "Commandement & parole", d: "Diriger, haranguer, imposer.", w: { SOCIAL: 2, SCENE: 1 } },
  { n: "Contacts & marché noir", d: "Connaissance de la rue, réseau d'indics.", w: { RUE: 3 } },
  { n: "Discrétion & filature", d: "Se cacher, suivre, ne pas exister.", w: { RUE: 2, NET: 1 } },
  { n: "Conduite & pilotage", d: "Voitures, motos, AV, engins lourds.", w: { MOBIL: 3 } },
  { n: "Argent & institutions", d: "Gestion, investissement, étiquette corpo.", w: { CORPO: 3 } },
  { n: "Scène & médias", d: "Musique, performance, interview, image.", w: { SCENE: 3 } }
];
const NOTES = ['Non', 'Un peu', 'Beaucoup', 'À fond'];

/* ---------- BLOC C : réglages ---------- */
const REGLAGES = [
  {
    id: 'age', q: "Quel âge a ton personnage ?",
    hint: "L'âge donne les points de compétence supplémentaires et le niveau maximum autorisé à la création.",
    o: [{ t: '16 ans', d: '+11 PC, niveau max 5.', v: 16 }, { t: '18 ans', d: '+17 PC, niveau max 6. Le standard.', v: 18 },
    { t: '22 ans', d: '+26 PC, niveau max 7.', v: 22 }, { t: '28 ans', d: '+33 PC, niveau max 8. Le sommet avant le déclin.', v: 28 }]
  },
  {
    id: 'cyber', q: "Combien de cybernétique ?",
    hint: "Chaque tranche de 10 points d'humanité perdue coûte 1 point d'Empathie.",
    o: [{ t: 'Aucune ou presque', d: "Je garde mon EMP intacte.", v: 0 }, { t: 'Le strict utile', d: "Deux ou trois pièces bien choisies.", v: 1 },
    { t: "Autant qu'il en faut", d: "L'efficacité prime.", v: 2 }, { t: 'Du chrome partout', d: "Je vise la limite, quitte à flirter avec la cyberpsychose.", v: 3 }]
  },
  {
    id: 'spec', q: "Pointu ou polyvalent ?",
    hint: "Détermine la forme de la répartition de compétences proposée.",
    o: [{ t: 'Très pointu', d: "Deux ou trois compétences très hautes, le reste au minimum.", v: 'tres' },
    { t: 'Spécialisé', d: "Un domaine dominant et de quoi survivre ailleurs.", v: 'normal' },
    { t: 'Polyvalent', d: "Beaucoup de compétences moyennes, aucune vedette.", v: 'poly' }]
  },
  {
    id: 'evite', q: "Ce que tu ne veux surtout pas faire en partie",
    hint: "L'application évitera de te pousser vers ce type de personnage.",
    o: [{ t: 'Rien, je prends tout', v: null }, { t: 'Les longues scènes techniques', d: "Piratage, réparation, procédures.", v: 'tech' },
    { t: 'Les scènes sociales', d: "Négociations, mondanités, intrigues.", v: 'social' }, { t: 'Les fusillades', d: "Je préfère éviter le combat direct.", v: 'combat' }]
  },
  {
    id: 'place', q: "Ta place dans le groupe",
    o: [{ t: 'En première ligne', d: "Je prends les coups.", v: 'front', w: { COMBAT: 2 } },
    { t: 'En soutien', d: "Je fais fonctionner les autres.", v: 'appui', w: { SOIN: 1, TECH: 1, MOBIL: 1 } },
    { t: 'En électron libre', d: "Je pars de mon côté et je reviens avec le résultat.", v: 'libre', w: { RUE: 2, NET: 1 } },
    { t: 'À la tête', d: "Je parle, je décide, je négocie.", v: 'chef', w: { SOCIAL: 2, CORPO: 1 } }]
  }
];

const AVERSION = { tech: { NET: -4, TECH: -4 }, social: { SOCIAL: -4, CORPO: -3, SCENE: -3 }, combat: { COMBAT: -5 } };

/* ============================================================
   ARCHÉTYPES
   ============================================================ */
const ARCHETYPES = [
  {
    id: 'solo', nom: 'Solo', tag: 'Muscle, arme, contrat',
    vec: { COMBAT: 5, RUE: 2, MOBIL: 1, TECH: 1 },
    desc: "Un professionnel de la violence : garde du corps, tueur, soldat sous contrat. Ce qui te définit, c'est de survivre à un échange de tirs et de faire en sorte que l'autre n'y survive pas.",
    caracs: { REF: 9, CON: 8, MV: 7, INT: 6, TECH: 5, SF: 8, EMP: 5, BT: 5, CH: 7 },
    skills: [['ARMES AUTOMATIQUES', 6], ['ESQUIVE', 5], ['PISTOLET', 5], ['PERCEPTION', 4], ['MÊLÉE', 4], ['ADRÉNALINE', 2], ['ARMURIER', 4], ['ENDURANCE', 4], ['INTIMIDATION', 3], ['CONNAISSANCE DE LA RUE', 3], ['ATHLETISME', 3], ['FORCE', 3], ['DISCRETION', 3], ['ARMES LOURDE', 3], ['CONDUIRE AUTOMOBILE', 2], ['MEDTECH', 2], ['SE CACHER / SEMER', 2]],
    av: ['REFLEXE DE COMBAT', 'TIREUR D’ELITE', 'RÉSISTANT A LA DOULEUR', 'RAPIDE', 'SENS DU DANGER'],
    df: ['ENNEMI', 'VENDETTA', 'MAUVAIS CARACTERE', 'CASIER JUDICIERE'],
    gear: "Une armure lourde ou sous-dermique, une arme longue automatique, un pistolet de secours, des munitions en quantité, et les permis correspondants.",
    cyber: "Réflexes implantés, optique avec compteur de munitions, prise de données pour armes intelligentes. C'est le profil qui consomme le plus d'humanité.",
    split: { cyber: 45, armes: 30, armure: 20, divers: 5 },
    metiers: ["Garde du corps freelance", "Videur d'un club de Night City", "Nettoyeur sous contrat corpo", "Ancien soldat des guerres corporatistes",
      "Escorteur de convois", "Combattant de cages reconverti", "Chasseur de primes", "Chef de sécurité déchu", "Exécuteur pour un gang"]
  },
  {
    id: 'netrunner', nom: 'Netrunner', tag: 'Interface, intrusion, données',
    vec: { NET: 5, TECH: 2, RUE: 1 },
    desc: "Tu vis à moitié ailleurs. New Dawn a supprimé la capacité spéciale : Interface est une compétence d'Intelligence que tout le monde peut apprendre. Ce qui te distingue, c'est le niveau que tu y as mis et le matériel branché derrière ton crâne.",
    caracs: { INT: 9, TECH: 8, REF: 6, EMP: 6, MV: 5, BT: 5, CON: 5, SF: 7, CH: 9 },
    skills: [['INTERFACE', 7], ['ELECTRONIQUE', 5], ['SECURITE ELECTRONIQUE', 5], ['EDUCATION', 4], ['PERCEPTION', 4], ['CYBER-TECH', 3], ['BIBLIOTHEQUE', 3], ['MATHEMATIQUES', 3], ['CONNAISSANCE DE LA RUE', 3], ['DISCRETION', 3], ['EXPERT', 3], ['ADRÉNALINE', 2], ['CONTREFACONS', 2], ['PISTOLET', 2], ['ESQUIVE', 2], ['BARATIN & PERSUASION', 2]],
    av: ['RÉFLEXE D’INTERFACE', 'DON POUR L’INFORMATIQUE', 'MÉMOIRE EIDETIQUE', 'CALCULATEUR PRODIGE', 'CYBER-AFFINITE'],
    df: ['PARANOÏA', 'DISTANT', 'DEPENDANCE', 'DETTE D’ARGENT'],
    gear: "Un poste de travail, du matériel de communication et de surveillance, une arme discrète, un logement où personne ne frappe à la porte.",
    cyber: "Prise neurale, neuromat, support de puces, liaison cybercom. Le neuromatériel est ton cœur de métier.",
    split: { cyber: 55, armes: 10, armure: 10, divers: 25 },
    metiers: ["Netrunner indépendant", "Analyste sécurité grillé par son employeur", "Pirate de data-havens", "Spécialiste de l'effacement de dossiers",
      "Cracker de systèmes bancaires", "Consultant en intrusion « légale »", "Archiviste clandestin", "Voleur d'identités"]
  },
  {
    id: 'techie', nom: 'Techie', tag: 'Réparer, modifier, fabriquer',
    vec: { TECH: 5, NET: 2, RUE: 1 },
    desc: "Tu es celui qui remet tout en marche : entretien, modification, fabrication, bricolage de génie à trois heures du matin. Dans une équipe, ton absence se remarque plus vite que celle du tireur.",
    caracs: { TECH: 10, INT: 9, REF: 6, CON: 6, SF: 6, EMP: 5, MV: 5, BT: 4, CH: 9 },
    skills: [['CYBER-TECH', 6], ['ELECTRONIQUE', 6], ['ARMURIER', 4], ['SECURITE ELECTRONIQUE', 4], ['CROCHETER', 4], ['EXPERT', 4], ['PERCEPTION', 3], ['EXPLOSIF', 3], ['GYRO-TECH', 3], ['CONNAISSANCE DE LA RUE', 3], ['INTERFACE', 3], ['MATHEMATIQUES', 3], ['ADRÉNALINE', 2], ['AV-TECH', 2], ['PISTOLET', 2], ['CONDUIRE AUTOMOBILE', 2]],
    av: ['APTITUDE TECHNIQUE', 'CYBER-AFFINITE', 'DOUÉ', 'CONNAISSEUR', 'SENS AIGUISE'],
    df: ['COMPULSION', 'DETTE D’ARGENT', 'MALADROIT', 'SIGNATURE'],
    gear: "Un atelier complet, des outils électroniques, du matériel de sécurité, un véhicule utilitaire. L'équipement compte plus que les armes.",
    cyber: "Main à outils intégrés, optique de précision, liaison technique. Le cyber augmente directement ce que tu sais faire.",
    split: { cyber: 35, armes: 10, armure: 10, divers: 45 },
    metiers: ["Mécano de gang devenu indispensable", "Ripperdoc-bricoleur de matériel volé", "Armurier clandestin", "Réparateur de cyberware d'occasion",
      "Ancien technicien d'usine licencié", "Fabricant de faux papiers et d'électronique", "Démonteur d'épaves", "Ingénieur corpo passé au noir"]
  },
  {
    id: 'medtech', nom: 'Medtech', tag: 'Recoudre, diagnostiquer, ramener',
    vec: { SOIN: 5, TECH: 2, SOCIAL: 1 },
    desc: "Medtech est l'une des deux seules compétences conservées de l'ancien système, devenue une compétence d'INT accessible à tous. Toi, tu en as fait ton métier : traumatologie de rue, cyber-chirurgie clandestine, pharmacologie.",
    caracs: { INT: 9, TECH: 8, EMP: 7, SF: 7, CH: 7, REF: 6, CON: 6, MV: 5, BT: 5 },
    skills: [['MEDTECH', 7], ['DIAGNOSTIC', 5], ['PHARMACOLOGIE', 4], ['BIOLOGIE', 4], ['CYBER-TECH', 3], ['CHIMIE', 3], ['UTILISER CAISSON CRYO', 3], ['PERCEPTION', 3], ['PERCEPTION HUMAINE', 3], ['EDUCATION', 3], ['GEN-TECH', 3], ['ADRÉNALINE', 2], ['CONDUIRE AUTOMOBILE', 2], ['PISTOLET', 2], ['ESQUIVE', 2], ['CONNAISSANCE DE LA RUE', 2]],
    av: ['GUERISSEUR', 'APTITUDE SCIENTIFIQUE', 'TÊTE FROIDE', 'MÉMOIRE EIDETIQUE', 'GUERISON RAPIDE'],
    df: ['SENS MORAL', 'HONNEUR', 'DEPENDANCE', 'ÊTRE CHER'],
    gear: "Trousse de traumatologie, matériel de diagnostic, accélérateurs de guérison, drogues, et de préférence un abonnement Trauma Team pour toi.",
    cyber: "Nanochirurgiens, biomoniteur, optique médicale, mains de précision. Le biomatériel coûte souvent moins d'humanité que la ferraille.",
    split: { cyber: 35, armes: 10, armure: 15, divers: 40 },
    metiers: ["Ripperdoc de sous-sol", "Urgentiste d'une clinique de quartier", "Ancien de Trauma Team viré", "Chirurgien radié qui opère au noir",
      "Chimiste-pharmacien du marché noir", "Vétérinaire reconverti sur des humains", "Infirmier de gang", "Chercheur en biotech en fuite"]
  },
  {
    id: 'media', nom: 'Media', tag: 'Enquêter, publier, exposer',
    vec: { SCENE: 3, SOCIAL: 3, NET: 2, RUE: 1 },
    desc: "Journaliste, documentariste, fouille-merde. Ton arme est la diffusion : ce que tu sais devient dangereux au moment où tout le monde le sait.",
    caracs: { INT: 8, EMP: 8, CH: 9, BT: 7, TECH: 6, REF: 6, SF: 6, MV: 5, CON: 5 },
    skills: [['INTERVIEW', 6], ['ELOQUENCE', 5], ['PERCEPTION HUMAINE', 5], ['PHOTOS & FILMS', 4], ['CONNAISSANCE DE LA RUE', 4], ['BARATIN & PERSUASION', 4], ['PERCEPTION', 3], ['EDUCATION', 3], ['INTERFACE', 3], ['LOOK', 3], ['SE CACHER / SEMER', 3], ['SUIVRE / PISTER', 3], ['ADRÉNALINE', 2], ['ETIQUETTE', 2], ['PISTOLET', 2], ['HISTOIRE', 2]],
    av: ['VOIX', 'PHYSIONOMISTE', 'EMPATHIE', 'CONTACT', 'QUELCONQUE'],
    df: ['ENNEMI', 'CASIER JUDICIERE', 'IMPULSIF', 'HONNÊTE'],
    gear: "Matériel d'enregistrement et de surveillance, cybercam, communications chiffrées, une arme dissimulable, un logement discret.",
    cyber: "Cyberoptique avec enregistrement, cyberaudio amplifié, liaison micro-enregistreur. Tu achètes des témoins, pas des muscles.",
    split: { cyber: 40, armes: 10, armure: 15, divers: 35 },
    metiers: ["Pigiste sur un dossier trop gros", "Documentariste de rue", "Présentateur déchu d'une chaîne corpo", "Photographe d'émeutes",
      "Enquêteur pour un média indépendant", "Blogueur suivi par des millions de gens", "Ancien attaché de presse corpo", "Chroniqueur judiciaire"]
  },
  {
    id: 'rockerboy', nom: 'Rocker', tag: 'Scène, foule, révolte',
    vec: { SCENE: 5, SOCIAL: 3 },
    desc: "Musicien, tribun, performeur. Tu ne convaincs pas les gens un par un, tu les prends par centaines. La compétence Performance et l'Empathie sont l'outil le plus dangereux de la salle.",
    caracs: { EMP: 9, BT: 9, CH: 8, SF: 7, INT: 6, REF: 6, TECH: 5, MV: 5, CON: 5 },
    skills: [['PERFORMANCE', 7], ['MUSIQUE', 5], ['ELOQUENCE', 5], ['LOOK', 4], ['BARATIN & PERSUASION', 4], ['SEDUCTION', 4], ['HABILLEMENT ET STYLES', 3], ['CONNAISSANCE DE LA RUE', 3], ['PERCEPTION HUMAINE', 3], ['BAGARRE', 3], ['ADRÉNALINE', 2], ['DANSE', 2], ['ESQUIVE', 2], ['PISTOLET', 2], ['INTERVIEW', 2]],
    av: ['ARTISTE', 'VOIX', 'OREILLE MUSICALE', 'BOURREAU DES COEURS', 'CHEF NATUREL'],
    df: ['SIGNE PARTICULIER', 'DEPENDANCE', 'TROP SÛR DE SOI', 'RIVAL'],
    gear: "Instruments, sono, vêtements qui font l'affiche, un véhicule de tournée, et une arme dans la poche parce que la salle n'est pas toujours amicale.",
    cyber: "Accessoires de mode, techchev, tatouages lumineux, éditeur de son. Attention : chaque implant coûte de l'EMP, et l'EMP est ton métier.",
    split: { cyber: 25, armes: 10, armure: 10, divers: 55 },
    metiers: ["Chanteuse dont le groupe a été racheté", "Guitariste d'un groupe qui monte", "Agitateur qui remplit les places",
      "DJ d'un club appartenant au mauvais type", "Comédien de rue devenu porte-voix", "Idole corpo en rupture de contrat", "Poète de bloc", "Performeur de combats-spectacles"]
  },
  {
    id: 'fixer', nom: 'Fixer', tag: 'Contacts, marché noir, arrangements',
    vec: { RUE: 5, SOCIAL: 3, CORPO: 1 },
    desc: "Tu es le nœud du réseau. Tu ne possèdes presque rien, mais tu sais qui possède quoi et à quel prix. Sans capacité spéciale dans New Dawn, ton pouvoir tient à Connaissance de la Rue et aux avantages Contact et Confrérie achetés à la création.",
    caracs: { EMP: 8, INT: 8, CH: 9, SF: 7, BT: 6, REF: 6, TECH: 6, MV: 5, CON: 5 },
    skills: [['CONNAISSANCE DE LA RUE', 7], ['BARATIN & PERSUASION', 5], ['PERCEPTION HUMAINE', 5], ['ELOQUENCE', 4], ['GESTION', 4], ['INTIMIDATION', 3], ['CONTREFACONS', 3], ['INVESTISSEMENT', 3], ['ETIQUETTE', 3], ['JEU', 3], ['PISTOLET', 3], ['ADRÉNALINE', 2], ['ESQUIVE', 2], ['DISCRETION', 2], ['SEDUCTION', 2], ['PICKPOCKET', 2]],
    av: ['CONTACT', 'CONFRERIE', 'RESSOURCES', 'VENDEUR', 'FAVEUR'],
    df: ['DETTE D’ARGENT', 'ENNEMI', 'LOYAUTE PARTAGE', 'CASIER JUDICIERE'],
    gear: "Peu d'équipement lourd, beaucoup de communication, un logement correct, une arme dissimulable, et du liquide gardé disponible.",
    cyber: "Cybercom, analyseur de stress vocal, optique discrète. Reste léger : ton visage et ton EMP sont ton fonds de commerce.",
    split: { cyber: 25, armes: 15, armure: 15, divers: 45 },
    metiers: ["Intermédiaire du marché noir", "Patron d'un bar qui sert de boîte aux lettres", "Recruteur pour équipes freelance",
      "Prêteur sur gages très bien informé", "Ancien coursier devenu grossiste", "Organisateur de paris clandestins", "Passeur de marchandises", "Agent d'artistes et de mercenaires"]
  },
  {
    id: 'lediv', nom: 'LEDiv / Flic', tag: 'Insigne, autorité, terrain',
    vec: { COMBAT: 3, CORPO: 3, RUE: 2 },
    desc: "Tu portes un insigne, ou tu l'as porté. Tu connais les priorités de crime, les procédures, et à quel moment personne ne viendra en renfort. New Dawn a supprimé la capacité « Autorité » : il te reste l'intimidation, l'interrogatoire et la loi telle qu'elle s'applique.",
    caracs: { CON: 8, REF: 8, SF: 8, INT: 7, CH: 7, EMP: 6, MV: 6, TECH: 5, BT: 5 },
    skills: [['PISTOLET', 6], ['PERCEPTION', 5], ['INTERROGATOIRE', 5], ['ESQUIVE', 4], ['INTIMIDATION', 4], ['CONNAISSANCE DE LA RUE', 4], ['BAGARRE', 3], ['ARMES AUTOMATIQUES', 3], ['CONDUIRE AUTOMOBILE', 3], ['EDUCATION', 3], ['ENDURANCE', 3], ['SUIVRE / PISTER', 3], ['ADRÉNALINE', 2], ['MEDTECH', 2], ['ELOQUENCE', 2]],
    av: ['SENS DU DANGER', 'REFLEXE DE COMBAT', 'IMPOSANT', 'PHYSIONOMISTE', 'TÊTE FROIDE'],
    df: ['ENNEMI', 'HONNEUR', 'SENS MORAL', 'VENDETTA'],
    gear: "Armure de service, arme de poing réglementaire, fusil à pompe, matériel de contrainte, véhicule. Les permis sont ton avantage principal.",
    cyber: "Optique avec liaison base de données, cyberaudio, prise de données. Le service en paye parfois une partie : à discuter avec ton MJ.",
    split: { cyber: 35, armes: 25, armure: 25, divers: 15 },
    metiers: ["Flic de la LEDiv en service", "Ex-flic radié qui vend ses anciens dossiers", "Enquêteur privé sous licence",
      "Agent de sécurité corpo en uniforme", "Ancien de la brigade psycho", "Inspecteur muté au Combat Zone", "Marshal d'autoroute", "Chasseur de cyberpsychos"]
  },
  {
    id: 'corpo', nom: 'Corporatiste', tag: 'Budget, hiérarchie, ressources',
    vec: { CORPO: 5, SOCIAL: 3 },
    desc: "Tu joues à une autre échelle : budgets, rapports, et gens qu'on peut envoyer à ta place. Ton arme est l'accès. Ton risque est de devenir une ligne de coût que quelqu'un décide de supprimer.",
    caracs: { INT: 9, EMP: 8, CH: 8, BT: 7, SF: 7, CON: 6, TECH: 5, REF: 5, MV: 5 },
    skills: [['GESTION', 6], ['ETIQUETTE', 5], ['ELOQUENCE', 5], ['INVESTISSEMENT', 4], ['PERCEPTION HUMAINE', 4], ['BARATIN & PERSUASION', 4], ['EDUCATION', 4], ['COMMANDEMENT', 3], ['HABILLEMENT ET STYLES', 3], ['LANGUES ETRANGÈRES', 3], ['ADRÉNALINE', 2], ['INTERFACE', 2], ['PISTOLET', 2], ['ESQUIVE', 2], ['HISTOIRE', 2]],
    av: ['RESSOURCES', 'CHEF NATUREL', 'CONTACT', 'CONNAISSEUR', 'BILINGUE'],
    df: ['LOYAUTE PARTAGE', 'RIVAL', 'DOMINANT', 'TRAVAIL DE JOUR'],
    gear: "Vêtements de qualité, communications sécurisées, un logement en zone corpo, une arme dissimulable et l'armure la plus discrète possible.",
    cyber: "Chrome invisible : liaison cybercom, optique standard, biomoniteur. Ton image compte autant que tes capacités.",
    split: { cyber: 30, armes: 10, armure: 15, divers: 45 },
    metiers: ["Cadre déclassé qui a encore des accès", "Négociateur de contrats", "Auditeur interne qui a vu ce qu'il fallait pas",
      "Responsable des ressources « spéciales »", "Analyste financier reconverti", "Attaché juridique d'une filiale", "Chef de projet mis au placard", "Héritier d'une petite corpo rachetée"]
  },
  {
    id: 'nomade', nom: 'Nomade', tag: 'Convoi, route, famille',
    vec: { MOBIL: 5, COMBAT: 2, TECH: 2, RUE: 1 },
    desc: "Ta famille est un convoi et ta maison a des roues. Tu sais conduire, réparer, survivre et te battre, dans cet ordre. Tu arrives et tu repars, et tu connais des routes que personne d'autre ne prend.",
    caracs: { REF: 9, CON: 8, MV: 8, TECH: 7, INT: 6, EMP: 6, SF: 6, BT: 5, CH: 5 },
    skills: [['CONDUIRE AUTOMOBILE', 6], ['SURVIE', 5], ['MÊLÉE', 4], ['PERCEPTION', 4], ['ENDURANCE', 4], ['FUSIL', 4], ["CONDUITE D'ENGINS LOURDS", 4], ['ELECTRONIQUE', 3], ['ARMURIER', 3], ['MEDTECH', 3], ['CONDUIRE MOTO', 3], ['ESQUIVE', 3], ['ATHLETISME', 3], ['ADRÉNALINE', 2], ['CONNAISSANCE DE LA RUE', 2], ['PILOTER', 2]],
    av: ['AS DU VOLANT', 'CONFRERIE', 'SENS DE L’ORIENTATION', 'CORIACE', 'EQUILIBRE'],
    df: ['LOYAUTE PARTAGE', 'ENNEMI', 'REBELLE', 'SINER'],
    gear: "Un véhicule, d'abord. Puis une arme longue, une armure souple, des outils et du matériel de survie.",
    cyber: "Cyberoptique, articulations renforcées, résistance aux UV, réserve de glycogène. Le biomatériel est ton meilleur rapport qualité/humanité.",
    split: { cyber: 25, armes: 20, armure: 15, divers: 40 },
    metiers: ["Coursier qui connaît toutes les sorties", "Chauffeur d'extraction", "Convoyeur de marchandises sensibles",
      "Éclaireur d'un clan nomade", "Pilote d'AV sans licence", "Mécanicien-routier de convoi", "Passeur de frontières", "Ancien pilote militaire"]
  }
];

/* ---------- Amorces de concept ---------- */
const ORIGINES = [
  "sorti d'un bloc du Combat Zone", "élevé dans une arcologie corpo", "descendu d'un convoi nomade",
  "formé par l'armée puis lâché sans rien", "monté de la rue sans jamais rien devoir à personne",
  "ancien élève d'une école corpo qui l'a recraché", "né dans un quartier ouvrier au-dessus d'un atelier",
  "arrivé en ville il y a six mois", "rescapé d'un gang dissous en une nuit", "recruté à quinze ans par un fixer",
  "produit d'un orphelinat sous contrat corporatiste", "revenu d'Europe sans papiers ni relations"
];
const ACCROCHES = [
  "et qui doit de l'argent à quelqu'un de très patient",
  "avec un dossier qu'il ne devrait pas avoir",
  "qui cherche la personne qui a signé son licenciement",
  "grillé dans le milieu depuis un contrat qui a mal tourné",
  "qui paye chaque mois les soins de quelqu'un d'autre",
  "recherché sous un nom qui n'est plus le sien",
  "en fuite depuis une nuit précise dont il ne parle jamais",
  "sous contrat exclusif avec un employeur qu'il déteste",
  "qui a laissé un partenaire derrière lui et le sait",
  "en train de rembourser sa propre cybernétique",
  "à qui il reste onze mois de crédit d'implants",
  "surveillé par la LEDiv depuis six mois sans savoir pourquoi",
  "avec une réputation qu'il n'a jamais méritée",
  "qui essaye de faire sortir sa sœur d'un contrat corpo"
];

/* ============================================================
   CALCUL
   ============================================================ */
function quizScore(st) {
  const ax = {}; Object.keys(AXES).forEach(k => ax[k] = 0);
  const add = w => { for (const k in (w || {})) ax[k] = (ax[k] || 0) + w[k]; };
  let cy = [];

  st.sit.forEach((ai, qi) => {
    if (ai === null || ai === undefined) return;
    const o = SITUATIONS[qi].o[ai]; if (!o) return;
    add(o.w);
    if (o.cy !== undefined) cy.push(o.cy);
  });
  DOMAINES.forEach((dm, i) => {
    const n = st.dom[i] || 0;
    if (!n) return;
    for (const k in dm.w) ax[k] += dm.w[k] * n * 0.9;
  });
  const place = REGLAGES.find(r => r.id === 'place').o.find(o => o.v === st.reg.place);
  if (place) add(place.w);
  if (st.reg.evite && AVERSION[st.reg.evite]) add(AVERSION[st.reg.evite]);
  if (st.reg.cyber !== null && st.reg.cyber !== undefined) cy.push(st.reg.cyber);

  Object.keys(ax).forEach(k => ax[k] = Math.max(0, ax[k]));
  const max = Math.max(1, ...Object.values(ax));
  const norm = {}; Object.keys(ax).forEach(k => norm[k] = Math.round(ax[k] / max * 100));

  const ranked = ARCHETYPES.map(a => {
    let dot = 0, na = 0, nb = 0;
    Object.keys(AXES).forEach(k => {
      const va = ax[k] || 0, vb = a.vec[k] || 0;
      dot += va * vb; na += va * va; nb += vb * vb;
    });
    return { a, score: (na && nb) ? dot / Math.sqrt(na * nb) : 0 };
  }).sort((x, y) => y.score - x.score);

  return {
    ax, norm, ranked,
    cyber: cy.length ? cy.reduce((a, b) => a + b, 0) / cy.length : 1.5,
    age: st.reg.age || 18,
    spec: st.reg.spec || 'normal'
  };
}

/** Applique la forme « pointu / spécialisé / polyvalent » aux cibles de compétences */
function shapeTargets(list, spec) {
  if (spec === 'tres') return list.map(([n, t], i) => [n, i < 4 ? Math.min(10, t + 1) : Math.max(1, t - 1)]);
  if (spec === 'poly') return list.map(([n, t]) => [n, Math.max(2, Math.min(4, t))]);
  return list.slice();
}

/** Répartit les compétences conseillées dans le budget réel, par ordre de priorité */
function allocSkills(list, budget, cap) {
  const cur = list.map(([n, t]) => ({ nom: n, niv: 0, cible: t }));
  let left = budget, moved = true;
  while (left > 0 && moved) {
    moved = false;
    for (const s of cur) {
      const lim = Math.min(s.cible, noAcc(s.nom) === 'adrenaline' ? 2 : cap);
      const co = RULES.skillCoeff(s.nom);
      if (s.niv < lim && left >= co) { s.niv++; left -= co; moved = true; }
    }
  }
  return { skills: cur.filter(s => s.niv > 0).map(s => ({ nom: s.nom, niv: s.niv })), reste: left };
}

/** Fabrique n propositions de concept pour un archétype */
function makeConcepts(arch, n) {
  /* un métier, une origine et une accroche différents pour chaque proposition */
  const shuffle = a => { const c = a.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
  const M = shuffle(arch.metiers), O = shuffle(ORIGINES), A = shuffle(ACCROCHES);
  const out = [];
  for (let i = 0; i < Math.min(n, M.length); i++) {
    const m = M[i], o = O[i % O.length], a = A[i % A.length];
    out.push({ court: m, long: `${m}, ${o}, ${a}.` });
  }
  return out;
}

/* ============================================================
   VUE
   ============================================================ */
const QZ = {
  state: {
    page: -1,                                   // -1 intro · 0..9 situations · 10 domaines · 11 réglages · 99 résultat
    sit: new Array(SITUATIONS.length).fill(null),
    dom: new Array(DOMAINES.length).fill(null),
    reg: { age: 18, cyber: null, spec: 'normal', evite: null, place: null },
    chosen: null,
    concepts: null
  }
};
const QZ_LAST = SITUATIONS.length + 1;          // index de la dernière page (réglages) = 11

SOUS.quiz = function () {
  const st = QZ.state;
  if (st.page === 99) return quizResult();
  if (st.page < 0) return quizIntro();
  if (st.page < SITUATIONS.length) return quizSituation();
  if (st.page === SITUATIONS.length) return quizDomaines();
  return quizReglages();
};

function quizProgress(i, total, label) {
  return h('div.qz-bar',
    h('span.qz-step', label),
    meter((i / total) * 100),
    h('span.qz-step', `${i} / ${total}`));
}

function quizIntro() {
  const st = QZ.state;
  const started = st.sit.some(a => a !== null) || st.dom.some(a => a !== null);
  return h('div',
    sectionTitle('Étape 0 — facultative', "Quel personnage veux-tu jouer ?",
      "Ce questionnaire ne cherche pas à te psychanalyser : il te demande ce que tu veux faire concrètement en partie, et il en déduit un concept, une répartition de caractéristiques et une liste de compétences prêtes à appliquer."),
    h('div.g3.rise', { style: { marginBottom: '18px' } },
      h('div.panel', h('div.panel-h', h('h3', '1 · Dix situations')),
        h('p', { style: { margin: 0, fontSize: '15px', color: 'var(--ink-2)' } },
          "Des scènes de jeu réelles — une porte gardée, une fusillade, un blessé, un budget à dépenser — et ce que tu ferais. Une question par écran.")),
      h('div.panel', h('div.panel-h', h('h3', '2 · Tes domaines')),
        h('p', { style: { margin: 0, fontSize: '15px', color: 'var(--ink-2)' } },
          "Treize domaines de compétence à noter de « pas du tout » à « c'est mon truc ». Un seul écran, c'est le plus rapide et le plus déterminant.")),
      h('div.panel', h('div.panel-h', h('h3', '3 · Cinq réglages')),
        h('p', { style: { margin: 0, fontSize: '15px', color: 'var(--ink-2)' } },
          "Âge, quantité de cybernétique, personnage pointu ou polyvalent, ce que tu veux éviter, ta place dans le groupe."))),
    h('div.panel.rise', { style: { marginBottom: '18px' } },
      h('div.tag.a', 'En sortie'),
      h('p', { style: { margin: '10px 0 0', fontSize: '16px', color: 'var(--ink-2)', lineHeight: 1.55 } },
        "Les dix archétypes classés par compatibilité — et tu peux en choisir n'importe lequel, pas seulement le premier. Pour celui que tu retiens : cinq propositions de concept rédigées, regénérables, à cliquer pour l'adopter ; la répartition des 60 points de caractéristiques ; la liste de compétences calée sur ton budget réel ; les avantages, défauts, équipement et cyber conseillés."),
      h('p', { style: { margin: '10px 0 0', fontSize: '15px', color: 'var(--ink-3)' } },
        "Rien n'est verrouillé. New Dawn n'a plus de classes de personnage : l'archétype est un repère de lecture, pas une règle.")),
    h('div.row.wrap.rise',
      h('button.btn.p', { onclick: () => { QZ.state.page = 0; route(true); } }, started ? 'Reprendre' : 'Commencer'),
      h('button.btn.g', { onclick: () => { if (!STORE.current()) STORE.save(RULES.blank()); go('creation'); } }, 'Passer — créer directement'),
      started ? h('button.btn.g', { onclick: () => { QZ.state.page = 99; route(true); } }, 'Voir le résultat') : null,
      started ? h('button.btn.g', {
        onclick: () => {
          QZ.state = { page: -1, sit: new Array(SITUATIONS.length).fill(null), dom: new Array(DOMAINES.length).fill(null), reg: { age: 18, cyber: null, spec: 'normal', evite: null, place: null }, chosen: null, concepts: null };
          route(true);
        }
      }, 'Tout effacer') : null)
  );
}

function quizSituation() {
  const st = QZ.state, i = st.page, q = SITUATIONS[i];
  const card = h('div.panel.rise',
    h('div.qz-sect', `Situation ${i + 1} sur ${SITUATIONS.length}`),
    h('h2.qz-q', q.q),
    q.hint ? h('p.qz-hint', q.hint) : null,
    h('div.qz-opts', ...q.o.map((o, oi) =>
      h('button.qz-opt' + (st.sit[i] === oi ? '.on' : ''), {
        onclick: () => { st.sit[i] = oi; st.page = i + 1; route(true); }
      }, h('span.kx', 'ABCDEF'[oi]), h('span.tx', h('b', o.t), o.d ? h('i', o.d) : null))))
  );
  return h('div',
    quizProgress(i, QZ_LAST + 1, 'Bloc 1 — situations de jeu'),
    card,
    h('div.wiz-nav',
      h('button.btn.g', { onclick: () => { st.page = i - 1; route(true); } }, '← Précédent'),
      h('button.btn.g', { onclick: () => { st.page = i + 1; route(true); } }, 'Passer'),
      h('div.sp'),
      h('button.btn.g', { onclick: () => { st.page = SITUATIONS.length; route(true); } }, 'Aller aux domaines →')));
}

function quizDomaines() {
  const st = QZ.state;
  const host = h('div');
  const draw = () => {
    clear(host);
    DOMAINES.forEach((dm, i) => {
      host.appendChild(h('div.dom',
        h('div.nm', h('b', dm.n), h('i', dm.d)),
        h('div.sc', ...NOTES.map((lb, n) =>
          h('button' + (st.dom[i] === n ? '.on' : ''), {
            onclick: () => { st.dom[i] = n; draw(); }
          }, lb)))));
    });
  };
  draw();
  const done = st.dom.filter(x => x !== null).length;
  return h('div',
    quizProgress(SITUATIONS.length, QZ_LAST + 1, 'Bloc 2 — tes domaines'),
    h('div.panel.rise',
      h('div.qz-sect', `Bloc 2 · ${done} / ${DOMAINES.length} notés`),
      h('h2.qz-q', "Note chaque domaine selon l'envie que tu en as"),
      h('p.qz-hint', "C'est le bloc le plus déterminant : il pèse directement sur les compétences qui te seront proposées. Ce que tu ne notes pas est considéré comme indifférent."),
      host,
      h('div.row.wrap', { style: { marginTop: '14px' } },
        h('button.btn.g.sm', { onclick: () => { st.dom = st.dom.map(() => 1); draw(); } }, 'Tout à « un peu »'),
        h('button.btn.g.sm', { onclick: () => { st.dom = st.dom.map(() => null); draw(); } }, 'Tout effacer'))),
    h('div.wiz-nav',
      h('button.btn.g', { onclick: () => { st.page = SITUATIONS.length - 1; route(true); } }, '← Situations'),
      h('div.sp'),
      h('button.btn.p', { onclick: () => { st.page = SITUATIONS.length + 1; route(true); } }, 'Réglages →')));
}

function quizReglages() {
  const st = QZ.state;
  const host = h('div');
  const draw = () => {
    clear(host);
    REGLAGES.forEach(r => {
      host.appendChild(h('div', { style: { marginBottom: '20px' } },
        h('h3', { style: { margin: '0 0 3px', font: '700 18px/1.2 var(--f-disp)', letterSpacing: '.03em', textTransform: 'uppercase' } }, r.q),
        r.hint ? h('p', { style: { margin: '0 0 9px', fontSize: '14.5px', color: 'var(--ink-3)' } }, r.hint) : null,
        h('div.qz-opts', ...r.o.map(o =>
          h('button.qz-opt' + (st.reg[r.id] === o.v ? '.on' : ''), {
            onclick: () => { st.reg[r.id] = o.v; draw(); }
          }, h('span.tx', h('b', o.t), o.d ? h('i', o.d) : null))))));
    });
  };
  draw();
  return h('div',
    quizProgress(QZ_LAST, QZ_LAST + 1, 'Bloc 3 — réglages'),
    h('div.panel.rise', h('div.qz-sect', 'Bloc 3 · réglages du personnage'), host),
    h('div.wiz-nav',
      h('button.btn.g', { onclick: () => { st.page = SITUATIONS.length; route(true); } }, '← Domaines'),
      h('div.sp'),
      h('button.btn.p', { onclick: () => { st.page = 99; st.chosen = null; st.concepts = null; route(true); } }, 'Voir le résultat →')));
}

/* ---------- Résultat ---------- */
function quizResult() {
  const st = QZ.state;
  const res = quizScore(st);
  if (!st.chosen) st.chosen = res.ranked[0].a.id;
  const arch = ARCHETYPES.find(a => a.id === st.chosen) || res.ranked[0].a;
  if (!st.concepts || st.conceptsFor !== arch.id) { st.concepts = makeConcepts(arch, 5); st.conceptsFor = arch.id; st.conceptPick = null; }

  const wrap = h('div');
  wrap.appendChild(sectionTitle('Résultat', 'Ton profil',
    "Choisis le profil que tu veux jouer — pas forcément le premier. Tout ce qui suit s'adapte à ta sélection."));

  /* -- Axes -- */
  const axes = h('div.axes');
  Object.keys(AXES).sort((a, b) => res.norm[b] - res.norm[a]).forEach(k =>
    axes.appendChild(h('div.axe', h('span.nm', AXES[k]), meter(res.norm[k]), h('span.vv', res.norm[k]))));

  /* -- Classement, tous sélectionnables -- */
  const list = h('div.arch');
  res.ranked.forEach((r, i) => {
    const on = r.a.id === arch.id;
    const c = h('div.arch-card' + (on ? '.win' : ''),
      h('div.hd',
        h('span.tag', on ? 'Sélectionné' : (i === 0 ? 'Le plus proche' : `n° ${i + 1}`)),
        h('h4', r.a.nom),
        h('span.pct', Math.round(r.score * 100) + '%')),
      h('div.mini', h('span.chip.c', r.a.tag)),
      h('p', r.a.desc),
      h('div.acts',
        on ? h('span.chip.a', '✓ Profil retenu')
          : h('button.btn.sm', { onclick: () => { st.chosen = r.a.id; route(); } }, 'Choisir ce profil')));
    if (on) {
      c.appendChild(h('div.mini', h('span.tag', 'Avantages'), ...r.a.av.map(x => h('span.chip', x))));
      c.appendChild(h('div.mini', h('span.tag', 'Défauts'), ...r.a.df.map(x => h('span.chip.m', x))));
    }
    list.appendChild(c);
  });

  wrap.appendChild(h('div.g2.rise', { style: { marginBottom: '16px', alignItems: 'start' } },
    h('div.col',
      h('div.panel', h('div.panel-h', h('h3', 'Profil sur 9 axes')), axes,
        h('p', { style: { margin: '14px 0 0', fontSize: '14px', color: 'var(--ink-3)' } },
          `Cybernétique souhaitée : ${['très faible', 'faible', 'modérée', 'élevée'][clamp(Math.round(res.cyber), 0, 3)]}. `
          + `Âge : ${res.age} ans (${RULES.ageRow(res.age).tpc} PC supplémentaires, niveau max ${RULES.ageRow(res.age).max}). `
          + `Forme : ${{ tres: 'très pointu', normal: 'spécialisé', poly: 'polyvalent' }[res.spec]}.`)),
      conceptPanel(arch, st)),
    h('div.panel.flat', list)));

  /* -- Construction conseillée -- */
  const draft = RULES.blank({ age: res.age, caracs: Object.assign({}, arch.caracs) });
  const budget = RULES.skillPoints(draft);
  const cap = RULES.ageRow(res.age).max;
  const alloc = allocSkills(shapeTargets(arch.skills, res.spec), budget, cap);
  const argent = ((arch.caracs.INT || 0) + (arch.caracs.BT || 0)) * 1000;
  const sp = arch.split;

  const statsBox = h('div.sblock');
  RULES.STATS.forEach(s => statsBox.appendChild(h('div.s', h('span', s), h('b', arch.caracs[s]), h('i', RULES.STAT_NAMES[s]))));
  const skBox = h('div.sk-sheet');
  alloc.skills.forEach(s => {
    const def = DB.skills.find(x => x.nom === s.nom);
    skBox.appendChild(h('div.l', h('span.cx', def && def.carac ? def.carac : '—'), h('span.nn', s.nom), h('span.vv', s.niv)));
  });

  wrap.appendChild(h('div.panel.rise', { style: { marginBottom: '16px' } },
    h('div.panel-h', h('h3', 'Construction conseillée — ' + arch.nom)),
    h('div.tag.a', 'Caractéristiques · 60 points'),
    h('div', { style: { height: '8px' } }), statsBox,
    h('div', { style: { height: '18px' } }),
    h('span.tag.a', `Compétences · ${budget - alloc.reste} / ${budget} points, plafond ${cap}`),
    h('div', { style: { height: '8px' } }), skBox,
    h('div.g2', { style: { marginTop: '18px' } },
      h('div', h('div.tag.a', `Argent de départ · ${eb(argent)}`),
        h('div', { style: { height: '8px' } }),
        h('div.dv-grid',
          h('div.dv', h('span', 'Cyber'), h('b', eb(Math.round(argent * sp.cyber / 100))), h('i', sp.cyber + ' %')),
          h('div.dv', h('span', 'Armes'), h('b', eb(Math.round(argent * sp.armes / 100))), h('i', sp.armes + ' %')),
          h('div.dv', h('span', 'Armure'), h('b', eb(Math.round(argent * sp.armure / 100))), h('i', sp.armure + ' %')),
          h('div.dv', h('span', 'Divers'), h('b', eb(Math.round(argent * sp.divers / 100))), h('i', sp.divers + ' %')))),
      h('div',
        h('div.tag.a', 'Équipement'),
        h('p', { style: { margin: '8px 0 14px', fontSize: '15px', color: 'var(--ink-2)', lineHeight: 1.5 } }, arch.gear),
        h('div.tag.a', 'Cybernétique'),
        h('p', { style: { margin: '8px 0 0', fontSize: '15px', color: 'var(--ink-2)', lineHeight: 1.5 } }, arch.cyber)))));

  /* -- Application -- */
  wrap.appendChild(h('div.panel.acc.rise',
    h('div.panel-h', h('h3', 'Appliquer')),
    h('p', { style: { margin: '0 0 14px', fontSize: '16px', color: 'var(--ink-2)', lineHeight: 1.55 } },
      "Crée un personnage pré-rempli aux étapes 1 à 4 — concept, âge, caractéristiques, compétences. Tout reste modifiable ensuite, et les étapes suivantes (événements de vie, avantages, achats) restent à faire."),
    h('div.row.wrap',
      h('button.btn.p', {
        onclick: () => {
          const cpt = st.conceptPick !== null && st.concepts[st.conceptPick] ? st.concepts[st.conceptPick] : null;
          const ch = RULES.blank({
            concept: cpt ? cpt.court : arch.nom,
            description: cpt ? cpt.long : '',
            age: res.age,
            caracs: Object.assign({}, arch.caracs),
            competences: alloc.skills.map(s => ({ nom: s.nom, niv: s.niv, spec: '' })),
            quiz: { axes: res.norm, archetype: arch.id, cyber: res.cyber, spec: res.spec, date: new Date().toISOString() },
            etape: 0
          });
          ch.journal = [{ d: today(), t: `Créé depuis le questionnaire — profil « ${arch.nom} »${cpt ? `, concept « ${cpt.court} »` : ''}.` }];
          STORE.save(ch);
          toast('Personnage pré-rempli. À toi de finir.', 'ok');
          go('creation');
        }
      }, `Créer un ${arch.nom}`),
      h('button.btn.g', {
        onclick: () => {
          const ch = STORE.current();
          if (!ch) return toast("Aucun personnage actif à mettre à jour.", 'no');
          ch.caracs = Object.assign({}, arch.caracs); ch.age = res.age;
          ch.quiz = { axes: res.norm, archetype: arch.id, cyber: res.cyber, spec: res.spec, date: new Date().toISOString() };
          STORE.save(ch); toast('Caractéristiques appliquées au personnage actif.', 'ok'); go('creation');
        }
      }, 'Appliquer au personnage actif'),
      h('button.btn.g', { onclick: () => { st.page = QZ_LAST; route(true); } }, 'Revoir mes réponses'),
      h('button.btn.g', {
        onclick: () => {
          QZ.state = { page: -1, sit: new Array(SITUATIONS.length).fill(null), dom: new Array(DOMAINES.length).fill(null), reg: { age: 18, cyber: null, spec: 'normal', evite: null, place: null }, chosen: null, concepts: null };
          route(true);
        }
      }, 'Refaire'))));
  return wrap;
}

function conceptPanel(arch, st) {
  const host = h('div');
  const draw = () => {
    clear(host);
    st.concepts.forEach((c, i) => {
      host.appendChild(h('div.cpt' + (st.conceptPick === i ? '.on' : ''), {
        onclick: () => { st.conceptPick = st.conceptPick === i ? null : i; draw(); }
      }, h('span.kx.chip' + (st.conceptPick === i ? '.a' : ''), st.conceptPick === i ? '✓' : String(i + 1)),
        h('div.grow', h('div.t', c.court), h('div.d', c.long))));
    });
  };
  draw();
  return h('div.panel',
    h('div.panel-h', h('h3', 'Concept — ' + arch.nom)),
    h('p', { style: { margin: '0 0 12px', fontSize: '15px', color: 'var(--ink-2)', lineHeight: 1.5 } },
      "Étape 1 du livre : « faites-vous une idée générale de votre personnage en choisissant un concept le caractérisant ». Voici cinq propositions construites sur le profil retenu. Clique pour en adopter une — le titre devient ton concept, la phrase complète part dans la description."),
    host,
    h('div.row.wrap', { style: { marginTop: '10px' } },
      h('button.btn.g.sm', { onclick: () => { st.concepts = makeConcepts(arch, 5); st.conceptPick = null; route(); } }, '↻ Autres propositions'),
      st.conceptPick !== null ? h('span.chip.a', 'Concept retenu') : h('span.chip', 'Aucun retenu — facultatif')));
}


/* ==================== creation.js ==================== */
/* ============================================================
   CRÉATION ASSISTÉE — les 9 étapes du livre
   ============================================================ */
'use strict';

/* ---------- Suggestions maison (pas dans le livre) ---------- */
const NATURES = ['Survivante', 'Loyal', 'Solitaire', 'Protecteur', 'Opportuniste', 'Rancunier', 'Idéaliste', 'Cynique',
  'Impassible', 'Bouillant', 'Méthodique', 'Instinctif', 'Fataliste', 'Ambitieux', 'Généreux', 'Calculateur',
  'Vengeur', 'Fidèle', 'Fuyant', 'Curieux', 'Brutal', 'Discipliné'];
const ATTITUDES = ['Battante', 'Charmeur', 'Glacial', 'Bravache', 'Effacé', 'Sarcastique', 'Paternel', 'Provocante',
  'Professionnel', 'Chaleureux', 'Menaçant', 'Détaché', 'Théâtral', 'Sec', 'Séducteur', 'Poli à l’excès',
  'Silencieux', 'Volubile', 'Nonchalant', 'Intense'];

/* ---------- Barre de budget ---------- */
function budgetBar(ch, keys) {
  const dv = RULES.derived(ch), box = h('div.budget');
  const add = (lbl, val, cls) => box.appendChild(h('div.b', h('span', lbl), h('b' + (cls ? '.' + cls : ''), val)));
  if (keys.includes('caracs')) {
    const spent = RULES.statSpent(ch), pool = RULES.pool(ch);
    add('Caracs', `${spent}/${pool}`, spent === pool ? 'ok' : spent > pool ? 'no' : 'hi');
  }
  if (keys.includes('pc')) add('Points comp.', `${dv.pcReste}`, dv.pcReste === 0 ? 'ok' : dv.pcReste < 0 ? 'no' : 'hi');
  if (keys.includes('pc')) add('Plafond', RULES.ageRow(ch.age).max);
  if (keys.includes('pa')) add('PA', `${dv.paReste}`, dv.paReste === 0 ? 'ok' : dv.paReste < 0 ? 'no' : 'hi');
  if (keys.includes('pa')) add('Défauts', `${RULES.defectCount(ch)}/3 · ${RULES.defectPoints(ch)}/15`,
    RULES.defectCount(ch) > 3 || RULES.defectPoints(ch) > 15 ? 'no' : '');
  if (keys.includes('argent')) add('Reste', eb(dv.reste), dv.reste < 0 ? 'no' : 'hi');
  if (keys.includes('hum')) add('Humanité', `${dv.humRestante}/${dv.humMax}`, dv.empPerte ? 'no' : 'ok');
  if (keys.includes('hum')) add('EMP', `${dv.empAct}`, dv.empPerte ? 'no' : 'ok');
  if (keys.includes('ev')) add('Années', `${(ch.evenements || []).length}/${dv.nbEvenements}`,
    (ch.evenements || []).length >= dv.nbEvenements ? 'ok' : 'hi');
  return box;
}

/* ============================================================
   ÉTAPE 1 — CONCEPT
   ============================================================ */
function stepConcept(ch, rr) {
  const box = h('div');
  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Étape 1 — Concept')),
    h('p', { style: { margin: '0 0 16px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      "« Faites-vous une idée générale de votre personnage en choisissant un concept le caractérisant. » Une phrase suffit : elle guidera tout le reste. Dans l'exemple du livre, Gally est « Joueuse Pro de Motor Ball »."),
    h('div.g2',
      h('label.fl', h('span.lb', 'Nom du personnage'),
        h('input', { type: 'text', value: ch.nom || '', placeholder: 'Gally, Rache, V…', oninput: e => { ch.nom = e.target.value; STORE.save(ch); majEntete(); } })),
      h('label.fl', h('span.lb', 'Joueur / joueuse'),
        h('input', { type: 'text', value: ch.joueur || '', placeholder: 'Toi', oninput: e => { ch.joueur = e.target.value; STORE.save(ch); } }))),
    h('label.fl', h('span.lb', 'Concept — en une ligne'),
      h('input', { type: 'text', value: ch.concept || '', placeholder: 'Ex. : ancienne garde du corps corpo qui a fui avec un dossier', oninput: e => { ch.concept = e.target.value; STORE.save(ch); majEntete(); } })),
    h('label.fl', { style: { marginBottom: 0 } }, h('span.lb', 'Description physique et vestimentaire (facultatif, étape 9)'),
      h('textarea', { placeholder: "Ce que les autres joueurs voient en entrant dans la scène.", oninput: e => { ch.description = e.target.value; STORE.save(ch); } }, ch.description || ''))
  ));
  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.tag.a', 'Coup de main'),
    h('p', { style: { margin: '8px 0 12px', color: 'var(--txt-3)', fontSize: '13px' } }, "Pas d'idée ? Voici quelques amorces à détourner."),
    h('div.row.wrap', ...[
      "Ex-flic radié qui vend ses anciens dossiers",
      "Ripperdoc de sous-sol au matériel volé",
      "Coursier nomade qui connaît toutes les sorties",
      "Chanteuse dont le groupe a été racheté",
      "Netrunner qui fuit ce qu'il a trouvé",
      "Cadre corpo déclassé, encore un peu d'accès",
      "Mécano de gang devenu indispensable",
      "Enfant soldat des guerres corporatistes",
      "Journaliste pigiste sur un dossier trop gros",
      "Videur d'un club qui appartient à la mauvaise personne"
    ].map(s => h('span.chip.btnlike', { onclick: () => { ch.concept = s; STORE.save(ch); rr(); } }, s)))
  ));
  return box;
}

/* ============================================================
   ÉTAPE 2 — NATURE & ATTITUDE
   ============================================================ */
function stepNature(ch, rr) {
  const box = h('div');
  const chips = (list, cur, set) => h('div.row.wrap', ...list.map(s =>
    h('span.chip' + (cur === s ? '.a' : '') + '.btnlike', { onclick: () => { set(s); STORE.save(ch); rr(); } }, s)));
  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Étape 2 — Nature & Attitude')),
    h('div.g2',
      h('div',
        h('label.fl', h('span.lb', 'Nature — le comportement réel'),
          h('input', { type: 'text', value: ch.nature || '', placeholder: 'Survivante', oninput: e => { ch.nature = e.target.value; STORE.save(ch); } })),
        h('p', { style: { margin: '-8px 0 12px', fontSize: '12.5px', color: 'var(--txt-3)' } },
          "« La Nature représente le comportement (original) du personnage et sera utilisée lors de panique, frayeurs, perte de moyens. » C'est ce qui ressort quand le masque tombe."),
        chips(NATURES, ch.nature, v => ch.nature = v)),
      h('div',
        h('label.fl', h('span.lb', 'Attitude — la face de jeu'),
          h('input', { type: 'text', value: ch.attitude || '', placeholder: 'Battante', oninput: e => { ch.attitude = e.target.value; STORE.save(ch); } })),
        h('p', { style: { margin: '-8px 0 12px', fontSize: '12.5px', color: 'var(--txt-3)' } },
          "« L'attitude est la face roleplay du personnage, c'est cette attitude que les personnages joueurs et PNJ connaîtront. » Ce que tu montres."),
        chips(ATTITUDES, ch.attitude, v => ch.attitude = v)))
  ));
  box.appendChild(h('p.muted', { style: { fontSize: '12px', marginTop: '12px' } },
    "Les listes ci-dessus sont des suggestions de cette application : le livre demande une Nature et une Attitude sans en fournir de table."));
  return box;
}

/* ============================================================
   ÉTAPE 3 — CARACTÉRISTIQUES
   ============================================================ */
function stepCaracs(ch, rr) {
  const box = h('div');
  box.appendChild(budgetBar(ch, ['caracs', 'argent']));
  const spent = RULES.statSpent(ch), pool = RULES.pool(ch), left = pool - spent;

  const grid = h('div.stat-grid');
  RULES.STATS.forEach(s => {
    const v = ch.caracs[s];
    const set = nv => { ch.caracs[s] = clamp(nv, RULES.STAT_MIN, RULES.STAT_MAX); STORE.save(ch); rr(); };
    const dv = [];
    if (s === 'EMP') dv.push(`Humanité ${v * 10}`);
    if (s === 'CON') dv.push(`MC +${RULES.mc(v)} · ${RULES.mcLabel(v)}`, `Sauvegarde ${v}`, `Porte ${v * 5} kg`);
    if (s === 'MV') dv.push(`Course ${v * 5} m`, `Saut ${Math.ceil(v * 5 / 3)} m`);
    if (s === 'CH') dv.push(`${v} points de chance / partie`);
    if (s === 'INT' || s === 'BT') dv.push(`Argent : +${eb(v * 1000)}`);
    grid.appendChild(h('div.stat',
      h('div.h', h('b', s), h('i', RULES.STAT_NAMES[s])),
      h('div.ctl',
        h('button', { onclick: () => set(v - 1), disabled: v <= RULES.STAT_MIN }, '−'),
        h('span.v', v),
        h('button', { onclick: () => set(v + 1), disabled: v >= RULES.STAT_MAX || left <= 0 }, '+')),
      h('div.dv', RULES.STAT_HINT[s]),
      dv.length ? h('div.dv', { style: { color: 'var(--cyan)' } }, dv.join(' · ')) : null
    ));
  });

  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Étape 3 — Caractéristiques'),
      h('span.chip' + (left === 0 ? '.g' : left < 0 ? '.r' : '.a'), left === 0 ? 'Complet' : left > 0 ? `${left} à placer` : `${-left} en trop`)),
    h('p', { style: { margin: '0 0 14px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      `${RULES.POOL} points à répartir dans les 9 caractéristiques. Aucune en dessous de ${RULES.STAT_MIN}, aucune au-dessus de ${RULES.STAT_MAX}. La moyenne humaine est de 5 à 6.`),
    grid,
    h('div.row.wrap', { style: { marginTop: '14px' } },
      h('button.btn.g.sm', { onclick: () => { RULES.STATS.forEach(s => ch.caracs[s] = 5); ch.sacrifice = 0; STORE.save(ch); rr(); } }, 'Tout à 5'),
      h('button.btn.g.sm', {
        onclick: () => {
          RULES.STATS.forEach(s => ch.caracs[s] = 2);
          let left2 = RULES.pool(ch) - 18;
          while (left2 > 0) { const s = pick(RULES.STATS); if (ch.caracs[s] < 10) { ch.caracs[s]++; left2--; } }
          STORE.save(ch); rr();
        }
      }, 'Répartition aléatoire'),
      h('button.btn.g.sm', { onclick: () => { RULES.STATS.forEach(s => ch.caracs[s] = 2); STORE.save(ch); rr(); } }, 'Tout au minimum'))
  ));

  /* Sacrifice de points pour de l'argent */
  const sac = ch.sacrifice || 0;
  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.panel-h', h('h3', 'Option — sacrifier des points pour de l’argent')),
    h('p', { style: { margin: '0 0 12px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      "« Les joueurs sont autorisés à sacrifier des points de caractéristiques pour mieux s'équiper. Chaque point sacrifié donne 1 000 €$ supplémentaires. Il est conseillé de ne pas dépasser 5 points. » Chaque point sacrifié retire 1 point du panel de 60 : à toi de réduire une caractéristique en conséquence."),
    h('div.row.wrap',
      h('button.btn.sm', { onclick: () => { ch.sacrifice = Math.max(0, sac - 1); STORE.save(ch); rr(); }, disabled: sac <= 0 }, '−'),
      h('span.tnum', { style: { fontSize: '22px', minWidth: '34px', textAlign: 'center' } }, sac),
      h('button.btn.sm', { onclick: () => { ch.sacrifice = sac + 1; STORE.save(ch); rr(); }, disabled: sac >= 20 }, '+'),
      h('span.chip' + (sac > RULES.SACRIFICE_ADVISED ? '.r' : '.a'), `+ ${eb(sac * 1000)}`),
      sac > RULES.SACRIFICE_ADVISED ? h('span.chip.r', 'Au-delà du seuil conseillé (5)') : null,
      h('div.sp'),
      h('span.chip', `Panel disponible : ${RULES.pool(ch)} points`))
  ));
  return box;
}

/* ============================================================
   ÉTAPE 4 — ÂGE & COMPÉTENCES
   ============================================================ */
function stepSkills(ch, rr) {
  const box = h('div');
  box.appendChild(budgetBar(ch, ['pc', 'caracs']));
  const dv = RULES.derived(ch), row = RULES.ageRow(ch.age);

  /* -- Âge -- */
  const ages = h('div.row.wrap');
  [14, 16, 18, 20, 22, 25, 28, 32, 40].forEach(a => ages.appendChild(
    h('span.chip' + (ch.age === a ? '.a' : '') + '.btnlike', { onclick: () => { ch.age = a; STORE.save(ch); rr(); } }, a + ' ans')));
  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Âge du personnage')),
    h('div.g2',
      h('div',
        h('label.fl', h('span.lb', 'Âge'),
          h('input', { type: 'number', min: 14, max: 90, value: ch.age, oninput: e => { ch.age = clamp(parseInt(e.target.value) || 18, 14, 90); STORE.save(ch); } , onchange: () => rr() })),
        ages),
      h('div.dv-grid',
        h('div.dv', h('span', 'Base'), h('b', RULES.SKILL_BASE), h('i', 'points fixes')),
        h('div.dv', h('span', 'INT + REF'), h('b', (ch.caracs.INT || 0) + (ch.caracs.REF || 0)), h('i', `${ch.caracs.INT} + ${ch.caracs.REF}`)),
        h('div.dv', h('span', 'TPc de l’âge'), h('b', row.tpc), h('i', row.extrapole ? 'extrapolé au-delà de 28' : `${row.an} PC / an`)),
        h('div.dv', h('span', 'Total'), h('b', dv.pcTotal), h('i', 'points de compétence')),
        h('div.dv', h('span', 'Plafond'), h('b', row.max), h('i', 'niveau max à la création')))),
    row.extrapole ? h('p', { style: { margin: '12px 0 0', fontSize: '12.5px', color: 'var(--orange)' } },
      "La table du livre s'arrête à 28 ans. Au-delà, l'application prolonge à +1 PC par an et laisse le plafond à 8 — à valider avec ton MJ. Pense aussi aux jets de déclin de l'étape « Progression » : à partir de 30 ans, tous les 2 ans, REF, MV ou CON peut perdre 1 point.") : null
  ));

  /* -- Règle de plafond -- */
  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.row.wrap',
      h('div.grow',
        h('div.tag.a', 'Contradiction du livre — à trancher avec ton MJ'),
        h('p', { style: { margin: '6px 0 0', fontSize: '13px', color: 'var(--txt-2)', lineHeight: 1.6 } },
          "Le livre donne deux plafonds différents. La table de l'âge fixe un « Niv. Comp. Max » (ici ", h('b', { class: 'acid' }, row.max),
          ") et l'exemple de création le respecte. Mais le chapitre Compétences écrit aussi : « vous avez droit à une compétence à 5 qui représentera votre spécialité et toutes vos autres compétences ne pourront dépasser 3 ». Choisis la lecture que ta table applique.")),
      h('button.btn' + (ch.regleStricte ? '.p' : '.g') + '.sm', {
        onclick: () => { ch.regleStricte = !ch.regleStricte; STORE.save(ch); rr(); }
      }, ch.regleStricte ? 'Règle stricte : ACTIVE' : 'Règle stricte : inactive')),
    ch.regleStricte ? h('div.row.wrap', { style: { marginTop: '12px' } },
      h('span.tag', 'Spécialité (seule autorisée à 5)'),
      h('select', {
        style: { maxWidth: '280px' },
        onchange: e => { ch.specialite = e.target.value || null; STORE.save(ch); rr(); }
      }, h('option', { value: '' }, '— aucune —'),
        ...(ch.competences || []).map(s => h('option', { value: s.nom, selected: ch.specialite === s.nom }, s.nom)))) : null
  ));

  /* -- Liste des compétences -- */
  const state = stepSkills.f || (stepSkills.f = { q: '', carac: '', only: false });
  const listHost = h('div.sk-list');

  function renderList() {
    clear(listHost);
    const q = noAcc(state.q);
    let items = DB.skills.filter(s => {
      if (state.carac && (s.carac || '—') !== state.carac) return false;
      if (q && !noAcc(s.nom).includes(q) && !noAcc(s.desc || '').includes(q)) return false;
      if (state.only && !(ch.competences || []).some(c => c.nom === s.nom)) return false;
      return true;
    });
    if (!items.length) { listHost.appendChild(h('p.muted', { style: { padding: '14px' } }, 'Aucune compétence ne correspond.')); return; }
    items.forEach(def => {
      const cur = (ch.competences || []).find(c => c.nom === def.nom);
      const niv = cur ? cur.niv : 0;
      const cap = RULES.skillCap(ch, def.nom);
      const co = def.coeff || 1;
      const reste = RULES.derived(ch).pcReste;
      const set = nv => {
        nv = clamp(nv, 0, cap);
        let list = ch.competences || (ch.competences = []);
        const i = list.findIndex(c => c.nom === def.nom);
        if (nv === 0) { if (i >= 0) list.splice(i, 1); }
        else if (i >= 0) list[i].niv = nv;
        else list.push({ nom: def.nom, niv: nv, spec: '' });
        list.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
        if (ch.specialite && !list.some(c => c.nom === ch.specialite)) ch.specialite = null;
        STORE.save(ch); renderList(); refreshBudget();
      };
      const el = h('div.sk' + (niv > 0 ? '.has' : ''),
        h('div.nm', h('b', def.nom),
          h('div.mt',
            h('span', def.carac || 'aucune carac'),
            co > 1 ? h('em', 'coeff ×' + co) : null,
            def.specialisable ? h('em', 'à préciser') : null,
            h('span', { style: { color: 'var(--txt-4)' } }, (def.desc || '').slice(0, 78) + ((def.desc || '').length > 78 ? '…' : '')))),
        h('div.ctl',
          h('button', { onclick: () => set(niv - 1), disabled: niv <= 0 }, '−'),
          h('span.v', { style: niv ? { color: 'var(--acid)' } : null }, niv),
          h('button', { onclick: () => set(niv + 1), disabled: niv >= cap || reste < co }, '+'),
          h('span.tot', niv ? RULES.skillCost(def.nom, niv) + ' pt' : ''))
      );
      if (niv > 0 && def.specialisable) {
        el.appendChild(h('div.spec', h('input', {
          type: 'text', value: (cur && cur.spec) || '', placeholder: def.nom === 'ARTS MARTIAUX' ? 'Style : Kung Fu, Judo, Karaté…' : 'Précise le domaine (ex. : Roller, Russe, Guitare…)',
          oninput: e => { const c = ch.competences.find(x => x.nom === def.nom); if (c) { c.spec = e.target.value; STORE.save(ch); } }
        })));
      }
      listHost.appendChild(el);
    });
  }
  const bHost = h('div');
  function refreshBudget() { clear(bHost); bHost.appendChild(budgetBar(ch, ['pc', 'caracs'])); }

  const caracSel = h('select', { style: { maxWidth: '150px' }, onchange: e => { state.carac = e.target.value; renderList(); } },
    h('option', { value: '' }, 'Toutes caracs'),
    ...['INT', 'REF', 'TECH', 'EMP', 'CON', 'SF', 'BT', '—'].map(c => h('option', { value: c, selected: state.carac === c }, c)));

  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.panel-h', h('h3', 'Étape 4 — Compétences'),
      h('span.chip.a', `${dv.pcDepense} / ${dv.pcTotal} points`)),
    h('p', { style: { margin: '0 0 12px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      "Un point de compétence = un niveau (× le coefficient de la compétence : Adrénaline coûte double et plafonne à 2 à la création). Il n'y a plus de compétences de carrière : place-les où tu veux. Rappel : pas de jet possible dans une compétence d'INT où tu n'as investi aucun point."),
    h('div.sk-filter',
      h('input', { type: 'search', placeholder: 'Chercher une compétence…', style: { maxWidth: '260px' }, oninput: e => { state.q = e.target.value; renderList(); } }),
      caracSel,
      h('span.chip' + (state.only ? '.a' : '') + '.btnlike', { onclick: e => { state.only = !state.only; e.target.classList.toggle('a'); renderList(); } }, 'Mes compétences seulement'),
      h('div.sp'),
      h('button.btn.g.xs', { onclick: () => { ch.competences = []; ch.specialite = null; STORE.save(ch); rr(); } }, 'Tout effacer')),
    listHost
  ));
  renderList();
  return box;
}

/* ============================================================
   ÉTAPE 5 — ÉVÉNEMENTS DE LA VIE
   ============================================================ */
function stepLifepath(ch, rr) {
  const box = h('div');
  box.appendChild(budgetBar(ch, ['ev']));
  const dv = RULES.derived(ch);
  const done = (ch.evenements || []).length;

  const host = h('div');
  function renderEv() {
    clear(host);
    if (!(ch.evenements || []).length) {
      host.appendChild(h('p.muted', { style: { padding: '10px 0' } }, "Aucun événement tiré. Lance les dés : une année, un jet sur la table 1A, puis les tables enchaînées automatiquement."));
      return;
    }
    ch.evenements.forEach((ev, i) => {
      const bd = h('div.bd');
      ev.etapes.forEach((s, j) => {
        if (j === 0) bd.appendChild(h('span', s.texte));
        else bd.appendChild(h('span.st', h('b', `${s.titre} — ${s.des} : ${s.jet}`), s.texte));
      });
      host.appendChild(h('div.ev',
        h('div.row',
          h('span.yr', `${ev.annee} ans`),
          h('span.tag', `1A : ${ev.etapes[0].jet}`),
          h('div.sp'),
          h('button.btn.g.xs', { onclick: () => { ch.evenements[i] = rollLifeYear(ev.annee); STORE.save(ch); renderEv(); } }, 'Relancer'),
          h('button.btn.d.xs', { onclick: () => { ch.evenements.splice(i, 1); STORE.save(ch); renderEv(); } }, '✕')),
        bd));
    });
  }

  const rollAll = () => {
    ch.evenements = [];
    for (let a = 14; a <= ch.age; a++) ch.evenements.push(rollLifeYear(a));
    STORE.save(ch); renderEv(); toast(`${ch.evenements.length} années tirées.`, 'ok');
  };
  const rollNext = () => {
    const a = 14 + (ch.evenements || []).length;
    if (a > ch.age) return toast("Toutes les années sont déjà tirées.", 'no');
    (ch.evenements || (ch.evenements = [])).push(rollLifeYear(a));
    STORE.save(ch); renderEv();
  };

  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Étape 5 — Événements de la vie'),
      h('span.chip' + (done >= dv.nbEvenements ? '.g' : '.a'), `${done} / ${dv.nbEvenements} années`)),
    h('p', { style: { margin: '0 0 14px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      DB.lifepath.regle || "Pour chaque année au-delà de la quatorzième, effectuez un jet sur les tables des événements de la vie. Un personnage de quatorze ans fait aussi un jet."),
    h('div.row.wrap',
      h('button.btn.p', { onclick: rollAll }, `Tirer les ${dv.nbEvenements} années`),
      h('button.btn.g', { onclick: rollNext }, 'Tirer l’année suivante'),
      h('button.btn.g', { onclick: () => manualEvent(ch, renderEv) }, 'Ajouter à la main'),
      (ch.evenements || []).length ? h('button.btn.d.sm', { onclick: () => confirmer('Effacer', "Supprimer tous les événements tirés ?", () => { ch.evenements = []; STORE.save(ch); renderEv(); }) }, 'Effacer') : null),
    h('div', { style: { marginTop: '18px' } }, host)
  ));
  renderEv();

  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.tag.a', 'À faire de ces résultats'),
    h('p', { style: { margin: '8px 0 0', fontSize: '13px', color: 'var(--txt-2)', lineHeight: 1.65 } },
      "Ces tirages ne modifient aucune valeur chiffrée : ce sont des accroches de background. Amis, ennemis et contacts obtenus ici sont à distinguer des avantages ", h('em', { class: 'cy' }, 'Ami'), ", ", h('em', { class: 'cy' }, 'Contact'), " et ", h('em', { class: 'cy' }, 'Ennemi'),
      " achetés en PA à l'étape 6 — ceux-là ont un effet mécanique. Si un résultat te donne un casier judiciaire ou une vieille blessure, le défaut correspondant existe à l'étape 6 et le Codex détaille les annexes 4 et 5.")));
  return box;
}

function manualEvent(ch, cb) {
  let annee = 14 + (ch.evenements || []).length, txt = '';
  modal({
    title: 'Événement manuel',
    body: h('div',
      h('label.fl', h('span.lb', 'Année (âge)'), h('input', { type: 'number', value: annee, min: 14, oninput: e => annee = parseInt(e.target.value) || 14 })),
      h('label.fl', { style: { marginBottom: 0 } }, h('span.lb', 'Événement'), h('textarea', { placeholder: "Ce qui s'est passé cette année-là.", oninput: e => txt = e.target.value }))),
    actions: [{ label: 'Annuler' }, {
      label: 'Ajouter', cls: '.p', fn: () => {
        if (!txt.trim()) return false;
        (ch.evenements || (ch.evenements = [])).push({ annee, etapes: [{ table: 'manuel', titre: 'Saisi à la main', des: '—', jet: '—', texte: txt.trim() }] });
        ch.evenements.sort((a, b) => a.annee - b.annee);
        STORE.save(ch); cb();
      }
    }]
  });
}

/* ============================================================
   ÉTAPE 6 — AVANTAGES & DÉFAUTS
   ============================================================ */
function stepTraits(ch, rr) {
  const box = h('div');
  const bHost = h('div');
  function refresh() { clear(bHost); bHost.appendChild(budgetBar(ch, ['pa'])); }
  box.appendChild(bHost); refresh();

  const state = stepTraits.f || (stepTraits.f = { q: '', tab: 'avantage' });
  const host = h('div');

  function has(nom) { return (ch.traits || []).find(t => t.nom === nom); }
  function setTrait(def, cout) {
    let list = ch.traits || (ch.traits = []);
    const i = list.findIndex(t => t.nom === def.nom);
    if (cout === null) { if (i >= 0) list.splice(i, 1); }
    else {
      const rec = { nom: def.nom, type: def.type, cout, table: def.table || null };
      if (i >= 0) list[i] = rec; else list.push(rec);
    }
    STORE.save(ch); renderList(); refresh();
  }

  function renderList() {
    clear(host);
    const src = state.tab === 'avantage' ? DB.advantages : DB.defects;
    const q = noAcc(state.q);
    const items = src.filter(t => !q || noAcc(t.nom).includes(q) || noAcc(t.desc || '').includes(q));
    const grid = h('div.gauto');
    items.forEach(def => {
      const cur = has(def.nom);
      const el = h('div.tr' + (cur ? '.on' : '') + (def.type === 'defaut' ? '.def' : ''));
      const open = h('div.bd', { html: md(def.desc) });
      open.style.display = 'none';
      el.appendChild(h('div.h', {
        onclick: () => { open.style.display = open.style.display === 'none' ? 'block' : 'none'; }
      }, h('b', def.nom), h('span.chip' + (def.type === 'defaut' ? '.m' : '.a'), def.cout_texte || (def.couts || []).join(', ')),
        def.table ? h('span.chip.c', 'annexe') : null));
      const lv = h('div.lv');
      (def.couts || []).forEach(c => {
        lv.appendChild(h('span.chip' + (cur && cur.cout === c ? (def.type === 'defaut' ? '.m' : '.a') : '') + '.btnlike', {
          onclick: () => setTrait(def, cur && cur.cout === c ? null : c)
        }, (c > 0 ? '+' : '') + c + ' PA'));
      });
      if (cur) lv.appendChild(h('span.chip.r.btnlike', { onclick: () => setTrait(def, null) }, 'Retirer'));
      el.appendChild(lv);
      el.appendChild(open);
      if ((def.paliers || []).length) {
        const p = h('div', { style: { marginTop: '8px' } });
        def.paliers.forEach(pl => p.appendChild(h('p', { style: { margin: '0 0 5px', fontSize: '12.5px', color: 'var(--txt-3)' } },
          h('b', { class: 'acid' }, (pl.cout > 0 ? '+' : '') + pl.cout + ' PA — '), pl.effet)));
        open.appendChild(p);
      }
      if (def.table) open.appendChild(h('button.btn.g.xs', { style: { marginTop: '8px' }, onclick: () => go('codex/annexes') }, 'Voir la table de coût dans le Codex'));
      grid.appendChild(el);
    });
    host.appendChild(grid);
  }

  /* Panier */
  const cart = h('div');
  function renderCart() {
    clear(cart);
    const list = ch.traits || [];
    if (!list.length) { cart.appendChild(h('p.muted', { style: { fontSize: '13px', margin: 0 } }, 'Aucun avantage ni défaut.')); return; }
    list.forEach((t, i) => cart.appendChild(h('div.cart-line',
      h('span.chip' + (t.type === 'defaut' ? '.m' : '.a'), t.type === 'defaut' ? 'D' : 'A'),
      h('span.grow', t.nom),
      h('span.pr', (t.cout > 0 ? '+' : '') + t.cout + ' PA'),
      h('button.btn.d.xs', { onclick: () => { ch.traits.splice(i, 1); STORE.save(ch); renderCart(); renderList(); refresh(); } }, '✕'))));
  }

  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Étape 6 — Avantages & Défauts')),
    h('p', { style: { margin: '0 0 14px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      `Tu disposes de ${RULES.PA_START} points d'atouts (PA) au départ. Un avantage coûte des PA, un défaut en rapporte. Maximum ${RULES.DEF_MAX_COUNT} défauts, pour ${RULES.DEF_MAX_POINTS} points de défauts au total. Clique sur un nom pour lire l'entrée complète, sur une valeur en PA pour la prendre.`),
    h('div.row.wrap', { style: { marginBottom: '12px' } },
      h('span.chip' + (state.tab === 'avantage' ? '.a' : '') + '.btnlike', { onclick: () => { state.tab = 'avantage'; rr(); } }, `Avantages (${DB.advantages.length})`),
      h('span.chip' + (state.tab === 'defaut' ? '.m' : '') + '.btnlike', { onclick: () => { state.tab = 'defaut'; rr(); } }, `Défauts (${DB.defects.length})`),
      h('input', { type: 'search', placeholder: 'Chercher…', style: { maxWidth: '220px' }, value: state.q, oninput: e => { state.q = e.target.value; renderList(); } })),
    host
  ));
  renderList();

  const cartPanel = h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.panel-h', h('h3', 'Sélection')), cart);
  renderCart();
  box.appendChild(cartPanel);
  return box;
}

/* ============================================================
   ÉTAPE 7 — ARGENT DE DÉPART
   ============================================================ */
function stepMoney(ch, rr) {
  const box = h('div');
  box.appendChild(budgetBar(ch, ['argent', 'caracs']));
  const dv = RULES.derived(ch);
  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Étape 7 — Argent de départ')),
    h('p', { style: { margin: '0 0 16px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      "« Faites la somme (INT + BT) et multipliez par 1000. Ce sont les €urodollars que le personnage a mis de côté pour se payer des armes, des implants, etc. »"),
    h('div.dv-grid',
      h('div.dv', h('span', 'INT'), h('b', ch.caracs.INT), h('i', 'Intelligence')),
      h('div.dv', h('span', 'BT'), h('b', ch.caracs.BT), h('i', 'Beauté')),
      h('div.dv', h('span', 'Sacrifice'), h('b', ch.sacrifice || 0), h('i', '× 1 000 €$')),
      h('div.dv', h('span', 'Total'), h('b', { style: { color: 'var(--acid)' } }, eb(dv.argent)), h('i', `(${ch.caracs.INT} + ${ch.caracs.BT}) × 1000${ch.sacrifice ? ' + ' + (ch.sacrifice * 1000) : ''}`)),
      h('div.dv', h('span', 'Déjà dépensé'), h('b', eb(dv.depense)), h('i', 'achats étape 8')),
      h('div.dv', h('span', 'Disponible'), h('b', { style: { color: dv.reste < 0 ? 'var(--red)' : 'var(--green)' } }, eb(dv.reste)), h('i', 'reste à dépenser'))),
    h('div.row.wrap', { style: { marginTop: '16px' } },
      h('button.btn.g.sm', { onclick: () => { ch.etape = 2; STORE.save(ch); rr(true); } }, 'Retourner ajuster INT / BT / sacrifice'),
      h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', margin: 0 } },
        h('span.tag', 'Dépense libre (loyer, permis, divers)'),
        h('input', { type: 'number', style: { maxWidth: '130px' }, value: ch.depensesLibres || 0, oninput: e => { ch.depensesLibres = Math.max(0, parseInt(e.target.value) || 0); STORE.save(ch); }, onchange: () => rr() })))
  ));
  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.tag.a', 'Rappel de l’étape 8 du livre'),
    h('p', { style: { margin: '8px 0 0', fontSize: '13.5px', color: 'var(--txt-2)', lineHeight: 1.65 } },
      "« Pensez maintenant à investir dans 3 choses : une armure, une arme, un peu de cyber. Pour les armes, ne pas oublier d'acheter les permis ; pour le cyber, bien penser à réduire votre Empathie (EMP) pour chaque tranche de 10 points d'humanité perdus. Bien noter les valeurs de défense des armures et pensez à prendre des munitions. » L'application suit l'humanité automatiquement à l'étape suivante.")));
  return box;
}

/* ============================================================
   ÉTAPE 8 — ACHATS
   ============================================================ */
const SHOP_TABS = [
  { id: 'armor', t: 'Armures' },
  { id: 'weapons', t: 'Armes' },
  { id: 'ammo', t: 'Munitions' },
  { id: 'acc', t: 'Accessoires' },
  { id: 'equip', t: 'Équipement' },
  { id: 'cyber', t: 'Cybernétique' },
  { id: 'net', t: 'Net' },
  { id: 'arts', t: 'Arts martiaux' }
];

function stepShop(ch, rr) {
  const box = h('div');
  const bHost = h('div');
  function refresh() { clear(bHost); bHost.appendChild(budgetBar(ch, ['argent', 'hum'])); }
  box.appendChild(bHost); refresh();

  const state = stepShop.f || (stepShop.f = { tab: 'armor', q: '', cat: '', limit: 60 });
  const host = h('div');
  const cartHost = h('div');

  const addItem = (kind, o) => {
    if (kind === 'cyber') {
      // chaque pièce reste une ligne distincte : ses options lui appartiennent
      (ch.cyber || (ch.cyber = [])).push(Object.assign({ qte: 1 }, o));
    } else {
      const list = ch.inventaire || (ch.inventaire = []);
      const ex = list.find(x => x.nom === o.nom && x.type === o.type);
      if (ex) ex.qte = (ex.qte || 1) + 1; else list.push(Object.assign({ qte: 1 }, o));
    }
    STORE.save(ch); renderCart(); refresh();
    toast(o.nom + ' ajouté.', 'ok');
  };

  function itemRow(o) {
    return h('div.item',
      h('div.ib', h('b', o.nom),
        o.meta && o.meta.length ? h('div.mt', ...o.meta.filter(Boolean).map(m => h('span', m))) : null,
        o.desc ? h('div.ds', o.desc.length > 220 ? o.desc.slice(0, 220) + '…' : o.desc) : null),
      h('div.ia',
        h('span.pr', o.prixTexte || eb(o.prix)),
        o.hum ? h('span.hu', 'Humanité ' + o.hum) : null,
        h('button.btn.p.xs', { onclick: o.add, disabled: o.prix === null || o.prix === undefined }, 'Acheter'))
    );
  }

  function renderShop() {
    clear(host);
    const q = noAcc(state.q);
    const filt = (arr, fields, catField) => arr.filter(x => {
      if (state.cat && catField && x[catField] !== state.cat) return false;
      if (!q) return true;
      return fields.some(f => noAcc(String(x[f] || '')).includes(q));
    });
    let rows = [], cats = [], note = null;

    if (state.tab === 'armor') {
      cats = Array.from(new Set(DB.armor.armures.map(a => a.categorie)));
      rows = filt(DB.armor.armures, ['nom', 'desc'], 'categorie').map(a => itemRow({
        nom: a.nom, prix: a.prix, prixTexte: a.prix !== null ? eb(a.prix) : (a.prix_texte || '—'),
        hum: a.humanite, desc: a.desc,
        meta: [a.categorie, a.sp ? 'PA ' + a.sp : null, a.ev ? 'EV ' + a.ev : null, a.zones],
        add: () => addItem('inv', { type: 'armure', nom: a.nom, prix: a.prix || 0, sp: a.sp, zones: a.zones, humanite: a.humanite, humanite_moy: null })
      }));
      note = DB.armor.regles.superposition;
    } else if (state.tab === 'weapons') {
      cats = Array.from(new Set(DB.weapons.map(a => a.categorie)));
      rows = filt(DB.weapons, ['nom', 'categorie', 'calibre'], 'categorie').map(w => itemRow({
        nom: w.nom, prix: w.prix, prixTexte: w.prix !== null ? eb(w.prix) : (w.prix_texte || '—'),
        meta: [w.categorie, w.prec ? 'Préc ' + w.prec : null, w.degats ? 'Dég ' + w.degats : null, w.calibre,
          w.chargeur ? 'Ch ' + w.chargeur : null, w.cadence ? 'Cad ' + w.cadence : null, w.portee, w.dispo ? 'Dispo ' + w.dispo : null,
          w.dissimulation ? 'Dissim ' + w.dissimulation : null, w.fiabilite],
        desc: w.notes,
        add: () => addItem('inv', { type: 'arme', nom: w.nom, prix: w.prix || 0, prec: w.prec, degats: w.degats, calibre: w.calibre, chargeur: w.chargeur, cadence: w.cadence, portee: w.portee })
      }));
    } else if (state.tab === 'ammo') {
      rows = filt(DB.ammo.munitions, ['nom', 'type', 'effet'], null).map(m => itemRow({
        nom: m.nom, prix: m.prix, prixTexte: m.prix !== null ? eb(m.prix) : (m.prix_texte || '—'),
        meta: [m.type], desc: m.effet,
        add: () => addItem('inv', { type: 'munition', nom: m.nom, prix: m.prix || 0, effet: m.effet })
      }));
    } else if (state.tab === 'acc') {
      const all = DB.weapon_accessories.accessoires.concat(DB.weapon_accessories.montures.map(m => Object.assign({ categorie: 'Montures d’armes' }, m)));
      cats = Array.from(new Set(all.map(a => a.categorie)));
      rows = filt(all, ['nom', 'notes', 'desc'], 'categorie').map(a => itemRow({
        nom: a.nom, prix: a.prix, prixTexte: a.prix !== null ? eb(a.prix) : (a.prix_texte || '—'),
        meta: [a.categorie], desc: a.notes || a.desc,
        add: () => addItem('inv', { type: 'accessoire', nom: a.nom, prix: a.prix || 0, notes: a.notes || a.desc })
      }));
    } else if (state.tab === 'equip') {
      cats = Array.from(new Set(DB.equipment.map(a => a.categorie)));
      rows = filt(DB.equipment, ['nom', 'desc'], 'categorie').map(e => itemRow({
        nom: e.nom, prix: e.prix, prixTexte: e.prix_texte || eb(e.prix),
        meta: [e.categorie], desc: e.desc,
        add: () => addItem('inv', { type: 'equipement', nom: e.nom, prix: e.prix || 0, notes: e.desc })
      }));
    } else if (state.tab === 'cyber') {
      const bases = DB.cyberware.filter(c => c.role !== 'option');
      cats = Array.from(new Set(bases.map(a => a.categorie)));
      rows = filt(bases, ['nom', 'desc', 'effets', 'sous_categorie'], 'categorie').map(c => itemRow({
        nom: c.nom, prix: c.prix, prixTexte: c.prix !== null ? eb(c.prix) : (c.prix_texte || '—'),
        hum: c.humanite, desc: (c.effets ? '⚙ ' + c.effets + '\n' : '') + (c.desc || ''),
        meta: [c.categorie, c.sous_categorie, c.taille_chir ? 'Chir. ' + c.taille_chir : null,
          c.requiert ? 'Requiert : ' + c.requiert : null,
          (c.slots !== null && c.slots !== undefined) ? `${c.slots} emplacement${c.slots > 1 ? 's' : ''} d'options` : null],
        add: () => addItem('cyber', {
          type: 'cyber', nom: c.nom, prix: c.prix || 0, humanite: c.humanite, humanite_moy: c.humanite_moy,
          categorie: c.categorie, effets: c.effets, slots: c.slots === undefined ? null : c.slots,
          accepte: c.accepte || [], options: []
        })
      }));
      note = "Cet onglet ne liste que les pièces qui s'installent seules. Les options — vérins, myomère, revêtements, optiques, puces… — ne s'achètent pas ici : elles se posent depuis la pièce qui les accueille, dans le panier ci-dessous, dans la limite d'emplacements du livre. La perte d'humanité affichée est celle du livre ; l'application compte la moyenne des dés pour le suivi (2D6 → 7).";
    } else if (state.tab === 'net') {
      /* Programmes, cyberconsoles, ordinateurs et options de ports du Livre du Net */
      const H = DB.net_hardware;
      const all = DB.net_programs.map(p => ({
        nom: p.nom, cat: 'Programme — ' + p.classe, prix: p.prix,
        prixTexte: p.prix_texte ? p.prix_texte + ' €$' : (p.prix !== null ? eb(p.prix) : '—'),
        desc: (p.fonction ? '⚙ ' + p.fonction + '\n' : '') + (p.desc || ''),
        meta: ['Programme', p.classe, 'Force ' + (p.force_texte || p.force || '—'),
          'UM ' + (p.um_texte || p.um || '—'), p.source && 'Source ' + p.source],
        item: { type: 'programme', classe: p.classe, force: p.force, um: p.um, fonction: p.fonction }
      })).concat(H.consoles.map(c => ({
        nom: c.nom, cat: 'Cyberconsole', prix: c.prix,
        prixTexte: c.prix_texte ? c.prix_texte + ' €$' : (c.prix !== null ? eb(c.prix) : '—'),
        desc: c.detail,
        meta: ['Cyberconsole', 'Vitesse ' + (c.vitesse === null || c.vitesse === undefined ? '—' : c.vitesse),
          'Mémoire ' + (c.memoire_texte || c.memoire || '—'),
          'Mur ' + (c.mur === null || c.mur === undefined ? '—' : c.mur), 'Ports ' + (c.ports || '—')],
        item: { type: 'console', vitesse: c.vitesse, memoire: c.memoire, mur: c.mur, ports: c.ports }
      }))).concat(H.ordinateurs.map(o => ({
        nom: o.nom, cat: 'Ordinateur', prix: o.prix,
        prixTexte: o.prix_texte ? o.prix_texte + ' €$' : (o.prix !== null ? eb(o.prix) : '—'),
        desc: o.detail, meta: ['Ordinateur'].concat(Object.entries(o.caracs || {}).map(([k, v]) => k + ' ' + v)),
        item: { type: 'ordinateur' }
      }))).concat(H.options.map(o => ({
        nom: o.nom, cat: 'Option de port — ' + (o.type || 'Autre'), prix: o.prix,
        prixTexte: o.prix_texte || (o.prix !== null ? eb(o.prix) : '—'),
        desc: o.detail, meta: ['Option de port', o.type, 'Port ' + (o.port_texte || o.port || '—')],
        item: { type: 'option-net', portOpt: o.port }
      })));
      cats = Array.from(new Set(all.map(a => a.cat)));
      rows = filt(all, ['nom', 'desc'], 'cat').map(a => itemRow({
        nom: a.nom, prix: a.prix, prixTexte: a.prixTexte, meta: a.meta, desc: a.desc,
        add: () => addItem('inv', Object.assign({ nom: a.nom, prix: a.prix || 0 }, a.item))
      }));
      note = "Livre du Net. Les programmes occupent de la mémoire (UM) sur la console : à toi de vérifier "
        + "que la somme des UM tient dans la mémoire de ton cybermodem. Les entrées sans prix chiffré "
        + "(« Variable », « NA », prix au niveau ou au mètre) ne sont pas achetables ici : note-les à la main.";
    } else if (state.tab === 'arts') {
      cats = Array.from(new Set(DB.martial_arts.styles.map(a => a.famille)));
      rows = filt(DB.martial_arts.styles, ['nom', 'desc'], 'famille').map(s => {
        const mv = Object.entries(s.manoeuvres || {}).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`);
        return h('div.item',
          h('div.ib', h('b', s.nom),
            h('div.mt', h('span', s.famille), h('em', 'PC ' + (s.multiplicateur_pc || '×1')), ...mv.map(m => h('span', m))),
            s.desc ? h('div.ds', s.desc.length > 240 ? s.desc.slice(0, 240) + '…' : s.desc) : null),
          h('div.ia', h('button.btn' + ((ch.arts || []).some(a => a.nom === s.nom) ? '.d' : '.p') + '.xs', {
            onclick: () => {
              ch.arts = ch.arts || [];
              const i = ch.arts.findIndex(a => a.nom === s.nom);
              if (i >= 0) ch.arts.splice(i, 1); else ch.arts.push({ nom: s.nom, famille: s.famille, mult: s.multiplicateur_pc, manoeuvres: s.manoeuvres });
              STORE.save(ch); renderShop(); renderCart();
            }
          }, (ch.arts || []).some(a => a.nom === s.nom) ? 'Retirer' : 'Apprendre')));
      });
      note = "Les styles se prennent via la compétence ARTS MARTIAUX (étape 4) : le style choisi ici précise laquelle. " + (DB.martial_arts.regles.attaques_clef || '').slice(0, 220);
    }

    /* Filtres */
    const catSel = cats.length ? h('select', { style: { maxWidth: '230px' }, onchange: e => { state.cat = e.target.value; state.limit = 60; renderShop(); } },
      h('option', { value: '' }, 'Toutes les catégories'),
      ...cats.map(c => h('option', { value: c, selected: state.cat === c }, c))) : null;

    host.appendChild(h('div.row.wrap', { style: { marginBottom: '10px' } },
      h('input', { type: 'search', placeholder: 'Chercher…', value: state.q, style: { maxWidth: '240px' }, oninput: e => { state.q = e.target.value; state.limit = 60; renderShop(); } }),
      catSel, h('div.sp'), h('span.chip', rows.length + ' résultat' + (rows.length > 1 ? 's' : ''))));
    if (note) host.appendChild(h('p', { style: { margin: '0 0 12px', fontSize: '12.5px', color: 'var(--txt-3)', lineHeight: 1.6 } }, note));

    const shown = rows.slice(0, state.limit);
    shown.forEach(r => host.appendChild(r));
    if (rows.length > state.limit) host.appendChild(h('button.btn.g.wide', { style: { marginTop: '10px' }, onclick: () => { state.limit += 120; renderShop(); } },
      `Afficher les ${rows.length - state.limit} suivants`));
    if (!rows.length) host.appendChild(h('p.muted', { style: { padding: '14px 0' } }, 'Aucun résultat.'));
  }

  function renderCart() {
    clear(cartHost);
    const dv = RULES.derived(ch);

    /* --- Cybernétique : chaque pièce avec ses options --- */
    if ((ch.cyber || []).length) {
      cartHost.appendChild(h('div.tag.a', { style: { margin: '12px 0 6px', display: 'inline-block' } }, 'Cybernétique installée'));
      ch.cyber.forEach((rig, i) => {
        const max = RULES.slotsMax(rig), used = RULES.slotsUsed(rig);
        const libre = max === null ? null : max - used;
        const box = h('div.rig',
          h('div.rh',
            h('b', rig.nom),
            rig.humanite ? h('span.chip.m', 'H ' + rig.humanite) : null,
            h('span.slots' + (max !== null && libre <= 0 ? (libre < 0 ? '.over' : '.full') : ''),
              max === null ? 'options non limitées' : `${used} / ${max} emplacement${max > 1 ? 's' : ''}`),
            h('span.pr', { style: { marginLeft: 'auto', fontFamily: 'var(--f-tab)', fontWeight: 700 } }, eb(rig.prix || 0)),
            (rig.accepte || []).length ? h('button.btn.xs', {
              disabled: max !== null && libre <= 0,
              onclick: () => optionPicker(ch, rig, () => { renderCart(); refresh(); })
            }, '+ Option') : null,
            h('button.btn.d.xs', { onclick: () => { ch.cyber.splice(i, 1); STORE.save(ch); renderCart(); refresh(); } }, 'Retirer')));
        if ((rig.options || []).length) {
          const ol = h('div.opts');
          rig.options.forEach((o, j) => ol.appendChild(h('div.opt',
            h('span.grow', o.nom),
            h('span.sl', (o.cout_slot === 0 ? 'gratuit' : (o.cout_slot === 0.5 ? '½ empl.' : (o.cout_slot || 1) + ' empl.'))),
            o.humanite ? h('span.chip.m', 'H ' + o.humanite) : null,
            h('span.pr', eb(o.prix || 0)),
            h('button.btn.d.xs', { onclick: () => { rig.options.splice(j, 1); STORE.save(ch); renderCart(); refresh(); } }, '✕'))));
          box.appendChild(ol);
        } else if ((rig.accepte || []).length) {
          box.appendChild(h('div.none', `Aucune option installée. Cette pièce en accepte ${max === null ? 'un nombre non limité par le livre' : max}.`));
        }
        cartHost.appendChild(box);
      });
    }

    /* --- Équipement --- */
    if ((ch.inventaire || []).length) {
      cartHost.appendChild(h('div.tag.a', { style: { margin: '14px 0 6px', display: 'inline-block' } }, 'Équipement'));
      ch.inventaire.forEach((it, i) => cartHost.appendChild(h('div.cart-line',
        h('span.chip', it.type),
        h('span.grow', it.nom, it.qte > 1 ? h('b', ' ×' + it.qte) : null),
        h('span.pr', eb((it.prix || 0) * (it.qte || 1))),
        h('button.btn.g.xs', { onclick: () => { it.qte = (it.qte || 1) + 1; STORE.save(ch); renderCart(); refresh(); } }, '+'),
        h('button.btn.d.xs', {
          onclick: () => {
            if ((it.qte || 1) > 1) it.qte--; else ch.inventaire.splice(i, 1);
            STORE.save(ch); renderCart(); refresh();
          }
        }, '−'))));
    }
    if (ch.arts && ch.arts.length) {
      cartHost.appendChild(h('div.tag.a', { style: { margin: '12px 0 6px' } }, 'Arts martiaux'));
      ch.arts.forEach((a, i) => cartHost.appendChild(h('div.cart-line', h('span.grow', a.nom),
        h('span.chip.c', 'PC ' + (a.mult || '×1')),
        h('button.btn.d.xs', { onclick: () => { ch.arts.splice(i, 1); STORE.save(ch); renderCart(); } }, '✕'))));
    }
    if (!(ch.cyber || []).length && !(ch.inventaire || []).length && !(ch.arts || []).length)
      cartHost.appendChild(h('p.muted', { style: { fontSize: '13px', margin: 0 } }, 'Rien acheté pour le moment.'));

    cartHost.appendChild(h('div.dv-grid', { style: { marginTop: '14px' } },
      h('div.dv', h('span', 'Total dépensé'), h('b', eb(dv.depense))),
      h('div.dv', h('span', 'Disponible'), h('b', { style: { color: dv.reste < 0 ? 'var(--red)' : 'var(--green)' } }, eb(dv.reste))),
      h('div.dv', h('span', 'Humanité perdue'), h('b', { style: { color: dv.humPerdue ? 'var(--mag)' : null } }, dv.humPerdue), h('i', `sur ${dv.humMax}`)),
      h('div.dv', h('span', 'EMP effective'), h('b', { style: { color: dv.empPerte ? 'var(--red)' : null } }, dv.empAct), h('i', dv.empPerte ? `−${dv.empPerte} par la cyber` : 'intacte'))));
    if (dv.empPerte > 0) cartHost.appendChild(h('p', { style: { margin: '10px 0 0', fontSize: '12.5px', color: 'var(--orange)', lineHeight: 1.6 } },
      `Chaque tranche de 10 points d'humanité perdue retire 1 point d'EMP. Ton EMP de base ${ch.caracs.EMP} tombe à ${dv.empAct} : les compétences liées à l'EMP (Baratin & Persuasion, Séduction, Commandement, Perception Humaine, Interview, Étiquette, Performance) en souffrent.`));
    cartHost.appendChild(h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '12px' } },
      h('span.tag', 'Correction manuelle d’humanité'),
      h('input', { type: 'number', style: { maxWidth: '110px' }, value: ch.humaniteManuelle || 0, oninput: e => { ch.humaniteManuelle = parseInt(e.target.value) || 0; STORE.save(ch); renderCart(); refresh(); } })));
  }

  box.appendChild(h('div.panel.rise',
    h('div.panel-h', h('h3', 'Étape 8 — Achats')),
    h('div.shop-cat', ...SHOP_TABS.map(t =>
      h('span.chip' + (state.tab === t.id ? '.a' : '') + '.btnlike', { onclick: () => { state.tab = t.id; state.cat = ''; state.q = ''; state.limit = 60; renderShop(); } }, t.t))),
    host));
  renderShop();

  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } }, h('div.panel-h', h('h3', 'Panier')), cartHost));
  renderCart();
  return box;
}

/* ---------- Choix d'une option pour une pièce installée ---------- */
function optionPicker(ch, rig, done) {
  const familles = (DB.cyber_rules.options && DB.cyber_rules.options.familles) || [];
  const nomFamille = id => (familles.find(f => f.id === id) || {}).nom || id;
  const st = { q: '', fam: '' };
  const host = h('div');

  const draw = () => {
    clear(host);
    const max = RULES.slotsMax(rig), used = RULES.slotsUsed(rig);
    const libre = max === null ? Infinity : max - used;
    host.appendChild(h('div.row.wrap', { style: { marginBottom: '10px' } },
      h('span.chip' + (libre <= 0 && max !== null ? '.r' : '.a'),
        max === null ? 'Emplacements non limités par le livre' : `${used} / ${max} emplacements utilisés`),
      h('span.chip', rig.nom)));

    const q = noAcc(st.q);
    const items = DB.cyberware.filter(c =>
      c.role === 'option' && (rig.accepte || []).includes(c.hote)
      && (!st.fam || c.hote === st.fam)
      && (!q || noAcc(c.nom).includes(q) || noAcc(c.desc || '').includes(q) || noAcc(c.effets || '').includes(q)));

    host.appendChild(h('div.row.wrap', { style: { marginBottom: '10px' } },
      h('input', { type: 'search', placeholder: 'Chercher une option…', value: st.q, style: { maxWidth: '220px' }, oninput: e => { st.q = e.target.value; draw(); } }),
      (rig.accepte || []).length > 1 ? h('select', { style: { maxWidth: '240px' }, onchange: e => { st.fam = e.target.value; draw(); } },
        h('option', { value: '' }, 'Toutes les familles'),
        ...rig.accepte.map(f => h('option', { value: f, selected: st.fam === f }, nomFamille(f)))) : null,
      h('div.sp'), h('span.chip', items.length + ' option' + (items.length > 1 ? 's' : ''))));

    if (!items.length) { host.appendChild(h('p.muted', 'Aucune option ne correspond.')); return; }
    const list = h('div.shop-list');
    items.slice(0, 120).forEach(c => {
      const cout = (c.cout_slot === null || c.cout_slot === undefined) ? 1 : Number(c.cout_slot);
      const deja = (rig.options || []).some(o => o.nom === c.nom);
      const trop = !deja && max !== null && cout > libre;
      list.appendChild(h('div.item',
        h('div.ib', h('b', c.nom),
          h('div.mt',
            h('em', cout === 0 ? 'aucun emplacement' : cout === 0.5 ? '½ emplacement' : cout + ' emplacement' + (cout > 1 ? 's' : '')),
            h('span', nomFamille(c.hote)),
            c.taille_chir ? h('span', 'Chir. ' + c.taille_chir) : null),
          (c.effets || c.desc) ? h('div.ds', (c.effets ? '⚙ ' + c.effets + '\n' : '') + (c.desc || '').slice(0, 260)) : null),
        h('div.ia',
          h('span.pr', c.prix !== null ? eb(c.prix) : (c.prix_texte || '—')),
          c.humanite ? h('span.hu', 'Humanité ' + c.humanite) : null,
          h('button.btn' + (deja ? '.g' : '.p') + '.xs', {
            disabled: trop || deja,
            title: deja ? 'Déjà installée sur cette pièce'
              : trop ? `Il ne reste que ${libre} emplacement(s) sur ${rig.nom}` : '',
            onclick: () => {
              (rig.options || (rig.options = [])).push({
                nom: c.nom, prix: c.prix || 0, humanite: c.humanite, humanite_moy: c.humanite_moy,
                cout_slot: cout, hote: c.hote, effets: c.effets
              });
              STORE.save(ch); done(); draw();
              toast(`${c.nom} installée sur ${rig.nom}.`, 'ok');
            }
          }, deja ? '✓ Installée' : trop ? 'Plus de place' : 'Installer'))));
    });
    host.appendChild(list);
  };
  draw();

  modal({
    title: 'Options — ' + rig.nom,
    wide: true,
    body: h('div',
      h('p', { style: { margin: '0 0 12px', fontSize: '15px', color: 'var(--ink-2)', lineHeight: 1.5 } },
        (DB.cyber_rules.options && DB.cyber_rules.options.texte) ||
        "Un cybermembre peut recevoir au maximum quatre options."),
      host),
    actions: [{ label: 'Terminé', cls: '.p' }]
  });
}

/* ============================================================
   ÉTAPE 9 — DERNIÈRE TOUCHE
   ============================================================ */
function stepFinish(ch, rr) {
  const box = h('div');
  const issues = RULES.audit(ch);
  const errs = issues.filter(i => i.bad), warns = issues.filter(i => !i.bad);
  const dv = RULES.derived(ch);

  box.appendChild(h('div.panel' + (errs.length ? '' : '.acc') + '.rise',
    h('div.panel-h', h('h3', 'Contrôle de création'),
      h('span.chip' + (errs.length ? '.r' : '.g'), errs.length ? `${errs.length} blocage(s)` : 'Conforme')),
    errs.length || warns.length ? h('div',
      ...errs.map(i => h('p', { style: { margin: '0 0 7px', fontSize: '13.5px', color: '#ff9c93' } }, '■ ', i.m)),
      ...warns.map(i => h('p', { style: { margin: '0 0 7px', fontSize: '13.5px', color: 'var(--txt-3)' } }, '□ ', i.m))
    ) : h('p', { style: { margin: 0, color: 'var(--green)', fontSize: '13.5px' } },
      "Tout est conforme aux règles de New Dawn : points de caractéristiques, budget de compétences, plafonds, PA et budget d'achats.")
  ));

  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.panel-h', h('h3', 'Étape 9 — Dernière touche')),
    h('p', { style: { margin: '0 0 14px', color: 'var(--txt-2)', fontSize: '13.5px' } },
      "« Établissez une description de votre personnage à l'avance pour les autres joueurs. Et lance-toi, chomba ! »"),
    h('label.fl', h('span.lb', 'Description à lire à la table'),
      h('textarea', { placeholder: "Silhouette, voix, tics, ce qui frappe en premier.", oninput: e => { ch.description = e.target.value; STORE.save(ch); } }, ch.description || '')),
    h('label.fl', { style: { marginBottom: 0 } }, h('span.lb', 'Notes libres (secrets, objectifs, dettes)'),
      h('textarea', { placeholder: "Pour toi et ton MJ.", oninput: e => { ch.notes = e.target.value; STORE.save(ch); } }, ch.notes || ''))
  ));

  box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
    h('div.panel-h', h('h3', 'Récapitulatif')),
    h('div.dv-grid',
      h('div.dv', h('span', 'Caracs'), h('b', `${RULES.statSpent(ch)}/${RULES.pool(ch)}`)),
      h('div.dv', h('span', 'Compétences'), h('b', (ch.competences || []).length), h('i', `${dv.pcDepense}/${dv.pcTotal} pts`)),
      h('div.dv', h('span', 'Avantages'), h('b', (ch.traits || []).filter(t => t.type === 'avantage').length), h('i', `${dv.paDepense} PA`)),
      h('div.dv', h('span', 'Défauts'), h('b', RULES.defectCount(ch)), h('i', `+${dv.paTotal - RULES.PA_START} PA`)),
      h('div.dv', h('span', 'Événements'), h('b', (ch.evenements || []).length), h('i', `/ ${dv.nbEvenements} années`)),
      h('div.dv', h('span', 'Cyber'), h('b', RULES.cyberFlat(ch).length), h('i', `${dv.humPerdue} pts d'humanité`)),
      h('div.dv', h('span', 'Équipement'), h('b', (ch.inventaire || []).length), h('i', eb(dv.depense))),
      h('div.dv', h('span', 'Argent restant'), h('b', { style: { color: dv.reste < 0 ? 'var(--red)' : 'var(--green)' } }, eb(dv.reste)))),
    h('div.row.wrap', { style: { marginTop: '16px' } },
      h('button.btn.p', {
        onclick: () => {
          if (!ch.nom) return toast("Donne au moins un nom à ton personnage (étape 1).", 'no');
          ch.termine = true;
          ch.journal = ch.journal || [];
          ch.journal.push({ d: today(), t: `Création terminée — ${ch.age} ans, ${dv.pcDepense} PC dépensés, ${eb(dv.depense)} d'achats.` });
          STORE.save(ch); toast('Personnage terminé. Bonne chance, chomba.', 'ok'); go('fiche');
        }
      }, 'Terminer la création'),
      h('button.btn.g', { onclick: () => go('fiche') }, 'Voir la fiche'),
      h('button.btn.g', { onclick: () => STORE.exportOne(ch) }, 'Exporter en JSON'),
      h('button.btn.g', { onclick: () => window.print() }, 'Imprimer'))
  ));
  return box;
}

/* ============================================================
   ASSISTANT
   ============================================================ */
const STEPS = [
  { t: 'Concept', f: stepConcept },
  { t: 'Nature', f: stepNature },
  { t: 'Caracs', f: stepCaracs },
  { t: 'Compétences', f: stepSkills },
  { t: 'Vie', f: stepLifepath },
  { t: 'Atouts', f: stepTraits },
  { t: 'Argent', f: stepMoney },
  { t: 'Achats', f: stepShop },
  { t: 'Final', f: stepFinish }
];

function stepDone(ch, i) {
  const dv = RULES.derived(ch);
  switch (i) {
    case 0: return !!(ch.nom && ch.concept);
    case 1: return !!(ch.nature && ch.attitude);
    case 2: return RULES.statSpent(ch) === RULES.pool(ch);
    case 3: return (ch.competences || []).length > 0 && dv.pcReste >= 0;
    case 4: return (ch.evenements || []).length >= dv.nbEvenements;
    case 5: return (ch.traits || []).length > 0;
    case 6: return true;
    case 7: return (ch.inventaire || []).length > 0 || (ch.cyber || []).length > 0;
    case 8: return !!ch.termine;
  }
  return false;
}

SOUS.creation = function () {
  let ch = STORE.current();
  if (!ch) { ch = RULES.blank(); STORE.save(ch); }
  ch.etape = clamp(ch.etape || 0, 0, STEPS.length - 1);

  const wrap = h('div');
  wrap.appendChild(sectionTitle(`Étape ${ch.etape + 1} sur 9`, STEPS[ch.etape].t === 'Final' ? 'Dernière touche' : 'Création assistée',
    "Le livre décompose la création en 9 étapes. L'application les suit dans l'ordre, contrôle les budgets en direct et te laisse revenir en arrière à tout moment."));

  const nav = h('div.wiz-steps');
  const bodyHost = h('div.wiz-body');

  function renderNav() {
    clear(nav);
    STEPS.forEach((s, i) => nav.appendChild(h('button' + (ch.etape === i ? '.on' : '') + (stepDone(ch, i) ? '.ok' : ''), {
      onclick: () => { ch.etape = i; STORE.save(ch); render(); }
    }, h('span.n', i + 1), h('span', s.t))));
    // sur écran étroit, la barre d'étapes défile : on amène l'étape active dans le champ de vision
    const on = nav.querySelector('button.on');
    if (on && nav.scrollWidth > nav.clientWidth + 4) {
      nav.scrollTo({ left: Math.max(0, on.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2), behavior: 'smooth' });
    }
  }
  function render(goTo) {
    if (goTo === true) { /* redirection depuis un pas */ }
    clear(bodyHost);
    bodyHost.appendChild(STEPS[ch.etape].f(ch, render));
    bodyHost.appendChild(h('div.wiz-nav',
      h('button.btn.g', { onclick: () => { ch.etape = Math.max(0, ch.etape - 1); STORE.save(ch); render(); }, disabled: ch.etape === 0 }, '← ' + (STEPS[ch.etape - 1] ? STEPS[ch.etape - 1].t : '')),
      h('div.sp'),
      ch.etape < STEPS.length - 1
        ? h('button.btn.p', { onclick: () => { ch.etape++; STORE.save(ch); render(); } }, STEPS[ch.etape + 1].t + ' →')
        : h('button.btn.p', { onclick: () => go('fiche') }, 'Voir la fiche →')));
    renderNav();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  wrap.appendChild(h('div.wiz', nav, bodyHost));
  render();
  return wrap;
};


/* ==================== sheet.js ==================== */
/* ============================================================
   FICHE DE PERSONNAGE & PROGRESSION
   ============================================================ */
'use strict';

/* La vue « fiche » est désormais la feuille interactive : voir feuille.js */

/* ============================================================
   PROGRESSION
   ============================================================ */
SOUS.progression = function () {
  const ch = STORE.current();
  if (!ch) return needChar("La progression s'applique à un personnage existant.");
  const wrap = h('div');
  const rr = () => { STORE.save(ch); route(); };

  wrap.appendChild(sectionTitle('Après la création', 'Progression',
    "Points de compétence gagnés en jeu, vieillissement, achats et gains d'argent, journal de campagne."));

  const dv = RULES.derived(ch);

  /* -- Points de compétence -- */
  const pcHost = h('div');
  function renderPC() {
    clear(pcHost);
    const d2 = RULES.derived(ch);
    pcHost.appendChild(h('div.dv-grid', { style: { marginBottom: '14px' } },
      h('div.dv', h('span', 'PC de base'), h('b', RULES.SKILL_BASE + ch.caracs.INT + ch.caracs.REF + RULES.ageRow(ch.age).tpc), h('i', 'création')),
      h('div.dv', h('span', 'PC gagnés en jeu'), h('b', ch.pcBonus || 0), h('i', 'ajoutés ici')),
      h('div.dv', h('span', 'Total'), h('b', d2.pcTotal)),
      h('div.dv', h('span', 'Dépensés'), h('b', d2.pcDepense)),
      h('div.dv', h('span', 'Disponibles'), h('b', { style: { color: d2.pcReste > 0 ? 'var(--green)' : null } }, d2.pcReste))));

    pcHost.appendChild(h('div.row.wrap', { style: { marginBottom: '14px' } },
      h('span.tag', 'Ajouter des PC gagnés en séance'),
      ...[1, 2, 3, 5, 10].map(n => h('button.btn.g.sm', {
        onclick: () => {
          ch.pcBonus = (ch.pcBonus || 0) + n;
          (ch.journal || (ch.journal = [])).push({ d: today(), t: `+${n} PC gagnés en jeu.` });
          STORE.save(ch); renderPC(); renderJ();
        }
      }, '+' + n)),
      h('button.btn.g.sm', {
        onclick: () => {
          ch.pcBonus = Math.max(0, (ch.pcBonus || 0) - 1); STORE.save(ch); renderPC();
        }
      }, '−1')));

    /* Montée de compétences au tarif du livre */
    const up = h('div.sk-list');
    const owned = (ch.competences || []).slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    if (!owned.length) up.appendChild(h('p.muted', { style: { padding: '10px' } }, "Aucune compétence à faire progresser."));
    owned.forEach(s => {
      const cost = RULES.upCost(s.nom, s.niv);
      const coeff = RULES.skillCoeff(s.nom);
      up.appendChild(h('div.sk.has',
        h('div.nm', h('b', s.nom), h('div.mt',
          h('span', 'niveau ' + s.niv),
          coeff > 1 ? h('em', 'coeff ×' + coeff) : null,
          h('span', `montée : ${cost} PC`))),
        h('div.ctl',
          h('button', {
            disabled: s.niv >= 10 || d2.pcReste < 1,
            title: `Coûte ${cost} PC selon la table du livre`,
            onclick: () => {
              if (d2.pcReste < 1) return toast("Plus de PC disponibles.", 'no');
              s.niv = Math.min(10, s.niv + 1);
              (ch.journal || (ch.journal = [])).push({ d: today(), t: `${s.nom} passe à ${s.niv} (tarif livre : ${cost} PC).` });
              STORE.save(ch); renderPC(); renderJ();
            }
          }, '+'),
          h('span.v', s.niv))));
    });
    pcHost.appendChild(h('div.tag.a', { style: { marginBottom: '8px' } }, 'Faire monter une compétence'));
    pcHost.appendChild(up);
    pcHost.appendChild(h('p.muted', { style: { fontSize: '12px', marginTop: '10px' } },
      "Le compteur de PC de cette application est celui de la création (1 point = 1 niveau). La colonne « montée » indique le tarif de la table de progression du livre (niveau actuel × 10 × coefficient) : à ton MJ de dire lequel des deux barèmes s'applique en cours de campagne."));
  }

  /* -- Vieillissement -- */
  const ageHost = h('div');
  function renderAge() {
    clear(ageHost);
    const row = RULES.ageRow(ch.age);
    ageHost.appendChild(h('p', { style: { margin: '0 0 12px', fontSize: '13.5px', color: 'var(--txt-2)', lineHeight: 1.65 } },
      "« À partir de 30 ans, le joueur choisit REF, MV ou CON et tire 1D10. Si le résultat est inférieur ou égal à la caractéristique choisie, le personnage y perd 1 point. Cela se reproduira tous les 2 ans jusqu'à 40 ans. Au-delà, tirez une fois par an jusqu'à 55 ans. Après 55 ans, tirez deux fois par an. Le joueur ne peut pas choisir la même caractéristique deux fois de suite. »"));
    ageHost.appendChild(h('div.dv-grid', { style: { marginBottom: '12px' } },
      h('div.dv', h('span', 'Âge'), h('b', ch.age)),
      h('div.dv', h('span', 'TPc'), h('b', row.tpc), h('i', row.extrapole ? 'extrapolé' : 'table du livre')),
      h('div.dv', h('span', 'Plafond'), h('b', row.max)),
      h('div.dv', h('span', 'Dernier déclin'), h('b', ch.dernierDeclin || '—'))));
    ageHost.appendChild(h('div.row.wrap',
      h('button.btn.g.sm', {
        onclick: () => {
          ch.age++;
          (ch.journal || (ch.journal = [])).push({ d: today(), t: `Anniversaire : ${ch.age} ans.` });
          STORE.save(ch); renderAge(); renderPC(); renderJ();
        }
      }, '+1 an'),
      h('span.tag', 'Jet de déclin sur'),
      ...['REF', 'MV', 'CON'].map(s => h('button.btn' + (ch.dernierDeclin === s ? '.g' : '') + '.sm', {
        disabled: ch.dernierDeclin === s,
        title: ch.dernierDeclin === s ? 'Pas deux fois la même caractéristique de suite' : '',
        onclick: () => {
          const jet = d10(), v = ch.caracs[s], perte = jet <= v;
          if (perte) ch.caracs[s] = Math.max(0, v - 1);
          ch.dernierDeclin = s;
          const txt = `Déclin (${ch.age} ans) — ${s} : 1D10 = ${jet} contre ${v} → ${perte ? 'perte de 1 point (' + s + ' ' + ch.caracs[s] + ')' : 'aucune perte'}.`;
          (ch.journal || (ch.journal = [])).push({ d: today(), t: txt });
          STORE.save(ch); renderAge(); renderJ();
          modal({
            title: 'Jet de déclin', body: h('div',
              h('p', { class: 'roll', style: { fontSize: '15px' } }, `1D10 = `, h('b', jet), ` contre ${s} ${v}`),
              h('p', { style: { color: perte ? 'var(--red)' : 'var(--green)', margin: 0 } },
                perte ? `${s} tombe à ${ch.caracs[s]}.` : `Aucune perte cette fois.`),
              ch.caracs[s] <= 1 ? h('p', { style: { color: 'var(--red)' } }, "À 1, le personnage est handicapé. À 0, il meurt.") : null),
            actions: [{ label: 'Fermer', cls: '.p' }]
          });
        }
      }, s)),
      h('button.btn.g.xs', { onclick: () => { ch.dernierDeclin = null; STORE.save(ch); renderAge(); } }, 'Réinitialiser le verrou')));
  }

  /* -- Argent -- */
  const moneyHost = h('div');
  function renderMoney() {
    clear(moneyHost);
    const d2 = RULES.derived(ch);
    moneyHost.appendChild(h('div.dv-grid', { style: { marginBottom: '12px' } },
      h('div.dv', h('span', 'Budget de création'), h('b', eb(d2.argent))),
      h('div.dv', h('span', 'Gains en jeu'), h('b', eb(ch.gains || 0))),
      h('div.dv', h('span', 'Dépensé'), h('b', eb(d2.depense))),
      h('div.dv', h('span', 'Solde'), h('b', { style: { color: (d2.reste + (ch.gains || 0)) < 0 ? 'var(--red)' : 'var(--green)' } }, eb(d2.reste + (ch.gains || 0))))));
    let val = 0;
    moneyHost.appendChild(h('div.row.wrap',
      h('input', { type: 'number', placeholder: 'Montant en €$', style: { maxWidth: '160px' }, oninput: e => val = parseInt(e.target.value) || 0 }),
      h('button.btn.p.sm', {
        onclick: () => {
          if (!val) return;
          ch.gains = (ch.gains || 0) + val;
          (ch.journal || (ch.journal = [])).push({ d: today(), t: `${val > 0 ? 'Gain' : 'Perte'} de ${eb(Math.abs(val))}.` });
          STORE.save(ch); renderMoney(); renderJ();
        }
      }, 'Enregistrer'),
      h('button.btn.g.sm', { onclick: () => { ch.etape = 7; STORE.save(ch); go('creation'); } }, 'Ouvrir la boutique')));
    moneyHost.appendChild(h('p.muted', { style: { fontSize: '12px', marginTop: '10px' } },
      "Les achats passent par la boutique de l'étape 8 : ils décrémentent le même solde et mettent à jour l'humanité."));
  }

  /* -- Journal -- */
  const jHost = h('div');
  function renderJ() {
    clear(jHost);
    const list = (ch.journal || []).slice().reverse();
    if (!list.length) jHost.appendChild(h('p.muted', { style: { margin: 0, fontSize: '13px' } }, 'Journal vide.'));
    list.forEach((j, i) => jHost.appendChild(h('div.jr', h('span.dd', j.d), h('span.tt.grow', j.t),
      h('button.btn.d.xs', { onclick: () => { ch.journal.splice(ch.journal.length - 1 - i, 1); STORE.save(ch); renderJ(); } }, '✕'))));
    let txt = '';
    jHost.appendChild(h('div.row', { style: { marginTop: '12px' } },
      h('input', { type: 'text', placeholder: 'Ajouter une ligne au journal…', oninput: e => txt = e.target.value }),
      h('button.btn.g.sm', {
        onclick: () => { if (!txt.trim()) return; (ch.journal || (ch.journal = [])).push({ d: today(), t: txt.trim() }); STORE.save(ch); renderJ(); }
      }, 'Ajouter')));
  }

  wrap.appendChild(h('div.panel.rise', { style: { marginBottom: '14px' } }, h('div.panel-h', h('h3', 'Points de compétence')), pcHost));
  wrap.appendChild(h('div.g2.rise', { style: { marginBottom: '14px', alignItems: 'start' } },
    h('div.panel', h('div.panel-h', h('h3', 'Vieillissement — « ce ne sont pas les années, mais le kilométrage »')), ageHost),
    h('div.panel', h('div.panel-h', h('h3', 'Argent')), moneyHost)));
  wrap.appendChild(h('div.panel.rise', h('div.panel-h', h('h3', 'Journal de campagne')), jHost));
  renderPC(); renderAge(); renderMoney(); renderJ();
  return wrap;
};


/* ==================== feuille.js ==================== */
/* ============================================================
   FEUILLE DE PERSONNAGE — le document de Sandrine, rendu interactif
   Le fond de chaque page est son PDF ; les champs de saisie sont
   posés exactement sur les cases de son document.
   ============================================================ */
'use strict';

/* Correspondance entre le nom des compétences sur la feuille et celui du codex */
const FEUILLE_ALIAS = {
  'Armes lourdes': ['ARMES LOURDE'],
  'Baratin et persuasion': ['BARATIN & PERSUASION'],
  'Conduite automobile': ['CONDUIRE AUTOMOBILE'],
  'Conduite moto': ['CONDUIRE MOTO'],
  'Conduite engins lourds': ["CONDUITE D'ENGINS LOURDS"],
  'Connaissance des syst.': ['CONNAISSANCE DES SYSTÈMES'],
  'Contrefaçon': ['CONTREFACONS'],
  'Crochetage': ['CROCHETER'],
  'Éducation générale': ['EDUCATION'],
  'Langue 1': ['LANGUES ETRANGÈRES'],
  'Photos et films': ['PHOTOS & FILMS'],
  'Tir à l’arc / arbalète': ["TIR A L'ARC / ARBALETE"],
  'Utilisation caisson cryo': ['UTILISER CAISSON CRYO']
};
const alias = nom => [nom].concat(FEUILLE_ALIAS[nom] || []).map(noAcc);

/* La page 4 range toute la cybernétique interne dans un seul tableau,
   avec le nom de la catégorie en première colonne. */
const FICHE_ZONES = ['tete', 'torse', 'brasD', 'brasG', 'jambeD', 'jambeG'];

/* ---------- Modèle ---------- */
function ensureF(ch) {
  const f = ch.f || (ch.f = {});
  const d = (k, v) => { if (f[k] === undefined || f[k] === null) f[k] = v; };
  d('joueur', ''); d('pseudonyme', ''); d('occupation', ''); d('reputation', ''); d('cyberpsychose', '');
  d('initiative', ''); d('psy', 0); d('degats', 0);
  d('idnom', ''); d('idalias', ''); d('genre', ''); d('taille', ''); d('poids', '');
  d('yeux', ''); d('signe', ''); d('ne', ''); d('langues', ''); d('style', ''); d('style2', '');
  d('eurodollars', ''); d('histoire', ''); d('confdesc', ''); d('ressdesc', '');
  d('pa', {}); d('mun', {}); d('specs', {}); d('t', {}); d('g', {}); d('autoFait', []);
  d('chk', {}); d('cnt', {}); d('neticone', '');
  if (!ch.xp) ch.xp = {};
  migrerFeuille(ch, f);
  migrerFeuille3(ch, f);
  reparerPA(ch, f);
  return f;
}
/** Reprise des feuilles enregistrées avec la version précédente */
function migrerFeuille(ch, f) {
  if (f.v2) return;
  const t = f.t;
  const cp = (src, blk, cols) => {
    if (!Array.isArray(src)) return;
    src.forEach((r, i) => {
      if (!r || !Object.keys(r).length) return;
      const row = (t[blk] || (t[blk] = {}))[i] || ((t[blk])[i] = {});
      cols.forEach(([a, b]) => { if (r[a] !== undefined && r[a] !== '') row[b] = r[a]; });
    });
  };
  cp(f.ev, 'ev', [['age', 'age'], ['evt', 'evt'], ['cons', 'cons']]);
  cp(f.amis, 'ami', [['nom', 'nom'], ['prof', 'prof'], ['lien', 'lien'], ['loy', 'loy']]);
  cp(f.ennemis, 'enn', [['nom', 'nom'], ['prof', 'prof'], ['conflit', 'conflit'], ['veut', 'veut']]);
  cp(f.rep, 'rep', [['niv', 'niv'], ['quoi', 'quoi'], ['aupres', 'aupres']]);
  cp(f.casier, 'cas', [['crime', 'crime'], ['prio', 'prio'], ['peine', 'peine'], ['statut', 'statut']]);
  cp(f.permis, 'per', [['type', 'type'], ['num', 'num'], ['val', 'val']]);
  cp(f.contacts, 'cont', [['nom', 'nom'], ['occ', 'occ'], ['inf', 'inf'], ['loy', 'loy']]);
  cp(f.blessures, 'bles', [['bl', 'bl'], ['effet', 'effet']]);
  cp(f.armures, 'arm', [['nom', 'nom'], ['type', 'type'], ['empl', 'empl'], ['pa', 'pa'], ['ps', 'ps']]);
  cp(f.armes, 'wpn', [['nom', 'nom'], ['prec', 'prec'], ['dom', 'dom'], ['dissim', 'dissim'],
  ['charcad', 'charcad'], ['fiab', 'fiab']]);
  if (f.ident) {
    const m = { nom: 'idnom', alias: 'idalias', genre: 'genre', taille: 'taille', poids: 'poids',
      yeux: 'yeux', signe: 'signe', ne: 'ne', langues: 'langues', style: 'style' };
    Object.keys(m).forEach(k => { if (f.ident[k]) f[m[k]] = f.ident[k]; });
  }
  if (f.confrerie) f.g.conf = { type: f.confrerie.type, rang: f.confrerie.rang, taille: f.confrerie.taille,
    estime: f.confrerie.a, ressource: f.confrerie.b };
  if (f.confrerie && f.confrerie.desc) f.confdesc = f.confrerie.desc;
  if (f.ressources) f.g.ress = { type: f.ressources.type, rang: f.ressources.rang, taille: f.ressources.taille,
    respect: f.ressources.a, statut: f.ressources.b };
  if (f.ressources && f.ressources.desc) f.ressdesc = f.ressources.desc;
  if (f.membres) {
    const M = { optiqueD: 'opD', optiqueG: 'opG', brasD: 'brD', brasG: 'brG', mainD: 'maD',
      mainG: 'maG', jambeD: 'jaD', jambeG: 'jaG', piedD: 'piD', piedG: 'piG' };
    Object.keys(M).forEach(k => {
      const m = f.membres[k]; if (!m) return;
      const b = M[k];
      if (m.pa || m.ps || m.nopt) t[b] = { 0: { pa: m.pa || '', ps: m.ps || '', nopt: m.nopt || '' } };
      cp(m.rows, b + 'm', [['nom', 'nom'], ['effet', 'effet']]);
    });
  }
  ['ev', 'amis', 'ennemis', 'rep', 'casier', 'permis', 'contacts', 'blessures', 'armures', 'armes',
    'ident', 'confrerie', 'ressources', 'membres', 'cyber'].forEach(k => delete f[k]);
  f.v2 = 1;
}

/** Reprise des feuilles enregistrées avant la refonte de la feuille :
    les dix tableaux de cybernétique n'en font plus qu'un, et le calibre
    7.72 était une coquille pour 7.62. */
const FICHE_CYB_V2 = {
  acc: 'Accessoires de mode', bio: 'Biomatériel', btq: 'Biotech Euro',
  sex: 'Chirurgie sexuelle', imp: 'Implants cybernétiques',
  neu: 'Neuromatériel', puc: 'Puces', sen: 'Senseurs',
  tra: 'Transplants', aud: 'Cyberaudio'
};
function migrerFeuille3(ch, f) {
  if (f.v3) return;
  const t = f.t, cybi = t.cybi || (t.cybi = {});
  let n = Object.keys(cybi).length;
  Object.keys(FICHE_CYB_V2).forEach(blk => {
    const src = t[blk];
    if (!src) return;
    Object.keys(src).forEach(i => {
      const r = src[i];
      if (!r || !Object.keys(r).some(k => String(r[k] || '').trim())) return;
      cybi[n++] = { cat: FICHE_CYB_V2[blk], nom: r.nom || '', effet: r.effet || '' };
    });
    delete t[blk];
  });
  if (f.mun && f.mun['7.72'] !== undefined) {
    if (!String(f.mun['7.62'] || '').trim()) f.mun['7.62'] = f.mun['7.72'];
    delete f.mun['7.72'];
  }
  f.v3 = 1;
}

/** Les premières versions collaient bout à bout les nombres d'une armure à deux valeurs
    (« 18 » et « 14 » devenaient « 1814 ») : on efface ces valeurs aberrantes. */
function reparerPA(ch, f) {
  if (f.paOk) return;
  FICHE_ZONES.forEach(z => {
    const v = parseInt(f.pa[z]);
    if (!isNaN(v) && v > 40) f.pa[z] = '';
  });
  f.paOk = 1;
}

/* ---------- Accès aux valeurs ---------- */
let saveTimer = null;
function touch(ch) { clearTimeout(saveTimer); saveTimer = setTimeout(() => STORE.save(ch), 250); }

function rowObj(f, blk, i) {
  const b = f.t[blk] || (f.t[blk] = {});
  return b[i] || (b[i] = {});
}
function grpObj(f, nom) { return f.g[nom] || (f.g[nom] = {}); }

/** Niveau d'une compétence, en tenant compte des autres orthographes */
function skIndex(ch, nom) {
  const ks = alias(nom);
  return (ch.competences || []).findIndex(x => ks.includes(noAcc(x.nom)));
}
function skGet(ch, nom) { const i = skIndex(ch, nom); return i >= 0 ? ch.competences[i].niv : ''; }
function skSet(ch, nom, v) {
  const list = ch.competences || (ch.competences = []);
  const i = skIndex(ch, nom), n = parseInt(v);
  if (isNaN(n) || n <= 0) { if (i >= 0) list.splice(i, 1); }
  else if (i >= 0) list[i].niv = n;
  else list.push({ nom, niv: n, spec: '' });
}

/* ---------- Vue ---------- */
SOUS.feuille = function () {
  const ch = STORE.current();
  if (!ch) return needChar("La feuille s'applique à un personnage.");
  const f = ensureF(ch);
  if (reporterAchats(ch, f)) STORE.save(ch);

  const wrap = h('div.feuille-wrap');
  const dv = RULES.derived(ch);
  wrap.appendChild(h('div.panel.no-print', { style: { marginBottom: '14px' } },
    h('div.row.wrap',
      h('div.grow',
        h('div', { style: { font: '700 22px/1 var(--f-disp)', textTransform: 'uppercase', letterSpacing: '.03em' } },
          ch.nom || 'Sans nom'),
        h('div.muted', { style: { fontSize: '14px', marginTop: '3px' } },
          `${ch.concept || 'sans concept'} · ${ch.age} ans · ${(ch.competences || []).length} compétences · ${eb(dv.reste)} restants`)),
      h('button.btn.p.sm', { onclick: () => window.print() }, 'Imprimer la feuille'),
      h('button.btn.g.sm', { onclick: () => go('creation') }, 'Création assistée'),
      h('button.btn.g.sm', { onclick: () => STORE.exportOne(ch) }, 'Exporter'),
      h('button.btn.g.sm', { onclick: () => go('accueil') }, 'Changer de personnage')),
    h('p.muted', { style: { margin: '10px 0 0', fontSize: '13.5px' } },
      "Ta feuille, en fond, telle que tu l'as dessinée : les champs sont posés sur tes cases. "
      + "Tout se sauvegarde au fil de la frappe. Les cases calculées (seuils, modificateur, PC) se remplissent seules. "
      + "Dans les compétences, la 1re colonne est le niveau, la 2e l'expérience accumulée. "
      + "L'impression sort les cinq pages à l'identique, le complément netrunner compris.")));

  DB.fiche_layout.pages.forEach(pg => wrap.appendChild(pageFiche(ch, f, pg)));
  setTimeout(() => majFiche(ch, f), 0);   // les cases grises, une fois la page en place
  return wrap;
};

function pageFiche(ch, f, pg) {
  const el = h('div.fpage', { dataset: { p: String(pg.n) } });
  pg.fields.forEach(fd => {
    const n = champ(ch, f, fd);
    if (!n) return;
    n.style.left = fd.x + '%'; n.style.top = fd.y + '%';
    n.style.width = fd.w + '%'; n.style.height = fd.h + '%';
    el.appendChild(n);
  });
  return el;
}

/** Fabrique l'élément correspondant à un champ de la carte */
function champ(ch, f, fd) {
  const [type, a, b, c] = fd.r.split(':');
  const cls = 'ff' + (fd.a === 'c' ? ' ctr' : '') + (fd.s ? ' ' + fd.s : '');

  const inp = (get, set, extra) => {
    const el = h('input', Object.assign({
      type: 'text', class: cls, value: get() === undefined || get() === null ? '' : String(get()),
      oninput: e => { set(e.target.value); touch(ch); }
    }, extra || {}));
    return el;
  };
  const libre = (obj, key) => inp(() => obj[key], v => obj[key] = v);

  switch (type) {
    case 'nom': return inp(() => ch.nom, v => { ch.nom = v; });
    case 'age': return inp(() => ch.age, v => { const n = parseInt(v); if (!isNaN(n)) ch.age = clamp(n, 1, 120); majFiche(ch, f); });
    case 'f': return libre(f, a);
    case 'psy': return libre(f, 'psy');
    case 'pa': return libre(f.pa, a);
    case 'mun': return libre(f.mun, fd.r.slice(4));
    case 'spec': return libre(f.specs, fd.r.slice(5));
    case 'grp': return libre(grpObj(f, a), b);
    case 'row': return libre(rowObj(f, a, b), c);
    case 'car': return inp(() => ch.caracs[a], v => {
      const n = parseInt(v); if (!isNaN(n)) ch.caracs[a] = clamp(n, 0, 20); majFiche(ch, f);
    });
    case 'ta': {
      const el = h('textarea', {
        class: 'ff fa' + (fd.s ? ' ' + fd.s : ''),
        oninput: e => { f[a] = e.target.value; touch(ch); }
      }, f[a] || '');
      return el;
    }
    case 'calc': {
      return h('span.ff.calc.ctr' + (fd.s ? '.' + fd.s : ''), { dataset: { calc: a } });
    }
    case 'chk': {
      const cle = a + ':' + b;
      const el = h('span.pvb' + (f.chk[cle] ? '.on' : ''), {
        onclick: () => {
          if (f.chk[cle]) delete f.chk[cle]; else f.chk[cle] = 1;
          el.classList.toggle('on', !!f.chk[cle]);
          touch(ch);
        }
      });
      return el;
    }
    case 'cnt': {
      const n = parseInt(b);
      const el = h('span.pvb' + ((f.cnt[a] || 0) > n ? '.on' : ''), {
        dataset: { cnt: a, i: String(n) },
        onclick: () => {
          f.cnt[a] = (f.cnt[a] > n) ? n : n + 1;
          touch(ch);
          $$('[data-cnt="' + a + '"]').forEach(x =>
            x.classList.toggle('on', f.cnt[a] > parseInt(x.dataset.i)));
        }
      });
      return el;
    }
    case 'pv': {
      const n = parseInt(a);
      const el = h('span.pvb' + ((f.degats || 0) > n ? '.on' : ''), {
        dataset: { pv: String(n) },
        onclick: () => {
          f.degats = (f.degats > n) ? n : n + 1;
          touch(ch);
          $$('.pvb').forEach(x => x.classList.toggle('on', f.degats > parseInt(x.dataset.pv)));
        }
      });
      return el;
    }
    case 'sk': {
      const nom = fd.r.slice(3, fd.r.length - 2);
      if (fd.r.endsWith(':n')) {
        return inp(() => skGet(ch, nom), v => { skSet(ch, nom, v); });
      }
      return inp(() => ch.xp[nom], v => { if (v === '') delete ch.xp[nom]; else ch.xp[nom] = v; });
    }
  }
  return null;
}

/** Recalcule les cases grises */
function majFiche(ch, f) {
  const dv = RULES.derived(ch);
  const v = { frac: dv.seuilFracture, amp: dv.seuilAmputation, mc: (dv.mc >= 0 ? '+' : '') + dv.mc,
    pc: RULES.skillSpent(ch) + ' / ' + RULES.skillPoints(ch),
    course: dv.course + ' m', saut: dv.saut + ' m', porte: dv.porte + ' kg',
    deplace: dv.deplace + ' kg', sauvegarde: dv.sauvegarde, chance: dv.chance };
  $$('.calc').forEach(el => { el.textContent = v[el.dataset.calc] !== undefined ? v[el.dataset.calc] : ''; });
}


/** Les localisations couvertes, d'après le texte « Protège… » de l'armure */
function zonesCouvertes(txt) {
  const t = noAcc(txt || '');
  if (!t || /(toutes les localisations|tout le corps|integral)/.test(t)) return FICHE_ZONES.slice();
  const out = [];
  if (/tete|casque|crane|facial|capuche/.test(t)) out.push('tete');
  if (/torse|buste|poitrine|thorax|gilet/.test(t)) out.push('torse');
  if (/bras|membre/.test(t)) out.push('brasD', 'brasG');
  if (/jambe|pantalon|membre/.test(t)) out.push('jambeD', 'jambeG');
  return out.length ? out : FICHE_ZONES.slice();
}

/** Lit la protection d'une armure : « 14 PA », « PA tête/torse : 18 ; membres : 14 », « +10 PA »… */
function paParZone(sp, zones) {
  const brut = String(sp || '');
  const t = noAcc(brut);
  const nb = (brut.match(/\d+/g) || []).map(Number);
  const couvre = zonesCouvertes(zones);
  const out = { zones: {}, libelle: '', bonus: /^\s*\+/.test(brut) };
  if (!nb.length) return out;
  const tousLes = v => couvre.forEach(z => out.zones[z] = v);
  /* deux valeurs distinctes : tête et torse d'un côté, membres de l'autre */
  if (nb.length >= 2 && /(tete|torse)/.test(t) && /(membre|bras|jambe)/.test(t)) {
    const haut = nb[0], bas = nb[1];
    const met = (z, v) => { if (couvre.includes(z)) out.zones[z] = v; };
    met('tete', haut); met('torse', haut);
    met('brasD', bas); met('brasG', bas); met('jambeD', bas); met('jambeG', bas);
    out.libelle = haut + '/' + bas;
    return out;
  }
  /* une seule valeur de PA — on ignore les PS et autres nombres qui suivent */
  const m = /(\d+)\s*(?:pa|sr|sp)?\b/.exec(t);
  const v = m ? Number(m[1]) : nb[0];
  tousLes(v);
  out.libelle = (out.bonus ? '+' : '') + v;
  return out;
}

/* ---------- Report automatique des achats ---------- */
/** Nombre de lignes réellement disponibles dans chaque bloc de la feuille */
let FICHE_ROWS = null;
function ficheRows() {
  if (FICHE_ROWS) return FICHE_ROWS;
  const R = {};
  DB.fiche_layout.pages.forEach(p => p.fields.forEach(f => {
    const m = /^row:([^:]+):(\d+):/.exec(f.r);
    if (m) R[m[1]] = Math.max(R[m[1]] || 0, parseInt(m[2]) + 1);
  }));
  return (FICHE_ROWS = R);
}

function reporterAchats(ch, f) {
  const R = ficheRows();
  const fait = f.autoFait || (f.autoFait = []);
  const libre = (blk, max) => {
    const t = f.t[blk] || (f.t[blk] = {});
    for (let i = 0; i < max; i++) {
      const r = t[i];
      if (!r || !Object.keys(r).some(k => String(r[k] || '').trim())) return i;
    }
    return -1;
  };
  let n = 0;
  const pose = (blk, cle, vals) => {
    if (fait.includes(cle)) return;
    const i = libre(blk, R[blk] || 0);
    fait.push(cle); n++;
    if (i < 0) return;
    Object.assign(rowObj(f, blk, i), vals);
  };

  /* Cybernétique : un seul tableau, la catégorie en première colonne */
  RULES.cyberFlat(ch).forEach((c, k) => {
    pose('cybi', 'cyb:' + c.nom + ':' + k, {
      cat: c.categorie || '', nom: c.nom,
      effet: (c.effets || c.desc || '').slice(0, 70),
      qual: c.qualite || ''
    });
  });
  /* Armures et armes */
  (ch.inventaire || []).forEach((it, k) => {
    if (it.type === 'armure') {
      const z = paParZone(it.sp, it.zones);
      pose('arm', 'arm:' + it.nom + ':' + k,
        { nom: it.nom, type: it.zones || '', empl: 'Corps', pa: z.libelle });
      /* le report des PA par localisation ne remplit que les cases encore vides */
      FICHE_ZONES.forEach(zn => {
        const v = z.zones[zn];
        if (v === null || v === undefined) return;
        if (z.bonus) f.pa[zn] = (parseInt(f.pa[zn]) || 0) + v;
        else if (!String(f.pa[zn] || '').trim()) f.pa[zn] = String(v);
      });
    } else if (it.type === 'arme') {
      pose('wpn', 'wpn:' + it.nom + ':' + k, {
        nom: it.nom, prec: it.prec || '', dom: it.degats || '', dissim: it.dissimulation || '',
        charcad: [it.chargeur, it.cadence].filter(Boolean).join('/'),
        fiab: [it.fiabilite, it.portee].filter(Boolean).join('/')
      });
    } else if (it.type === 'munition' && it.calibre) {
      const cal = calibreFeuille(it.calibre);
      if (cal && !fait.includes('mun:' + cal + ':' + k)) {
        fait.push('mun:' + cal + ':' + k); n++;
        f.mun[cal] = String((parseInt(f.mun[cal]) || 0) + (it.nb || 0));
      }
    }
  });
  /* Équipement divers */
  (ch.inventaire || []).forEach((it, k) => {
    if (it.type !== 'equipement') return;
    pose('eqp', 'eqp:' + it.nom + ':' + k, {
      nom: it.nom, notes: String(it.notes || it.categorie || '').replace(/\s+/g, ' ').slice(0, 90)
    });
  });

  /* Matériel du Net : la console, ses ports et ses programmes (page 5) */
  reporterNet(ch, f, pose);

  /* Avantages et défauts */
  (ch.traits || []).forEach((t, k) => {
    const blk = t.type === 'defaut' ? 'df' : 'av';
    pose(blk, 'tr:' + t.nom + ':' + k,
      { nom: t.nom, effet: t.note || '', pa: (t.cout > 0 ? '+' : '') + t.cout });
  });
  return n;
}

/** Remplit le complément netrunner à partir de ce qui a été acheté */
function reporterNet(ch, f, pose) {
  const inv = ch.inventaire || [];
  const cons = inv.find(x => x.type === 'console');
  if (!cons) return;
  const g = grpObj(f, 'net');
  const vide = k => !String(g[k] || '').trim();
  const cap = Number(cons.port_sortie || cons.port_connexion || 0) || 0;
  if (vide('nom')) g.nom = cons.nom;
  if (vide('type')) g.type = 'Cyberconsole';
  if (vide('prix')) g.prix = eb(cons.prix);
  if (vide('vit') && cons.vitesse !== undefined && cons.vitesse !== null) g.vit = String(cons.vitesse);
  if (vide('mem') && cons.memoire) g.mem = String(cons.memoire);
  if (vide('mur') && cons.mur !== undefined && cons.mur !== null) g.mur = String(cons.mur);
  if (vide('ports')) g.ports = cap ? String(cap) : String(cons.ports || '');

  let pris = 0;
  inv.forEach((o, k) => {
    if (o.type !== 'option_net') return;
    pris += Number(o.port) || 0;
    pose('nport', 'nport:' + o.nom + ':' + k, {
      option: o.nom, type: o.categorie || '',
      port: o.port === null || o.port === undefined ? '' : String(o.port),
      effet: String(o.notes || '').replace(/\s+/g, ' ').slice(0, 56), prix: eb(o.prix)
    });
  });
  if (vide('ptot')) g.ptot = String(pris);
  if (vide('pdispo') && cap) g.pdispo = String(Math.max(0, cap - pris));

  let um = 0;
  inv.forEach((p, k) => {
    if (p.type !== 'programme') return;
    um += Number(p.um) || 0;
    const d = String(p.desc || p.fonction || '');
    const mo = /Options?\s*:\s*([^.]*)\./i.exec(d);
    const mi = /Ic[ôo]ne\s*:\s*([^.]*)\./i.exec(d);
    pose('nprog', 'nprog:' + p.nom + ':' + k, {
      nom: p.nom, classe: p.classe || '',
      for: p.force === null || p.force === undefined ? '' : String(p.force),
      um: String(p.um || ''),
      opt: mo ? mo[1].trim().slice(0, 22) : '',
      icone: mi ? mi[1].trim().slice(0, 18) : '',
      prix: eb(p.prix)
    });
  });
  if (vide('um')) g.um = String(um);
  const mem = Number(cons.memoire) || 0;
  if (vide('mlibre') && mem) g.mlibre = String(Math.max(0, mem - um));
}

/** Le calibre tel qu'il est écrit sur la feuille, ou null */
const FICHE_CAL = ['.38', '.41', '.44', '.45', '.357', '5 mm', '6 mm', '9 mm', '10 mm',
  '11 mm', '12 mm', '14 mm', '15 mm', '5.56', '.177', '25 mm', '7.62', '20 mm'];
const norCal = c => noAcc(String(c || '')).replace(/\s+/g, '').replace(/^cal\./, '.').replace(/^(\d+)ga$/, '.$1');
function calibreFeuille(cal) {
  const n = norCal(cal);
  return FICHE_CAL.find(c => norCal(c) === n) || null;
}


/* ==================== resume.js ==================== */
/* ============================================================
   RÉSUMÉ DE JEU
   La feuille en fac-similé est faite pour le papier : au téléphone, ses
   924 cases deviennent illisibles. Cet onglet présente les mêmes données,
   lues dans le personnage lui-même, dans l'ordre où on en a besoin à la
   table : ce qu'on annonce, ce qu'on lance, ce qu'on encaisse.
   ============================================================ */
'use strict';

/** Une tuile chiffre + libellé */
const tuile = (lib, val, note) => h('div.rz-t', h('b', String(val)), h('span', lib),
  note ? h('i', note) : null);

/** Un bloc titré */
const rzBloc = (titre, ...kids) => h('div.panel.rz-b',
  h('div.panel-h', h('h3', titre)), ...kids.filter(Boolean));

SOUS.resume = function () {
  const ch = STORE.current();
  if (!ch) return needChar("Choisis un personnage dans le roster pour voir son résumé.");
  const dv = RULES.derived(ch);
  const f = (ch.f || {});
  const wrap = h('div');

  /* ---------- Identité ---------- */
  wrap.appendChild(h('div.rz-ident',
    h('h2', ch.nom || 'Sans nom'),
    h('p', (ch.concept || 'sans concept') + ' · ' + ch.age + ' ans'
      + (f.pseudonyme ? ' · « ' + f.pseudonyme + ' »' : ''))));

  /* ---------- Caractéristiques ---------- */
  const car = h('div.rz-grid');
  RULES.STATS.forEach(s => {
    const v = s === 'EMP' ? dv.empAct : ch.caracs[s];
    car.appendChild(tuile(s, v, s === 'EMP' && dv.empPerte ? 'base ' + ch.caracs.EMP : null));
  });
  wrap.appendChild(rzBloc('Caractéristiques', car));

  /* ---------- Ce qu'on lance et ce qu'on encaisse ---------- */
  const vit = h('div.rz-grid',
    tuile('Initiative', ch.caracs.REF + ' + 1D10', 'REF'),
    tuile('Sauvegarde', dv.sauvegarde, 'd10 ≤'),
    tuile('Mod. const.', (dv.mc >= 0 ? '+' : '') + dv.mc, dv.mcLabel),
    tuile('Fracture', dv.seuilFracture, 'dégâts en une fois'),
    tuile('Amputation', dv.seuilAmputation, 'dégâts en une fois'),
    tuile('Course', dv.course + ' m', 'saut ' + dv.saut + ' m'),
    tuile('Humanité', dv.humRestante + ' / ' + dv.humMax, dv.humPerdue ? '−' + dv.humPerdue : null),
    tuile('Chance', dv.chance, 'relances'));
  wrap.appendChild(rzBloc('En jeu', vit));

  /* ---------- Armure par localisation ---------- */
  const zones = [['tete', 'Tête'], ['torse', 'Torse'], ['brasD', 'Bras D.'], ['brasG', 'Bras G.'],
  ['jambeD', 'Jambe D.'], ['jambeG', 'Jambe G.']];
  const pa = (f.pa || {});
  if (zones.some(([k]) => pa[k])) {
    const g = h('div.rz-grid');
    zones.forEach(([k, lib]) => g.appendChild(tuile(lib, pa[k] || '—', 'PA')));
    wrap.appendChild(rzBloc('Armure', g));
  }

  /* ---------- Compétences, les plus fortes d'abord ---------- */
  const comp = (ch.competences || []).slice().sort((a, b) => b.niv - a.niv || a.nom.localeCompare(b.nom));
  if (comp.length) {
    const host = h('div.rz-comp');
    const carac = n => {
      const s = (DB.skills || []).find(x => noAcc(x.nom) === noAcc(n));
      return s && s.carac ? s.carac : '';
    };
    comp.forEach(s => {
      const c = carac(s.nom);
      const base = c && ch.caracs[c] !== undefined ? ch.caracs[c] : null;
      host.appendChild(h('div.rz-l',
        h('span.n', s.nom),
        c ? h('span.c', c) : null,
        h('b', s.niv),
        base !== null ? h('i', '→ ' + (base + s.niv) + ' + 1D10') : null));
    });
    wrap.appendChild(rzBloc('Compétences (' + comp.length + ')', host));
  }

  /* ---------- Ce qu'il porte ---------- */
  const sacs = [['armes', 'Armes'], ['armures', 'Armures'], ['cyber', 'Cybernétique'],
  ['equipement', 'Équipement'], ['net', 'Matériel du Net']];
  sacs.forEach(([cle, titre]) => {
    const l = ch[cle] || [];
    if (!l.length) return;
    const host = h('div.rz-comp');
    l.forEach(it => {
      const nom = it.nom || it;
      const det = [it.deg, it.sp, it.cadence, it.mun, it.hum ? it.hum + ' hum.' : null]
        .filter(Boolean).join(' · ');
      host.appendChild(h('div.rz-l', h('span.n', nom), det ? h('i', det) : null));
      (it.options || []).forEach(o => host.appendChild(
        h('div.rz-l.opt', h('span.n', '↳ ' + (o.nom || o)))));
    });
    wrap.appendChild(rzBloc(titre + ' (' + l.length + ')', host));
  });

  /* ---------- Argent ---------- */
  wrap.appendChild(rzBloc('Argent', h('div.rz-grid',
    tuile('Départ', eb(dv.argent)), tuile('Dépensé', eb(dv.depense)),
    tuile('Reste', eb(dv.reste)))));

  wrap.appendChild(h('div.row.wrap', { style: { marginTop: '14px' } },
    h('button.btn.p', { onclick: () => go('fiche/feuille') }, 'Ouvrir la feuille'),
    h('button.btn.g', { onclick: () => go('fiche/progression') }, 'Progression'),
    h('button.btn.g', { onclick: () => STORE.exportOne(ch) }, 'Exporter')));
  return wrap;
};


/* ==================== random.js ==================== */
/* ============================================================
   PERSONNAGE ALÉATOIRE
   Tire un personnage complet et légal : profil, caractéristiques,
   compétences, avantages/défauts, événements de vie, achats,
   et remplissage de la feuille (identité, relations, casier).
   ============================================================ */
'use strict';

/* ---------- Réservoirs de noms et de détails ---------- */
const RND_PRENOMS = [
  'Alex', 'Mika', 'Dario', 'Nadia', 'Yuki', 'Ivan', 'Selma', 'Kwan', 'Rosa', 'Tomas',
  'Lina', 'Ezra', 'Kenji', 'Marisol', 'Otto', 'Zeta', 'Camille', 'Bo', 'Anouk', 'Rafael',
  'Suki', 'Dimitri', 'Neve', 'Malik', 'Iris', 'Gustavo', 'Hana', 'Théo', 'Vera', 'Nils',
  'Jun', 'Alma', 'Rachid', 'Wanda', 'Cyrus', 'Lou', 'Diego', 'Freya', 'Sami', 'Noor',
  'Viktor', 'Elsa', 'Tariq', 'Maya', 'Pablo', 'Ines', 'Bruno', 'Kira', 'Adam', 'Solveig',
  'Nathan', 'Lucia', 'Jonas', 'Rania', 'Émile', 'Sonia', 'Hugo', 'Talia', 'Karim', 'Juno',
  'Oksana', 'Mateo', 'Shiori', 'Idris', 'Perla', 'Bastien', 'Ngozi', 'Dounia', 'Leandro',
  'Astrid', 'Hamza', 'Clio', 'Ruben', 'Thanh', 'Magda', 'Ayo', 'Esteban', 'Lior', 'Nina',
  'Samuel', 'Kaya', 'Octave', 'Zainab', 'Milos', 'Fernanda', 'Arto', 'Chiara', 'Oumar',
  'Greta', 'Rémi', 'Amira', 'Kostas', 'Paloma', 'Sven', 'Yasmine', 'Donato', 'Mei',
  'Aurel', 'Fatou', 'Tibor', 'Lise', 'Omar', 'Sacha', 'Bianca', 'Hendrik', 'Leïla',
  'Casimir', 'Dalia', 'Youssef', 'Signe', 'Enzo', 'Priya', 'Lars', 'Nour', 'Matias',
  'Rosalie', 'Arman', 'Keiko', 'Faust', 'Carla', 'Boris', 'Amal', 'Soren', 'Jade',
  'Ilan', 'Marta', 'Tenzin', 'Félix', 'Oona', 'Zaid', 'Clémence', 'Nikolaï', 'Abena',
  'Lucas', 'Yara', 'Gaspard', 'Siri', 'Adil', 'Romane', 'Kaleb', 'Anya', 'Dieudonné',
  'Thelma', 'Raoul', 'Sanaa', 'Edvin', 'Lupe', 'Hyun', 'Odile', 'Massimo', 'Wren',
  'Benedikt', 'Soledad', 'Timur', 'Flore', 'Jonah', 'Aïcha', 'Pierrick', 'Dasha',
  'Noé', 'Samira', 'Orhan', 'Linnea', 'Cassio', 'Mina', 'Ferdinand', 'Taina', 'Zoltan'
];
const RND_NOMS = [
  'Vasquez', 'Okonkwo', 'Lindqvist', 'Moreau', 'Tanaka', 'Delacroix', 'Bianchi', 'Ferreira',
  'Novak', 'Haddad', 'Kowalski', 'Ruiz', 'Zhang', 'Ostrowski', 'Bakker', 'Silva', 'Petrov',
  'Nguyen', 'Almeida', 'Kaminski', 'Rossi', 'Fontaine', 'Weiss', 'Bourgeois', 'Kim',
  'Marchetti', 'Ibarra', 'Sorensen', 'Mbeki', 'Castellanos', 'Vidal', 'Reyes', 'Achebe',
  'Kuroda', 'Lambert', 'Sokolov', 'Duarte', 'Halloran', 'Benali', 'Vollmer', 'Cardoso',
  'Vance', 'Mercier', 'Osei', 'Lazar', 'Pham', 'Sandoval', 'Krieger', 'Dumont', 'Baros',
  'Adeyemi', 'Lindgren', 'Carvalho', 'Maalouf', 'Takahashi', 'Oyelaran', 'Brandt',
  'Vukovic', 'Esposito', 'Mwangi', 'Jørgensen', 'Salgado', 'Dubois', 'Haverkamp',
  'Rahimi', 'Beaulieu', 'Konaté', 'Stavros', 'Yilmaz', 'Larsen', 'Moretti', 'Thibault',
  'Okafor', 'Navarro', 'Kovač', 'Boucher', 'Hirano', 'Dziedzic', 'Aguilar', 'Nakamura',
  'Gauthier', 'Traoré', 'Bergman', 'Palomino', 'Vranken', 'Delgado', 'Szabó', 'Keita',
  'Rousseau', 'Chalhoub', 'Vargas', 'Hofmann', 'Diallo', 'Costa', 'Petit', 'Barros',
  'Lindholm', 'Serrano', 'Toussaint', 'Okeke', 'Rinaldi', 'Girard', 'Baptiste', 'Marin',
  'Zielinski', 'Hamdan', 'Fournier', 'Correia', 'Vlad', 'Bousquet', 'Nakashima',
  'Mendoza', 'Lehmann', 'Sarr', 'Caruso', 'Hollander', 'Rocha', 'Tremblay', 'Younes',
  'Kaur', 'Leclerc', 'Abiodun', 'Stenberg', 'Pires', 'Rochefort', 'Dauphin', 'Oswald',
  'Mazur', 'Figueroa', 'Beaumont', 'Harkonnen', 'Tadesse', 'Villeneuve', 'Sant’Anna',
  'Olszewski', 'Berthier', 'Nakagawa', 'Ferrand', 'Idrissi', 'Vignaud', 'Soares'
];
const RND_ALIAS = [
  'Static', 'Cendre', 'Halo', 'Verrou', 'Kilomètre', 'Sixième', 'Nickel', 'Tempo', 'Crash',
  'Vermeil', 'Cobalt', 'Rouille', 'Papier', 'Zéro', 'Sourdine', 'Quinze', 'Balafre', 'Écho',
  'Vitrine', 'Aiguille', 'Fusible', 'Mistral', 'Poussière', 'Grésil', 'Bitume', 'Cierge',
  'Fil-de-Fer', 'Boucle', 'Doublure', 'Trente-Trois', 'Néon', 'Faille', 'Cran', 'Silice',
  'Braise', 'Ruban', 'Onyx', 'Chalumeau', 'Loupe', 'Ancre', 'Verre-Pilé', 'Cadran',
  'Sirène', 'Manivelle', 'Cendrier', 'Vapeur', 'Ergot', 'Croupier', 'Cheville', 'Ourlet',
  'Bougie', 'Pylône', 'Serrure', 'Mégohm', 'Clé-à-Molette', 'Minuit', 'Dix-Huit', 'Tesson',
  'Pigment', 'Caillou', 'Ferraille', 'Souffle', 'Agrafe', 'Gouttière', 'Réverbère',
  'Lacet', 'Carbone', 'Mâchefer', 'Sulfure', 'Glaçon', 'Suie', 'Barbelé', 'Bémol',
  'Rivet', 'Chrome', 'Astic', 'Flaque', 'Charbon', 'Étincelle', 'Mortaise', 'Tungstène',
  'Chape', 'Clapet', 'Ressac', 'Sablier', 'Peltier', 'Goudron', 'Zinc', 'Bouchon',
  'Écrou', 'Molleton', 'Virgule', 'Trémolo', 'Mastic', 'Tourniquet', 'Pivot', 'Lanterne',
  'Antenne', 'Dédale', 'Opale', 'Litanie', 'Marteau', 'Galet', 'Fuseau', 'Crampon',
  'Soudure', 'Pendule', 'Pervenche', 'Pastille', 'Bougeoir', 'Sillon', 'Brouillard',
  'Résine', 'Croche', 'Enclume', 'Girouette', 'Plomb', 'Trèfle', 'Vigie', 'Bobine',
  'Bruine', 'Ambre', 'Patine', 'Stuc', 'Cuivre', 'Tarlatane', 'Loquet', 'Carrelet',
  'Sous-Titre', 'Décimale', 'Papier-Calque', 'Sans-Nom', 'Dernier-Métro', 'Point-Mort',
  'Blanc-Seing', 'Deux-Temps', 'Hors-Champ', 'Fin-de-Course', 'Mauvais-Œil'
];
const RND_QUARTIERS = [
  'le Combat Zone', 'Little China', 'Japantown', 'Charter Hill', 'North Oak', 'Heywood',
  'The Glen', 'Rancho Coronado', 'Old Downtown', 'Upper Marina', 'South Night City',
  'Del Coronado Bay', 'Pacifica', 'Watson', 'le quartier corporatiste', 'les docks',
  'la périphérie nord', 'un bloc-tour de Westbrook', 'une arcologie d’Arasaka',
  'la zone portuaire', 'Kabuki', 'Arroyo', 'Vista del Rey', 'Santo Domingo',
  'les friches industrielles de l’est', 'un camp nomade de la Route 5', 'Little Europe',
  'les sous-sols du Métro abandonné', 'une barge-logement de la baie', 'Corpo Plaza',
  'un village de containers sous l’autoroute', 'la zone franche de l’aéroport',
  'les tours Megabuilding H4', 'un quartier flottant de Del Coronado',
  'la ceinture d’entrepôts de Watson', 'Laguna Bend, avant la montée des eaux',
  'une ville-champignon du désert', 'Atlanta, puis Night City à douze ans',
  'une station orbitale basse', 'Marseille, avant la quarantaine', 'Osaka',
  'une colonie agricole du Midwest', 'Chicago sous couvre-feu', 'la zone rouge de Berlin',
  'un dortoir de filiale à Hong-Kong', 'les champs pétroliers du Texas'
];
const RND_YEUX = [
  'bruns', 'noirs', 'gris', 'verts', 'bleus', 'noisette', 'ambre (optiques)',
  'argentés (optiques)', 'dépareillés', 'violets (optiques)', 'dorés (optiques)',
  'sans iris visible', 'rouges au flash', 'un œil opaque', 'très clairs, presque blancs',
  'optiques à diaphragme visible', 'bleu délavé', 'noirs laqués (optiques)'
];
const RND_CHEVEUX = [
  'noirs', 'blond platine', 'rasés', 'rouges', 'bleu électrique', 'châtains', 'blancs',
  'tressés', 'verts', 'décolorés', 'crâne tatoué', 'rasés sur les côtés', 'gris acier',
  'dreadlocks', 'coupe militaire', 'longs et mal coupés', 'orange vif', 'bicolores',
  'noirs à reflets violets', 'crête haute', 'chignon serré', 'nattes courtes',
  'cheveux synthétiques', 'rasés sauf une mèche'
];
const RND_SIGNES = [
  'cicatrice à la mâchoire', 'tatouage de gang effacé au laser', 'prothèse visible à l’avant-bras',
  'brûlure chimique dans le cou', 'pupilles qui reflètent la lumière', 'accent d’Europe de l’Est',
  'dents en céramique noire', 'main gauche entièrement chromée', 'boiterie discrète',
  'code-barres corporatiste sur la nuque', 'voix cassée', 'trois anneaux d’interface derrière l’oreille',
  'ongles en acier', 'traces de vieilles perfusions', 'sourire refait de travers',
  'deux doigts manquants à la main droite', 'ligne de sutures le long du crâne',
  'tatouage de prison entre le pouce et l’index', 'implant qui siffle quand il est fatigué',
  'peau dermsynth qui change de teinte', 'marque de brûlure d’un canon surchauffé',
  'un œil qui ne bouge jamais tout à fait avec l’autre', 'bégaiement sous pression',
  'tic de la paupière gauche', 'cheveux brûlés d’un côté', 'parle en regardant ailleurs',
  'odeur d’antiseptique qui ne part pas', 'plaque corporatiste rivetée à la clavicule',
  'rire trop fort, trop vite', 'ne retire jamais ses gants', 'tatouage de date sur l’avant-bras',
  'nez cassé deux fois', 'marche toujours près des murs', 'ongle d’index remplacé par une lame',
  'ne s’assoit jamais dos à une porte', 'veines luminescentes au poignet',
  'mâchoire renforcée qui déforme le profil', 'bague trop grande d’un mort',
  'accent du Sud qu’il n’arrive pas à perdre', 'une main qui tremble au repos',
  'compte à voix basse quand il réfléchit', 'cicatrices de combats de cage sur les coudes',
  'porte toujours la même veste, trouée', 'tatouage religieux recouvert par un autre'
];
const RND_LANGUES = [
  'anglais, français', 'anglais, espagnol', 'anglais, japonais',
  'anglais, mandarin, argot des rues', 'français, russe', 'anglais, allemand, argot corpo',
  'anglais, portugais', 'anglais, arabe', 'anglais, coréen',
  'anglais, italien, langue des signes', 'anglais, polonais', 'anglais, vietnamien',
  'français, arabe, argot des rues', 'anglais, suédois', 'anglais, haoussa',
  'anglais, tagalog', 'espagnol, portugais, créole', 'anglais, hébreu, russe',
  'anglais, hindi', 'japonais, mandarin', 'anglais, turc', 'anglais, swahili',
  'français, wolof', 'anglais, grec, argot des docks', 'anglais, farsi',
  'anglais, néerlandais, allemand', 'anglais seulement, et mal'
];
const RND_STYLES = [
  'Gang de rue — cuir, chaînes, couleurs affichées', 'Corporatiste — costume sombre impeccable',
  'Néo-militariste — treillis, bottes, rangers', 'Bohème High-Tech — surplus et bricolage',
  'Nomade — poussière, cuir râpé, bijoux de famille', 'Fashion victime — vêtements hors de prix',
  'Générique — tout pour ne pas être remarqué', 'Chic urbain — coupes nettes, couleurs froides',
  'Rétro — vêtements du siècle dernier, entretenus',
  'Asia Pop — couleurs saturées, logos contrefaits', 'Gothique industriel — noir, métal, sangles',
  'Médical — blouse, gants, poches pleines', 'Sportif — technique, léger, lavable',
  'Militaire d’occasion — grades arrachés', 'Workwear — bleu de travail et outils à la ceinture',
  'Luxe discret — rien de voyant, tout coûte cher', 'Patchwork — récupéré, recousu, superposé',
  'Religieux détourné — soutane coupée, croix d’acier', 'Uniforme volé d’une société de sécurité',
  'Scène — tenue de concert portée en pleine rue', 'Blanc intégral, taché en fin de nuit',
  'Imperméable long par tous les temps', 'Costume trois pièces usé jusqu’à la corde',
  'Tout en cuir synthétique noir, été comme hiver'
];
const RND_TAILLES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'S (sur mesure)', 'M (sur mesure)',
  'L (coupe large)', 'M (coupe ajustée)', 'XL (épaules modifiées)', 'sur mesure, cher'];
const RND_REPUT = [
  'inconnu au bataillon', 'un nom qui circule dans deux ou trois bars', 'fiable, cher, discret',
  'quelqu’un qui a survécu à quelque chose', 'mauvaise réputation, bons résultats',
  'passe pour plus dangereux qu’il ne l’est', 'a rendu service à trop de gens',
  'grillé chez les corpos, apprécié dans la rue', 'personne ne sait pour qui il travaille vraiment',
  'une vieille affaire que tout le monde raconte de travers', 'trop vu, trop reconnu',
  'on le recommande à voix basse', 'réputé incapable de refuser un contrat',
  'un nom sur une liste chez la LEDiv', 'le genre qu’on appelle en dernier recours',
  'poli, ponctuel, et on ne sait rien d’autre', 'a changé de nom deux fois',
  'tout le monde croit le connaître', 'protégé par quelqu’un, personne ne sait qui',
  'laisse toujours un témoin', 'n’a jamais trahi, et ça se sait',
  'a trahi une fois, et ça se sait aussi', 'passe pour mort depuis deux ans',
  'une légende de quartier, taille réelle décevante'
];
const RND_PROFS = [
  'ripperdoc', 'barman', 'coursier', 'flic de la LEDiv', 'dealer', 'mécano', 'fixer',
  'infirmière de nuit', 'videur', 'journaliste', 'receleur', 'chauffeur', 'technicien réseau',
  'avocat commis d’office', 'prêteur sur gages', 'chef de gang', 'cadre corpo', 'tatoueur',
  'garagiste', 'passeur', 'concierge d’immeuble', 'informateur', 'armurier', 'croupier',
  'docker', 'serveuse de nuit', 'disquaire', 'cuisinier de rue', 'gardien de parking',
  'pilote d’AV', 'courtier en données', 'agent immobilier véreux', 'prêtre de quartier',
  'vétérinaire', 'photographe', 'traducteur', 'convoyeur de fonds', 'bookmaker',
  'chimiste clandestin', 'laveur de vitres de gratte-ciel', 'conducteur de métro',
  'brocanteur', 'maître-chien', 'standardiste de secours', 'prof de lycée',
  'ingénieur en disponibilité', 'danseuse de club', 'chauffeur de corbillard',
  'archiviste municipal', 'démonteur d’épaves', 'livreur de nuit', 'serrurier',
  'tenancier de salle de jeu', 'inspecteur des impôts', 'comptable de gang',
  'maquilleur de studio', 'éboueur', 'agent de sécurité d’arcologie'
];
const RND_LIENS = [
  'a grandi avec', 'lui doit la vie', 'ancien coéquipier', 'famille', 'ex', 'colocataire',
  'l’a sorti de garde à vue', 'partage un secret', 'même unité, autrefois',
  'créancier bienveillant', 'l’a recousu une fois', 'se sont rencontrés en cellule',
  'parrain de son gosse', 'a travaillé pour lui, puis contre lui', 'le loge quand ça tourne mal',
  'lui a appris le métier', 'était là la nuit en question', 'lui écrit encore',
  'client devenu ami', 'ne se voient qu’une fois par an, sans faute',
  'se sont sauvés mutuellement, à tour de rôle', 'frère ou sœur adoptive',
  'a payé sa première arme', 'ne lui a jamais rien demandé'
];
const RND_CONFLITS = [
  'contrat qui a mal tourné', 'dette impayée', 'témoignage', 'territoire', 'trahison',
  'un mort qu’on lui met sur le dos', 'une arme volée', 'jalousie professionnelle',
  'histoire de famille', 'un dossier qui aurait dû rester fermé', 'une femme, un homme, les deux',
  'un marché conclu derrière son dos', 'une opération qu’il a refusé de faire',
  'une dénonciation anonyme', 'un chargement perdu en mer', 'un brevet volé',
  'un cadavre jamais retrouvé', 'une promesse tenue à quelqu’un d’autre',
  'une humiliation en public', 'un partage de butin qui n’a jamais eu lieu',
  'un gosse pris entre deux feux', 'une erreur de ciblage'
];
const RND_VEUT = [
  'le récupérer vivant', 'récupérer son argent', 'le faire taire', 'l’humilier en public',
  'reprendre ce qui lui appartient', 'le voir tomber, sans se salir les mains',
  'une excuse pour frapper', 'qu’il quitte la ville', 'le faire travailler pour lui',
  'une confession enregistrée', 'qu’il souffre d’abord', 'le nom de celui qui l’a envoyé',
  'récupérer le corps', 'qu’il revienne, simplement', 'que ça s’arrête, quel qu’en soit le prix'
];
const RND_MOTIFS = [
  'rembourser ce qu’il doit avant la fin de l’année', 'retrouver quelqu’un qui a disparu',
  'monter assez haut pour ne plus jamais avoir peur', 'faire sortir un proche d’un contrat',
  'effacer un dossier qui existe encore quelque part', 'se payer l’implant qui change tout',
  'prouver qu’il valait mieux que ce qu’on a dit de lui', 'quitter Night City avec assez pour vivre',
  'venger une nuit dont il ne parle jamais', 'tenir en vie les quelques personnes qui restent',
  'racheter l’immeuble où il a grandi', 'faire tomber la filiale qui a licencié son père',
  'payer la cuve de régénération d’un ami', 'devenir assez connu pour être intouchable',
  'retrouver le nom sous lequel il est né', 'finir le travail que quelqu’un d’autre a commencé',
  'faire sortir sa sœur de l’arcologie', 'remonter jusqu’à celui qui a signé l’ordre',
  'se faire oublier, une bonne fois', 'rendre l’argent, à la personne près',
  'obtenir un passeport orbital', 'tenir encore un an sans retomber',
  'retrouver les enregistrements de sa première vie', 'protéger un gamin qui ne sait rien'
];
const RND_PEURS = [
  'de finir comme son prédécesseur', 'de perdre le peu d’humanité qui lui reste',
  'des espaces fermés depuis une intervention ratée', 'de devoir choisir entre deux fidélités',
  'de retourner en cellule', 'que l’on découvre son vrai nom', 'de ne plus rien ressentir',
  'des hôpitaux corpo', 'de manquer d’argent au mauvais moment',
  'de se réveiller sans se souvenir de la veille', 'd’être reconnu dans la rue',
  'de l’eau depuis la montée de la baie', 'des foules', 'du silence complet',
  'de décevoir la seule personne qui compte', 'de la braindance', 'de vieillir sans personne',
  'des chiens de garde cybernétiques', 'de perdre la main', 'd’être filmé',
  'que son implant le lâche en pleine action', 'de croiser quelqu’un qu’il croyait mort'
];
/* Icône du netrunner, pour la feuille de complément */
const RND_ICO_QUAL = ['grossière', 'correcte', 'soignée', 'remarquable', 'signature reconnaissable',
  'anonyme par choix', 'achetée toute faite', 'écrite à la main, ligne par ligne'];
const RND_ICONES = [
  'Une silhouette en fil de fer, sans visage, qui laisse une traînée de chiffres.',
  'Un corbeau de métal noir dont les plumes sont des fragments de code.',
  'Un homme en costume dont la tête est un écran de neige.',
  'Une méduse translucide qui pulse au rythme de la connexion.',
  'Un enfant en uniforme d’écolier, trop calme, qui regarde toujours vers le haut.',
  'Une statue de marbre fendue dont les fissures brillent en bleu.',
  'Un essaim de papillons blancs qui se reforme à chaque déplacement.',
  'Une combinaison de plongée vide, debout, qui marche toute seule.',
  'Un renard de verre, visible seulement par ses reflets.',
  'Un mannequin de vitrine au sourire peint, articulé comme un pantin.',
  'Une colonne de fumée qui prend brièvement forme humaine.',
  'Un chevalier d’échecs grandeur nature, en céramique ébréchée.',
  'Un néon publicitaire décroché, qui grésille en se déplaçant.',
  'Une main gantée, seule, grande comme un homme.',
  'Un squelette de métal recouvert d’affiches arrachées.',
  'Un moine encapuchonné dont la robe est un ciel de nuit.',
  'Une cabine téléphonique ambulante, porte entrouverte.',
  'Un reflet : la copie exacte de la personne qui regarde.',
  'Un chien errant en fourrure de câbles, qui précède toujours son maître.',
  'Une marée de sable noir qui se soulève en silhouette.',
  'Un vieux téléviseur sur deux pattes d’oiseau.',
  'Une poupée de porcelaine réparée à l’or, au regard fixe.',
  'Un essaim de lucioles rouges enfermé dans une forme humaine.',
  'Rien du tout : un trou dans l’image, de la taille d’un homme.'
];
/* Domaines d'expertise et armes d'escrime, pour les spécialisations */
const RND_EXPERTS = [
  'armement militaire', 'histoire des corporations', 'médecine légale', 'cyberware d’occasion',
  'contrefaçon d’art', 'routes du désert', 'réseaux de distribution', 'droit corporatiste',
  'braindance', 'musique du XXᵉ siècle', 'architecture des arcologies', 'poisons',
  'serrurerie ancienne', 'mécanique des AV', 'faune mutée', 'protocoles de sécurité bancaire',
  'gangs de Night City', 'orbitales et colonies', 'toxicologie', 'marchés noirs d’organes',
  'traçage de communications', 'explosifs industriels', 'cultes urbains', 'vins et alcools',
  'généalogie corporatiste', 'épaves et récupération', 'drones de surveillance'
];
const RND_ESCRIME = ['épée longue', 'katana', 'sabre', 'rapière', 'épée courte monofilament',
  'machette', 'bâton', 'couteau de combat', 'dague lestée', 'lame de cyberbras'];
const RND_LANGUE_SEULE = ['japonais', 'mandarin', 'espagnol', 'russe', 'allemand', 'français',
  'arabe', 'coréen', 'portugais', 'italien', 'polonais', 'vietnamien', 'swahili', 'hindi',
  'turc', 'farsi', 'hébreu', 'tagalog', 'grec', 'néerlandais', 'wolof', 'haoussa',
  'argot des rues', 'argot corpo', 'langue des signes', 'créole', 'suédois'];

/* Familles de cybernétique privilégiées par profil */
const RND_CYB = {
  solo: ['Neuromatériel', 'Cyberoptique', 'Implants cybernétiques', 'Biomatériel', 'Cybermembres', 'Cyberarmes'],
  netrunner: ['Neuromatériel', 'Cyberoptique', 'Implants cybernétiques', 'Senseurs'],
  techie: ['Cybermembres', 'Cyberoptique', 'Implants cybernétiques', 'Neuromatériel', 'Senseurs'],
  medtech: ['Biomatériel', 'Cyberoptique', 'Senseurs', 'Implants cybernétiques', 'Transplants'],
  media: ['Cyberoptique', 'Cyberaudio', 'Senseurs', 'Implants cybernétiques'],
  rockerboy: ['Accessoires de mode', 'Cyberaudio', 'Biomatériel', 'Implants cybernétiques'],
  fixer: ['Cyberaudio', 'Neuromatériel', 'Cyberoptique', 'Implants cybernétiques', 'Accessoires de mode'],
  lediv: ['Cyberoptique', 'Neuromatériel', 'Implants cybernétiques', 'Biomatériel', 'Senseurs'],
  corpo: ['Neuromatériel', 'Cyberoptique', 'Biomatériel', 'Accessoires de mode', 'Transplants'],
  nomade: ['Biomatériel', 'Cyberoptique', 'Implants cybernétiques', 'Cybermembres', 'Senseurs']
};

/* Ce que chaque profil se fait poser en premier, dans l'ordre : ce sont les pièces
   que le livre décrit comme le cœur de métier. Le tirage les suit avant de piocher
   dans les familles ci-dessus, pour qu'un personnage ait d'abord ce qui lui sert. */
const RND_WISH = {
  solo: ['CYBEROPTIQUE (UN OEIL)', 'Booster Kerenzikov I', 'Reflexes Implantés',
    'Renforcement Osseux Alpha', 'Muscles Gréffés I', 'Anti Douleur', 'Booster Kerenzikov II',
    'Treillissage des Muscles et des Os I', 'Booster d’Adrénaline', 'Cyberaudio',
    'Remplacement Osseux', 'Eventreurs (Rippers)', 'Cyberbras', 'Booster Sandevistan',
    'Cablage Neuromoteur Intégral I', 'Muscles Gréffés II', 'Pompes Artérielles',
    'Substitut Musculaire I', 'Processeur d’Ambidextrie I', 'Booster Kerenzikov III'],
  netrunner: ['Connexion CyberConsoles', 'Interface neurale directe', 'Neuromat (processeur)',
    'Support de Puces I', 'Mémoire Interne (Wetdrive)', 'Afficheur Neural',
    'CYBEROPTIQUE (UN OEIL)', 'Accélérateur Neural', 'Connexion WetDrive',
    'Cellulaire Implanté', 'Support de Puces II', 'Afficheur Rétinien',
    'Ordicorps Zetatech', 'Moniteur E Cyber-Sniffer', 'Uni-Link', 'Anti Douleur',
    'Liaison Satellite', 'LockDown'],
  techie: ['Cybermain indépendante', 'CYBEROPTIQUE (UN OEIL)', 'Moniteur E Cyber-Sniffer',
    'Neuromat (processeur)', 'Support de Puces I', 'Afficheur Rétinien',
    'Cyberbras capacitant', 'Connexion Véhicule', 'Analyseur Chimique', 'Cyberaudio',
    'Fleshmount', 'Détecteur de Radiation', 'Cybersenseur Normal', 'Cyberbras',
    'Gyrostabilisateur', 'Processeur d’Ambidextrie I'],
  medtech: ['CYBEROPTIQUE (UN OEIL)', 'Analyseur de Drogues', 'Analyseur Chimique',
    'Life Scan Monitor', 'Auto-Injecteur', 'Anticorps Améliorés', 'Cybersenseur Normal',
    'Support de Puces I', 'Néo-Poumons', 'Foie Amélioré', 'Anti-Epidémie',
    'Cyberaudio', 'Afficheur Rétinien', 'Reins Améliorés', 'Nanochirurgiens',
    'Cœur Auxiliaire', 'Unité de survie Cérébrale'],
  media: ['Magnétoscope Audio/Vidéo', 'CYBEROPTIQUE (UN OEIL)', 'Cyberaudio',
    'Commo Implanté', 'Magnétophone Digital', 'Oreille Omnidirectionnel',
    'Cellulaire Implanté', 'Afficheur Rétinien', 'Masquage Vocal', 'Timesquare Rétinien',
    'Oreille Externe', 'Implant «Sectrum»', 'Liaison Satellite', 'Empreintes Variables'],
  rockerboy: ['Sonorisation', 'Audiovox', 'Cyberaudio', 'New Throat', 'Mood skin',
    'Tatouage lumineux', 'DermSynth Luminescente', 'Phéromones Désir', 'Nano-cosmétiques',
    'DermTeinte Variable', 'Ongles Show-Off', 'CYBEROPTIQUE (UN OEIL)',
    'Techchev Fibres optiques avec éclairage', 'Transparent Skin', 'Beauté Accrue'],
  fixer: ['Cellulaire Implanté', 'Commo Implanté', 'CYBEROPTIQUE (UN OEIL)',
    'Masquage Vocal', 'Poche Sous-Dermique Petite', 'Empreintes Variables', 'Cyberaudio',
    'Magnétophone Digital', 'Phéromones Crédulité', 'Poche Sous-Dermique Kangourou',
    'Afficheur Rétinien', 'Neuromat (processeur)', 'Timesquare Rétinien', 'Audiovox'],
  lediv: ['CYBEROPTIQUE (UN OEIL)', 'Commo Implanté', 'Booster Kerenzikov I',
    'Reflexes Implantés', 'Cyberaudio', 'Détecteur de Mouvement (senseur)',
    'Sécurity Scanner (Base)', 'Anti Douleur', 'Magnétoscope Audio/Vidéo',
    'Renforcement Osseux Alpha', 'Afficheur Rétinien', 'Booster d’Adrénaline',
    'Cam-O-Skin', 'Muscles Gréffés I', 'Booster Kerenzikov II'],
  corpo: ['Commo Implanté', 'CYBEROPTIQUE (UN OEIL)', 'Cellulaire Implanté',
    'Neuromat (processeur)', 'Afficheur Rétinien', 'Nano-cosmétiques', 'Masquage Vocal',
    'Beauté Accrue', 'Timesquare Rétinien', 'Cyberaudio', 'Phéromones Crédulité',
    'Liaison Satellite', 'Cœur Amélioré Alpha', 'Résistance aux UV', 'Support de Puces I'],
  nomade: ['Connexion Véhicule', 'CYBEROPTIQUE (UN OEIL)', 'GPS', 'Filtres Nasaux',
    'Biocompas', 'Reflexes Implantés', 'Cyberaudio', 'Récupération d’eau',
    'Filtre Trachéal', 'Renforcement Osseux Alpha', 'Estomac Secondaire',
    'Remplacement Osseux', 'Détecteur de Radiation', 'Muscles Gréffés I',
    'Treillissage des Muscles et des Os I', 'Capteurs d’Azote']
};

/* Les options que chaque profil fait monter sur ses pièces : une optique de
   solo reçoit un réticule, pas un appareil photo. */
const RND_WISH_OPT = {
  solo: ['Réticule', 'Infrarouge', 'Amplificateur de Lumière', 'Anti-Eblouissement',
    'Thermographe', 'Blindage (cyberoptique)', 'Téléoptique', 'Vision Périph. Améliorée',
    'Armure', 'Structure renforcée', 'Myomère épaissi', 'Holster de bras (Quickdraw)',
    'Réseau de visée cybernétique D/Tek', 'Lame rétractable', 'Ecoute Amplifiée',
    'Bègue de Visée', 'Ambidextrie', 'Poussée d’Adrénaline et d’Endorphine'],
  netrunner: ['Prise d’interface (cyberoptique)', 'Liaison Numérique', 'Afficheur Time Square',
    'Imageur Vidéo', 'Micro-Optique', 'Cybermodem', 'Liaison Wifi', 'Liaison Cybercom',
    'Implant Téléphonique', 'Prise d’interface (doigt)', 'Crypto Puces', 'Programmables',
    'Photomémorielle', 'Option Assimil', 'Compartiment de stockage'],
  techie: ['Micro-Optique', 'Affineur d’image', 'Téléoptique', 'Main outils', 'Techscanner',
    'Espace de rangement', 'Torche Cutter', 'Ciseaux/pince coupante', 'Mini-torche',
    'Prise d’interface (doigt)', 'Smartplate', 'Boîte à gants', 'Reconnaissance Visuelle Tech',
    'Monture à changement rapide', 'Pointeur laser'],
  medtech: ['Micro-Optique', 'Affineur d’image', 'Main médicale', 'Air hypo',
    'Ciseaux/pince coupante', 'Compartiment de stockage', 'Thermographe', 'Vidcam',
    'Liaison Micro-Enregistreur', 'Coprocesseur Visuel', 'Anti-Stress'],
  media: ['Appareil Photo 24 Mega Pixels', 'Caméra Emettrice', 'Imageur Vidéo',
    'Optique Microvidéo', 'Téléoptique', 'Liaison Micro-Enregistreur', 'Liaison Magnéto Digital',
    'Ecoute Amplifiée', 'Détecteurs de Micros', 'Mini cam', 'Vidcam',
    'Scanner Radio Large Bande', 'Microphone parabolique'],
  rockerboy: ['Changement de Couleur', 'Projecteur Rétinien', 'Verbal Eyes', 'Editeur de Son',
    'Bande Passante Elargie', 'Wearman', 'Ecran LCD', 'Audiovox Imitateur',
    'New Throat – Volume', 'New Throat – Perroquet', 'Reconnaissance Auditive Rocker'],
  fixer: ['Liaison Cybercom', 'Implant Téléphonique', 'Brouilleur Anti-Ecoute',
    'Détecteurs de Micros', 'Pisteur', 'Compas Cyberoptique', 'Micro-Optique',
    'Holster caché', 'Compartiment de stockage', 'Reconnaissance Auditive Corporate',
    'Variateur de Fréquence', 'Digi-ton ID'],
  lediv: ['Réticule', 'Amplificateur de Lumière', 'Infrarouge', 'Thermographe',
    'Scanner Radio Large Bande', 'Liaison Cybercom', 'Reconnaissance Visuelle Police',
    'Caméra Emettrice', 'Pisteur', 'Prise Taser', 'Vision Périph. Améliorée', 'Wanted'],
  corpo: ['Afficheur Time Square', 'Liaison Numérique', 'Implant Téléphonique',
    'Liaison Cybercom', 'Changement de Couleur', 'Anti-Eblouissement',
    'Reconnaissance Auditive Corporate', 'Voyage d’Affaires', 'Stylo plume',
    'Agent Spécial', 'Anti-Stress'],
  nomade: ['Compas Cyberoptique', 'Amplificateur de Lumière', 'Anti-Eblouissement',
    'Pressurisation (cyberoptique)', 'Etanchéité', 'Structure renforcée', 'Main outils',
    'Mini-torche', 'Orientation / Navigation', 'Détecteur de Radar', 'Fusée de détresse',
    'Mains/pieds magnétiques']
};
/* Gadgets que le tirage ne pose jamais tout seul */
const RND_OPT_HORS = ['Bombe', 'Grenade autopropulsée', 'Briquet', 'Parapluie', 'Stylo bille',
  'Catalepsie', 'Fish’n Chips', 'Casanova', 'Personnalité Poser', 'Pied tentacule',
  'One-shot spécial', 'Inductrice de Sommeil «SomaMat»'];

/* Ce qu'un tirage ne propose jamais de lui-même : ce sont des choix de joueur,
   pas du matériel de métier. */
const RND_CYB_HORS = ['Chirurgie sexuelle', 'Déclencheurs'];
/* Pièces exotiques : réservées aux profils qui les assument, et rarement */
const RND_CYB_EXOT = ['Cyber-queue', 'Cyber-tentacule', 'Queue de Combat', 'Queue d’équilibrage',
  'CyberBar', 'Branchies (implant)', 'Néo-Appendice', 'Crocs (Vampire)', 'Canines améliorées',
  'Cobra Cracheur', 'Cobra Cracheur Rétractable', 'Cybercobra', 'Castration physique',
  'Castration neurale', 'Stérilisation', 'Neutralisation', 'Implant Contraceptif',
  'Cyber-Pillow', 'Safe Love', 'Mr Studd / Midnight Lady'];

/* Grades de qualité du livre : prix relatif et fréquence dans la rue */
const RND_QUALITE = [
  { g: 'E', mult: 0.7, poids: 24 }, { g: 'D', mult: 1, poids: 46 },
  { g: 'C', mult: 3, poids: 20 }, { g: 'B', mult: 7, poids: 8 },
  { g: 'A', mult: 10, poids: 2 }
];

/* Familles d'armes privilégiées par profil */
const RND_ARM = {
  solo: ["Fusils d'assaut (Armée)", 'Pistolets mitrailleurs lourds', 'Fusils à pompe', 'Pistolets automatiques lourds'],
  lediv: ['Pistolets automatiques lourds', 'Fusils à pompe', "Fusils d'assaut (Armée)"],
  nomade: ['Fusils de précision', 'Fusils à pompe', 'Pistolets automatiques lourds', 'Armes blanches'],
  techie: ['Pistolets automatiques légers', 'Armes blanches', 'Tasers'],
  netrunner: ['Pistolets automatiques légers', 'Tasers'],
  medtech: ['Pistolets automatiques légers', 'Tasers'],
  media: ['Pistolets automatiques légers', 'Tasers'],
  rockerboy: ['Pistolets automatiques légers', 'Armes blanches'],
  fixer: ['Pistolets automatiques légers', 'Pistolets automatiques lourds'],
  corpo: ['Pistolets automatiques légers', 'Tasers']
};
/* Catégories d'équipement privilégiées par profil */
const RND_EQ = {
  solo: ['Divers', 'Médical', 'Communication', 'Vêtements spéciaux et sacs'],
  netrunner: ['Électronique personnelle', 'Communication', 'Surveillance', 'Outils'],
  techie: ['Outils', 'Électronique personnelle', 'Divers', 'Transport'],
  medtech: ['Médical', 'Outils', 'Communication', 'Divers'],
  media: ['Optique', 'Surveillance', 'Communication', 'Électronique personnelle'],
  rockerboy: ['Divers', 'Vêtements spéciaux et sacs', 'Communication', 'Logement'],
  fixer: ['Communication', 'Logement', 'Surveillance', 'Divers'],
  lediv: ['Communication', 'Surveillance', 'Médical', 'Transport'],
  corpo: ['Logement', 'Communication', 'Électronique personnelle', 'Optique'],
  nomade: ['Transport', 'Outils', 'Divers', 'Médical']
};

/* ---------- Petits outils ---------- */
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuf = a => { const c = a.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
const pickN = (a, n) => shuf(a).slice(0, n);
const chance = p => Math.random() < p;

/** Âge tiré avec un poids réaliste : la plupart des personnages sont jeunes */
function rndAge() {
  const r = Math.random();
  if (r < 0.58) return ri(17, 27);
  if (r < 0.85) return ri(28, 36);
  return ri(37, 52);
}

/** Caractéristiques : le profil de l'archétype, bousculé de ±2 au maximum */
function rndCaracs(base, sacrifice) {
  const c = {}; RULES.STATS.forEach(s => c[s] = base[s]);
  for (let i = 0; i < 14; i++) {
    const a = pick(RULES.STATS), b = pick(RULES.STATS);
    if (a === b) continue;
    if (c[a] - 1 < Math.max(RULES.STAT_MIN, base[a] - 2)) continue;
    if (c[b] + 1 > Math.min(RULES.STAT_MAX, base[b] + 2)) continue;
    c[a]--; c[b]++;
  }
  let n = sacrifice, garde = 300;
  while (n > 0 && garde--) {
    const s = pick(RULES.STATS);
    if (c[s] > RULES.STAT_MIN) { c[s]--; n--; }
  }
  return c;
}

/* Vivier des compétences « de couleur » : ce qui s'attrape dans la rue,
   plus ce que portent les caractéristiques fortes du personnage. Un solo
   n'apprend pas la botanique parce que le tirage est tombé dessus. */
const RND_RUE = ['CONNAISSANCE DE LA RUE', 'PERCEPTION', 'ESQUIVE', 'ATHLETISME',
  'CONDUIRE AUTOMOBILE', 'CONDUIRE MOTO', 'DISCRETION', 'SE CACHER / SEMER',
  'BARATIN & PERSUASION', 'ENDURANCE', 'PISTOLET', 'BAGARRE', 'MÊLÉE', 'ESCALADE',
  'NATATION', 'JEU', 'SEDUCTION', 'INTIMIDATION', 'CROCHETER', 'LANGUES ETRANGÈRES',
  'HABILLEMENT ET STYLES', 'LOOK', 'MUSIQUE', 'DANSE', 'CONTREFACONS', 'PICKPOCKET',
  'SUIVRE / PISTER', 'SURVIE', 'PERCEPTION HUMAINE', 'ETIQUETTE', 'INTERFACE',
  'MEDTECH', 'FORCE', 'LANCER', 'PERFORMANCE', 'ELOQUENCE', 'CORRUPTION', 'COMÉDIE',
  'ARTS MARTIAUX', 'DEGUISEMENT', 'ELECTRONIQUE', 'EXPERT'];
/* Savoirs de salle de cours : réservés aux têtes bien faites */
const RND_ACADEM = ['ANTHROPOLOGIE', 'BIBLIOTHEQUE', 'BIOLOGIE', 'BOTANIQUE', 'CHIMIE',
  'GEOLOGIE', 'HISTOIRE', 'MATHEMATIQUES', 'PHYSIQUE', 'ZOOLOGIE', 'ENSEIGNEMENT',
  'GESTION', 'INVESTISSEMENT', 'EDUCATION', 'DIAGNOSTIC', 'CONNAISSANCE DES SYSTÈMES',
  'LANGAGE INFORMATIQUE', 'PROGRAMMATION'];

/** Les compétences que ce personnage-là pourrait plausiblement avoir ramassées */
function vivierCouleur(ch, deja) {
  const forts = RULES.STATS.slice()
    .sort((a, b) => (ch.caracs[b] || 0) - (ch.caracs[a] || 0)).slice(0, 3);
  const tete = (ch.caracs.INT || 0) >= 7;
  return (DB.skills || []).filter(s => {
    const n = noAcc(s.nom);
    if (n === 'adrenaline' || deja.has(n)) return false;
    if (RND_ACADEM.includes(s.nom)) return tete && chance(0.45);
    if (RND_RUE.includes(s.nom)) return true;
    return s.carac && forts.includes(s.carac) && chance(0.6);
  }).map(s => s.nom);
}

/** Les spécialisations des compétences à pointillés, sur la feuille et dans la fiche */
function rndSpecs(ch) {
  const sp = {};
  const t = n => (ch.competences || []).find(x => noAcc(x.nom) === noAcc(n));
  const pose = (comp, cle, val) => { if (comp && val) { comp.spec = val; sp[cle] = val; } };
  const styles = (DB.martial_arts && DB.martial_arts.styles) || [];
  pose(t('ARTS MARTIAUX'), 'Arts Martiaux', styles.length ? pick(styles).nom : null);
  pose(t('ESCRIME'), 'Escrime', pick(RND_ESCRIME));
  pose(t('EXPERT'), 'Expert', pick(RND_EXPERTS));
  pose(t('LANGUES ETRANGÈRES'), 'Langue 1', pick(RND_LANGUE_SEULE));
  return sp;
}

/** Compétences : le cœur de métier de l'archétype, puis quelques compétences de couleur */
function rndSkills(ch, arch, spec) {
  const budget = RULES.skillPoints(ch);
  const cap = RULES.ageRow(ch.age).max;
  const coeur = Math.round(budget * (0.80 + Math.random() * 0.14));
  const alloc = allocSkills(shapeTargets(arch.skills, spec), coeur, cap);
  const list = alloc.skills.map(s => ({ nom: s.nom, niv: s.niv, spec: '' }));
  let reste = budget - (coeur - alloc.reste);

  const deja = new Set(list.map(x => noAcc(x.nom)));
  const nb = 2 + (ch.age >= 30 ? 1 : 0) + (ch.age >= 42 ? 1 : 0)
    + (spec === 'poly' ? 2 : 0) + ri(0, 1);
  const couleur = pickN(vivierCouleur(ch, deja), nb);
  couleur.forEach(nom => {
    if (reste <= 0) return;
    const co = RULES.skillCoeff(nom);
    const vise = chance(0.55) ? 1 : (chance(0.7) ? 2 : 3);
    const niv = Math.min(vise, cap, Math.floor(reste / co));
    if (niv < 1) return;
    list.push({ nom, niv, spec: '' });
    reste -= niv * co;
  });
  /* les points qui traînent encore montent le cœur de métier */
  let garde = 60;
  while (reste > 0 && garde--) {
    const s = pick(list);
    const co = RULES.skillCoeff(s.nom);
    const lim = noAcc(s.nom) === 'adrenaline' ? 2 : cap;
    if (s.niv < lim && reste >= co) { s.niv++; reste -= co; }
  }
  ch.competences = list.sort((a, b) => b.niv - a.niv || a.nom.localeCompare(b.nom, 'fr'));
  ch.specs = rndSpecs(ch);
}

/** Avantages et défauts, dans les limites du livre (3 défauts, 15 points) */
function rndTraits(ch, arch) {
  const trouve = (src, n) => src.find(x => noAcc(x.nom) === noAcc(n));
  const traits = [];
  const nomPris = n => traits.some(t => noAcc(t.nom) === noAcc(n));

  const cible = ri(1, 3);
  let gagnes = 0;
  shuf(arch.df).concat(shuf(DB.defects.map(x => x.nom))).forEach(nom => {
    if (traits.filter(t => t.type === 'defaut').length >= cible) return;
    const def = trouve(DB.defects, nom);
    if (!def || nomPris(nom)) return;
    const couts = (def.couts || []).filter(c => c < 0);
    if (!couts.length) return;
    const c = pick(couts);
    if (gagnes + Math.abs(c) > RULES.DEF_MAX_POINTS) return;
    gagnes += Math.abs(c);
    traits.push({ nom: def.nom, type: 'defaut', cout: c, table: def.table || null });
  });

  let pa = RULES.PA_START + gagnes;
  shuf(arch.av).concat(shuf(DB.advantages.map(x => x.nom))).forEach(nom => {
    if (pa <= 0 || traits.filter(t => t.type !== 'defaut').length >= 6) return;
    const def = trouve(DB.advantages, nom);
    if (!def || nomPris(nom)) return;
    const couts = (def.couts || []).filter(c => c > 0 && c <= pa);
    if (!couts.length) return;
    const c = pick(couts);
    pa -= c;
    traits.push({ nom: def.nom, type: 'avantage', cout: c, table: def.table || null });
  });
  /* un effet court dans la colonne « Effet » de la feuille */
  traits.forEach(t => {
    const def = trouve(t.type === 'defaut' ? DB.defects : DB.advantages, t.nom);
    if (!def) return;
    const l = String(def.desc || '').replace(/\s+/g, ' ').split(/[.;:]/)[0].trim();
    if (l) t.note = l.length > 52 ? l.slice(0, 50) + '…' : l;
  });
  ch.traits = traits;
}

/* ---------- Achats ---------- */
const prixOk = x => x && x.prix !== null && x.prix !== undefined && x.prix > 0;

function rndAchats(ch, arch, niveauCyber) {
  const argent = RULES.money(ch);
  const sp = arch.split;
  const reste = () => argent - RULES.spent(ch);
  ch.inventaire = []; ch.cyber = [];

  /* Le réglage « cybernétique » pèse sur le partage du budget de départ :
     au niveau le plus haut, l'essentiel de l'argent part dans la chair, et
     c'est l'armure et les armes qui trinquent. */
  const n = clamp(niveauCyber, 0, 3);
  const partCyber = Math.min(82, sp.cyber * [0.4, 0.9, 1.45, 2.1][n]);
  const autres = Math.max(1, 100 - sp.cyber);
  const ech = Math.max(0.15, (100 - partCyber) / autres);
  const bud = {
    cyber: argent * partCyber / 100,
    armure: argent * sp.armure * ech / 100,
    armes: argent * sp.armes * ech / 100,
    divers: argent * sp.divers * ech / 100
  };

  /* Un netrunner paie sa console avant sa chair : on lui réserve sa part. */
  const inter = (ch.competences || []).find(x => noAcc(x.nom) === 'interface');
  const gros = inter && inter.niv >= 5;
  const budNet = !inter || inter.niv < 3 ? 0
    : Math.min(argent * 0.55, bud.divers * 0.9
      + argent * (gros ? 0.34 : 0.16));
  bud.cyber = Math.max(argent * 0.08, bud.cyber - budNet * 0.6);
  bud.divers = Math.max(0, bud.divers - budNet * 0.4);

  /* ---------- Matériel du Net, pour qui sait s'en servir ---------- */
  if (inter && inter.niv >= 3 && DB.net_hardware && DB.net_programs) {
    const consoles = DB.net_hardware.consoles.filter(c => c.prix && c.prix <= budNet * 0.75);
    if (consoles.length) {
      const c = pick(consoles.sort((a, b) => b.prix - a.prix).slice(0, 3));
      ch.inventaire.push({
        type: 'console', nom: c.nom, prix: c.prix, qte: 1, vitesse: c.vitesse,
        memoire: c.memoire, mur: c.mur, ports: c.ports,
        port_connexion: c.port_connexion, port_sortie: c.port_sortie, detail: c.detail
      });
      /* options branchées sur les ports de la console */
      const cap = Number(c.port_sortie || c.port_connexion || 0) || 0;
      let pris = 0, g = 14, no = ri(1, 4);
      while (no > 0 && g-- > 0 && cap > 0) {
        const place = cap - pris;
        const l = (DB.net_hardware.options || []).filter(o => prixOk(o)
          && (Number(o.port) || 0) <= place && o.prix <= reste() * 0.4
          && !ch.inventaire.some(x => x.type === 'option_net' && x.nom === o.nom));
        if (!l.length) break;
        const o = pick(l);
        pris += Number(o.port) || 0;
        ch.inventaire.push({
          type: 'option_net', nom: o.nom, prix: o.prix, qte: 1,
          categorie: o.type, port: o.port, notes: o.detail
        });
        no--;
      }
      /* des programmes, dans la limite de la mémoire de la console */
      let um = Number(c.memoire) || 10, g2 = 40;
      const utiles = ['Intrusion', 'Décryptage', 'Détection', 'Furtivité', 'Protection',
        'Anti-programme', 'Anti-système', 'Utilitaire'];
      while (g2-- > 0) {
        const l = DB.net_programs.filter(x => x.prix && x.um && x.um <= um
          && x.prix <= reste() * 0.5 && utiles.includes(x.classe)
          && !ch.inventaire.some(y => y.type === 'programme' && y.nom === x.nom));
        if (!l.length) break;
        const x = pick(l);
        ch.inventaire.push({
          type: 'programme', nom: x.nom, prix: x.prix, qte: 1, classe: x.classe,
          force: x.force, um: x.um, fonction: x.fonction, desc: x.desc
        });
        um -= x.um;
        if (um <= 0) break;
      }
    }
  }


  /* ---------- Cybernétique ---------- */
  const EMP = ch.caracs.EMP;
  const humMax = Math.max(0, (EMP - 2)) * 10 + 9;
  const facteur = [0.3, 0.55, 0.8, 1][n];
  const humCible = humMax * facteur;
  const fams = RND_CYB[arch.id] || ['Cyberoptique'];
  const bases = DB.cyberware.filter(c => c.role !== 'option' && prixOk(c)
    && !RND_CYB_HORS.includes(c.categorie) && !RND_CYB_EXOT.includes(c.nom));
  const possede = x => RULES.cyberFlat(ch).some(y => noAcc(y.nom) === noAcc(x));
  const maxPieces = [ri(1, 2), ri(2, 4), ri(4, 7), ri(6, 11)][n];
  let depCyber = 0;
  const margeCyber = () => Math.min(bud.cyber - depCyber, reste());

  /* Grade de la pièce, d'après la table de qualité du livre : le prix suit. */
  const qualite = (prix, marge) => {
    if (prix * 3 <= marge * 0.55 && chance(0.16)) return { g: 'C', prix: Math.round(prix * 3) };
    if (chance(0.22)) return { g: 'E', prix: Math.round(prix * 0.7) };
    return { g: 'D', prix };
  };

  const poseOptions = rig => {
    const max = RULES.slotsMax(rig);
    if (!max || !(rig.accepte || []).length) return;
    let k = ri(0, Math.min(3, max)), g = 12;
    while (k > 0 && g-- > 0) {
      const libre = RULES.slotsLeft(rig);
      const marge = margeCyber();
      if (marge <= 0) break;
      const opts = DB.cyberware.filter(o => o.role === 'option' && prixOk(o)
        && (rig.accepte || []).includes(o.hote)
        && !RND_CYB_EXOT.includes(o.nom) && !RND_OPT_HORS.includes(o.nom)
        && !(rig.options || []).some(x => noAcc(x.nom) === noAcc(o.nom))
        && ((o.cout_slot === null || o.cout_slot === undefined) ? 1 : Number(o.cout_slot)) <= libre
        && o.prix <= marge
        && RULES.humanityLost(ch) + (Number(o.humanite_moy) || 0) <= humCible);
      if (!opts.length) break;
      const vus = RND_WISH_OPT[arch.id] || [];
      const util = opts.filter(o => vus.includes(o.nom));
      const o = pick(util.length && chance(0.85) ? util : opts);
      depCyber += o.prix;
      rig.options.push({
        nom: o.nom, prix: o.prix || 0, humanite: o.humanite, humanite_moy: o.humanite_moy,
        cout_slot: (o.cout_slot === null || o.cout_slot === undefined) ? 1 : Number(o.cout_slot),
        hote: o.hote, effets: o.effets
      });
      k--;
    }
  };

  const poser = c => {
    const marge = margeCyber();
    const q = qualite(c.prix, marge);
    if (q.prix > marge) return false;
    if (RULES.humanityLost(ch) + (Number(c.humanite_moy) || 0) > humCible) return false;
    if (c.requiert && !possede(c.requiert)) return false;
    depCyber += q.prix;
    const rig = {
      type: 'cyber', nom: c.nom, prix: q.prix, qte: 1, humanite: c.humanite,
      humanite_moy: c.humanite_moy, categorie: c.categorie, effets: c.effets,
      qualite: q.g, slots: c.slots === undefined ? null : c.slots,
      accepte: c.accepte || [], options: []
    };
    ch.cyber.push(rig);
    poseOptions(rig);
    return true;
  };

  const plein = () => ch.cyber.length >= maxPieces
    || RULES.humanityLost(ch) >= humCible || margeCyber() <= 0;

  /* 1. ce que le métier impose, dans l'ordre */
  const nomCyb = {};
  bases.forEach(c => { nomCyb[noAcc(c.nom)] = c; });
  (RND_WISH[arch.id] || []).forEach(nom => {
    if (plein()) return;
    const c = nomCyb[noAcc(nom)];
    if (!c || possede(c.nom)) return;
    if (chance(0.88)) poser(c);
  });
  /* 2. puis on complète dans les familles du profil */
  let garde = 60;
  while (garde-- > 0 && !plein()) {
    const hum = RULES.humanityLost(ch);
    const plafond = margeCyber();
    const dispo = bases.filter(c => !possede(c.nom) && c.prix <= plafond
      && hum + (Number(c.humanite_moy) || 0) <= humCible
      && (!c.requiert || possede(c.requiert)));
    if (!dispo.length) break;
    const prefere = dispo.filter(c => fams.includes(c.categorie));
    const l = prefere.length && chance(0.9) ? prefere : dispo;
    if (!poser(pick(l))) break;
  }

  /* ---------- Armure ---------- */
  const budArm = Math.min(bud.armure * (0.7 + Math.random() * 0.9), reste());
  const lourd = ['solo', 'lediv', 'nomade'].includes(arch.id);
  const armures = DB.armor.armures.filter(a => prixOk(a) && a.prix <= budArm
    && (lourd || a.categorie !== 'Lourde'));
  if (armures.length) {
    const a = pick(armures.sort((x, y) => y.prix - x.prix).slice(0, 4));
    ch.inventaire.push({
      type: 'armure', nom: a.nom, prix: a.prix, qte: 1, sp: a.sp, zones: a.zones,
      humanite: a.humanite, humanite_moy: null
    });
  }

  /* ---------- Armes ---------- */
  const budArmes = bud.armes * (0.8 + Math.random() * 0.8);
  const cats = RND_ARM[arch.id] || ['Pistolets automatiques légers'];
  const achArme = (categories, plafond) => {
    const l = DB.weapons.filter(w => prixOk(w) && w.prix <= Math.min(plafond, reste())
      && categories.some(c => w.categorie === c));
    if (!l.length) return null;
    const w = pick(l.sort((a, b) => b.prix - a.prix).slice(0, 6));
    ch.inventaire.push({
      type: 'arme', nom: w.nom, prix: w.prix, qte: 1, prec: w.prec, degats: w.degats,
      calibre: w.calibre, chargeur: w.chargeur, cadence: w.cadence, portee: w.portee,
      dissimulation: w.dissimulation, fiabilite: w.fiabilite
    });
    return w;
  };
  const principale = achArme(cats, budArmes * 0.75);
  const secours = achArme(['Pistolets automatiques légers'], budArmes * 0.35);

  /* ---------- Munitions ---------- */
  [principale, secours].filter(Boolean).forEach(w => {
    const m = DB.ammo.classement.find(x => norCal(x.calibre) === norCal(w.calibre));
    if (!m || !m.prix_10) return;
    const boites = ri(2, 5);
    const prix = m.prix_10 * boites;
    if (prix > reste()) return;
    ch.inventaire.push({
      type: 'munition', nom: `Munitions ${m.calibre} (${boites * 10} balles)`,
      prix, qte: 1, effet: 'Standard', calibre: m.calibre, nb: boites * 10
    });
  });

  /* ---------- Équipement ---------- */
  const catsEq = RND_EQ[arch.id] || ['Divers'];
  let k = ri(4, 9), g3 = 40;
  while (k > 0 && g3-- > 0) {
    const l = DB.equipment.filter(e => prixOk(e) && e.prix <= reste() * 0.6
      && !ch.inventaire.some(x => noAcc(x.nom) === noAcc(e.nom))
      && (chance(0.78) ? catsEq.includes(e.categorie) : true));
    if (!l.length) break;
    const e = pick(l);
    ch.inventaire.push({
      type: 'equipement', nom: e.nom, prix: e.prix, qte: 1, notes: e.desc,
      categorie: e.categorie
    });
    k--;
  }
  ch.depensesLibres = 0;
}

/* ---------- Remplissage de la feuille ---------- */
function rndFeuille(ch, arch, o) {
  const f = ensureF(ch);
  const dv = RULES.derived(ch);
  const R = ficheRows();
  const set = (blk, i, vals) => { if (i < (R[blk] || 0)) Object.assign(rowObj(f, blk, i), vals); };

  f.joueur = o.pnj ? 'PNJ' : '';
  f.pseudonyme = o.alias;
  f.occupation = ch.concept;
  f.reputation = pick(RND_REPUT);
  f.cyberpsychose = dv.humPerdue ? `${dv.humPerdue} pts · EMP ${ch.caracs.EMP} ⇒ ${dv.empAct}` : '—';
  f.psy = 0;
  f.initiative = 'REF ' + ch.caracs.REF + ' + 1D10';
  f.eurodollars = `En poche : ${eb(dv.reste)}`;

  f.idnom = o.nomComplet; f.idalias = o.alias;
  f.genre = pick(['F', 'H', 'NB']);
  f.taille = ri(155, 197) + ' cm';
  f.poids = ri(48, 105) + ' kg';
  f.yeux = pick(RND_YEUX) + ' / ' + pick(RND_CHEVEUX);
  f.signe = pick(RND_SIGNES);
  f.ne = pick(RND_QUARTIERS);
  f.langues = pick(RND_LANGUES);
  f.style2 = pick(RND_TAILLES);
  f.style = pick(RND_STYLES);
  Object.assign(f.specs, ch.specs || {});

  f.histoire = [ch.description,
  `Nature ${ch.nature.toLowerCase()}, attitude ${ch.attitude.toLowerCase()}.`,
  `Cherche à ${pick(RND_MOTIFS)}. A peur ${pick(RND_PEURS)}.`].filter(Boolean).join(' ');

  /* Événements de vie : le résultat, pas les renvois de table */
  const propre = t => String(t || '')
    .replace(/\s*\((?:Table|Lancer)[^)]*\)/gi, '')
    .replace(/Consultez la table[^.]*\.?/gi, '')
    .replace(/\s{2,}/g, ' ').trim();
  (ch.evenements || []).slice(0, R.ev || 0).forEach((ev, i) => {
    const bouts = (ev.etapes || []).filter(s => s.jet !== '—')
      .map(s => propre(s.texte)).filter(t => t.length > 2);
    set('ev', i, { age: String(ev.annee), evt: (bouts[0] || 'Rien de notable').slice(0, 60),
      cons: bouts.slice(1).join(' · ').slice(0, 80) });
  });

  /* Relations */
  const perso = () => pick(RND_PRENOMS) + ' ' + pick(RND_NOMS);
  for (let i = 0; i < ri(2, 4); i++)
    set('ami', i, { nom: perso(), prof: pick(RND_PROFS), lien: pick(RND_LIENS), loy: String(ri(3, 9)) });
  for (let i = 0; i < ri(1, 3); i++)
    set('enn', i, { nom: perso(), prof: pick(RND_PROFS), conflit: pick(RND_CONFLITS), veut: pick(RND_VEUT) });
  for (let i = 0; i < ri(2, 4); i++)
    set('cont', i, { nom: perso(), occ: pick(RND_PROFS), inf: String(ri(2, 8)), loy: String(ri(2, 9)) });
  set('rep', 0, { niv: String(ri(1, 6)),
    quoi: pick(['un contrat réussi', 'une bagarre célèbre', 'une trahison', 'sa fiabilité',
      'un sauvetage', 'un braquage raté', 'ses tarifs', 'sa discrétion', 'un mort de trop']),
    aupres: pick(['la rue', 'les corpos', 'la LEDiv', 'les gangs', 'le milieu']) });

  /* Casier judiciaire */
  const tousCrimes = (DB.crimes.priorites || []).reduce((a, p) => a.concat(p.crimes || []), []);
  if (tousCrimes.length && chance(0.55)) {
    pickN(tousCrimes, ri(1, 2)).forEach((c, i) => set('cas', i, {
      crime: c.nom, prio: String(c.priorite || ''), peine: (c.peine || '').slice(0, 40),
      statut: pick(['purgée', 'en sursis', 'classée', 'en fuite'])
    }));
  }
  /* Permis */
  if ((ch.inventaire || []).some(x => x.type === 'arme'))
    set('per', 0, { type: 'Port d’arme dissimulée', num: 'NC-' + ri(10000, 99999),
      val: chance(0.7) ? ri(1, 3) + ' ans' : 'périmé' });
  set('per', 1, { type: 'Permis de conduire', num: 'NC-' + ri(100000, 999999),
    val: chance(0.85) ? 'valide' : 'faux' });

  /* Confrérie & ressources si les avantages ont été pris */
  const aTrait = n => (ch.traits || []).some(t => noAcc(t.nom).includes(noAcc(n)));
  if (aTrait('CONFRERIE')) Object.assign(grpObj(f, 'conf'), {
    type: pick(['Gang de rue', 'Clan nomade', 'Syndicat', 'Ordre religieux', 'Guilde technique']),
    rang: String(ri(1, 6)), taille: String(ri(12, 400)), estime: String(ri(2, 8)),
    ressource: pick(['armes', 'planque', 'informations', 'véhicules', 'main-d’œuvre'])
  });
  if (aTrait('RESSOURCES')) Object.assign(grpObj(f, 'ress'), {
    type: pick(['Corporation locale', 'Filiale média', 'Clinique privée', 'Société de sécurité']),
    rang: String(ri(1, 6)), taille: String(ri(20, 2000)), respect: String(ri(2, 8)),
    statut: pick(['stable', 'sous surveillance', 'confortable', 'en sursis'])
  });

  /* Blessures qui ont laissé une trace */
  const tablBles = (DB.annexes && DB.annexes.blessures) || [];
  if (tablBles.length) {
    const nbBl = ch.age >= 38 ? ri(0, 3) : (ch.age >= 26 ? ri(0, 2) : ri(0, 1));
    pickN(tablBles, nbBl).forEach((b, i) => set('bles', i, {
      bl: (b.nom || '').toLowerCase(),
      effet: String(b.texte || '').replace(/\s+/g, ' ').split('.')[0].slice(0, 70)
    }));
  }

  /* Cybermembres : ce qui est posé, et sur quel membre */
  rndMembres(ch, f, set);

  /* Complément netrunner : la console, ses ports et ses programmes */
  rndNet(ch, f);

  /* Armes, armures, munitions, cybernétique, avantages : report automatique */
  reporterAchats(ch, f);
  return f;
}

/* Où se range une pièce de cybernétique sur le squelette de la page 4 */
const RND_MEMBRES = [
  [/cyberoptique|monovision|yeux|remote eye|\boeil\b|œil/i, ['opD', 'opG']],
  [/cybermain|\bmain\b/i, ['maD', 'maG']],
  [/cyberbras|\bbras\b|fleshmount|monture d’épaule/i, ['brD', 'brG']],
  [/cyberjambes?|renforcement des jambes/i, ['jaD', 'jaG']],
  [/cyberpied|\bpied\b/i, ['piD', 'piG']]
];

function rndMembres(ch, f, set) {
  const rangs = {};
  (ch.cyber || []).forEach(rig => {
    const paire = /paire|jambes|mains|paire\)/i.test(rig.nom);
    for (const [re, cotes] of RND_MEMBRES) {
      if (!re.test(rig.nom)) continue;
      const vise = paire ? cotes : [pick(cotes)];
      vise.forEach(blk => {
        if (rangs[blk]) return;          // un membre, une pièce
        rangs[blk] = rig;
        f.chk[blk + ':on'] = 1;
        const m = /(?:PA|SP)\s*[:=]?\s*(\d+)/i.exec(String(rig.effets || ''));
        const max = RULES.slotsMax(rig) || 0;
        const pris = max ? max - RULES.slotsLeft(rig) : 0;
        set(blk, 0, { pa: m ? m[1] : '', ps: '', nopt: max ? pris + ' / ' + max : '' });
        (rig.options || []).slice(0, 5).forEach((o, i) => set(blk + 'm', i, {
          nom: o.nom, effet: String(o.effets || '').replace(/\s+/g, ' ').slice(0, 44),
          nopt: String(o.cout_slot || 1)
        }));
      });
      break;
    }
  });
}

/** Le complément netrunner, rempli à partir de ce que le personnage a acheté */
function rndNet(ch, f) {
  const inv = ch.inventaire || [];
  const cons = inv.find(x => x.type === 'console');
  if (!cons) return;
  const g = grpObj(f, 'net');
  const cap = Number(cons.port_sortie || cons.port_connexion || 0) || 0;
  Object.assign(g, {
    nom: cons.nom, type: 'Cyberconsole', prix: eb(cons.prix),
    vit: cons.vitesse === null || cons.vitesse === undefined ? '' : String(cons.vitesse),
    mem: cons.memoire === null || cons.memoire === undefined ? '' : String(cons.memoire),
    mur: cons.mur === null || cons.mur === undefined ? '' : String(cons.mur),
    ports: cap ? String(cap) : String(cons.ports || ''),
    iq: pick(RND_ICO_QUAL)
  });
  f.neticone = pick(RND_ICONES);

  /* Valeurs de course : les formules du livre du Net */
  const it = (ch.competences || []).find(x => noAcc(x.nom) === 'interface');
  const niv = it ? it.niv : 0;
  const v = Number(cons.vitesse) || 0;
  g.ini = (v >= 0 ? '+' : '') + v + ' + 1D10';
  g.act = String(Math.max(1, Math.floor(niv / 3)));
  g.simu = '';
  g.actsup = '';

}

/* ============================================================
   GÉNÉRATEUR
   ============================================================ */
function genRandom(o) {
  o = o || {};
  const arch = ARCHETYPES.find(a => a.id === o.arch) || pick(ARCHETYPES);
  const age = o.age || rndAge();
  const spec = o.spec || pick(['tres', 'normal', 'normal', 'poly']);
  const sacrifice = chance(0.28) ? ri(1, 4) : 0;
  const niveauCyber = (o.cyber === null || o.cyber === undefined || o.cyber === '')
    ? ri(0, 3) : Number(o.cyber);

  const prenom = pick(RND_PRENOMS), nomFam = pick(RND_NOMS), alias = pick(RND_ALIAS);
  const cpt = pick(makeConcepts(arch, 5));

  const ch = RULES.blank({
    age, caracs: rndCaracs(arch.caracs, sacrifice), sacrifice,
    nom: prenom + ' ' + nomFam,
    concept: cpt.court, description: cpt.long,
    nature: pick(NATURES), attitude: pick(ATTITUDES)
  });

  rndSkills(ch, arch, spec);
  rndTraits(ch, arch);

  if (o.lifepath !== false) {
    ch.evenements = [];
    for (let an = 14; an <= age; an++) ch.evenements.push(rollLifeYear(an));
  }
  if (o.achats !== false) rndAchats(ch, arch, niveauCyber);
  if (o.fiche !== false) rndFeuille(ch, arch, { alias, pnj: !!o.pnj, nomComplet: prenom + ' ' + nomFam });

  ch.aleatoire = { archetype: arch.id, nom: arch.nom, spec, cyber: niveauCyber, date: new Date().toISOString() };
  ch.etape = 8;
  ch.termine = true;
  ch.journal = [{ d: today(), t: `Personnage tiré au hasard — profil « ${arch.nom} », concept « ${cpt.court} ».` }];
  return ch;
}

/* ============================================================
   VUE
   ============================================================ */
const RND = { st: { arch: '', age: '', cyber: '', lifepath: true, achats: true, fiche: true, pnj: false, n: 1, apercu: null, lot: [] } };

/** Les réglages de l'écran, prêts pour genRandom */
function rndOpts() {
  const st = RND.st, a = parseInt(st.age);
  return {
    arch: st.arch, age: isNaN(a) ? null : clamp(a, 14, 70), cyber: st.cyber,
    lifepath: st.lifepath, achats: st.achats, fiche: st.fiche, pnj: st.pnj
  };
}

SOUS.aleatoire = function () {
  const st = RND.st;
  const wrap = h('div');
  wrap.appendChild(sectionTitle('Tirage', 'Personnage aléatoire',
    "Un personnage complet en un clic : profil, caractéristiques, compétences, avantages et défauts, événements de vie, achats et feuille remplie. Tout reste modifiable ensuite, et l'impression donne la même copie conforme que pour un personnage créé à la main."));

  /* -- Réglages -- */
  const sel = (val, onch, opts) => h('select', { onchange: e => onch(e.target.value) },
    ...opts.map(([v, t]) => h('option', { value: v, selected: String(val) === String(v) }, t)));
  const bascule = (k, t, d2) => h('div.tr' + (st[k] ? '.on' : ''), { style: { cursor: 'pointer' }, onclick: () => { st[k] = !st[k]; route(); } },
    h('div.h', h('b', t), h('span.chip' + (st[k] ? '.a' : ''), st[k] ? 'Oui' : 'Non')),
    h('div.bd', { style: { display: 'block', fontSize: '13px', color: 'var(--ink-3)' } }, d2));

  const reglages = h('div.panel.rise', { style: { marginBottom: '14px' } },
    h('div.panel-h', h('h3', 'Réglages du tirage')),
    h('div.row.wrap', { style: { marginBottom: '12px', gap: '10px' } },
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Profil'),
        sel(st.arch, v => { st.arch = v; }, [['', 'Au hasard']].concat(ARCHETYPES.map(a => [a.id, a.nom])))),
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Âge'),
        h('input', {
          type: 'number', min: 14, max: 70, placeholder: 'au hasard', value: st.age,
          style: { maxWidth: '132px' }, oninput: e => { st.age = e.target.value; }
        })),
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Cybernétique'),
        sel(st.cyber, v => { st.cyber = v; }, [['', 'Au hasard'], ['0', 'Très légère'], ['1', 'Modérée'], ['2', 'Lourde'], ['3', 'Au bord de la cyberpsychose']])),
      h('label.row', { style: { gap: '7px' } }, h('span.tag', 'Nombre'),
        sel(st.n, v => { st.n = Number(v); }, [['1', '1 personnage'], ['3', '3 d’un coup'], ['5', '5 d’un coup'], ['8', '8 d’un coup']]))),
    h('div.gauto',
      bascule('lifepath', 'Événements de vie', "Un tirage par année depuis 14 ans, sur les tables du livre."),
      bascule('achats', 'Achats', "Armure, armes, munitions, cybernétique et équipement dans le budget de départ."),
      bascule('fiche', 'Feuille remplie', "Identité physique, histoire, amis, ennemis, contacts, casier, permis."),
      bascule('pnj', 'Marquer « PNJ »', "Écrit PNJ dans la case Joueur — pratique pour tes fiches de MJ.")),
    h('div.row.wrap', { style: { marginTop: '14px' } },
      h('button.btn.p', {
        onclick: () => {
          const o = rndOpts();
          if (st.n > 1) {
            st.lot = []; st.apercu = null;
            for (let i = 0; i < st.n; i++) { const c = genRandom(o); STORE.save(c); st.lot.push(c); }
            toast(`${st.n} personnages générés et enregistrés.`, 'ok');
          } else {
            st.lot = [];
            st.apercu = genRandom(o);
          }
          route();
        }
      }, st.n > 1 ? `Générer ${st.n} personnages` : 'Tirer un personnage'),
      st.apercu ? h('button.btn.g', { onclick: () => { st.apercu = genRandom(rndOpts()); route(); } }, '↻ Retirer') : null,
      h('button.btn.g', { onclick: () => go('accueil') }, 'Retour à l’accueil')));
  wrap.appendChild(reglages);

  /* -- Aperçu -- */
  if (st.apercu) wrap.appendChild(apercuPerso(st.apercu, st));

  /* -- Lot -- */
  if (st.lot.length) {
    const grid = h('div.roster');
    st.lot.forEach(c => {
      const dv = RULES.derived(c);
      grid.appendChild(h('div.pc-card', {
        onclick: () => { STORE.setCurrent(c.id); go('fiche'); }
      },
        h('div.nm', c.nom),
        h('div.cc', c.concept + ' · ' + c.age + ' ans · ' + (c.aleatoire ? c.aleatoire.nom : '')),
        h('div.st', ...RULES.STATS.map(s => h('b', s === 'CH' ? 'CHA' : s, ' ', h('i', s === 'EMP' ? dv.empAct : c.caracs[s])))),
        h('div.row.wrap', { style: { marginTop: '10px' } },
          h('span.chip', (c.competences || []).length + ' comp.'),
          h('span.chip.m', dv.humPerdue + ' humanité'),
          h('span.chip.c', eb(dv.reste) + ' en poche'))));
    });
    wrap.appendChild(h('div.panel.rise',
      h('div.panel-h', h('h3', `Derniers tirages (${st.lot.length})`),
        h('div.sp'),
        h('button.btn.g.sm', { onclick: () => { st.lot = []; route(); } }, 'Vider la liste')),
      h('p.muted', { style: { margin: '0 0 12px', fontSize: '13.5px' } },
        "Tous sont enregistrés. Clique sur une carte pour ouvrir sa feuille et l'imprimer."),
      grid));
  }
  return wrap;
};

/** Fiche de présentation d'un personnage tiré, avant de le garder */
function apercuPerso(ch, st) {
  const dv = RULES.derived(ch);
  const f = ch.f || {};
  const arch = ch.aleatoire ? ch.aleatoire.nom : '';
  const box = h('div.panel.rise', { style: { marginBottom: '14px' } },
    h('div.panel-h', h('h3', ch.nom + (f.pseudonyme ? ' « ' + f.pseudonyme + ' »' : '')),
      h('div.sp'), h('span.chip.a', arch), h('span.chip', ch.age + ' ans')));

  box.appendChild(h('p', { style: { margin: '0 0 14px', fontSize: '16px', color: 'var(--ink-2)', lineHeight: 1.55 } },
    ch.description));

  const sb = h('div.sblock');
  RULES.STATS.forEach(s => sb.appendChild(h('div.s', h('span', s === 'CH' ? 'CHA' : s),
    h('b', s === 'EMP' ? dv.empAct : ch.caracs[s]), h('i', RULES.STAT_NAMES[s]))));
  box.appendChild(h('div.tag.a', `Caractéristiques · ${RULES.statSpent(ch)} / ${RULES.pool(ch)} points`
    + (ch.sacrifice ? ` · ${ch.sacrifice} sacrifié(s) pour de l'argent` : '')));
  box.appendChild(h('div', { style: { height: '8px' } }));
  box.appendChild(sb);

  box.appendChild(h('div.dv-grid', { style: { margin: '14px 0' } },
    h('div.dv', h('span', 'MC'), h('b', '+' + dv.mc), h('i', dv.mcLabel)),
    h('div.dv', h('span', 'Fracture'), h('b', dv.seuilFracture)),
    h('div.dv', h('span', 'Amputation'), h('b', dv.seuilAmputation)),
    h('div.dv', h('span', 'Course'), h('b', dv.course + ' m')),
    h('div.dv', h('span', 'Humanité'), h('b', dv.humPerdue), h('i', 'EMP ' + ch.caracs.EMP + ' ⇒ ' + dv.empAct)),
    h('div.dv', h('span', 'En poche'), h('b', eb(dv.reste)), h('i', 'sur ' + eb(dv.argent)))));

  const sk = h('div.sk-sheet');
  (ch.competences || []).slice(0, 24).forEach(s => {
    const def = DB.skills.find(x => noAcc(x.nom) === noAcc(s.nom));
    sk.appendChild(h('div.l', h('span.cx', def && def.carac ? def.carac : '—'),
      h('span.nn', s.nom), h('span.vv', s.niv),
      h('span.tt', def && def.carac && ch.caracs[def.carac] !== undefined ? (ch.caracs[def.carac] + s.niv) : '')));
  });
  box.appendChild(h('div.tag.a', `Compétences · ${RULES.skillSpent(ch)} / ${RULES.skillPoints(ch)} PC`
    + ((ch.competences || []).length > 24 ? ` (24 premières sur ${ch.competences.length})` : '')));
  box.appendChild(h('div', { style: { height: '8px' } }));
  box.appendChild(sk);

  const chips = (titre, list, cls) => {
    if (!list.length) return;
    box.appendChild(h('div', { style: { marginTop: '14px' } },
      h('div.tag.a', titre), h('div.row.wrap', { style: { marginTop: '8px' } },
        ...list.map(x => h('span.chip' + (cls || ''), x)))));
  };
  chips('Avantages', (ch.traits || []).filter(t => t.type !== 'defaut').map(t => `${t.nom} (${t.cout} PA)`), '.a');
  chips('Défauts', (ch.traits || []).filter(t => t.type === 'defaut').map(t => `${t.nom} (${t.cout} PA)`), '.m');
  chips('Cybernétique', RULES.cyberFlat(ch).map(c => c.nom), '.c');
  chips('Armes & armure', (ch.inventaire || []).filter(x => x.type === 'arme' || x.type === 'armure').map(x => x.nom), '');
  chips('Équipement', (ch.inventaire || []).filter(x => x.type === 'equipement' || x.type === 'munition').map(x => x.nom), '');

  /* Contrôles de légalité */
  const pbs = RULES.audit(ch).filter(p => p.bad);
  box.appendChild(h('p.muted', { style: { marginTop: '14px', fontSize: '13.5px' } },
    pbs.length ? '⚠ ' + pbs.map(p => p.m).join(' · ')
      : `✓ Création conforme : ${RULES.statSpent(ch)} / ${RULES.pool(ch)} points de caractéristique, `
      + `${RULES.skillSpent(ch)} / ${RULES.skillPoints(ch)} PC, ${dv.paDepense} / ${dv.paTotal} PA, budget respecté.`));

  box.appendChild(h('div.row.wrap', { style: { marginTop: '14px' } },
    h('button.btn.p', {
      onclick: () => {
        STORE.save(ch); st.apercu = null;
        toast('Personnage enregistré.', 'ok');
        go('fiche');
      }
    }, 'Garder et ouvrir la feuille'),
    h('button.btn.g', { onclick: () => { st.apercu = genRandom(rndOpts()); route(); } }, '↻ Retirer'),
    h('button.btn.g', {
      onclick: () => { ch.termine = false; ch.etape = 0; STORE.save(ch); st.apercu = null; go('creation'); }
    }, 'Retoucher dans la création assistée'),
    h('button.btn.g', { onclick: () => STORE.exportOne(ch) }, 'Exporter en JSON')));
  return box;
}


/* ==================== codex.js ==================== */
/* ============================================================
   CODEX — le livre en version consultable
   ============================================================ */
'use strict';

/* Le sommaire du livre : huit chapitres, dans l'ordre des pages */
const CX = {
  groups: [
    {
      n: 1, g: 'Devenir Cyberpunk',
      sous: "Caractéristiques, sauvegardes, compétences, création pas à pas, avantages et défauts, annexes.",
      items: [
        { id: 'regles-creation', t: 'Caractéristiques & création' },
        { id: 'avantages', t: 'Avantages' },
        { id: 'defauts', t: 'Défauts' },
        { id: 'annexes', t: 'Annexes 1 à 5' },
        { id: 'exemple', t: 'Exemple de création' }
      ]
    },
    {
      n: 2, g: 'Les Légendes de la Rue',
      sous: "Les tables d'événements de la vie, les professions des amis, ennemis et contacts, les crimes et condamnations.",
      items: [
        { id: 'vie', t: 'Événements de la vie' },
        { id: 'crimes', t: 'Crimes & condamnations' }
      ]
    },
    {
      n: 3, g: 'Actions & Compétences',
      sous: "Résolution des tâches, difficultés, critiques, et la liste complète des compétences.",
      items: [
        { id: 'regles-competences', t: 'Résolution des tâches' },
        { id: 'competences', t: 'Liste des compétences' }
      ]
    },
    {
      n: 4, g: 'Système de jeu',
      sous: "Gestion du combat, initiative, localisation des coups, encaissement, sauvegardes, stabilisation et soins.",
      items: [{ id: 'regles-combat', t: 'Gestion du combat' }]
    },
    {
      n: 5, g: 'Friday Night Firefight',
      sous: "Utilisation des armes à distance, modes de tir, critiques, enrayage, armes inhabituelles.",
      items: [{ id: 'regles-armes', t: 'Comment tu utilises tes armes' }]
    },
    {
      n: 6, g: 'Friday Night Martial Arts',
      sous: "Les arts martiaux en 2020 : portées, attaques-clef, et les styles avec leurs manœuvres.",
      items: [{ id: 'arts', t: 'Arts martiaux' }]
    },
    {
      n: 7, g: 'Équipement',
      sous: "Matériel courant, armures, armes, munitions, accessoires et législation.",
      items: [
        { id: 'equipement', t: 'Équipement courant' },
        { id: 'armures', t: 'Armures' },
        { id: 'armes', t: 'Armes' },
        { id: 'munitions', t: 'Munitions' },
        { id: 'accessoires', t: 'Accessoires & montures' },
        { id: 'drogues', t: 'Drogues & fabrication' },
        { id: 'regles-loi', t: 'Législation des armes' }
      ]
    },
    {
      n: 8, g: 'Cybernétique',
      sous: "Règles et tarifs chirurgicaux, cyberpsychose, et le catalogue complet : pièces autonomes et options.",
      items: [
        { id: 'cyber-regles', t: 'Chirurgie & cyberpsychose' },
        { id: 'cyber', t: 'Catalogue cybernétique' }
      ]
    },
    {
      n: 9, g: 'Le Net',
      sous: "Le Livre du Net : le réseau et ses territoires, se connecter, les cyberconsoles, "
        + "les 249 programmes, la programmation, la démonologie, le combat dans la matrice et la géographie du réseau.",
      items: [
        { id: 'net-reseau', t: 'Le réseau & se connecter' },
        { id: 'net-materiel', t: 'Cyberconsoles & matériel' },
        { id: 'net-programmes', t: 'Catalogue des programmes' },
        { id: 'net-programmation', t: 'Programmation & démonologie' },
        { id: 'net-combat', t: 'Plongée, combat & attaques' },
        { id: 'net-geo', t: 'Forteresses & géographie' }
      ]
    }
  ]
};

function ruleSections(ids, src) {
  const box = h('div');
  (src || DB.rules.sections).filter(s => ids.includes(s.chapitre) || ids.includes(s.id)).forEach(s => {
    const ct = h('div.ct');
    ct.appendChild(h('div.prose.cols', { html: md(s.texte) }));
    (s.tables || []).forEach(t => {
      ct.appendChild(h('div.tbl-title', t.titre || 'Table'));
      ct.appendChild(dataTable(t.colonnes || [], t.lignes || []));
    });
    box.appendChild(h('details.entry', h('summary', s.titre, h('span.tag', { style: { marginLeft: 'auto' } }, 'p. ' + (s.pages || '—'))), ct));
  });
  return box;
}

const CX_RENDER = {
  'regles-creation': () => ruleSections(['Devenir Cyberpunk']),
  'regles-competences': () => {
    const box = h('div');
    box.appendChild(ruleSections(['Actions & Compétences']));
    const rs = DB.rules_skills;
    if (rs.resolution) {
      box.appendChild(h('details.entry', { open: true }, h('summary', 'Résolution des tâches'),
        h('div.ct',
          rs.resolution.formule ? h('p.mono', { style: { color: 'var(--acid)' } }, rs.resolution.formule) : null,
          h('div.prose', { html: md(rs.resolution.texte) }),
          rs.resolution.difficultes ? h('div',
            h('div.tbl-title', 'Échelle de difficulté'),
            dataTable(['Difficulté', 'Seuil / modificateur'],
              rs.resolution.difficultes.map(x => [x.nom, x.seuil !== undefined ? x.seuil : x.modificateur]), 1)) : null,
          (rs.resolution.modificateurs || []).length ? h('div',
            h('div.tbl-title', 'Modificateurs de difficulté'),
            dataTable(['Condition', 'Modificateur'], rs.resolution.modificateurs.map(x => [x.nom, x.mod]), 1)) : null)));
    }
    if (rs.critiques) {
      box.appendChild(h('details.entry', h('summary', 'Réussites & échecs critiques'),
        h('div.ct', h('div.prose', { html: md(rs.critiques.texte) }),
          (rs.critiques.table_echecs || []).length ? dataTable(['Domaine', 'D10', 'Résultat'],
            rs.critiques.table_echecs.map(x => [x.domaine, x.d10, x.resultat])) : null)));
    }
    box.appendChild(h('details.entry', h('summary', 'Coût des compétences (progression)'),
      h('div.ct', dataTable(['Valeur', 'Coût +1 niv.', '×2', '×3', '×4', '×5'],
        (rs.cout_progression || []).map(r => [r.valeur, r.cout_plus1, r.x2, r.x3, r.x4, r.x5]), 1),
        h('div.prose', { style: { marginTop: '14px' } },
          ...(rs.moyens_gagner_pc || []).map(m => h('div', h('h3', m.titre), h('p', m.texte)))))));
    return box;
  },
  'regles-combat': () => ruleSections(['Système de jeu']),
  'regles-armes': () => ruleSections(['Friday Night Firefight']),
  'regles-loi': () => ruleSections(['Équipement', 'legislation-armes-2020', 'loi-federale-1999']),
  exemple: () => {
    const e = DB.rules.exemple_creation;
    if (!e) return h('p.muted', 'Exemple absent.');
    const sb = h('div.sblock');
    RULES.STATS.forEach(s => sb.appendChild(h('div.s', h('span', s), h('b', e.caracs[s]))));
    return h('div.panel',
      h('div.panel-h', h('h3', `${e.nom} — ${e.age} ans`)),
      h('p', { style: { color: 'var(--txt-2)', marginTop: 0 } },
        h('b', 'Concept : '), e.concept, ' · ', h('b', 'Nature : '), e.nature, ' · ', h('b', 'Attitude : '), e.attitude),
      sb,
      h('div.tag.a', { style: { margin: '16px 0 6px' } }, `Compétences — ${(e.competences || []).length}`),
      h('div.sk-sheet', ...(e.competences || []).map(c => h('div.l', h('span.nn', c.nom), h('span.vv', c.niv)))),
      h('div.tag.a', { style: { margin: '16px 0 6px' } }, 'Événements de la vie'),
      h('div.prose', h('ul', ...(e.evenements || []).map(x => h('li', x)))),
      h('div.tag.a', { style: { margin: '16px 0 6px' } }, 'Avantages / Défauts'),
      h('div.row.wrap', ...(e.avantages_defauts || []).map(t => h('span.chip' + (t.pa < 0 ? '.m' : '.a'), t.nom + ' (' + t.pa + ')'))),
      h('div.tag.a', { style: { margin: '16px 0 6px' } }, 'Argent de départ'),
      h('p.mono', { style: { color: 'var(--acid)', margin: 0 } }, eb(e.argent)),
      h('p.muted', { style: { fontSize: '12px', marginTop: '14px' } },
        `Note : la somme des niveaux de compétences de cet exemple (${(e.competences || []).reduce((n, c) => n + c.niv, 0)}) est inférieure au budget annoncé de ${RULES.SKILL_BASE + e.caracs.INT + e.caracs.REF + RULES.ageRow(e.age).tpc} points — l'exemple du livre ne dépense pas tout.`)
    );
  },
  competences: () => {
    const box = h('div');
    const st = { q: '', c: '' };
    const host = h('div');
    const draw = () => {
      clear(host);
      const q = noAcc(st.q);
      const items = DB.skills.filter(s => (!st.c || (s.carac || '—') === st.c) &&
        (!q || noAcc(s.nom).includes(q) || noAcc(s.desc || '').includes(q)));
      host.appendChild(h('p.muted', { style: { fontSize: '12px', marginBottom: '10px' } }, items.length + ' compétence(s)'));
      items.forEach(s => host.appendChild(h('details.entry',
        h('summary', s.nom, h('span.chip' + (s.carac ? '.c' : ''), { style: { marginLeft: 'auto' } }, s.carac || 'aucune carac'),
          s.coeff > 1 ? h('span.chip.a', '×' + s.coeff) : null),
        h('div.ct',
          h('p', { style: { margin: '0 0 8px', color: 'var(--txt-2)', fontSize: '13.5px', lineHeight: 1.6 } }, s.desc),
          s.notes ? h('p', { style: { margin: '0 0 8px', color: 'var(--cyan)', fontSize: '12.5px', fontFamily: 'var(--f-mono)' } }, s.notes) : null,
          (s.paliers || []).length ? h('div.prose', h('ul', ...s.paliers.map(p => h('li', h('strong', p.niv + ' '), p.effet)))) : null,
          s.specialisable ? h('span.chip.a', 'À préciser (domaine ou style)') : null))));
    };
    box.appendChild(h('div.row.wrap.cx-search',
      h('input', { type: 'search', placeholder: 'Chercher une compétence…', style: { maxWidth: '260px' }, oninput: e => { st.q = e.target.value; draw(); } }),
      h('select', { style: { maxWidth: '150px' }, onchange: e => { st.c = e.target.value; draw(); } },
        h('option', { value: '' }, 'Toutes caracs'),
        ...['INT', 'REF', 'TECH', 'EMP', 'CON', 'SF', 'BT', '—'].map(c => h('option', { value: c }, c)))));
    box.appendChild(host); draw();
    return box;
  },
  avantages: () => traitList(DB.advantages),
  defauts: () => traitList(DB.defects),
  annexes: () => {
    const a = DB.annexes, box = h('div');
    const tbl = (o, titre) => {
      if (!o) return null;
      const ct = h('div.ct');
      if (o.intro) ct.appendChild(h('div.prose', { html: md(o.intro) }));
      if (o.groupes) o.groupes.forEach(g => {
        ct.appendChild(h('div.tbl-title', g.nom));
        const cols = g.colonnes || Object.keys(g.lignes[0] || {});
        ct.appendChild(dataTable(cols, g.lignes.map(l => cols.map(c => l[c] !== undefined ? l[c] : l[noAcc(c)] || Object.values(l)[cols.indexOf(c)])), 1));
      });
      if (o.lignes) {
        const cols = o.colonnes || Object.keys(o.lignes[0] || {});
        ct.appendChild(dataTable(cols, o.lignes.map(l => Array.isArray(l) ? l : cols.map(c => l[c] !== undefined ? l[c] : Object.values(l)[cols.indexOf(c)])), 1));
      }
      if (o.tables) o.tables.forEach(t => {
        ct.appendChild(h('div.tbl-title', `${t.titre} — ${t.des || ''}`));
        ct.appendChild(dataTable(['Jet', 'Résultat'], (t.lignes || []).map(l => [l.plage || `${l.min}–${l.max}`, l.resultat])));
      });
      if (o.note) ct.appendChild(h('p.muted', { style: { fontSize: '12px' } }, o.note));
      return h('details.entry', h('summary', titre || o.titre || ''), ct);
    };
    box.appendChild(tbl(a.confrerie, 'Annexe 1 — Confrérie'));
    box.appendChild(tbl(a.ressources, 'Annexe 2 — Ressources'));
    box.appendChild(tbl(a.contacts, 'Annexe 3 — Contacts'));
    if (a.blessures) {
      const ct = h('div.ct');
      if (a.blessures_table) {
        ct.appendChild(h('div.tbl-title', 'Table des blessures'));
        const t = a.blessures_table;
        ct.appendChild(dataTable(['Jet', 'Blessure'], (t.lignes || t).map(l => [l.plage || `${l.min}–${l.max}`, l.resultat || l.nom])));
      }
      a.blessures.forEach(b => ct.appendChild(h('div', h('div.tbl-title', b.nom), h('div.prose', { html: md(b.texte) }))));
      box.appendChild(h('details.entry', h('summary', 'Annexe 4 — Blessures spécifiques'), ct));
    }
    box.appendChild(tbl(a.prison, 'Annexe 5 — La vie en prison'));
    return box;
  },
  vie: () => {
    const box = h('div');
    box.appendChild(h('div.panel', { style: { marginBottom: '14px' } },
      h('div.prose', { html: md((DB.lifepath.intro || '') + '\n\n' + (DB.lifepath.regle || '')) }),
      h('div.row.wrap', { style: { marginTop: '12px' } },
        h('button.btn.p.sm', {
          onclick: () => {
            const st = rollTable('1A');
            modal({
              title: 'Tirage — Table 1A',
              body: h('div', ...st.map(s => h('p', { style: { margin: '0 0 10px', fontSize: '13.5px' } },
                h('span.tag.a', `${s.titre} · ${s.des} = ${s.jet}`), h('br'), s.texte))),
              actions: [{ label: 'Fermer', cls: '.p' }]
            });
          }
        }, 'Tirer un événement complet'))));
    Object.keys(DB.lifepath.tables).forEach(id => {
      const t = DB.lifepath.tables[id];
      box.appendChild(h('details.entry',
        h('summary', `${id} — ${t.titre}`, h('span.chip.c', { style: { marginLeft: 'auto' } }, t.des)),
        h('div.ct',
          t.note_livre ? h('p.muted', { style: { fontSize: '12px' } }, t.note_livre) : null,
          t.instruction ? h('div.prose', { html: md(t.instruction) }) : null,
          (t.lignes || []).length ? dataTable(['Jet', 'Résultat', 'Enchaîne sur'],
            t.lignes.map(l => [l.min === l.max ? l.min : `${l.min}–${l.max}`, l.resultat,
              [].concat(l.suite || l.chaine || []).join(' → ') || '—'])) : null,
          !(t.lignes || []).length && t.chaine ? h('p', h('span.tag', 'Enchaîne sur'), ' ', [].concat(t.chaine).join(' → ')) : null,
          h('button.btn.g.xs', {
            style: { marginTop: '10px' },
            onclick: () => {
              const st = rollTable(id);
              modal({
                title: 'Tirage — ' + id, body: h('div', ...st.map(s => h('p', { style: { margin: '0 0 10px', fontSize: '13.5px' } },
                  h('span.tag.a', `${s.titre} · ${s.des} = ${s.jet}`), h('br'), s.texte))),
                actions: [{ label: 'Fermer', cls: '.p' }]
              });
            }
          }, 'Lancer sur cette table'))));
    });
    return box;
  },
  crimes: () => {
    const c = DB.crimes, box = h('div');
    box.appendChild(h('div.panel', { style: { marginBottom: '14px' } }, h('div.prose', { html: md(c.intro || '') }),
      c.note ? h('p.muted', { style: { fontSize: '12px' } }, c.note) : null));
    (c.priorites || []).forEach(p => box.appendChild(h('details.entry',
      h('summary', `${p.nom || ''} — ${p.niveau}`),
      h('div.ct',
        h('div.prose', { html: md(p.sanction || '') }),
        h('div.tbl-title', 'Crimes concernés'),
        h('div.prose', h('ul', ...(p.crimes || []).map(x => h('li', typeof x === 'string' ? x : (x.nom + (x.peine ? ' — ' + x.peine : ''))))))))));
    return box;
  },
  armes: () => catalog(DB.weapons, 'categorie', w => ({
    nom: w.nom, prix: w.prix, prixTexte: w.prix_texte,
    meta: [w.prec && 'Préc ' + w.prec, w.degats && 'Dégâts ' + w.degats, w.calibre, w.chargeur && 'Ch ' + w.chargeur,
      w.cadence && 'Cad ' + w.cadence, w.portee, w.fiabilite, w.dispo && 'Dispo ' + w.dispo, w.dissimulation && 'Dissim ' + w.dissimulation],
    desc: w.notes
  })),
  armures: () => {
    const box = h('div');
    const r = DB.armor.regles || {};
    const ct = h('div.ct');
    Object.keys(r).forEach(k => { if (r[k]) { ct.appendChild(h('div.tbl-title', k.replace(/_/g, ' '))); ct.appendChild(h('div.prose', { html: md(r[k]) })); } });
    box.appendChild(h('details.entry', h('summary', 'Règles d’armure'), ct));
    box.appendChild(catalog(DB.armor.armures, 'categorie', a => ({
      nom: a.nom, prix: a.prix, prixTexte: a.prix_texte,
      meta: [a.sp && 'PA ' + a.sp, a.ev && 'EV ' + a.ev, a.zones, a.humanite && 'Humanité ' + a.humanite],
      desc: a.desc, notes: a.notes
    })));
    return box;
  },
  munitions: () => {
    const box = h('div');
    if ((DB.ammo.classement || []).length) {
      const cols = Object.keys(DB.ammo.classement[0]);
      box.appendChild(h('details.entry', h('summary', 'Classement par type d’arme / calibre'),
        h('div.ct', dataTable(cols, DB.ammo.classement.map(r => cols.map(c => r[c])), 1))));
    }
    box.appendChild(catalog(DB.ammo.munitions, 'type', m => ({
      nom: m.nom, prix: m.prix, prixTexte: m.prix_texte, meta: [m.type, m.source], desc: m.effet
    })));
    return box;
  },
  accessoires: () => {
    const all = DB.weapon_accessories.accessoires.concat(
      (DB.weapon_accessories.montures || []).map(m => Object.assign({ categorie: 'Montures d’armes' }, m)));
    return catalog(all, 'categorie', a => ({ nom: a.nom, prix: a.prix, prixTexte: a.prix_texte, meta: [a.source], desc: a.notes || a.desc }));
  },
  drogues: () => {
    const R = DB.drugs_rules;
    const box = h('div');
    box.appendChild(sectionTitle('Chapitre 9', 'Drogues',
      "Les neuf drogues du livre de base, et les règles pour en fabriquer de nouvelles."));
    box.appendChild(catalog(DB.equipment.filter(e => e.categorie === 'Drogues'), 'categorie',
      e => ({ nom: e.nom, prix: e.prix, prixTexte: e.prix_texte, meta: ['Drogue'], desc: e.desc })));
    if (!R) return box;
    box.appendChild(h('div.panel.rise', { style: { marginTop: '18px' } },
      h('div.panel-h', h('h3', R.titre)),
      h('p', { style: { margin: '0 0 14px', color: 'var(--ink-2)', fontSize: '15px', lineHeight: 1.6 } }, R.texte),
      h('ol', { style: { margin: '0 0 6px', paddingLeft: '20px', lineHeight: 1.6 } },
        ...(R.etapes || []).map(e => h('li', { style: { marginBottom: '5px' } }, e.replace(/^\d+\.\s*/, '')))),
      h('p.muted', { style: { margin: '10px 0 0', fontSize: '13px' } }, R.source)));
    (R.tables || []).forEach(t => {
      box.appendChild(h('div.panel.rise', { style: { marginTop: '14px' } },
        h('div.panel-h', h('h3', t.titre)),
        dataTable(t.colonnes || [], t.lignes || [], 1),
        t.note ? h('p.muted', { style: { margin: '10px 0 0', fontSize: '13px' } }, t.note) : null));
    });
    return box;
  },

  /* ---------- Livre du Net ---------- */
  'net-reseau': () => {
    const box = h('div');
    box.appendChild(sectionTitle('Livre du Net', 'Le réseau & se connecter',
      "Chapitres 1 à 3 : l'organisation du Réseau, les îles, les régions, le Mur Noir, NetWatch, les interfaces, les icônes, et le fonctionnement d'un cybermodem."));
    box.appendChild(ruleSections(['Le réseau et ses territoires', 'Se connecter', 'Fonctionnement'], DB.net_rules.sections));
    return box;
  },
  'net-programmation': () => {
    const box = h('div');
    box.appendChild(sectionTitle('Livre du Net', 'Programmation & démonologie',
      "Chapitres 5 et 6 : écrire ses propres programmes — fonctions, options, force, taille, temps et coût — puis les daemons, leur autonomie et l'édition d'icônes."));
    box.appendChild(ruleSections(['Programmation', 'Démonologie'], DB.net_rules.sections));
    return box;
  },
  'net-combat': () => {
    const box = h('div');
    box.appendChild(sectionTitle('Livre du Net', 'Plongée, combat & attaques',
      "Chapitres 7 à 9 : connexions en direct, courses dans la matrice, initiative, tours, portée, mouvement, furtivité, et les trois formes d'attaque du Net."));
    box.appendChild(ruleSections(['Plongée dans la matrice', 'Combat et déplacement', 'Attaques dans le Net'], DB.net_rules.sections));
    return box;
  },
  'net-geo': () => {
    const box = h('div');
    box.appendChild(sectionTitle('Livre du Net', 'Forteresses & géographie',
      "Chapitres 10 et 11 : concevoir une forteresse de données, jouer une IA, les tarifs longue distance, le pistage, les grilles de ville et les rencontres aléatoires."));
    box.appendChild(ruleSections(["Outils d'intrusion et de défense", 'Géographie du réseau'], DB.net_rules.sections));
    return box;
  },
  'net-programmes': () => {
    const box = h('div');
    box.appendChild(sectionTitle('Livre du Net', 'Programmes',
      `Les ${DB.net_programs.length} programmes du livre, classés comme dans le chapitre 4. Force, mémoire occupée (UM), prix et effet.`));
    box.appendChild(catalog(DB.net_programs, 'classe', p => ({
      nom: p.nom, prix: p.prix, prixTexte: p.prix_texte ? p.prix_texte + ' €$' : null,
      meta: [p.classe,
        'Force ' + (p.force_texte || p.force || '—'),
        'UM ' + (p.um_texte || p.um || '—'),
        p.source && 'Source ' + p.source,
        p.page && 'p. ' + p.page],
      effets: p.fonction, desc: p.desc
    })));
    return box;
  },
  'net-materiel': () => {
    const H = DB.net_hardware;
    const box = h('div');
    box.appendChild(sectionTitle('Livre du Net', 'Cyberconsoles & matériel',
      "Chapitre 3 : les cyberconsoles, les ordinateurs, et toutes les options qui se branchent sur les ports de connexion."));
    const st = { on: 'consoles' };
    const host = h('div');
    const draw = () => {
      clear(host);
      if (st.on === 'consoles') {
        host.appendChild(catalog(H.consoles, null, c => ({
          nom: c.nom, prix: c.prix, prixTexte: c.prix_texte ? c.prix_texte + ' €$' : null,
          meta: ['Vitesse ' + (c.vitesse === null || c.vitesse === undefined ? '—' : c.vitesse),
            'Mémoire ' + (c.memoire_texte || c.memoire || '—'),
            'Mur de données ' + (c.mur === null || c.mur === undefined ? '—' : c.mur),
            'Ports ' + (c.ports || '—'), c.page && 'p. ' + c.page],
          desc: c.detail
        })));
      } else if (st.on === 'ordinateurs') {
        host.appendChild(catalog(H.ordinateurs, null, o => ({
          nom: o.nom, prix: o.prix, prixTexte: o.prix_texte ? o.prix_texte + ' €$' : null,
          meta: Object.entries(o.caracs || {}).map(([k, v]) => k + ' ' + v).concat(o.page ? ['p. ' + o.page] : []),
          desc: o.detail
        })));
      } else {
        host.appendChild(catalog(H.options, 'type', o => ({
          nom: o.nom, prix: o.prix, prixTexte: o.prix_texte,
          meta: [o.type, 'Port ' + (o.port_texte || o.port || '—'), o.page && 'p. ' + o.page],
          desc: o.detail
        })));
      }
    };
    box.appendChild(h('div.row.wrap', { style: { marginBottom: '12px' } },
      ...[['consoles', `Cyberconsoles (${H.consoles.length})`],
        ['ordinateurs', `Ordinateurs (${H.ordinateurs.length})`],
        ['options', `Options de ports (${H.options.length})`]].map(([k, t]) =>
          h('span.chip' + (st.on === k ? '.a' : '') + '.btnlike', { onclick: () => { st.on = k; draw(); } }, t))));
    box.appendChild(host); draw();
    if (H.construire) box.appendChild(h('div.panel.rise', { style: { marginTop: '16px' } },
      h('div.panel-h', h('h3', H.construire.titre || 'Construire ou améliorer son cybermodem')),
      h('div.prose', { html: md(H.construire.texte) }),
      h('p.muted', { style: { margin: '10px 0 0', fontSize: '13px' } }, 'Livre du Net, p. ' + (H.construire.pages || '19'))));
    return box;
  },
  equipement: () => catalog(DB.equipment, 'categorie', e => ({ nom: e.nom, prix: e.prix, prixTexte: e.prix_texte, meta: [e.categorie], desc: e.desc, notes: e.notes })),
  cyber: () => {
    const fam = (DB.cyber_rules.options && DB.cyber_rules.options.familles) || [];
    const nf = id => (fam.find(f => f.id === id) || {}).nom || id;
    const map = c => ({
      nom: c.nom, prix: c.prix, prixTexte: c.prix_texte,
      meta: [
        c.role === 'option' ? 'Option — ' + nf(c.hote) : 'Pièce autonome',
        c.role === 'option'
          ? ((c.cout_slot === 0 ? 'aucun emplacement' : c.cout_slot === 0.5 ? '½ emplacement' : (c.cout_slot || 1) + ' emplacement' + ((c.cout_slot || 1) > 1 ? 's' : '')))
          : ((c.slots !== null && c.slots !== undefined) ? `${c.slots} emplacement${c.slots > 1 ? 's' : ''} d'options` : null),
        c.sous_categorie, c.humanite && 'Humanité ' + c.humanite,
        c.taille_chir && 'Chir. ' + c.taille_chir, c.requiert && 'Requiert ' + c.requiert
      ],
      effets: c.effets, desc: c.desc
    });
    const box = h('div');
    const st = { role: '' };
    const host = h('div');
    const draw = () => {
      clear(host);
      const src = st.role ? DB.cyberware.filter(c => (c.role || 'base') === st.role) : DB.cyberware;
      host.appendChild(catalog(src, 'categorie', map));
    };
    box.appendChild(h('div.row.wrap', { style: { marginBottom: '10px' } },
      h('span.tag', 'Filtrer'),
      ...[['', `Tout (${DB.cyberware.length})`],
        ['base', `Pièces autonomes (${DB.cyberware.filter(c => c.role !== 'option').length})`],
        ['option', `Options (${DB.cyberware.filter(c => c.role === 'option').length})`]].map(([v, lb]) =>
          h('span.chip.btnlike', {
            onclick: e => {
              st.role = v; draw();
              e.target.parentNode.querySelectorAll('.chip').forEach(x => x.classList.remove('a'));
              e.target.classList.add('a');
            }
          }, lb))));
    box.appendChild(host); draw();
    return box;
  },
  'cyber-regles': () => {
    const cr = DB.cyber_rules, box = h('div');
    const t = cr.tarifs_chirurgicaux;
    if (t) box.appendChild(h('details.entry', { open: true }, h('summary', 'Tarifs des interventions'),
      h('div.ct', t.texte ? h('div.prose', { html: md(t.texte) }) : null,
        (t.lignes || []).length ? dataTable(t.colonnes || Object.keys(t.lignes[0]),
          t.lignes.map(l => Array.isArray(l) ? l : (t.colonnes || Object.keys(l)).map(c => l[c])), 1) : null)));
    if (cr.qualite) box.appendChild(h('details.entry', h('summary', 'Qualité de la cybernétique'),
      h('div.ct', h('div.prose', { html: md(cr.qualite.texte) }),
        (cr.qualite.lignes || []).length ? dataTable(cr.qualite.colonnes || Object.keys(cr.qualite.lignes[0]),
          cr.qualite.lignes.map(l => Array.isArray(l) ? l : Object.values(l)), 1) : null)));
    const cp = cr.cyberpsychose;
    if (cp) {
      const ct = h('div.ct');
      ['definition', 'attraper', 'perdre_humanite', 'determination', 'resistance'].forEach(k => {
        if (cp[k]) ct.appendChild(h('div.prose', { html: md(cp[k]) }));
      });
      if ((cp.declencheurs || []).length) {
        ct.appendChild(h('div.tbl-title', 'Déclencheurs'));
        ct.appendChild(h('div.prose', h('ul', ...cp.declencheurs.map(x => h('li', typeof x === 'string' ? x : JSON.stringify(x))))));
      }
      if ((cp.paliers || []).length) {
        ct.appendChild(h('div.tbl-title', 'Paliers de psychose'));
        ct.appendChild(dataTable(['Palier', 'Effet'], cp.paliers.map(p => typeof p === 'string' ? ['—', p] : [p.palier || p.emp || '—', p.effet || p.texte || ''])));
      }
      Object.keys(cp.effets || {}).forEach(k => {
        const arr = cp.effets[k];
        if (!arr || !arr.length) return;
        ct.appendChild(h('div.tbl-title', 'Perte d’humanité — ' + k));
        ct.appendChild(dataTable(['EMP', 'Effet'], arr.map(x => [x.emp, x.effet])));
      });
      box.appendChild(h('details.entry', h('summary', 'Cyberpsychose'), ct));
    }
    if (cr.options) {
      const ct = h('div.ct');
      ct.appendChild(h('div.prose', { html: md(cr.options.texte) }));
      if ((cr.options.limites || []).length) {
        ct.appendChild(h('div.tbl-title', "Limites d'options par pièce"));
        ct.appendChild(dataTable(['Pièce', 'Max', 'Source'],
          cr.options.limites.map(l => [l.libelle, l.max === null ? 'non précisé' : l.max, l.note || '']), 1));
      }
      if ((cr.options.familles || []).length) {
        ct.appendChild(h('div.tbl-title', "Familles d'options"));
        ct.appendChild(dataTable(['Famille', 'Description'], cr.options.familles.map(f => [f.nom, f.desc])));
      }
      box.appendChild(h('details.entry', { open: true }, h('summary', "Options : ce qui se pose dans quoi"), ct));
    }
    if (cr.regles_mise_en_garde) box.appendChild(h('details.entry', h('summary', 'Règles de mise en garde'),
      h('div.ct', h('div.prose', { html: md(cr.regles_mise_en_garde) }))));
    return box;
  },
  arts: () => {
    const ma = DB.martial_arts, box = h('div');
    const ct = h('div.ct');
    ct.appendChild(h('div.prose', { html: md(ma.intro) }));
    Object.keys(ma.regles || {}).forEach(k => {
      if (!ma.regles[k]) return;
      ct.appendChild(h('div.tbl-title', k.replace(/_/g, ' ')));
      ct.appendChild(h('div.prose', { html: md(ma.regles[k]) }));
    });
    box.appendChild(h('details.entry', h('summary', 'Les arts martiaux en 2020'), ct));

    const st = { q: '', f: '' };
    const host = h('div');
    const fams = Array.from(new Set(ma.styles.map(s => s.famille)));
    const draw = () => {
      clear(host);
      const q = noAcc(st.q);
      const items = ma.styles.filter(s => (!st.f || s.famille === st.f) && (!q || noAcc(s.nom).includes(q) || noAcc(s.desc || '').includes(q)));
      host.appendChild(h('p.muted', { style: { fontSize: '12px', marginBottom: '10px' } }, items.length + ' style(s)'));
      items.forEach(s => {
        const mv = Object.entries(s.manoeuvres || {}).filter(([, v]) => v);
        host.appendChild(h('details.entry',
          h('summary', s.nom, h('span.chip.c', { style: { marginLeft: 'auto' } }, s.famille), h('span.chip.a', 'PC ' + (s.multiplicateur_pc || '×1'))),
          h('div.ct',
            mv.length ? dataTable(['Manœuvre', 'Bonus'], mv.map(([k, v]) => [k.replace(/_/g, ' '), v]), 1) : null,
            s.desc ? h('p', { style: { margin: '12px 0 0', fontSize: '13.5px', color: 'var(--txt-2)', lineHeight: 1.65 } }, s.desc) : null,
            s.notes ? h('p.muted', { style: { fontSize: '12px', marginTop: '8px' } }, s.notes) : null)));
      });
    };
    box.appendChild(h('div.row.wrap.cx-search',
      h('input', { type: 'search', placeholder: 'Chercher un style…', style: { maxWidth: '240px' }, oninput: e => { st.q = e.target.value; draw(); } }),
      h('select', { style: { maxWidth: '200px' }, onchange: e => { st.f = e.target.value; draw(); } },
        h('option', { value: '' }, 'Toutes les familles'), ...fams.map(f => h('option', { value: f }, f)))));
    box.appendChild(host); draw();
    return box;
  }
};

/* ---------- Fabriques ---------- */
function traitList(src) {
  const st = { q: '' };
  const box = h('div'), host = h('div');
  const draw = () => {
    clear(host);
    const q = noAcc(st.q);
    const items = src.filter(t => !q || noAcc(t.nom).includes(q) || noAcc(t.desc || '').includes(q));
    host.appendChild(h('p.muted', { style: { fontSize: '12px', marginBottom: '10px' } }, items.length + ' entrée(s)'));
    items.forEach(t => host.appendChild(h('details.entry',
      h('summary', t.nom, h('span.chip' + (t.type === 'defaut' ? '.m' : '.a'), { style: { marginLeft: 'auto' } }, t.cout_texte || '')),
      h('div.ct', h('div.prose', { html: md(t.desc) }),
        (t.paliers || []).length ? h('div', h('div.tbl-title', 'Paliers'),
          dataTable(['PA', 'Effet'], t.paliers.map(p => [(p.cout > 0 ? '+' : '') + p.cout, p.effet]))) : null,
        t.table ? h('button.btn.g.xs', { style: { marginTop: '10px' }, onclick: () => cxGo('annexes') }, 'Voir l’annexe liée') : null))));
  };
  box.appendChild(h('div.cx-search', h('input', { type: 'search', placeholder: 'Chercher…', style: { maxWidth: '260px' }, oninput: e => { st.q = e.target.value; draw(); } })));
  box.appendChild(host); draw();
  return box;
}

/** Catalogue générique avec filtre de catégorie, recherche et pagination */
function catalog(src, catField, mapFn) {
  const st = { q: '', cat: '', limit: 80 };
  const box = h('div'), host = h('div');
  const cats = Array.from(new Set(src.map(x => x[catField]).filter(Boolean)));
  const draw = () => {
    clear(host);
    const q = noAcc(st.q);
    const items = src.filter(x => {
      if (st.cat && x[catField] !== st.cat) return false;
      if (!q) return true;
      return noAcc(x.nom || '').includes(q) || noAcc(x.desc || '').includes(q) || noAcc(x.effets || '').includes(q) || noAcc(x.notes || '').includes(q);
    });
    host.appendChild(h('p.muted', { style: { fontSize: '12px', marginBottom: '10px' } },
      `${items.length} entrée(s)` + (items.length > st.limit ? ` — ${st.limit} affichées` : '')));
    items.slice(0, st.limit).forEach(x => {
      const o = mapFn(x);
      host.appendChild(h('details.entry',
        h('summary', o.nom, h('span.pricetag', { style: { marginLeft: 'auto' } }, o.prixTexte || (o.prix !== null && o.prix !== undefined ? eb(o.prix) : '—'))),
        h('div.ct',
          (o.meta || []).filter(Boolean).length ? h('div.mt', ...o.meta.filter(Boolean).map(m => h('span.chip', m))) : null,
          o.effets ? h('p', { style: { margin: '0 0 8px', color: 'var(--cyan)', fontFamily: 'var(--f-mono)', fontSize: '12.5px' } }, o.effets) : null,
          o.desc ? h('p', { style: { margin: 0, fontSize: '13.5px', color: 'var(--txt-2)', lineHeight: 1.65, whiteSpace: 'pre-wrap' } }, o.desc) : null,
          o.notes ? h('p.muted', { style: { fontSize: '12px', marginTop: '8px' } }, o.notes) : null)));
    });
    if (items.length > st.limit) host.appendChild(h('button.btn.g.wide', { style: { marginTop: '10px' }, onclick: () => { st.limit += 150; draw(); } }, 'Afficher plus'));
  };
  box.appendChild(h('div.row.wrap.cx-search',
    h('input', { type: 'search', placeholder: 'Chercher…', style: { maxWidth: '240px' }, oninput: e => { st.q = e.target.value; st.limit = 80; draw(); } }),
    cats.length ? h('select', { style: { maxWidth: '260px' }, onchange: e => { st.cat = e.target.value; st.limit = 80; draw(); } },
      h('option', { value: '' }, 'Toutes les catégories'), ...cats.map(c => h('option', { value: c }, c))) : null));
  box.appendChild(host); draw();
  return box;
}

/* go() connaît les deux formes du site : une page par section en ligne,
   et le fragment d'adresse dans le fichier unique hors ligne. */
function cxGo(id) { go('codex/' + id); }

/* ---------- Vue ---------- */
VIEWS.codex = function (args) {
  const id = (args && args[0]) || 'regles-creation';
  const wrap = h('div.view-inner');
  /* Au pouce, un menu déroulant remplace la colonne de boutons */
  const choix = h('select', { onchange: e => cxGo(e.target.value) });
  CX.groups.forEach(g => {
    const grp = h('optgroup', { label: 'Ch. ' + g.n + ' — ' + g.g });
    g.items.forEach(it => grp.appendChild(h('option',
      { value: it.id, selected: it.id === id ? 'selected' : null }, it.t)));
    choix.appendChild(grp);
  });
  const nav = h('div.cx-nav');
  CX.groups.forEach(g => {
    nav.appendChild(h('div.grp', h('em', 'Ch. ' + g.n + ' — '), g.g));
    g.items.forEach(it => nav.appendChild(h('button' + (it.id === id ? '.on' : ''), { onclick: () => cxGo(it.id) }, it.t)));
  });
  const body = h('div.cx-body');
  const grp = CX.groups.find(g => g.items.some(i => i.id === id)) || CX.groups[0];
  const cur = grp.items.find(i => i.id === id) || { t: 'Codex' };
  body.appendChild(chapDiv(grp.n, grp.g, grp.sous));
  body.appendChild(sectionTitle('Section', cur.t, null));
  try { body.appendChild((CX_RENDER[id] || CX_RENDER['regles-creation'])()); }
  catch (e) { body.appendChild(h('p.red', 'Erreur d’affichage de cette section : ' + e.message)); }
  wrap.appendChild(h('div.cx-choix', choix));
  wrap.appendChild(h('div.cx', nav, body));
  const fl = $('#footLabel');
  if (fl) fl.textContent = `Chapitre ${grp.n} — ${grp.g}`;
  return wrap;
};


/* ==================== univers.js ==================== */
/* ============================================================
   UNIVERS
   L'histoire et l'état du monde de Cyberpunk 2020, arrêtés au présent du jeu :
   la chronologie de 1990 à 2020, le fonctionnement du monde en 2020, les villes,
   les puissances qui les tiennent, et les gens dont on parle dans la rue.
   Les données vivent dans data/univers.json.
   ============================================================ */
'use strict';

const UV = {
  groups: [
    {
      n: 1, g: 'La chronologie',
      sous: "Trente ans d'effondrement, de guerres corporatistes et de reconstruction, de 1990 au présent du jeu.",
      items: [{ id: 'chronologie', t: 'De 1990 à 2020' }]
    },
    {
      n: 2, g: 'Le monde en 2020',
      sous: "Comment le monde fonctionne au moment où commence la partie : qui gouverne, qui paie, qui soigne, qui tue.",
      items: [
        { id: 'm-etats-unis', t: 'Les États-Unis' },
        { id: 'm-europe', t: 'L’Europe' },
        { id: 'm-asie-pacifique', t: 'Asie et Pacifique' },
        { id: 'm-reste-du-monde', t: 'Le reste du monde' },
        { id: 'm-economie', t: 'L’économie' },
        { id: 'm-loi-securite', t: 'La loi et la sécurité' },
        { id: 'm-societe', t: 'La société' },
        { id: 'm-rue', t: 'La rue' },
        { id: 'm-technologie', t: 'La technologie' },
        { id: 'm-medias', t: 'Les médias' },
        { id: 'm-espace', t: 'L’espace' }
      ]
    },
    {
      n: 3, g: 'Les villes',
      sous: "Night City quartier par quartier, puis les autres villes où une partie peut se dérouler.",
      items: [
        { id: 'night-city', t: 'Night City' },
        { id: 'villes', t: 'Les autres villes' }
      ]
    },
    {
      n: 4, g: 'Les puissances',
      sous: "Les mégacorporations, les gangs, les familles nomades et ceux qui sont censés faire régner l'ordre.",
      items: [
        { id: 'corpos', t: 'Les mégacorporations' },
        { id: 'gangs', t: 'Les gangs' },
        { id: 'nomades', t: 'Les Nomades' },
        { id: 'ordre', t: 'Forces de l’ordre' }
      ]
    },
    {
      n: 5, g: 'Qui est qui',
      sous: "Les noms qu'on cite à Night City, en 2020 : ce qu'ils ont fait et où ils en sont.",
      items: [{ id: 'figures', t: 'Les figures' }]
    }
  ]
};

/** Un thème de la chronologie → son libellé */
const uvTheme = id => ((DB.univers.themes || []).find(t => t.id === id) || { t: id }).t;

function uvGo(id) { go('univers/' + id); }

/* ---------- La frise ---------- */

/** État de la frise, conservé le temps de la visite pour ne pas reperdre les filtres */
const FRISE = { q: '', th: '', d: '', max: 60 };

function vueChronologie() {
  const box = h('div');
  const tout = DB.univers.chronologie;
  const decs = [];
  for (let d = 1990; d <= 2020; d += 10) decs.push(d);

  const host = h('div.frise');
  const compte = h('span.muted', { style: { marginLeft: 'auto', fontSize: '13px' } });

  const dessine = () => {
    clear(host);
    const q = noAcc(FRISE.q);
    const liste = tout.filter(e =>
      (!FRISE.th || e.th === FRISE.th) &&
      (!FRISE.d || (e.an >= +FRISE.d && e.an < +FRISE.d + 10)) &&
      (!q || noAcc(e.t + ' ' + e.d + ' ' + (e.lieu || '')).indexOf(q) >= 0));
    compte.textContent = liste.length + ' événement' + (liste.length > 1 ? 's' : '') +
      ' sur ' + tout.length;
    const total = liste.length;
    const vus = liste.slice(0, FRISE.max);
    if (!liste.length) {
      host.appendChild(h('p.muted', 'Aucun événement ne correspond.'));
      return;
    }
    let an = null, bloc = null;
    vus.forEach(e => {
      if (e.an !== an) {
        an = e.an;
        const n = h('div.n', String(an));
        if (an === 2020) n.appendChild(h('i', 'présent'));
        bloc = h('div.an', n, h('div'));
        host.appendChild(bloc);
      }
      bloc.lastChild.appendChild(h('div.ev', { dataset: { th: e.th } },
        h('h4', e.t),
        h('p', e.d),
        h('div.meta',
          h('span.chip', uvTheme(e.th)),
          e.lieu ? h('span.chip', e.lieu) : null,
          e.mois ? h('span.muted', { style: { fontSize: '12px' } }, e.mois) : null,
          h('span.muted', { style: { fontSize: '12px' } }, e.src))));
    });
    /* La frise entière fait trente écrans : on la sert par tranches. */
    if (total > vus.length) {
      host.appendChild(h('button.btn.g.wide', { style: { marginTop: '12px' },
        onclick: () => { FRISE.max += 80; dessine(); } },
        'Afficher la suite (' + (total - vus.length) + ' événements)'));
    }
  };

  const boutonsTheme = h('div.uv-filtres',
    h('button.btn.g.xs' + (FRISE.th ? '' : '.on'), { onclick: e => { FRISE.th = ''; FRISE.max = 60; majFiltres(); } }, 'Tout'),
    ...(DB.univers.themes || []).map(t =>
      h('button.btn.g.xs' + (FRISE.th === t.id ? '.on' : ''), { onclick: () => { FRISE.th = t.id; FRISE.max = 60; majFiltres(); } }, t.t)));

  const boutonsDec = h('div.uv-filtres',
    h('button.btn.g.xs' + (FRISE.d ? '' : '.on'), { onclick: () => { FRISE.d = ''; FRISE.max = 60; majFiltres(); } }, 'Tout'),
    ...decs.map(d => h('button.btn.g.xs' + (FRISE.d === String(d) ? '.on' : ''),
      { onclick: () => { FRISE.d = String(d); FRISE.max = 60; majFiltres(); } }, d + 's')));

  function majFiltres() {
    [[boutonsTheme, FRISE.th, ['', ...(DB.univers.themes || []).map(t => t.id)]],
    [boutonsDec, FRISE.d, ['', ...decs.map(String)]]].forEach(([bar, val, ids]) => {
      [...bar.children].forEach((b, i) => b.classList.toggle('on', ids[i] === val));
    });
    dessine();
  }

  box.appendChild(h('p.muted', { style: { marginTop: 0 } },
    "Trente ans qui mènent au présent du jeu. Chaque entrée porte son thème, son lieu quand il compte, "
    + "et la source d'où elle vient. Rien de ce qui se passe après 2020 n'y figure : c'est à toi de l'écrire."));
  box.appendChild(h('div.row.wrap', { style: { marginBottom: '8px' } },
    h('input', {
      type: 'search', placeholder: 'Chercher dans la chronologie…', value: FRISE.q,
      style: { maxWidth: '280px' },
      oninput: e => { FRISE.q = e.target.value; FRISE.max = 60; dessine(); }
    }), compte));
  box.appendChild(boutonsTheme);
  box.appendChild(boutonsDec);
  box.appendChild(host);
  dessine();
  return box;
}

/* ---------- Le monde en 2020 ---------- */

function vueMonde(idSection) {
  const s = DB.univers.monde.find(x => x.id === idSection);
  const box = h('div');
  if (!s) { box.appendChild(h('p.muted', 'Section introuvable.')); return box; }
  const pr = h('div.prose', { style: { maxWidth: 'none' } });
  if (s.chapo) pr.appendChild(h('p.lead', { style: { fontSize: '17px', color: 'var(--ink-2)' } }, s.chapo));
  s.blocs.forEach(b => {
    pr.appendChild(h('h3', b.h));
    (b.p || []).forEach(t => pr.appendChild(h('p', t)));
    if (b.liste && b.liste.length) pr.appendChild(h('ul', ...b.liste.map(x => h('li', x))));
  });
  if (s.src) pr.appendChild(h('p.muted', { style: { fontSize: '13px', marginBottom: 0 } }, 'Source : ' + s.src));
  box.appendChild(pr);
  return box;
}

/* ---------- Les villes ---------- */

function ficheVille(v, complet) {
  const ct = h('div.ct');
  const ident = h('div.ident');
  [['Pays', v.pays], ['Région', v.region], ['Population', v.pop]].forEach(([k, val]) => {
    if (val) ident.appendChild(h('span', h('b', k + ' : '), val));
  });
  if (ident.children.length) ct.appendChild(ident);
  if (v.res) ct.appendChild(h('p.res', v.res));
  const pr = h('div.prose', { style: { maxWidth: 'none' } });
  (v.d || []).forEach(t => pr.appendChild(h('p', t)));
  ct.appendChild(pr);

  if (complet && v.quartiers && v.quartiers.length) {
    ct.appendChild(h('div.tbl-title', 'Les quartiers'));
    const g = h('div.uv-grille');
    v.quartiers.forEach(q => g.appendChild(h('div.uv-carte', h('h4', q.nom), h('p', q.d))));
    ct.appendChild(g);
  }
  if (complet && v.lieux && v.lieux.length) {
    ct.appendChild(h('div.tbl-title', 'Les lieux qu’on cite'));
    const g = h('div.uv-grille');
    v.lieux.forEach(l => g.appendChild(h('div.uv-carte',
      h('h4', l.nom), l.type ? h('div.tag', l.type) : null, h('p', l.d))));
    ct.appendChild(g);
  }
  if (v.danger) {
    ct.appendChild(h('div.tbl-title', 'Ce qu’on y risque'));
    ct.appendChild(h('p', { style: { margin: 0 } }, v.danger));
  }
  if (v.src) ct.appendChild(h('p.muted', { style: { fontSize: '13px', margin: '10px 0 0' } }, 'Source : ' + v.src));
  return h('div.uv-fiche', h('h3', v.nom), ct);
}

function vueNightCity() {
  const v = DB.univers.villes.find(x => x.phare) || DB.univers.villes[0];
  return h('div', ficheVille(v, true));
}

function vueVilles() {
  const box = h('div');
  const autres = DB.univers.villes.filter(x => !x.phare);
  box.appendChild(h('p.muted', { style: { marginTop: 0 } },
    "Onze villes où une partie peut commencer, et ce qui les distingue en 2020. "
    + "Night City a sa propre section."));
  autres.forEach(v => box.appendChild(ficheVille(v, true)));
  return box;
}

/* ---------- Les puissances ---------- */

function vueCorpos() {
  const box = h('div');
  const st = { q: '' };
  const host = h('div');
  const dessine = () => {
    clear(host);
    const q = noAcc(st.q);
    const liste = DB.univers.corpos.filter(c => !q ||
      noAcc(c.nom + ' ' + (c.secteur || '') + ' ' + (c.res || '') + ' ' + (c.patron || '')).indexOf(q) >= 0);
    if (!liste.length) { host.appendChild(h('p.muted', 'Aucune corporation ne correspond.')); return; }
    liste.forEach(c => {
      const ct = h('div.ct');
      const ident = h('div.ident');
      [['Siège', c.siege], ['Secteur', c.secteur], ['Direction', c.patron],
      ['Effectifs', c.effectif], ['Poids', c.ca], ['Fondée', c.fonde]].forEach(([k, v]) => {
        if (v) ident.appendChild(h('span', h('b', k + ' : '), v));
      });
      if (ident.children.length) ct.appendChild(ident);
      if (c.res) ct.appendChild(h('p.res', c.res));
      const pr = h('div.prose', { style: { maxWidth: 'none' } });
      (c.d || []).forEach(t => pr.appendChild(h('p', t)));
      ct.appendChild(pr);
      if (c.faits && c.faits.length) {
        ct.appendChild(h('div.tbl-title', 'À jeter à ta table'));
        ct.appendChild(h('ul', { style: { margin: 0 } }, ...c.faits.map(f => h('li', f))));
      }
      if (c.rivaux && c.rivaux.length) {
        ct.appendChild(h('div.row.wrap', { style: { marginTop: '10px' } },
          h('span.muted', { style: { fontSize: '13px' } }, 'En guerre avec :'),
          ...c.rivaux.map(r => h('span.chip.r', r))));
      }
      if (c.src) ct.appendChild(h('p.muted', { style: { fontSize: '13px', margin: '10px 0 0' } }, 'Source : ' + c.src));
      host.appendChild(h('div.uv-fiche', h('h3', c.nom), ct));
    });
  };
  box.appendChild(h('p.muted', { style: { marginTop: 0 } },
    DB.univers.corpos.length + " corporations classées par puissance. Ce sont elles qui font la loi là où "
    + "l'État ne la fait plus : elles lèvent des armées, battent monnaie et jugent leurs employés."));
  box.appendChild(h('div.row.wrap', { style: { marginBottom: '10px' } },
    h('input', {
      type: 'search', placeholder: 'Chercher une corporation…', style: { maxWidth: '280px' },
      oninput: e => { st.q = e.target.value; dessine(); }
    })));
  box.appendChild(host);
  dessine();
  return box;
}

function grilleSimple(liste, champs, chapo) {
  const box = h('div');
  if (chapo) box.appendChild(h('p.muted', { style: { marginTop: 0 } }, chapo));
  const g = h('div.uv-grille');
  liste.forEach(x => {
    const c = h('div.uv-carte', h('h4', x.nom));
    const etiq = champs.map(f => x[f]).filter(Boolean);
    if (etiq.length) c.appendChild(h('div.row.wrap', { style: { marginBottom: '6px' } },
      ...etiq.map(e => h('span.chip', e))));
    c.appendChild(h('p', x.d));
    if (x.src) c.appendChild(h('p.muted', { style: { fontSize: '12px', margin: '7px 0 0' } }, x.src));
    g.appendChild(c);
  });
  box.appendChild(g);
  return box;
}

const vueGangs = () => grilleSimple(DB.univers.gangs, ['ville', 'type', 'territoire', 'effectif'],
  DB.univers.gangs.length + " gangs, des boostergangs de Night City aux familles mafieuses. "
  + "Ils tiennent la rue là où la police ne descend plus.");

const vueNomades = () => grilleSimple(DB.univers.nomades, ['zone'],
  "Les familles de la route : chassées des terres et des villes dans les années 1990, "
  + "elles vivent en convois, louent leurs bras et ne doivent rien à personne.");

const vueOrdre = () => grilleSimple(DB.univers.ordre, ['genre'],
  "Qui est censé faire régner l'ordre — et pour le compte de qui.");

const vueFigures = () => grilleSimple(DB.univers.figures, ['role', 'actif'],
  DB.univers.figures.length + " noms qu'on cite en 2020. Tout s'arrête au présent du jeu : "
  + "ce qu'ils deviennent ensuite, c'est ta table qui le décidera.");

/* ---------- Aiguillage ---------- */

const UV_RENDER = {
  chronologie: vueChronologie,
  'night-city': vueNightCity,
  villes: vueVilles,
  corpos: vueCorpos,
  gangs: vueGangs,
  nomades: vueNomades,
  ordre: vueOrdre,
  figures: vueFigures
};
/* Les onze sections thématiques partagent le même rendu */
['etats-unis', 'europe', 'asie-pacifique', 'reste-du-monde', 'economie', 'loi-securite',
  'societe', 'rue', 'technologie', 'medias', 'espace'].forEach(id => {
    UV_RENDER['m-' + id] = () => vueMonde(id);
  });

VIEWS.univers = function (args) {
  const id = (args && args[0]) || 'chronologie';
  const wrap = h('div.view-inner');
  /* Au pouce, un menu déroulant remplace la colonne de boutons */
  const choix = h('select', { onchange: e => uvGo(e.target.value) });
  UV.groups.forEach(g => {
    const grp = h('optgroup', { label: 'Ch. ' + g.n + ' — ' + g.g });
    g.items.forEach(it => grp.appendChild(h('option',
      { value: it.id, selected: it.id === id ? 'selected' : null }, it.t)));
    choix.appendChild(grp);
  });
  const nav = h('div.cx-nav');
  UV.groups.forEach(g => {
    nav.appendChild(h('div.grp', h('em', 'Ch. ' + g.n + ' — '), g.g));
    g.items.forEach(it => nav.appendChild(
      h('button' + (it.id === id ? '.on' : ''), { onclick: () => uvGo(it.id) }, it.t)));
  });
  const body = h('div.cx-body');
  const grp = UV.groups.find(g => g.items.some(i => i.id === id)) || UV.groups[0];
  const cur = grp.items.find(i => i.id === id) || { t: 'Univers' };
  body.appendChild(chapDiv(grp.n, grp.g, grp.sous));
  body.appendChild(sectionTitle('Section', cur.t, null));
  try { body.appendChild((UV_RENDER[id] || UV_RENDER.chronologie)()); }
  catch (e) { body.appendChild(h('p.red', 'Erreur d’affichage de cette section : ' + e.message)); }
  wrap.appendChild(h('div.cx-choix', choix));
  wrap.appendChild(h('div.cx', nav, body));
  const fl = $('#footLabel');
  if (fl) fl.textContent = `Univers — ${grp.g}`;
  return wrap;
};


/* ==================== netmap.js ==================== */
/* ============================================================
   CARTE DU NET
   Une forteresse de données se dessine sur une sous-grille : vingt colonnes
   de A à T, vingt lignes de 1 à 20 (Livre du Net, p. 85). On y pose des CPU,
   leurs mémoires, des murs de données, des grilles codées, des fichiers et
   les programmes de défense ; la légende et la fiche du système se montent
   toutes seules, et le tout s'imprime.

   Une forteresse tient sur plusieurs NIVEAUX — les sous-grilles du livre,
   celles que relient les ascenseurs. Ils se rangent comme les feuilles d'un
   tableur : un onglet par niveau sous la grille. Chaque niveau a sa propre
   taille ; le 20 × 20 du livre n'est plus qu'un point de départ.
   ============================================================ */
'use strict';

/* La grille du livre, qui reste la taille par défaut d'un niveau neuf. */
const NET_COLS = 20, NET_LIGNES = 20;
/* Les bornes : en dessous il n'y a plus de place, au-dessus la grille ne
   s'imprime plus et devient illisible à l'écran. */
const NET_MIN = 4, NET_COLS_MAX = 40, NET_LIGNES_MAX = 60;

/* L'intelligence du système.
   Le livre écrit « Chaque CPU ajoute 3 à l'INT de base du système (INT de
   base = 5) » — net_rules.json, « Système de génération rapide de forteresse »,
   étape 3. Sandrine tranche autrement pour sa table : une forteresse part de 0
   et ne doit son intelligence qu'à ses CPU. C'est sa règle qui s'applique ici ;
   remettre 5 ci-dessous suffirait à revenir au livre.
   Conséquence : le seuil d'Intelligence Artificielle (INT 12) est atteint à
   quatre CPU au lieu de trois. */
const NET_INT_BASE = 0;
const NET_INT_IA = 12;

/** 0 → A … 25 → Z, 26 → AA : au-delà de la vingt-sixième colonne, on double
    la lettre comme dans un tableur. */
function colLettre(i) {
  let s = '';
  i = Math.max(0, Math.floor(i));
  do { s = String.fromCharCode(65 + (i % 26)) + s; i = Math.floor(i / 26) - 1; } while (i >= 0);
  return s;
}

/* ---------- La palette ----------
   « g » est le glyphe de la police Netrunner, « k » la touche du clavier qui
   la produit. Le livre impose le cercle barré d'une croix pour la CPU ; le
   reste suit l'usage des plans de forteresse.

   « champs » dit ce qu'on peut noter sur CET objet-là, et rien d'autre : un
   terminal n'a ni FOR ni UM, une grille codée a un code, un drone un armement.
   Chaque champ : k la clé enregistrée, t son libellé, f sa forme —
   texte, nombre, zone (plusieurs lignes), choix (liste), niveau (un autre
   niveau de la forteresse). « nom » et « notes » sont communs à tout et ne
   figurent pas ici. */
const NET_PAL = [
  {
    id: 'cpu', t: 'CPU', g: 'c', cl: 'maitre',
    aide: 'Unité centrale. +3 INT au système, 10 000 €$, quatre mémoires adjacentes.',
    champs: []
  },
  {
    id: 'memoire', t: 'Mémoire', g: 'm', bref: 1,
    aide: '10 unités mémoire. Se place dans une case adjacente à sa CPU.',
    champs: [{ k: 'um', t: 'Capacité (UM)', f: 'nombre', d: 10 }]
  },
  {
    id: 'mur', t: 'Mur de données', g: 'b', cl: 'mur', bref: 2,
    aide: 'Blindage du système. Note sa FOR ; il faut le percer ou le contourner.',
    champs: [{ k: 'for', t: 'FOR du mur', f: 'nombre' }]
  },
  {
    id: 'grille', t: 'Grille codée', g: 'v',
    aide: 'Porte de code : le passage prévu, pour qui a le mot de passe.',
    champs: [
      { k: 'for', t: 'FOR', f: 'nombre' },
      { k: 'code', t: 'Code ou mot de passe', f: 'texte' }
    ]
  },
  {
    id: 'fichier', t: 'Fichier', g: 'p',
    aide: 'Données stockées. Note son volume en UM et ce qu’il contient.',
    champs: [
      { k: 'um', t: 'Volume (UM)', f: 'nombre' },
      { k: 'protection', t: 'Protection', f: 'choix', opt: ['', 'Aucune', 'Chiffré', 'Piégé', 'Chiffré et piégé'] }
    ]
  },
  {
    id: 'programme', t: 'Programme', g: 'l', cl: 'ice', livre: 1,
    aide: 'ICE en patrouille ou en garde. Note sa FOR et son nom.',
    champs: [
      { k: 'for', t: 'FOR', f: 'nombre' },
      { k: 'um', t: 'UM', f: 'nombre' },
      { k: 'classe', t: 'Classe', f: 'texte' }
    ]
  },
  {
    id: 'mortel', t: 'Programme mortel', g: 's', cl: 'danger', livre: 1,
    aide: 'Anti-personnel létal. Niveau 4 seulement, en principe.',
    champs: [
      { k: 'for', t: 'FOR', f: 'nombre' },
      { k: 'um', t: 'UM', f: 'nombre' },
      { k: 'classe', t: 'Classe', f: 'texte' }
    ]
  },
  {
    id: 'daemon', t: 'Daemon', g: 'n', livre: 1,
    aide: 'Programme autonome attaché à une tâche du système.',
    champs: [
      { k: 'for', t: 'FOR', f: 'nombre' },
      { k: 'um', t: 'UM', f: 'nombre' },
      { k: 'tache', t: 'Tâche confiée', f: 'texte' }
    ]
  },
  {
    id: 'terminal', t: 'Terminal', g: 't',
    aide: 'Poste de travail physique : une entrée possible depuis le monde réel.',
    champs: [
      { k: 'lieu', t: 'Où il se trouve', f: 'texte' },
      { k: 'acces', t: 'Accès', f: 'choix', opt: ['', 'Libre', 'Badge', 'Mot de passe', 'Biométrie', 'Condamné'] }
    ]
  },
  {
    id: 'lld', t: 'Liaison longue distance', g: 'K', cl: 'lien',
    aide: 'Sortie vers une autre grille de ville. Note son niveau de pistage.',
    champs: [
      { k: 'destination', t: 'Mène à', f: 'texte' },
      { k: 'pistage', t: 'Niveau de pistage', f: 'nombre' }
    ]
  },
  {
    id: 'ascenseur', t: 'Ascenseur', g: 'h', cl: 'lien',
    aide: 'Passage vers une autre sous-grille du même système.',
    champs: [{ k: 'vers', t: 'Mène au niveau', f: 'niveau' }]
  },
  {
    id: 'reseau', t: 'Nœud de réseau', g: 'Z',
    aide: 'Concentrateur reliant plusieurs sous-systèmes.',
    champs: [{ k: 'relie', t: 'Sous-systèmes reliés', f: 'texte' }]
  },
  {
    id: 'serveur', t: 'Serveur', g: 'S',
    aide: 'Baie physique : paye, archives, production.',
    champs: [
      { k: 'role', t: 'À quoi il sert', f: 'texte' },
      { k: 'um', t: 'Volume (UM)', f: 'nombre' }
    ]
  },
  {
    id: 'bdd', t: 'Base de données', g: 'M',
    aide: 'Gros volume de données, souvent la cible du run.',
    champs: [
      { k: 'um', t: 'Volume (UM)', f: 'nombre' },
      { k: 'protection', t: 'Protection', f: 'choix', opt: ['', 'Aucune', 'Chiffrée', 'Piégée', 'Chiffrée et piégée'] }
    ]
  },
  {
    id: 'camera', t: 'Caméra', g: 'C',
    aide: 'Surveillance physique pilotée depuis le système.',
    champs: [{ k: 'champ', t: 'Ce qu’elle couvre', f: 'texte' }]
  },
  {
    id: 'drone', t: 'Drone', g: 'D',
    aide: 'Appareil contrôlé par le système. Dangereux côté réel.',
    champs: [
      { k: 'modele', t: 'Modèle', f: 'texte' },
      { k: 'armement', t: 'Armement', f: 'texte' }
    ]
  },
  {
    id: 'antenne', t: 'Antenne', g: 'W',
    aide: 'Liaison sans fil : une porte d’entrée pour qui s’approche.',
    champs: [{ k: 'portee', t: 'Portée', f: 'texte' }]
  },
  {
    id: 'robot', t: 'Robot', g: 'R',
    aide: 'Machine de manutention ou de sécurité sous contrôle du système.',
    champs: [
      { k: 'modele', t: 'Modèle', f: 'texte' },
      { k: 'armement', t: 'Armement', f: 'texte' }
    ]
  },
  {
    id: 'satellite', t: 'Satellite', g: 'G',
    aide: 'Relais orbital. Niveau de sécurité élevé par nature.',
    champs: [{ k: 'destination', t: 'Relaie vers', f: 'texte' }]
  },
  {
    id: 'note', t: 'Repère', g: 'a',
    aide: 'Point d’intérêt libre : ce que tu veux y mettre.',
    champs: []
  }
];
const netType = id => NET_PAL.find(p => p.id === id) || NET_PAL[0];
/** Les clés que ce type sait montrer, « nom » et « notes » compris. */
const netCles = id => ['nom', 'notes'].concat((netType(id).champs || []).map(x => x.k));

/* ---------- Les niveaux ---------- */

const netBorne = (v, max) => Math.max(NET_MIN, Math.min(max, Math.round(+v) || 0));

/** Met une carte au format à niveaux. Les cartes dessinées avant cette
    version rangeaient leurs cases directement sur la forteresse : elles
    deviennent un premier niveau, sans rien perdre.
    @return vrai si quelque chose a été changé (donc à réenregistrer). */
function netMigrer(c) {
  if (!c || typeof c !== 'object') return false;
  let change = false;
  if (!Array.isArray(c.etages) || !c.etages.length) {
    c.etages = [{
      id: uid(), nom: 'Niveau 1',
      cols: NET_COLS, lignes: NET_LIGNES,
      cases: (c.cases && typeof c.cases === 'object') ? c.cases : {}
    }];
    change = true;
  }
  if ('cases' in c) { delete c.cases; change = true; }
  c.etages.forEach((et, i) => {
    if (!et.id) { et.id = uid(); change = true; }
    if (!et.nom) { et.nom = 'Niveau ' + (i + 1); change = true; }
    if (!et.cases || typeof et.cases !== 'object') { et.cases = {}; change = true; }
    const co = netBorne(et.cols || NET_COLS, NET_COLS_MAX);
    const li = netBorne(et.lignes || NET_LIGNES, NET_LIGNES_MAX);
    if (et.cols !== co) { et.cols = co; change = true; }
    if (et.lignes !== li) { et.lignes = li; change = true; }
  });
  if (!c.etages.some(e => e.id === c.etage)) { c.etage = c.etages[0].id; change = true; }
  return change;
}

/** Le niveau affiché. */
function netEtage(c) {
  return c.etages.find(e => e.id === c.etage) || c.etages[0];
}

/** Un niveau vierge, à la taille du précédent : on dessine rarement un
    sous-sol d'une autre dimension que le rez-de-chaussée. */
function netEtageVierge(c, nom) {
  const d = c.etages[c.etages.length - 1] || {};
  return {
    id: uid(), nom: nom || ('Niveau ' + (c.etages.length + 1)),
    cols: d.cols || NET_COLS, lignes: d.lignes || NET_LIGNES, cases: {}
  };
}

/** Les cases qui tomberaient hors du cadre si on le ramenait à cols × lignes. */
function netHorsCadre(et, cols, lignes) {
  return Object.keys(et.cases).filter(k => {
    const [x, y] = k.split(',').map(Number);
    return x >= cols || y >= lignes;
  });
}

/* ---------- Stockage ----------
   Les cartes vivent à côté des personnages, dans le même entrepôt. */
const NETS = {
  all() {
    const s = STORE._read();
    const l = s.cartes || (s.cartes = []);
    /* Les anciennes cartes se convertissent ici, une fois pour toutes, à la
       première lecture — et nulle part ailleurs : c'est le seul passage obligé. */
    let change = false;
    l.forEach(c => { if (netMigrer(c)) change = true; });
    if (change) STORE._write();
    return l;
  },
  get(id) { return this.all().find(c => c.id === id) || null; },
  save(c) {
    const l = this.all(), i = l.findIndex(x => x.id === c.id);
    c.maj = new Date().toISOString();
    if (i < 0) l.unshift(c); else l[i] = c;
    STORE._read().carteCourante = c.id;
    STORE._write();
    return c;
  },
  courante() { const s = STORE._read(); return s.carteCourante ? this.get(s.carteCourante) : null; },
  choisir(id) { STORE._read().carteCourante = id; STORE._write(); },
  remove(id) {
    const s = STORE._read();
    s.cartes = this.all().filter(c => c.id !== id);
    if (s.carteCourante === id) s.carteCourante = s.cartes[0] ? s.cartes[0].id : null;
    STORE._write();
  },
  vierge(nom) {
    const e = { id: uid(), nom: 'Niveau 1', cols: NET_COLS, lignes: NET_LIGNES, cases: {} };
    return {
      id: uid(), nom: nom || 'Forteresse sans nom', proprio: '', secu: 2,
      int: NET_INT_BASE, murFor: 0, cout: 0, notes: '',
      etages: [e], etage: e.id, maj: new Date().toISOString()
    };
  }
};

/* ---------- Règles du livre ---------- */
const NET_SECU = [
  { n: 1, t: 'Gris 1 — sécurité faible', d: "Systèmes publics, hôpitaux, petits commerces. Alarme et détection." },
  { n: 2, t: 'Gris 2 — sécurité standard', d: "Entreprises moyennes, services municipaux. ICE de base." },
  { n: 3, t: 'Gris 3 — sécurité renforcée', d: "Grandes entreprises, banques. ICE active, NetWatch alerté." },
  { n: 4, t: 'Noir — sécurité maximale', d: "Corporations majeures, militaire. Anti-personnel létal autorisé." }
];

/** Recalcule ce que le livre fait découler de la carte : INT, coût, mémoire.
    Le compte porte sur TOUS les niveaux : une CPU posée au sous-sol compte
    dans l'intelligence du système autant qu'une CPU du rez-de-chaussée. */
function netBilan(c) {
  const par = {};
  let elements = 0;
  (c.etages || []).forEach(et => Object.values(et.cases).forEach(e => {
    par[e.type] = (par[e.type] || 0) + 1; elements++;
  }));
  const cpu = par.cpu || 0, mem = par.memoire || 0;
  return {
    par, cpu, mem,
    int: NET_INT_BASE + 3 * cpu,
    ia: NET_INT_BASE + 3 * cpu >= NET_INT_IA,
    cout: cpu * 10000,
    um: mem * 10,
    memAttendue: cpu * 4,
    elements,
    niveaux: (c.etages || []).length
  };
}

/** Le système de génération rapide, pas à pas (Livre du Net, p. 85).
    Ne remplit QUE le niveau visé : les autres niveaux ne bougent pas. */
function netGenerer(c, secu, et) {
  et = et || netEtage(c);
  const COLS = et.cols, LIGNES = et.lignes;
  const d6 = () => 1 + Math.floor(Math.random() * 6);
  c.secu = secu;
  et.cases = {};
  /* La place disponible borne le nombre de CPU : chacune occupe cinq cases
     avec ses mémoires, et il faut encore de quoi passer autour. */
  const tient = Math.max(1, Math.floor((COLS - 4) * (LIGNES - 4) / 9));
  const nbCpu = Math.max(1, Math.min(tient, d6() * secu));
  c.murFor = secu + d6();

  /* On répartit les CPU dans la moitié centrale, chacune avec ses quatre mémoires. */
  const pris = {};
  const libre = (x, y) => x >= 1 && y >= 1 && x < COLS - 1 && y < LIGNES - 1 && !pris[x + ',' + y];
  const pose = (x, y, type, champs) => {
    pris[x + ',' + y] = 1;
    et.cases[x + ',' + y] = Object.assign({ type: type, nom: '', notes: '' }, champs || {});
  };
  const marge = Math.min(3, Math.floor(Math.min(COLS, LIGNES) / 4));
  let places = 0, essais = 0;
  while (places < nbCpu && essais < 600) {
    essais++;
    const x = marge + Math.floor(Math.random() * Math.max(1, COLS - 2 * marge));
    const y = marge + Math.floor(Math.random() * Math.max(1, LIGNES - 2 * marge));
    const autour = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
    if (!libre(x, y) || !autour.every(([a, b]) => libre(a, b))) continue;
    pose(x, y, 'cpu', { nom: 'CPU ' + (places + 1) });
    autour.forEach(([a, b], i) => pose(a, b, 'memoire', { nom: 'Mém. ' + (places + 1) + '.' + (i + 1), um: 10 }));
    places++;
  }
  if (!places) {   /* grille minuscule : au moins une CPU au centre */
    pose(Math.floor(COLS / 2), Math.floor(LIGNES / 2), 'cpu', { nom: 'CPU 1' });
    places = 1;
  }

  /* Le mur de données ceinture l'ensemble, avec une grille codée par face. */
  const occ = Object.keys(et.cases).map(k => k.split(',').map(Number));
  const xs = occ.map(p => p[0]), ys = occ.map(p => p[1]);
  const x0 = Math.max(0, Math.min(...xs) - 2), x1 = Math.min(COLS - 1, Math.max(...xs) + 2);
  const y0 = Math.max(0, Math.min(...ys) - 2), y1 = Math.min(LIGNES - 1, Math.max(...ys) + 2);
  const bord = [];
  for (let x = x0; x <= x1; x++) { bord.push([x, y0]); bord.push([x, y1]); }
  for (let y = y0 + 1; y < y1; y++) { bord.push([x0, y]); bord.push([x1, y]); }
  bord.forEach(([x, y]) => { if (!pris[x + ',' + y]) pose(x, y, 'mur', { for: c.murFor }); });
  const portes = [[Math.round((x0 + x1) / 2), y0], [Math.round((x0 + x1) / 2), y1],
  [x0, Math.round((y0 + y1) / 2)], [x1, Math.round((y0 + y1) / 2)]];
  portes.slice(0, 1 + Math.floor(secu / 2)).forEach(([x, y], i) => {
    et.cases[x + ',' + y] = { type: 'grille', nom: 'Grille codée ' + (i + 1), for: c.murFor, notes: '' };
  });

  /* Les programmes de défense, tirés du Livre du Net selon le niveau :
     1 alarme et détection, 2 ajoute l'anti-IC, 3 l'anti-personnel non létal,
     4 tout, y compris le létal. */
  const prog = (DB.net_programs || []);
  /* « effectuer » contient « tuer » : sans frontières de mot, la moitié du
     catalogue passait pour mortelle. */
  const létal = p => /\b(mort|morts|mortel|mortelle|létal|letal|létale|tue|tuer|tuent|fatal|fatale)\b|cardiaque|arrêt du cœur|cerveau/i
    .test((p.desc || '') + ' ' + (p.fonction || ''));
  const parClasse = cl => prog.filter(p => (p.classe || '') === cl);
  const tire = (liste, n) => {
    const l = liste.slice(), out = [];
    while (out.length < n && l.length) out.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]);
    return out;
  };
  const choisis = [].concat(
    tire(parClasse('Détection'), secu >= 3 ? 3 : 2),
    secu >= 2 ? tire(parClasse('Anti-programme'), secu - 1) : [],
    secu >= 3 ? tire(parClasse('Anti-personnel').filter(p => !létal(p)), 1) : [],
    secu >= 4 ? tire(parClasse('Anti-personnel').filter(létal), 2) : [],
    secu >= 4 ? tire(parClasse('Anti-système'), 1) : [],
    secu >= 3 ? tire(parClasse('Daemons').concat(parClasse('Démons')), 1) : []
  ).filter(Boolean);

  choisis.forEach(p => {
    let x, y, t = 0;
    do {
      x = x0 + 1 + Math.floor(Math.random() * Math.max(1, x1 - x0 - 1));
      y = y0 + 1 + Math.floor(Math.random() * Math.max(1, y1 - y0 - 1)); t++;
    } while (et.cases[x + ',' + y] && t < 300);
    if (et.cases[x + ',' + y]) return;
    const estDaemon = /daemon|démon/i.test(p.classe || '');
    et.cases[x + ',' + y] = {
      type: létal(p) ? 'mortel' : (estDaemon ? 'daemon' : 'programme'),
      nom: p.nom || 'Programme',
      for: p.force || secu + 2,
      um: p.um || 0,
      notes: (p.fonction || p.desc || '').slice(0, 150)
    };
  });

  /* Un fichier à voler, sinon à quoi bon entrer. */
  for (let t = 0; t < 400; t++) {
    const fx = x0 + 1 + Math.floor(Math.random() * Math.max(1, x1 - x0 - 1));
    const fy = y0 + 1 + Math.floor(Math.random() * Math.max(1, y1 - y0 - 1));
    if (!et.cases[fx + ',' + fy]) {
      et.cases[fx + ',' + fy] = { type: 'fichier', nom: 'Fichier maître', um: 2 + secu * 2, notes: '', for: 0 };
      break;
    }
  }
  const b = netBilan(c);
  c.int = b.int; c.cout = b.cout;
  return { nbCpu: places, murFor: c.murFor, programmes: choisis.length };
}

/* ---------- Vue ----------
   outil   : ce que pose le pinceau, ou 'gomme', ou 'main' (déplacer)
   forme   : 'libre' on peint case par case en glissant ; 'cadre' trace le
             pourtour d'un rectangle ; 'plein' le remplit
   sel     : la case dont on montre la fiche */
const NETE = { outil: 'cpu', forme: 'libre', sel: null, joueur: false };

/* ---------- Annuler / rétablir ----------
   On garde des photographies complètes des niveaux. Une forteresse pèse
   quelques dizaines de kilo-octets : à trente photographies, c'est sans
   commune mesure avec le confort que ça donne quand un glissé de travers
   vient d'effacer douze cases. */
const NETH = {
  MAX: 30,
  carte: null, pile: [], pos: -1,

  _photo(c) { return JSON.stringify({ etages: c.etages, etage: c.etage }); },

  /** Repart de zéro quand on change de carte. */
  caler(c) {
    if (this.carte === c.id) return;
    this.carte = c.id; this.pile = [this._photo(c)]; this.pos = 0;
  },
  /** À appeler AVANT de modifier quoi que ce soit. */
  avant(c) {
    this.caler(c);
    const p = this._photo(c);
    if (this.pile[this.pos] === p) return;
    this.pile = this.pile.slice(0, this.pos + 1);
    this.pile.push(p);
    if (this.pile.length > this.MAX) this.pile.shift();
    this.pos = this.pile.length - 1;
  },
  /** À appeler APRÈS, pour que la dernière photographie soit l'état courant. */
  apres(c) {
    this.caler(c);
    const p = this._photo(c);
    if (this.pile[this.pos] === p) return;
    this.pile = this.pile.slice(0, this.pos + 1);
    this.pile.push(p);
    if (this.pile.length > this.MAX) this.pile.shift();
    this.pos = this.pile.length - 1;
  },
  peutAnnuler() { return this.pos > 0; },
  peutRetablir() { return this.pos >= 0 && this.pos < this.pile.length - 1; },
  _poser(c, i) {
    const o = JSON.parse(this.pile[i]);
    c.etages = o.etages; c.etage = o.etage;
    this.pos = i;
    netMigrer(c);
    return c;
  },
  annuler(c) { return this.peutAnnuler() ? this._poser(c, this.pos - 1) : null; },
  retablir(c) { return this.peutRetablir() ? this._poser(c, this.pos + 1) : null; }
};

/** Dessine la grille d'un niveau.
    @param vivante  objet { clic, peindre } ; absent, la grille est inerte
                    (c'est la forme qu'on imprime pour les niveaux non affichés). */
function netGrille(c, et, vivante) {
  const grille = h('div.net-grille' + (vivante ? '.net-vive' : ''));
  const tete = h('div.net-ligne.net-tete', h('div.net-coin'));
  for (let x = 0; x < et.cols; x++) tete.appendChild(h('div.net-col', colLettre(x)));
  grille.appendChild(tete);
  for (let y = 0; y < et.lignes; y++) {
    const ligne = h('div.net-ligne', h('div.net-num', String(y + 1)));
    for (let x = 0; x < et.cols; x++) {
      const cle = x + ',' + y, e = et.cases[cle];
      const t = e ? netType(e.type) : null;
      const classes = '.net-c' + (e ? '.plein' : '') + (t && t.cl ? '.' + t.cl : '')
        + (vivante && NETE.sel === cle ? '.sel' : '');
      const cel = vivante
        ? h('button' + classes, {
          dataset: { cle: cle },
          title: e ? (e.nom || t.t) : colLettre(x) + (y + 1)
        }, e ? h('i.nf', t.g) : null)
        : h('div' + classes, e ? h('i.nf', t.g) : null);
      ligne.appendChild(cel);
    }
    grille.appendChild(ligne);
  }
  if (vivante) netPinceau(grille, c, et, vivante);
  return grille;
}

/** Remet une case à jour dans le DOM sans tout redessiner : pendant qu'on
    glisse, reconstruire la grille ferait perdre le pointeur. */
function netRafraichirCase(grille, et, cle) {
  const cel = grille.querySelector('.net-c[data-cle="' + cle + '"]');
  if (!cel) return;
  const e = et.cases[cle], t = e ? netType(e.type) : null;
  const [x, y] = cle.split(',').map(Number);
  cel.className = 'net-c' + (e ? ' plein' : '') + (t && t.cl ? ' ' + t.cl : '')
    + (NETE.sel === cle ? ' sel' : '');
  clear(cel);
  if (e) cel.appendChild(h('i.nf', t.g));
  cel.title = e ? (e.nom || t.t) : colLettre(x) + (y + 1);
}

/** Les cases du pourtour (ou de l'intérieur) du rectangle a → b. */
function netRectangle(a, b, plein) {
  const [ax, ay] = a.split(',').map(Number), [bx, by] = b.split(',').map(Number);
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx);
  const y0 = Math.min(ay, by), y1 = Math.max(ay, by);
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (plein || x === x0 || x === x1 || y === y0 || y === y1) out.push(x + ',' + y);
  }
  return out;
}

/** Le pinceau : maintenir et glisser pose (ou efface) une suite de cases,
    au lieu de cliquer vingt fois pour ceinturer une forteresse.
    Un clic sans déplacement garde son ancien sens : il ouvre la fiche. */
function netPinceau(grille, c, et, vivante) {
  let actif = null;   // { depart, bouge, mode }

  const caseSous = ev => {
    const el = document.elementFromPoint(ev.clientX, ev.clientY);
    const cel = el && el.closest ? el.closest('.net-c[data-cle]') : null;
    return cel && grille.contains(cel) ? cel.dataset.cle : null;
  };
  const apercu = cles => {
    grille.querySelectorAll('.net-c.apercu').forEach(x => x.classList.remove('apercu'));
    (cles || []).forEach(k => {
      const el = grille.querySelector('.net-c[data-cle="' + k + '"]');
      if (el) el.classList.add('apercu');
    });
  };

  grille.addEventListener('pointerdown', ev => {
    if (ev.button !== undefined && ev.button !== 0) return;
    const cle = caseSous(ev);
    if (cle === null) return;
    /* Le tactile capture le pointeur sur la case de départ : sans ça, aucune
       autre case ne verrait passer le doigt. */
    if (ev.target.releasePointerCapture && ev.target.hasPointerCapture
      && ev.target.hasPointerCapture(ev.pointerId)) {
      try { ev.target.releasePointerCapture(ev.pointerId); } catch (e) { }
    }
    actif = { depart: cle, bouge: false, mode: NETE.outil };
    if (NETE.outil === 'main') actif.pris = et.cases[cle] ? cle : null;
  });

  grille.addEventListener('pointermove', ev => {
    if (!actif) return;
    const cle = caseSous(ev);
    if (cle === null || cle === actif.depart && !actif.bouge) return;
    if (cle === actif.dernier) return;
    actif.dernier = cle;
    if (!actif.bouge) { actif.bouge = true; ev.preventDefault(); }

    if (NETE.outil === 'main') { apercu(actif.pris ? [cle] : []); return; }
    if (NETE.forme !== 'libre') { apercu(netRectangle(actif.depart, cle, NETE.forme === 'plein')); return; }
    /* Tracé libre : on peint au fil du doigt, DOM seulement, et on
       n'enregistre qu'au relâchement. */
    if (!actif.commence) { actif.commence = 1; NETH.avant(c); vivante.poser(actif.depart); netRafraichirCase(grille, et, actif.depart); }
    vivante.poser(cle);
    netRafraichirCase(grille, et, cle);
  });

  const finir = ev => {
    if (!actif) return;
    const a = actif; actif = null;
    apercu([]);
    if (!a.bouge) { vivante.clic(a.depart); return; }          // simple clic : la fiche
    const cle = (ev && caseSous(ev)) || a.dernier || a.depart;
    if (NETE.outil === 'main') {
      if (a.pris && cle !== a.pris) vivante.deplacer(a.pris, cle);
      else vivante.redessiner();
      return;
    }
    if (NETE.forme !== 'libre') {
      NETH.avant(c);
      netRectangle(a.depart, cle, NETE.forme === 'plein').forEach(k => vivante.poser(k));
    }
    vivante.terminer();
  };
  grille.addEventListener('pointerup', finir);
  grille.addEventListener('pointercancel', () => { actif = null; apercu([]); });
  /* Relâcher hors de la grille ne doit pas laisser le pinceau collé. */
  grille.addEventListener('pointerleave', ev => { if (actif && actif.bouge) finir(ev); });
}

/** Le cadre imprimable d'un niveau : le bandeau de titre, puis la grille.
    La taille des cases à l'impression se calcule ici : avec quarante colonnes,
    les 8,4 mm du livre déborderaient de la feuille. */
function netPlan(c, et, grille, bilan) {
  const plan = h('div.net-plan',
    h('div.net-titre',
      h('b', c.nom || 'Forteresse sans nom'),
      h('span', (c.proprio ? c.proprio + ' · ' : '')
        + ((c.etages.length > 1) ? et.nom : '')),
      h('span.mj', 'Sécurité ' + c.secu + ' · INT ' + bilan.int
        + ' · Mur FOR ' + (c.murFor || '—'))),
    grille);
  const mm = Math.min(8.4, 175 / et.cols, 235 / et.lignes);
  plan.style.setProperty('--net-case', mm.toFixed(2) + 'mm');
  return plan;
}

/** Imprime la carte.
    @param tous    tous les niveaux au lieu du seul niveau affiché
    @param joueur  sans les FOR, les notes ni les chiffres du système : la
                   copie qu'on pose sur la table devant les joueurs. */
function netImprimer(c, bilan, opts) {
  opts = opts || {};
  const et = netEtage(c);
  const autres = opts.tous ? c.etages.filter(x => x.id !== et.id) : [];
  const bac = autres.length ? h('div.net-tout') : null;
  if (bac) {
    autres.forEach(x => {
      bac.appendChild(netPlan(c, x, netGrille(c, x), bilan));
      bac.appendChild(netLegende(c, x));
    });
    document.body.appendChild(bac);
  }
  if (opts.joueur) document.body.classList.add('net-joueur');
  const nettoyer = () => {
    if (bac) bac.remove();
    document.body.classList.remove('net-joueur');
    window.removeEventListener('afterprint', nettoyer);
  };
  window.addEventListener('afterprint', nettoyer);
  setTimeout(() => { window.print(); setTimeout(nettoyer, 2000); }, 60);
}

/** Un élément neuf, avec les seuls champs que son type connaît. */
function netNeuf(type) {
  const e = { type: type, nom: '', notes: '' };
  (netType(type).champs || []).forEach(f => {
    e[f.k] = f.d !== undefined ? f.d : (f.f === 'nombre' ? 0 : '');
  });
  return e;
}

/** Les valeurs enregistrées sur un élément qui ne veulent plus rien dire pour
    son type — une FOR restée sur un terminal après un changement de type.
    On ne les efface pas en douce : on les montre et on propose de les retirer. */
function netOrphelins(e) {
  const connues = netCles(e.type).concat(['type']);
  return Object.keys(e).filter(k => connues.indexOf(k) < 0
    && e[k] !== '' && e[k] !== 0 && e[k] !== null && e[k] !== undefined);
}

/** La liste des programmes du livre, pour en piocher un sur un ICE. */
function netChoisirProgramme(e, apres) {
  const prog = (DB.net_programs || []);
  if (!prog.length) { toast('Les programmes du livre ne sont pas chargés.', 'no'); return; }
  const liste = h('div.rz-comp.net-prog');
  const recherche = h('input', { type: 'search', placeholder: 'Chercher un programme…', style: { width: '100%', marginBottom: '10px' } });
  let m;

  const remplir = () => {
    clear(liste);
    const f = noAcc(recherche.value || '');
    let vus = 0;
    prog.forEach(p => {
      if (f && noAcc((p.nom || '') + ' ' + (p.classe || '') + ' ' + (p.fonction || '')).indexOf(f) < 0) return;
      if (++vus > 120) return;
      liste.appendChild(h('div.rz-l.tb-clic', {
        onclick: () => {
          e.nom = p.nom || e.nom;
          if ('for' in e) e.for = p.force || 0;
          if ('um' in e) e.um = p.um || 0;
          if ('classe' in e) e.classe = p.classe || '';
          const d = (p.fonction || p.desc || '').trim();
          e.notes = d ? d : e.notes;
          if (m) m.close();
          apres();
        }
      },
        h('span.n', p.nom || '—'),
        h('span.chip', p.classe || '—'),
        h('i', 'FOR ' + (p.force || '—') + ' · ' + (p.um || '—') + ' UM')));
    });
    if (!vus) liste.appendChild(h('p.muted', { style: { margin: 0 } }, 'Rien ne correspond.'));
    else if (vus > 120) liste.appendChild(h('p.muted', { style: { margin: '6px 0 0' } },
      'Les 120 premiers seulement — affine la recherche.'));
  };
  recherche.addEventListener('input', remplir);
  remplir();

  m = modal({
    wide: true, title: 'Programmes du livre (' + prog.length + ')',
    body: h('div', recherche, liste),
    actions: [{ label: 'Annuler' }]
  });
  setTimeout(() => recherche.focus(), 50);
}

/** La fiche d'un élément : seulement ce que son type sait porter. */
function netFiche(c, et, maj, redessine) {
  const box = h('div.panel.net-detail');
  const cle = NETE.sel, e = cle ? et.cases[cle] : null;

  if (!e) {
    box.appendChild(h('p.muted', { style: { margin: 0 } },
      NETE.outil === 'gomme'
        ? "Touche une case pour la vider. Maintiens et glisse pour en effacer plusieurs d’un geste."
        : NETE.outil === 'main'
          ? "Attrape un élément posé et glisse-le sur une case libre pour le déplacer avec son nom et ses notes."
          : "Choisis un symbole dans la palette, puis touche une case pour le poser. "
          + "Maintiens et glisse pour en poser plusieurs ; en mode « Cadre », glisse d’un coin à "
          + "l’autre pour tracer un pourtour. Touche un élément déjà posé pour le décrire."));
    return box;
  }

  const t = netType(e.type);
  const [x, y] = cle.split(',').map(Number);
  const ecrire = () => { maj(); NETH.apres(c); };

  box.appendChild(h('div.panel-h', h('h3', t.t + ' — ' + colLettre(x) + (y + 1)),
    h('div.sp'),
    t.livre ? h('button.btn.g.sm', {
      onclick: () => netChoisirProgramme(e, () => { maj(); NETH.apres(c); redessine(); })
    }, 'Choisir dans le livre') : null,
    h('button.btn.d.sm', {
      onclick: () => { NETH.avant(c); delete et.cases[cle]; NETE.sel = null; maj(); NETH.apres(c); redessine(); }
    }, 'Retirer')));
  box.appendChild(h('p.muted', { style: { marginTop: 0 } }, t.aide));

  /* Le nom et le type, communs à tout ; puis les champs du type, et rien d'autre. */
  const grille = h('div.net-form');
  grille.appendChild(h('label.net-ch', h('span', 'Nom'),
    h('input', { type: 'text', value: e.nom || '', oninput: ev => { e.nom = ev.target.value; ecrire(); } })));
  grille.appendChild(h('label.net-ch', h('span', 'Type'),
    h('select', {
      onchange: ev => {
        NETH.avant(c);
        const neuf = netNeuf(ev.target.value);
        /* On garde le nom, les notes, et les valeurs que le nouveau type
           connaît aussi : changer un programme en daemon ne doit pas effacer
           sa FOR. Le reste est signalé plus bas, pas supprimé. */
        neuf.nom = e.nom; neuf.notes = e.notes;
        Object.keys(e).forEach(k => {
          if (k !== 'type' && k in neuf && e[k] !== '' && e[k] !== 0) neuf[k] = e[k];
          else if (k !== 'type' && !(k in neuf)) neuf[k] = e[k];
        });
        et.cases[cle] = neuf;
        maj(); NETH.apres(c); redessine();
      }
    }, ...NET_PAL.map(p => h('option', { value: p.id, selected: p.id === e.type ? 'selected' : null }, p.t)))));

  (t.champs || []).forEach(f => {
    if (f.f === 'niveau') {
      const autres = c.etages.filter(z => z.id !== et.id);
      if (!autres.length) {
        grille.appendChild(h('label.net-ch', h('span', f.t),
          h('p.muted', { style: { margin: '4px 0 0', fontSize: '13px' } },
            'Cette forteresse n’a qu’un niveau. Ajoute-en un pour y mener.')));
        return;
      }
      grille.appendChild(h('label.net-ch', h('span', f.t),
        h('select', { onchange: ev => { e[f.k] = ev.target.value || ''; ecrire(); } },
          h('option', { value: '', selected: !e[f.k] ? 'selected' : null }, '— non précisé —'),
          ...autres.map(z => h('option', { value: z.id, selected: z.id === e[f.k] ? 'selected' : null }, z.nom)))));
      grille.appendChild(h('label.net-ch', h('span', ' '),
        h('button.btn.g', {
          disabled: e[f.k] ? null : '',
          onclick: () => { if (!e[f.k]) return; c.etage = e[f.k]; NETE.sel = null; NETS.save(c); redessine(); }
        }, 'Y aller')));
      return;
    }
    if (f.f === 'choix') {
      grille.appendChild(h('label.net-ch', h('span', f.t),
        h('select', { onchange: ev => { e[f.k] = ev.target.value; ecrire(); } },
          ...f.opt.map(o => h('option', { value: o, selected: (e[f.k] || '') === o ? 'selected' : null },
            o || '— non précisé —')))));
      return;
    }
    if (f.f === 'zone') {
      const z = h('textarea', { rows: 3, oninput: ev => { e[f.k] = ev.target.value; ecrire(); } });
      z.value = e[f.k] || '';
      grille.appendChild(h('label.net-ch.net-large', h('span', f.t), z));
      return;
    }
    grille.appendChild(h('label.net-ch', h('span', f.t),
      h('input', f.f === 'nombre'
        ? { type: 'number', min: 0, value: e[f.k] || 0, oninput: ev => { e[f.k] = +ev.target.value || 0; ecrire(); } }
        : { type: 'text', value: e[f.k] || '', oninput: ev => { e[f.k] = ev.target.value; ecrire(); } })));
  });
  box.appendChild(grille);

  const notes = h('textarea', { rows: 3, oninput: ev => { e.notes = ev.target.value; ecrire(); } });
  notes.value = e.notes || '';
  box.appendChild(h('label.net-ch', { style: { marginTop: '8px' } }, h('span', 'Notes'), notes));

  /* Ce qui traîne d'un ancien type. */
  const orph = netOrphelins(e);
  if (orph.length) {
    box.appendChild(h('div.row.wrap.net-orph', { style: { marginTop: '10px' } },
      h('span.tag', 'Sans emploi ici'),
      ...orph.map(k => h('span.chip', k + ' : ' + e[k])),
      h('div.sp'),
      h('button.btn.g.xs', {
        onclick: () => { NETH.avant(c); orph.forEach(k => delete e[k]); maj(); NETH.apres(c); redessine(); }
      }, 'Retirer ces valeurs')));
  }
  return box;
}

/* ---------- Les contrôles du livre ----------
   Jamais bloquants : on signale, on n'empêche rien. */

/** Les quatre voisines orthogonales d'une case. */
const netAutour = cle => {
  const [x, y] = cle.split(',').map(Number);
  return [(x - 1) + ',' + y, (x + 1) + ',' + y, x + ',' + (y - 1), x + ',' + (y + 1)];
};

function netControles(c, et) {
  const ennuis = [];
  const nom = cle => { const [x, y] = cle.split(',').map(Number); return colLettre(x) + (y + 1); };

  /* « Quatre mémoires adjacentes » par CPU (Livre du Net). */
  const cpuSeules = [], memOrphelines = [];
  Object.entries(et.cases).forEach(([cle, e]) => {
    if (e.type === 'cpu') {
      const n = netAutour(cle).filter(k => et.cases[k] && et.cases[k].type === 'memoire').length;
      if (n < 4) cpuSeules.push(nom(cle) + ' (' + n + '/4)');
    }
    if (e.type === 'memoire') {
      if (!netAutour(cle).some(k => et.cases[k] && et.cases[k].type === 'cpu')) memOrphelines.push(nom(cle));
    }
  });
  if (cpuSeules.length) ennuis.push({
    t: 'CPU sans ses quatre mémoires',
    d: cpuSeules.slice(0, 12).join(', ') + (cpuSeules.length > 12 ? '…' : '')
  });
  if (memOrphelines.length) ennuis.push({
    t: 'Mémoires sans CPU voisine',
    d: memOrphelines.slice(0, 12).join(', ') + (memOrphelines.length > 12 ? '…' : '')
  });

  /* Le mur ferme-t-il ? On entre par les bords et on se promène : tout ce
     qu'on atteint sans traverser un mur ou une grille est à découvert. */
  const dur = k => { const e = et.cases[k]; return e && (e.type === 'mur' || e.type === 'grille'); };
  const dedans = ['cpu', 'memoire', 'fichier', 'programme', 'mortel', 'daemon', 'bdd', 'serveur'];
  const vus = {}, file = [];
  for (let x = 0; x < et.cols; x++) { file.push(x + ',0'); file.push(x + ',' + (et.lignes - 1)); }
  for (let y = 0; y < et.lignes; y++) { file.push('0,' + y); file.push((et.cols - 1) + ',' + y); }
  const expose = [];
  while (file.length) {
    const k = file.pop();
    if (vus[k]) continue;
    const [x, y] = k.split(',').map(Number);
    if (x < 0 || y < 0 || x >= et.cols || y >= et.lignes) continue;
    vus[k] = 1;
    if (dur(k)) continue;
    const e = et.cases[k];
    if (e && dedans.indexOf(e.type) >= 0) expose.push(nom(k));
    netAutour(k).forEach(v => { if (!vus[v]) file.push(v); });
  }
  const murs = Object.values(et.cases).filter(e => e.type === 'mur').length;
  if (murs && expose.length) ennuis.push({
    t: 'Le mur de données ne ferme pas',
    d: 'On atteint depuis l’extérieur, sans percer : '
      + expose.slice(0, 10).join(', ') + (expose.length > 10 ? '…' : '')
  });

  /* L'anti-personnel létal : niveau 4 seulement, en principe. */
  const mortels = Object.keys(et.cases).filter(k => et.cases[k].type === 'mortel');
  if (mortels.length && c.secu < 4) ennuis.push({
    t: 'Programme mortel sous le niveau 4',
    d: 'Le livre réserve l’anti-personnel létal à la sécurité 4. Ici : '
      + mortels.map(nom).slice(0, 10).join(', ')
  });

  return ennuis;
}

function netPanneauControles(c, et) {
  const ennuis = netControles(c, et);
  if (!ennuis.length) return null;
  const box = h('div.panel.no-print.net-ctrl', { style: { marginTop: '12px' } },
    h('div.panel-h', h('h3', 'À vérifier'), h('div.sp'),
      h('span.chip', ennuis.length + (ennuis.length > 1 ? ' remarques' : ' remarque'))));
  box.appendChild(h('p.muted', { style: { marginTop: 0 } },
    'Ce que le livre attend et qui manque ici. Rien n’est bloqué : une forteresse '
    + 'peut très bien être irrégulière si c’est voulu.'));
  const l = h('div.rz-comp');
  ennuis.forEach(x => l.appendChild(h('div.rz-l', h('span.n', x.t), h('i', x.d))));
  box.appendChild(l);
  return box;
}

VIEWS.net = function () {
  const wrap = h('div.view-inner');
  let c = NETS.courante();
  if (!c) { c = NETS.save(NETS.vierge('Forteresse sans nom')); }

  const redessine = () => route();
  const maj = () => { const b = netBilan(c); c.int = b.int; c.cout = b.cout; NETS.save(c); };
  const et = netEtage(c);

  /* --- Barre du haut : la carte choisie, les actions --- */
  const cartes = NETS.all();
  const barre = h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h',
      h('h3', 'Carte du Net'),
      h('div.sp'),
      cartes.length > 1 ? h('select', {
        onchange: e => { NETS.choisir(e.target.value); redessine(); }
      }, ...cartes.map(x => h('option', { value: x.id, selected: x.id === c.id ? 'selected' : null },
        x.nom || 'Sans nom'))) : null,
      h('button.btn.p.sm', { onclick: () => { NETS.save(NETS.vierge('Nouvelle forteresse')); redessine(); } }, 'Nouvelle'),
      h('button.btn.g.sm', {
        title: 'Le niveau affiché' + (NETE.joueur ? ', sans tes notes ni les FOR' : ''),
        onclick: () => netImprimer(c, netBilan(c), { joueur: NETE.joueur })
      }, 'Imprimer'),
      c.etages.length > 1 ? h('button.btn.g.sm', {
        title: 'Une page par niveau, légende comprise',
        onclick: () => netImprimer(c, netBilan(c), { tous: true, joueur: NETE.joueur })
      }, 'Imprimer tout') : null,
      h('button.btn.g.sm' + (NETE.joueur ? '.on' : ''), {
        title: 'Quand c’est allumé, les impressions sortent sans les FOR, '
          + 'tes notes ni les chiffres du système : la copie pour les joueurs.',
        onclick: () => { NETE.joueur = !NETE.joueur; redessine(); }
      }, NETE.joueur ? '👤 Version joueur' : 'Version joueur'),
      h('button.btn.g.sm', { onclick: () => netExport(c) }, 'Exporter'),
      h('button.btn.g.sm', { onclick: () => netImport() }, 'Importer'),
      cartes.length > 1 ? h('button.btn.d.sm', {
        onclick: () => confirmer('Supprimer', `Supprimer « ${c.nom} » ?`,
          () => { NETS.remove(c.id); redessine(); })
      }, 'Supprimer') : null));

  /* --- L'en-tête du système --- */
  const champ = (lib, val, onin, attrs) => h('label.net-ch', h('span', lib),
    h('input', Object.assign({ value: val, oninput: e => { onin(e.target.value); } }, attrs || {})));
  const bilan = netBilan(c);
  const entete = h('div.panel', { style: { marginBottom: '12px' } },
    h('div.net-form',
      champ('Nom du système', c.nom, v => { c.nom = v; maj(); majTitre(); }),
      champ('Propriétaire', c.proprio, v => { c.proprio = v; maj(); }),
      h('label.net-ch', h('span', 'Niveau de sécurité'),
        h('select', { onchange: e => { c.secu = +e.target.value; maj(); redessine(); } },
          ...NET_SECU.map(s => h('option', { value: s.n, selected: s.n === c.secu ? 'selected' : null },
            s.t)))),
      champ('FOR du mur de données', c.murFor, v => { c.murFor = +v || 0; maj(); }, { type: 'number', min: 0 })),
    h('p.muted', { style: { margin: '8px 0 0' } }, (NET_SECU.find(s => s.n === c.secu) || {}).d));

  /* --- Le bilan, calculé --- */
  const chiffres = h('div.rz-grid.mj',
    tuile('CPU', bilan.cpu), tuile('INT', bilan.int, bilan.ia ? 'Intelligence artificielle' : null),
    tuile('Mémoires', bilan.mem + ' / ' + bilan.memAttendue), tuile('Capacité', bilan.um + ' UM'),
    tuile('Mur', c.murFor || '—', 'FOR'), tuile('Coût', eb(bilan.cout)));

  /* --- La palette --- */
  const pal = h('div.net-pal');
  NET_PAL.forEach(p => pal.appendChild(h('button.net-o' + (NETE.outil === p.id ? '.on' : ''), {
    title: p.t + ' — ' + p.aide,
    onclick: () => { NETE.outil = p.id; NETE.sel = null; redessine(); }
  }, h('i.nf' + (p.cl ? '.' + p.cl : ''), p.g), h('span', p.t))));
  pal.appendChild(h('button.net-o' + (NETE.outil === 'gomme' ? '.on' : '') + '.gomme', {
    title: 'Vider des cases. Maintiens et glisse pour en effacer plusieurs.',
    onclick: () => { NETE.outil = 'gomme'; NETE.sel = null; redessine(); }
  }, h('i', '✕'), h('span', 'Effacer')));
  pal.appendChild(h('button.net-o' + (NETE.outil === 'main' ? '.on' : '') + '.net-main', {
    title: 'Attraper un élément et le reposer ailleurs, avec son nom et ses notes.',
    onclick: () => { NETE.outil = 'main'; NETE.sel = null; redessine(); }
  }, h('i', '✥'), h('span', 'Déplacer')));

  /* --- Comment on trace, et de quoi revenir en arrière --- */
  const FORMES = [
    { id: 'libre', t: 'Libre', aide: 'Glisse pour peindre case par case.' },
    { id: 'cadre', t: 'Cadre', aide: 'Glisse d’un coin à l’autre : seul le pourtour se pose. De quoi ceinturer une forteresse d’un geste.' },
    { id: 'plein', t: 'Rempli', aide: 'Glisse d’un coin à l’autre : tout le rectangle se remplit.' }
  ];
  const tracer = h('div.row.wrap.net-tracer.no-print',
    h('span.tag', 'Tracé'),
    ...FORMES.map(f => h('button.btn.g.xs' + (NETE.forme === f.id ? '.on' : ''), {
      title: f.aide,
      onclick: () => { NETE.forme = f.id; redessine(); }
    }, f.t)),
    h('div.sp'),
    h('button.btn.g.xs', {
      disabled: NETH.peutAnnuler() ? null : '',
      title: 'Ctrl+Z',
      onclick: () => { if (NETH.annuler(c)) { NETE.sel = null; NETS.save(c); maj(); redessine(); } }
    }, '↶ Annuler'),
    h('button.btn.g.xs', {
      disabled: NETH.peutRetablir() ? null : '',
      title: 'Ctrl+Y',
      onclick: () => { if (NETH.retablir(c)) { NETE.sel = null; NETS.save(c); maj(); redessine(); } }
    }, '↷ Rétablir'));

  /* --- La grille du niveau affiché --- */
  NETH.caler(c);
  const grille = netGrille(c, et, {
    /* Un clic simple : la fiche de l'élément, ou on en pose un. */
    clic: cle => {
      const e = et.cases[cle];
      if (NETE.outil === 'gomme') { if (!e) return; NETH.avant(c); delete et.cases[cle]; NETE.sel = null; }
      else if (NETE.outil === 'main') { NETE.sel = e ? cle : null; }
      else if (e && NETE.sel !== cle) { NETE.sel = cle; }
      else if (e && NETE.sel === cle) { NETE.sel = null; }
      else { NETH.avant(c); et.cases[cle] = netNeuf(NETE.outil); NETE.sel = cle; }
      maj(); NETH.apres(c); redessine();
    },
    /* Pendant un glissé : on écrit dans les données, le DOM suit case par case. */
    poser: cle => {
      if (NETE.outil === 'gomme') delete et.cases[cle];
      else if (!et.cases[cle]) et.cases[cle] = netNeuf(NETE.outil);
      else et.cases[cle].type = NETE.outil;
    },
    deplacer: (de, vers) => {
      NETH.avant(c);
      const e = et.cases[de];
      if (et.cases[vers]) { toast('La case d’arrivée est déjà prise.', 'no'); redessine(); return; }
      delete et.cases[de]; et.cases[vers] = e;
      NETE.sel = vers; maj(); NETH.apres(c); redessine();
    },
    terminer: () => { NETE.sel = null; maj(); NETH.apres(c); redessine(); },
    redessiner: () => redessine()
  });

  /* --- Les onglets des niveaux, rangés comme les feuilles d'un tableur --- */
  const onglets = h('div.net-ets.no-print');
  c.etages.forEach(x => onglets.appendChild(
    h('button.net-et' + (x.id === et.id ? '.on' : ''), {
      title: x.nom + ' — ' + x.cols + ' × ' + x.lignes + ', '
        + Object.keys(x.cases).length + ' élément(s)',
      onclick: () => {
        if (x.id === et.id) return;
        c.etage = x.id; NETE.sel = null; NETS.save(c); redessine();
      }
    }, h('span.t', x.nom), h('span.n', String(Object.keys(x.cases).length)))));
  onglets.appendChild(h('button.net-et.net-plus', {
    title: 'Ajouter un niveau',
    onclick: () => {
      const n = netEtageVierge(c);
      c.etages.push(n); c.etage = n.id; NETE.sel = null;
      maj(); redessine();
    }
  }, '+'));

  /* --- Le niveau affiché : son nom, sa taille, et quoi en faire --- */
  const titreOnglet = onglets.querySelector('.net-et.on .t');
  const dimC = h('input', { type: 'number', min: NET_MIN, max: NET_COLS_MAX, value: et.cols });
  const dimL = h('input', { type: 'number', min: NET_MIN, max: NET_LIGNES_MAX, value: et.lignes });
  const redimensionner = () => {
    const cols = netBorne(dimC.value, NET_COLS_MAX), lignes = netBorne(dimL.value, NET_LIGNES_MAX);
    if (cols === et.cols && lignes === et.lignes) { dimC.value = cols; dimL.value = lignes; return; }
    const poser = () => {
      netHorsCadre(et, cols, lignes).forEach(k => delete et.cases[k]);
      et.cols = cols; et.lignes = lignes; NETE.sel = null; maj(); redessine();
    };
    const perdus = netHorsCadre(et, cols, lignes);
    if (perdus.length) confirmer('Rétrécir le niveau',
      perdus.length + ' élément(s) se trouvent hors du nouveau cadre et seront supprimés. Continuer ?',
      poser);
    else poser();
  };

  const niveaux = h('div.panel.no-print', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', 'Les niveaux'), h('div.sp'),
      h('span.chip', et.nom),
      h('span.chip', et.cols + ' × ' + et.lignes),
      h('span.chip', Object.keys(et.cases).length + ' élément(s)')),
    h('div.net-form',
      champ('Nom du niveau', et.nom, v => {
        et.nom = v; maj();
        if (titreOnglet) titreOnglet.textContent = v || 'Sans nom';
      }),
      h('label.net-ch', h('span', 'Colonnes (' + NET_MIN + ' à ' + NET_COLS_MAX + ')'), dimC),
      h('label.net-ch', h('span', 'Lignes (' + NET_MIN + ' à ' + NET_LIGNES_MAX + ')'), dimL),
      h('label.net-ch', h('span', ' '),
        h('button.btn.p', { onclick: redimensionner }, 'Appliquer la taille'))),
    h('div.row.wrap', { style: { marginTop: '12px' } },
      h('button.btn.g.sm', {
        onclick: () => {
          const copie = {
            id: uid(), nom: et.nom + ' (copie)', cols: et.cols, lignes: et.lignes,
            cases: JSON.parse(JSON.stringify(et.cases))
          };
          c.etages.splice(c.etages.indexOf(et) + 1, 0, copie);
          c.etage = copie.id; NETE.sel = null; maj(); redessine();
        }
      }, 'Dupliquer ce niveau'),
      h('div.sp'),
      c.etages.length > 1 ? h('button.btn.d.sm', {
        onclick: () => confirmer('Supprimer le niveau',
          'Supprimer « ' + et.nom +' » et ses ' + Object.keys(et.cases).length
          + ' élément(s) ? Les autres niveaux ne bougent pas.',
          () => {
            c.etages = c.etages.filter(x => x.id !== et.id);
            c.etage = c.etages[0].id; NETE.sel = null; maj(); redessine();
          })
      }, 'Supprimer ce niveau') : null));

  /* --- La fiche de la case choisie, taillée pour SON type --- */
  const detail = netFiche(c, et, maj, redessine);

  /* --- La légende, montée depuis le niveau affiché --- */
  const leg = netLegende(c, et);

  wrap.appendChild(h('div.no-print', barre));
  wrap.appendChild(h('div.no-print', entete));
  wrap.appendChild(h('div.panel.no-print', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', 'Génération rapide')),
    h('p.muted', { style: { marginTop: 0 } },
      "Le système du livre : 1D6 × sécurité pour les CPU, quatre mémoires chacune, "
      + "mur de données à sécurité + 1D6, programmes choisis selon le niveau de sécurité. "
      + "Ne remplit que le niveau affiché ; les autres ne bougent pas."),
    h('div.row.wrap', ...NET_SECU.map(s => h('button.btn.g.sm', {
      onclick: () => confirmer('Générer', `Remplacer « ${et.nom} » par une forteresse de sécurité ${s.n} ?`, () => {
        NETH.avant(c);
        const r = netGenerer(c, s.n, et);
        NETS.save(c); NETE.sel = null; NETH.apres(c);
            toast(`${r.nbCpu} CPU, mur de FOR ${r.murFor}, ${r.programmes} programme(s).`, 'ok');
        redessine();
      })
    }, 'Sécurité ' + s.n)))));
  wrap.appendChild(h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', 'Le système'), h('div.sp'),
      c.etages.length > 1 ? h('span.chip', c.etages.length + ' niveaux') : null),
    chiffres));
  wrap.appendChild(h('div.no-print', pal));
  wrap.appendChild(tracer);
  const plan = netPlan(c, et, grille, bilan);
  plan.appendChild(onglets);
  wrap.appendChild(plan);
  wrap.appendChild(niveaux);
  wrap.appendChild(h('div.no-print', detail));
  const ctrl = netPanneauControles(c, et);
  if (ctrl) wrap.appendChild(ctrl);
  wrap.appendChild(leg);

  /* Ctrl+Z et Ctrl+Y, tant que la carte est à l'écran. */
  netRaccourcis(c, maj, redessine);
  return wrap;
};

/** Les raccourcis clavier de la carte. Un seul écouteur, posé sur le document
    et remplacé à chaque rendu : sans ça, ils s'empileraient à chaque redessin. */
let NET_TOUCHES = null;
function netRaccourcis(c, maj, redessine) {
  if (NET_TOUCHES) document.removeEventListener('keydown', NET_TOUCHES);
  NET_TOUCHES = ev => {
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
    const dans = ev.target && ev.target.tagName;
    if (dans === 'INPUT' || dans === 'TEXTAREA' || dans === 'SELECT') return;
    const k = (ev.key || '').toLowerCase();
    if (k === 'z' && !ev.shiftKey) {
      if (!NETH.annuler(c)) return;
    } else if (k === 'y' || (k === 'z' && ev.shiftKey)) {
      if (!NETH.retablir(c)) return;
    } else return;
    ev.preventDefault();
    NETE.sel = null; NETS.save(c); maj(); redessine();
  };
  document.addEventListener('keydown', NET_TOUCHES);
}

/** La légende d'un niveau : un bloc par famille, avec les éléments nommés
    et leurs cases. */
function netLegende(c, et) {
  et = et || netEtage(c);
  const box = h('div.panel.net-leg', { style: { marginTop: '12px' } },
    h('div.panel-h', h('h3', c.etages.length > 1 ? 'Légende — ' + et.nom : 'Légende')));
  const parType = {};
  Object.entries(et.cases).forEach(([cle, e]) => (parType[e.type] || (parType[e.type] = [])).push([cle, e]));
  const ordre = NET_PAL.map(p => p.id).filter(id => parType[id]);
  if (!ordre.length) {
    box.appendChild(h('p.muted', { style: { margin: 0 } }, 'Niveau vide.'));
    return box;
  }
  const nomNiveau = id => (c.etages.find(x => x.id === id) || {}).nom;
  const liste = h('div.net-leg-l');
  ordre.forEach(id => {
    const t = netType(id), els = parType[id];
    const cases = els.map(([cle]) => { const [x, y] = cle.split(',').map(Number); return colLettre(x) + (y + 1); });
    /* Les mémoires et les murs se comptent, ils ne se détaillent pas : quarante-huit
       lignes « 10 UM » identiques n'apprennent rien à personne. */
    const nommes = t.bref ? [] : els.filter(([, e]) => e.nom || e.notes || e.for || e.um || e.vers);
    const resume = t.bref === 1 ? (els.length * 10) + ' UM au total'
      : t.bref === 2 ? 'FOR ' + (els[0][1].for || c.murFor || '—') : null;
    const resumeMj = t.bref === 2;
    liste.appendChild(h('div.net-leg-i',
      h('i.nf' + (t.cl ? '.' + t.cl : ''), t.g),
      h('div',
        h('b', t.t + ' (' + els.length + ')'),
        resume ? h('span.cases' + (resumeMj ? '.mj' : ''), resume) : null,
        t.bref === 2 ? null
          : h('span.cases', cases.slice(0, 24).join(', ') + (cases.length > 24 ? '…' : '')),
        ...nommes.map(([cle, e]) => {
          const [x, y] = cle.split(',').map(Number);
          const vers = e.vers ? nomNiveau(e.vers) : null;
          const bouts = [e.for ? 'FOR ' + e.for : null, e.um ? e.um + ' UM' : null,
          vers ? '→ ' + vers : null].filter(Boolean).join(' · ');
          return h('div.net-leg-n', h('b', colLettre(x) + (y + 1)), ' ',
            e.nom || t.t,
            bouts ? h('span.mj', ' — ' + bouts) : null,
            e.notes ? h('span.mj', ' — ' + e.notes) : null);
        }))));
  });
  box.appendChild(liste);
  if (c.notes) box.appendChild(h('p.mj', { style: { marginBottom: 0 } }, c.notes));
  return box;
}

function netExport(c) {
  const blob = new Blob([JSON.stringify({ app: 'cyberpunk-new-dawn', type: 'carte-net', v: 2, carte: c }, null, 2)],
    { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: (c.nom || 'carte').replace(/[^\w\-]+/g, '_') + '.json' });
  document.body.appendChild(a); a.click(); a.remove();
}

function netImport() {
  const inp = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const o = JSON.parse(fr.result);
        const c = o.carte || o;
        /* Les fichiers d'avant les niveaux n'ont qu'un « cases » à la racine ;
           netMigrer en fait un premier niveau, et rien n'est perdu. */
        if (!c || typeof c !== 'object' || (!c.cases && !Array.isArray(c.etages)))
          throw new Error('pas une carte');
        netMigrer(c);
        c.id = uid();
        NETS.save(c);
        toast('Carte importée — ' + c.etages.length + ' niveau(x).', 'ok');
        route();
      } catch (e) { toast('Fichier illisible.', 'no'); }
    };
    fr.readAsText(f);
  };
  document.body.appendChild(inp); inp.click(); setTimeout(() => inp.remove(), 1000);
}

/** Le titre du haut suit le nom tapé, sans redessiner la vue. */
function majTitre() {
  const c = NETS.courante(), t = $('.net-titre b');
  if (c && t) t.textContent = c.nom || 'Forteresse sans nom';
}


/* ==================== accueil.js ==================== */
/* ============================================================
   PAGE D'ACCUEIL
   ============================================================ */
'use strict';

VIEWS.accueil = function () {
  const wrap = h('div');
  const chars = STORE.all();
  const cur = STORE.current();

  /* ---------- Seuil ----------
     Une image, le titre, et l'action qu'on vient faire neuf fois sur dix :
     reprendre le personnage en cours. Le reste attend plus bas. */
  const tirerPerso = () => { const c = genRandom({}); STORE.save(c); toast('Personnage tiré au hasard.', 'ok'); go('fiche'); };
  const nouveauPerso = () => { STORE.save(RULES.blank()); go('creation'); };

  const actes = h('div.acts');
  if (cur) {
    actes.appendChild(h('button.btn.p', { onclick: () => go(cur.termine ? 'fiche' : 'creation') },
      (cur.termine ? 'Ouvrir' : 'Continuer') + ' « ' + (cur.nom || 'Sans nom') + ' »'));
    actes.appendChild(h('button.btn', { onclick: nouveauPerso }, 'Nouveau personnage'));
  } else {
    actes.appendChild(h('button.btn.p', { onclick: nouveauPerso }, 'Créer un personnage'));
    actes.appendChild(h('button.btn', { onclick: () => go('quiz') }, 'Je ne sais pas encore qui jouer'));
  }
  actes.appendChild(h('button.btn', { onclick: tirerPerso }, 'Tirer au hasard'));

  wrap.appendChild(h('div.hero.rise',
    h('div.art', { 'aria-hidden': 'true' }),
    h('div.inner',
      h('h1.big', h('span.l1', 'Cyberpunk'), h('span.l2', 'New Dawn')),
      h('p.desc', chars.length
        ? "Tes personnages, la création guidée, la feuille imprimable et toutes les tables des livres — le tout dans le navigateur, hors ligne si besoin."
        : "Le livre en version jouable : la création guidée en neuf étapes, la feuille imprimable, le tirage de PNJ et toutes les tables consultables. Rien à installer."),
      actes)));

  /* ---------- Roster ---------- */
  const rp = h('div.panel.rise', { style: { marginTop: '16px' } },
    h('div.panel-h', h('h3', `Personnages (${chars.length})`),
      h('div.sp'),
      h('button.btn.p.sm', { onclick: () => { const c = RULES.blank(); STORE.save(c); go('creation'); } }, 'Nouveau'),
      h('button.btn.g.sm', { onclick: () => { const c = genRandom({}); STORE.save(c); toast('Personnage tiré au hasard.', 'ok'); go('fiche'); } }, 'Au hasard'),
      h('button.btn.g.sm', { onclick: () => STORE.importFile() }, 'Importer'),
      chars.length ? h('button.btn.g.sm', { onclick: () => STORE.exportAll() }, 'Tout exporter') : null));
  if (!chars.length) {
    rp.appendChild(h('p.muted', { style: { margin: 0 } },
      "Aucun personnage. Commence par le questionnaire si tu hésites sur qui jouer, ou passe directement à la création."));
  } else {
    const grid = h('div.roster');
    const cur = STORE.current();
    /* Une fiche abîmée ne doit pas emporter le roster avec elle : on la remplace par
       une carte de secours qui permet de l'exporter ou de la supprimer. */
    const carteAbimee = (c, err) => h('div.pc-card', { style: { borderColor: 'var(--rouge, #b3352e)' } },
      h('button.btn.d.xs.del', {
        onclick: e => {
          e.stopPropagation();
          confirmer('Supprimer', `Supprimer « ${(c && c.nom) || 'Sans nom'} » définitivement ?`,
            () => { STORE.remove(c && c.id); route(); });
        }
      }, '✕'),
      h('div.nm', (c && c.nom) || 'Sans nom'),
      h('div.cc', 'fiche illisible'),
      h('p.muted', { style: { fontSize: '12px', margin: '8px 0 0' } },
        "Ce personnage contient une donnée que le code n’attend pas : ",
        h('b', String((err && err.message) || err))),
      h('div.row.wrap', { style: { marginTop: '10px' } },
        h('button.btn.g.xs', { onclick: e => { e.stopPropagation(); STORE.exportOne(c); } }, 'Exporter en JSON')));

    chars.forEach(c => {
      let el;
      try {
        const dv = RULES.derived(c);
        el = h('div.pc-card' + (cur && cur.id === c.id ? '' : ''), {
          onclick: e => { if (e.target.closest('.del')) return; STORE.setCurrent(c.id); go(c.termine ? 'fiche' : 'creation'); },
          style: cur && cur.id === c.id ? { borderColor: 'var(--acid)' } : null
        },
          h('button.btn.d.xs.del', {
            onclick: e => { e.stopPropagation(); confirmer('Supprimer', `Supprimer « ${c.nom || 'Sans nom'} » définitivement ?`, () => { STORE.remove(c.id); route(); }); }
          }, '✕'),
          h('div.nm', c.nom || 'Sans nom'),
          h('div.cc', (c.concept || 'sans concept') + ' · ' + c.age + ' ans'),
          h('div.st',
            ...RULES.STATS.map(s => h('b', s, ' ', h('i', s === 'EMP' ? dv.empAct : c.caracs[s]))),
          ),
          h('div.row.wrap', { style: { marginTop: '10px' } },
            h('span.chip' + (c.termine ? '.g' : '.a'), c.termine ? 'Terminé' : `Étape ${(c.etape || 0) + 1}/9`),
            h('span.chip', (c.competences || []).length + ' comp.'),
            (c.cyber || []).length ? h('span.chip.m', dv.humPerdue + ' humanité') : null,
            cur && cur.id === c.id ? h('span.chip.c', 'actif') : null));
      } catch (err) { console.error(err); el = carteAbimee(c, err); }
      grid.appendChild(el);
    });
    rp.appendChild(grid);
  }
  wrap.appendChild(rp);

  /* ---------- Les quatre entrées ---------- */
  const launch = h('div.launch.rise', { style: { marginTop: '16px' } });
  const card = (num, t, p, go2, cta) => launch.appendChild(h('a', { href: 'javascript:void 0', onclick: go2 },
    h('div.num', num), h('h3', t), h('p', p), h('div.go', cta + ' →')));
  card('01', 'Personnage',
    "Le questionnaire pour trouver qui jouer, la création guidée en neuf étapes, et le tirage complet au hasard pour les PNJ.",
    () => { if (!STORE.current()) STORE.save(RULES.blank()); go('personnage'); }, chars.length ? 'Continuer' : 'Commencer');
  card('02', 'Fiche',
    "La feuille de personnage remplissable et imprimable, et la progression : points gagnés, vieillissement, argent, journal de partie.",
    () => go('fiche'), 'Ouvrir');
  card('03', 'Univers',
    `L'histoire du monde en ${DB.univers.chronologie.length} dates, Night City quartier par quartier, ${DB.univers.corpos.length} mégacorporations, les gangs et les figures de 2020.`,
    () => go('univers'), 'Explorer');
  card('04', 'Codex',
    `Toutes les tables des livres : ${DB.skills.length} compétences, ${DB.weapons.length} armes, ${DB.cyberware.length} pièces de cybernétique, et le Livre du Net au complet.`,
    () => go('codex'), 'Consulter');
  wrap.appendChild(launch);

  /* ---------- À propos ---------- */
  wrap.appendChild(h('details.entry.apropos.rise', { style: { marginTop: '16px' } },
    h('summary', 'À propos, et les pièges du livre'),
    h('div.ct.g2',
      h('div.prose', { style: { maxWidth: 'none' } },
        h('h3', 'Source'),
        h('p', "Toutes les données proviennent du PDF ", h('em', 'Cyberpunk : New Dawn'), " (version du 26.08.2016, mise à jour le 09.07.2025), une synthèse francophone de Cyberpunk 2020. Les textes de règles sont reproduits fidèlement, les coquilles de mise en page corrigées."),
        h('p', "S'y ajoutent le ", h('em', 'Livre du Net'), " (version du 25.06.2026) — chapitre 9 du codex et onglet « Net » de la boutique — et, pour ce qui manquait à New Dawn, les armures et les drogues de ", h('em', 'Cyberpunk 2020 : Les Années Noires'), ". Chaque entrée venue d'un autre livre porte sa source."),
        h('h3', 'Ce que New Dawn change'),
        h('ul',
          h('li', "Plus de rôles ni de classes : les 40 points de compétence de base se dépensent librement."),
          h('li', "Plus de capacités spéciales sauf ", h('strong', 'Adrénaline'), " ; ", h('strong', 'Interface'), " et ", h('strong', 'Medtech'), " sont devenues des compétences d'INT accessibles à tous."),
          h('li', "9 caractéristiques dont ", h('strong', 'Chance'), ", qui donne des points de relance par partie."),
          h('li', "L'argent de départ dépend de (INT + BT) × 1000, avec possibilité de sacrifier des points de caractéristique."))),
      h('div.prose', { style: { maxWidth: 'none' } },
        h('h3', 'Contradictions signalées'),
        h('ul',
          h('li', h('strong', 'Plafond de compétence : '), "la table de l'âge donne un « Niv. Comp. Max » (4 à 8) et l'exemple de création le respecte, mais le chapitre Compétences annonce « une compétence à 5, les autres à 3 maximum ». L'application applique la table de l'âge par défaut, avec un interrupteur pour la règle stricte."),
          h('li', h('strong', 'Modificateur de constitution : '), "les pages 11 et 12 se chevauchent à CON 7. L'application retient les bandes de la page 11 (5-6 moyenne, 7-9 forte)."),
          h('li', h('strong', 'Exemple de création : '), "Gally n'utilise que 57 de ses 73 points de compétence, et le texte de l'argent mentionne « 4 en Chance » là où la formule dit BT."),
          h('li', h('strong', 'Au-delà de 28 ans : '), "la table s'arrête là. L'application prolonge à +1 PC par an, plafond 8 — à valider avec ton MJ.")),
        h('h3', 'Données'),
        h('p', "Tes personnages sont enregistrés dans ce navigateur uniquement. Exporte-les en JSON pour les sauvegarder ou les passer d'un appareil à l'autre. Rien n'est envoyé sur un serveur."))),
    h('div.ct.row.wrap', { style: { paddingTop: 0 } },
      h('button.btn.g.sm', { onclick: () => go('codex/exemple') }, "Voir l'exemple du livre"),
      h('button.btn.g.sm', { onclick: () => go('codex/regles-creation') }, 'Lire les règles de création'),
      h('button.btn.g.sm', { onclick: () => STORE.importFile() }, 'Importer un fichier JSON'))
  ));
  return wrap;
};


/* ==================== nuage.js ==================== */
/* ============================================================
   LE NUAGE
   Le lien avec la base en ligne (Supabase). Écrit à la main, en fetch
   pur : pas de bibliothèque à aller chercher sur un serveur tiers, donc
   le site reste un dossier de fichiers qu'on dépose et qui marche.

   Deux clés vivent ici en clair, et c'est voulu : l'adresse du projet et
   la clé « publishable ». Ce ne sont pas des secrets — ce sont les règles
   d'accès inscrites dans la base elle-même qui protègent les données.
   Avec ces deux clés seules, on ne peut rien lire du tout.
   ============================================================ */
'use strict';

const NUAGE = {
  URL: '',
  CLE: '',
  /** Domaine de façade : Supabase réclame une adresse, les joueurs n'en
      donnent pas. On en fabrique une à partir de l'identifiant. Aucun
      courrier n'est jamais envoyé. */
  DOM: '@joueurs.new-dawn.fr',
  SES: 'cpnd.nuage.v1',

  session: null,
  panne: null,          // dernier échec réseau, pour l'expliquer sans mentir

  /* ---------- État ---------- */

  /** Le nuage est-il utilisable ici ? Le fichier hors-ligne, lui, n'a ni
      adresse ni clé : il retombe alors sur les comptes locaux. */
  dispo() {
    return !!(this.URL && this.CLE && typeof fetch === 'function'
      && this.URL.indexOf('http') === 0);
  },
  connecte() { return !!(this.session && this.session.user && this.session.access_token); },
  moi() { return this.connecte() ? this.session.user : null; },

  adresse(pseudo) {
    const n = noAcc(pseudo).replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    return n + this.DOM;
  },

  /* ---------- Session gardée d'une visite à l'autre ---------- */

  _charger() {
    try { this.session = JSON.parse(localStorage.getItem(this.SES) || 'null'); }
    catch (e) { this.session = null; }
    return this.session;
  },
  _garder(s) {
    this.session = s;
    try {
      if (s) localStorage.setItem(this.SES, JSON.stringify(s));
      else localStorage.removeItem(this.SES);
    } catch (e) { }
  },
  _poserSession(r) {
    if (!r || !r.access_token) return null;
    const s = {
      access_token: r.access_token,
      refresh_token: r.refresh_token,
      expire: Math.floor(Date.now() / 1000) + (r.expires_in || 3600),
      user: { id: r.user.id, email: r.user.email, meta: r.user.user_metadata || {} }
    };
    this._garder(s);
    return s;
  },

  /* ---------- L'appel ---------- */

  entetes(json) {
    const e = { apikey: this.CLE };
    e.Authorization = 'Bearer ' + (this.connecte() ? this.session.access_token : this.CLE);
    if (json) e['Content-Type'] = 'application/json';
    return e;
  },

  /** Traduit ce que renvoie Supabase en français, sans inventer. */
  _ennui(r, corps) {
    const m = String((corps && (corps.msg || corps.message || corps.error_description
      || corps.error || corps.hint)) || '');
    if (/already registered|already been registered|duplicate key/i.test(m))
      return "Cet identifiant est déjà pris.";
    if (/invalid login credentials/i.test(m))
      return "Identifiant ou mot de passe incorrect.";
    if (/password should be at least (\d+)/i.test(m))
      return "Le mot de passe fait au moins " + m.match(/at least (\d+)/i)[1] + " caractères.";
    if (/email.*invalid|invalid.*email/i.test(m))
      return "Cet identifiant ne passe pas : utilise des lettres, des chiffres, un tiret ou un point.";
    /* Deux pannes voisines, deux interrupteurs différents dans le tableau de bord :
       les confondre fait chercher au mauvais endroit. Le code d'erreur tranche
       quand il est là ; sinon on lit la phrase. */
    const code = String((corps && (corps.error_code || corps.code)) || '');
    const eteint = /disabled|not allowed/i.test(m);
    if (code === 'email_provider_disabled' || (eteint && /\bemail\b/i.test(m)))
      return "Le fournisseur « Email » est éteint sur la base — ni inscription ni connexion "
        + "possibles. Dans Supabase : Authentication → Sign In / Providers → ligne « Email » → "
        + "allumer l’interrupteur de la ligne elle-même.";
    if (code === 'signup_disabled' || (eteint && /sign\s?ups?\b/i.test(m)))
      return "Les inscriptions sont fermées sur la base. Dans Supabase : Authentication → "
        + "Sign In / Providers → bloc « User Signups » → activer « Allow new users to sign up ».";
    if (/email.*not confirmed|confirm/i.test(m))
      return "La base attend une confirmation par courriel. Dans Supabase : "
        + "Authentication → Sign In / Providers → Email → décocher « Confirm email ».";
    if (/jwt|token/i.test(m) && r && r.status === 401)
      return "La session a expiré. Reconnecte-toi.";
    if (/permission denied|violates row-level/i.test(m))
      return "La base refuse cette opération : ce n’est pas ton tiroir.";
    if (/relation .* does not exist/i.test(m))
      return "Les tables ne sont pas créées. Relance le script SQL dans Supabase.";
    /* Erreur inconnue : on rend le texte du serveur tel quel. Mieux vaut une phrase
       en anglais qu'un message rassurant qui envoie chercher au mauvais endroit. */
    return m ? ('La base répond : « ' + m + ' » (code ' + (r ? r.status : '?')
      + (corps && corps.error_code ? ', ' + corps.error_code : '') + ').')
      : ('La base a répondu ' + (r ? r.status : '?') + ' sans explication.');
  },

  async appel(chemin, opts) {
    opts = opts || {};
    if (!this.dispo()) throw new Error("La base en ligne n’est pas configurée ici.");
    /* Jeton bientôt périmé : on le renouvelle avant de s'en servir. */
    if (this.connecte() && !opts.brut
      && this.session.expire - 60 < Math.floor(Date.now() / 1000)) {
      await this.renouveler();
    }
    let r;
    try {
      r = await fetch(this.URL + chemin, {
        method: opts.methode || 'GET',
        headers: Object.assign(this.entetes(!!opts.corps), opts.entetes || {}),
        body: opts.corps ? JSON.stringify(opts.corps) : undefined
      });
    } catch (e) {
      this.panne = "Pas de réponse de la base : connexion coupée, ou le projet Supabase "
        + "est en veille (un projet gratuit s’endort après une semaine sans visite ; "
        + "il se réveille depuis le tableau de bord).";
      throw new Error(this.panne);
    }
    this.panne = null;
    const txt = await r.text();
    let corps = null;
    try { corps = txt ? JSON.parse(txt) : null; } catch (e) { corps = { message: txt }; }
    if (!r.ok) throw new Error(this._ennui(r, corps));
    return corps;
  },

  /* ---------- Comptes ---------- */

  async renouveler() {
    const s = this.session;
    if (!s || !s.refresh_token) throw new Error("Session perdue.");
    const r = await fetch(this.URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: this.CLE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    });
    if (!r.ok) { this._garder(null); throw new Error("La session a expiré. Reconnecte-toi."); }
    return this._poserSession(await r.json());
  },

  async inscrire(pseudo, mdp) {
    pseudo = (pseudo || '').trim();
    if (pseudo.length < 2) throw new Error("L’identifiant fait au moins deux caractères.");
    if (!/^[A-Za-zÀ-ÿ0-9 ._-]+$/.test(pseudo))
      throw new Error("L’identifiant n’accepte que lettres, chiffres, espace, point, tiret.");
    if ((mdp || '').length < 6) throw new Error("Le mot de passe fait au moins six caractères.");
    const r = await this.appel('/auth/v1/signup', {
      methode: 'POST', brut: 1,
      corps: { email: this.adresse(pseudo), password: mdp, data: { pseudo } }
    });
    /* Pas de jeton en retour : la confirmation par courriel est restée active. */
    if (!r || !r.access_token) {
      throw new Error("Le compte est créé mais la base attend une confirmation par courriel, "
        + "qui n’arrivera jamais. Dans Supabase : Authentication → Sign In / Providers → "
        + "Email → décocher « Confirm email », puis réessaie.");
    }
    return this._poserSession(r);
  },

  async entrer(pseudo, mdp) {
    const r = await this.appel('/auth/v1/token?grant_type=password', {
      methode: 'POST', brut: 1,
      corps: { email: this.adresse(pseudo), password: mdp }
    });
    return this._poserSession(r);
  },

  async sortir() {
    try { await this.appel('/auth/v1/logout', { methode: 'POST', corps: {} }); } catch (e) { }
    this._garder(null);
  },

  async changerMdp(nouveau) {
    if ((nouveau || '').length < 6) throw new Error("Le mot de passe fait au moins six caractères.");
    await this.appel('/auth/v1/user', { methode: 'PUT', corps: { password: nouveau } });
  },

  /* ---------- Tables ---------- */

  lire(table, requete) {
    return this.appel('/rest/v1/' + table + (requete ? '?' + requete : ''));
  },
  /** Écrit ou remplace, selon la clé primaire. */
  poser(table, lignes) {
    return this.appel('/rest/v1/' + table, {
      methode: 'POST', corps: Array.isArray(lignes) ? lignes : [lignes],
      entetes: { Prefer: 'resolution=merge-duplicates,return=minimal' }
    });
  },
  /** Ajoute sans rien remplacer (le journal, qui n'a pas de doublon possible). */
  ajouter(table, lignes) {
    return this.appel('/rest/v1/' + table, {
      methode: 'POST', corps: Array.isArray(lignes) ? lignes : [lignes],
      entetes: { Prefer: 'return=minimal' }
    });
  },
  /** Ne touche qu'aux colonnes données, sur les lignes désignées. */
  majour(table, requete, champs) {
    return this.appel('/rest/v1/' + table + '?' + requete, {
      methode: 'PATCH', corps: champs, entetes: { Prefer: 'return=minimal' }
    });
  },
  oter(table, requete) {
    return this.appel('/rest/v1/' + table + '?' + requete, {
      methode: 'DELETE', entetes: { Prefer: 'return=minimal' }
    });
  },
  rpc(nom, args) {
    return this.appel('/rest/v1/rpc/' + nom, { methode: 'POST', corps: args || {} });
  }
};

NUAGE._charger();


/* ==================== comptes.js ==================== */
/* ============================================================
   COMPTES

   Deux régimes, et le site choisit tout seul :

   • EN LIGNE — quand l'adresse de la base est renseignée (nuage.js).
     Les comptes sont de vrais comptes : le mot de passe est vérifié par
     le serveur, les personnages et les cartes vivent dans la base, et
     on les retrouve depuis n'importe quel téléphone. Ce qui est écrit
     reste aussi dans le navigateur, pour que le site continue de
     fonctionner quand le réseau tombe ; ce qui n'a pas pu partir est
     mis de côté et repart à la prochaine occasion.

   • LOCAL — dans le fichier hors-ligne, qui n'a pas d'adresse de base.
     Les comptes ne servent alors qu'à séparer les affaires de plusieurs
     personnes sur le même navigateur. C'est un rangement, pas une
     serrure, et la page le dit.
   ============================================================ */
'use strict';

const EN_LIGNE = (typeof NUAGE !== 'undefined') && NUAGE.dispo();

const dateFr = t => t ? new Date(t).toLocaleString('fr-FR',
  { dateStyle: 'short', timeStyle: 'short' }) : '—';

/* ============================================================
   1. COMPTES LOCAUX  (fichier hors-ligne, et repli)
   ============================================================ */

const CPT_CLE = 'cpnd.comptes.v1';

const CPT = {
  enLigne: false,
  mem: null,
  _lire() {
    if (this.mem) return this.mem;
    let brut = null;
    try { brut = localStorage.getItem(CPT_CLE); } catch (e) { }
    try { this.mem = brut ? JSON.parse(brut) : { profils: [], actif: null }; }
    catch (e) { this.mem = { profils: [], actif: null }; }
    if (!Array.isArray(this.mem.profils)) this.mem.profils = [];
    return this.mem;
  },
  _ecrire() {
    try { localStorage.setItem(CPT_CLE, JSON.stringify(this.mem)); return true; }
    catch (e) { toast("Impossible d’enregistrer les comptes dans ce navigateur.", 'no'); return false; }
  },
  tous() { return this._lire().profils; },
  parPseudo(p) { return this.tous().find(x => noAcc(x.pseudo) === noAcc(p)) || null; },
  parId(id) { return this.tous().find(x => x.id === id) || null; },
  actif() { const s = this._lire(); return s.actif ? this.parId(s.actif) : null; },
  estAdmin() { const a = this.actif(); return !!(a && a.role === 'admin'); },

  /** Empreinte du mot de passe : SHA-256 sur « sel + mot de passe », 60 000 fois. */
  async empreinte(mdp, sel) {
    const enc = new TextEncoder();
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.importKey) {
      const cle = await crypto.subtle.importKey('raw', enc.encode(mdp), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: enc.encode(sel), iterations: 60000, hash: 'SHA-256' }, cle, 256);
      return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0, t = sel + '|' + mdp;
    for (let i = 0; i < t.length; i++) { h = (h * 31 + t.charCodeAt(i)) | 0; }
    return 'faible:' + (h >>> 0).toString(16);
  },

  async creer(pseudo, mdp) {
    pseudo = (pseudo || '').trim();
    if (pseudo.length < 2) throw new Error("L’identifiant fait au moins deux caractères.");
    if (this.parPseudo(pseudo)) throw new Error("Cet identifiant est déjà pris sur cet appareil.");
    if ((mdp || '').length < 4) throw new Error("Le mot de passe fait au moins quatre caractères.");
    const sel = uid() + uid();
    const p = {
      id: uid(), pseudo, sel, mdp: await this.empreinte(mdp, sel),
      role: this.tous().length ? 'joueur' : 'admin',   // le premier compte tient la maison
      cree: new Date().toISOString(), vu: new Date().toISOString(), journal: []
    };
    this._lire().profils.push(p);
    this._ecrire();
    this.connecter(p);
    return p;
  },

  async verifier(pseudo, mdp) {
    const p = this.parPseudo(pseudo);
    if (!p) throw new Error("Aucun compte sous cet identifiant sur cet appareil.");
    if (await this.empreinte(mdp, p.sel) !== p.mdp) throw new Error("Mot de passe incorrect.");
    return p;
  },
  async entrer(pseudo, mdp) { const p = await this.verifier(pseudo, mdp); this.connecter(p); return p; },

  connecter(p) {
    this._lire().actif = p.id;
    p.vu = new Date().toISOString();
    this._ecrire();
    STORE.changerProfil(p.id);
  },
  async sortir() {
    this._lire().actif = null;
    this._ecrire();
    STORE.changerProfil(null);
  },
  async changerMdp(ancien, nouveau) {
    const p = this.actif();
    await this.verifier(p.pseudo, ancien);
    if ((nouveau || '').length < 4) throw new Error("Le nouveau mot de passe fait au moins quatre caractères.");
    p.sel = uid() + uid();
    p.mdp = await this.empreinte(nouveau, p.sel);
    this._ecrire();
  },
  supprimer(id, avecDonnees) {
    const s = this._lire();
    s.profils = s.profils.filter(x => x.id !== id);
    if (s.actif === id) { s.actif = null; STORE.changerProfil(null); }
    if (avecDonnees) { try { localStorage.removeItem(STORE.KEY + ':' + id); } catch (e) { } }
    this._ecrire();
  },

  noter(action, quoi) {
    const p = this.actif();
    if (!p) return;
    p.journal = (p.journal || []).concat([{ t: Date.now(), a: action, q: quoi || '' }]).slice(-400);
    p.vu = new Date().toISOString();
    this._ecrire();
  },

  /** Ce que contient un tiroir, lu dans le navigateur. */
  contenu(id) {
    let brut = '', d = null;
    try { brut = localStorage.getItem(STORE.KEY + ':' + id) || ''; d = JSON.parse(brut || 'null'); } catch (e) { }
    const chars = (d && d.chars) || [], cartes = (d && d.cartes) || [];
    return {
      personnages: chars.length, cartes: cartes.length,
      noms: chars.map(c => c.nom || 'Sans nom'),
      nomsCartes: cartes.map(c => c.nom || 'Sans nom'),
      octets: brut.length
    };
  },

  /** L'admin local lit tout dans le navigateur : c'est immédiat. */
  async tableau() {
    return this.tous().map(p => Object.assign({
      id: p.id, pseudo: p.pseudo, role: p.role, cree: p.cree, vu: p.vu,
      journal: (p.journal || []).slice().reverse().slice(0, 6)
        .map(e => ({ a: e.a, q: e.q, t: e.t }))
    }, this.contenu(p.id)));
  }
};

/* ============================================================
   2. COMPTES EN LIGNE
   ============================================================ */

const CPTN = {
  enLigne: true,
  profil: null,        // { id, pseudo, role, cree, vu }
  RETARD: 'cpnd.nuage.retard',

  actif() { return this.profil; },
  estAdmin() { return !!(this.profil && this.profil.role === 'admin'); },

  /* ---------- Entrer, sortir ---------- */

  async creer(pseudo, mdp) {
    await NUAGE.inscrire(pseudo, mdp);
    await this.ouvrir(pseudo);
    return this.profil;
  },
  async entrer(pseudo, mdp) {
    await NUAGE.entrer(pseudo, mdp);
    await this.ouvrir(pseudo);
    return this.profil;
  },

  /** Après une connexion volontaire : on attend, la personne regarde. */
  async ouvrir(pseudoDeSecours) {
    if (!this.reprendreVite(pseudoDeSecours)) throw new Error("Session absente.");
    await this.rafraichir(true);
  },

  async sortir() {
    await NUAGE.sortir();
    this.profil = null;
    STORE.changerProfil(null);
  },

  /** Reprise immédiate, sans toucher au réseau : le site s'affiche tout de
      suite avec la copie gardée dans le navigateur. Le reste vient après. */
  reprendreVite(pseudoDeSecours) {
    if (!NUAGE.connecte()) return false;
    const u = NUAGE.moi();
    STORE.changerProfil(u.id);
    this.profil = NUAGE.session.profil || {
      id: u.id, role: 'joueur', cree: null, vu: null,
      pseudo: pseudoDeSecours || (u.meta && u.meta.pseudo) || String(u.email).split('@')[0]
    };
    if (pseudoDeSecours) this.profil.pseudo = this.profil.pseudo || pseudoDeSecours;
    return true;
  },

  /** En arrière-plan : on revérifie le profil, on rapatrie, on renvoie ce
      qui attendait. Si la base ne répond pas, le site continue sans elle. */
  async rafraichir(silencieux) {
    if (!NUAGE.connecte()) return;
    const empreinte = () => JSON.stringify([
      (STORE._read().chars || []).map(c => c.id + '|' + c.maj),
      (STORE._read().cartes || []).map(c => c.id + '|' + c.maj)]);
    const avant = empreinte();
    try {
      const p = (await NUAGE.lire('profils', 'select=*&id=eq.' + NUAGE.moi().id))[0];
      if (p) {
        this.profil = p;
        NUAGE.session.profil = p;
        NUAGE._garder(NUAGE.session);
      }
      NUAGE.rpc('vu').catch(() => { });
      await this.tirer();
      await this.rattraper();
    } catch (e) {
      if (/expir|session/i.test(e.message)) {
        NUAGE._garder(null); this.profil = null; STORE.changerProfil(null);
      }
      if (!silencieux) return;      // au démarrage, on ne crie pas : la copie locale suffit
      throw e;
    }
    /* Quelque chose a bougé, ou nous sommes justement sur la page du compte */
    if (!silencieux && typeof document !== 'undefined' && document.getElementById('view')
      && (avant !== empreinte() || PAGE === 'compte')) route();
  },

  async changerMdp(ancien, nouveau) {
    await NUAGE.entrer(this.profil.pseudo, ancien);   // on redemande l'ancien, par principe
    await NUAGE.changerMdp(nouveau);
  },

  /* ---------- Le va-et-vient ---------- */

  /** Descend de la base ce qui est à nous, et le range dans le navigateur. */
  async tirer() {
    const u = NUAGE.moi(); if (!u) return;
    const [ps, cs] = await Promise.all([
      NUAGE.lire('personnages', 'select=id,donnees,maj&proprio=eq.' + u.id),
      NUAGE.lire('cartes', 'select=id,donnees,maj&proprio=eq.' + u.id)
    ]);
    const s = STORE._read();
    const quand = v => { const n = Date.parse(v || 0); return isNaN(n) ? 0 : n; };
    const fondre = (locaux, distants, aPousser, table) => {
      const parId = {};
      locaux.forEach(x => { parId[x.id] = x; });
      distants.forEach(r => {
        const l = parId[r.id];
        /* Le plus récent gagne. À égalité ou sans date, le distant fait foi. */
        if (!l || quand(r.maj) >= quand(l.maj)) parId[r.id] = r.donnees;
      });
      const vus = {}; distants.forEach(r => { vus[r.id] = 1; });
      /* Ce qui a été créé hors connexion n'est pas encore là-haut : on l'envoie. */
      locaux.forEach(x => { if (!vus[x.id]) aPousser.push([table, x]); });
      return Object.values(parId);
    };
    const envois = [];
    s.chars = fondre(s.chars || [], ps, envois, 'personnages');
    s.cartes = fondre(s.cartes || [], cs, envois, 'cartes');
    if (s.current && !s.chars.some(c => c.id === s.current)) s.current = s.chars[0] ? s.chars[0].id : null;
    if (!s.current && s.chars[0]) s.current = s.chars[0].id;
    STORE._write();
    for (const [t, o] of envois) this.pousser(t, o);
  },

  _ligne(table, o) {
    return {
      id: o.id, proprio: NUAGE.moi().id, nom: o.nom || '',
      donnees: o, maj: o.maj || new Date().toISOString()
    };
  },

  /** Envoie un personnage ou une carte. Si ça échoue, on le met de côté. */
  async pousser(table, o) {
    if (!NUAGE.connecte()) return;
    try { await NUAGE.poser(table, this._ligne(table, o)); this._deRetard(table, o.id); }
    catch (e) { this._enRetard(table, o.id); this._plaindre(e); }
  },
  async oter(table, id) {
    if (!NUAGE.connecte()) return;
    try { await NUAGE.oter(table, 'id=eq.' + encodeURIComponent(id)); this._deRetard(table, id); }
    catch (e) { this._plaindre(e); }
  },

  /* ---------- Ce qui n'est pas parti ---------- */

  _retards() {
    try { return JSON.parse(localStorage.getItem(this.RETARD) || '[]'); } catch (e) { return []; }
  },
  _ecrireRetards(l) {
    try { localStorage.setItem(this.RETARD, JSON.stringify(l.slice(-200))); } catch (e) { }
  },
  _enRetard(table, id) {
    const l = this._retards();
    if (!l.some(x => x.t === table && x.i === id)) { l.push({ t: table, i: id }); this._ecrireRetards(l); }
  },
  _deRetard(table, id) {
    this._ecrireRetards(this._retards().filter(x => !(x.t === table && x.i === id)));
  },
  enRetard() { return this._retards().length; },

  /** Renvoie tout ce qui attendait. Renvoie le nombre de pièces reparties. */
  async rattraper() {
    if (!NUAGE.connecte()) return 0;
    const l = this._retards(); let n = 0;
    for (const x of l) {
      const o = x.t === 'personnages' ? STORE.get(x.i)
        : (typeof NETS !== 'undefined' ? NETS.get(x.i) : null);
      if (!o) { this._deRetard(x.t, x.i); continue; }
      try { await NUAGE.poser(x.t, this._ligne(x.t, o)); this._deRetard(x.t, x.i); n++; }
      catch (e) { break; }   // toujours fâché : on réessaiera plus tard
    }
    return n;
  },

  _plaignant: 0,
  _plaindre(e) {
    if (Date.now() - this._plaignant < 20000) return;   // une fois, pas dix
    this._plaignant = Date.now();
    toast("Enregistré ici, mais pas encore en ligne : " + e.message, 'no');
  },

  /* ---------- Journal ---------- */

  noter(action, quoi) {
    if (!NUAGE.connecte()) return;
    NUAGE.ajouter('journal', {
      proprio: NUAGE.moi().id, action, quoi: quoi || '', t: new Date().toISOString()
    }).catch(() => { });   // le journal n'est pas assez important pour déranger
  },

  /* ---------- Lectures ---------- */

  async contenu() {
    const u = NUAGE.moi(); if (!u) return { personnages: 0, cartes: 0, noms: [], nomsCartes: [], octets: 0 };
    const [ps, cs, j] = await Promise.all([
      NUAGE.lire('personnages', 'select=nom&proprio=eq.' + u.id),
      NUAGE.lire('cartes', 'select=nom&proprio=eq.' + u.id),
      NUAGE.lire('journal', 'select=action,quoi,t&proprio=eq.' + u.id + '&order=t.desc&limit=40')
    ]);
    return {
      personnages: ps.length, cartes: cs.length,
      noms: ps.map(x => x.nom || 'Sans nom'), nomsCartes: cs.map(x => x.nom || 'Sans nom'),
      journal: j.map(e => ({ a: e.action, q: e.quoi, t: e.t })), octets: 0
    };
  },

  /** Le tableau de l'admin : tout le monde, en quatre lectures.
      C'est la base qui décide de ce qu'on a le droit de voir. */
  async tableau() {
    const [profils, ps, cs, j] = await Promise.all([
      NUAGE.lire('profils', 'select=*&order=vu.desc'),
      NUAGE.lire('personnages', 'select=id,nom,proprio,maj'),
      NUAGE.lire('cartes', 'select=id,nom,proprio,maj'),
      NUAGE.lire('journal', 'select=proprio,action,quoi,t&order=t.desc&limit=400')
    ]);
    return profils.map(p => {
      const mp = ps.filter(x => x.proprio === p.id), mc = cs.filter(x => x.proprio === p.id);
      return {
        id: p.id, pseudo: p.pseudo, role: p.role, cree: p.cree, vu: p.vu,
        personnages: mp.length, cartes: mc.length,
        noms: mp.map(x => x.nom || 'Sans nom'), nomsCartes: mc.map(x => x.nom || 'Sans nom'),
        octets: 0,
        journal: j.filter(x => x.proprio === p.id).slice(0, 6)
          .map(e => ({ a: e.action, q: e.quoi, t: e.t }))
      };
    });
  },

  /* ---------- Gestes d'administration ---------- */

  async changerRole(id, role) { await NUAGE.majour('profils', 'id=eq.' + id, { role }); },
  async viderTiroir(id) {
    const q = 'proprio=eq.' + id;
    await NUAGE.oter('personnages', q);
    await NUAGE.oter('cartes', q);
    await NUAGE.oter('journal', q);
  },
  async exporter(id) {
    const [ps, cs] = await Promise.all([
      NUAGE.lire('personnages', 'select=donnees&proprio=eq.' + id),
      NUAGE.lire('cartes', 'select=donnees&proprio=eq.' + id)
    ]);
    return { app: 'cyberpunk-new-dawn', v: 1, date: new Date().toISOString(),
      chars: ps.map(x => x.donnees), cartes: cs.map(x => x.donnees) };
  }
};

/* Le régime en cours. Tout le reste du fichier parle à celui-là. */
const COMPTES = EN_LIGNE ? CPTN : CPT;

/* ============================================================
   3. LES ENREGISTREMENTS PASSENT PAR LÀ
   ============================================================ */

(function () {
  const saveOrig = STORE.save, removeOrig = STORE.remove;
  STORE.save = function (ch) {
    const neuf = !this.get(ch.id);
    const r = saveOrig.call(this, ch);
    COMPTES.noter(neuf ? 'personnage-créé' : 'personnage-modifié', ch.nom || 'Sans nom');
    if (COMPTES.pousser) COMPTES.pousser('personnages', ch);
    return r;
  };
  STORE.remove = function (id) {
    const c = this.get(id);
    removeOrig.call(this, id);
    COMPTES.noter('personnage-supprimé', (c && c.nom) || '');
    if (COMPTES.oter) COMPTES.oter('personnages', id);
  };
  if (typeof NETS !== 'undefined') {
    const cSave = NETS.save, cDel = NETS.remove;
    NETS.save = function (c) {
      const neuf = !this.get(c.id);
      const r = cSave.call(this, c);
      COMPTES.noter(neuf ? 'carte-créée' : 'carte-modifiée', c.nom || 'Sans nom');
      if (COMPTES.pousser) COMPTES.pousser('cartes', c);
      return r;
    };
    NETS.remove = function (id) {
      const c = this.get(id);
      cDel.call(this, id);
      COMPTES.noter('carte-supprimée', (c && c.nom) || '');
      if (COMPTES.oter) COMPTES.oter('cartes', id);
    };
  }
})();

/* Au chargement : on se replace dans le bon tiroir tout de suite, sans
   attendre le réseau, puis on va voir en ligne ce qui a changé. */
const COMPTES_PRETS = (function () {
  if (!EN_LIGNE) {
    const a = CPT.actif(); if (a) STORE.changerProfil(a.id);
    return Promise.resolve();
  }
  CPTN.reprendreVite();
  return CPTN.rafraichir().catch(() => { });
})();

/* ============================================================
   4. LA PAGE
   ============================================================ */

function cptFormulaire(titre, boutons, champs, aide) {
  const vals = {};
  const box = h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', titre)));
  if (aide) box.appendChild(h('p.muted', { style: { marginTop: 0 } }, aide));
  const grille = h('div.net-form');
  champs.forEach(c => {
    vals[c.k] = c.v || '';
    grille.appendChild(h('label.net-ch', h('span', c.t),
      h('input', {
        type: c.type || 'text', value: vals[c.k], autocomplete: c.auto || 'off',
        oninput: e => { vals[c.k] = e.target.value; },
        onkeydown: e => { if (e.key === 'Enter' && boutons[0]) boutons[0].fn(vals, e.target); }
      })));
  });
  box.appendChild(grille);
  box.appendChild(h('div.row.wrap', { style: { marginTop: '12px' } },
    ...boutons.map(b => h('button.btn' + (b.cls || '.g'),
      { onclick: e => b.fn(vals, e.target) }, b.t))));
  return box;
}

/** Empêche le double-clic pendant qu'on attend le serveur. */
async function cptOccupe(bouton, travail, libelle) {
  const avant = bouton ? bouton.textContent : '';
  if (bouton) { bouton.disabled = true; bouton.textContent = libelle || 'Un instant…'; }
  try { await travail(); }
  catch (e) { toast(e.message, 'no'); }
  finally { if (bouton && bouton.isConnected) { bouton.disabled = false; bouton.textContent = avant; } }
}

VIEWS.compte = function () {
  const wrap = h('div.view-inner');
  const moi = COMPTES.actif();
  if (!moi) cptDeconnecte(wrap); else cptConnecte(wrap, moi);
  return wrap;
};

/* ---------- Déconnecté ---------- */

function cptDeconnecte(wrap) {
  wrap.appendChild(sectionTitle(EN_LIGNE ? 'Ton compte' : 'Sur cet appareil', 'Compte',
    EN_LIGNE
      ? "Un compte garde tes personnages et tes cartes en ligne : tu les retrouves "
      + "sur n’importe quel téléphone, et personne d’autre ne les voit. Sans compte, "
      + "le site marche aussi — mais tout reste dans ce navigateur-là."
      : "Un compte sert à ranger tes personnages et tes cartes à part, quand plusieurs "
      + "personnes se servent du même navigateur. Sans compte, tout marche aussi — "
      + "les données sont simplement rangées en commun."));

  wrap.appendChild(cptFormulaire('Se connecter',
    [{
      t: 'Se connecter', cls: '.p', fn: (v, b) => cptOccupe(b, async () => {
        const p = await COMPTES.entrer(v.pseudo, v.mdp);
        toast('Bonjour ' + p.pseudo + '.', 'ok'); route(true);
      }, 'Connexion…')
    }],
    [{ k: 'pseudo', t: 'Identifiant', auto: 'username' },
    { k: 'mdp', t: 'Mot de passe', type: 'password', auto: 'current-password' }]));

  wrap.appendChild(cptFormulaire('Créer un compte',
    [{
      t: 'Créer le compte', cls: '.p', fn: (v, b) => cptOccupe(b, async () => {
        const p = await COMPTES.creer(v.pseudo, v.mdp);
        toast(p.role === 'admin' ? 'Compte créé — tu es administratrice.' : 'Compte créé.', 'ok');
        route();
      }, 'Création…')
    }],
    [{ k: 'pseudo', t: 'Identifiant', auto: 'username' },
    { k: 'mdp', t: 'Mot de passe', type: 'password', auto: 'new-password' }],
    EN_LIGNE
      ? "Pas d’adresse électronique à donner : un identifiant, un mot de passe de six "
      + "caractères au moins, et c’est tout. Prends-en un que tu n’utilises nulle part ailleurs."
      : "Choisis un mot de passe que tu n’utilises nulle part ailleurs : il ne protège "
      + "que ce tiroir, sur cet appareil. Le premier compte créé devient administrateur."));

  if (!EN_LIGNE && CPT.tous().length) {
    wrap.appendChild(h('div.panel', { style: { marginBottom: '12px' } },
      h('div.panel-h', h('h3', 'Comptes sur cet appareil')),
      h('div.row.wrap', ...CPT.tous().map(p =>
        h('span.chip', p.pseudo + (p.role === 'admin' ? ' · admin' : ''))))));
  }
  wrap.appendChild(cptAvertissement());
}

/* ---------- Connecté ---------- */

function cptConnecte(wrap, moi) {
  wrap.appendChild(sectionTitle(moi.role === 'admin' ? 'Administrateur' : 'Compte', moi.pseudo,
    'Compte créé le ' + dateFr(moi.cree) + (EN_LIGNE ? ' · enregistré en ligne' : ' · sur cet appareil') + '.'));

  /* Tes affaires — rempli dès qu'on a la réponse */
  const chiffres = h('div.rz-grid.cpt-chiffres', h('p.muted', { style: { margin: 0 } }, 'Lecture…'));
  wrap.appendChild(h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', 'Tes affaires'), h('div.sp'),
      h('button.btn.g.sm', {
        onclick: e => cptOccupe(e.target, async () => {
          await COMPTES.sortir(); toast('Déconnectée.', 'ok'); route(true);
        }, 'Sortie…')
      }, 'Se déconnecter')),
    chiffres));

  const jbox = h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', 'Ton journal')),
    h('p.muted', { style: { margin: 0 } }, 'Lecture…'));

  Promise.resolve(COMPTES.contenu(moi.id)).then(c => {
    clear(chiffres);
    [tuile('Personnages', c.personnages), tuile('Cartes du Net', c.cartes),
    EN_LIGNE
      ? tuile('Sauvegarde', CPTN.enRetard() ? CPTN.enRetard() + ' en attente' : 'à jour', 'en ligne')
      : tuile('Place utilisée', Math.round(c.octets / 1024) + ' Ko'),
    tuile('Actions', (c.journal || (moi.journal || [])).length)]
      .forEach(t => chiffres.appendChild(t));
    const j = c.journal || (moi.journal || []).slice().reverse()
      .map(e => ({ a: e.a, q: e.q, t: e.t }));
    clear(jbox).appendChild(h('div.panel-h', h('h3', 'Ton journal')));
    if (!j.length) jbox.appendChild(h('p.muted', { style: { margin: 0 } }, 'Rien d’enregistré pour l’instant.'));
    else {
      const host = h('div.rz-comp');
      j.slice(0, 40).forEach(e => host.appendChild(h('div.rz-l',
        h('span.n', String(e.a).replace(/-/g, ' ') + (e.q ? ' — ' + e.q : '')),
        h('i', dateFr(e.t)))));
      jbox.appendChild(host);
    }
  }).catch(e => {
    clear(chiffres).appendChild(h('p.muted', { style: { margin: 0 } }, e.message));
    clear(jbox).appendChild(h('div.panel-h', h('h3', 'Ton journal')));
    jbox.appendChild(h('p.muted', { style: { margin: 0 } }, 'Journal illisible : ' + e.message));
  });

  /* Ce qui n'est pas encore parti en ligne */
  if (EN_LIGNE && CPTN.enRetard()) wrap.appendChild(cptRetard());

  wrap.appendChild(cptFormulaire('Changer de mot de passe',
    [{
      t: 'Changer', fn: (v, b) => cptOccupe(b, async () => {
        await COMPTES.changerMdp(v.ancien, v.nouveau);
        toast('Mot de passe changé.', 'ok'); route();
      }, 'Changement…')
    }],
    [{ k: 'ancien', t: 'Mot de passe actuel', type: 'password', auto: 'current-password' },
    { k: 'nouveau', t: 'Nouveau mot de passe', type: 'password', auto: 'new-password' }]));

  wrap.appendChild(jbox);

  if (moi.role === 'admin') wrap.appendChild(cptAdmin());
  wrap.appendChild(cptQuitter(moi));
  wrap.appendChild(cptAvertissement());
}

function cptRetard() {
  const box = h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', 'En attente d’envoi')));
  box.appendChild(h('p.muted', { style: { marginTop: 0 } },
    CPTN.enRetard() + " enregistrement(s) n’ont pas pu partir en ligne — ils sont "
    + "bien dans ce navigateur, et repartiront tout seuls à la prochaine connexion."));
  box.appendChild(h('div.row.wrap',
    h('button.btn.g', {
      onclick: e => cptOccupe(e.target, async () => {
        const n = await CPTN.rattraper();
        toast(n ? n + ' envoyé(s).' : "Toujours pas de réponse de la base.", n ? 'ok' : 'no');
        route();
      }, 'Envoi…')
    }, 'Envoyer maintenant')));
  return box;
}

function cptQuitter(moi) {
  const box = h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', EN_LIGNE ? 'Effacer tes affaires' : 'Supprimer ce compte')));
  if (EN_LIGNE) {
    box.appendChild(h('p.muted', { style: { marginTop: 0 } },
      "Efface tous tes personnages, tes cartes et ton journal, ici comme en ligne. "
      + "Le compte lui-même reste : pour le faire disparaître tout à fait, il faut passer "
      + "par le tableau de bord Supabase (Authentication → Users)."));
    box.appendChild(h('div.row.wrap', h('button.btn.d', {
      onclick: () => confirmer('Tout effacer',
        "Effacer tous tes personnages et toutes tes cartes, en ligne comme ici ? C’est définitif.",
        () => cptOccupe(null, async () => {
          await CPTN.viderTiroir(moi.id);
          const s = STORE._read(); s.chars = []; s.cartes = []; s.current = null; STORE._write();
          toast('Tout est effacé.', 'ok'); route();
        }))
    }, 'Effacer toutes mes données')));
  } else {
    box.appendChild(h('p.muted', { style: { marginTop: 0 } },
      "Le compte disparaît de cet appareil. Tu choisis si ses personnages et ses cartes partent avec."));
    box.appendChild(h('div.row.wrap',
      h('button.btn.d', {
        onclick: () => confirmer('Supprimer', 'Supprimer le compte et garder ses données dans le tiroir commun ?',
          () => { CPT.supprimer(moi.id, false); toast('Compte supprimé.', 'ok'); route(); })
      }, 'Supprimer le compte'),
      h('button.btn.d', {
        onclick: () => confirmer('Tout supprimer', 'Supprimer le compte ET tous ses personnages et cartes ? C’est définitif.',
          () => { CPT.supprimer(moi.id, true); toast('Compte et données supprimés.', 'ok'); route(); })
      }, 'Supprimer le compte et ses données')));
  }
  return box;
}

/* ---------- Le tableau de bord ---------- */

function cptAdmin() {
  const box = h('div.panel', { style: { marginBottom: '12px' } },
    h('div.panel-h', h('h3', 'Tableau de bord')));
  const tri = { par: 'vu' };
  const host = h('div', h('p.muted', { style: { margin: 0 } }, 'Lecture…'));
  let profils = [];

  const dessine = () => {
    clear(host);
    if (!profils.length) {
      host.appendChild(h('p.muted', { style: { margin: 0 } }, 'Aucun compte pour l’instant.'));
      return;
    }
    profils.slice().sort((a, b) =>
      tri.par === 'pseudo' ? String(a.pseudo).localeCompare(String(b.pseudo))
        : tri.par === 'personnages' ? b.personnages - a.personnages
          : tri.par === 'cartes' ? b.cartes - a.cartes
            : String(b.vu || '').localeCompare(String(a.vu || '')))
      .forEach(x => host.appendChild(cptFiche(x, recharger)));
  };

  const recharger = () => Promise.resolve(COMPTES.tableau()).then(l => { profils = l; dessine(); })
    .catch(e => { clear(host).appendChild(h('p.muted', { style: { margin: 0 } }, 'Lecture impossible : ' + e.message)); });

  const boutonsTri = [['vu', 'Dernière visite'], ['pseudo', 'Identifiant'],
  ['personnages', 'Personnages'], ['cartes', 'Cartes']]
    .map(([k, t]) => h('button.btn.g.xs' + (tri.par === k ? '.on' : ''),
      { 'data-tri': k, onclick: () => { tri.par = k; marquer(); dessine(); } }, t));
  const marquer = () => boutonsTri.forEach(b =>
    b.classList.toggle('on', b.getAttribute('data-tri') === tri.par));

  box.appendChild(h('div.row.wrap.cpt-tri', { style: { marginBottom: '10px' } },
    h('span.muted', { style: { fontSize: '13px' } }, 'Trier par :'), ...boutonsTri,
    h('div.sp'),
    h('button.btn.g.xs', { onclick: e => cptOccupe(e.target, recharger, '…') }, 'Rafraîchir')));
  box.appendChild(host);
  recharger();

  /* Le tiroir commun : ce qu'ont laissé les visiteurs sans compte, ici. */
  if (!EN_LIGNE) {
    let commun = null;
    try { commun = JSON.parse(localStorage.getItem(STORE.KEY) || 'null'); } catch (e) { }
    if (commun && ((commun.chars || []).length || (commun.cartes || []).length)) {
      box.appendChild(h('div.uv-fiche',
        h('h3', 'Sans compte — tiroir commun'),
        h('div.ct', h('p', { style: { margin: 0 } },
          (commun.chars || []).length + ' personnage(s), ' + (commun.cartes || []).length + ' carte(s) : '
          + (commun.chars || []).map(c => c.nom || 'Sans nom').join(', ')))));
    }
  }
  return box;
}

function cptFiche(x, recharger) {
  const moi = COMPTES.actif();
  const soi = moi && x.id === moi.id;
  const telecharger = (nom, objet) => {
    const b = new Blob([JSON.stringify(objet, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(b), download: nom });
    document.body.appendChild(a); a.click(); a.remove();
  };

  const actions = h('div.row.wrap', { style: { marginTop: '10px' } },
    h('button.btn.g.sm', {
      onclick: e => cptOccupe(e.target, async () => {
        const d = EN_LIGNE ? await CPTN.exporter(x.id)
          : JSON.parse(localStorage.getItem(STORE.KEY + ':' + x.id) || '{}');
        telecharger(String(x.pseudo).replace(/[^\w\-]+/g, '_') + '.json', d);
      }, 'Export…')
    }, 'Exporter ses données'));

  if (EN_LIGNE && !soi) {
    actions.appendChild(h('button.btn.g.sm', {
      onclick: e => cptOccupe(e.target, async () => {
        await CPTN.changerRole(x.id, x.role === 'admin' ? 'joueur' : 'admin');
        toast(x.pseudo + (x.role === 'admin' ? ' redevient joueur.' : ' passe administrateur.'), 'ok');
        await recharger();
      }, '…')
    }, x.role === 'admin' ? 'Retirer l’administration' : 'Faire administrateur'));
    actions.appendChild(h('button.btn.d.sm', {
      onclick: () => confirmer('Effacer',
        `Effacer tous les personnages et toutes les cartes de « ${x.pseudo} » ? C’est définitif. Le compte, lui, reste.`,
        () => cptOccupe(null, async () => {
          await CPTN.viderTiroir(x.id); toast('Données effacées.', 'ok'); await recharger();
        }))
    }, 'Effacer ses données'));
  }
  if (!EN_LIGNE && x.role !== 'admin') {
    actions.appendChild(h('button.btn.d.sm', {
      onclick: () => confirmer('Supprimer', `Supprimer le compte « ${x.pseudo} » et ses données ?`,
        () => { CPT.supprimer(x.id, true); toast('Compte supprimé.', 'ok'); route(); })
    }, 'Supprimer'));
  }

  return h('div.uv-fiche',
    h('h3', x.pseudo + (x.role === 'admin' ? ' — administrateur' : '')),
    h('div.ct',
      h('div.ident',
        h('span', h('b', 'Créé : '), dateFr(x.cree)),
        h('span', h('b', 'Vu : '), dateFr(x.vu)),
        h('span', h('b', 'Personnages : '), String(x.personnages)),
        h('span', h('b', 'Cartes : '), String(x.cartes)),
        x.octets ? h('span', h('b', 'Place : '), Math.round(x.octets / 1024) + ' Ko') : null),
      x.noms.length ? h('p', { style: { margin: '0 0 6px' } },
        h('b', 'Personnages : '), x.noms.join(', ')) : null,
      x.nomsCartes.length ? h('p', { style: { margin: '0 0 6px' } },
        h('b', 'Cartes : '), x.nomsCartes.join(', ')) : null,
      (x.journal || []).length
        ? h('div.rz-comp', ...x.journal.map(e => h('div.rz-l',
          h('span.n', String(e.a).replace(/-/g, ' ') + (e.q ? ' — ' + e.q : '')),
          h('i', dateFr(e.t)))))
        : h('p.muted', { style: { margin: 0 } }, 'Aucune activité.'),
      actions));
}

/* ---------- Ce qu'il faut savoir ---------- */

function cptAvertissement() {
  const bloc = h('details.entry.apropos', { style: { marginTop: '12px' } },
    h('summary', 'Ce que ces comptes font, et ne font pas'));
  const ct = h('div.ct.prose', { style: { maxWidth: 'none' } });
  bloc.appendChild(ct);

  if (EN_LIGNE) {
    ct.appendChild(h('p', h('b', 'Les données suivent.'), " Tes personnages et tes cartes sont "
      + "enregistrés dans une base en ligne : tu les retrouves sur ton téléphone, sur un autre "
      + "ordinateur, chez quelqu’un d’autre. Le navigateur en garde une copie, pour que le site "
      + "continue de marcher quand le réseau est mauvais."));
    ct.appendChild(h('p', h('b', 'Le mot de passe est vérifié par le serveur'), " et n’est jamais "
      + "enregistré en clair. Il te faut six caractères au moins. Prends-en un que tu n’utilises "
      + "nulle part ailleurs : ce site est une aide de jeu, pas une banque."));
    ct.appendChild(h('p', h('b', 'Personne ne lit chez toi.'), " Ce n’est pas le site qui le décide, "
      + "c’est la base : elle refuse de montrer une ligne à qui n’en est pas le propriétaire. "
      + "Seul le compte administrateur voit l’ensemble."));
    ct.appendChild(h('p', h('b', 'Pas d’adresse électronique demandée.'), " Le site en fabrique une, "
      + "invisible, à partir de l’identifiant, parce que la base en réclame une. Aucun courrier "
      + "n’est jamais envoyé — ce qui veut dire aussi qu’un mot de passe oublié ne peut pas être "
      + "renvoyé : c’est l’administrateur qui dépanne."));
    ct.appendChild(h('p', { style: { marginBottom: 0 } }, h('b', 'Le projet peut s’endormir.'),
      " Une base gratuite se met en veille après une semaine sans la moindre visite. Elle se "
      + "réveille d’un clic depuis le tableau de bord Supabase. D’ici là, le site marche quand "
      + "même : il se sert de la copie gardée dans le navigateur."));
  } else {
    ct.appendChild(h('p', h('b', 'Ils rangent, ils ne protègent pas.'), " Ce fichier n’a pas de "
      + "serveur : tout est enregistré dans le navigateur. Un compte sépare tes affaires de celles "
      + "des autres personnes qui se servent du même appareil, et c’est tout."));
    ct.appendChild(h('p', h('b', 'Le mot de passe n’est pas stocké en clair'), " — on n’en garde "
      + "qu’une empreinte salée, calculée soixante mille fois. Mais quelqu’un qui a la main sur le "
      + "navigateur peut ouvrir le tiroir sans passer par la page de connexion."));
    ct.appendChild(h('p', { style: { marginBottom: 0 } }, h('b', 'Exporte.'), " C’est la seule vraie "
      + "sauvegarde : un effacement des données de navigation emporte comptes et personnages."));
  }
  return bloc;
}


/* ==================== app.js ==================== */
/* ============================================================
   AMORÇAGE
   Construit l'ossature commune à toutes les pages (rail de navigation,
   barre de titre, pied de page), charge les tables du livre, puis
   affiche la section demandée par <body data-page="…">.
   ============================================================ */
'use strict';

/* Les fichiers de data/ à charger avant le premier rendu */
const DATA_FILES = [
  'skills', 'rules_skills', 'advantages', 'defects', 'annexes', 'lifepath', 'crimes',
  'weapons', 'armor', 'ammo', 'weapon_accessories', 'equipment', 'cyberware',
  'cyber_rules', 'martial_arts', 'rules', 'fiche_layout', 'drugs_rules',
  'net_programs', 'net_hardware', 'net_rules', 'univers'
];

/** Les pastilles et le logotype sont découpés dans le PDF du livre et posés en variables CSS */
const orn = rev => h('span.orn' + (rev ? '.rev' : ''), { 'aria-hidden': 'true' });

function setTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const b = $('#themeBtn'); if (b) b.textContent = t === 'nuit' ? 'Nuit' : 'Papier';
  STORE.setPref('theme', t);
}

/** Le rail, la barre de titre et le pied de page, identiques sur toutes les pages */
function construireInterface() {
  const rail = h('div#rail',
    h('div.brand',
      h('a.logo', { href: 'index.html', role: 'img', 'aria-label': 'Cyberpunk : New Dawn' }),
      h('button#themeBtn.themer', {
        title: 'Basculer entre le rendu papier du livre et un fond sombre pour jouer le soir',
        onclick: () => setTheme(document.documentElement.getAttribute('data-theme') === 'nuit' ? 'papier' : 'nuit')
      }, 'Papier')),
    h('nav', ...NAV.map(n => h('a' + (n.r === PAGE ? '.on' : ''), {
      href: lien(n.r), dataset: { r: n.r }, title: n.t
    }, h('span.ic', n.ic), h('span.lg', n.t), h('span.sm', n.s))))
  );
  const main = h('div#main',
    h('div.topbar', h('h1#topTitle', 'Accueil'), h('div.sp'), h('div#topWho.who')),
    h('div#view.view')
  );
  const foot = h('div#pagefoot', orn(), h('span#footLabel.pn', 'Cyberpunk : New Dawn'), orn(true));
  document.body.appendChild(h('div#app', rail, main, foot));
  document.body.appendChild(h('div#toasts'));
}

/** Charge les tables du livre dans DB */
async function chargerDonnees() {
  // version hors ligne : les tables sont déjà dans la page
  const inclus = document.querySelectorAll('script[type="application/json"][data-db]');
  if (inclus.length) {
    inclus.forEach(s => { DB[s.dataset.db] = JSON.parse(s.textContent); });
    return;
  }
  const reponses = await Promise.all(DATA_FILES.map(n =>
    fetch('data/' + n + '.json').then(r => {
      if (!r.ok) throw new Error(n + '.json — ' + r.status);
      return r.json();
    })));
  DATA_FILES.forEach((n, i) => { DB[n] = reponses[i]; });
}

/** Message affiché si les données n'ont pas pu être chargées */
function erreurChargement(e) {
  const host = $('#view');
  if (!host) return;
  clear(host);
  host.appendChild(h('div.panel',
    h('div.panel-h', h('h3', 'Les tables du livre n’ont pas pu être chargées')),
    h('p', "Le site lit ses données dans le dossier ", h('code', 'data/'), ". Elles n'ont pas pu être récupérées : ",
      h('b', String(e && e.message || e))),
    h('p.muted', { style: { marginBottom: 0 } },
      "Si tu as ouvert le fichier par un double-clic depuis ton disque, c'est normal : les navigateurs "
      + "interdisent la lecture de fichiers voisins en accès direct. Passe par un petit serveur local "
      + "(python -m http.server), par GitHub Pages, ou utilise la version hors ligne en un seul fichier "
      + "fournie dans le dossier hors-ligne/.")));
}

(async function demarrer() {
  construireInterface();
  setTheme(STORE.prefs().theme || 'papier');
  if (MONO && !location.hash) location.hash = '/accueil';
  try { await chargerDonnees(); }
  catch (e) { erreurChargement(e); return; }
  route();
})();
