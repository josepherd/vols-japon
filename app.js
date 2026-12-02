'use strict';
// App Vols Japon : affiche le dernier releve (data.json), gere l'installation et les notifications.

const SEUIL = 1100; // prix par personne, valise comprise, sous lequel le conseil est de reserver
const CLE_PUBLIQUE = 'BE2NpELyVds7HqaXQ5tTMBwdVq1urGdWSqbkhZNvWXuZQBpw459d-nWrmZFvEz99rX_AFGsrJSxAJkWOnu4krRQ';

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = n => nf.format(n) + ' €';
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const sur = u => typeof u === 'string' && /^https:\/\//.test(u);
const lien = (txt, href, cls) => { const a = el('a', cls, txt); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
const dUTC = iso => new Date(iso + 'T12:00:00Z');
const fmt = (opts, d) => new Intl.DateTimeFormat('fr-FR', opts).format(d);
const jourLong = iso => fmt({ timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }, dUTC(iso));
const jourCourt = iso => fmt({ timeZone: 'UTC', day: 'numeric', month: 'short' }, dUTC(iso));
const quand = iso => fmt({ timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }, new Date(iso));
const quandCourt = d => fmt({ timeZone: 'Europe/Paris', day: 'numeric', month: 'short', hour: '2-digit' }, d);
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, txt) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (txt != null) e.textContent = txt; return e; };

let donnees = null;
let dernierChargement = 0;

document.querySelectorAll('.js-seuil').forEach(b => { b.textContent = eur(SEUIL); });

