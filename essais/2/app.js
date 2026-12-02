'use strict';
// Vols Japon, essai 2 « Japon discret » : papier, encre et un sceau rouge.
// Affiche le dernier relevé (../../data.json). Dans cet essai, les notifications ne font rien.

const SEUIL = 1100; // prix par personne, valise comprise, sous lequel le conseil est de réserver
const KANJI = { Tokyo: '東京', Osaka: '大阪', Nagoya: '名古屋', Fukuoka: '福岡', Sapporo: '札幌' };
const MOTS = { acheter: 'Prends-la', surveiller: 'Patiente', attendre: 'Attends' };
const CACHE = 'vols-japon-essai-2';

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const num = n => nf.format(Math.round(n));
const eur = n => num(n) + ' €';
const $ = id => document.getElementById(id);
const nombre = v => v == null || v === '' || !isFinite(+v) ? null : +v;
const sur = u => typeof u === 'string' && /^https:\/\//.test(u);
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const maj1 = t => t ? t[0].toUpperCase() + t.slice(1) : '';
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (o, d) => new Intl.DateTimeFormat('fr-FR', o).format(d);
const P = { timeZone: 'Europe/Paris' };
const heure = d => fmt({ ...P, hour: '2-digit', minute: '2-digit' }, d);
const quand = v => { const d = new Date(v); return isNaN(d) ? '' : fmt({ ...P, weekday: 'short', day: 'numeric', month: 'short' }, d) + ' à ' + heure(d); };
const jourVoyage = (iso, o) => fmt({ timeZone: 'UTC', ...o }, new Date(iso + 'T12:00:00Z')); // dates de voyage : midi UTC

