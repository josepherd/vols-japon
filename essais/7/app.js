'use strict';
// Vols Japon · version d'essai 7 « Façon apps Apple ».
// Le conseil d'abord, puis une courbe façon app Bourse, des offres faciles à comparer et le calendrier des départs.
const SEUIL = 1100;
const ORDRE = ['Tokyo', 'Osaka', 'Nagoya', 'Fukuoka', 'Sapporo'];
const ONGLETS = ['conseil', 'offres', 'departs', 'infos'];
const TITRES = { conseil: 'Vols Japon', offres: 'Offres', departs: 'Quel jour partir', infos: 'Infos' };
const VERDICTS = { acheter: ['ok', 'Achète'], surveiller: ['mid', 'Attends un peu'], attendre: ['ko', 'Attends'] };
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const num = n => nf.format(Math.round(n));
const eur = n => num(n) + ' €';
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const NS = 'http://www.w3.org/2000/svg';
const sv = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; };
const nb = v => (v == null || v === '' ? NaN : Number(v));
const ok = Number.isFinite;
const sur = u => typeof u === 'string' && /^https:\/\//i.test(u);
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const maj1 = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const classe = p => (p <= SEUIL ? 0 : p <= SEUIL + 100 ? 1 : p <= SEUIL + 200 ? 2 : 3);
const ICO = {
ok: '<circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.4l2.6 2.6 5-5.4"/>',
mid: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
ko: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9.2v5.6M14 9.2v5.6"/>',
bas: '<path d="M12 5v14M6.5 13.5L12 19l5.5-5.5"/>',
haut: '<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/>',
egal: '<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>',
chev: '<path d="M9.5 6l6 6-6 6"/>',
ext: '<path d="M8 16L16 8M9.5 8H16v6.5"/>',
alerte: '<path d="M12 4.8l8.2 14.2H3.8z"/><path d="M12 10.2v3.8M12 16.6v.1"/>',
valise: '<rect x="4" y="8" width="16" height="11.5" rx="2.5"/><path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8"/>',
coche: '<path d="M6.5 12.5l3.5 3.5 7.5-8"/>',
moins: '<path d="M7.5 12h9"/>',
info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>',
escale: '<circle cx="5.5" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/><circle cx="12" cy="12" r="1.2"/><path d="M7.5 12h2.5M14 12h2.5"/>',
avion: '<path d="M21 12c0-.8-.7-1.3-1.5-1.3H15L10.5 4H8.7l2.4 6.7H6.4L4.8 8.5H3.5l.9 3.5-.9 3.5h1.3l1.6-2.2h4.7L8.7 20h1.8l4.5-6.7h4.5c.8 0 1.5-.5 1.5-1.3z"/>',
cloche: '<path d="M6.5 16.5v-5a5.5 5.5 0 0 1 11 0v5l1.5 1.5H5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
pin: '<path d="M12 20.5s-6-5.4-6-10.3a6 6 0 0 1 12 0c0 4.9-6 10.3-6 10.3z"/><circle cx="12" cy="10.2" r="2.2"/>',
jauge: '<path d="M4.5 16.5a7.5 7.5 0 1 1 15 0"/><path d="M12 15l3.5-4"/>',
perso: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'
};
function ico(n, c) {
const s = sv('svg', { class: 'ico' + (c ? ' ' + c : ''), viewBox: '0 0 24 24', 'aria-hidden': 'true' });
s.innerHTML = ICO[n];
return s;
}
function lien(x, href, c, label) {
const a = el('a', c, x);
a.href = href; a.target = '_blank'; a.rel = 'noopener';
if (label) a.setAttribute('aria-label', label);
a.append(ico('ext'));
return a;
}
const fmt = (o, d) => new Intl.DateTimeFormat('fr-FR', o).format(d);
const P = { timeZone: 'Europe/Paris' };
const U = { timeZone: 'UTC' };
const jourParis = d => fmt({ ...P, year: 'numeric', month: 'numeric', day: 'numeric' }, d);
const heure = d => fmt({ ...P, hour: '2-digit', minute: '2-digit' }, d);
const jourCourtP = d => fmt({ ...P, day: 'numeric', month: 'short' }, d);
const quandCourt = d => fmt({ ...P, weekday: 'short', day: 'numeric', month: 'short' }, d) + ' à ' + heure(d);
const dUTC = iso => new Date(iso + 'T12:00:00Z');
const jourLong = iso => fmt({ ...U, weekday: 'long', day: 'numeric', month: 'long' }, dUTC(iso));
const jourMoy = iso => fmt({ ...U, weekday: 'short', day: 'numeric', month: 'short' }, dUTC(iso));
const moisCourt = iso => fmt({ ...U, month: 'short' }, dUTC(iso));
function relatif(d) {
if (isNaN(d)) return '';
const j = jourParis(d);
if (j === jourParis(new Date())) return "aujourd'hui à " + heure(d);
if (j === jourParis(new Date(Date.now() - 864e5))) return 'hier à ' + heure(d);
return 'le ' + jourCourtP(d) + ' à ' + heure(d);
}
function depuis(t, ref) {
const d = new Date(t);
if (jourParis(d) === jourParis(new Date(ref))) return heure(d);
if (jourParis(d) === jourParis(new Date(ref - 864e5))) return 'hier ' + heure(d);
return 'le ' + jourCourtP(d);
}
// ---------- État ----------
let D = null, indispo = false, dernierChargement = 0;
let M = { r: null, offres: [], histo: [], cal: [] };
let onglet = 'conseil', villeSel = 'Toutes', jourSel = null, CAL = null;
let selC = null, etatC = null, largeurC = -1;
const defil = {};
// ---------- Données ----------
async function charger() {
document.body.classList.add('encours');
$('actualiser').setAttribute('aria-busy', 'true');
try {
const r = await fetch('../../data.json?t=' + Date.now(), { cache: 'no-store' });
if (!r.ok) throw new Error('HTTP ' + r.status);
D = await r.json();
indispo = false;
dernierChargement = Date.now();
$('erreur').hidden = true;
rendre();
} catch (e) {
const er = $('erreur');
er.textContent = D ? 'Hors ligne : ce sont les prix de la dernière ouverture.' : 'Impossible de charger les prix : vérifie ta connexion, puis actualise.';
er.hidden = false;
if (!D) { indispo = true; rendre(); }
} finally {
document.body.classList.remove('charge', 'encours');
$('actualiser').removeAttribute('aria-busy');
}
}
function rendre() {
const d = D || {};
const liste = k => (Array.isArray(d[k]) ? d[k] : []);
M = {
r: liste('releve')[0] || null,
offres: liste('offres').filter(o => o && ok(nb(o.prix_pp)))
.sort((a, b) => nb(a.prix_pp) - nb(b.prix_pp) || (nb(a.rang) || 0) - (nb(b.rang) || 0)),
histo: liste('historique').map(h => ({ t: +new Date(h && h.date), v: nb(h && h.meilleur_pp), trajet: (h && h.trajet) || '', dates: (h && h.dates) || '' }))
.filter(p => ok(p.t) && ok(p.v) && p.v > 0).sort((a, b) => a.t - b.t),
cal: liste('calendrier').map(c => ({ ville: String((c && c.ville) || ''), d: String((c && c.depart) || ''), p: nb(c && c.prix_pp), j: nb(c && c.jours) }))
.filter(c => c.ville && /^\d{4}-\d{2}-\d{2}$/.test(c.d) && ok(c.p) && c.p > 0)
};
rendreTete(); rendreConseil(); rendreCourbe(); rendreOffres(); rendreDeparts(); rendreInfos();
}
function rendreTete() {
const r = M.r, q = r ? relatif(new Date(r.maj)) : '';
$('maj2').textContent = r
? [q ? 'Mise à jour ' + q : '', r.prochaine ? 'prochaine ' + String(r.prochaine).replace(/ /g, ' ') : ''].filter(Boolean).join(' · ')
: indispo ? 'Prix indisponibles pour l\'instant.' : 'Pas encore de recherche.';
}
// ---------- Conseil ----------
function rendreConseil() {
const { r, offres } = M, o0 = offres[0];
let pp = nb(r && r.meilleur_pp); if (!ok(pp) && o0) pp = nb(o0.prix_pp);
let tot = nb(r && r.meilleur_total); if (!ok(tot) && o0) tot = nb(o0.prix_total);
const v = r && VERDICTS[r.verdict] ? r.verdict : ok(pp) ? (pp <= SEUIL ? 'acheter' : 'attendre') : '';
$('hero').dataset.v = v;
$('verdict').replaceChildren(...(v ? [ico(VERDICTS[v][0]), el('span', null, VERDICTS[v][1])]
: [el('span', null, indispo ? 'Prix indisponibles' : r ? 'Pas encore d\'offre' : 'Pas encore de recherche')]));
$('hero-n').textContent = ok(pp) ? eur(pp) : '— €';
$('hero-total').textContent = ok(tot) ? eur(tot) + ' pour vous 3' : ok(pp) ? '' : 'La prochaine recherche remplira cette page.';
const j = $('jauge');
j.hidden = !ok(pp);
if (ok(pp)) {
const max = Math.max(pp, SEUIL) * 1.12, ecart = SEUIL - pp;
const txt = ecart > 0 ? eur(ecart) + ' sous ton seuil' : ecart < 0 ? eur(-ecart) + ' au-dessus de ton seuil' : 'Pile sur ton seuil';
$('jauge-txt').textContent = txt;
$('jauge-seuil').style.left = (SEUIL / max * 100).toFixed(2) + '%';
requestAnimationFrame(() => { $('jauge-val').style.width = (pp / max * 100).toFixed(2) + '%'; });
j.setAttribute('aria-label', `${eur(pp)} par personne : ${txt} de ${eur(SEUIL)}.`);
}
const rt = $('hero-route');
rt.replaceChildren();
const trajet = (o0 && o0.trajet) || (r && r.trajet);
if (trajet) {
const b = el(o0 ? 'button' : 'div', 'route'), t = el('span');
t.append(el('b', null, trajet), el('span', null, [(o0 && o0.dates) || (r && r.dates), (o0 && o0.compagnie) || (r && r.compagnie)].filter(Boolean).join(' · ')));
b.append(t);
if (o0) { b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.append(ico('chev', 'chev')); b.addEventListener('click', () => ouvrirOffre(o0, b)); }
rt.append(b);
}
const a = $('hero-actions');
a.replaceChildren();
const l = sur(r && r.lien) ? r.lien : o0 && sur(o0.lien) ? o0.lien : '';
if (l) a.append(lien('Voir l\'offre', l, 'btn'));
if (o0 && sur(o0.lien_kayak)) a.append(lien('Kayak', o0.lien_kayak, 'btn gris', 'Comparer sur Kayak'));
a.hidden = !a.children.length;
}
// ---------- Courbe façon app Bourse ----------
function tendance(pts) {
if (pts.length < 2) return null;
const w = pts.slice(-6), n = w.length;
const xs = w.map(p => (p.t - w[0].t) / 864e5), ys = w.map(p => p.v);
const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
let nu = 0, de = 0;
for (let i = 0; i < n; i++) { nu += (xs[i] - mx) * (ys[i] - my); de += (xs[i] - mx) ** 2; }
const total = (de ? nu / de : 0) * (xs[n - 1] - xs[0]);
return Math.abs(total) < Math.max(10, my * 0.01) ? 0 : Math.sign(total);
}
function rendreCourbe() {
const { r, histo } = M;
const e = nb(r && r.evolution_pp), pu = $('evol');
pu.hidden = !ok(e);
if (ok(e)) {
const prev = histo.length > 1 ? histo[histo.length - 2] : null;
pu.className = 'puce' + (e < 0 ? ' bas' : e > 0 ? ' haut' : '');
pu.replaceChildren(ico(e < 0 ? 'bas' : e > 0 ? 'haut' : 'egal'),
el('span', null, (e === 0 ? 'Stable' : (e > 0 ? '+' : '−') + eur(Math.abs(e))) + (prev ? ' depuis ' + depuis(prev.t, histo[histo.length - 1].t) : '')));
}
const vs = histo.map(p => p.v);
const bas = ok(nb(r && r.plus_bas_pp)) ? nb(r.plus_bas_pp) : vs.length ? Math.min(...vs) : NaN;
const haut = vs.length ? Math.max(...vs) : NaN;
const td = tendance(histo);
const st = $('stats');
st.replaceChildren();
const tuile = (k, ...v) => { const li = el('li'), b = el('b'); b.append(...v); li.append(el('span', null, k), b); st.append(li); };
tuile('Plus bas', ok(bas) ? eur(bas) : '—');
tuile('Plus haut', ok(haut) ? eur(haut) : '—');
if (td == null) tuile('Tendance', '—');
else tuile('Tendance', ico(td < 0 ? 'bas' : td > 0 ? 'haut' : 'egal'), td < 0 ? 'Baisse' : td > 0 ? 'Hausse' : 'Stable');
tuile('Seuil', eur(SEUIL));
$('table-vue').hidden = !histo.length;
$('table-titre').textContent = histo.length > 1 ? `Voir les ${histo.length} recherches` : 'Voir la recherche';
$('releves').replaceChildren(...histo.slice().reverse().map(p => {
const li = el('li');
li.append(el('span', null, quandCourt(new Date(p.t))), el('span', null, [p.trajet, p.dates].filter(Boolean).join(', ')), el('b', null, eur(p.v)));
return li;
}));
selC = null;
dessinerCourbe();
}
function pasNet(brut) {
const p = Math.pow(10, Math.floor(Math.log10(brut || 1))), f = brut / p;
return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
function mesure(svg, x, c) {
const t = sv('text', { class: c }, x);
svg.append(t);
const w = t.getComputedTextLength() || x.length * 7;
t.remove();
return w;
}
function dessinerCourbe() {
const box = $('courbe'), pts = M.histo;
const W = Math.round(box.clientWidth), H = Math.round(box.clientHeight) || 200;
etatC = null; largeurC = W;
box.replaceChildren();
if (!pts.length) {
lecture(null);
if (D || indispo) box.append(el('p', 'vide', indispo ? 'Courbe indisponible pour l\'instant.' : 'La courbe apparaîtra après la première recherche.'));
return;
}
if (W < 60) return;
const vs = pts.map(p => p.v), vmin = Math.min(...vs), vmax = Math.max(...vs), der = pts.length - 1;
const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label':
`Meilleur prix par personne à chaque recherche : ${pts.length} recherche${pts.length > 1 ? 's' : ''}, de ${eur(vs[0])} à ${eur(vs[der])}. Plus bas : ${eur(vmin)}. Seuil : ${eur(SEUIL)}.` });
box.append(svg);
let lo = Math.min(vmin, SEUIL), hi = Math.max(vmax, SEUIL);
const marge = Math.max(30, (hi - lo) * 0.2), pas = pasNet((hi - lo + 2 * marge) / 3);
lo = Math.floor((lo - marge) / pas) * pas; hi = Math.ceil((hi + marge) / pas) * pas;
const ticks = [];
for (let v = lo; v <= hi + 0.5; v += pas) ticks.push(v);
const lw = Math.max(...ticks.map(v => mesure(svg, num(v), 'axe')));
const X0 = 16, X1 = W - 26 - lw, Y0 = 18, Y1 = H - 26;
let t0 = pts[0].t, t1 = pts[der].t;
if (t1 - t0 < 6e4) { t0 -= 6 * 36e5; t1 += 6 * 36e5; }
const x = t => X0 + (t - t0) / (t1 - t0) * (X1 - X0);
const y = v => Y0 + (hi - v) / (hi - lo) * (Y1 - Y0);
for (const v of ticks) {
if (v !== SEUIL) svg.append(sv('line', { class: 'grille', x1: X0, x2: X1, y1: y(v), y2: y(v) }));
svg.append(sv('text', { class: 'axe', x: W - 16, y: y(v), dy: '.35em', 'text-anchor': 'end' }, num(v)));
}
const ys = y(SEUIL);
svg.append(sv('line', { class: 'seuil-l', x1: X0, x2: X1, y1: ys, y2: ys }));
const Pp = pts.map(p => [x(p.t), y(p.v)]);
if (Pp.length > 1) {
const d = Pp.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)).join('');
const id = 'aire' + Date.now().toString(36);
const g = sv('linearGradient', { id, x1: 0, x2: 0, y1: 0, y2: 1 }), defs = sv('defs');
g.append(sv('stop', { offset: 0, class: 'aire0' }), sv('stop', { offset: 1, class: 'aire1' }));
defs.append(g); svg.append(defs);
svg.append(sv('path', { d: `${d}L${Pp[der][0].toFixed(1)},${Y1}L${Pp[0][0].toFixed(1)},${Y1}Z`, fill: `url(#${id})` }));
svg.append(sv('path', { class: 'ligne', d }));
}
if (Pp.length <= 24) Pp.forEach(q => svg.append(sv('circle', { class: 'pt', cx: q[0], cy: q[1], r: 2.5 })));
const stx = 'Seuil ' + eur(SEUIL), sw = mesure(svg, stx, 'seuil-t');
let sx = X0, sy = ys - Y0 < 14 ? ys + 15 : ys - 7;
let im = 0;
vs.forEach((v, i) => { if (v === vmin) im = i; });
const [mx, my] = Pp[im];
if (pts.length > 1) {
const lab = 'Plus bas ' + eur(vmin), mw = mesure(svg, lab, 'min-t');
const lx = Math.min(Math.max(mx, X0 + mw / 2), X1 - mw / 2);
const coupe = (ly, a, b) => Math.abs(ly - sy) < 14 && lx - mw / 2 < a + b && lx + mw / 2 > a;
let ly = my - 12;
if (ly < Y0 + 2 || coupe(ly, sx, sw)) ly = my + 20;
if (ly > Y1 - 4) ly = my - 12;
if (coupe(ly, sx, sw)) sx = X1 - sw;
svg.append(sv('text', { class: 'min-t', x: lx, y: ly, 'text-anchor': 'middle' }, lab));
if (im !== der) svg.append(sv('circle', { class: 'pt-f', cx: mx, cy: my, r: 4 }));
}
svg.append(sv('text', { class: 'seuil-t', x: sx, y: sy }, stx));
svg.append(sv('circle', { class: 'pt-f', cx: Pp[der][0], cy: Pp[der][1], r: 4.5 }));
const span = pts[der].t - pts[0].t;
const memeJour = jourParis(new Date(pts[0].t)) === jourParis(new Date(pts[der].t));
const fx = t => { const d = new Date(t); return memeJour ? heure(d) : span < 3 * 864e5 ? jourCourtP(d) + ' ' + heure(d) : jourCourtP(d); };
const kmax = Math.max(2, Math.min(4, Math.floor((X1 - X0) / 90) + 1));
const tx = pts.length === 1 ? [pts[0].t] : pts.length <= kmax ? pts.map(p => p.t) : Array.from({ length: kmax }, (_, i) => pts[0].t + i * span / (kmax - 1));
let droite = -Infinity;
tx.forEach((t, i) => {
const s = fx(t), w = mesure(svg, s, 'axe'), xi = x(t);
const anc = tx.length === 1 ? 'middle' : i === 0 ? 'start' : i === tx.length - 1 ? 'end' : 'middle';
const g0 = anc === 'start' ? xi : anc === 'end' ? xi - w : xi - w / 2;
if (g0 < droite + 8 && i !== tx.length - 1) return;
droite = g0 + w;
svg.append(sv('text', { class: 'axe', x: xi, y: H - 8, 'text-anchor': anc }, s));
});
const croix = sv('g', { class: 'croix', visibility: 'hidden' });
const cl = sv('line', { y1: Y0 - 10, y2: Y1 }), cd = sv('circle', { class: 'pt-f', r: 5.5 });
croix.append(cl, cd);
svg.append(croix);
etatC = { pts, Pp, croix, cl, cd };
if (selC != null && selC <= der) choisir(selC); else lecture(pts[der], true);
}
function lecture(p, derniere) {
$('lecture-v').textContent = p ? eur(p.v) : ' ';
const t = $('lecture-t');
if (!p) { t.replaceChildren(); return; }
t.replaceChildren((derniere ? 'dernière recherche, ' + relatif(new Date(p.t)) : 'recherche du ' + quandCourt(new Date(p.t))), el('br'), [p.trajet, p.dates].filter(Boolean).join(' · '));
}
function choisir(i) {
const e = etatC;
if (!e || i < 0 || i >= e.pts.length) return;
selC = i;
const [px, py] = e.Pp[i];
e.cl.setAttribute('x1', px); e.cl.setAttribute('x2', px);
e.cd.setAttribute('cx', px); e.cd.setAttribute('cy', py);
e.croix.setAttribute('visibility', 'visible');
lecture(e.pts[i], i === e.pts.length - 1);
}
// ---------- Offres ----------
function drapeaux(o) {
const f = [], val = String(o.valise || ''), frais = nb(o.frais_valise_pp);
if (o.alerte) f.push(['att', 'alerte', String(o.alerte).split(' · ').map(s => s.split(',')[0].trim()).filter(Boolean).join(' · ')]);
if (/en plus/i.test(val) || frais > 0) f.push(['neutre', 'valise', frais > 0 ? 'Valise ajoutée : +' + eur(frais) : 'Valise en plus']);
else if (/vérifier/i.test(val)) f.push(['neutre', 'valise', 'Valise à vérifier']);
else if (val && !/^inclus/i.test(val)) f.push(['neutre', 'valise', 'Valise : ' + val]);
return f;
}
function ligneOffre(o, best, premier) {
const li = el('li'), b = el('button', 'offre'), p = nb(o.prix_pp), t = el('span', 'o-txt');
b.type = 'button';
b.setAttribute('aria-haspopup', 'dialog');
t.append(el('span', 'o-route', o.trajet || 'Paris ⇄ Japon'));
const l2 = [o.dates, ok(nb(o.jours)) ? nb(o.jours) + ' jours' : ''].filter(Boolean).join(' · ');
const l3 = [o.compagnie, o.escales].filter(Boolean).join(' · ');
if (l2) t.append(el('span', 'o-l', l2));
if (l3) t.append(el('span', 'o-m', l3));
const fl = drapeaux(o);
if (fl.length) {
const f = el('span', 'o-al');
for (const [c, i, x] of fl) { const s = el('span', c); s.append(ico(i), x); f.append(s); }
t.append(f);
}
const px = el('span', 'o-prix');
px.append(el('b', null, eur(p)), p === best ? el('span', premier ? 'meilleur' : null, premier ? 'Meilleur prix' : 'Même prix') : el('span', null, '+' + eur(p - best)));
b.append(t, px, ico('chev', 'chev'));
b.addEventListener('click', () => ouvrirOffre(o, b));
li.append(b);
return li;
}
function rendreOffres() {
const { offres, r } = M, box = $('offres'), intro = $('offres-intro');
box.replaceChildren();
if (!offres.length) {
intro.textContent = indispo ? 'Offres indisponibles pour l\'instant.' : 'Pas encore d\'offre vérifiée.' + (r && r.prochaine ? ' Prochaine recherche ' + r.prochaine + '.' : '');
return;
}
const ps = offres.map(o => nb(o.prix_pp)), best = Math.min(...ps), max = Math.max(...ps), n = offres.length;
const sous = offres.filter(o => nb(o.prix_pp) <= SEUIL), dessus = offres.filter(o => nb(o.prix_pp) > SEUIL);
intro.textContent = (n === 1 ? '1 offre vérifiée' : `${n} offres vérifiées, de ${eur(best)} à ${eur(max)}`) +
(!dessus.length ? (n === 1 ? ', sous ton seuil.' : ', toutes sous ton seuil.') : !sous.length ? ', aucune sous ton seuil pour l\'instant.' : `, dont ${sous.length} sous ton seuil.`);
for (const [titre, liste] of [['Sous ton seuil', sous], ['Au-dessus de ton seuil', dessus]]) {
if (!liste.length) continue;
const ol = el('ol', 'groupe');
liste.forEach(o => ol.append(ligneOffre(o, best, o === offres[0])));
box.append(el('h2', 'groupe-t', titre), ol);
}
}
// ---------- Feuille du bas : détail d'une offre ----------
const F = $('feuille');
let declencheur = null;
const groupe = (items, avecIco) => { const g = el('div', 'groupe' + (avecIco ? ' liste-ico' : '')); g.append(...items); return g; };
function rangee(i, x, c) {
const d = el('div', 'rangee'), t = el('span', 'tuile' + (c ? ' ' + c : ''));
t.append(ico(i));
d.append(t, el('p', null, x));
return d;
}
function cle(k, v) { const d = el('div', 'rangee'); d.append(el('p', null, k), el('span', 'val', v)); return d; }
function jambe(nom, vol, duree) {
const m = /^(.*?)\s*·\s*(\d{1,2}:\d{2})\s*([A-Z]{3})\s*→\s*(\d{1,2}:\d{2})\s*(?:\(\+(\d+)\s*j\))?\s*([A-Z]{3})\s*$/.exec(String(vol));
const d = el('div', 'leg'), t = el('p', 'leg-t'), a = el('span');
a.append(el('b', null, nom), m ? ' · ' + m[1] : '');
t.append(a, el('span', null, duree || ''));
d.append(t);
if (!m) { d.append(el('p', null, String(vol))); return d; }
const h = el('p', 'leg-h'), arr = el('span', null, m[4]), v = el('span', 'leg-v'), ae = el('p', 'leg-a');
if (m[5]) arr.append(el('sup', null, '+' + m[5] + ' j'));
v.append(ico('avion', 'plein'));
h.append(el('span', null, m[2]), v, arr);
ae.append(el('span', null, m[3]), el('span', null, m[6]));
h.setAttribute('aria-hidden', 'true'); ae.setAttribute('aria-hidden', 'true');
d.append(h, ae, el('span', 'vh', `Départ ${m[2]} de ${m[3]}, arrivée ${m[4]}${m[5] ? ', ' + m[5] + ' jour plus tard' : ''} à ${m[6]}.`));
return d;
}
function ouvrirOffre(o, depuisEl) {
declencheur = depuisEl || null;
$('f-titre').textContent = o.trajet || 'Offre';
$('f-sous').textContent = [o.dates, ok(nb(o.jours)) ? nb(o.jours) + ' jours sur place' : ''].filter(Boolean).join(' · ');
const c = $('f-corps'), p = nb(o.prix_pp), tot = nb(o.prix_total), frais = nb(o.frais_valise_pp);
c.replaceChildren();
const pr = el('div', 'f-prix');
pr.append(el('b', null, eur(p)), el('span', 'pale', 'par personne, valise comprise'));
const sp = [ok(tot) ? eur(tot) + ' pour vous 3' : '', o.vendeur ? 'chez ' + o.vendeur : ''].filter(Boolean).join(' ');
if (sp) pr.append(el('p', null, sp));
c.append(pr);
const vols = [['Aller', o.vol_aller, o.duree_aller], ['Retour', o.vol_retour, o.duree_retour]].filter(v => v[1]).map(v => jambe(...v));
if (!vols.length) vols.push(rangee('info', 'Horaires pas encore vérifiés : ouvre l\'offre pour les voir.'));
const gv = groupe(vols);
if (o.escales) gv.append(rangee('escale', maj1(String(o.escales))));
c.append(el('h3', 'f-h', 'Vols'), gv);
if (o.alerte) c.append(groupe([rangee('alerte', String(o.alerte), 'att')], true));
const ail = [];
if (ok(nb(o.prix_compagnie_pp))) ail.push(cle('Chez la compagnie', eur(nb(o.prix_compagnie_pp))));
if (ok(nb(o.kayak_pp))) ail.push(cle('Sur Kayak', eur(nb(o.kayak_pp)) + (o.kayak_valise ? ' · ' + o.kayak_valise : '')));
if (o.avis_google) ail.push(cle('Avis de Google', String(o.avis_google)));
if (ail.length) c.append(el('h3', 'f-h', 'Le même voyage ailleurs'), groupe(ail));
c.append(groupe([rangee('valise', 'Valise en soute : ' + (o.valise || 'à vérifier') + (frais > 0 ? ` (+${eur(frais)} par personne, déjà compris)` : ''))], true));
const a = el('div', 'actions');
if (sur(o.lien)) a.append(lien('Voir l\'offre', o.lien, 'btn'));
if (sur(o.lien_kayak)) a.append(lien('Kayak', o.lien_kayak, 'btn gris', 'Voir sur Kayak'));
if (a.children.length) c.append(a);
F.classList.remove('sort');
F.style.transform = '';
if (!F.open) { F.showModal(); document.body.classList.add('modal'); }
c.scrollTop = 0;
}
function fermerFeuille() {
if (!F.open || F.classList.contains('sort')) return;
let secours = 0;
const fin = () => { clearTimeout(secours); F.classList.remove('sort'); F.style.transform = ''; if (F.open) F.close(); };
if (reduit()) { fin(); return; }
F.classList.add('sort');
F.addEventListener('animationend', fin, { once: true });
secours = setTimeout(fin, 450);
}
F.addEventListener('close', () => { document.body.classList.remove('modal'); if (declencheur && document.contains(declencheur)) declencheur.focus(); });
F.addEventListener('cancel', e => { e.preventDefault(); fermerFeuille(); });
F.addEventListener('click', e => { if (e.target === F) fermerFeuille(); });
$('f-fermer').addEventListener('click', fermerFeuille);
(() => { // glisser la feuille vers le bas pour la fermer
const tete = $('f-tete');
let y0 = null, dy = 0, debut = 0;
tete.addEventListener('pointerdown', e => {
if (e.target.closest('button')) return;
y0 = e.clientY; dy = 0; debut = performance.now();
F.style.transition = 'none';
try { tete.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
});
tete.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); F.style.transform = `translateY(${dy}px)`; });
const lacher = () => {
if (y0 == null) return;
y0 = null;
F.style.transition = '';
const vit = dy / Math.max(1, performance.now() - debut);
if (dy > 110 || (dy > 30 && vit > 0.6)) fermerFeuille(); else F.style.transform = '';
};
tete.addEventListener('pointerup', lacher);
tete.addEventListener('pointercancel', lacher);
})();
// ---------- Départs : villes, calendrier, détail du jour ----------
function rendreDeparts() {
const cal = M.cal, vbox = $('villes'), grid = $('cal'), leg = $('cal-leg'), top = $('top');
const focusVille = vbox.contains(document.activeElement), focusJour = $('jour').contains(document.activeElement);
vbox.replaceChildren(); grid.replaceChildren(); leg.replaceChildren();
CAL = null;
if (!cal.length) {
grid.append(el('p', 'vide-cal', indispo ? 'Calendrier indisponible pour l\'instant.' : 'Le calendrier apparaîtra après la prochaine recherche.'));
vbox.hidden = leg.hidden = top.hidden = $('jour').hidden = true;
return;
}
vbox.hidden = leg.hidden = false;
const villes = [...ORDRE.filter(v => cal.some(c => c.ville === v)), ...[...new Set(cal.map(c => c.ville))].filter(v => !ORDRE.includes(v)).sort()];
if (villeSel !== 'Toutes' && !villes.includes(villeSel)) villeSel = 'Toutes';
const parJour = new Map();
for (const c of cal) { if (!parJour.has(c.d)) parJour.set(c.d, []); parJour.get(c.d).push(c); }
const jours = [...parJour.keys()].sort();
const choix = (d, v = villeSel) => {
const l = (parJour.get(d) || []).filter(c => v === 'Toutes' || c.ville === v);
return l.length ? l.reduce((a, b) => (b.p < a.p ? b : a)) : null;
};
CAL = { parJour };
for (const v of ['Toutes', ...villes]) {
let m = null;
for (const d of jours) { const c = choix(d, v); if (c && (!m || c.p < m.p)) m = c; }
const b = el('button', 'ville'), on = v === villeSel;
b.type = 'button';
b.setAttribute('role', 'radio');
b.setAttribute('aria-checked', on);
b.tabIndex = on ? 0 : -1;
b.append(el('b', null, v), el('span', null, m ? 'dès ' + eur(m.p) : '—'));
b.addEventListener('click', () => { if (v === villeSel) return; villeSel = v; jourSel = null; rendreDeparts(); });
vbox.append(b);
}
const vals = jours.map(d => choix(d)).filter(Boolean);
const bestP = Math.min(...vals.map(c => c.p));
const bests = jours.filter(d => { const c = choix(d); return c && c.p === bestP; });
if (!jourSel || !parJour.has(jourSel)) jourSel = bests[0] || jours[0];
const c0 = bests.length ? choix(bests[0]) : null;
top.hidden = !c0;
if (c0) {
const s = el('span');
s.append(el('small', null, bests.length > 1 ? `Meilleur jour · ${bests.length} jours à ce prix` : 'Meilleur jour'),
el('b', null, `${maj1(jourMoy(bests[0]))} · ${eur(c0.p)}` + (villeSel === 'Toutes' ? ' · ' + c0.ville : '')));
top.replaceChildren(el('i', 'k' + classe(c0.p)), s);
top.onclick = () => { jourSel = bests[0]; majCal(); };
}
const d = dUTC(jours[0]), fin = dUTC(jours[jours.length - 1]);
d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
fin.setUTCDate(fin.getUTCDate() + 6 - (fin.getUTCDay() + 6) % 7);
for (; d <= fin; d.setUTCDate(d.getUTCDate() + 1)) {
const iso = d.toISOString().slice(0, 10);
if (iso < jours[0] || iso > jours[jours.length - 1]) { grid.append(el('span', 'c-x')); continue; }
const c = choix(iso), best = !!c && c.p === bestP, jn = +iso.slice(8);
const b = el('button', 'c' + (c ? ' k' + classe(c.p) : '') + (best ? ' best' : ''));
b.type = 'button';
b.dataset.d = iso;
b.append(el('span', 'c-j', iso === jours[0] || jn === 1 ? jn + ' ' + moisCourt(iso) : String(jn)), el('span', 'c-p', c ? num(c.p) : '—'));
b.setAttribute('aria-label', `${jourLong(iso)} : ${c ? eur(c.p) + (villeSel === 'Toutes' ? ', ' + c.ville : '') : 'pas de prix'}${best ? ', meilleur prix' : ''}`);
b.setAttribute('aria-pressed', iso === jourSel);
b.addEventListener('click', () => { jourSel = iso; majCal(); });
grid.append(b);
}
grid.setAttribute('role', 'group');
grid.setAttribute('aria-label', 'Prix par jour de départ' + (villeSel === 'Toutes' ? ', toutes villes' : ', ' + villeSel));
['≤ ' + eur(SEUIL) + ' (ton seuil)', '≤ ' + eur(SEUIL + 100), '≤ ' + eur(SEUIL + 200), '> ' + eur(SEUIL + 200)].forEach((t, k) => {
const li = el('li'); li.append(el('i', 'k' + k), t); leg.append(li);
});
const lb = el('li'); lb.append(el('i', 'best-i'), 'meilleur prix'); leg.append(lb);
rendreJour();
if (focusVille) { const b = vbox.querySelector('[aria-checked="true"]'); if (b) b.focus({ preventScroll: true }); }
if (focusJour) { const b = $('jour').querySelector('[aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); }
}
function majCal() {
for (const b of $('cal').querySelectorAll('.c')) b.setAttribute('aria-pressed', b.dataset.d === jourSel);
rendreJour();
}
function rendreJour() {
const box = $('jour');
box.hidden = !jourSel || !CAL;
if (box.hidden) return;
const l = (CAL.parJour.get(jourSel) || []).slice().sort((a, b) => a.p - b.p);
const nSous = l.filter(c => c.p <= SEUIL).length;
box.replaceChildren(el('h2', null, maj1(jourLong(jourSel))),
el('p', null, !l.length ? 'Pas de prix pour ce jour.' : 'Prix par ville pour ce départ · ' + (nSous ? nSous + (nSous > 1 ? ' villes' : ' ville') + ' sous ton seuil' : 'aucune ville sous ton seuil')));
l.forEach((c, i) => {
if (i > 0 && l[i - 1].p <= SEUIL && c.p > SEUIL) box.append(el('div', 'sep-seuil', 'ton seuil · ' + eur(SEUIL)));
const b = el('button', 'jv'), nom = el('span', null, c.ville);
if (i === 0 && l.length > 1) nom.append(el('em', null, 'le moins cher'));
b.type = 'button';
b.append(nom, el('small', null, ok(c.j) ? c.j + ' j' : ''), el('b', null, eur(c.p)));
b.setAttribute('aria-pressed', c.ville === villeSel);
b.setAttribute('aria-label', `${c.ville} : ${eur(c.p)} par personne${ok(c.j) ? ', séjour de ' + c.j + ' jours' : ''}. Afficher cette ville dans le calendrier.`);
b.addEventListener('click', () => { if (villeSel !== c.ville) { villeSel = c.ville; rendreDeparts(); } });
box.append(b);
});
}
// ---------- Infos ----------
function rendreInfos() {
const r = M.r, ul = $('sites'), g = $('derniere');
ul.replaceChildren();
ul.classList.add('liste-ico');
const parts = String((r && r.sites) || '').split(/\s+·\s+/).map(s => s.trim()).filter(Boolean);
if (!parts.length) { const li = el('li', 'rangee'); li.append(el('p', 'pale', indispo ? 'Indisponible pour l\'instant.' : 'Pas encore d\'information.')); ul.append(li); }
for (const p of parts) {
const i = p.lastIndexOf(' : '), nom = i > 0 ? p.slice(0, i) : p, etat = i > 0 ? p.slice(i + 3) : '';
const vu = /^ok\b/i.test(etat), li = el('li', 'rangee'), t = el('span', 'tuile'), x = el('p');
t.append(ico(vu ? 'coche' : 'moins'));
x.append(el('b', null, nom), el('span', 'pale', vu ? 'Consulté' : maj1(etat)));
li.append(t, x);
ul.append(li);
}
g.replaceChildren();
if (!r) { const d = el('div', 'rangee'); d.append(el('p', 'pale', indispo ? 'Indisponible pour l\'instant.' : 'Pas encore de recherche.')); g.append(d); return; }
if (ok(nb(r.nb_recherches))) g.append(cle('Recherches faites', num(nb(r.nb_recherches))));
if (ok(nb(r.plus_bas_pp))) g.append(cle('Plus bas vu', eur(nb(r.plus_bas_pp))));
if (r.conseil) {
const det = el('details', 'det'), s = el('summary');
s.append('Note complète de la recherche', ico('chev', 'chev'));
det.append(s, el('p', null, String(r.conseil)));
g.append(det);
}
}
// ---------- Onglets, barre du haut ----------
function montrer(nom, opts = {}) {
if (!TITRES[nom]) nom = 'conseil';
const change = nom !== onglet;
if (change) defil[onglet] = scrollY;
onglet = nom;
for (const t of ONGLETS) {
const on = t === nom, b = $('o-' + t);
b.setAttribute('aria-selected', on);
b.tabIndex = on ? 0 : -1;
$('v-' + t).hidden = !on;
}
$('titre').textContent = TITRES[nom];
$('nav-titre').textContent = TITRES[nom];
const v = $('v-' + nom);
if (change && !opts.init && !reduit()) { v.classList.remove('entre'); void v.offsetWidth; v.classList.add('entre'); }
if (change) scrollTo(0, defil[nom] || 0);
try { history.replaceState(null, '', nom === 'conseil' ? location.pathname + location.search : '#' + nom); } catch (_) { /* rien */ }
if (opts.focus) $('o-' + nom).focus();
majNav();
}
let rafNav = 0;
function majNav() {
rafNav = 0;
const nav = $('nav');
nav.classList.toggle('replie', $('titre').getBoundingClientRect().bottom < nav.getBoundingClientRect().bottom - 4);
}
// ---------- Démarrage ----------
document.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });
document.querySelectorAll('[data-i]').forEach(s => s.append(ico(s.dataset.i)));
document.addEventListener('touchstart', () => {}, { passive: true }); // active l'état « appuyé » (:active) sur iPhone
addEventListener('scroll', () => { if (!rafNav) rafNav = requestAnimationFrame(majNav); }, { passive: true });
ONGLETS.forEach((t, i) => {
const b = $('o-' + t);
b.addEventListener('click', () => { if (t === onglet) scrollTo({ top: 0, behavior: reduit() ? 'auto' : 'smooth' }); else montrer(t); });
b.addEventListener('keydown', e => {
const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
if (!k) return;
e.preventDefault();
montrer(ONGLETS[(i + k + ONGLETS.length) % ONGLETS.length], { focus: true });
});
});
$('villes').addEventListener('keydown', e => {
const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
const bs = [...$('villes').children], i = bs.indexOf(document.activeElement);
if (!k || i < 0) return;
e.preventDefault();
bs[(i + k + bs.length) % bs.length].click();
});
(() => { // courbe : glisser le doigt (ou les flèches) pour lire chaque recherche
const box = $('courbe');
let appui = false;
const indice = cx => {
const e = etatC;
if (!e) return -1;
const px = cx - box.getBoundingClientRect().left;
let b = 0;
e.Pp.forEach((q, i) => { if (Math.abs(q[0] - px) < Math.abs(e.Pp[b][0] - px)) b = i; });
return b;
};
box.addEventListener('pointerdown', e => { if (!etatC) return; appui = true; choisir(indice(e.clientX)); });
box.addEventListener('pointermove', e => { if (appui) choisir(indice(e.clientX)); });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(t, () => { appui = false; });
box.addEventListener('keydown', e => {
if (!etatC) return;
const n = etatC.pts.length, cur = selC == null ? n - 1 : selC;
const k = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: n - 1 }[e.key];
if (k == null) return;
e.preventDefault();
choisir(Math.max(0, Math.min(n - 1, k)));
});
const redessiner = () => { if (Math.round(box.clientWidth) !== largeurC) dessinerCourbe(); };
if ('ResizeObserver' in window) new ResizeObserver(redessiner).observe(box);
else { let a; addEventListener('resize', () => { clearTimeout(a); a = setTimeout(redessiner, 150); }); }
addEventListener('orientationchange', () => setTimeout(redessiner, 200));
})();
$('actualiser').addEventListener('click', charger);
$('notif-activer').addEventListener('click', () => { const n = $('notif-note'); n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernierChargement > 5 * 60e3) charger(); });
addEventListener('online', charger);
montrer(location.hash.slice(1) || 'conseil', { init: true });
charger();