// ---------- Donnees ----------
async function charger() {
  $('actualiser').disabled = true;
  try {
    const r = await fetch('data.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    donnees = await r.json();
    dernierChargement = Date.now();
    $('erreur').hidden = true;
    afficher();
  } catch (e) {
    $('erreur').textContent = donnees
      ? 'Pas de connexion : ce sont les prix de la dernière ouverture.'
      : 'Impossible de charger les prix. Vérifie ta connexion, puis touche « Actualiser ».';
    $('erreur').hidden = false;
  } finally {
    $('actualiser').disabled = false;
  }
}

function afficher() {
  const r = (donnees.releve || [])[0];
  if (!r) return;
  const n = r.nb_recherches;
  $('maj').textContent = `Dernière recherche : ${quand(r.maj)} · prochaine ${r.prochaine} · ${n} recherche${n > 1 ? 's' : ''} depuis le début`;
  const v = $('verdict');
  v.className = 'pastille ' + (['acheter', 'surveiller', 'attendre'].includes(r.verdict) ? r.verdict : 'surveiller');
  v.textContent = r.titre;
  const g = $('meilleur');
  g.replaceChildren(el('span', 'grand-n', eur(r.meilleur_pp)), el('span', 'grand-u', `par personne · ${eur(r.meilleur_total)} pour vous 3`));
  if (r.evolution_pp != null) {
    const d = r.evolution_pp;
    g.append(el('span', 'puce ' + (d < 0 ? 'ok' : d > 0 ? 'alerte' : ''), d === 0 ? 'stable depuis la recherche précédente' : `${d > 0 ? '+' : '−'}${eur(Math.abs(d))} depuis la recherche précédente`));
  }
  $('texte-conseil').textContent = r.conseil || '';
  const a = $('actions-conseil');
  a.replaceChildren();
  if (sur(r.lien)) a.append(lien('Voir l\'offre sur Google Flights', r.lien, 'btn'));
  const o0 = (donnees.offres || [])[0];
  if (o0 && sur(o0.lien_kayak)) a.append(lien('Comparer sur Kayak', o0.lien_kayak, 'btn btn-clair'));
  $('sites').textContent = r.sites || '—';
  afficherOffres();
  afficherGraphe();
  afficherChaleur();
}

function afficherOffres() {
  const liste = $('liste-offres');
  const offres = donnees.offres || [];
  if (!offres.length) { liste.replaceChildren(el('li', 'petit', 'Pas encore d\'offre vérifiée.')); return; }
  liste.replaceChildren(...offres.map((o, i) => {
    const li = el('li', 'offre');
    const haut = el('div', 'offre-haut');
    const tx = el('div');
    tx.append(el('p', 'trajet', o.trajet), el('p', 'dates', `${o.dates} · ${o.jours} jours`));
    const px = el('div', 'prix');
    px.append(el('b', null, eur(o.prix_pp)), el('span', null, 'par personne'));
    haut.append(el('span', 'rang', String(o.rang || i + 1)), tx, px);
    li.append(haut);

    const meta = el('p', 'meta');
    const valiseOk = String(o.valise || '').startsWith('incluse') && !/vérifier/.test(o.valise);
    meta.append(o.compagnie || 'Compagnie inconnue', o.escales ? ' · ' + o.escales : '', ' ');
    meta.append(el('span', 'puce ' + (valiseOk ? 'ok' : 'alerte'), 'Valise ' + o.valise));
    li.append(meta);

    if (o.vol_aller || o.vol_retour) {
      const ul = el('ul', 'vols');
      for (const [nom, vol, duree] of [['Aller : ', o.vol_aller, o.duree_aller], ['Retour : ', o.vol_retour, o.duree_retour]]) {
        if (!vol) continue;
        const l = el('li');
        l.append(el('b', null, nom), vol + (duree ? ' · ' + duree : ''));
        ul.append(l);
      }
      li.append(ul);
    } else {
      li.append(el('p', 'extra', 'Horaires pas encore vérifiés : ouvre l\'offre pour les voir.'));
    }
    if (o.alerte) li.append(el('p', 'offre-alerte', o.alerte));

    const ex = el('p', 'extra', `${eur(o.prix_total)} pour 3 chez ${o.vendeur}`);
    if (o.prix_compagnie_pp != null && o.prix_compagnie_pp !== o.prix_pp) ex.append(` · en direct chez la compagnie : ${eur(o.prix_compagnie_pp)}`);
    if (o.kayak_pp != null) ex.append(` · Kayak : ${eur(o.kayak_pp)}`);
    li.append(ex);
    if (o.avis_google) li.append(el('p', 'extra', o.avis_google));

    const act = el('div', 'actions');
    if (sur(o.lien)) act.append(lien('Voir l\'offre', o.lien, 'btn'));
    if (sur(o.lien_kayak)) act.append(lien('Kayak', o.lien_kayak, 'btn btn-clair'));
    if (act.children.length) li.append(act);
    return li;
  }));
}

// ---------- Graphiques (SVG dessine a la main) ----------
function graduations(min, max, n) {
  const brut = (max - min) / n || 1;
  const p = Math.pow(10, Math.floor(Math.log10(brut)));
  const f = brut / p;
  const pas = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  return pas;
}
const largeurTexte = (svg, texte, cls) => { const t = s('text', { class: cls }, texte); svg.append(t); const w = t.getComputedTextLength() || texte.length * 7; t.remove(); return w; };

function afficherGraphe() {
  const box = $('graphe');
  const lignes = (donnees.historique || []).map(h => ({ t: new Date(h.date), v: +h.meilleur_pp, trajet: h.trajet, dates: h.dates }))
    .filter(h => !isNaN(h.t) && isFinite(h.v)).sort((a, b) => a.t - b.t);
  box.replaceChildren();
  if (!lignes.length) { box.append(el('p', 'petit', 'Pas encore de mesure.')); return; }
  const W = Math.max(280, box.clientWidth || 340), H = 200;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `Meilleur prix par personne à chaque recherche : ${lignes.length} mesure${lignes.length > 1 ? 's' : ''}. Seuil : ${eur(SEUIL)}.` });
  box.append(svg);
  const vals = lignes.map(l => l.v).concat([SEUIL]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const marge = Math.max(30, (hi - lo) * 0.15);
  const pas = graduations(lo - marge, hi + marge, 4);
  lo = Math.floor((lo - marge) / pas) * pas; hi = Math.ceil((hi + marge) / pas) * pas;
  const ticks = []; for (let v = lo; v <= hi + 1e-6; v += pas) ticks.push(v);
  const gauche = Math.max(...ticks.map(v => largeurTexte(svg, eur(v), 'axe'))) + 10;
  const droite = largeurTexte(svg, eur(lignes[lignes.length - 1].v), 'valeur') + 14;
  const m = { l: gauche, r: droite, t: 12, b: 26 };
  let t0 = +lignes[0].t, t1 = +lignes[lignes.length - 1].t;
  if (t0 === t1) { t0 -= 12 * 3600e3; t1 += 12 * 3600e3; }
  const x = t => m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r);
  const y = v => H - m.b - (v - lo) / (hi - lo) * (H - m.t - m.b);
  for (const v of ticks) {
    svg.append(s('line', { class: 'grille', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }));
    svg.append(s('text', { class: 'axe', x: m.l - 8, y: y(v), dy: '0.32em', 'text-anchor': 'end' }, eur(v)));
  }
  svg.append(s('line', { class: 'reference', x1: m.l, x2: W - m.r, y1: y(SEUIL), y2: y(SEUIL) }));
  svg.append(s('text', { class: 'axe', x: m.l + 4, y: y(SEUIL) - 6 }, 'seuil ' + eur(SEUIL)));
  const nbX = Math.max(2, Math.floor((W - m.l - m.r) / 100));
  const xt = lignes.length <= nbX ? lignes.map(l => +l.t) : Array.from({ length: nbX }, (_, i) => t0 + i * (t1 - t0) / (nbX - 1));
  for (const t of xt) svg.append(s('text', { class: 'axe', x: x(t), y: H - 6, 'text-anchor': 'middle' }, quandCourt(new Date(t))));
  if (lignes.length > 1) {
    const d = lignes.map((l, i) => `${i ? 'L' : 'M'}${x(+l.t).toFixed(1)},${y(l.v).toFixed(1)}`).join('');
    svg.append(s('path', { class: 'aire', d: `${d}L${x(+lignes[lignes.length - 1].t).toFixed(1)},${H - m.b}L${x(+lignes[0].t).toFixed(1)},${H - m.b}Z` }));
    svg.append(s('path', { class: 'courbe', d }));
  }
  const detail = l => { $('graphe-detail').textContent = `${eur(l.v)} par personne · ${l.trajet}, ${l.dates} · recherche du ${quandCourt(l.t)}`; };
  lignes.forEach((l, i) => {
    const derniere = i === lignes.length - 1;
    svg.append(s('circle', { class: 'point', cx: x(+l.t), cy: y(l.v), r: derniere ? 5 : 3.5 }));
    const zone = s('circle', { cx: x(+l.t), cy: y(l.v), r: 16, fill: 'transparent', tabindex: 0, role: 'button', 'aria-label': `${eur(l.v)} le ${quandCourt(l.t)}` });
    zone.addEventListener('click', () => detail(l));
    zone.addEventListener('keydown', e => { if (e.key === 'Enter') detail(l); });
    svg.append(zone);
  });
  const fin = lignes[lignes.length - 1];
  svg.append(s('text', { class: 'valeur', x: x(+fin.t) + 9, y: y(fin.v), dy: '0.32em' }, eur(fin.v)));
  detail(fin);
  if (lignes.length < 3) $('graphe-detail').textContent += ' · la courbe se remplira à chaque recherche';
}

