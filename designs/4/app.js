'use strict';
// Vols Japon · essai 4 « Façon apps Apple » : lit ../../data.json et remplit cinq onglets.
// Les notifications ne sont qu'une maquette ici : aucun appel à Notification, serviceWorker ou pushManager.

const SEUIL = 1100; // prix par personne, valise comprise, sous lequel le conseil est de réserver
const TABS = ['conseil', 'offres', 'courbe', 'departs', 'infos'];
const VILLES = ['Tokyo', 'Osaka', 'Nagoya', 'Fukuoka', 'Sapporo'];
const CODES = { Tokyo: 'TYO', Osaka: 'OSA', Nagoya: 'NGO', Fukuoka: 'FUK', Sapporo: 'SPK' };
const VERDICT = { acheter: ['Achète maintenant', 'ok-cercle'], surveiller: ['Attends un peu', 'horloge'], attendre: ['Attends', 'pause'] };
const TEINTE = { acheter: [52, 199, 89], surveiller: [255, 149, 0], attendre: [255, 59, 48] };

const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }), nf = { format: n => nf0.format(n).replace(/ /g, ' ') }; // espace insécable classique : toutes les polices l’ont
const eur = n => nf.format(n) + ' €';
const nb = v => v === null || v === undefined || v === '' || !isFinite(+v) ? null : +v;
const $ = id => document.getElementById(id);
const el = (tag, cls, ...k) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...k.filter(x => x != null && x !== '')); return e; };
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, at, txt) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; };
const ic = (nom, cls) => { const s = sv('svg', { class: 'ic' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }); s.append(sv('use', { href: '#i-' + nom })); return s; };
const https = u => typeof u === 'string' && /^https:\/\//.test(u);
const lien = (txt, href, cls) => { const a = el('a', cls, txt, ic('sortie')); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
const TZ = 'Europe/Paris';
const fmt = (o, d) => new Intl.DateTimeFormat('fr-FR', o).format(d);
const midi = iso => new Date(iso + 'T12:00:00Z'); // dates de voyage : midi UTC, pas de décalage de jour
const jourLong = iso => fmt({ timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }, midi(iso));
const jourMoyen = iso => fmt({ timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long' }, midi(iso));
const jourCourt = iso => fmt({ timeZone: 'UTC', day: 'numeric', month: 'short' }, midi(iso));
const heure = d => fmt({ timeZone: TZ, hour: '2-digit', minute: '2-digit' }, d);
const cle = d => fmt({ timeZone: TZ, dateStyle: 'short' }, d);
const quand = d => {
const now = new Date();
if (cle(d) === cle(now)) return 'aujourd’hui à ' + heure(d);
if (cle(d) === cle(new Date(now - 864e5))) return 'hier à ' + heure(d);
return 'le ' + fmt({ timeZone: TZ, day: 'numeric', month: 'long' }, d) + ' à ' + heure(d);
};
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const arrivee = o => o.ville_arrivee || String(o.trajet || '').replace(/^Paris\s*\S\s*/, '').split(',')[0];
const retour = o => o.ville_retour && o.ville_retour !== arrivee(o) ? o.ville_retour : '';
const destination = o => arrivee(o) + (retour(o) ? ', retour de ' + retour(o) : '');
const resume = o => [o.dates, o.jours ? o.jours + ' jours' : '', o.compagnie].filter(Boolean).join(' · ');
const courte = a => String(a).replace(/, avec une longue escale/g, ', longue escale');
const valise = o => { const f = nb(o.frais_valise_pp); return f > 0 ? `valise ajoutée : +${eur(f)}` : /v[ée]rifier/i.test(o.valise || '') ? 'valise à vérifier' : ''; };
const joli = b => { const p = 10 ** Math.floor(Math.log10(b)), f = b / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
function vol(t) {
const m = /^(.*?)\s*·\s*(\d{1,2}:\d{2})\s+([A-Z]{3})\s*→\s*(\d{1,2}:\d{2})\s*(?:\((\+\d+)\s*j\))?\s*([A-Z]{3})\s*$/.exec(String(t || ''));
return m && { jour: m[1], dep: m[2], de: m[3], arr: m[4], plus: m[5], a: m[6] };
}

let D = null, R = {}, OFFRES = [], HIST = [], CAL = [], actif = 'conseil', dernier = 0, premiere = true;
let traceFaite = false, selCle = '', poserCase = null, ouvreur = null, barreOn = false, largeur = innerWidth;
const defil = {}, sale = { courbe: true, chaleur: true };
const metas = document.querySelectorAll('meta[name="theme-color"]');
document.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });

// ---------- Données ----------
async function charger() {
const b = $('actualiser');
b.disabled = true; b.classList.add('tourne');
let d;
try {
  const rep = await fetch('../../data.json?t=' + Date.now(), { cache: 'no-store' });
  if (!rep.ok) throw new Error('HTTP ' + rep.status);
  d = await rep.json();
} catch {
  $('erreur').replaceChildren(ic('alerte'), el('span', null, D ? 'Hors connexion : ce sont les prix de la dernière ouverture.' : 'Impossible de charger les prix. Vérifie ta connexion, puis réessaie.'));
  $('erreur').hidden = false;
  if (!D) { document.body.classList.replace('chargement', 'echec'); vider(); }
  return;
} finally { b.disabled = false; b.classList.remove('tourne'); }
D = d; dernier = Date.now();
$('erreur').hidden = true;
rendre();
}

function vider() {
$('prix-n').textContent = '—'; $('verdict').hidden = true; $('jauge').hidden = true; $('maj').textContent = '';
for (const id of ['s-total', 's-evol', 's-bas']) $(id).textContent = '—';
const msg = 'Rien à afficher pour l’instant.';
$('meilleure').replaceChildren(el('p', 'vide', msg));
for (const id of ['liste-offres', 'villes', 'reperes', 'sites']) $(id).replaceChildren(el('li', 'vide', msg));
}

function rendre() {
R = (D.releve || [])[0] || {};
OFFRES = (D.offres || []).filter(o => nb(o.prix_pp) != null).sort((a, b) => a.prix_pp - b.prix_pp || (a.rang || 0) - (b.rang || 0));
HIST = (D.historique || []).map(h => ({ t: new Date(h.date), v: nb(h.meilleur_pp), tr: h.trajet, d: h.dates })).filter(p => !isNaN(p.t) && p.v != null).sort((a, b) => a.t - b.t);
CAL = (D.calendrier || []).filter(c => c.ville && /^\d{4}-\d{2}-\d{2}$/.test(c.depart) && nb(c.prix_pp) != null).map(c => ({ ville: c.ville, depart: c.depart, prix: +c.prix_pp, jours: nb(c.jours) }));
const b = document.body, v = VERDICT[R.verdict] ? R.verdict : 'surveiller';
b.classList.remove('chargement', 'echec'); b.dataset.verdict = v;
$('verdict').hidden = false;
heros(v); meilleure(); offres(); reperes(); villes(); infos();
sale.courbe = sale.chaleur = true;
dessiner(); teinte();
if (premiere) {
  premiere = false;
  if (!reduit()) { const h = $('hero'); h.classList.add('entree'); setTimeout(() => h.classList.remove('entree'), 1400); }
}
requestAnimationFrame(() => b.classList.add('pret'));
}

// ---------- Conseil ----------
function heros(v) {
$('verdict').replaceChildren(ic(VERDICT[v][1]), VERDICT[v][0]);
const pp = nb(R.meilleur_pp), j = $('jauge'), jt = $('jauge-texte');
$('prix-n').textContent = pp == null ? '—' : nf.format(pp);
j.hidden = jt.hidden = pp == null;
if (pp != null) {
  // échelle centrée sur le seuil : la moitié gauche (verte) est la zone d'achat
  const e = SEUIL - pp, r = Math.ceil(Math.max(200, Math.abs(e) * 1.6) / 50) * 50;
  j.style.setProperty('--x', Math.min(.97, Math.max(.03, (pp - SEUIL + r) / (2 * r))).toFixed(3));
  jt.textContent = e > 0 ? eur(e) + ' sous ton seuil' : e < 0 ? eur(-e) + ' au-dessus de ton seuil' : 'Pile sur ton seuil';
  j.setAttribute('aria-label', `${eur(pp)} par personne : ${jt.textContent} de ${eur(SEUIL)}.`);
}
$('s-total').textContent = nb(R.meilleur_total) == null ? '—' : eur(R.meilleur_total);
const ev = nb(R.evolution_pp), se = $('s-evol');
se.className = ev ? (ev < 0 ? 'baisse' : 'hausse') : '';
se.replaceChildren(...(ev == null ? ['—'] : ev === 0 ? [ic('egal'), 'Stable'] : [ic(ev < 0 ? 'bas' : 'haut'), (ev < 0 ? '−' : '+') + eur(Math.abs(ev))]));
$('s-bas').textContent = nb(R.plus_bas_pp) == null ? '—' : eur(R.plus_bas_pp);
const d = new Date(R.maj);
$('maj').textContent = [isNaN(d) ? '' : 'Recherche ' + quand(d), R.prochaine ? 'prochaine ' + R.prochaine : ''].filter(Boolean).join(' · ');
}

function meilleure() {
const box = $('meilleure'), o = OFFRES[0];
if (!o) { box.replaceChildren(el('p', 'vide', 'Pas encore d’offre vérifiée. Elle s’affichera après la prochaine recherche.')); return; }
const va = vol(o.vol_aller);
const route = el('span', 'route', el('b', 'code', va ? va.de : 'PAR'), el('span', 'vol-trait', ic('avion')), el('b', 'code', va ? va.a : CODES[arrivee(o)] || ''));
route.setAttribute('aria-hidden', 'true');
const p = el('button', 'passe', route,
  el('span', 'villes', el('span', null, 'Paris'), el('span', null, destination(o))),
  el('span', 'passe-info', resume(o)),
  el('span', 'passe-sous', o.escales || ''),
  o.alerte ? el('span', 'alerte', ic('alerte'), courte(o.alerte)) : null,
  el('span', 'plus', 'Horaires et détails', ic('chevron')));
p.type = 'button'; p.addEventListener('click', () => ouvrir(0, p));
const act = el('div', 'actions'), l = https(R.lien) ? R.lien : o.lien;
if (https(l)) act.append(lien('Voir l’offre', l, 'btn btn-plein'));
if (https(o.lien_kayak)) act.append(lien('Comparer sur Kayak', o.lien_kayak, 'btn btn-teinte'));
box.replaceChildren(...[p, act.children.length ? act : null].filter(Boolean));
}

// ---------- Offres ----------
function trajet(o) {
const al = String(o.alerte || ''), t = el('span', 'o-trajet'), parts = [];
if (o.escales) parts.push(o.escales);
if (o.duree_aller || o.duree_retour) {
  for (const [nom, d] of [['aller', o.duree_aller], ['retour', o.duree_retour]]) {
    if (d) parts.push(new RegExp(nom, 'i').test(al) ? el('b', 'long', ic('alerte'), nom + ' ' + d) : nom + ' ' + d);
  }
} else parts.push('horaires à vérifier');
const va = valise(o); if (va) parts.push(va);
parts.forEach((x, k) => t.append(...(k ? [' · ', x] : [x])));
return t;
}

function offres() {
const ul = $('liste-offres'), n = OFFRES.length;
$('offres-sous').textContent = n ? `${n} offre${n > 1 ? 's' : ''} vérifiée${n > 1 ? 's' : ''} · par personne, valise comprise` : 'Par personne, valise comprise';
if (!n) { ul.replaceChildren(el('li', 'vide', 'Pas encore d’offre vérifiée.' + (R.prochaine ? ' Prochaine recherche ' + R.prochaine + '.' : ''))); return; }
// une seule échelle pour toutes les barres, le seuil compris
const min = +OFFRES[0].prix_pp, lo = Math.floor((min - 60) / 50) * 50, hi = Math.ceil((Math.max(+OFFRES[n - 1].prix_pp, SEUIL) + 25) / 50) * 50;
const X = v => ((v - lo) / (hi - lo)).toFixed(3);
ul.replaceChildren(...OFFRES.map((o, i) => {
  const d = o.prix_pp - min, barre = el('span', 'o-barre' + (o.prix_pp > SEUIL ? ' haut' : ''), el('i'), el('b'));
  barre.style.cssText = `--p:${X(o.prix_pp)};--s:${X(SEUIL)}`;
  const b = el('button', 'offre', el('span', 'o-ville', destination(o)), el('span', 'o-prix', eur(o.prix_pp)), ic('chevron', 'chev'),
    el('span', 'o-dates', resume(o)), el('span', 'o-ecart' + (i ? '' : ' top'), i ? (d ? '+' + eur(d) : 'même prix') : 'le moins cher'),
    trajet(o), barre);
  b.type = 'button'; b.addEventListener('click', () => ouvrir(i, b));
  return el('li', null, b);
}));
}

function jambe(nom, t, d, long) {
const v = vol(t), j = el('div', 'jambe');
if (!v) { j.append(el('p', 'j-tete', nom), el('p', 'j-h', t + (d ? ' · ' + d : ''))); return j; }
j.append(el('p', 'j-tete', `${nom} · ${v.jour}`), el('div', 'j-ligne',
  el('div', null, el('b', 'code', v.de), el('span', 'j-h', v.dep)),
  el('div', 'j-milieu' + (long ? ' long' : ''), el('span', null, long ? ic('alerte') : null, d ? ' ' + d : ''), el('span', 'vol-trait', ic('avion'))),
  el('div', 'fin', el('b', 'code', v.a), el('span', 'j-h', v.arr, v.plus ? el('sup', null, ' ' + v.plus + ' j') : null))));
return j;
}

function ouvrir(i, from) {
const o = OFFRES[i], F = $('feuille');
if (!o) return;
ouvreur = from || document.activeElement;
$('f-rang').textContent = i ? `Offre ${i + 1} sur ${OFFRES.length}` : 'Meilleure offre';
$('f-titre').textContent = o.trajet || 'Paris ⇄ ' + destination(o);
const c = $('f-corps'), al = String(o.alerte || '');
c.replaceChildren(
  el('p', 'f-dates', [o.aller && o.retour ? `${jourMoyen(o.aller)} → ${jourMoyen(o.retour)}` : o.dates, o.jours ? o.jours + ' jours' : ''].filter(Boolean).join(' · ')),
  el('div', 'f-prix', el('p', 'f-prix-n', eur(o.prix_pp)), el('p', 'sous', 'par personne, valise comprise' + (nb(o.prix_total) != null ? ' · ' + eur(o.prix_total) + ' pour vous 3' : ''))));
const vols = el('div', 'carte vols');
if (o.vol_aller || o.vol_retour) {
  if (o.vol_aller) vols.append(jambe('Aller', o.vol_aller, o.duree_aller, /aller/i.test(al)));
  if (o.vol_retour) vols.append(jambe('Retour', o.vol_retour, o.duree_retour, /retour/i.test(al)));
} else vols.append(el('p', 'jambe j-h', 'Horaires pas encore vérifiés : ouvre l’offre pour les voir.'));
vols.append(el('p', 'vols-pied', [o.compagnie, o.escales].filter(Boolean).join(' · ')));
c.append(vols);
if (o.alerte) c.append(el('p', 'alerte', ic('alerte'), o.alerte));
const lignes = [[o.vendeur || 'Vendeur', +o.prix_pp]];
if (nb(o.prix_compagnie_pp) != null && o.vendeur !== o.compagnie) lignes.push([`${o.compagnie || 'Compagnie'} en direct`, +o.prix_compagnie_pp]);
if (nb(o.kayak_pp) != null) lignes.push(['Kayak' + (o.kayak_valise ? ', ' + o.kayak_valise : ''), +o.kayak_pp]);
const mini = Math.min(...lignes.map(l => l[1]));
c.append(el('h3', 'f-h3', 'Où l’acheter'), el('ul', 'liste carte', ...lignes.map(([n, p]) => el('li', 'kv', el('span', null, n), el('b', p === mini ? 'top' : null, eur(p))))));
if (o.valise) c.append(el('p', 'f-note', ic('valise'), 'Valise ' + o.valise + (nb(o.frais_valise_pp) > 0 ? ` : +${eur(o.frais_valise_pp)} par personne, déjà compté` : '')));
if (o.avis_google) c.append(el('p', 'f-note', ic('info'), o.avis_google));
const act = el('div', 'actions f-actions');
if (https(o.lien)) act.append(lien('Voir l’offre', o.lien, 'btn btn-plein'));
if (https(o.lien_kayak)) act.append(lien('Comparer sur Kayak', o.lien_kayak, 'btn btn-teinte'));
if (act.children.length) c.append(act);
F.style.transform = '';
if (!F.open) F.showModal();
c.scrollTop = 0;
}

// ---------- Courbe (le moment : la ligne se trace une fois) ----------
function reperes() {
const vals = HIST.map(p => p.v), n = nb(R.nb_recherches);
const rows = [['Prix actuel', nb(R.meilleur_pp)], ['Plus bas vu', nb(R.plus_bas_pp) ?? (vals.length ? Math.min(...vals) : null)],
  ['Plus haut vu', vals.length ? Math.max(...vals) : null], ['Ton seuil', SEUIL]];
$('reperes').replaceChildren(...rows.map(([k, v]) => el('li', 'kv', el('span', null, k), el('b', null, v == null ? '—' : eur(v)))),
  el('li', 'kv', el('span', null, 'Recherches depuis le début'), el('b', null, String(n ?? HIST.length))));
}

function courbe() {
sale.courbe = false;
const box = $('courbe'), P = HIST, last = P[P.length - 1];
const lire = p => { $('c-prix').textContent = p ? eur(p.v) : '—'; $('c-info').textContent = p ? 'Recherche ' + quand(p.t) + (p.tr ? ` · ${p.tr}, ${p.d}` : '') : 'Pas encore de mesure.'; };
lire(last);
if (!P.length) { box.replaceChildren(el('p', 'vide', 'La courbe commence à la prochaine recherche.')); return; }
const W = Math.max(240, Math.round(box.clientWidth)), H = Math.round(box.clientHeight) || 232;
const vals = P.map(p => p.v);
let lo = Math.min(...vals, SEUIL), hi = Math.max(...vals, SEUIL);
const marge = Math.max(40, (hi - lo) * .15), pas = joli((hi - lo + 2 * marge) / 3);
lo = Math.floor((lo - marge) / pas) * pas; hi = Math.ceil((hi + marge) / pas) * pas;
const svg = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Meilleur prix par personne à chaque recherche : ${P.length} mesure${P.length > 1 ? 's' : ''}, de ${eur(Math.min(...vals))} à ${eur(Math.max(...vals))}, ${eur(last.v)} à la dernière. Seuil : ${eur(SEUIL)}.` });
box.replaceChildren(svg);
const ticks = []; for (let v = lo; v <= hi + 1e-6; v += pas) ticks.push(v);
const larg = t => { const e = sv('text', { class: 'axe' }, t); svg.append(e); const w = e.getComputedTextLength(); e.remove(); return w; };
const m = { r: Math.ceil(Math.max(...ticks.map(v => larg(eur(v))))) + 12, t: 10, b: 28 };
const pw = W - m.r, ph = H - m.t - m.b, t0 = +P[0].t, t1 = +last.t;
const X = t => t1 === t0 ? pw / 2 : 8 + (t - t0) / (t1 - t0) * (pw - 16);
const Y = v => m.t + (hi - v) / (hi - lo) * ph;
const g = sv('linearGradient', { id: 'deg', x1: 0, y1: 0, x2: 0, y2: 1 });
g.append(sv('stop', { offset: 0, 'stop-color': 'currentColor', 'stop-opacity': .3 }), sv('stop', { offset: 1, 'stop-color': 'currentColor', 'stop-opacity': 0 }));
const defs = sv('defs'); defs.append(g); svg.append(defs);
for (const v of ticks) svg.append(sv('line', { class: 'grille', x1: 0, x2: pw + 4, y1: Y(v), y2: Y(v) }), sv('text', { class: 'axe', x: pw + 10, y: Y(v), dy: '.35em' }, eur(v)));
svg.append(sv('line', { class: 'seuil', x1: 0, x2: pw + 4, y1: Y(SEUIL), y2: Y(SEUIL) }), sv('text', { class: 'seuil-txt', x: 0, y: Y(SEUIL) - 7 }, 'Seuil'));
const court = t1 - t0 < 36 * 3600e3, nX = Math.max(2, Math.floor(pw / 90));
const tx = P.length <= nX ? P.map(p => +p.t) : Array.from({ length: nX }, (_, i) => t0 + i * (t1 - t0) / (nX - 1));
for (let i = tx.length - 2; i >= 0; i--) if (X(tx[i + 1]) - X(tx[i]) < 64) tx.splice(i ? i : 1, 1); // pas d’étiquettes qui se chevauchent
tx.forEach((t, i) => svg.append(sv('text', { class: 'axe', x: X(t), y: H - 6, 'text-anchor': tx.length < 2 ? 'middle' : i === 0 ? 'start' : i === tx.length - 1 ? 'end' : 'middle' },
  court ? heure(new Date(t)) : fmt({ timeZone: TZ, day: 'numeric', month: 'short' }, new Date(t)))));
const d = P.map((p, i) => (i ? 'L' : 'M') + X(+p.t).toFixed(1) + ',' + Y(p.v).toFixed(1)).join('');
let ligne = null;
if (P.length > 1) {
  svg.append(sv('path', { class: 'aire', d: `${d}L${X(t1).toFixed(1)},${H - m.b}L${X(t0).toFixed(1)},${H - m.b}Z` }));
  ligne = sv('path', { class: 'l-prix', d }); svg.append(ligne);
}
if (P.length <= 30) P.slice(0, -1).forEach(p => svg.append(sv('circle', { class: 'pt', cx: X(+p.t), cy: Y(p.v), r: 3 })));
svg.append(sv('circle', { class: 'pt-fin', cx: X(t1), cy: Y(last.v), r: 6 }));
// parcourir du doigt, comme dans Bourse
const vl = sv('line', { class: 'scrub', y1: m.t, y2: H - m.b, visibility: 'hidden' }), vd = sv('circle', { class: 'pt-sel', r: 6, visibility: 'hidden' });
svg.append(vl, vd);
let k = null;
const voir = i => {
  k = i; const p = P[i], x = X(+p.t);
  vl.setAttribute('visibility', 'visible'); vd.setAttribute('visibility', 'visible');
  vl.setAttribute('x1', x); vl.setAttribute('x2', x); vd.setAttribute('cx', x); vd.setAttribute('cy', Y(p.v));
  lire(p);
};
const viser = e => { const x = e.clientX - svg.getBoundingClientRect().left; let b = 0; P.forEach((p, i) => { if (Math.abs(X(+p.t) - x) < Math.abs(X(+P[b].t) - x)) b = i; }); voir(b); };
svg.addEventListener('pointerdown', viser);
svg.addEventListener('pointermove', e => { if (e.buttons) viser(e); });
box.onkeydown = e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault(); voir(Math.max(0, Math.min(P.length - 1, (k ?? P.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1))));
};
if (ligne && !traceFaite && !reduit()) { traceFaite = true; svg.style.setProperty('--len', Math.ceil(ligne.getTotalLength())); svg.classList.add('trace'); }
}

// ---------- Quel jour partir ----------
function villes() {
const ul = $('villes');
if (!CAL.length) { ul.replaceChildren(el('li', 'vide', 'Pas encore de prix par jour.')); return; }
const gr = {}; for (const c of CAL) (gr[c.ville] ||= []).push(c);
const all = CAL.map(c => c.prix), lo = Math.min(...all, SEUIL) - 20, hi = Math.max(...all, SEUIL) + 20, X = v => ((v - lo) / (hi - lo)).toFixed(3);
const rows = Object.entries(gr).map(([v, L]) => ({ v, mn: L.reduce((a, b) => b.prix < a.prix ? b : a), mx: Math.max(...L.map(c => c.prix)) })).sort((a, b) => a.mn.prix - b.mn.prix);
ul.replaceChildren(...rows.map(({ v, mn, mx }) => {
  const bar = el('span', 'v-barre', el('i'), el('b'));
  const g = mx > mn.prix ? Math.min(100, Math.max(0, (SEUIL - mn.prix) / (mx - mn.prix) * 100)) : mn.prix <= SEUIL ? 100 : 0;
  bar.style.cssText = `--a:${X(mn.prix)};--b:${X(mx)};--g:${g.toFixed(1)}%;--s:${X(SEUIL)}`;
  const b = el('button', 'ville', el('span', 'v-nom', v, el('small', null, 'le ' + jourCourt(mn.depart))), el('span', 'v-min', eur(mn.prix)), bar, el('span', 'v-max', eur(mx)));
  b.type = 'button';
  b.setAttribute('aria-label', `${v} : dès ${eur(mn.prix)} le ${jourLong(mn.depart)}, jusqu’à ${eur(mx)}. Le montrer dans le calendrier.`);
  b.addEventListener('click', () => { selCle = mn.ville + mn.depart; if (poserCase) poserCase(); $('chaleur-carte').scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'center' }); });
  return el('li', null, b);
}));
}

function chaleur() {
sale.chaleur = false;
const box = $('chaleur');
if (!CAL.length) { box.replaceChildren(el('p', 'vide', 'Pas encore de calendrier.')); $('h-prix').textContent = $('h-info').textContent = ''; poserCase = null; return; }
const vs = VILLES.filter(v => CAL.some(c => c.ville === v)).concat([...new Set(CAL.map(c => c.ville))].filter(v => !VILLES.includes(v)));
const js = [...new Set(CAL.map(c => c.depart))].sort();
const W = Math.max(240, Math.round(box.clientWidth)), lab = 74, rh = 30, H = vs.length * rh + 24, cw = (W - lab) / js.length;
const pr = CAL.map(c => c.prix), pmin = Math.min(...pr), pmax = Math.max(...pr), min = CAL.reduce((a, b) => b.prix < a.prix ? b : a);
const svg = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Prix par personne pour chaque jour de départ, du ${jourLong(js[0])} au ${jourLong(js[js.length - 1])}, dans ${vs.length} villes. Le moins cher : ${min.ville}, le ${jourLong(min.depart)}, ${eur(min.prix)}.` });
const minV = {}; for (const c of CAL) if (!minV[c.ville] || c.prix < minV[c.ville].prix) minV[c.ville] = c;
const idx = new Map(), pos = c => [lab + js.indexOf(c.depart) * cw, vs.indexOf(c.ville) * rh];
vs.forEach((v, r) => svg.append(sv('text', { class: 'axe', x: 0, y: r * rh + rh / 2, dy: '.35em' }, v)));
for (const c of CAL) {
  const [x, y] = pos(c); idx.set(c.ville + c.depart, c);
  svg.append(sv('rect', { class: 'cell' + (c.prix <= SEUIL ? ' ok' : '') + (minV[c.ville] === c ? ' min' : ''), x: (x + 1).toFixed(1), y: y + 3, width: Math.max(2, cw - 2).toFixed(1), height: rh - 6,
    rx: Math.min(3, cw / 4).toFixed(1), 'fill-opacity': pmax === pmin ? .85 : (.92 - (c.prix - pmin) / (pmax - pmin) * .72).toFixed(2) }));
}
const k = Math.max(1, Math.ceil(50 / cw)); let mois = '';
js.forEach((d, i) => {
  if (i % k) return;
  const x = lab + i * cw + cw / 2, mo = d.slice(5, 7);
  svg.append(sv('text', { class: 'axe', x: i ? x : lab, y: H - 4, 'text-anchor': i ? (x > W - 14 ? 'end' : 'middle') : 'start' }, mo !== mois ? jourCourt(d) : String(+d.slice(8))));
  mois = mo;
});
const ring = sv('rect', { class: 'anneau', rx: 4, width: (cw + 3).toFixed(1), height: rh - 1 });
svg.append(ring);
box.replaceChildren(svg);
poserCase = () => {
  const c = idx.get(selCle) || min; selCle = c.ville + c.depart;
  const [x, y] = pos(c); ring.setAttribute('x', (x - .5).toFixed(1)); ring.setAttribute('y', y + .5);
  $('h-prix').textContent = eur(c.prix);
  $('h-info').textContent = `${c.ville} · départ le ${jourLong(c.depart)}` + (c.jours ? ` · séjour de ${c.jours} jours` : '') + (c.prix <= SEUIL ? ' · sous ton seuil' : '');
};
poserCase();
const choisir = (ville, jour) => { if (idx.has(ville + jour)) { selCle = ville + jour; poserCase(); } };
const viser = e => {
  const r = svg.getBoundingClientRect();
  choisir(vs[Math.min(vs.length - 1, Math.max(0, Math.floor((e.clientY - r.top) / rh)))], js[Math.min(js.length - 1, Math.max(0, Math.floor((e.clientX - r.left - lab) / cw)))]);
};
svg.addEventListener('pointerdown', viser);
svg.addEventListener('pointermove', e => { if (e.buttons) viser(e); });
box.onkeydown = e => {
  const c = idx.get(selCle) || min, dj = { ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0, dv = { ArrowUp: -1, ArrowDown: 1 }[e.key] || 0;
  if (!dj && !dv) return;
  e.preventDefault(); choisir(vs[vs.indexOf(c.ville) + dv], js[js.indexOf(c.depart) + dj]);
};
}

// ---------- Infos ----------
function infos() {
const parts = String(R.sites || '').split(/\s+·\s+/).filter(Boolean);
$('sites').replaceChildren(...(parts.length ? parts.map(s => {
  const k = s.lastIndexOf(' : '), nom = k > 0 ? s.slice(0, k) : s, et = k > 0 ? s.slice(k + 3) : '', ok = /^ok\b/i.test(et);
  return el('li', null, ic(ok ? 'ok-cercle' : 'non', ok ? 'ok' : 'non'), el('p', null, nom, et ? el('small', null, ok ? 'Consulté' : et[0].toUpperCase() + et.slice(1)) : null));
}) : [el('li', 'vide', 'Pas encore d’information.')]));
$('conseil-brut').textContent = R.conseil || 'Pas de note pour cette recherche.';
}

// ---------- Onglets, barre du haut, teinte ----------
function dessiner() { if (!D) return; if (actif === 'courbe' && sale.courbe) courbe(); if (actif === 'departs' && sale.chaleur) chaleur(); }

function montrer(t, focus) {
if (t === actif) { scrollTo({ top: 0, behavior: reduit() ? 'auto' : 'smooth' }); return; }
defil[actif] = scrollY;
for (const x of TABS) { const on = x === t, b = $('t-' + x); $('p-' + x).hidden = !on; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
$('tabs').style.setProperty('--i', TABS.indexOf(t));
actif = t;
$('barre-titre').textContent = $('p-' + t).querySelector('h1').textContent;
scrollTo(0, defil[t] || 0);
dessiner(); majBarre(); teinte();
if (focus) $('t-' + t).focus();
}

function majBarre() {
const on = $('p-' + actif).querySelector('h1').getBoundingClientRect().bottom < $('barre').offsetHeight - 4;
if (on !== barreOn) $('barre').classList.toggle('on', barreOn = on);
}

const melange = (a, b, t) => '#' + a.map((x, i) => Math.round(x + (b[i] - x) * t).toString(16).padStart(2, '0')).join('');
function teinte() {
const w = actif === 'conseil' && D && TEINTE[document.body.dataset.verdict];
metas[0].content = w ? melange([242, 242, 247], w, .13) : '#f2f2f7';
metas[1].content = w ? melange([0, 0, 0], w, .22) : '#000000';
}

// ---------- Feuille du bas ----------
const F = $('feuille');
function fermer() {
if (!F.open || F.classList.contains('sort')) return;
if (reduit()) { F.close(); return; }
F.classList.add('sort');
F.addEventListener('animationend', () => { F.classList.remove('sort'); F.close(); }, { once: true });
}
F.addEventListener('close', () => { F.style.transform = ''; if (ouvreur && ouvreur.isConnected) ouvreur.focus(); });
F.addEventListener('cancel', e => { e.preventDefault(); fermer(); });
F.addEventListener('click', e => { if (e.target === F) fermer(); });
$('f-fermer').addEventListener('click', fermer);
{ // tirer la feuille vers le bas pour la fermer
const tete = $('f-tete'); let y0 = null, dy = 0, t0 = 0;
tete.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; t0 = e.timeStamp; dy = 0; F.style.transition = 'none'; tete.setPointerCapture(e.pointerId); });
tete.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); F.style.transform = `translateY(${dy}px)`; });
const lacher = e => { if (y0 == null) return; const v = dy / Math.max(1, e.timeStamp - t0); y0 = null; F.style.transition = ''; if (dy > 110 || v > .5) fermer(); else F.style.transform = ''; };
tete.addEventListener('pointerup', lacher); tete.addEventListener('pointercancel', lacher);
}

// ---------- Événements ----------
for (const t of TABS) $('t-' + t).addEventListener('click', () => montrer(t));
$('tabs').addEventListener('keydown', e => {
const i = TABS.indexOf(actif), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
if (n == null) return;
e.preventDefault(); montrer(TABS[(n + TABS.length) % TABS.length], true);
});
$('actualiser').addEventListener('click', charger);
$('notif-activer').addEventListener('click', () => { const n = $('notif-note'); n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); });
addEventListener('scroll', majBarre, { passive: true });
let attente;
addEventListener('resize', () => {
clearTimeout(attente);
attente = setTimeout(() => { if (innerWidth !== largeur) { largeur = innerWidth; sale.courbe = sale.chaleur = true; dessiner(); } majBarre(); }, 150);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernier > 3e5) charger(); });
charger();
