'use strict';
// Vols Japon · essai 1 « Façon apps Apple » : récap calculé en haut (conseil, prix, points clés), détail en segments dessous.

const SEUIL = 1100;
const CLE = 'vols-japon-essai-1';
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = n => nf.format(n) + ' €';
const signe = n => (n > 0 ? '+' : n < 0 ? '−' : '') + eur(Math.abs(n));
const $ = id => document.getElementById(id);
const racine = document.documentElement;
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, at, txt) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; };
const ic = (nom, cls) => { const v = s('svg', { class: 'ic' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', focusable: 'false' }); v.append(s('use', { href: '#i-' + nom })); return v; };
const num = v => v === null || v === undefined || v === '' || !isFinite(+v) ? null : +v;
const sur = u => typeof u === 'string' && /^https:\/\//.test(u);
const maj1 = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
const insec = t => String(t).replace(/(\d) (?=h\b|j\b|jours\b)/g, '$1 ').replace(/\bh (\d)/g, 'h $1'); // « 29 h 20 » ne se coupe pas
const lien = (txt, href, cls, aria) => { const a = el('a', cls, txt); a.href = href; a.target = '_blank'; a.rel = 'noopener'; if (aria) a.setAttribute('aria-label', aria); a.append(ic('lien')); return a; };
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (o, d) => new Intl.DateTimeFormat('fr-FR', o).format(d);
const dUTC = iso => new Date(iso + 'T12:00:00Z');
const jour = iso => fmt({ timeZone: 'UTC', day: 'numeric', month: 'short' }, dUTC(iso));
const jourSem = iso => fmt({ timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }, dUTC(iso));
const jourLong = iso => fmt({ timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }, dUTC(iso));
const PARIS = 'Europe/Paris';
const heure = d => fmt({ timeZone: PARIS, hour: '2-digit', minute: '2-digit' }, d);
const cleJour = d => fmt({ timeZone: PARIS, year: 'numeric', month: '2-digit', day: '2-digit' }, d);
const jourParis = d => fmt({ timeZone: PARIS, day: 'numeric', month: 'short' }, d);
const quandCourt = d => jourParis(d) + ', ' + heure(d);
function quand(d) {
  const k = cleJour(d), now = new Date();
  if (k === cleJour(now)) return 'aujourd\'hui à ' + heure(d);
  if (k === cleJour(new Date(now - 864e5))) return 'hier à ' + heure(d);
  return 'le ' + fmt({ timeZone: PARIS, weekday: 'short', day: 'numeric', month: 'short' }, d) + ' à ' + heure(d);
}
function ilya(d) {
  const m = Math.round((Date.now() - d) / 6e4);
  if (m < 1) return 'à l\'instant';
  if (m < 60) return `il y a ${m} min`;
  if (m < 36 * 60) return `il y a ${Math.round(m / 60)} h`;
  return jourParis(d);
}
const memeMois = (a, b) => a.slice(0, 7) === b.slice(0, 7);
const plage = (a, r) => !a || !r ? '' : (memeMois(a, r) ? +a.slice(8) : jour(a)) + ' → ' + jour(r);
const plageDite = (a, r) => !a || !r ? '' : 'du ' + (memeMois(a, r) ? +a.slice(8) : jour(a)) + ' au ' + jour(r);

const VERDICTS = {
  acheter: { txt: 'Réserve maintenant', court: 'Réserve', ic: 'ok', cls: 'vert' },
  surveiller: { txt: 'Attends un peu', court: 'Attends un peu', ic: 'horloge', cls: 'orange' },
  attendre: { txt: 'Attends', court: 'Attends', ic: 'pause', cls: 'rouge' },
};
const LUEURS = { acheter: ['#e2f3e7', '#0e2516'], surveiller: ['#fbeedc', '#2a1d08'], attendre: ['#fbe3e1', '#2c1110'] };
const ONGLETS = ['offres', 'evolution', 'departs'];

let D = null, vu = 0, onglet = 'offres', selH = null, selC = null, premier = true;

// ---------- Données ----------
function norm(d) {
  d = d || {};
  const liste = k => Array.isArray(d[k]) ? d[k].filter(x => x && typeof x === 'object') : [];
  const r = liste('releve')[0] || null;
  const offres = liste('offres').filter(o => num(o.prix_pp) != null).map(o => ({ ...o, prix_pp: +o.prix_pp }))
    .sort((a, b) => a.prix_pp - b.prix_pp || (num(a.rang) || 0) - (num(b.rang) || 0));
  const histo = liste('historique').map(h => ({ t: new Date(h.date), v: num(h.meilleur_pp), trajet: h.trajet || '', dates: h.dates || '', verdict: h.verdict }))
    .filter(h => !isNaN(h.t) && h.v != null).sort((a, b) => a.t - b.t);
  const cal = liste('calendrier').filter(c => c.ville && /^\d{4}-\d{2}-\d{2}$/.test(c.depart) && num(c.prix_pp) != null)
    .map(c => ({ ville: String(c.ville), depart: c.depart, prix_pp: +c.prix_pp, jours: num(c.jours) }));
  return { r, offres, histo, cal };
}
const villeDe = o => {
  const a = o.ville_arrivee, b = o.ville_retour;
  if (a && b) return a === b ? a : `${a}, retour ${b}`;
  const m = /⇄\s*(.+)$/.exec(o.trajet || '');
  return m ? m[1] : (o.trajet || 'Japon');
};
function valise(o) {
  const v = String(o.valise || '').trim(), frais = num(o.frais_valise_pp) || 0, verif = /v[ée]rifier/i.test(v);
  const par = /\(([^)]+)\)/.exec(v), note = par ? maj1(par[1]) : '';
  if (/en plus/i.test(v) || frais > 0) return { etat: 'plus', court: 'En plus', detail: frais > 0 ? `+${eur(frais)} par personne, déjà compté` : 'son prix est déjà compté', note };
  if (/^inclus/i.test(v)) return { etat: verif ? 'verifier' : 'ok', court: 'Incluse', detail: verif ? 'à vérifier' : 'dans le prix', note };
  if (verif) return { etat: 'verifier', court: 'À vérifier', detail: 'pas encore confirmée', note };
  return { etat: 'autre', court: v ? maj1(v) : 'Non précisée', detail: '', note };
}
const alertes = o => String(o.alerte || '').split(/\s*·\s*/).filter(Boolean).map(x => {
  const i = x.indexOf(', ');
  return i > 0 ? { court: x.slice(0, i), detail: x.slice(i + 2) } : { court: x, detail: '' };
});
const sansHoraires = o => !o.vol_aller && !o.vol_retour;
const parseSites = t => String(t || '').split(/\s+·\s+/).map(x => {
  const i = x.indexOf(' : ');
  return i > 0 ? { nom: x.slice(0, i).trim(), etat: x.slice(i + 3).trim() } : { nom: x.trim(), etat: '' };
}).filter(x => x.nom);
const siteOk = x => /^ok\b/i.test(x.etat);

async function charger() {
  racine.classList.add('maj-en-cours');
  $('actualiser').setAttribute('aria-busy', 'true');
  try {
    const rep = await fetch('../../data.json?t=' + Date.now(), { cache: 'no-store' });
    if (!rep.ok) throw new Error('HTTP ' + rep.status);
    const brut = await rep.json();
    D = norm(brut); vu = Date.now(); selH = selC = null;
    try { localStorage.setItem(CLE, JSON.stringify(brut)); } catch (e) { /* stockage indisponible */ }
    erreur('');
    rendre();
  } catch (e) {
    if (!D) {
      let c = null;
      try { c = JSON.parse(localStorage.getItem(CLE) || 'null'); } catch (x) { c = null; }
      if (c) { D = norm(c); rendre(); }
    }
    erreur(D ? 'Hors connexion : derniers prix connus.' : 'Prix indisponibles : vérifie ta connexion.');
    if (!D) { racine.classList.add('echec'); $('verdict').replaceChildren(ic('moins'), el('span', null, 'Prix indisponibles')); }
  } finally {
    racine.classList.remove('maj-en-cours');
    $('actualiser').removeAttribute('aria-busy');
  }
}
function erreur(t) {
  const b = $('erreur');
  b.replaceChildren();
  if (t) b.append(ic('alerte'), el('span', null, t));
  b.hidden = !t;
}

function rendre() {
  racine.classList.remove('charge', 'echec', 'v-acheter', 'v-surveiller', 'v-attendre');
  const v = D.r && VERDICTS[D.r.verdict] ? D.r.verdict : '';
  if (v) racine.classList.add('v-' + v);
  const [clair, sombre] = LUEURS[v] || ['#f2f2f7', '#000000'];
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = /dark/.test(m.media) ? sombre : clair; });
  rendreHero(); rendreTuiles(); rendreOffres(); rendreStats(); rendreVilles(); rendreInfos();
  dessiner();
  if (premier) { premier = false; racine.classList.add('pret'); }
}

