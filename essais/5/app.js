'use strict';
// Vols Japon, essai 5 « Tableau des départs » : affiche le dernier relevé (data.json) façon panneau d'aéroport.

const SEUIL = 1100; // prix par personne, valise comprise, sous lequel le conseil est de réserver

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = n => nf.format(n) + ' €';
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const sur = u => typeof u === 'string' && /^https:\/\//.test(u);
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, txt) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (txt != null) e.textContent = txt; return e; };
const dUTC = iso => new Date(iso + 'T12:00:00Z');
const fmt = (o, d) => new Intl.DateTimeFormat('fr-FR', o).format(d);
const jourLong = iso => fmt({ timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }, dUTC(iso));
const jourCourt = iso => fmt({ timeZone: 'UTC', day: 'numeric', month: 'short' }, dUTC(iso));
const quand = d => fmt({ timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, new Date(d));
const quandCourt = d => fmt({ timeZone: 'Europe/Paris', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, new Date(d));
const maj1 = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

const CODES = { Tokyo: 'TYO', Osaka: 'OSA', Nagoya: 'NGO', Fukuoka: 'FUK', Sapporo: 'SPK' };
const code = v => CODES[v] || String(v || '—').slice(0, 3).toUpperCase();
const codeOffre = o => !o.ville_retour || o.ville_retour === o.ville_arrivee ? code(o.ville_arrivee) : code(o.ville_arrivee) + '–' + code(o.ville_retour);

// Icônes maison : traits simples, bouts arrondis
const ICO = {
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  attente: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  stop: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9v6M14.5 9v6"/>',
  ext: '<path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/>',
  alerte: '<path d="M12 4.5l8.5 15h-17z"/><path d="M12 10.5v3.5M12 17v.01"/>',
  valise: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M9.5 8V5.5h5V8"/>',
  baisse: '<path d="M12 5v14M6.5 13.5L12 19l5.5-5.5"/>',
  hausse: '<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/>',
  egal: '<path d="M6 10h12M6 14h12"/>',
  point: '<circle cx="12" cy="12" r="3"/>',
  horloge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12h3.5"/>',
  etoile: '<path d="M12 4.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z"/>',
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICO[n] || ''}</svg>`;
const avecIco = (e, n, txt) => { e.innerHTML = ico(n); e.append(el('span', null, txt)); return e; };
const lien = (txt, href, cls) => { const a = avecIco(el('a', cls), 'ext', txt); a.append(a.firstChild); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };

let donnees = null, dernierChargement = 0, majAffichee = null, forcer = false, grapheSale = true;
let villeChoisie = 'toutes';

document.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });

// ---------- Volets rotatifs (split-flap) ----------
const chiffre = () => String(Math.floor(Math.random() * 10));
function flaps(box, valeur, { tours = 8, pas = 2, delai = 0, anime = true } = {}) {
  const jeton = box._jeton = {};
  box.replaceChildren();
  const cases = [];
  for (const c of nf.format(valeur)) {
    if (/\d/.test(c)) { const f = el('span', 'flap'); const t = el('span', 'flap-c', c); f.append(t); box.append(f); cases.push([t, c]); }
    else box.append(el('span', 'flap-sep'));
  }
  if (!anime) return;
  if (reduit.matches) { box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease', delay: delai / 3 }); return; }
  cases.forEach(([t, fin], i) => {
    let n = tours + i * pas;
    t.textContent = chiffre();
    const tour = () => {
      if (box._jeton !== jeton) return;
      n--;
      t.textContent = n > 0 ? chiffre() : fin;
      t.animate([{ transform: 'rotateX(80deg)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 90, easing: EASE });
      if (n > 0) setTimeout(tour, 60);
    };
    setTimeout(tour, delai + i * 40);
  });
}

// ---------- Données ----------
async function charger() {
  const b = $('actualiser');
  b.disabled = true; b.classList.add('tourne');
  try {
    const r = await fetch('../../data.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    donnees = await r.json();
    dernierChargement = Date.now();
    $('erreur').hidden = true;
    afficher();
  } catch (e) {
    $('erreur').textContent = donnees ? 'Hors connexion : prix de la dernière ouverture.' : 'Impossible de charger les prix. Vérifie ta connexion, puis actualise.';
    $('erreur').hidden = false;
    if (!donnees) { $('maj').textContent = 'Pas de prix pour l\'instant.'; $('liste-offres').replaceChildren(el('li', 'vide', 'Les offres s\'afficheront ici.')); }
  } finally {
    b.disabled = false; b.classList.remove('tourne'); forcer = false;
  }
}

function afficher() {
  const r = (donnees.releve || [])[0] || null;
  const offres = (donnees.offres || []).filter(o => o && isFinite(+o.prix_pp));
  const anime = forcer || (r ? r.maj : null) !== majAffichee;
  majAffichee = r ? r.maj : null;
  afficherConseil(r, offres, anime);
  afficherOffres(offres, anime);
  afficherEvolution(r);
  afficherCalendrier();
  afficherInfos(r);
}

// ---------- Conseil ----------
const VERDICTS = {
  acheter: { mot: 'Achète', ico: 'ok' },
  surveiller: { mot: 'Patiente un peu', ico: 'attente' },
  attendre: { mot: 'Attends', ico: 'stop' },
};

function afficherConseil(r, offres, anime) {
  const box = $('conseil');
  box.removeAttribute('aria-busy');
  if (!r) {
    $('maj').textContent = 'Aucune recherche pour l\'instant.';
    avecIco($('verdict'), 'attente', 'En attente');
    $('hero-txt').textContent = 'Pas encore de prix';
    return;
  }
  const v = VERDICTS[r.verdict] ? r.verdict : 'surveiller';
  box.dataset.verdict = v;
  avecIco($('verdict'), VERDICTS[v].ico, VERDICTS[v].mot);
  $('maj').textContent = `Mis à jour ${quand(r.maj)}` + (r.prochaine ? ` · prochaine ${r.prochaine}` : '');

  const pp = +r.meilleur_pp;
  const tot = $('total');
  tot.replaceChildren();
  if (isFinite(pp) && pp > 0) {
    $('hero-txt').textContent = `${eur(pp)} par personne`;
    flaps($('hero-flaps'), pp, { tours: 10, pas: 3, anime });
    if (r.meilleur_total) tot.append(el('b', null, eur(r.meilleur_total)), ' pour vous 3 · ');
    const e = SEUIL - pp;
    tot.append(el('span', 'ecart ' + (e >= 0 ? 'sous' : 'dessus'), e > 0 ? `${eur(e)} sous ton seuil` : e === 0 ? 'pile à ton seuil' : `${eur(-e)} au-dessus du seuil`));
  }

  const o = offres.find(x => x.trajet === r.trajet && x.dates === r.dates) || offres[0] || null;
  const tr = $('trajet');
  tr.replaceChildren();
  if (r.trajet) {
    const c = o && o.trajet === r.trajet ? codeOffre(o) : code(String(r.trajet).split(/⇄|→/).pop().trim());
    const txt = el('span', 't-txt');
    txt.append(el('b', null, r.trajet), el('span', null, [r.dates, r.compagnie].filter(Boolean).join(' · ')));
    tr.append(el('span', 't-code', c), txt);
  }

  const ev = $('evo');
  const d = r.evolution_pp;
  let nom = 'point', t = 'Première recherche', cls = 't-evo';
  if (d === 0) { nom = 'egal'; t = 'Stable depuis la dernière recherche'; }
  else if (d != null && isFinite(+d)) { nom = d < 0 ? 'baisse' : 'hausse'; cls += d < 0 ? ' baisse' : ' hausse'; t = `${d < 0 ? '−' : '+'}${eur(Math.abs(d))} depuis la dernière recherche`; }
  if (r.plus_bas_pp) t += ` · plus bas vu : ${eur(r.plus_bas_pp)}`;
  ev.className = cls;
  avecIco(ev, nom, t);

  const a = $('actions');
  a.replaceChildren();
  if (sur(r.lien)) a.append(lien('Voir l\'offre', r.lien, 'btn prim press'));
  if (o) {
    const b = el('button', 'btn press', 'Détails');
    b.type = 'button';
    b.addEventListener('click', () => ouvrirFeuille(o, b));
    a.append(b);
  }
  if (o && sur(o.lien_kayak)) a.append(lien('Kayak', o.lien_kayak, 'btn press'));
}

// ---------- Offres ----------
function puces(o) {
  const p = [];
  const al = String(o.alerte || '');
  if (al) p.push(['warn', 'alerte', /longue escale/i.test(al) ? 'Escale longue' : al.length > 26 ? 'À lire' : al]);
  const val = String(o.valise || '');
  if (/en plus/i.test(val)) p.push(['warn', 'valise', +o.frais_valise_pp > 0 ? `Valise +${eur(+o.frais_valise_pp)} comptée` : 'Valise en plus']);
  else if (/vérifier/i.test(val)) p.push(['', 'valise', 'Valise à vérifier']);
  if (o.avis_google) p.push(['bien', 'etoile', /bas/i.test(o.avis_google) ? 'Prix bas selon Google' : 'Avis Google']);
  return p;
}

function afficherOffres(offres, anime) {
  const ol = $('liste-offres');
  $('entete').hidden = !offres.length;
  if (!offres.length) { ol.replaceChildren(el('li', 'vide', 'Pas encore d\'offre vérifiée. Reviens après la prochaine recherche.')); return; }
  const best = Math.min(...offres.map(o => +o.prix_pp));
  ol.replaceChildren(...offres.map((o, i) => {
    const li = el('li');
    const b = el('button', 'ligne');
    b.type = 'button';
    const pp = +o.prix_pp, rang = o.rang || i + 1, sous = pp <= SEUIL;
    b.setAttribute('aria-label', `Offre ${rang} : ${o.trajet || ''}, ${o.dates || ''}, ${o.compagnie || ''}, ${eur(pp)} par personne${sous ? ', sous ton seuil' : ''}. Voir le détail.`);

    const r = el('span', 'l-rang', String(rang).padStart(2, '0'));
    r.setAttribute('aria-hidden', 'true');
    if (sous) r.append(el('span', 'pt'));

    const m = el('span', 'l-mil');
    m.setAttribute('aria-hidden', 'true');
    const un = el('span', 'l-un');
    un.append(el('span', 'l-code', o.ville_arrivee ? codeOffre(o) : code(String(o.trajet || '').split(/⇄|→/).pop().trim())), el('span', 'l-dates', [o.dates, o.jours ? o.jours + ' j' : ''].filter(Boolean).join(' · ')));
    m.append(un, el('span', 'l-cie', [o.compagnie, o.escales].filter(Boolean).join(' · ')));
    const pc = el('span', 'puces');
    for (const [c, n, t] of puces(o)) pc.append(avecIco(el('span', 'puce ' + c), n, t));
    m.append(pc);

    const px = el('span', 'l-prix');
    px.setAttribute('aria-hidden', 'true');
    const ligne = el('span', 'l-px');
    const f = el('span', 'flaps petit');
    ligne.append(f, el('span', 'l-eur', '€'));
    const diff = pp - best;
    px.append(ligne, el('span', 'l-diff' + (diff === 0 ? ' best' : ''), diff === 0 ? 'le moins cher' : `+${eur(diff)}`));
    flaps(f, pp, { tours: 5, pas: 2, delai: 260 + i * 70, anime });

    b.append(r, m, px);
    b.addEventListener('click', () => ouvrirFeuille(o, b));
    li.append(b);
    return li;
  }));
}

// ---------- Feuille du bas : détail d'une offre ----------
let retourFocus = null, fermeture = null;

function groupe(titre, lignes) {
  const frag = document.createDocumentFragment();
  if (!lignes.length) return frag;
  const ul = el('ul', 'groupe');
  ul.append(...lignes);
  frag.append(el('h3', null, titre), ul);
  return frag;
}
function info(cls, n, txt) { const li = el('li', 'info ' + cls); li.innerHTML = ico(n); li.append(el('span', null, txt)); return li; }

function ouvrirFeuille(o, depuis) {
  $('f-code').textContent = o.ville_arrivee ? codeOffre(o) : '—';
  $('f-titre').textContent = o.trajet || 'Offre';
  $('f-sous').textContent = [o.dates, o.jours ? o.jours + ' jours' : '', o.compagnie].filter(Boolean).join(' · ');
  const c = $('f-corps');
  c.replaceChildren();

  const p = el('p', 'f-prix');
  const fl = el('span', 'flaps moyen');
  fl.setAttribute('aria-hidden', 'true');
  flaps(fl, +o.prix_pp, { tours: 4, pas: 1, delai: 140, anime: true });
  const eu = el('span', 'hero-eur', '€');
  eu.setAttribute('aria-hidden', 'true');
  p.append(el('span', 'vh', `${eur(o.prix_pp)} par personne`), fl, eu);
  const pl = el('p', 'f-prix-l');
  if (o.prix_total) pl.append(el('b', null, eur(o.prix_total)), ' pour vous 3');
  if (o.vendeur) pl.append(` chez ${o.vendeur}`);
  c.append(p, pl);

  const savoir = [];
  if (o.alerte) for (const a of String(o.alerte).split(' · ')) savoir.push(info('warn', 'alerte', a));
  if (o.avis_google) savoir.push(info('bien', 'etoile', o.avis_google));
  c.append(groupe('À savoir', savoir));

  const vols = [];
  for (const [nom, vol, duree] of [['Aller', o.vol_aller, o.duree_aller], ['Retour', o.vol_retour, o.duree_retour]]) {
    if (!vol) continue;
    const li = el('li', 'vol');
    li.append(el('b', null, nom), el('code', null, vol));
    if (duree) li.append(el('span', null, 'Durée ' + duree));
    vols.push(li);
  }
  if (!vols.length) vols.push(info('', 'horloge', 'Horaires pas encore vérifiés : ouvre l\'offre pour les voir.'));
  if (o.escales) vols.push(info('', 'point', maj1(o.escales)));
  c.append(groupe('Vols', vols));

  const cmp = [];
  const ligneCmp = (nom, sous, prix) => {
    const li = el('li', 'cmp');
    const t = el('span', 'r-txt');
    t.append(el('b', null, nom));
    if (sous) t.append(el('span', null, sous));
    const d = +prix - +o.prix_pp;
    const pr = el('span', 'cmp-p');
    pr.append(el('b', null, eur(+prix)), el('span', null, d === 0 ? 'même prix' : (d > 0 ? '+' : '−') + eur(Math.abs(d))));
    li.append(t, pr);
    return li;
  };
  cmp.push(ligneCmp(o.vendeur || 'Prix vérifié', 'Prix retenu', o.prix_pp));
  if (o.prix_compagnie_pp != null && o.vendeur !== o.compagnie) cmp.push(ligneCmp(`En direct chez ${o.compagnie || 'la compagnie'}`, '', o.prix_compagnie_pp));
  if (o.kayak_pp != null) cmp.push(ligneCmp('Kayak', o.kayak_valise || '', o.kayak_pp));
  c.append(groupe('Comparer', cmp));

  const val = String(o.valise || '');
  if (val) {
    const t = `Valise ${val}` + (+o.frais_valise_pp > 0 ? ` · ${eur(+o.frais_valise_pp)} par personne, déjà compté` : '');
    c.append(groupe('Bagage', [info(/vérifier|en plus/i.test(val) ? 'warn' : 'bien', 'valise', t)]));
  }

  const act = el('div', 'f-actions');
  if (sur(o.lien)) act.append(lien('Voir l\'offre', o.lien, 'btn prim press'));
  if (sur(o.lien_kayak)) act.append(lien('Kayak', o.lien_kayak, 'btn press'));
  if (act.children.length) c.append(act);

  const wrap = $('feuille-wrap'), f = $('feuille');
  clearTimeout(fermeture);
  retourFocus = depuis || null;
  f.style.transform = '';
  f.scrollTop = 0;
  wrap.hidden = false;
  $('app').inert = true;
  document.documentElement.classList.add('bloque');
  void f.offsetHeight; // fixe l'état de départ pour que la transition joue
  wrap.classList.add('ouvert');
  f.focus({ preventScroll: true });
}

function fermerFeuille() {
  const wrap = $('feuille-wrap'), f = $('feuille');
  if (wrap.hidden || !wrap.classList.contains('ouvert')) return;
  wrap.classList.remove('ouvert');
  f.style.transition = '';
  f.style.transform = '';
  $('app').inert = false;
  document.documentElement.classList.remove('bloque');
  fermeture = setTimeout(() => { wrap.hidden = true; }, reduit.matches ? 220 : 300);
  if (retourFocus) retourFocus.focus({ preventScroll: true });
}

$('voile').addEventListener('click', fermerFeuille);
$('f-fermer').addEventListener('click', fermerFeuille);
document.addEventListener('keydown', e => { if (e.key === 'Escape') fermerFeuille(); });

// Glisser vers le bas pour fermer : un petit coup rapide suffit, et ça freine vers le haut
let glisse = null;
const tete = $('f-tete');
tete.addEventListener('pointerdown', e => {
  if (glisse || e.target.closest('button') || reduit.matches) return;
  glisse = { y: e.clientY, t: Date.now(), dy: 0, id: e.pointerId };
  tete.setPointerCapture(e.pointerId);
  $('feuille').style.transition = 'none';
});
tete.addEventListener('pointermove', e => {
  if (!glisse || e.pointerId !== glisse.id) return;
  const dy = e.clientY - glisse.y;
  glisse.dy = dy;
  $('feuille').style.transform = `translateY(${dy < 0 ? -Math.sqrt(-dy) * 2 : dy}px)`;
});
const lacher = e => {
  if (!glisse || e.pointerId !== glisse.id) return;
  const { dy, t } = glisse;
  glisse = null;
  const f = $('feuille');
  f.style.transition = '';
  const vitesse = Math.abs(dy) / Math.max(1, Date.now() - t);
  if (dy > 120 || (dy > 12 && vitesse > 0.11)) fermerFeuille();
  else f.style.transform = '';
};
tete.addEventListener('pointerup', lacher);
tete.addEventListener('pointercancel', lacher);

// ---------- Évolution ----------
function historique() {
  return (donnees.historique || []).map(h => ({ t: new Date(h.date), v: +h.meilleur_pp, trajet: h.trajet, dates: h.dates }))
    .filter(h => !isNaN(h.t) && isFinite(h.v) && h.v > 0).sort((a, b) => a.t - b.t);
}

function afficherEvolution(r) {
  const st = $('stats');
  const h = historique();
  const tuiles = [];
  if (r && isFinite(+r.meilleur_pp)) tuiles.push([eur(+r.meilleur_pp), 'Ce relevé']);
  if (r && r.plus_bas_pp) tuiles.push([eur(+r.plus_bas_pp), 'Plus bas vu']);
  tuiles.push([String(r && r.nb_recherches != null ? r.nb_recherches : h.length), 'Recherches']);
  st.replaceChildren(...tuiles.map(([v, l]) => { const d = el('div', 'stat'); d.append(el('b', null, v), el('span', null, l)); return d; }));
  grapheSale = true;
  if (!$('p-evolution').hidden) afficherGraphe(true);
}

function graduation(min, max, n) {
  const brut = (max - min) / n || 1;
  const p = Math.pow(10, Math.floor(Math.log10(brut)));
  const f = brut / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
const largeurTexte = (svg, texte, cls) => { const t = s('text', { class: cls }, texte); svg.append(t); const w = t.getComputedTextLength() || texte.length * 7; t.remove(); return w; };

function afficherGraphe(animer) {
  if (!donnees) return;
  grapheSale = false;
  const box = $('graphe');
  const lignes = historique();
  box.replaceChildren();
  if (!lignes.length) { box.append(el('p', 'vide', 'Pas encore de mesure.')); $('graphe-detail').textContent = ''; return; }
  const W = Math.max(260, box.clientWidth - 16 || 320), H = 196;
  const vals = lignes.map(l => l.v);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img',
    'aria-label': `Meilleur prix par personne à chaque recherche : ${lignes.length} mesure${lignes.length > 1 ? 's' : ''}, de ${eur(Math.min(...vals))} à ${eur(Math.max(...vals))}, dernière ${eur(vals[vals.length - 1])}. Seuil : ${eur(SEUIL)}.` });
  box.append(svg);
  let lo = Math.min(...vals, SEUIL), hi = Math.max(...vals, SEUIL);
  const marge = Math.max(30, (hi - lo) * 0.15);
  const pas = graduation(lo - marge, hi + marge, 4);
  lo = Math.floor((lo - marge) / pas) * pas; hi = Math.ceil((hi + marge) / pas) * pas;
  const ticks = []; for (let v = lo; v <= hi + 1e-6; v += pas) ticks.push(v);
  const fin = lignes[lignes.length - 1];
  const m = { l: Math.max(...ticks.map(v => largeurTexte(svg, nf.format(v), 'axe'))) + 10, r: largeurTexte(svg, eur(fin.v), 'valeur') + 14, t: 10, b: 24 };
  let t0 = +lignes[0].t, t1 = +fin.t;
  if (t0 === t1) { t0 -= 12 * 3600e3; t1 += 12 * 3600e3; }
  const x = t => m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r);
  const y = v => H - m.b - (v - lo) / (hi - lo) * (H - m.t - m.b);
  for (const v of ticks) {
    svg.append(s('line', { class: 'grille', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }));
    svg.append(s('text', { class: 'axe', x: m.l - 8, y: y(v), dy: '0.32em', 'text-anchor': 'end' }, nf.format(v)));
  }
  svg.append(s('line', { class: 'reference', x1: m.l, x2: W - m.r, y1: y(SEUIL), y2: y(SEUIL) }));
  svg.append(s('text', { class: 'ref-txt', x: m.l + 4, y: y(SEUIL) - 6 }, 'seuil ' + eur(SEUIL)));
  const nbX = Math.max(2, Math.floor((W - m.l - m.r) / 110));
  const xt = lignes.length <= nbX ? [...new Set(lignes.map(l => +l.t))] : Array.from({ length: nbX }, (_, i) => t0 + i * (t1 - t0) / (nbX - 1));
  const vus = [];
  for (const t of xt) {
    if (vus.some(u => Math.abs(x(u) - x(t)) < 90)) continue;
    vus.push(t);
    svg.append(s('text', { class: 'axe', x: x(t), y: H - 4, 'text-anchor': 'middle' }, quandCourt(t)));
  }
  if (lignes.length > 1) {
    const d = lignes.map((l, i) => `${i ? 'L' : 'M'}${x(+l.t).toFixed(1)},${y(l.v).toFixed(1)}`).join('');
    svg.append(s('path', { class: 'aire', d: `${d}L${x(+fin.t).toFixed(1)},${H - m.b}L${x(+lignes[0].t).toFixed(1)},${H - m.b}Z` }));
    const courbe = s('path', { class: 'courbe', d });
    svg.append(courbe);
    if (animer && !reduit.matches && courbe.getTotalLength) {
      const L = courbe.getTotalLength();
      courbe.animate([{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 }], { duration: 600, easing: EASE });
    }
  }
  let choisi = null;
  const detail = (l, pt) => {
    if (choisi) choisi.classList.remove('choisi');
    pt.classList.add('choisi'); choisi = pt;
    $('graphe-detail').textContent = `${eur(l.v)} par personne · ${[l.trajet, l.dates].filter(Boolean).join(', ')} · recherche du ${quandCourt(l.t)}` + (lignes.length < 3 ? ' · la courbe se remplit à chaque recherche' : '');
  };
  let dernierPt = null;
  lignes.forEach((l, i) => {
    const pt = s('circle', { class: 'point', cx: x(+l.t), cy: y(l.v), r: i === lignes.length - 1 ? 5.5 : 4 });
    svg.append(pt);
    const z = s('circle', { class: 'zone', cx: x(+l.t), cy: y(l.v), r: 22 });
    z.addEventListener('click', () => detail(l, pt));
    svg.append(z);
    dernierPt = pt;
  });
  svg.append(s('text', { class: 'valeur', x: x(+fin.t) + 10, y: y(fin.v), dy: '0.32em' }, eur(fin.v)));
  detail(fin, dernierPt);
}

// ---------- Calendrier ----------
function calendrier() {
  return (donnees.calendrier || []).filter(d => d && d.ville && /^\d{4}-\d\d-\d\d$/.test(d.depart) && isFinite(+d.prix_pp) && +d.prix_pp > 0);
}

function afficherCalendrier() {
  const lignes = calendrier();
  const zones = ['villes', 'cal', 'legende', 'par-ville'];
  if (!lignes.length) {
    zones.forEach(id => { $(id).hidden = true; });
    document.querySelector('.cal-sem').hidden = true;
    $('cal-detail').textContent = 'Pas encore de calendrier : il se remplit à la prochaine recherche.';
    return;
  }
  zones.forEach(id => { $(id).hidden = false; });
  document.querySelector('.cal-sem').hidden = false;
  const villes = [...new Set(lignes.map(d => d.ville))];
  if (villeChoisie !== 'toutes' && !villes.includes(villeChoisie)) villeChoisie = 'toutes';

  const vb = $('villes');
  vb.replaceChildren(...['toutes', ...villes].map(v => {
    const b = el('button', 'chip', v === 'toutes' ? 'Toutes' : v);
    b.type = 'button';
    b.dataset.ville = v;
    b.setAttribute('aria-pressed', String(v === villeChoisie));
    b.addEventListener('click', () => choisirVille(v));
    return b;
  }));

  const pv = $('par-ville');
  const meilleurs = villes.map(v => lignes.filter(d => d.ville === v).reduce((a, b) => +b.prix_pp < +a.prix_pp ? b : a)).sort((a, b) => a.prix_pp - b.prix_pp);
  pv.replaceChildren(...meilleurs.map(d => {
    const li = el('li');
    li.style.padding = '0';
    const b = el('button', 'rangee');
    b.type = 'button';
    b.style.padding = '8px 16px';
    b.style.gap = '12px';
    const t = el('span', 'r-txt');
    t.append(el('b', null, d.ville), el('span', null, `${maj1(jourLong(d.depart))} · ${d.jours} jours`));
    b.append(el('span', 't-code', code(d.ville)), t, el('span', 'r-prix' + (+d.prix_pp <= SEUIL ? ' sous' : ''), eur(+d.prix_pp)));
    b.setAttribute('aria-label', `${d.ville} : meilleur départ ${jourLong(d.depart)}, ${eur(+d.prix_pp)} par personne. Afficher cette ville.`);
    b.addEventListener('click', () => { choisirVille(d.ville, d.depart); $('cal').scrollIntoView({ block: 'center', behavior: reduit.matches ? 'auto' : 'smooth' }); });
    li.append(b);
    return li;
  }));
  dessinerCal();
}

function choisirVille(v, jour) {
  villeChoisie = v;
  $('villes').querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ville === v)));
  dessinerCal(jour);
}

function dessinerCal(jourVoulu) {
  const lignes = calendrier();
  const parJour = new Map();
  for (const d of lignes) {
    if (villeChoisie !== 'toutes' && d.ville !== villeChoisie) continue;
    const a = parJour.get(d.depart);
    if (!a || +d.prix_pp < +a.prix_pp) parJour.set(d.depart, d);
  }
  const cal = $('cal');
  const jours = [...parJour.keys()].sort();
  if (!jours.length) { cal.replaceChildren(); return; }
  const prix = [...parJour.values()].map(d => +d.prix_pp);
  const pmin = Math.min(...prix), pmax = Math.max(...prix);
  const debut = dUTC(jours[0]), fin = dUTC(jours[jours.length - 1]);
  const lundi = new Date(debut); lundi.setUTCDate(lundi.getUTCDate() - (debut.getUTCDay() + 6) % 7);
  const cases = [];
  let choisie = null, cible = null;
  const detail = d => {
    $('cal-detail').textContent = `${villeChoisie === 'toutes' ? d.ville + ', d' : 'D'}épart ${jourLong(d.depart)} : ${eur(+d.prix_pp)} par personne, séjour de ${d.jours} jours${+d.prix_pp <= SEUIL ? ' · sous ton seuil' : ''}.`;
  };
  for (let j = new Date(lundi); j <= fin || (cases.length % 7); j.setUTCDate(j.getUTCDate() + 1)) {
    const iso = j.toISOString().slice(0, 10);
    const d = parJour.get(iso);
    if (!d) { cases.push(el('span', 'case-vide')); continue; }
    const p = +d.prix_pp;
    const b = el('button', 'jour' + (p <= SEUIL ? ' sous' : '') + (p === pmin ? ' min' : ''));
    b.type = 'button';
    b.style.setProperty('--t', (pmax === pmin ? 1 : 1 - (p - pmin) / (pmax - pmin)).toFixed(2));
    const num = +iso.slice(8);
    b.append(el('span', 'j-d', num === 1 || iso === jours[0] ? jourCourt(iso) : String(num)), el('span', 'j-p', nf.format(p)));
    b.setAttribute('aria-label', `${villeChoisie === 'toutes' ? d.ville + ', ' : ''}départ ${jourLong(iso)} : ${eur(p)} par personne${p <= SEUIL ? ', sous ton seuil' : ''}${p === pmin ? ', le moins cher' : ''}`);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      if (choisie) choisie.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-pressed', 'true'); choisie = b; detail(d);
    });
    if (iso === jourVoulu || (!jourVoulu && p === pmin && !cible)) cible = [b, d];
    cases.push(b);
  }
  cal.replaceChildren(...cases);
  if (cible) { cible[0].setAttribute('aria-pressed', 'true'); choisie = cible[0]; detail(cible[1]); }
  if (!reduit.matches) cal.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
}

// ---------- Infos ----------
function afficherInfos(r) {
  const ul = $('sites');
  const brut = r && r.sites ? String(r.sites) : '';
  const parts = brut.split(' · ').map(t => t.trim()).filter(Boolean);
  if (!parts.length) ul.replaceChildren(el('li', 'aide', 'Pas encore d\'information.'));
  else ul.replaceChildren(...parts.map(part => {
    const i = part.indexOf(' : ');
    const nom = i > 0 ? part.slice(0, i) : part, etat = i > 0 ? part.slice(i + 3).trim() : '';
    const ok = /^ok\b/i.test(etat);
    const li = el('li', 'site');
    const t = el('span', 'r-txt');
    t.append(el('b', null, nom));
    const reste = (ok ? etat.replace(/^ok[\s,:·-]*/i, '') : etat.replace(/^non utilisé[\s,]*/i, '')).replace(/^\((.*)\)$/, '$1');
    if (reste) t.append(el('span', null, maj1(reste)));
    li.append(t, avecIco(el('span', 'badge ' + (ok ? 'ok' : 'non')), ok ? 'ok' : 'stop', ok ? 'Vérifié' : 'Pas utilisé'));
    return li;
  }));
  $('conseil-brut').textContent = r && r.conseil ? r.conseil : 'Pas de note pour cette recherche.';
}

// Notifications : dans l'essai, le bouton ne fait que rappeler où elles s'activent
$('notif-activer').addEventListener('click', () => {
  const n = $('notif-note');
  n.classList.add('flash');
  setTimeout(() => n.classList.remove('flash'), 60);
});

// ---------- Onglets ----------
const ONGLETS = ['offres', 'evolution', 'calendrier', 'infos'];
let actif = 0;
const boutonsOnglet = ONGLETS.map(n => $('tab-' + n));

function ouvrirOnglet(i, focus) {
  if (i === actif) return;
  const nav = $('nav-onglets');
  const hautNav = parseFloat(getComputedStyle(nav).top) || 0;
  const colle = nav.getBoundingClientRect().top <= hautNav + 1;
  const sens = i > actif ? 1 : -1;
  const ancien = $('p-' + ONGLETS[actif]), nouveau = $('p-' + ONGLETS[i]);
  boutonsOnglet.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
  $('curseur').style.transform = `translateX(${i * 100}%)`;
  ancien.hidden = true;
  nouveau.hidden = false;
  actif = i;
  if (ONGLETS[i] === 'evolution') afficherGraphe(grapheSale);
  if (colle) window.scrollTo(0, Math.max(0, window.scrollY + nouveau.getBoundingClientRect().top - nav.offsetHeight - hautNav));
  nouveau.animate(reduit.matches
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0, transform: `translateX(${sens * 20}px)` }, { opacity: 1, transform: 'none' }],
  { duration: reduit.matches ? 160 : 260, easing: EASE });
  if (focus) boutonsOnglet[i].focus();
}

boutonsOnglet.forEach((b, i) => {
  b.addEventListener('click', () => ouvrirOnglet(i));
  b.addEventListener('keydown', e => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); ouvrirOnglet((actif + k + ONGLETS.length) % ONGLETS.length, true); }
    else if (e.key === 'Home') { e.preventDefault(); ouvrirOnglet(0, true); }
    else if (e.key === 'End') { e.preventDefault(); ouvrirOnglet(ONGLETS.length - 1, true); }
  });
});

// ---------- Démarrage ----------
$('actualiser').addEventListener('click', () => { forcer = true; charger(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernierChargement > 5 * 60e3) charger(); });
let attente;
window.addEventListener('resize', () => {
  clearTimeout(attente);
  attente = setTimeout(() => { if (!donnees) return; if (!$('p-evolution').hidden) afficherGraphe(false); else grapheSale = true; }, 150);
});
charger();
