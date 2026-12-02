// Vols Japon, essai 3 « Tableau des départs » : lit ../../data.json et affiche le dernier relevé.
'use strict';
const SEUIL = 1100; // prix par personne, valise comprise, sous lequel le conseil est de réserver
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = n => nf.format(n) + ' €';
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const sv = (tag, at, txt) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; };
const ico = (nom, cls) => { const s = sv('svg', { class: 'i' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }); s.append(sv('use', { href: '#i-' + nom })); return s; };
const sur = u => typeof u === 'string' && /^https:\/\//i.test(u);
const lien = (txt, href, cls, dit) => {
const a = el('a', cls); a.href = href; a.target = '_blank'; a.rel = 'noopener';
a.append(el('span', null, txt), ico('externe'));
if (dit) a.setAttribute('aria-label', dit);
return a;
};
const lu = (vis, dit) => { const s = el('span'); const v = el('span', null, vis); v.setAttribute('aria-hidden', 'true'); s.append(v, el('span', 'sr', dit)); return s; };
const direDates = s => String(s || '').replace(/\s*→\s*/g, ' au ');
const direTrajet = s => String(s || '').replace(/\s*⇄\s*/g, ' – ').replace(/\s*→\s*/g, ' vers ');
const isoOk = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const jour = iso => new Date(iso + 'T12:00:00Z'); // dates de voyage : midi UTC, pas de décalage de jour
const dt = (o, d) => new Intl.DateTimeFormat('fr-FR', o).format(d);
const P = 'Europe/Paris';
const jourMois = iso => isoOk(iso) ? dt({ timeZone: 'UTC', day: 'numeric', month: 'short' }, jour(iso)) : '';
const jourLong = iso => isoOk(iso) ? dt({ timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }, jour(iso)) : '';
const maj1 = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const nombre = v => v === null || v === undefined || v === '' || !isFinite(+v) ? null : +v;
const reduit = matchMedia('(prefers-reduced-motion: reduce)');
const pause = ms => new Promise(r => setTimeout(r, ms));
let donnees = null, dernier = 0, ptChoisi = null, caseChoisie = null;
const releve = () => ((donnees && donnees.releve) || [])[0] || {};
const AVIS = {
acheter: { mot: 'ACHÈTE', icone: 'ok', dit: 'Achète' },
surveiller: { mot: 'ATTENDS UN PEU', icone: 'horloge', dit: 'Attends un peu' },
attendre: { mot: 'ATTENDS', icone: 'pause', dit: 'Attends' },
};
const TAMBOUR = 'ABCDEÈÉFGHIJKLMNOPQRSTUVWXYZ0123456789€';
function volets(box, texte, anime) {
const avant = [...(box.dataset.v || '')];
box.dataset.v = texte;
box.replaceChildren();
let mot = null, n = 0;
[...texte].forEach((c, i) => {
if (/\s/.test(c)) { mot = null; return; }
if (!mot) { mot = el('span', 'mot'); box.append(mot); }
const v = el('span', c === '€' ? 'volet unite' : 'volet');
const s = el('span', null, c === '_' ? '' : c);
v.append(s); mot.append(v);
if (anime && c !== '_' && avant[i] !== c) battre(v, s, c, n);
n++;
});
}
async function battre(v, s, c, n) {
const k = TAMBOUR.indexOf(c), L = TAMBOUR.length, seq = [];
for (let j = 5 + n % 3; j > 0; j--) seq.push(TAMBOUR[((k < 0 ? n * 5 : k) - j + L * 2) % L]);
seq.push(c);
s.textContent = '';
await pause(n * 70);
for (const x of seq) {
v.classList.remove('bat'); void v.offsetWidth; v.classList.add('bat');
s.textContent = x;
await pause(60);
}
v.classList.remove('bat');
}
function afficherPanneau(anime) {
const r = releve(), avis = AVIS[r.verdict], p = nombre(r.meilleur_pp);
const d = new Date(r.maj), dOk = !isNaN(d);
$('pan-date').textContent = dOk ? 'Recherche du ' + dt({ timeZone: P, weekday: 'short', day: 'numeric', month: 'short' }, d) : 'Pas encore de recherche';
$('pan-heure').textContent = dOk ? dt({ timeZone: P, hour: '2-digit', minute: '2-digit' }, d) : '--:--';
$('pan-sr').textContent = dOk ? 'Dernière recherche : ' + dt({ timeZone: P, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }, d) : 'Pas encore de recherche';
const lampe = $('lampe');
lampe.className = 'lampe' + (avis ? ' ' + r.verdict : '');
lampe.replaceChildren(ico(avis ? avis.icone : 'tiret'));
const mot = $('mot');
mot.className = 'volets volets-mot' + (avis ? ' ' + r.verdict : '');
mot.setAttribute('aria-label', 'Mon conseil : ' + (avis ? avis.dit : 'pas encore d’avis'));
volets(mot, avis ? avis.mot : '______', anime);
const raison = $('raison');
raison.replaceChildren();
if (p == null) raison.textContent = 'Pas encore de prix vérifié.';
else {
const e = Math.round(p - SEUIL);
if (e < 0) raison.append(el('b', null, eur(-e)), ` sous ton seuil de ${eur(SEUIL)}`);
else if (e === 0) raison.append(`Pile à ton seuil de ${eur(SEUIL)}`);
else raison.append(el('b', null, eur(e)), ` au-dessus de ton seuil de ${eur(SEUIL)}`);
}
const prix = $('prix');
prix.setAttribute('aria-label', p == null ? 'Pas encore de prix' : eur(p) + ' par personne, valise comprise');
volets(prix, p == null ? '___' : eur(p), anime);
const dl = $('pan-lignes');
dl.replaceChildren();
const ligne = (k, ...v) => { const div = el('div'), dd = el('dd'); dd.append(...v); div.append(el('dt', null, k), dd); dl.append(div); };
const tot = nombre(r.meilleur_total);
if (tot != null) ligne('Pour vous 3', eur(tot));
const ev = nombre(r.evolution_pp);
if (ev != null) {
if (ev === 0) ligne('Depuis la dernière recherche', ico('stable'), 'stable');
else ligne('Depuis la dernière recherche', ico(ev < 0 ? 'bas' : 'haut'), (ev < 0 ? '−' : '+') + eur(Math.abs(ev)));
}
const bas = nombre(r.plus_bas_pp);
if (bas != null && p != null && bas < p) ligne('Plus bas vu', eur(bas));
const offres = donnees.offres || [];
const o = offres.find(x => x && x.trajet === r.trajet && x.dates === r.dates) || null;
const bt = $('pan-trajet');
if (r.trajet) {
const info = [r.dates, r.compagnie].filter(Boolean).join(', ') + (r.vendeur ? ', chez ' + r.vendeur : '');
bt.replaceChildren(el('span', 'pt-route', r.trajet), el('span', 'pt-info', info));
if (o) bt.append(ico('chevron'));
bt.disabled = !o;
bt.onclick = o ? () => ouvrirOffre(o, bt) : null;
bt.setAttribute('aria-label', direTrajet(r.trajet) + ', ' + direDates(info) + (o ? '. Voir le détail' : ''));
bt.hidden = false;
} else bt.hidden = true;
const act = $('pan-actions');
act.replaceChildren();
const l1 = sur(r.lien) ? r.lien : o && sur(o.lien) ? o.lien : null;
if (l1) act.append(lien('Voir l’offre', l1, 'btn ' + (r.verdict === 'acheter' ? 'btn-signal' : 'btn-pan'), 'Voir l’offre sur Google Flights, nouvel onglet'));
const ok = o || offres[0];
if (ok && sur(ok.lien_kayak)) act.append(lien('Kayak', ok.lien_kayak, 'btn btn-pan', 'Comparer sur Kayak, nouvel onglet'));
$('prochaine').textContent = r.prochaine ? `Prochaine recherche ${r.prochaine}.` : '';
}
function villeDe(o) {
const a = o.ville_arrivee, b = o.ville_retour;
if (a && b) return a === b ? a : `${a} / ${b}`;
return String(o.trajet || '').replace(/^Paris\s*[⇄→]\s*/, '') || 'Japon';
}
const villeDire = o => o.ville_arrivee && o.ville_retour && o.ville_arrivee !== o.ville_retour ? `Arrivée à ${o.ville_arrivee}, retour de ${o.ville_retour}` : villeDe(o);
function valise(o) {
const v = String(o.valise || '').trim(), frais = nombre(o.frais_valise_pp) || 0;
if (frais > 0 || /en plus/i.test(v)) return { court: frais > 0 ? 'Valise +' + eur(frais) : 'Valise en plus', long: frais > 0 ? `En plus : ${eur(frais)} par personne, déjà compté dans le prix` : 'En plus, prix à vérifier', att: true };
if (/vérifier/i.test(v)) return { court: 'Valise à vérifier', long: maj1(v), att: false };
if (/^incluse/i.test(v)) return { court: 'Valise incluse', long: maj1(v), att: false };
return { court: 'Valise ?', long: v ? maj1(v) : 'Pas d’information', att: true };
}
const puce = (icone, txt, att, mono) => { const s = el('span', 'puce' + (att ? ' attention' : '')); s.append(ico(icone), el('span', mono ? 'mono' : null, txt)); return s; };
function ligneOffre(o, min) {
const li = el('li'), b = el('button', 'offre');
b.type = 'button';
const p = nombre(o.prix_pp), delta = p != null && min != null ? Math.round(p - min) : 0;
b.append(
el('span', 'o-aller', jourMois(o.aller) || '—'),
el('span', 'o-retour', isoOk(o.retour) ? '→ ' + jourMois(o.retour) : ''),
el('span', 'o-ville', villeDe(o)),
el('span', 'o-cie', [o.compagnie, String(o.escales || '').replace(/\s*\(.*\)\s*$/, '')].filter(Boolean).join(', ')),
el('span', 'o-pp', p != null ? eur(p) : '—'),
el('span', 'o-delta', delta > 0 ? '+' + eur(delta) : ''),
);
const va = valise(o), puces = el('span', 'o-puces');
puces.append(puce('valise', va.court, va.att));
const durees = [o.duree_aller, o.duree_retour].filter(Boolean);
if (durees.length) puces.append(puce(o.alerte ? 'alerte' : 'horloge', durees.join(' / '), !!o.alerte, true));
else if (o.alerte) puces.append(puce('alerte', o.alerte, true));
if (o.avis_google) puces.append(puce('info', o.avis_google));
b.append(puces);
const dates = isoOk(o.aller) && isoOk(o.retour) ? `du ${jourLong(o.aller)} au ${jourLong(o.retour)}` : direDates(o.dates);
b.setAttribute('aria-label', [
villeDire(o), dates, o.jours ? o.jours + ' jours' : '', [o.compagnie, o.escales].filter(Boolean).join(', '),
p != null ? eur(p) + ' par personne' + (delta > 0 ? `, ${eur(delta)} de plus que la meilleure` : '') : '',
'Valise : ' + va.long, o.alerte, o.avis_google, 'Voir le détail',
].filter(Boolean).join('. '));
b.addEventListener('click', () => ouvrirOffre(o, b));
li.append(b);
return li;
}
function afficherOffres() {
const ol = $('offres'), offres = (donnees.offres || []).filter(o => o && typeof o === 'object');
document.querySelector('.o-entete').hidden = !offres.length;
if (!offres.length) {
const r = releve();
ol.replaceChildren(el('li', 'vide', 'Pas encore d’offre vérifiée.' + (r.prochaine ? ` Prochaine recherche ${r.prochaine}.` : '')));
return;
}
const prixs = offres.map(o => nombre(o.prix_pp)).filter(v => v != null);
const min = prixs.length ? Math.min(...prixs) : null;
ol.replaceChildren(...offres.map(o => ligneOffre(o, min)));
}
const fiche = $('fiche');
let retour = null;
function ouvrirOffre(o, depuis) {
retour = depuis || null;
const c = $('fiche-contenu'), titre = $('fiche-titre');
c.replaceChildren();
titre.textContent = o.trajet || villeDe(o);
titre.setAttribute('aria-label', direTrajet(o.trajet || villeDe(o)));
const sous = [o.dates, o.jours ? o.jours + ' jours' : ''].filter(Boolean).join(', ');
const ps = el('p', 'f-sous');
ps.append(lu(sous, direDates(sous)));
c.append(ps);
const p = nombre(o.prix_pp), tot = nombre(o.prix_total);
const pan = el('div', 'f-pan'), v = el('span', 'volets volets-fiche');
v.setAttribute('role', 'img');
v.setAttribute('aria-label', p != null ? eur(p) + ' par personne' : 'Prix inconnu');
volets(v, p != null ? eur(p) : '___', false);
const t = el('p', 'f-total');
if (tot != null) t.append(el('b', null, eur(tot)), ' pour vous 3');
if (o.vendeur) t.append((tot != null ? ', chez ' : 'Chez ') + o.vendeur);
pan.append(v, el('p', 'f-unite', 'par personne, valise comprise'), t);
c.append(pan);
const vols = el('ul', 'carte liste f-vols');
for (const [nom, vol, duree] of [['Aller', o.vol_aller, o.duree_aller], ['Retour', o.vol_retour, o.duree_retour]]) {
if (!vol) continue;
const k = vol.indexOf(' · '), date = k > 0 ? vol.slice(0, k) : '', h = k > 0 ? vol.slice(k + 3) : vol;
const li = el('li'), l1 = el('p', 'f-vol-l1');
l1.append(el('span', null, date || h), el('span', null, duree || ''));
li.append(el('span', 'f-vol-nom', nom), l1);
if (date) li.append(el('p', 'f-vol-l2', h));
vols.append(li);
}
c.append(vols.children.length ? vols : el('p', 'note', 'Horaires pas encore vérifiés : ouvre l’offre pour les voir.'));
if (o.alerte) for (const a of String(o.alerte).split(/\s+·\s+/)) { const pa = el('p', 'alerte'); pa.append(ico('alerte'), el('span', null, a)); c.append(pa); }
const va = valise(o), pc = nombre(o.prix_compagnie_pp), pk = nombre(o.kayak_pp);
const det = el('ul', 'carte liste f-details');
for (const [k, val, m] of [
['Compagnie', o.compagnie], ['Escales', o.escales], ['Valise', va.long], ['Vendeur', o.vendeur],
['Chez la compagnie', pc != null ? eur(pc) : null, true],
['Kayak', pk != null ? eur(pk) + (o.kayak_valise ? ', ' + o.kayak_valise : '') : null, true],
['Avis Google', o.avis_google],
]) {
if (!val) continue;
const li = el('li', String(val).length > 26 ? 'long' : '');
li.append(el('span', 'cle', k), el('span', 'val' + (m ? ' mono' : ''), val));
det.append(li);
}
if (det.children.length) c.append(det);
const act = el('div', 'f-actions');
if (sur(o.lien)) act.append(lien('Voir l’offre', o.lien, 'btn btn-signal', 'Voir l’offre sur Google Flights, nouvel onglet'));
if (sur(o.lien_kayak)) act.append(lien('Kayak', o.lien_kayak, 'btn btn-ligne', 'Voir sur Kayak, nouvel onglet'));
if (act.children.length) c.append(act);
ouvrirFiche();
}
function ouvrirFiche() {
fiche.classList.remove('ferme', 'ouverte');
fiche.style.transform = '';
fiche.showModal();
document.documentElement.classList.add('fige');
$('fiche-contenu').scrollTop = 0;
$('fiche-titre').focus();
requestAnimationFrame(() => requestAnimationFrame(() => fiche.classList.add('ouverte')));
}
function fermerFiche() {
if (!fiche.open || fiche.classList.contains('ferme')) return;
fiche.classList.add('ferme');
fiche.classList.remove('ouverte');
fiche.style.transform = '';
document.documentElement.classList.remove('fige');
setTimeout(() => {
fiche.close();
fiche.classList.remove('ferme');
if (retour && document.contains(retour)) retour.focus();
}, reduit.matches ? 0 : 240);
}
$('fiche-titre').tabIndex = -1;
$('fiche-fermer').addEventListener('click', fermerFiche);
fiche.addEventListener('cancel', e => { e.preventDefault(); fermerFiche(); });
fiche.addEventListener('click', e => { if (e.target === fiche) fermerFiche(); });
(() => { // Glisser la feuille vers le bas pour la fermer
const tete = $('fiche-tete');
let y0 = null, dy = 0;
tete.addEventListener('pointerdown', e => {
if (e.target.closest('button')) return;
y0 = e.clientY; dy = 0; fiche.style.transition = 'none';
tete.setPointerCapture(e.pointerId);
});
tete.addEventListener('pointermove', e => {
if (y0 === null) return;
dy = Math.max(0, e.clientY - y0);
fiche.style.transform = `translateY(${dy}px)`;
});
const fin = () => {
if (y0 === null) return;
y0 = null; fiche.style.transition = '';
if (dy > 80) fermerFiche(); else fiche.style.transform = '';
};
tete.addEventListener('pointerup', fin);
tete.addEventListener('pointercancel', fin);
})();
const onglets = [...document.querySelectorAll('[role="tab"]')];
function choisirOnglet(i, focus) {
onglets.forEach((t, j) => {
const on = j === i;
t.setAttribute('aria-selected', on);
t.tabIndex = on ? 0 : -1;
$(t.getAttribute('aria-controls')).hidden = !on;
});
$('seg').style.setProperty('--i', i);
if (focus) onglets[i].focus();
const y = $('repere').getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.body).paddingTop) || 0);
if (scrollY > y + 1) scrollTo(0, y);
if (i === 1) dessinerCourbe();
}
onglets.forEach((t, i) => {
t.addEventListener('click', () => choisirOnglet(i));
t.addEventListener('keydown', e => {
const n = onglets.length;
const k = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
if (k !== undefined) { e.preventDefault(); choisirOnglet(k, true); }
});
});
$('vers-notifs').addEventListener('click', () => {
choisirOnglet(3);
const h = $('t-notifs');
h.scrollIntoView({ block: 'start', behavior: reduit.matches ? 'auto' : 'smooth' });
h.focus({ preventScroll: true });
});
let largeurCourbe = 0;
function dessinerCourbe() {
if (!donnees || $('vue-courbe').hidden) return;
const box = $('courbe'), lect = $('courbe-lecture'), r = releve();
const pts = (donnees.historique || []).filter(Boolean)
.map(h => ({ t: new Date(h.date), v: nombre(h.meilleur_pp), trajet: h.trajet, dates: h.dates, verdict: h.verdict }))
.filter(q => !isNaN(q.t) && q.v != null && q.v > 0).sort((a, b) => a.t - b.t);
const st = $('stats');
st.replaceChildren();
const stat = (k, v) => { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); st.append(d); };
const dern = pts.length ? pts[pts.length - 1].v : nombre(r.meilleur_pp);
const bas = nombre(r.plus_bas_pp) ?? (pts.length ? Math.min(...pts.map(q => q.v)) : null);
stat('Dernier', dern != null ? eur(dern) : '—');
stat('Plus bas vu', bas != null ? eur(bas) : '—');
stat('Recherches', String(nombre(r.nb_recherches) ?? pts.length));
box.replaceChildren();
lect.replaceChildren();
if (!pts.length) { box.append(el('p', 'vide', 'Pas encore de relevé : la courbe démarre à la prochaine recherche.')); return; }
const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 17, fs = rem * .647;
const W = Math.max(240, Math.floor(box.clientWidth - 16));
largeurCourbe = box.clientWidth;
const H = Math.round(Math.min(260, Math.max(190, W * .56)));
const vals = pts.map(q => q.v).concat(SEUIL);
let lo = Math.min(...vals), hi = Math.max(...vals);
const ec = Math.max(hi - lo, 100);
lo -= ec * .25; hi += ec * .25;
const pas = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find(s => (hi - lo) / s <= 4) || 5000;
lo = Math.floor(lo / pas) * pas; hi = Math.ceil(hi / pas) * pas;
const ticks = [];
for (let v = lo; v <= hi + 1e-6; v += pas) ticks.push(v);
const lt = s => s.length * fs * .62;
const m = { l: Math.ceil(Math.max(...ticks.map(v => lt(eur(v))))) + 10, r: 6, t: Math.ceil(fs * 1.9), b: Math.ceil(fs * 2.6) };
const pw = W - m.l - m.r, ph = H - m.t - m.b;
const t0 = +pts[0].t, t1 = +pts[pts.length - 1].t;
const X = t => t1 === t0 ? m.l + pw / 2 : m.l + (t - t0) / (t1 - t0) * pw;
const Y = v => m.t + (hi - v) / (hi - lo) * ph;
const dern1 = pts[pts.length - 1];
const svg = sv('svg', {
viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img',
'aria-label': `Meilleur prix par personne à chaque recherche : ${pts.length} relevé${pts.length > 1 ? 's' : ''}, le dernier à ${eur(dern1.v)}, le plus bas à ${eur(Math.min(...pts.map(q => q.v)))}. Ton seuil : ${eur(SEUIL)}.`,
});
const ys = Y(SEUIL);
svg.append(sv('rect', { class: 'g-zone', x: m.l, y: ys, width: pw, height: Math.max(0, m.t + ph - ys) }));
for (const v of ticks) {
svg.append(sv('line', { class: 'g-grille', x1: m.l, x2: m.l + pw, y1: Y(v), y2: Y(v) }));
svg.append(sv('text', { class: 'g-axe', x: m.l - 8, y: Y(v), dy: '.32em', 'text-anchor': 'end' }, eur(v)));
}
svg.append(sv('line', { class: 'g-seuil', x1: m.l, x2: m.l + pw, y1: ys, y2: ys }));
svg.append(sv('text', { class: 'g-seuil-txt', x: m.l + 6, y: ys - 6 }, 'Seuil ' + eur(SEUIL)));
const court = t1 - t0 < 2 * 864e5;
const fx = d => court ? dt({ timeZone: P, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, d) : dt({ timeZone: P, day: 'numeric', month: 'short' }, d);
const lw = lt(fx(dern1.t)) + 16;
const nb = Math.max(1, Math.min(pts.length, Math.floor(pw / lw)));
const idx = nb === 1 ? [pts.length - 1] : [...new Set(Array.from({ length: nb }, (_, k) => Math.round(k * (pts.length - 1) / (nb - 1))))];
idx.forEach((k, j) => {
const anc = idx.length === 1 ? 'middle' : j === 0 ? 'start' : j === idx.length - 1 ? 'end' : 'middle';
const x = t1 === t0 ? m.l + pw / 2 : anc === 'start' ? m.l : anc === 'end' ? m.l + pw : X(+pts[k].t);
svg.append(sv('text', { class: 'g-axe', x, y: H - fs * .6, 'text-anchor': anc }, fx(pts[k].t)));
});
const xs = pts.map(q => X(+q.t));
if (pts.length > 1) svg.append(sv('path', { class: 'g-ligne', d: pts.map((q, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${Y(q.v).toFixed(1)}`).join('') }));
if (pts.length <= 24) pts.forEach((q, i) => svg.append(sv('circle', { class: 'g-pt', cx: xs[i].toFixed(1), cy: Y(q.v).toFixed(1), r: 3.5 })));
const curseur = sv('g', { class: 'g-curseur' });
const rond = sv('circle', { cx: 0, cy: 0, r: 6 });
curseur.append(sv('line', { x1: 0, x2: 0, y1: m.t, y2: m.t + ph }), rond);
svg.append(curseur);
box.append(svg);
const choisir = i => {
ptChoisi = i;
const q = pts[i];
curseur.setAttribute('transform', `translate(${xs[i].toFixed(1)} 0)`);
rond.setAttribute('cy', Y(q.v).toFixed(1));
const l1 = el('p');
l1.append(el('b', null, eur(q.v)), ' le ' + dt({ timeZone: P, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, q.t));
const quoi = [q.trajet, q.dates].filter(Boolean).join(', ');
const l2 = el('p');
l2.append(lu(quoi, direTrajet(direDates(quoi))));
if (AVIS[q.verdict]) l2.append(`. Avis : ${AVIS[q.verdict].dit}.`);
lect.replaceChildren(l1, l2);
if (pts.length < 3) lect.append(el('p', null, 'La courbe se remplit à chaque recherche, deux fois par jour.'));
};
const viaPointeur = e => {
const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width;
let k = 0;
xs.forEach((v, j) => { if (Math.abs(v - x) < Math.abs(xs[k] - x)) k = j; });
if (k !== ptChoisi) choisir(k);
};
svg.addEventListener('pointerdown', viaPointeur);
svg.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') viaPointeur(e); });
box.onkeydown = e => {
if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
e.preventDefault();
choisir(Math.max(0, Math.min(pts.length - 1, (ptChoisi ?? pts.length - 1) + (e.key === 'ArrowRight' ? 1 : -1))));
};
choisir(ptChoisi != null && ptChoisi < pts.length ? ptChoisi : pts.length - 1);
}
function dessinerJours() {
const tab = $('grille'), lect = $('jours-lecture'), cadre = tab.parentNode;
const cal = (donnees.calendrier || []).filter(d => d && d.ville && isoOk(d.depart) && nombre(d.prix_pp) > 0);
tab.replaceChildren(tab.caption || el('caption'));
lect.replaceChildren();
const vide = cadre.querySelector('.vide');
if (vide) vide.remove();
document.querySelector('.legende').hidden = !cal.length;
tab.hidden = !cal.length;
if (!cal.length) { cadre.append(el('p', 'vide', 'Pas encore de calendrier : il arrive avec la prochaine recherche.')); return; }
const villes = [...new Set(cal.map(d => d.ville))];
const jours = [...new Set(cal.map(d => d.depart))].sort();
const cle = d => d.ville + '|' + d.depart;
const parCle = new Map(cal.map(d => [cle(d), d]));
const prix = cal.map(d => +d.prix_pp), pmin = Math.min(...prix), pmax = Math.max(...prix);
const minVille = new Map();
for (const d of cal) { const x = minVille.get(d.ville); if (!x || +d.prix_pp < +x.prix_pp) minVille.set(d.ville, d); }
const thead = el('thead'), trh = el('tr');
for (const v of ['Départ', ...villes]) { const th = el('th', null, v); th.scope = 'col'; trh.append(th); }
thead.append(trh);
tab.append(thead);
const cases = new Map();
const choisirCase = k => {
const e = cases.get(k);
if (!e) return;
const ancien = cases.get(caseChoisie);
if (ancien) ancien.b.setAttribute('aria-pressed', 'false');
caseChoisie = k;
e.b.setAttribute('aria-pressed', 'true');
const d = e.d, p = +d.prix_pp, l1 = el('p'), plus = [];
l1.append(el('b', null, eur(p)), ` à ${d.ville}, départ ${jourLong(d.depart)}`);
if (nombre(d.jours)) plus.push(`Séjour de ${d.jours} jours`);
if (p <= SEUIL) plus.push('sous ton seuil');
if (minVille.get(d.ville) === d) plus.push(`le moins cher pour ${d.ville}`);
lect.replaceChildren(l1);
if (plus.length) lect.append(el('p', null, maj1(plus.join(', ')) + '.'));
};
let tbody = null, mois = '';
for (const j of jours) {
if (j.slice(0, 7) !== mois) {
mois = j.slice(0, 7);
tbody = el('tbody');
const tr = el('tr', 'mois'), th = el('th', null, maj1(dt({ timeZone: 'UTC', month: 'long', year: 'numeric' }, jour(j))));
th.colSpan = villes.length + 1; th.scope = 'rowgroup';
tr.append(th); tbody.append(tr); tab.append(tbody);
}
const tr = el('tr'), th = el('th', null, dt({ timeZone: 'UTC', weekday: 'short', day: 'numeric' }, jour(j)));
th.scope = 'row';
tr.append(th);
for (const v of villes) {
const td = el('td'), d = parCle.get(v + '|' + j);
if (!d) { const s = el('span', 'case-vide', '–'); s.setAttribute('aria-label', 'Pas de prix'); td.append(s); }
else {
const p = +d.prix_pp, min = minVille.get(v) === d;
const b = el('button', 'case' + (p <= SEUIL ? ' sous' : '') + (min ? ' min' : ''), nf.format(p));
b.type = 'button';
b.style.setProperty('--t', pmax === pmin ? 1 : ((pmax - p) / (pmax - pmin)).toFixed(3));
b.setAttribute('aria-pressed', 'false');
b.setAttribute('aria-label', `${eur(p)}, ${v}, départ ${jourLong(j)}` + (nombre(d.jours) ? `, séjour de ${d.jours} jours` : '') + (p <= SEUIL ? ', sous ton seuil' : '') + (min ? `, le moins cher pour ${v}` : ''));
b.addEventListener('click', () => choisirCase(cle(d)));
cases.set(cle(d), { b, d });
td.append(b);
}
tr.append(td);
}
tbody.append(tr);
}
choisirCase(cases.has(caseChoisie) ? caseChoisie : cle(cal.reduce((a, b) => +b.prix_pp < +a.prix_pp ? b : a)));
}
function afficherInfos() {
const r = releve(), ul = $('sites');
ul.replaceChildren();
const items = String(r.sites || '').split(/\s+·\s+/).map(s => s.trim()).filter(Boolean);
if (!items.length) { const li = el('li'); li.append(ico('info'), el('p', null, 'Pas encore d’information sur les sites.')); ul.append(li); }
for (const it of items) {
const k = it.indexOf(' : '), nom = k > 0 ? it.slice(0, k) : it, etat = k > 0 ? it.slice(k + 3).trim() : '';
const ok = /^ok\b/i.test(etat), li = el('li'), p = el('p', null, nom);
if (etat) p.append(el('br'), el('span', 'site-etat', ok ? 'Consulté' : maj1(etat)));
li.append(ico(ok ? 'ok' : etat ? 'tiret' : 'info'), p);
ul.append(li);
}
$('conseil').textContent = r.conseil || 'Pas de note pour cette recherche.';
}
$('notif-activer').addEventListener('click', () => {
const n = $('notif-note');
n.classList.remove('rappel'); void n.offsetWidth; n.classList.add('rappel');
});
function afficher(anime) {
$('pan').setAttribute('aria-busy', 'false');
afficherPanneau(anime);
afficherOffres();
afficherInfos();
dessinerJours();
dessinerCourbe();
}
function erreur(txt, avecBouton) {
const p = $('erreur');
p.replaceChildren(el('span', null, txt));
if (avecBouton) { const b = el('button', 'lien-btn', 'Réessayer'); b.type = 'button'; b.addEventListener('click', charger); p.append(b); }
p.hidden = false;
}
async function charger() {
const b = $('actualiser');
b.disabled = true; b.classList.add('tourne');
try {
const rep = await fetch('../../data.json?t=' + Date.now(), { cache: 'no-store' });
if (!rep.ok) throw new Error('HTTP ' + rep.status);
const neuf = await rep.json();
if (!neuf || typeof neuf !== 'object') throw new Error('données vides');
donnees = neuf; dernier = Date.now(); ptChoisi = null;
$('erreur').hidden = true;
afficher(!reduit.matches);
} catch (e) {
erreur(donnees ? 'Hors ligne : ce sont les prix du dernier chargement.' : 'Impossible de charger les prix. Vérifie ta connexion.', !donnees);
if (!donnees) {
$('pan').setAttribute('aria-busy', 'false');
$('raison').textContent = 'Pas de prix pour l’instant.';
$('offres').replaceChildren(el('li', 'vide', 'Les offres s’afficheront dès que les prix seront chargés.'));
}
} finally {
b.disabled = false; b.classList.remove('tourne');
}
}
function mesurerSeg() { document.documentElement.style.setProperty('--haut-seg', document.querySelector('.vues').offsetHeight + 'px'); }
let attente;
const surTaille = () => {
clearTimeout(attente);
attente = setTimeout(() => { mesurerSeg(); if (donnees && $('courbe').clientWidth !== largeurCourbe) dessinerCourbe(); }, 150);
};
addEventListener('resize', surTaille);
addEventListener('orientationchange', surTaille);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernier > 5 * 60e3) charger(); });
document.addEventListener('touchstart', () => {}, { passive: true }); // active les états :active sur iOS
$('actualiser').addEventListener('click', charger);
document.querySelectorAll('.js-seuil').forEach(s => { s.textContent = eur(SEUIL); });
$('lampe').append(ico('tiret'));
volets($('mot'), '______', false);
volets($('prix'), '___', false);
mesurerSeg();
charger();