function afficherChaleur() {
  const box = $('carte-chaleur');
  const lignes = (donnees.calendrier || []).filter(d => d.ville && d.depart && isFinite(+d.prix_pp));
  box.replaceChildren();
  if (!lignes.length) { box.append(el('p', 'petit', 'Pas encore de calendrier.')); return; }
  const villes = [...new Set(lignes.map(d => d.ville))];
  const jours = [...new Set(lignes.map(d => d.depart))].sort();
  const W = Math.max(280, box.clientWidth || 340), ch = 30, H = villes.length * ch + 24;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': `Prix le plus bas par personne pour chaque jour de départ, du ${jourLong(jours[0])} au ${jourLong(jours[jours.length - 1])}.` });
  box.append(svg);
  const lab = Math.max(...villes.map(v => largeurTexte(svg, v, 'axe'))) + 10;
  const cw = (W - lab) / jours.length;
  const prix = lignes.map(d => +d.prix_pp);
  const pmin = Math.min(...prix), pmax = Math.max(...prix);
  const opacite = p => pmax === pmin ? 1 : 1 - (p - pmin) / (pmax - pmin) * 0.86;
  const minVille = {};
  for (const d of lignes) if (!minVille[d.ville] || +d.prix_pp < +minVille[d.ville].prix_pp) minVille[d.ville] = d;
  villes.forEach((v, j) => svg.append(s('text', { class: 'axe', x: lab - 8, y: j * ch + ch / 2, dy: '0.32em', 'text-anchor': 'end' }, v)));
  const detail = d => { $('chaleur-detail').textContent = `${d.ville}, départ ${jourLong(d.depart)} : ${eur(+d.prix_pp)} par personne (meilleur séjour : ${d.jours} jours)`; };
  let choisie = null;
  for (const d of lignes) {
    const c = s('rect', {
      class: 'cellule' + (minVille[d.ville] === d ? ' min' : ''), x: lab + jours.indexOf(d.depart) * cw + 1, y: villes.indexOf(d.ville) * ch + 2,
      width: Math.max(2, cw - 2), height: ch - 4, rx: 3, 'fill-opacity': opacite(+d.prix_pp).toFixed(2), tabindex: 0, role: 'button',
      'aria-label': `${d.ville}, départ ${jourLong(d.depart)} : ${eur(+d.prix_pp)} par personne`
    });
    const choisir = () => { if (choisie) choisie.classList.remove('choisie'); c.classList.add('choisie'); choisie = c; detail(d); };
    c.addEventListener('click', choisir);
    c.addEventListener('keydown', e => { if (e.key === 'Enter') choisir(); });
    svg.append(c);
  }
  const pasEtiquette = Math.max(1, Math.ceil(44 / cw));
  jours.forEach((d, i) => {
    if (!(i === 0 || d.endsWith('-01') || i % pasEtiquette === 0)) return;
    svg.append(s('text', { class: 'axe', x: lab + i * cw + cw / 2, y: H - 6, 'text-anchor': 'middle' }, (i === 0 || d.endsWith('-01')) ? jourCourt(d) : String(+d.slice(8))));
  });
  detail(lignes.reduce((a, b) => +b.prix_pp < +a.prix_pp ? b : a));
}

