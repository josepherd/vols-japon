'use strict';
// Vols Japon · essai 6 « Japon discret » : lit ../../data.json et affiche le conseil. Ne réserve rien, n'active rien.

const SEUIL = 1100; // prix par personne, valise comprise, sous lequel le conseil est de réserver

// ---------- Outils ----------
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = n => nf.format(Math.round(n)) + ' €';
const num = v => (v === null || v === undefined || v === '' || !isFinite(+v)) ? null : +v;
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, at, txt) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; };
const ic = (nom, cls) => { const s = sv('svg', { class: 'ic' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', focusable: 'false' }); s.append(sv('use', { href: '#i-' + nom })); return s; };
const sur = u => typeof u === 'string' && /^https:\/\//.test(u);
const lien = (txt, href, cls) => { const a = el('a', cls); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.append(txt, ic('sortie')); return a; };
const fmt = (o, d) => new Intl.DateTimeFormat('fr-FR', o).format(d);
const jourISO = iso => new Date(iso + 'T12:00:00Z'); // dates de voyage : midi UTC, jamais de décalage de jour
const jourCourt = iso => fmt({ timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }, jourISO(iso));
const jourLong = iso => fmt({ timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }, jourISO(iso));
const jourAxe = iso => fmt({ timeZone: 'UTC', day: 'numeric', month: 'short' }, jourISO(iso));
const PARIS = { timeZone: 'Europe/Paris' };
const heure = d => fmt({ ...PARIS, hour: '2-digit', minute: '2-digit' }, d);
const quand = d => fmt({ ...PARIS, weekday: 'short', day: 'numeric', month: 'short' }, d) + ' à ' + heure(d);
const dateCourte = d => fmt({ ...PARIS, day: 'numeric', month: 'short' }, d);
const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const reduit = matchMedia('(prefers-reduced-motion: reduce)');

// Signature : les villes en kanji, avec lang="ja" pour que l'iPhone prenne une police japonaise
const KANJI = { Tokyo: '東京', Osaka: '大阪', Nagoya: '名古屋', Fukuoka: '福岡', Sapporo: '札幌' };
const kanji = villes => {
  const k = [...new Set(villes.map(v => KANJI[v]).filter(Boolean))];
  if (!k.length) return null;
  const s = el('span', 'kanji', k.join('・')); s.lang = 'ja'; return s;
};
const villesDans = t => Object.keys(KANJI).map(v => [v, String(t || '').indexOf(v)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]).map(x => x[0]);
const villeOffre = o => {
  const a = o.ville_arrivee, r = o.ville_retour;
  if (a && r && a !== r) return { txt: `${a}, retour ${r}`, villes: [a, r] };
  if (a || r) return { txt: a || r, villes: [a || r] };
  const v = villesDans(o.trajet);
  return { txt: v.length ? v.join(', ') : (o.trajet || 'Japon'), villes: v };
};
const escCourt = s => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
const alerteCourte = a => {
  const parts = String(a || '').split(' · ').filter(Boolean);
  const n = parts.filter(x => /escale/i.test(x)).length;
  const court = parts.map(x => x.replace(/,?\s*avec une longue escale/i, '').replace(/^(Aller|Retour) de /i, (m, w) => w.toLowerCase() + ' ').trim()).join(', ');
  return n > 1 ? 'Longues escales : ' + court : n ? 'Longue escale : ' + court : cap(court);
};
const alerte = txt => { const p = el('p', 'alerte'); p.append(ic('alerte'), el('span', null, txt)); return p; };
const vide = (titre, texte, tag = 'li') => { const e = el(tag, 'vide'); e.append(el('b', null, titre)); if (texte) e.append(texte); return e; };
const graduation = (etendue, n) => { const brut = etendue / n || 1, p = Math.pow(10, Math.floor(Math.log10(brut))), f = brut / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

const VERDICTS = {
  acheter: ['Bonne affaire : achète', 'ok'],
  surveiller: ['Presque : attends un peu', 'montre'],
  attendre: ['Trop cher : attends', 'pause'],
};

let donnees = null, dernier = 0, onglet = 'offres', selG = null, selC = null;

// ---------- Données ----------
async function charger() {
  document.body.classList.add('charge');
  $('actualiser').disabled = true;
  try {
    const rep = await fetch('../../data.json?t=' + Date.now(), { cache: 'no-store' });
    if (!rep.ok) throw new Error('HTTP ' + rep.status);
    donnees = await rep.json();
    dernier = Date.now();
    $('erreur').hidden = true;
    rendre();
  } catch (e) {
    const err = $('erreur');
    err.textContent = donnees ? 'Hors connexion : ce sont les prix de la dernière ouverture'
      : navigator.onLine === false ? 'Hors connexion : reconnecte-toi puis actualise' : 'Impossible de charger les prix : réessaie dans un instant';
    err.hidden = false;
    if (!donnees) {
      $('verdict').replaceChildren(el('span', null, 'Prix indisponibles'));
      $('statut').textContent = 'Pas de données pour l’instant';
      $('liste-offres').replaceChildren(vide('Rien à afficher', 'Les offres reviennent avec la connexion'));
    }
  } finally {
    document.body.classList.remove('charge');
    $('actualiser').disabled = false;
  }
}

function rendre() {
  const r = (donnees.releve || [])[0] || {};
  const offres = (donnees.offres || []).filter(o => o && num(o.prix_pp) > 0)
    .sort((a, b) => (num(a.rang) || 99) - (num(b.rang) || 99) || a.prix_pp - b.prix_pp);
  statut(r);
  heros(r, offres);
  listeOffres(offres);
  stats(r);
  infos(r);
  dessiner();
  document.body.classList.add('pret');
}

function statut(r) {
  const d = new Date(r.maj), parts = [];
  if (r.maj && !isNaN(d)) parts.push('Recherche du ' + quand(d));
  if (r.prochaine) parts.push('prochaine ' + String(r.prochaine).replace(/(\d) h\b/g, '$1 h'));
  $('statut').textContent = parts.length ? parts.join(' · ') : 'Pas encore de recherche';
}

// ---------- Le conseil ----------
function heros(r, offres) {
  const pp = num(r.meilleur_pp), tot = num(r.meilleur_total);
  const v = VERDICTS[r.verdict] ? r.verdict : pp == null ? 'aucun' : 'surveiller';
  const [mot, icone] = VERDICTS[v] || ['Pas encore de prix', 'montre'];
  $('heros').dataset.verdict = v;
  $('verdict').replaceChildren(ic(icone), el('span', null, mot));
  $('prix').textContent = pp != null ? eur(pp) : '—';
  $('total').textContent = tot != null ? eur(tot) : '—';
  regle(pp);

  const e = $('ecart');
  e.replaceChildren();
  if (pp != null) {
    const d = SEUIL - pp, s = el('span');
    if (d > 0) s.append(el('b', null, eur(d)), ' sous ton seuil');
    else if (d < 0) s.append(el('b', null, eur(-d)), ' au-dessus de ton seuil');
    else s.append('Pile à ton seuil');
    const ev = num(r.evolution_pp), evol = el('span', 'evol' + (ev < 0 ? ' baisse' : ev > 0 ? ' hausse' : ''));
    if (ev == null) evol.append('première recherche');
    else evol.append(ic(ev < 0 ? 'bas' : ev > 0 ? 'haut' : 'egal'), ev === 0 ? 'stable depuis la recherche précédente' : `${ev > 0 ? '+' : '−'}${eur(Math.abs(ev))} depuis la recherche précédente`);
    e.append(s, evol);
  }

  const vo = $('voyage'), o0 = offres.find(o => o.trajet === r.trajet && o.dates === r.dates) || null;
  vo.replaceChildren();
  vo.hidden = !(r.trajet || r.dates);
  if (!vo.hidden) {
    const l1 = el('p', 'l1'), ville = el('span', null, r.trajet || 'Japon'), k = kanji(villesDans(r.trajet));
    if (k) ville.append(k);
    l1.append(ville);
    if (r.compagnie) l1.append(el('span', 'cie', r.compagnie));
    const l2 = el('p', 'l2');
    l2.append(el('span', null, [r.dates, o0 && num(o0.jours) ? pluriel(o0.jours, 'jour') : ''].filter(Boolean).join(' · ')));
    const droite = o0 && o0.escales ? escCourt(o0.escales) : r.vendeur ? 'chez ' + r.vendeur : '';
    if (droite) l2.append(el('span', null, droite));
    vo.append(l1, l2);
    if (o0 && o0.alerte) vo.append(alerte(o0.alerte));
  }

  const a = $('actions'), kayak = (o0 || offres[0] || {}).lien_kayak;
  a.replaceChildren();
  if (sur(r.lien)) a.append(lien('Voir l’offre', r.lien, 'btn btn-plein'));
  if (sur(kayak)) a.append(lien('Kayak', kayak, 'btn btn-ligne'));
}

// La règle : ton seuil est la ligne rouge, le point est le meilleur prix
function regle(pp) {
  const b = $('regle');
  if (pp == null) { b.hidden = true; return; }
  const lo = Math.floor((Math.min(pp, SEUIL) - 150) / 100) * 100, hi = Math.ceil((Math.max(pp, SEUIL) + 150) / 100) * 100;
  const pc = v => ((v - lo) / (hi - lo) * 100).toFixed(2) + '%';
  b.style.setProperty('--n', Math.round((hi - lo) / 50));
  $('r-seuil').style.left = pc(SEUIL);
  $('r-prix').style.left = pc(pp);
  const m = $('r-marge');
  m.style.left = pc(Math.min(pp, SEUIL));
  m.style.width = (Math.abs(SEUIL - pp) / (hi - lo) * 100).toFixed(2) + '%';
  $('r-seuil-txt').textContent = 'seuil ' + eur(SEUIL);
  b.setAttribute('aria-label', `${eur(pp)} par personne, ${pp <= SEUIL ? eur(SEUIL - pp) + ' sous' : eur(pp - SEUIL) + ' au-dessus de'} ton seuil de ${eur(SEUIL)}`);
  b.hidden = false;
}

// ---------- Offres ----------
function listeOffres(offres) {
  const ul = $('liste-offres');
  $('offres-compte').textContent = offres.length ? pluriel(offres.length, 'offre') : '';
  if (!offres.length) { ul.replaceChildren(vide('Pas encore d’offre vérifiée', 'Elles arrivent avec la prochaine recherche')); return; }
  const best = Math.min(...offres.map(o => +o.prix_pp));
  ul.replaceChildren(...offres.map((o, i) => {
    const li = el('li'), b = el('button', 'offre');
    b.type = 'button';
    const { txt, villes } = villeOffre(o), ville = el('span', 'o-ville', txt);
    if (villes.length === 1) { const k = kanji(villes); if (k) ville.append(k); }
    const ec = +o.prix_pp - best;
    b.append(
      el('span', 'o-rang', String(num(o.rang) || i + 1)), ville,
      el('span', 'o-dates', o.dates || ''),
      el('span', 'o-meta', [num(o.jours) ? pluriel(o.jours, 'jour') : '', o.compagnie, escCourt(o.escales)].filter(Boolean).join(' · ')),
      el('span', 'o-prix', eur(o.prix_pp)),
      el('span', 'o-ecart' + (i === 0 ? ' premier' : ''), i === 0 ? 'le moins cher' : ec > 0 ? '+' + eur(ec) : 'même prix'));
    if (o.alerte) { const f = el('span', 'o-flag'); f.append(ic('alerte'), alerteCourte(o.alerte)); b.append(f); }
    b.append(ic('chevron', 'o-chev'));
    b.addEventListener('click', () => ouvrirOffre(o, b));
    li.append(b);
    return li;
  }));
}

const rangee = (k, v) => { const li = el('li'); li.append(el('span', 'k', k), typeof v === 'string' ? el('span', 'v', v) : v); return li; };

function ouvrirOffre(o, source) {
  const f = document.createDocumentFragment(), { txt, villes } = villeOffre(o), titre = [txt], k = kanji(villes);
  if (k) titre.push(k);
  f.append(el('p', 'f-sous', [o.dates, num(o.jours) && pluriel(o.jours, 'jour'), o.compagnie].filter(Boolean).join(' · ')));

  const g = el('div', 'groupe-carte'), fp = el('div', 'f-prix'), a = el('div'), t = el('p', 'f-total');
  a.append(el('span', 'f-grand', eur(o.prix_pp)), el('span', 'f-unite', 'par personne, valise comprise'));
  t.append(el('b', null, num(o.prix_total) != null ? eur(o.prix_total) : '—'), el('span', null, 'pour vous 3'));
  fp.append(a, t);
  g.append(fp);
  if (o.vendeur) g.append(el('p', 'aide', 'Chez ' + o.vendeur));
  f.append(g, el('h3', 'groupe-titre', 'Vols'));

  const vols = el('ul', 'f-liste');
  for (const [nom, vol, duree] of [['Aller', o.vol_aller, o.duree_aller], ['Retour', o.vol_retour, o.duree_retour]]) {
    if (!vol) continue;
    const i = vol.indexOf(' · '), v = el('span', 'v');
    v.append(el('span', 'f-vol', i > 0 ? vol.slice(i + 3) : vol), el('small', null, [i > 0 ? vol.slice(0, i) : '', duree].filter(Boolean).join(' · ')));
    vols.append(rangee(nom, v));
  }
  if (!vols.children.length) { const li = el('li'); li.append(el('span', 'seul', 'Horaires pas encore vérifiés : ouvre l’offre pour les voir')); vols.append(li); }
  f.append(vols);
  if (o.alerte) f.append(alerte(o.alerte));

  const cmp = el('ul', 'f-liste');
  if (o.valise) {
    const fr = num(o.frais_valise_pp);
    cmp.append(rangee('Valise', cap(o.valise) + (fr > 0 ? ` · ${eur(fr)} par personne, déjà compris` : '')));
  }
  const pc = num(o.prix_compagnie_pp), pk = num(o.kayak_pp);
  if (pc != null) cmp.append(rangee('En direct', `${eur(pc)} chez ${o.compagnie || 'la compagnie'}`));
  if (pk != null) cmp.append(rangee('Kayak', eur(pk) + (o.kayak_valise ? ' · ' + o.kayak_valise : '')));
  if (o.escales) cmp.append(rangee('Escales', o.escales));
  if (o.avis_google) cmp.append(rangee('Google', o.avis_google));
  if (cmp.children.length) f.append(el('h3', 'groupe-titre', 'À comparer'), cmp);

  const act = el('div', 'actions');
  if (sur(o.lien)) act.append(lien('Voir l’offre', o.lien, 'btn btn-plein'));
  if (sur(o.lien_kayak)) act.append(lien('Kayak', o.lien_kayak, 'btn btn-ligne'));
  f.append(act);
  ouvrirFeuille(titre, f, source);
}

// ---------- Feuille du bas ----------
const feuille = $('feuille');
let retour = null;
function ouvrirFeuille(titre, contenu, source) {
  retour = source || document.activeElement;
  $('feuille-titre').replaceChildren(...[].concat(titre));
  const c = $('feuille-corps');
  c.replaceChildren(contenu);
  c.scrollTop = 0;
  feuille.style.transform = '';
  if (!feuille.open) feuille.showModal();
  requestAnimationFrame(() => requestAnimationFrame(() => feuille.classList.add('ouverte')));
}
function fermerFeuille() {
  if (!feuille.open) return;
  feuille.classList.remove('ouverte');
  feuille.style.transform = '';
  setTimeout(() => { feuille.close(); if (retour && retour.focus) retour.focus({ preventScroll: true }); }, reduit.matches ? 0 : 320);
}
feuille.addEventListener('cancel', e => { e.preventDefault(); fermerFeuille(); });
feuille.addEventListener('click', e => { if (e.target === feuille) fermerFeuille(); });
$('feuille-fermer').addEventListener('click', fermerFeuille);
(() => { // glisser vers le bas pour fermer
  const t = $('feuille-tete');
  let y0 = null, dy = 0;
  t.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; t.setPointerCapture(e.pointerId); feuille.style.transition = 'none'; });
  t.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); feuille.style.transform = `translateY(${dy}px)`; });
  const fin = () => { if (y0 == null) return; y0 = null; feuille.style.transition = ''; if (dy > 80) fermerFeuille(); else feuille.style.transform = ''; };
  t.addEventListener('pointerup', fin);
  t.addEventListener('pointercancel', fin);
})();