// ---------- Petits outils DOM ----------
const ok = k => k != null && k !== false && k !== '';
function h(tag, props, ...kids) {
const e = document.createElement(tag);
if (props) for (const [k, v] of Object.entries(props)) if (v != null && v !== false) k === 'class' ? (e.className = v) : e.setAttribute(k, v === true ? '' : v);
e.append(...kids.flat(Infinity).filter(ok));
return e;
}
const remplir = (e, ...kids) => e.replaceChildren(...kids.flat(Infinity).filter(ok));
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, txt) {
const e = document.createElementNS(NS, tag);
if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
if (txt != null) e.textContent = txt;
return e;
}
const icone = (nom, cls) => { const v = s('svg', { class: 'ic' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', focusable: 'false' }); v.append(s('use', { href: '#i-' + nom })); return v; };
const lienExt = (txt, href, cls, cache) => h('a', { class: cls, href, target: '_blank', rel: 'noopener' }, txt, cache && h('span', { class: 'vh' }, cache), icone('ext'));
const ville = nom => h('span', { class: 'ville' }, nom, KANJI[nom] && h('span', { class: 'kanji', lang: 'ja', 'aria-hidden': 'true' }, KANJI[nom]));
function villesDe(o) {
let a = o && o.ville_arrivee, b = o && o.ville_retour;
if (!a && o && typeof o.trajet === 'string') {
const m = /⇄\s*(.+)$/.exec(o.trajet), m2 = /→\s*([^,]+),\s*([^→]+?)\s*→/.exec(o.trajet);
if (m) a = b = m[1].trim(); else if (m2) { a = m2[1].trim(); b = m2[2].trim(); }
}
return a ? [a, b || a] : null;
}
function etiquette(o) {
const v = villesDe(o);
if (!v) return h('span', { class: 'ville' }, (o && o.trajet) || 'Trajet inconnu');
return v[0] === v[1] ? ville(v[0]) : [ville(v[0]), h('span', { 'aria-hidden': 'true' }, ' → '), h('span', { class: 'vh' }, ', retour de '), ville(v[1])];
}
const ctx = document.createElement('canvas').getContext('2d');
let police = '';
const mesure = (t, px, poids = 400) => { police = police || getComputedStyle(document.body).fontFamily; ctx.font = `${poids} ${px}px ${police}`; return ctx.measureText(t).width; };
const base = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 17;
const pasJoli = x => { const p = Math.pow(10, Math.floor(Math.log10(x || 1))), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };

// ---------- Données ----------
let donnees = null, chargeLe = 0, enCours = false, verdictAffiche = null;
const choix = { cal: null, courbe: null };
const releve = () => donnees && Array.isArray(donnees.releve) && donnees.releve[0] && typeof donnees.releve[0] === 'object' ? donnees.releve[0] : null;

async function charger() {
if (enCours) return;
enCours = true;
$('actualiser').classList.add('en-cours');
try {
const r = await fetch('../../data.json?t=' + Date.now(), { cache: 'no-store' });
if (!r.ok) throw new Error('HTTP ' + r.status);
donnees = await r.json();
chargeLe = Date.now();
try { localStorage.setItem(CACHE, JSON.stringify(donnees)); } catch (e) { /* stockage indisponible */ }
erreur('');
} catch (e) {
if (!donnees) try { donnees = JSON.parse(localStorage.getItem(CACHE)) || null; } catch (e2) { donnees = null; }
erreur(donnees ? (navigator.onLine === false ? 'Hors connexion' : 'Mise à jour impossible') + ' : prix de la dernière ouverture.' : 'Prix indisponibles : vérifie ta connexion, puis actualise.');
}
enCours = false;
$('actualiser').classList.remove('en-cours');
afficher();
}
const erreur = t => { const e = $('erreur'); e.hidden = !t; remplir(e, t && icone('alerte'), t); };

function afficher() {
const r = releve();
const offres = donnees && Array.isArray(donnees.offres) ? donnees.offres.filter(o => o && typeof o === 'object') : [];
afficherConseil(r, offres);
afficherOffres(offres);
afficherChiffres(r);
afficherInfos(r);
dessinerRegle(); dessinerCalendrier(); dessinerCourbe();
$('conseil').removeAttribute('aria-busy');
}

// ---------- Conseil (premier écran) ----------
function afficherConseil(r, offres) {
const v = r ? (MOTS[r.verdict] ? r.verdict : 'surveiller') : '';
document.body.dataset.verdict = v;
$('tampon-mot').textContent = v ? MOTS[v] : '';
if (v && v !== verdictAffiche) { const t = $('tampon'); t.classList.remove('presse'); void t.offsetWidth; t.classList.add('presse'); }
verdictAffiche = v;
remplir($('releve'),
h('span', null, r ? (quand(r.maj) ? 'Recherche du ' + quand(r.maj) : 'Dernière recherche') : donnees ? 'Pas encore de recherche' : 'Prix indisponibles'),
r && r.prochaine && h('span', null, 'Prochaine : ' + String(r.prochaine).replace(/ (h\b)/g, ' $1')));
const pp = r ? nombre(r.meilleur_pp) : null, tot = r ? nombre(r.meilleur_total) : null;
remplir($('prix'), h('span', { class: 'prix-n' }, pp != null ? num(pp) : '—'), h('span', { class: 'prix-u' }, '€'));
remplir($('prix-legende'), 'par personne, valise comprise', tot != null && [' · ', h('b', null, eur(tot)), ' pour vous 3']);
const e = pp != null ? pp - SEUIL : null;
remplir($('marge'), e == null ? '' : e < 0 ? [h('b', null, eur(-e)), ' sous ton seuil de ' + eur(SEUIL)]
: e > 0 ? [h('b', null, eur(e)), ' au-dessus de ton seuil de ' + eur(SEUIL)] : [h('b', null, 'Pile'), ' à ton seuil de ' + eur(SEUIL)]);
const dv = r ? nombre(r.evolution_pp) : null, nb = r ? nombre(r.nb_recherches) : null;
remplir($('evolution'), !r ? '' : dv == null ? (nb != null && nb <= 1 && [icone('point'), 'Première recherche'])
: dv === 0 ? [icone('stable'), 'Prix stable depuis la recherche précédente']
: [icone(dv < 0 ? 'baisse' : 'hausse'), (dv < 0 ? '−' : '+') + eur(Math.abs(dv)) + ' depuis la recherche précédente']);

const best = $('meilleure');
if (!r || pp == null) { best.hidden = true; return; }
const memes = offres.filter(o => o.trajet === r.trajet && o.dates === r.dates);
const o = memes.find(x => nombre(x.prix_pp) === pp) || memes[0] || (offres[0] && nombre(offres[0].prix_pp) === pp ? offres[0] : null);
const jours = o && nombre(o.jours), kp = o && nombre(o.kayak_pp);
const lienG = sur(r.lien) ? r.lien : o && sur(o.lien) ? o.lien : null;
const lienK = o && sur(o.lien_kayak) ? o.lien_kayak : null;
const ligne = t => t && h('p', { class: 'meilleure-infos' }, t);
remplir(best,
h('p', { class: 'meilleure-ville' }, etiquette(o || r)),
ligne([r.dates || o && o.dates, jours && jours + ' jours'].filter(Boolean).join(' · ')),
ligne([r.compagnie || o && o.compagnie, o && o.escales, r.vendeur && 'chez ' + r.vendeur].filter(Boolean).join(' · ')),
o && o.alerte && h('p', { class: 'alerte' }, icone('alerte'), o.alerte),
(lienG || lienK) && h('div', { class: 'actions' },
lienG && lienExt('Voir l’offre', lienG, 'btn btn-plein', ' sur Google Flights'),
lienK && lienExt(kp != null ? 'Kayak · ' + eur(kp) : 'Kayak', lienK, 'btn btn-ligne', ', comparer sur Kayak')));
best.hidden = false;
}

function dessinerRegle() {
const box = $('regle'), W = box.clientWidth, r = releve(), pp = r ? nombre(r.meilleur_pp) : null;
if (pp == null) { box.replaceChildren(); return; }
if (!W) return;
const f = base() * 12 / 17, pas = Math.max(pp, SEUIL) - Math.min(pp, SEUIL) > 900 ? 100 : 50;
const lo = Math.floor((Math.min(pp, SEUIL) - 150) / 100) * 100, hi = Math.ceil((Math.max(pp, SEUIL) + 150) / 100) * 100;
const X = v => 7 + (v - lo) / (hi - lo) * (W - 14), yb = 12, H = Math.round(yb + 12 + f * 1.4), e = pp - SEUIL;
const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img',
'aria-label': `${eur(pp)} par personne : ${e < 0 ? eur(-e) + ' sous' : e > 0 ? eur(e) + ' au-dessus de' : 'pile à'} ton seuil de ${eur(SEUIL)}.` });
svg.append(s('line', { x1: X(lo), x2: X(hi), y1: yb, y2: yb, class: 'r-base' }));
for (let v = lo; v <= hi; v += pas) svg.append(s('line', { x1: X(v), x2: X(v), y1: yb, y2: yb + (v % (2 * pas) ? 4 : 7), class: 'r-graduation' }));
svg.append(s('line', { x1: X(Math.min(pp, SEUIL)), x2: X(Math.max(pp, SEUIL)), y1: yb, y2: yb, class: 'r-marge' }),
s('line', { x1: X(SEUIL), x2: X(SEUIL), y1: yb - 8, y2: yb + 9, class: 'r-seuil' }));
const tS = 'seuil ' + eur(SEUIL), wS = mesure(tS, f, 600), xs = borne(X(SEUIL), wS / 2, W - wS / 2), yt = H - 2;
svg.append(s('text', { x: xs, y: yt, 'text-anchor': 'middle', class: 'r-txt r-txt-seuil', 'font-size': f.toFixed(1) }, tS));
if (X(lo) + mesure(num(lo), f) + 10 < xs - wS / 2) svg.append(s('text', { x: X(lo), y: yt, class: 'r-txt', 'font-size': f.toFixed(1) }, num(lo)));
if (X(hi) - mesure(num(hi), f) - 10 > xs + wS / 2) svg.append(s('text', { x: X(hi), y: yt, 'text-anchor': 'end', class: 'r-txt', 'font-size': f.toFixed(1) }, num(hi)));
svg.append(s('circle', { cx: X(pp), cy: yb, r: 6.5, class: 'r-prix' }));
box.replaceChildren(svg);
}

// ---------- Offres ----------
function afficherOffres(offres) {
const ol = $('offres');
if (!offres.length) { remplir(ol, h('li', { class: 'vide' }, donnees ? 'Pas encore d’offre vérifiée. Je réessaie à la prochaine recherche.' : 'Les offres s’afficheront ici.')); return; }
const prix = offres.map(o => nombre(o.prix_pp)).filter(p => p != null), min = prix.length ? Math.min(...prix) : null;
remplir(ol, offres.map((o, i) => ligneOffre(o, i, min)));
}
function ligneOffre(o, i, min) {
const id = 'offre-' + i, p = nombre(o.prix_pp), ecart = p != null && min != null ? p - min : null;
const jours = nombre(o.jours), frais = nombre(o.frais_valise_pp);
const tete = h('button', { class: 'o-tete', type: 'button', 'aria-expanded': 'false', 'aria-controls': id },
h('span', { class: 'o-ville' }, etiquette(o)),
h('span', { class: 'o-prix' }, p != null ? eur(p) : '—', icone('bas')),
h('span', { class: 'o-infos' }, [o.dates, jours && jours + ' jours'].filter(Boolean).join(' · ')),
h('span', { class: 'o-ecart' }, ecart == null ? '' : ecart === 0 ? (i === 0 ? 'le moins cher' : 'même prix') : ['+' + eur(ecart), h('span', { class: 'vh' }, ' par rapport à la moins chère')]),
h('span', { class: 'o-cie' }, [o.compagnie, o.escales, frais && 'valise +' + eur(frais)].filter(Boolean).join(' · ')),
o.alerte && h('span', { class: 'o-alerte' }, icone('alerte'), o.alerte));
const detail = h('div', { class: 'o-detail', id, hidden: true }, fiche(o), actionsOffre(o));
tete.addEventListener('click', () => { const ouvrir = tete.getAttribute('aria-expanded') !== 'true'; tete.setAttribute('aria-expanded', String(ouvrir)); detail.hidden = !ouvrir; });
return h('li', { class: 'offre' }, tete, detail);
}
function fiche(o) {
const l = [], vol = (v, d) => [v, d].filter(Boolean).join(' · ');
if (o.vol_aller) l.push(['Aller', vol(o.vol_aller, o.duree_aller)]);
if (o.vol_retour) l.push(['Retour', vol(o.vol_retour, o.duree_retour)]);
if (!o.vol_aller && !o.vol_retour) l.push(['Horaires', 'Pas encore vérifiés : ouvre l’offre pour les voir.']);
const tot = nombre(o.prix_total), pc = nombre(o.prix_compagnie_pp), kp = nombre(o.kayak_pp), frais = nombre(o.frais_valise_pp);
if (tot != null) l.push(['Pour 3', eur(tot) + (o.vendeur ? ' chez ' + o.vendeur : '')]);
const ail = [];
if (pc != null && pc !== nombre(o.prix_pp)) ail.push((o.compagnie ? o.compagnie + ' en direct' : 'En direct') + ' : ' + eur(pc));
if (kp != null) ail.push('Kayak : ' + eur(kp));
if (ail.length) l.push(['Ailleurs', ail.join(' · ')]);
l.push(['Valise', frais ? `En plus : ${eur(frais)} par personne, déjà compté dans le prix` : maj1(o.valise || 'à vérifier')]);
if (o.avis_google) l.push(['Avis', o.avis_google]);
return h('dl', { class: 'fiche' }, l.map(([a, b]) => [h('dt', null, a), h('dd', null, b)]));
}
function actionsOffre(o) {
const kp = nombre(o.kayak_pp);
const a = [sur(o.lien) && lienExt('Voir l’offre', o.lien, 'btn btn-plein', ' sur Google Flights'),
sur(o.lien_kayak) && lienExt(kp != null ? 'Kayak · ' + eur(kp) : 'Kayak', o.lien_kayak, 'btn btn-ligne', ', comparer sur Kayak')].filter(Boolean);
return a.length ? h('div', { class: 'actions' }, a) : null;
}

// ---------- Calendrier : une bande par ville, une case par jour ----------
function dessinerCalendrier() {
const box = $('calendrier'), lec = $('calendrier-lecture'), leg = $('calendrier-legende'), W = box.clientWidth;
if (!W) return;
const cases = (donnees && Array.isArray(donnees.calendrier) ? donnees.calendrier : [])
.filter(c => c && c.ville && /^\d{4}-\d\d-\d\d$/.test(c.depart) && nombre(c.prix_pp) != null);
if (!cases.length) {
remplir(box, h('p', { class: 'vide' }, donnees ? 'Pas encore de calendrier : il arrive avec la prochaine recherche.' : 'Le calendrier s’affichera ici.'));
remplir(lec); leg.hidden = true; box.removeAttribute('tabindex'); return;
}
box.tabIndex = 0; leg.hidden = false;
const ordre = Object.keys(KANJI), rang = v => ordre.includes(v) ? ordre.indexOf(v) : 99;
const noms = [...new Set(cases.map(c => c.ville))].sort((a, b) => rang(a) - rang(b));
const jours = [...new Set(cases.map(c => c.depart))].sort(), n = jours.length;
const cle = (v, j) => v + '|' + j, index = new Map(cases.map(c => [cle(c.ville, c.depart), c]));
const prix = cases.map(c => +c.prix_pp), pmin = Math.min(...prix), pmax = Math.max(...prix), minV = {};
cases.forEach(c => { if (!(minV[c.ville] <= +c.prix_pp)) minV[c.ville] = +c.prix_pp; });
const b = base(), fV = b * 15 / 17, fP = b * 12 / 17, fD = b * 13 / 17;
const hL = Math.round(fV * 1.5), hC = Math.round(b * 1.45), esp = Math.round(b * .9), hR = hL + hC + esp;
const H = noms.length * hR + Math.round(fP * 1.6), g = W / n >= 9 ? 2 : 1, cw = (W - g * (n - 1)) / n, X = j => j * (cw + g);
const top = cases.reduce((a, c) => +c.prix_pp < +a.prix_pp || (+c.prix_pp === +a.prix_pp && c.depart < a.depart) ? c : a);
const long = { weekday: 'long', day: 'numeric', month: 'long' };
const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img',
'aria-label': `Prix le plus bas par jour de départ, du ${jourVoyage(jours[0], { day: 'numeric', month: 'long' })} au ${jourVoyage(jours[n - 1], { day: 'numeric', month: 'long' })}, pour ${noms.length} villes. Le moins cher : ${top.ville}, départ le ${jourVoyage(top.depart, long)}, ${eur(+top.prix_pp)} par personne.` });
const bande = s('rect', { class: 'cal-bande', y: hL - 6, height: (noms.length - 1) * hR + hC + 12, width: cw + 6, rx: 4 });
svg.append(bande);
noms.forEach((nom, i) => {
const y0 = i * hR, yc = y0 + hL, t = s('text', { x: 0, y: y0 + fV, class: 'cal-ville', 'font-size': fV.toFixed(1) }, nom);
if (KANJI[nom]) { const k = s('tspan', { class: 'cal-kanji', dx: 6, 'font-size': fP.toFixed(1), lang: 'ja' }, KANJI[nom]); t.append(k); }
svg.append(t, s('text', { x: W, y: y0 + fV, 'text-anchor': 'end', class: 'cal-des', 'font-size': fD.toFixed(1) }, 'dès ' + eur(minV[nom])));
jours.forEach((jr, j) => {
const c = index.get(cle(nom, jr)), x = X(j);
if (!c) { svg.append(s('rect', { x: x + .5, y: yc + .5, width: Math.max(1, cw - 1), height: hC - 1, rx: 2, class: 'cal-vide' })); return; }
const p = +c.prix_pp, sous = p <= SEUIL;
svg.append(s('rect', { x, y: yc, width: cw, height: hC, rx: Math.min(3, cw / 4).toFixed(1), class: 'cal-case' + (sous ? ' sous' : ''),
'fill-opacity': (pmax === pmin ? .85 : .9 - (p - pmin) / (pmax - pmin) * .76).toFixed(2) }));
if (sous) svg.append(s('circle', { cx: x + cw / 2, cy: yc + hC / 2, r: borne(cw / 5, 1.3, 2.4).toFixed(1), class: 'cal-point' }));
if (p === minV[nom]) svg.append(s('rect', { x: x + .5, y: yc + hC + 3, width: Math.max(2, cw - 1), height: 2, rx: 1, class: 'cal-min' }));
});
});
// Axe des jours : premier, 1er du mois, chaque semaine, dernier, sans chevauchement
const poses = [];
jours.forEach((jr, j) => {
const d = +jr.slice(8);
if (!(j === 0 || j === n - 1 || d === 1 || (d - 1) % 7 === 0)) return;
const txt = j === 0 || j === n - 1 || d === 1 ? jourVoyage(jr, { day: 'numeric', month: 'short' }) : String(d), w = mesure(txt, fP);
let x = X(j) + cw / 2, ancre = 'middle', g0 = x - w / 2, d0 = x + w / 2;
if (g0 < 0) { x = 0; ancre = 'start'; g0 = 0; d0 = w; }
if (d0 > W) { x = W; ancre = 'end'; g0 = W - w; d0 = W; }
poses.push({ x, ancre, g0, d0, txt, fin: j === n - 1 });
});
const gardes = [];
for (const p of poses) {
while (p.fin && gardes.length > 1 && p.g0 < gardes[gardes.length - 1].d0 + 8) gardes.pop();
if (gardes.length && p.g0 < gardes[gardes.length - 1].d0 + 8) continue;
gardes.push(p);
}
gardes.forEach(p => svg.append(s('text', { x: p.x, y: H - 2, 'text-anchor': p.ancre, class: 'cal-axe', 'font-size': fP.toFixed(1) }, p.txt)));
const anneau = s('rect', { class: 'cal-anneau', width: cw + 4, height: hC + 4, rx: (Math.min(3, cw / 4) + 1.5).toFixed(1) });
svg.append(anneau);
const choisir = (nom, jr) => {
const c = index.get(cle(nom, jr)); if (!c) return;
choix.cal = cle(nom, jr);
const j = jours.indexOf(jr), i = noms.indexOf(nom), p = +c.prix_pp, jrs = nombre(c.jours);
anneau.setAttribute('x', X(j) - 2); anneau.setAttribute('y', i * hR + hL - 2); bande.setAttribute('x', X(j) - 3);
remplir(lec, h('span', { class: 'lecture-titre' }, ville(nom), ' · ', maj1(jourVoyage(jr, long))),
h('span', { class: 'lecture-valeur' }, h('b', null, eur(p)), ' par personne', jrs && ` · ${jrs} jours`, p <= SEUIL && ' · sous ton seuil'));
};
const versCase = (i, j) => {
const nom = noms[borne(i, 0, noms.length - 1)]; j = borne(j, 0, n - 1);
for (let d = 0; d < n; d++) for (const k of [j - d, j + d]) if (index.has(cle(nom, jours[k]))) return choisir(nom, jours[k]);
};
box.replaceChildren(svg);
const [n0, j0] = (choix.cal || '').split('|');
index.has(choix.cal) ? choisir(n0, j0) : choisir(top.ville, top.depart);
const depuis = e => { const r = svg.getBoundingClientRect(); versCase(Math.floor((e.clientY - r.top) / hR), Math.floor((e.clientX - r.left) / (cw + g))); };
let actif = false;
svg.onpointerdown = e => { actif = true; depuis(e); };
svg.onpointermove = e => { if (actif) depuis(e); };
svg.onpointerup = svg.onpointercancel = svg.onpointerleave = () => { actif = false; };
box.onkeydown = e => {
const k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], Home: [0, -n], End: [0, n] }[e.key];
if (!k) return;
e.preventDefault();
const [nom, jr] = choix.cal.split('|');
versCase(noms.indexOf(nom) + k[0], jours.indexOf(jr) + k[1]);
};
remplir(leg,
h('li', null, h('span', { class: 'pastille sous', 'aria-hidden': 'true' }), 'Sous ton seuil'),
h('li', null, h('span', { class: 'pastille min', 'aria-hidden': 'true' }), 'Le moins cher de la ville'),
h('li', null, h('span', { class: 'vh' }, 'Teinte, du moins cher au plus cher : '), eur(pmin), h('span', { class: 'degrade', 'aria-hidden': 'true' }), eur(pmax)));
}