// ---------- Installation et notifications ----------
const estIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installee = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushPossible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const octets = b64 => { const p = '='.repeat((4 - b64.length % 4) % 4); const brut = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(brut, c => c.charCodeAt(0)); };
const codeDe = abo => { const j = abo.toJSON(); return 'VJ1.' + btoa(JSON.stringify({ endpoint: j.endpoint, keys: j.keys })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
let enregistrement = null;

async function majNotifs() {
  const etat = $('notif-etat');
  $('notif-activer').hidden = true; $('notif-tester').hidden = true; $('notif-code-bloc').hidden = true;
  $('installer').hidden = !(estIOS && !installee());
  if (estIOS && !installee()) { etat.textContent = 'Sur iPhone, les notifications marchent seulement depuis l\'app installée : ajoute-la à l\'écran d\'accueil (voir l\'encadré en haut), puis ouvre-la depuis son icône.'; return; }
  if (!pushPossible() || !enregistrement) { etat.textContent = 'Ce navigateur ne gère pas les notifications. Sur iPhone, il faut iOS 16.4 ou plus récent et l\'app installée sur l\'écran d\'accueil.'; return; }
  if (Notification.permission === 'denied') { etat.textContent = 'Notifications refusées. Pour les autoriser : Réglages › Notifications › Vols Japon.'; return; }
  const abo = await enregistrement.pushManager.getSubscription();
  if (Notification.permission === 'granted' && abo) {
    etat.textContent = 'Notifications activées sur ce téléphone.';
    $('notif-tester').hidden = false;
    $('notif-code-bloc').hidden = false;
    $('notif-code').value = codeDe(abo);
  } else {
    etat.textContent = 'Je te préviens quand une offre passe sous ton seuil. Touche le bouton, puis « Autoriser ».';
    $('notif-activer').hidden = false;
  }
}

$('notif-activer').addEventListener('click', async () => {
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      const abo = await enregistrement.pushManager.getSubscription()
        || await enregistrement.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(CLE_PUBLIQUE) });
      if (!abo) throw new Error('aucun abonnement créé');
    }
  } catch (e) {
    $('notif-etat').textContent = 'L\'activation a échoué (' + e.message + '). Réessaie dans un instant.';
    return;
  }
  majNotifs();
});

$('notif-tester').addEventListener('click', () => {
  enregistrement.showNotification('Vols Japon', { body: 'Test réussi : les notifications marchent sur ce téléphone.', icon: 'icons/icon-192.png', tag: 'test' });
});

$('notif-copier').addEventListener('click', async () => {
  const zone = $('notif-code');
  try { await navigator.clipboard.writeText(zone.value); $('notif-copier').textContent = 'Code copié'; }
  catch { zone.focus(); zone.select(); $('notif-copier').textContent = 'Sélectionné : copie-le'; }
  setTimeout(() => { $('notif-copier').textContent = 'Copier le code'; }, 2500);
});

$('actualiser').addEventListener('click', charger);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernierChargement > 5 * 60e3) charger(); });
let attente;
window.addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(() => { if (donnees) { afficherGraphe(); afficherChaleur(); } }, 150); });

(async () => {
  if ('serviceWorker' in navigator) {
    try { enregistrement = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; } catch { enregistrement = null; }
  }
  majNotifs();
})();
charger();