// Notifications : la maquette du bloc, sans rien activer dans la version d'essai
$('btn-notifs').addEventListener('click', e => {
  const f = $('tpl-notifs').content.cloneNode(true);
  f.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });
  ouvrirFeuille('Notifications', f, e.currentTarget);
  $('notif-activer').addEventListener('click', () => {
    const n = $('notif-note');
    n.classList.add('vu');
    n.textContent = 'Les notifications s’activent dans l’app installée.';
  });
});

// ---------- Onglets ----------
const ONGLETS = ['offres', 'courbe', 'calendrier', 'infos'];
function choisir(nom, focus) {
  onglet = nom;
  ONGLETS.forEach((n, i) => {
    const t = $('t-' + n), on = n === nom;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    $('p-' + n).hidden = !on;
    if (on) $('onglets').style.setProperty('--i', i);
  });
  if (focus) $('t-' + nom).focus();
  dessiner();
  const z = document.querySelector('.zone-onglets'), cs = getComputedStyle(z);
  const haut = $('repere').getBoundingClientRect().top + scrollY + (parseFloat(cs.marginTop) || 0) - (parseFloat(cs.top) || 0);
  if (scrollY > haut) scrollTo(0, haut);
}
ONGLETS.forEach((n, i) => {
  const t = $('t-' + n);
  t.addEventListener('click', () => choisir(n));
  t.addEventListener('keydown', e => {
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ONGLETS.length - 1 }[e.key];
    if (j == null) return;
    e.preventDefault();
    choisir(ONGLETS[(j + ONGLETS.length) % ONGLETS.length], true);
  });
});
function dessiner() {
  if (!donnees) return;
  if (onglet === 'courbe') courbe();
  if (onglet === 'calendrier') chaleur();
}