// ---------- Courbe du meilleur prix ----------
function dessinerCourbe() {
const box = $('courbe'), lec = $('courbe-lecture'), W = box.clientWidth;
if (!W) return;
const pts = (donnees && Array.isArray(donnees.historique) ? donnees.historique : []).filter(Boolean)
.map(p => ({ t: new Date(p.date), v: nombre(p.meilleur_pp), p })).filter(p => !isNaN(p.t) && p.v != null).sort((a, b) => a.t - b.t);
if (!pts.length) {
remplir(box, h('p', { class: 'vide' }, donnees ? 'Pas encore de mesure : la courbe commence à la prochaine recherche.' : 'La courbe s’affichera ici.'));
remplir(lec); box.removeAttribute('tabindex'); return;
}
box.tabIndex = 0;
const b = base(), fA = b * 12 / 17, fV = b * 13 / 17, H = Math.round(b * 11), vals = pts.map(p => p.v), fin = pts[pts.length - 1];
let lo = Math.min(SEUIL, ...vals), hi = Math.max(SEUIL, ...vals);
const mg = Math.max(40, (hi - lo) * .15), pas = pasJoli((hi - lo + 2 * mg) / 4);
lo = Math.floor((lo - mg) / pas) * pas; hi = Math.ceil((hi + mg) / pas) * pas;
const ticks = []; for (let v = lo; v <= hi + 1e-6; v += pas) ticks.push(v);
const m = { l: Math.max(...ticks.map(v => mesure(eur(v), fA))) + 10, r: mesure(eur(fin.v), fV, 600) + 14, t: 10, b: Math.round(fA * 2.4) };
let t0 = +pts[0].t, t1 = +fin.t;
if (t0 === t1) { t0 -= 6 * 36e5; t1 += 6 * 36e5; }
const X = t => m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r), Y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img',
'aria-label': `Meilleur prix par personne à chaque recherche : ${pts.length} mesure${pts.length > 1 ? 's' : ''}, de ${eur(Math.min(...vals))} à ${eur(Math.max(...vals))}. Dernière : ${eur(fin.v)}. Seuil : ${eur(SEUIL)}.` });
svg.append(s('rect', { x: m.l, y: Y(SEUIL), width: W - m.l - m.r, height: Math.max(0, Y(lo) - Y(SEUIL)), class: 'c-zone' }));
ticks.forEach(v => svg.append(s('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'c-grille' }),
s('text', { x: m.l - 8, y: Y(v), dy: '.32em', 'text-anchor': 'end', class: 'c-axe', 'font-size': fA.toFixed(1) }, eur(v))));
svg.append(s('line', { x1: m.l, x2: W - m.r, y1: Y(SEUIL), y2: Y(SEUIL), class: 'c-seuil' }),
s('text', { x: m.l + 6, y: Y(SEUIL) - 6, class: 'c-seuil-txt', 'font-size': fA.toFixed(1) }, 'seuil ' + eur(SEUIL)));
const nbX = Math.max(2, Math.floor((W - m.l - m.r) / 96));
const ts = pts.length <= nbX ? pts.map(p => +p.t) : Array.from({ length: nbX }, (_, i) => t0 + i * (t1 - t0) / (nbX - 1));
const court = t1 - t0 <= 2 * 864e5;
let jourPrec = '';
ts.forEach((t, i) => {
const d = new Date(t), jour = fmt({ ...P, day: 'numeric', month: 'short' }, d);
const txt = court ? (jour !== jourPrec ? jour + ' ' : '') + heure(d) : jour;
jourPrec = jour;
const ancre = ts.length === 1 ? 'middle' : i === 0 ? 'start' : i === ts.length - 1 ? 'end' : 'middle';
svg.append(s('text', { x: ancre === 'start' ? m.l : ancre === 'end' ? W - m.r : X(t), y: H - 4, 'text-anchor': ancre, class: 'c-axe', 'font-size': fA.toFixed(1) }, txt));
});
if (pts.length > 1) svg.append(s('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + X(+p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(''), class: 'c-ligne' }));
const guide = s('line', { y1: m.t, y2: H - m.b, class: 'c-guide' }), anneau = s('circle', { r: 9, class: 'c-anneau' });
svg.append(guide);
pts.forEach((p, i) => svg.append(s('circle', { cx: X(+p.t), cy: Y(p.v), r: i === pts.length - 1 ? 5 : 3.5, class: 'c-point v-' + (MOTS[p.p.verdict] ? p.p.verdict : 'x') })));
svg.append(anneau, s('text', { x: X(+fin.t) + 10, y: Y(fin.v), dy: '.32em', class: 'c-valeur', 'font-size': fV.toFixed(1) }, eur(fin.v)));
const choisir = k => {
k = borne(k, 0, pts.length - 1);
const p = pts[k], x = X(+p.t);
choix.courbe = +p.t;
guide.setAttribute('x1', x); guide.setAttribute('x2', x); anneau.setAttribute('cx', x); anneau.setAttribute('cy', Y(p.v));
remplir(lec, h('span', { class: 'lecture-titre' }, h('b', null, eur(p.v)), ' par personne', MOTS[p.p.verdict] && ' · ' + MOTS[p.p.verdict]),
h('span', { class: 'lecture-valeur' }, [[p.p.trajet, p.p.dates].filter(Boolean).join(', '), 'recherche du ' + quand(p.t)].filter(Boolean).join(' · ')));
};
box.replaceChildren(svg);
const k0 = pts.findIndex(p => +p.t === choix.courbe);
choisir(k0 < 0 ? pts.length - 1 : k0);
const proche = e => { const x = e.clientX - svg.getBoundingClientRect().left; let k = 0; pts.forEach((p, i) => { if (Math.abs(X(+p.t) - x) < Math.abs(X(+pts[k].t) - x)) k = i; }); choisir(k); };
let actif = false;
svg.onpointerdown = e => { actif = true; proche(e); };
svg.onpointermove = e => { if (actif) proche(e); };
svg.onpointerup = svg.onpointercancel = svg.onpointerleave = () => { actif = false; };
box.onkeydown = e => {
const d = { ArrowLeft: -1, ArrowRight: 1, Home: -1e6, End: 1e6 }[e.key];
if (d == null) return;
e.preventDefault(); choisir(pts.findIndex(p => +p.t === choix.courbe) + d);
};
}

function afficherChiffres(r) {
const bas = r && nombre(r.plus_bas_pp), dv = r && nombre(r.evolution_pp), nb = r && nombre(r.nb_recherches);
const l = [bas != null && ['Plus bas vu', eur(bas)], ['Variation', dv == null ? '—' : dv === 0 ? 'Stable' : (dv < 0 ? '−' : '+') + eur(Math.abs(dv))], nb != null && ['Recherches', num(nb)]].filter(Boolean);
remplir($('chiffres'), r ? l.map(([a, v]) => h('div', null, h('dt', null, a), h('dd', null, v))) : '');
}

// ---------- Sites, explications ----------
function afficherInfos(r) {
const sites = String(r && r.sites || '').split(' · ').map(x => x.trim()).filter(Boolean).map(x => {
const i = x.indexOf(' : '), st = i < 0 ? '' : x.slice(i + 3).trim();
return { nom: i < 0 ? x : x.slice(0, i), st, ok: /^ok\b/i.test(st) };
});
$('sites-resume').textContent = sites.length ? `${sites.filter(x => x.ok).length} sur ${sites.length}` : '';
remplir($('sites-liste'), sites.length ? sites.map(x => h('li', null, icone(x.ok ? 'ok' : 'non', x.ok ? 'site-ok' : 'site-non'),
h('span', null, x.nom), h('span', { class: 'site-statut' }, x.ok ? 'Consulté' : maj1(x.st) || 'Pas d’information')))
: h('li', { class: 'vide' }, 'Pas encore d’information.'));
$('sites-quand').textContent = r && quand(r.maj) ? 'Pendant la recherche du ' + quand(r.maj) + '.' : '';
const c = r && typeof r.conseil === 'string' ? r.conseil.trim() : '';
$('note-bloc').hidden = !c;
$('note-texte').textContent = c;
}

// ---------- Segmented control ----------
const ONGLETS = ['offres', 'calendrier', 'evolution'];
const DESSINS = { regle: dessinerRegle, calendrier: dessinerCalendrier, courbe: dessinerCourbe };
function montrer(nom, focus) {
ONGLETS.forEach((n, i) => {
const t = $('tab-' + n), actif = n === nom;
t.setAttribute('aria-selected', String(actif)); t.tabIndex = actif ? 0 : -1;
$('vue-' + n).hidden = !actif;
if (actif) { $('segments').style.setProperty('--i', i); if (focus) t.focus(); }
});
if (donnees) { if (nom === 'calendrier') dessinerCalendrier(); if (nom === 'evolution') dessinerCourbe(); }
if ($('segments-zone').classList.contains('colle')) $('vues').scrollIntoView({ block: 'start' });
}
ONGLETS.forEach(n => $('tab-' + n).addEventListener('click', () => montrer(n)));
$('segments').addEventListener('keydown', e => {
const i = ONGLETS.findIndex(n => $('tab-' + n).getAttribute('aria-selected') === 'true');
const k = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: ONGLETS.length - 1 }[e.key];
if (k == null) return;
e.preventDefault(); montrer(ONGLETS[(k + ONGLETS.length) % ONGLETS.length], true);
});
if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => $('segments-zone').classList.toggle('colle', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('sentinelle'));

// ---------- Feuilles (bottom sheets) ----------
function ouvrir(d) {
if (!d || d.open) return;
d.showModal();
requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('ouverte')));
}
function fermer(d) {
if (!d.open || d.dataset.ferme) return;
d.dataset.ferme = '1'; d.style.transform = ''; d.classList.remove('ouverte', 'glisse');
setTimeout(() => { d.close(); delete d.dataset.ferme; }, reduit() ? 0 : 320);
}
document.querySelectorAll('[data-feuille]').forEach(b => b.addEventListener('click', () => ouvrir($(b.dataset.feuille))));
document.querySelectorAll('.feuille').forEach(d => {
d.addEventListener('cancel', e => { e.preventDefault(); fermer(d); });
d.addEventListener('click', e => { if (e.target === d) fermer(d); });
d.querySelector('.fermer').addEventListener('click', () => fermer(d));
const tete = d.querySelector('.feuille-tete');
let y0 = null, dy = 0, t0 = 0;
tete.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; t0 = e.timeStamp; dy = 0; d.classList.add('glisse'); tete.setPointerCapture(e.pointerId); });
tete.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); d.style.transform = `translateY(${dy}px)`; });
const lacher = e => {
if (y0 == null) return;
const v = dy / Math.max(1, e.timeStamp - t0); y0 = null; d.classList.remove('glisse');
if (dy > 110 || v > .6) fermer(d); else d.style.transform = '';
};
tete.addEventListener('pointerup', lacher); tete.addEventListener('pointercancel', lacher);
});
// Essai : le bouton ne fait rien d'autre que rappeler la note.
$('notif-activer').addEventListener('click', () => {
const n = $('notif-note'), t = n.textContent;
n.classList.remove('signal'); void n.offsetWidth; n.classList.add('signal');
n.textContent = ''; requestAnimationFrame(() => { n.textContent = t; });
});

// ---------- Démarrage ----------
document.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });
document.addEventListener('touchstart', () => {}, { passive: true }); // états pressés sur iOS
$('actualiser').addEventListener('click', charger);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - chargeLe > 5 * 60e3) charger(); });
const largeurs = {};
if ('ResizeObserver' in window) {
const ro = new ResizeObserver(es => es.forEach(e => {
const id = e.target.id, w = Math.round(e.contentRect.width);
if (largeurs[id] === w) return;
largeurs[id] = w;
if (w && donnees) DESSINS[id]();
}));
Object.keys(DESSINS).forEach(id => ro.observe($(id)));
} else {
let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (donnees) Object.values(DESSINS).forEach(f => f()); }, 150); });
}
addEventListener('orientationchange', () => setTimeout(() => { if (donnees) Object.values(DESSINS).forEach(f => f()); }, 300));
charger();