// ---------- Récap ----------
function rendreHero() {
  const r = D.r || {}, o = D.offres[0];
  const best = num(r.meilleur_pp) ?? (o ? o.prix_pp : null);
  const V = VERDICTS[r.verdict] || { txt: D.r ? 'Pas de conseil pour l\'instant' : 'Pas encore de recherche', ic: 'horloge' };
  $('verdict').replaceChildren(ic(V.ic), el('span', null, V.txt));
  const maj = r.maj ? new Date(r.maj) : null;
  $('quand').textContent = maj && !isNaN(maj) ? ilya(maj) : '';
  $('ph-n').textContent = best != null ? nf.format(best) : '—';
  const t = $('tendance'), evo = num(r.evolution_pp), bas = num(r.plus_bas_pp);
  const record = best != null && bas != null && best <= bas && (num(r.nb_recherches) || 0) > 1;
  t.className = 'tendance';
  if (best == null) t.replaceChildren();
  else if (evo == null) t.replaceChildren(el('span', null, 'Première recherche'));
  else {
    t.classList.add(evo < 0 ? 'baisse' : evo > 0 ? 'hausse' : 'stable');
    const txt = evo === 0 ? (record ? 'Stable, au plus bas depuis le début' : 'Stable depuis la recherche précédente')
      : signe(evo) + (evo < 0 && record ? ' : nouveau plus bas' : ' depuis la recherche précédente');
    t.replaceChildren(ic(evo < 0 ? 'bas' : evo > 0 ? 'haut' : 'egal'), el('span', null, txt));
  }
  const tot = num(r.meilleur_total) ?? (o && num(o.prix_total)) ?? (best != null ? best * 3 : null);
  $('c-total').textContent = tot != null ? eur(tot) : '—';
  const e = best != null ? best - SEUIL : null, ce = $('c-ecart');
  ce.textContent = e != null ? signe(e) : '—';
  ce.className = e == null ? '' : e <= 0 ? 'vert' : 'rouge';
  const a = $('actions'), l = sur(r.lien) ? r.lien : o && sur(o.lien) ? o.lien : null;
  a.replaceChildren();
  if (l) a.append(lien('Voir l\'offre', l, 'btn btn-plein'));
  if (o && sur(o.lien_kayak)) a.append(lien('Kayak', o.lien_kayak, 'btn btn-gris', 'Comparer sur Kayak'));
  a.hidden = !a.children.length;
}