// Un doigt qui glisse sur un graphique lit la valeur sous lui
function scruter(box, fn) {
  let actif = false;
  box.onpointerdown = e => { actif = true; fn(e); };
  box.onpointermove = e => { if (actif) fn(e); };
  box.onpointerup = box.onpointercancel = box.onpointerleave = () => { actif = false; };
}
function lecture(box, titre, prix, sous) {
  const l1 = el('p', 'l1'), t = el('span');
  [].concat(titre).forEach(x => t.append(x));
  l1.append(t, el('span', 'p', prix));
  box.replaceChildren(l1, el('p', 'l2', sous));
}

// ---------- Courbe ----------
function stats(r) {
  const b = num(r.plus_bas_pp), ev = num(r.evolution_pp), n = num(r.nb_recherches);
  $('s-bas').textContent = b != null ? eur(b) : '—';
  $('s-evol').textContent = ev == null ? '—' : ev === 0 ? 'stable' : (ev > 0 ? '+' : '−') + eur(Math.abs(ev));
  $('s-nb').textContent = n != null ? nf.format(n) : '—';
}

function courbe() {
  const box = $('graphe'), lec = $('graphe-lecture');
  const pts = (donnees.historique || []).map(h => ({ t: new Date(h.date), v: num(h.meilleur_pp), trajet: h.trajet, dates: h.dates }))
    .filter(p => !isNaN(p.t) && p.v > 0).sort((a, b) => a.t - b.t);
  $('graphe-note').hidden = pts.length >= 3;
  box.replaceChildren();
  lec.replaceChildren();
  if (!pts.length) { box.append(vide('Pas encore de mesure', 'La courbe commence avec la prochaine recherche', 'div')); return; }
  const W = Math.max(240, box.clientWidth || 300), H = 188, m = { l: 4, r: 56, t: 16, b: 24 };
  const vals = pts.map(p => p.v);
  let lo = Math.min(SEUIL, ...vals), hi = Math.max(SEUIL, ...vals);
  const marge = Math.max(40, (hi - lo) * .18);
  const pas = graduation(hi - lo + 2 * marge, 4);
  lo = Math.floor((lo - marge) / pas) * pas;
  hi = Math.ceil((hi + marge) / pas) * pas;
  const t0 = +pts[0].t, t1 = +pts[pts.length - 1].t, seul = t1 === t0, pw = W - m.l - m.r;
  const x = t => seul ? m.l + pw / 2 : m.l + 6 + (t - t0) / (t1 - t0) * (pw - 12);
  const y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img',
    'aria-label': `Meilleur prix par personne à chaque recherche : ${pluriel(pts.length, 'mesure')}, de ${eur(Math.min(...vals))} à ${eur(Math.max(...vals))}. La ligne rouge est ton seuil de ${eur(SEUIL)}.` });
  for (let v = lo; v <= hi + 1e-6; v += pas) {
    svg.append(sv('line', { class: 'g-grille', x1: m.l, x2: W - m.r + 8, y1: y(v), y2: y(v) }));
    if (Math.abs(y(v) - y(SEUIL)) > 12) svg.append(sv('text', { class: 'g-axe', x: W, y: y(v) + 4, 'text-anchor': 'end' }, eur(v)));
  }
  svg.append(sv('line', { class: 'g-seuil', x1: m.l, x2: W - m.r + 8, y1: y(SEUIL), y2: y(SEUIL) }));
  svg.append(sv('text', { class: 'g-seuil-txt', x: W, y: y(SEUIL) + 4, 'text-anchor': 'end' }, eur(SEUIL)));

  const lab = d => t1 - t0 > 36 * 3600e3 ? dateCourte(d) : heure(d);
  const idx = seul ? [0] : [0, pts.length - 1];
  const n = Math.min(Math.max(0, pts.length - 2), Math.floor(pw / 90) - 1);
  for (let k = 1; k <= n; k++) idx.splice(idx.length - 1, 0, Math.round(k * (pts.length - 1) / (n + 1)));
  const et = [...new Set(idx)].map((i, k, arr) => { // étiquettes du bas, sans chevauchement
    const p = pts[i], txt = seul ? dateCourte(p.t) + ' ' + heure(p.t) : lab(p.t), w = txt.length * 6.6;
    const ancre = seul ? 'middle' : k === 0 ? 'start' : k === arr.length - 1 ? 'end' : 'middle';
    const ax = ancre === 'start' ? m.l : ancre === 'end' ? W - m.r : x(+p.t);
    return { txt, ancre, ax, w, x0: ancre === 'start' ? ax : ancre === 'end' ? ax - w : ax - w / 2 };
  });
  const der = et[et.length - 1];
  let fin = -Infinity;
  et.forEach((e, k) => {
    if (k < et.length - 1 && (e.x0 < fin + 8 || e.x0 + e.w > der.x0 - 8)) return;
    svg.append(sv('text', { class: 'g-axe', x: e.ax, y: H - 4, 'text-anchor': e.ancre }, e.txt));
    fin = e.x0 + e.w;
  });

  if (pts.length > 1) {
    const d = pts.map((p, i) => (i ? 'L' : 'M') + x(+p.t).toFixed(1) + ',' + y(p.v).toFixed(1)).join('');
    svg.append(sv('path', { class: 'g-aire', d: `${d}L${x(t1).toFixed(1)},${H - m.b}L${x(t0).toFixed(1)},${H - m.b}Z` }));
    svg.append(sv('path', { class: 'g-ligne', d }));
  }
  if (pts.length <= 24) pts.slice(0, -1).forEach(p => svg.append(sv('circle', { class: 'g-point', cx: x(+p.t), cy: y(p.v), r: 2.5 })));
  svg.append(sv('circle', { class: 'g-dernier', cx: x(t1), cy: y(pts[pts.length - 1].v), r: 5 }));
  const rep = sv('line', { class: 'g-repere', y1: m.t - 8, y2: H - m.b }), cho = sv('circle', { class: 'g-choisi', r: 5.5 });
  svg.append(rep, cho);
  box.append(svg);

  const choisirPt = i => {
    selG = i;
    const p = pts[i], cx = x(+p.t);
    for (const a of ['x1', 'x2']) rep.setAttribute(a, cx);
    cho.setAttribute('cx', cx);
    cho.setAttribute('cy', y(p.v));
    lecture(lec, [p.trajet, p.dates].filter(Boolean).join(', ') || 'Meilleur prix', eur(p.v), `Recherche du ${quand(p.t)}` + (p.v <= SEUIL ? ' · sous ton seuil' : ''));
  };
  choisirPt(selG != null && selG < pts.length ? selG : pts.length - 1);
  scruter(box, e => {
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
    let best = 0;
    pts.forEach((p, i) => { if (Math.abs(x(+p.t) - px) < Math.abs(x(+pts[best].t) - px)) best = i; });
    choisirPt(best);
  });
  box.onkeydown = e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    choisirPt(Math.max(0, Math.min(pts.length - 1, selG + d)));
  };
}

// ---------- Calendrier : plus l'encre est dense, moins c'est cher ----------
function chaleur() {
  const box = $('chaleur'), lec = $('chaleur-lecture'), leg = $('legende'), ul = $('meilleurs');
  const cases = (donnees.calendrier || []).filter(d => d && d.ville && /^\d{4}-\d\d-\d\d$/.test(d.depart) && num(d.prix_pp) > 0);
  box.replaceChildren();
  lec.replaceChildren();
  if (!cases.length) {
    box.append(vide('Pas encore de calendrier', 'Il se remplit avec la prochaine recherche', 'div'));
    leg.hidden = true;
    ul.replaceChildren(vide('Pas encore de prix par ville', ''));
    return;
  }
  const villes = [...new Set(cases.map(d => d.ville))], jours = [...new Set(cases.map(d => d.depart))].sort();
  const W = Math.max(240, box.clientWidth || 300), lab = 64, pas = 40, hc = 32, H = villes.length * pas + 20;
  const cw = (W - lab) / jours.length;
  const prix = cases.map(d => +d.prix_pp), pmin = Math.min(...prix), pmax = Math.max(...prix);
  const OPA = [1, .7, .48, .3, .16];
  const niv = p => pmax === pmin ? 0 : Math.min(4, Math.floor((p - pmin) / (pmax - pmin) * 5));
  const avant = (a, b) => +a.prix_pp < +b.prix_pp || (+a.prix_pp === +b.prix_pp && a.depart < b.depart);
  const minV = {}, grille = {};
  for (const d of cases) { grille[d.ville + '|' + d.depart] = d; if (!minV[d.ville] || avant(d, minV[d.ville])) minV[d.ville] = d; }
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img',
    'aria-label': `Prix le plus bas par personne pour chaque jour de départ, du ${jourLong(jours[0])} au ${jourLong(jours[jours.length - 1])}, de ${eur(pmin)} à ${eur(pmax)}. Plus la case est foncée, moins c'est cher.` });
  villes.forEach((v, r) => {
    svg.append(sv('text', { class: 'c-ville', x: 0, y: r * pas + 17 }, v));
    if (KANJI[v]) svg.append(sv('text', { class: 'c-kanji', x: 0, y: r * pas + 32, lang: 'ja' }, KANJI[v]));
  });
  const pos = d => ({ x: lab + jours.indexOf(d.depart) * cw, y: villes.indexOf(d.ville) * pas + (pas - hc) / 2 });
  for (const d of cases) {
    const p = pos(d);
    svg.append(sv('rect', { class: 'c-case', x: (p.x + .75).toFixed(2), y: p.y, width: Math.max(1, cw - 1.5).toFixed(2), height: hc, rx: 2, 'fill-opacity': OPA[niv(+d.prix_pp)] }));
    if (minV[d.ville] === d) svg.append(sv('circle', { class: 'c-min', cx: (p.x + cw / 2).toFixed(2), cy: p.y + hc / 2, r: Math.min(2.5, cw / 4).toFixed(2) }));
  }
  let finX = -1, moisVu = '';
  jours.forEach((d, i) => {
    const j = +d.slice(8), mois = d.slice(5, 7);
    if (!(i === 0 || j % 7 === 1 || i === jours.length - 1)) return;
    const txt = moisVu !== mois ? jourAxe(d) : String(j), w = txt.length * 6.6, cx = lab + i * cw + cw / 2;
    let ancre = 'middle', x0 = cx - w / 2;
    if (i === 0) { ancre = 'start'; x0 = lab; }
    if (x0 + w > W) { ancre = 'end'; x0 = W - w; }
    if (x0 < finX + 8) return;
    svg.append(sv('text', { class: 'g-axe', x: ancre === 'start' ? lab : ancre === 'end' ? W : cx, y: H - 4, 'text-anchor': ancre }, txt));
    finX = x0 + w;
    moisVu = mois;
  });
  const selI = sv('rect', { class: 'c-sel-in', rx: 2 }), selO = sv('rect', { class: 'c-sel', rx: 3 });
  svg.append(selI, selO);
  box.append(svg);

  const choisirC = d => {
    selC = d.ville + '|' + d.depart;
    const p = pos(d);
    selO.setAttribute('x', (p.x - .25).toFixed(2)); selO.setAttribute('y', p.y - 1.5);
    selO.setAttribute('width', (cw + .5).toFixed(2)); selO.setAttribute('height', hc + 3);
    selI.setAttribute('x', (p.x + 1.5).toFixed(2)); selI.setAttribute('y', p.y + .75);
    selI.setAttribute('width', Math.max(1, cw - 3).toFixed(2)); selI.setAttribute('height', hc - 1.5);
    const t = [d.ville], k = kanji([d.ville]);
    if (k) t.push(k);
    lecture(lec, t, eur(+d.prix_pp), `Départ ${jourLong(d.depart)}` + (num(d.jours) ? ` · séjour de ${pluriel(d.jours, 'jour')}` : '') + (+d.prix_pp <= SEUIL ? ' · sous ton seuil' : ''));
  };
  choisirC(grille[selC] || cases.reduce((a, b) => avant(b, a) ? b : a));
  scruter(box, e => {
    const r = svg.getBoundingClientRect(), k = W / r.width;
    const i = Math.max(0, Math.min(jours.length - 1, Math.floor(((e.clientX - r.left) * k - lab) / cw)));
    const v = Math.max(0, Math.min(villes.length - 1, Math.floor((e.clientY - r.top) * k / pas)));
    const d = grille[villes[v] + '|' + jours[i]];
    if (d) choisirC(d);
  });
  box.onkeydown = e => {
    const mv = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!mv) return;
    e.preventDefault();
    const [vv, jj] = selC.split('|');
    const v = Math.max(0, Math.min(villes.length - 1, villes.indexOf(vv) + mv[0])), i = Math.max(0, Math.min(jours.length - 1, jours.indexOf(jj) + mv[1]));
    const d = grille[villes[v] + '|' + jours[i]];
    if (d) choisirC(d);
  };

  const nu = el('span', 'nuancier'), gamme = el('i');
  OPA.forEach(o => { const b = el('b'); b.style.opacity = o; gamme.append(b); });
  nu.append(eur(pmin), gamme, eur(pmax));
  leg.replaceChildren(nu, el('span', 'leg-min', 'le moins cher de la ville'));
  leg.hidden = false;

  ul.replaceChildren(...Object.values(minV).sort((a, b) => avant(a, b) ? -1 : 1).map(d => {
    const li = el('li'), b = el('button', 'ville-ligne'), v = el('span', 'v', d.ville), k = kanji([d.ville]);
    b.type = 'button';
    if (k) v.append(k);
    b.append(v, el('span', 'd', jourCourt(d.depart)), el('span', 'p', eur(+d.prix_pp)));
    b.addEventListener('click', () => {
      choisirC(d);
      const haut = lec.getBoundingClientRect().top;
      if (haut < 80) scrollTo({ top: scrollY + haut - 80, behavior: reduit.matches ? 'auto' : 'smooth' });
    });
    li.append(b);
    return li;
  }));
}