function tuile(t) {
  const li = el('li', t.large ? 'large' : null), b = el('button', 'tuile'), h = el('span', 't-tete');
  b.type = 'button';
  h.append(ic(t.ic, t.ton), el('span', null, t.titre), ic('chevron', 'chev'));
  b.append(h, el('span', 't-val', insec(t.val)), el('span', 't-sous', insec(t.sous)));
  if (t.extra) b.append(t.extra);
  b.addEventListener('click', t.action);
  li.append(b);
  return li;
}
function rendreTuiles() {
  const { r, offres, cal } = D, o = offres[0], liste = [];
  if (o) liste.push({ ic: 'lieu', titre: 'Le moins cher', val: villeDe(o), sous: [plage(o.aller, o.retour) || o.dates, o.jours && o.jours + ' jours'].filter(Boolean).join(' · '), action: () => feuilleOffre(o) });
  else if (r && r.trajet) liste.push({ ic: 'lieu', titre: 'Le moins cher', val: String(r.trajet).replace(/^Paris\s*⇄\s*/, ''), sous: r.dates || '', action: () => montrer('offres', true) });
  const n = offres.filter(x => x.prix_pp <= SEUIL).length;
  liste.push({
    ic: 'seuil', ton: n ? 'vert' : null, titre: 'Sous le seuil', action: () => montrer('offres', true),
    val: offres.length ? (n ? `${n} sur ${offres.length}` : 'Aucune') : 'Aucune offre',
    sous: offres.length ? `offre${n > 1 ? 's' : ''} sous ${eur(SEUIL)}` : 'pas encore vérifiée, je continue de chercher',
  });
  if (o) {
    const va = valise(o), al = alertes(o);
    liste.push({ ic: 'valise', ton: va.etat === 'ok' ? 'vert' : 'orange', titre: 'Valise', val: va.court, sous: va.etat === 'verifier' ? 'à vérifier' + (o.compagnie ? ' chez ' + o.compagnie : '') : va.detail || 'voir l\'offre', action: () => feuilleOffre(o) });
    const vg = al.length ? { ic: 'alerte', ton: 'orange', val: al.map(a => a.court.replace(/ de /, ' ')).join(' · '), sous: al[0].detail || 'à regarder avant de réserver' }
      : sansHoraires(o) ? { ic: 'horloge', ton: 'orange', val: 'Horaires à voir', sous: 'pas encore vérifiés' }
      : { ic: 'ok', ton: 'vert', val: 'Rien à signaler', sous: 'pas de longue escale' };
    liste.push({ ...vg, titre: 'Vigilance', action: () => feuilleOffre(o) });
  }
  if (cal.length) liste.push(tuileQuand(cal));
  const petites = liste.filter(t => !t.large);
  if (petites.length % 2) petites[petites.length - 1].large = true;
  $('tuiles').replaceChildren(...liste.map(tuile));
  const rr = r || {}, mj = rr.maj ? new Date(rr.maj) : null;
  $('maj').textContent = [mj && !isNaN(mj) ? 'Dernière recherche ' + quand(mj) : '', rr.prochaine ? 'prochaine ' + rr.prochaine : ''].filter(Boolean).join(' · ') + '.';
}
function parJour(cal) {
  const m = new Map();
  for (const c of cal) { const p = m.get(c.depart); if (!p || c.prix_pp < p.prix_pp) m.set(c.depart, c); }
  return m;
}
function tuileQuand(cal) {
  const pj = parJour(cal), jours = [...pj.keys()].sort(), bons = jours.filter(j => pj.get(j).prix_pp <= SEUIL);
  let val, sous;
  if (bons.length) {
    const a = bons[0], b = bons[bons.length - 1];
    val = bons.length === 1 ? 'Le ' + jourSem(a) : `Du ${memeMois(a, b) ? +a.slice(8) : jour(a)} au ${jour(b)}`;
    sous = `${bons.length} jour${bons.length > 1 ? 's' : ''} de départ sous ton seuil, toutes villes`;
  } else {
    const m = cal.reduce((x, y) => y.prix_pp < x.prix_pp ? y : x);
    val = 'Le ' + jourSem(m.depart);
    sous = `départ le moins cher : ${eur(m.prix_pp)} à ${m.ville}`;
  }
  const bande = el('span', 'bande'), leg = el('span', 'bande-leg'), extra = document.createDocumentFragment();
  bande.setAttribute('role', 'img');
  bande.setAttribute('aria-label', `${bons.length} jour${bons.length > 1 ? 's' : ''} sur ${jours.length} sous ton seuil, du ${jourLong(jours[0])} au ${jourLong(jours[jours.length - 1])}.`);
  for (const j of jours) bande.append(el('span', pj.get(j).prix_pp <= SEUIL ? 'ok' : null));
  leg.append(el('span', null, jour(jours[0])), el('span', null, jour(jours[jours.length - 1])));
  extra.append(bande, leg);
  return { ic: 'cal', ton: bons.length ? 'vert' : null, titre: 'Quand partir', val, sous, large: true, extra, action: () => montrer('departs', true) };
}

// ---------- Offres ----------
function tag(icone, txt, cls) {
  const t = el('span', 'tag' + (cls ? ' ' + cls : ''));
  if (icone) t.append(ic(icone));
  t.append(insec(txt));
  return t;
}
function rendreOffres() {
  const { offres, r } = D, ul = $('liste-offres'), n = offres.length;
  const sous = offres.filter(o => o.prix_pp <= SEUIL).length;
  $('offres-sous').textContent = n ? `${n} offre${n > 1 ? 's' : ''} · ${sous} sous ton seuil` : '';
  if (!n) { ul.replaceChildren(el('li', 'vide-p', 'Pas encore d\'offre vérifiée.' + (r && r.prochaine ? ' Prochaine recherche ' + r.prochaine + '.' : ''))); return; }
  const min = offres[0].prix_pp;
  ul.replaceChildren(...offres.map((o, i) => {
    const b = el('button', 'offre'), g = el('span', 'o-g'), tags = el('span', 'o-tags'), d = el('span', 'o-d'), li = el('li');
    const dates = [plage(o.aller, o.retour) || o.dates, o.jours && o.jours + ' j', o.compagnie].filter(Boolean).join(' · ');
    const esc = String(o.escales || '').replace(/\s*\([^)]*\)/g, '').trim(), al = alertes(o), va = valise(o);
    if (esc) tags.append(tag(null, esc));
    for (const a of al) tags.append(tag('alerte', a.court.replace(/ de /, ' '), 'orange'));
    if (va.etat === 'plus') tags.append(tag('valise', 'Valise ' + (num(o.frais_valise_pp) ? '+' + eur(o.frais_valise_pp) : 'en plus'), 'orange'));
    else if (va.etat !== 'ok') tags.append(tag('valise', va.etat === 'verifier' ? 'Valise à vérifier' : 'Valise : ' + va.court.toLowerCase()));
    if (sansHoraires(o)) tags.append(tag('horloge', 'Horaires à voir'));
    g.append(el('span', 'o-ville', villeDe(o)), el('span', 'o-dates', insec(dates)));
    if (tags.children.length) g.append(tags);
    const ecart = i === 0 ? 'le moins cher' : o.prix_pp === min ? 'même prix' : '+' + eur(o.prix_pp - min);
    d.append(el('span', 'o-prix', eur(o.prix_pp)), el('span', 'o-ecart' + (i === 0 ? ' best' : ''), ecart));
    b.type = 'button';
    b.append(g, d, ic('chevron', 'chev'));
    b.setAttribute('aria-label', `${villeDe(o)}, ${plageDite(o.aller, o.retour) || o.dates || ''}, ${o.compagnie || ''}, ${eur(o.prix_pp)} par personne, ${ecart}${al.length ? '. ' + al.map(a => a.court).join(', ') : ''}`);
    b.addEventListener('click', () => feuilleOffre(o));
    li.append(b);
    return li;
  }));
}

// ---------- Feuille du bas ----------
let ouvreur = null, minuterie = 0;
const fonds = () => [document.querySelector('.tete'), $('contenu'), document.querySelector('.pied')];
function ouvrir(titre, contenu, pied) {
  clearTimeout(minuterie);
  if (!racine.classList.contains('bloque')) ouvreur = document.activeElement;
  const f = $('feuille'), v = $('voile'), p = $('feuille-pied'), corps = $('feuille-corps'), avecPied = !!(pied && pied.length);
  $('feuille-titre').textContent = titre;
  corps.replaceChildren(...contenu);
  p.replaceChildren(...(pied || []));
  p.hidden = !avecPied;
  corps.style.paddingBottom = avecPied ? '' : 'calc(env(safe-area-inset-bottom, 0px) + 24px)';
  f.hidden = v.hidden = false;
  f.style.transform = '';
  corps.scrollTop = 0;
  fonds().forEach(x => { x.inert = true; });
  racine.classList.add('bloque');
  requestAnimationFrame(() => requestAnimationFrame(() => { f.classList.add('ouverte'); v.classList.add('ouvert'); }));
  $('feuille-fermer').focus({ preventScroll: true });
}
function fermer() {
  const f = $('feuille'), v = $('voile');
  if (f.hidden || !racine.classList.contains('bloque')) return;
  f.classList.remove('ouverte', 'tire');
  v.classList.remove('ouvert');
  f.style.transform = '';
  fonds().forEach(x => { x.inert = false; });
  racine.classList.remove('bloque');
  minuterie = setTimeout(() => { f.hidden = v.hidden = true; }, reduit() ? 0 : 450);
  if (ouvreur && document.contains(ouvreur)) ouvreur.focus({ preventScroll: true });
}
function rangee(txt, val, o = {}) {
  const li = el('li', 'rangee'), t = el('div', 'r-txt', txt);
  if (o.ic) li.append(ic(o.ic, o.cls));
  if (o.sous) t.append(el('small', null, o.sous));
  li.append(t);
  if (val != null) li.append(el('div', 'r-val' + (o.doux ? ' doux' : ''), val));
  return li;
}
const RE_VOL = /^(.*?)\s*·\s*(\d{1,2}:\d{2})\s+([A-Z]{3})\s*→\s*(\d{1,2}:\d{2})\s*(?:\(([^)]*)\))?\s*([A-Z]{3})\s*$/;
const heuresDe = d => { const m = /(\d+)\s*h\s*(\d*)/.exec(d || ''); return m ? +m[1] + (+m[2] || 0) / 60 : 0; };
function jambe(nom, vol, duree, escales) {
  const b = el('div', 'jambe'), m = RE_VOL.exec(vol || ''), t = el('p', 'j-tete');
  t.append(el('span', 'j-nom', nom), el('span', null, m ? m[1] : ''));
  b.append(t);
  if (!m) { b.append(el('p', 'j-brut', [vol, duree].filter(Boolean).join(' · '))); return b; }
  const l = el('div', 'j-ligne'), dep = el('div', 'j-pt'), mil = el('div', 'j-mil'), arr = el('div', 'j-pt fin'), h = el('span', 'j-h', m[4]), tr = el('span', 'j-trait');
  dep.append(el('span', 'j-code', m[3]), el('span', 'j-h', m[2]));
  if (m[5]) h.append(el('span', 'j-plus', m[5]));
  arr.append(el('span', 'j-code', m[6]), h);
  tr.append(ic('avion'));
  mil.append(el('span', 'j-duree' + (heuresDe(duree) >= 20 ? ' long' : ''), duree || ''), tr, el('span', null, escales || ''));
  l.append(dep, mil, arr);
  b.append(l);
  return b;
}
function feuilleOffre(o) {
  const c = [], h = el('div'), p = el('p', 'f-prix'), al = alertes(o), va = valise(o);
  h.append(el('p', 'f-dates', [o.aller && o.retour ? `${jourSem(o.aller)} → ${jourSem(o.retour)}` : o.dates, o.jours && o.jours + ' jours'].filter(Boolean).join(' · ')));
  p.append(el('span', null, nf.format(o.prix_pp)), el('span', 'ph-u', '€'));
  h.append(p, el('p', 'f-sous', 'par personne, valise comprise' + (num(o.prix_total) != null ? ` · ${eur(o.prix_total)} pour vous 3` : '')));
  c.push(h);
  if (al.length) {
    const a = el('div', 'f-alerte');
    a.append(ic('alerte'), el('p', null, al.map(x => x.court + (x.detail ? ', ' + x.detail : '')).join('. ') + '.'));
    c.push(a);
  }
  const vols = el('div', 'carte vols');
  if (sansHoraires(o)) vols.append(el('p', 'vide-p', 'Horaires pas encore vérifiés : ouvre l\'offre pour les voir.'));
  else {
    if (o.vol_aller) vols.append(jambe('Aller', o.vol_aller, o.duree_aller, o.escales));
    if (o.vol_retour) vols.append(jambe('Retour', o.vol_retour, o.duree_retour, o.escales));
  }
  c.push(el('h3', 'f-section', 'Vols' + (o.compagnie ? ' · ' + o.compagnie : '')), vols);
  const prix = [{ nom: o.vendeur || 'Vendeur de l\'offre', sous: 'prix de l\'offre', v: o.prix_pp }];
  if (num(o.prix_compagnie_pp) != null && o.compagnie && o.vendeur !== o.compagnie) prix.push({ nom: o.compagnie, sous: 'en direct', v: +o.prix_compagnie_pp });
  if (num(o.kayak_pp) != null) prix.push({ nom: 'Kayak', sous: o.kayak_valise || '', v: +o.kayak_pp });
  const pm = Math.min(...prix.map(x => x.v)), lp = el('ul', 'liste');
  for (const x of prix) lp.append(rangee(x.nom, eur(x.v), { sous: [x.sous, prix.length > 1 && x.v === pm ? 'le moins cher' : ''].filter(Boolean).join(' · '), doux: x.v !== pm }));
  c.push(el('h3', 'f-section', 'Prix par personne selon le site'), lp);
  const lb = el('ul', 'liste');
  lb.append(rangee('Valise en soute', va.court, { ic: 'valise', cls: va.etat === 'ok' ? 'vert' : 'orange', sous: va.note || va.detail }));
  if (o.escales) lb.append(rangee('Escales', null, { ic: 'avion', sous: String(o.escales) }));
  if (o.avis_google) lb.append(rangee('Avis de Google', null, { ic: 'info', sous: o.avis_google }));
  c.push(el('h3', 'f-section', 'Bon à savoir'), lb);
  const pied = [];
  if (sur(o.lien)) pied.push(lien('Voir l\'offre', o.lien, 'btn btn-plein'));
  if (sur(o.lien_kayak)) pied.push(lien('Kayak', o.lien_kayak, 'btn btn-gris', 'Comparer sur Kayak'));
  ouvrir(o.trajet || villeDe(o), c, pied);
}
const DECIDE = [
  ['horloge', 'Deux recherches par jour, vers 8 h et 20 h.'],
  ['cal', 'Départ entre le 27 juillet et le 18 août 2027, retour au plus tard le 31 août, séjour de 13 à 16 jours.'],
  ['lieu', 'Tokyo, Osaka, Nagoya, Fukuoka ou Sapporo, avec une arrivée et un retour dans la même ville ou non.'],
  ['valise', 'Une valise de 23 kg par personne est toujours comptée. Si le tarif ne la comprend pas, j\'ajoute son prix et l\'offre le signale.'],
  ['seuil', `Sous ${eur(SEUIL)} par personne, je te conseille de réserver et je t'envoie une notification.`],
  ['bouclier', 'Je ne réserve et ne paie jamais rien : c\'est toi qui achètes.'],
  ['info', 'Le calendrier des départs montre les prix arrondis de Google. Les prix des offres sont vérifiés.'],
];
function feuilleDecide() {
  const ul = el('ul', 'liste');
  for (const [i, t] of DECIDE) ul.append(rangee(t, null, { ic: i }));
  ouvrir('Comment je décide', [ul]);
}
function feuilleSites() {
  const st = parseSites(D && D.r && D.r.sites), ul = el('ul', 'liste');
  if (!st.length) ul.append(el('li', 'vide-p', 'Pas encore d\'information sur les sites.'));
  for (const x of st) ul.append(rangee(x.nom, null, { ic: siteOk(x) ? 'ok' : 'moins', cls: siteOk(x) ? 'vert' : 'gris', sous: siteOk(x) ? 'Consulté' : maj1(x.etat) }));
  ouvrir('Sites consultés', [ul]);
}
function feuilleDetails() {
  const r = (D && D.r) || {}, ul = el('ul', 'liste'), mj = r.maj ? new Date(r.maj) : null, evo = num(r.evolution_pp);
  const lignes = [
    ['Dernière recherche', mj && !isNaN(mj) ? maj1(quand(mj)) : '—'],
    ['Prochaine recherche', maj1(r.prochaine) || '—'],
    ['Recherches depuis le début', num(r.nb_recherches) != null ? String(r.nb_recherches) : '—'],
    ['Plus bas prix vu', num(r.plus_bas_pp) != null ? eur(+r.plus_bas_pp) : '—'],
    ['Depuis la recherche précédente', evo == null ? '—' : evo === 0 ? 'Stable' : signe(evo)],
  ];
  for (const [a, b] of lignes) ul.append(rangee(a, b));
  const c = [ul];
  if (r.conseil) c.push(el('h3', 'f-section', 'Note complète de la recherche'), el('p', 'f-note', r.conseil));
  ouvrir('Détails de la recherche', c);
}