// ---------- Infos ----------
function infos(r) {
  const parts = String(r.sites || '').split(' · ').map(s => s.trim()).filter(Boolean);
  $('sites').replaceChildren(...(parts.length ? parts.map(p => {
    const i = p.indexOf(' : '), nom = i > 0 ? p.slice(0, i) : p, etat = i > 0 ? p.slice(i + 3) : '', ok = /^ok\b/i.test(etat);
    const li = el('li', ok ? 'ok' : ''), t = el('span', null, nom);
    if (etat) t.append(el('span', 'etat', ok ? 'consulté' : etat));
    li.append(ic(ok ? 'ok' : 'tiret'), t);
    return li;
  }) : [vide('Pas encore de recherche', '')]));
  $('conseil-brut').textContent = r.conseil || '—';
}

// ---------- Démarrage ----------
document.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });
document.addEventListener('touchstart', () => {}, { passive: true }); // état appuyé visible sur iPhone
$('actualiser').addEventListener('click', charger);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernier > 5 * 60e3) charger(); });
let attente, largeur = innerWidth;
const redessiner = () => { clearTimeout(attente); attente = setTimeout(() => { if (innerWidth !== largeur) { largeur = innerWidth; dessiner(); } }, 150); };
addEventListener('resize', redessiner);
addEventListener('orientationchange', redessiner);
charger();