// ---------- Segments ----------
function montrer(nom, defiler) {
  onglet = nom;
  ONGLETS.forEach((n, i) => {
    const on = n === nom, b = $('tab-' + n);
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    $('p-' + n).hidden = !on;
    if (on) $('segments').style.setProperty('--i', i);
  });
  if (D) dessinerPanneau(nom);
  if (defiler || racine.classList.contains('colle')) {
    const y = $('detail').getBoundingClientRect().top + scrollY - $('barre').offsetHeight + 1;
    scrollTo({ top: y, behavior: defiler && !reduit() ? 'smooth' : 'auto' });
  }
}

// ---------- Graphiques (SVG dessiné à la main) ----------
function dessiner() { dessinerSpark(); dessinerPanneau(onglet); }
function dessinerPanneau(n) { if (n === 'evolution') dessinerCourbe(); else if (n === 'departs') dessinerMatrice(); }
function echelle(vals) {
  let lo = Math.min(...vals, SEUIL), hi = Math.max(...vals, SEUIL);
  const pad = Math.max(20, (hi - lo) * .12);
  lo -= pad; hi += pad;
  const brut = (hi - lo) / 4, p = Math.pow(10, Math.floor(Math.log10(brut))), f = brut / p;
  const pas = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  return { lo: Math.floor(lo / pas) * pas, hi: Math.ceil(hi / pas) * pas, pas };
}
const mesure = (svg, txt, cls) => { const t = s('text', { class: cls }, txt); svg.append(t); const w = t.getComputedTextLength() || txt.length * 7; t.remove(); return w; };
// Vert sous le seuil, gris au-dessus : la même règle partout (courbes, calendrier, villes).
function degrade(id, ySeuil, H) {
  const f = Math.min(1, Math.max(0, ySeuil / H)).toFixed(4), g = s('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: H, gradientUnits: 'userSpaceOnUse' });
  g.append(s('stop', { offset: f, style: 'stop-color:var(--gris-vif)' }), s('stop', { offset: f, style: 'stop-color:var(--vert-vif)' }));
  const d = s('defs');
  d.append(g);
  return d;
}
const trace = (pts, x, y) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p, i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');

function dessinerSpark() {
  const box = $('spark'), pts = D.histo;
  box.replaceChildren();
  box.hidden = !pts.length;
  if (!pts.length) return;
  const W = Math.max(200, Math.round(box.clientWidth)), H = 64, vals = pts.map(p => p.v), last = pts[pts.length - 1];
  let lo = Math.min(...vals, SEUIL), hi = Math.max(...vals, SEUIL);
  const pad = Math.max(12, (hi - lo) * .18);
  lo -= pad; hi += pad;
  const x = (p, i) => pts.length < 2 ? W - 8 : 2 + i / (pts.length - 1) * (W - 10);
  const y = v => 6 + (hi - v) / (hi - lo) * (H - 12);
  const ys = y(SEUIL), d = trace(pts, x, y);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `Courbe du meilleur prix : ${pts.length} recherche${pts.length > 1 ? 's' : ''}, ${pts.length > 1 ? 'de ' + eur(pts[0].v) + ' à ' + eur(last.v) : eur(last.v)}. Seuil à ${eur(SEUIL)}.` });
  svg.append(degrade('g-spark', ys, H));
  if (pts.length > 1) svg.append(s('path', { d: `${d}L${x(last, pts.length - 1).toFixed(1)},${H}L2,${H}Z`, fill: 'url(#g-spark)', 'fill-opacity': .12 }));
  svg.append(s('line', { class: 'seuil-l', x1: 0, x2: W, y1: ys, y2: ys }), s('text', { class: 'seuil-t', x: 0, y: ys > 16 ? ys - 5 : ys + 14 }, 'Seuil ' + eur(SEUIL)));
  if (pts.length > 1) svg.append(s('path', { d, fill: 'none', stroke: 'url(#g-spark)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  const lx = x(last, pts.length - 1), ly = y(last.v);
  svg.append(s('circle', { class: 'pt-fond', cx: lx, cy: ly, r: 6.5 }), s('circle', { class: last.v <= SEUIL ? 'c-ok' : 'c-ko', cx: lx, cy: ly, r: 4.5 }));
  box.append(svg);
}

function dessinerCourbe() {
  const box = $('courbe'), pts = D.histo;
  box.replaceChildren();
  if (!pts.length) { box.append(el('p', 'vide-p', 'Pas encore de mesure : la courbe commence à la prochaine recherche.')); $('ev-lecture').replaceChildren(); return; }
  const W = Math.max(240, Math.round(box.clientWidth)), H = 210, sc = echelle(pts.map(p => p.v)), grad = [];
  for (let v = sc.lo; v <= sc.hi + 1e-6; v += sc.pas) grad.push(v);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img' });
  box.append(svg);
  const m = { l: 4, r: Math.ceil(Math.max(...grad.map(v => mesure(svg, eur(v), 'axe')))) + 10, t: 10, b: 26 };
  const t0 = +pts[0].t, t1 = +pts[pts.length - 1].t, uni = pts.length < 2 || t1 === t0;
  const xt = t => uni ? (m.l + W - m.r) / 2 : m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r);
  const x = p => xt(+p.t), y = v => m.t + (sc.hi - v) / (sc.hi - sc.lo) * (H - m.t - m.b), ys = y(SEUIL);
  const vals = pts.map(p => p.v);
  svg.setAttribute('aria-label', `Évolution du meilleur prix par personne : ${pts.length} recherche${pts.length > 1 ? 's' : ''}, du plus bas ${eur(Math.min(...vals))} au plus haut ${eur(Math.max(...vals))}, dernier ${eur(vals[vals.length - 1])}. Seuil à ${eur(SEUIL)}.`);
  svg.append(degrade('g-courbe', ys, H));
  for (const v of grad) svg.append(s('line', { class: 'grille', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }), s('text', { class: 'axe', x: W - m.r + 8, y: y(v), dy: '.35em' }, eur(v)));
  svg.append(s('line', { class: 'seuil-l', x1: m.l, x2: W - m.r, y1: ys, y2: ys }), s('text', { class: 'seuil-t', x: m.l, y: ys - 6 }, 'Seuil'));
  const d = trace(pts, x, y);
  if (pts.length > 1) {
    svg.append(s('path', { d: `${d}L${xt(t1).toFixed(1)},${H - m.b}L${xt(t0).toFixed(1)},${H - m.b}Z`, fill: 'url(#g-courbe)', 'fill-opacity': .14 }));
    svg.append(s('path', { d, fill: 'none', stroke: 'url(#g-courbe)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  }
  if (pts.length <= 40) for (const p of pts) svg.append(s('circle', { class: p.v <= SEUIL ? 'c-ok' : 'c-ko', cx: x(p), cy: y(p.v), r: 3 }));
  const memeJour = cleJour(pts[0].t) === cleJour(pts[pts.length - 1].t);
  const nb = uni ? 1 : Math.max(2, Math.min(4, Math.floor((W - m.l - m.r) / 90) + 1));
  for (let k = 0; k < nb; k++) {
    const t = uni ? t0 : t0 + k * (t1 - t0) / (nb - 1), anc = uni ? 'middle' : k === 0 ? 'start' : k === nb - 1 ? 'end' : 'middle';
    svg.append(s('text', { class: 'axe', x: xt(t), y: H - 6, 'text-anchor': anc }, memeJour ? heure(new Date(t)) : jourParis(new Date(t))));
  }
  const cl = s('line', { class: 'cur', y1: m.t, y2: H - m.b }), cf = s('circle', { class: 'pt-fond', r: 7.5 }), cp = s('circle', { r: 5 });
  svg.append(cl, cf, cp);
  const zone = el('div', 'zone');
  zone.tabIndex = 0;
  zone.setAttribute('role', 'slider');
  zone.setAttribute('aria-label', 'Choisir une recherche sur la courbe');
  zone.setAttribute('aria-valuemin', '1');
  zone.setAttribute('aria-valuemax', String(pts.length));
  box.append(zone);
  const choisir = (i, manuel) => {
    selH = i;
    const p = pts[i], cx = x(p), cy = y(p.v);
    cl.setAttribute('x1', cx); cl.setAttribute('x2', cx);
    cl.setAttribute('opacity', manuel ? 1 : 0); // la règle verticale n'apparaît que sous le doigt
    for (const c of [cf, cp]) { c.setAttribute('cx', cx); c.setAttribute('cy', cy); }
    cp.setAttribute('class', p.v <= SEUIL ? 'c-ok' : 'c-ko');
    zone.setAttribute('aria-valuenow', String(i + 1));
    zone.setAttribute('aria-valuetext', `${eur(p.v)}, recherche du ${quandCourt(p.t)}`);
    lectureCourbe(i);
  };
  const proche = e => {
    const r = zone.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
    let b = 0;
    pts.forEach((p, i) => { if (Math.abs(x(p) - px) < Math.abs(x(pts[b]) - px)) b = i; });
    return b;
  };
  zone.addEventListener('pointerdown', e => { if (zone.setPointerCapture) zone.setPointerCapture(e.pointerId); choisir(proche(e), true); });
  zone.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') choisir(proche(e), true); });
  zone.addEventListener('keydown', e => {
    const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    let i = selH == null ? pts.length - 1 : selH;
    if (k) i = Math.min(pts.length - 1, Math.max(0, i + k)); else if (e.key === 'Home') i = 0; else if (e.key === 'End') i = pts.length - 1; else return;
    e.preventDefault();
    choisir(i, true);
  });
  const garde = selH != null && selH < pts.length - 1;
  choisir(garde ? selH : pts.length - 1, garde);
}
function lectureCourbe(i) {
  const pts = D.histo, p = pts[i], prev = i > 0 ? pts[i - 1] : null, V = VERDICTS[p.verdict];
  const prix = el('p', 'l-prix', eur(p.v)), note = el('p', 'l-note');
  prix.append(el('small', null, 'par personne'));
  note.append('Recherche du ' + quandCourt(p.t) + (prev ? ' · ' + (p.v === prev.v ? 'stable' : signe(p.v - prev.v)) : ''));
  if (V) note.append(el('span', V.cls, '· ' + V.court));
  $('ev-lecture').replaceChildren(prix, el('p', 'l-sous', [p.trajet, p.dates].filter(Boolean).join(' · ') || 'Meilleure offre de la recherche'), note);
}
function rendreStats() {
  const pts = D.histo, r = D.r || {}, dl = $('stats');
  dl.hidden = !pts.length;
  if (!pts.length) { dl.replaceChildren(); return; }
  const v = pts.map(p => p.v), bas = num(r.plus_bas_pp) != null ? Math.min(...v, +r.plus_bas_pp) : Math.min(...v);
  const lignes = [
    ['Dernier', eur(v[v.length - 1])], ['Plus bas', eur(bas)], ['Plus haut', eur(Math.max(...v))],
    ['Recherches', String(num(r.nb_recherches) ?? pts.length)], ['Sous le seuil', `${v.filter(x => x <= SEUIL).length} sur ${v.length}`], ['Depuis le', jourParis(pts[0].t)],
  ];
  dl.replaceChildren(...lignes.map(([a, b]) => { const d = el('div'); d.append(el('dt', null, a), el('dd', null, b)); return d; }));
  $('ev-note').textContent = (pts.length < 3 ? 'La courbe se remplit à chaque recherche, vers 8 h et 20 h.' : 'Un point par recherche, vers 8 h et 20 h.') + ' Glisse le doigt dessus pour le détail.';
}

function dessinerMatrice() {
  const box = $('matrice'), cal = D.cal;
  box.replaceChildren();
  if (!cal.length) { box.append(el('p', 'vide-p', 'Pas encore de calendrier des départs.')); $('cal-lecture').replaceChildren(); return; }
  const villes = [...new Set(cal.map(c => c.ville))], jours = [...new Set(cal.map(c => c.depart))].sort();
  const W = Math.max(240, Math.round(box.clientWidth)), rh = 30, bas = 22, H = villes.length * rh + bas;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img' });
  box.append(svg);
  const lab = Math.ceil(Math.max(...villes.map(v => mesure(svg, v, 'axe')))) + 8, cw = (W - lab) / jours.length, gap = cw >= 8 ? 2 : 1;
  const prix = cal.map(c => c.prix_pp), pmin = Math.min(...prix), pmax = Math.max(...prix);
  const cle = (v, j) => v + '|' + j, idx = new Map(cal.map(c => [cle(c.ville, c.depart), c])), minV = new Map();
  for (const c of cal) { const m = minV.get(c.ville); if (!m || c.prix_pp < m.prix_pp) minV.set(c.ville, c); }
  const best = cal.reduce((a, b) => b.prix_pp < a.prix_pp ? b : a);
  svg.setAttribute('aria-label', `Prix par jour de départ et par ville, du ${jourLong(jours[0])} au ${jourLong(jours[jours.length - 1])}. Le moins cher : ${best.ville}, départ le ${jourLong(best.depart)}, ${eur(best.prix_pp)} par personne.`);
  villes.forEach((v, i) => svg.append(s('text', { class: 'axe', x: 0, y: i * rh + rh / 2, dy: '.35em' }, v)));
  const pos = c => ({ x: lab + jours.indexOf(c.depart) * cw + gap / 2, y: villes.indexOf(c.ville) * rh + 3, w: Math.max(1, cw - gap), h: rh - 6 });
  for (const c of cal) {
    const { x, y, w, h } = pos(c), ok = c.prix_pp <= SEUIL;
    const op = ok ? 1 - (c.prix_pp - pmin) / Math.max(1, SEUIL - pmin) * .45 : .5 - (c.prix_pp - SEUIL) / Math.max(1, pmax - SEUIL) * .36;
    svg.append(s('rect', { class: ok ? 'c-ok' : 'c-ko', x: x.toFixed(1), y, width: w.toFixed(1), height: h, rx: Math.min(3, w / 2).toFixed(1), 'fill-opacity': op.toFixed(2) }));
    if (ok && w >= 5) svg.append(s('circle', { class: 'c-pt', cx: (x + w / 2).toFixed(1), cy: y + h / 2, r: 1.6 }));
  }
  for (const c of minV.values()) { const { x, y, w, h } = pos(c); svg.append(s('rect', { class: 'c-min', x: (x - 1.5).toFixed(1), y: y - 1.5, width: (w + 3).toFixed(1), height: h + 3, rx: 4 })); }
  // Dates en bas : premier et dernier jour, débuts de mois, puis tous les 5 jours s'il reste de la place.
  const places = [], cand = jours.map((d, j) => ({ d, j, prio: j === 0 || j === jours.length - 1 || d.endsWith('-01') ? 0 : +d.slice(8) % 5 === 0 ? 1 : 2 }))
    .filter(c => c.prio < 2).sort((a, b) => a.prio - b.prio || a.j - b.j);
  for (const c of cand) {
    const txt = c.prio === 0 ? jour(c.d) : String(+c.d.slice(8)), w = mesure(svg, txt, 'axe');
    const anc = c.j === 0 ? 'start' : c.j === jours.length - 1 ? 'end' : 'middle', x = anc === 'start' ? lab : anc === 'end' ? W : lab + c.j * cw + cw / 2;
    const x0 = anc === 'start' ? x : anc === 'end' ? x - w : x - w / 2;
    if (places.some(([a, b]) => x0 < b + 6 && x0 + w > a - 6)) continue;
    places.push([x0, x0 + w]);
    svg.append(s('text', { class: 'axe', x, y: H - 5, 'text-anchor': anc }, txt));
  }
  const anneau = s('rect', { class: 'c-sel', rx: 5 });
  svg.append(anneau);
  const zone = el('div', 'zone');
  zone.tabIndex = 0;
  zone.setAttribute('role', 'group');
  zone.setAttribute('aria-label', 'Calendrier des prix : touche une case ou utilise les flèches');
  box.append(zone);
  const choisir = c => {
    selC = c;
    const { x, y, w, h } = pos(c);
    anneau.setAttribute('x', (x - 3).toFixed(1)); anneau.setAttribute('y', y - 3);
    anneau.setAttribute('width', (w + 6).toFixed(1)); anneau.setAttribute('height', h + 6);
    lectureCal(c, minV.get(c.ville) === c);
  };
  const trouve = (i, j) => {
    for (let k = 0; k < jours.length; k++) for (const jj of [j - k, j + k]) { const c = idx.get(cle(villes[i], jours[jj])); if (c) return c; }
    return null;
  };
  const viser = e => {
    const r = zone.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, py = (e.clientY - r.top) * H / r.height;
    const c = trouve(Math.min(villes.length - 1, Math.max(0, Math.floor(py / rh))), Math.min(jours.length - 1, Math.max(0, Math.floor((px - lab) / cw))));
    if (c) choisir(c);
  };
  zone.addEventListener('pointerdown', e => { if (zone.setPointerCapture) zone.setPointerCapture(e.pointerId); viser(e); });
  zone.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') viser(e); });
  zone.addEventListener('keydown', e => {
    const dir = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!dir || !selC) return;
    e.preventDefault();
    const i = Math.min(villes.length - 1, Math.max(0, villes.indexOf(selC.ville) + dir[0])), j = Math.min(jours.length - 1, Math.max(0, jours.indexOf(selC.depart) + dir[1]));
    const c = trouve(i, j);
    if (c) choisir(c);
  });
  choisir((selC && idx.get(cle(selC.ville, selC.depart))) || best);
}
function lectureCal(c, estMin) {
  const e = c.prix_pp - SEUIL, prix = el('p', 'l-prix', eur(c.prix_pp)), note = el('p', 'l-note');
  prix.append(el('small', null, 'par personne'));
  note.append(ic(e <= 0 ? 'ok' : 'moins', e <= 0 ? 'vert' : null), el('span', e <= 0 ? 'vert' : null, e <= 0 ? `${eur(-e)} sous ton seuil` : `${eur(e)} au-dessus de ton seuil`));
  if (estMin) note.append(el('span', null, '· le moins cher de la ville'));
  $('cal-lecture').replaceChildren(prix, el('p', 'l-sous', `${c.ville} · départ ${jourSem(c.depart)}${c.jours ? ' · ' + c.jours + ' jours' : ''}`), note);
}
function rendreVilles() {
  const cal = D.cal, ul = $('villes');
  ul.hidden = ul.previousElementSibling.hidden = !cal.length;
  if (!cal.length) { ul.replaceChildren(); return; }
  const prix = cal.map(c => c.prix_pp), pmin = Math.min(...prix), pmax = Math.max(...prix), pc = v => (v - pmin) / Math.max(1, pmax - pmin) * 100, sp = pc(SEUIL);
  const villes = [...new Set(cal.map(c => c.ville))].map(v => {
    const cs = cal.filter(c => c.ville === v);
    return { v, mn: cs.reduce((a, b) => b.prix_pp < a.prix_pp ? b : a), mx: Math.max(...cs.map(c => c.prix_pp)) };
  }).sort((a, b) => a.mn.prix_pp - b.mn.prix_pp);
  ul.replaceChildren(...villes.map(x => {
    const li = el('li'), nom = el('span', 'v-nom', x.v), piste = el('span', 'piste'), barre = el('i'), a = pc(x.mn.prix_pp), b = pc(x.mx);
    const coupe = b > a ? Math.min(100, Math.max(0, (sp - a) / (b - a) * 100)) : x.mn.prix_pp <= SEUIL ? 100 : 0;
    nom.append(el('small', null, 'dès le ' + jour(x.mn.depart) + (x.mn.jours ? ' · ' + x.mn.jours + ' j' : '')));
    barre.style.left = a + '%';
    barre.style.width = (b - a) + '%';
    barre.style.background = `linear-gradient(90deg, var(--vert-vif) ${coupe}%, var(--gris-vif) ${coupe}%)`;
    piste.append(barre);
    if (sp > 0 && sp < 100) { const t = el('b'); t.style.left = sp + '%'; piste.append(t); }
    piste.setAttribute('aria-hidden', 'true');
    li.append(nom, el('span', 'v-min', eur(x.mn.prix_pp)), piste, el('span', 'v-max', eur(x.mx)));
    li.setAttribute('aria-label', `${x.v} : de ${eur(x.mn.prix_pp)} à ${eur(x.mx)}, le moins cher en partant le ${jourLong(x.mn.depart)}`);
    return li;
  }));
}
function rendreInfos() {
  const st = parseSites(D.r && D.r.sites);
  $('sites-val').textContent = st.length ? `${st.filter(siteOk).length} sur ${st.length}` : '';
}

// ---------- Défilement : barre translucide et segments collants ----------
let rafD = 0;
function surDefilement() {
  if (rafD) return;
  rafD = requestAnimationFrame(() => {
    rafD = 0;
    const h = $('barre').offsetHeight, d = $('detail').getBoundingClientRect();
    racine.classList.toggle('defile', $('titre').getBoundingClientRect().bottom < h - 4);
    racine.classList.toggle('colle', d.top < h - 1 && d.bottom > h + $('seg-zone').offsetHeight);
  });
}

// ---------- Démarrage ----------
document.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });
$('c-seuil').textContent = eur(SEUIL);
ONGLETS.forEach(n => $('tab-' + n).addEventListener('click', () => montrer(n)));
$('segments').addEventListener('keydown', e => {
  const i = ONGLETS.indexOf(onglet), k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!k && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? ONGLETS.length - 1 : (i + k + ONGLETS.length) % ONGLETS.length;
  montrer(ONGLETS[j]);
  $('tab-' + ONGLETS[j]).focus();
});
$('actualiser').addEventListener('click', charger);
$('feuille-fermer').addEventListener('click', fermer);
$('voile').addEventListener('click', fermer);
$('l-decide').addEventListener('click', feuilleDecide);
$('l-sites').addEventListener('click', feuilleSites);
$('l-details').addEventListener('click', feuilleDetails);
$('notif-activer').setAttribute('aria-describedby', 'notif-note');
$('notif-activer').addEventListener('click', () => {
  const n = $('notif-note');
  n.classList.add('eclat');
  clearTimeout(n.minuterie);
  n.minuterie = setTimeout(() => n.classList.remove('eclat'), 2400);
});
(() => { // glisser la feuille vers le bas pour la fermer
  const f = $('feuille'), z = $('f-barre');
  let y0 = null, t0 = 0, dy = 0;
  z.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; t0 = e.timeStamp; dy = 0; z.setPointerCapture(e.pointerId); f.classList.add('tire'); });
  z.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); f.style.transform = `translateY(${dy}px)`; });
  const fin = e => {
    if (y0 == null) return;
    const vitesse = dy / Math.max(1, e.timeStamp - t0);
    y0 = null;
    f.classList.remove('tire');
    if (dy > 110 || vitesse > .6) fermer(); else f.style.transform = '';
  };
  z.addEventListener('pointerup', fin);
  z.addEventListener('pointercancel', fin);
})();
document.addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });
document.addEventListener('touchstart', () => {}, { passive: true }); // active :active sur iOS
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - vu > 5 * 60e3) charger(); });
addEventListener('scroll', surDefilement, { passive: true });
let attente;
const auRedim = () => { clearTimeout(attente); attente = setTimeout(() => { if (D) dessiner(); surDefilement(); }, 150); };
addEventListener('resize', auRedim);
addEventListener('orientationchange', auRedim);
charger();
