// Vols Japon : reglages communs aux 7 designs (design choisi, mode clair/sombre, notifications).
// Charge dans le <head> de chaque design, apres les balises meta : applique le mode avant l'affichage.
(function () {
  'use strict';
  var D = document.documentElement;
  var DESIGNS = [
    ['1', 'Façon Apple, récap en haut', '#34c759', '#f2f2f7'],
    ['2', 'Japon discret, le sceau', '#bc002d', '#f4f1ea'],
    ['3', 'Tableau des départs', '#ffc53d', '#1c1c1e'],
    ['4', 'Façon Apple, teinte indigo', '#3a5ccc', '#0d1b12'],
    ['5', 'Tableau des départs animé', '#ffb43d', '#f3efe6'],
    ['6', 'Japon discret, papier et encre', '#bc002d', '#faf8f3'],
    ['7', 'Façon Apple, données', '#0a84ff', '#000000']
  ];
  var MODES = [['auto', 'Auto'], ['clair', 'Clair'], ['sombre', 'Sombre']];
  var CLE_PUBLIQUE = 'BE2NpELyVds7HqaXQ5tTMBwdVq1urGdWSqbkhZNvWXuZQBpw459d-nWrmZFvEz99rX_AFGsrJSxAJkWOnu4krRQ';

  function lire(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navigation privee */ } }

  var num = (location.pathname.match(/\/designs\/([1-7])\//) || [])[1] || '1';
  ecrire('vj-design', num);
  var mode = lire('vj-mode', 'auto');
  var sombreSysteme = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : { matches: false };

  // ---------- Mode clair / sombre ----------
  function metas() {
    var tc = Array.prototype.slice.call(document.querySelectorAll('meta[name="theme-color"]'));
    tc.forEach(function (m) {
      if (m.dataset.vjMedia === undefined) { m.dataset.vjMedia = m.getAttribute('media') || ''; m.dataset.vjCouleur = m.content; }
    });
    var cible = null;
    tc.forEach(function (m) { if ((mode === 'sombre' && /dark/.test(m.dataset.vjMedia)) || (mode === 'clair' && /light/.test(m.dataset.vjMedia))) cible = m.dataset.vjCouleur; });
    tc.forEach(function (m) {
      if (mode === 'auto' || !cible) { if (m.dataset.vjMedia) m.setAttribute('media', m.dataset.vjMedia); m.content = m.dataset.vjCouleur; }
      else { m.removeAttribute('media'); m.content = cible; }
    });
    var cs = document.querySelector('meta[name="color-scheme"]');
    if (cs) cs.content = mode === 'auto' ? 'light dark' : (mode === 'sombre' ? 'dark' : 'light');
  }
  function appliquerMode(m) {
    mode = m === 'clair' || m === 'sombre' ? m : 'auto';
    if (mode === 'auto') D.removeAttribute('data-mode'); else D.setAttribute('data-mode', mode);
    metas();
    if (feuille) feuille.classList.toggle('vj-sombre', estSombre());
    window.dispatchEvent(new Event('resize')); // les graphiques se redessinent avec les bonnes couleurs
  }
  function estSombre() { return mode === 'sombre' || (mode === 'auto' && sombreSysteme.matches); }
  appliquerMode(mode);

  // ---------- Feuille Reglages ----------
  var feuille = null, voile = null, dernierFocus = null;
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var ROUAGE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var PARTAGE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>';
  var LISTE = ['Billets achetés pour les 3', 'Formalités d\'entrée vérifiées (diplomatie.gouv.fr)', 'Passeports valides pour tout le séjour', 'Logements réservés', 'Assurance voyage (santé à l\'étranger)', 'Visit Japan Web rempli (arrivée et douane)', 'eSIM ou carte SIM japonaise', 'Pass de train ou carte Suica / ICOCA', 'Carte bancaire sans frais à l\'étranger et quelques yens', 'Adaptateur de prise (type A)'];
  var COCHE ='<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function construire() {
    voile = el('div', 'vj-voile'); voile.hidden = true;
    feuille = el('section', 'vj-feuille'); feuille.hidden = true;
    feuille.setAttribute('role', 'dialog'); feuille.setAttribute('aria-modal', 'true'); feuille.setAttribute('aria-labelledby', 'vj-titre');
    var tete = el('div', 'vj-tete');
    var ok = el('button', 'vj-ok', 'OK'); ok.type = 'button'; ok.addEventListener('click', fermer);
    tete.append(el('span', 'vj-poignee'), el('h2', null, 'Réglages'), ok);
    tete.querySelector('h2').id = 'vj-titre';
    var corps = el('div', 'vj-corps');

    corps.append(el('h3', null, 'Design'));
    var liste = el('ul', 'vj-groupe');
    DESIGNS.forEach(function (d) {
      var li = el('li'), b = el('button', 'vj-ligne'); b.type = 'button';
      var pastille = el('span', 'vj-pastille'); pastille.style.background = 'linear-gradient(135deg,' + d[3] + ' 50%,' + d[2] + ' 50%)';
      var txt = el('span', 'vj-nom', d[1]);
      var coche = el('span', 'vj-coche'); if (d[0] === num) { coche.innerHTML = COCHE; b.setAttribute('aria-current', 'true'); }
      b.append(pastille, el('span', 'vj-num', d[0]), txt, coche);
      b.setAttribute('aria-label', 'Design ' + d[0] + ' : ' + d[1] + (d[0] === num ? ' (actuel)' : ''));
      b.addEventListener('click', function () { if (d[0] === num) { fermer(); return; } ecrire('vj-design', d[0]); location.href = '../' + d[0] + '/'; });
      li.append(b); liste.append(li);
    });
    corps.append(liste);

    corps.append(el('h3', null, 'Apparence'));
    var seg = el('div', 'vj-seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Apparence');
    MODES.forEach(function (m) {
      var b = el('button', null, m[1]); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.mode = m[0];
      b.addEventListener('click', function () {
        ecrire('vj-mode', m[0]); appliquerMode(m[0]);
        seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', String(x.dataset.mode === mode)); });
      });
      b.setAttribute('aria-checked', String(m[0] === mode));
      seg.append(b);
    });
    corps.append(seg, el('p', 'vj-aide', 'Auto suit le réglage de l\'iPhone. Ton choix reste sur ce téléphone.'));

    corps.append(el('h3', null, 'Notifications'));
    var g = el('div', 'vj-groupe vj-notifs');
    var etat = el('p', 'vj-etat', 'Je te préviens quand une offre passe sous ton seuil.'); etat.id = 'vj-notif-etat'; etat.setAttribute('role', 'status');
    var actions = el('div', 'vj-actions');
    var activer = el('button', 'vj-btn', 'Activer les notifications'); activer.type = 'button'; activer.hidden = true;
    var tester = el('button', 'vj-btn vj-btn-clair', 'Tester sur ce téléphone'); tester.type = 'button'; tester.hidden = true;
    actions.append(activer, tester);
    var blocCode = el('div', 'vj-code-bloc'); blocCode.hidden = true;
    var code = el('textarea', 'vj-code'); code.readOnly = true; code.rows = 3; code.setAttribute('aria-label', 'Code de cet appareil');
    var copier = el('button', 'vj-btn vj-btn-clair', 'Copier le code'); copier.type = 'button';
    blocCode.append(el('p', 'vj-aide', 'Code de cet appareil, à envoyer une seule fois à Claude pour recevoir les alertes :'), code, copier);
    g.append(etat, actions, blocCode);
    corps.append(g);

    corps.append(el('h3', null, 'Préparer le voyage'));
    var faits = JSON.parse(lire('vj-checklist', '[]'));
    var cl = el('ul', 'vj-groupe vj-liste');
    LISTE.forEach(function (t) {
      var li = el('li'), lab = el('label', 'vj-case'), c = el('input'); c.type = 'checkbox'; c.checked = faits.indexOf(t) >= 0;
      c.addEventListener('change', function () { faits = faits.filter(function (x) { return x !== t; }); if (c.checked) faits.push(t); ecrire('vj-checklist', JSON.stringify(faits)); });
      lab.append(c, el('span', null, t)); li.append(lab); cl.append(li);
    });
    corps.append(cl, el('p', 'vj-aide', 'Coché sur ce téléphone seulement.'));

    feuille.append(tete, corps);
    document.body.append(voile, feuille);
    voile.addEventListener('click', fermer);
    feuille.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });
    brancherGlisser(tete, null); brancherGlisser(corps, corps);

    activer.addEventListener('click', activerPush);
    tester.addEventListener('click', testerPush);
    copier.addEventListener('click', function () { copierCode(copier, code); });
    feuille.vj = { etat: etat, activer: activer, tester: tester, blocCode: blocCode, code: code };
  }

  function ouvrir() {
    if (!feuille) construire();
    feuille.classList.toggle('vj-sombre', estSombre());
    dernierFocus = document.activeElement;
    clearTimeout(minuteurFermer);
    voile.hidden = false; feuille.hidden = false;
    void feuille.offsetHeight; // le navigateur pose la position de depart : le glissement part toujours d'en bas
    voile.classList.add('vj-ouvert'); feuille.classList.add('vj-ouvert');
    document.body.classList.add('vj-bloque');
    majNotifs();
    feuille.querySelector('.vj-ok').focus({ preventScroll: true });
  }
  var minuteurFermer = null;
  function fermer() {
    if (!feuille || feuille.hidden || !feuille.classList.contains('vj-ouvert')) return;
    feuille.style.transform = ''; feuille.style.transition = ''; voile.style.opacity = '';
    voile.classList.remove('vj-ouvert'); feuille.classList.remove('vj-ouvert');
    document.body.classList.remove('vj-bloque');
    var lent = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    minuteurFermer = setTimeout(function () { voile.hidden = true; feuille.hidden = true; }, lent ? 340 : 0);
    if (dernierFocus && dernierFocus.focus) dernierFocus.focus({ preventScroll: true });
  }
  // tirer la feuille vers le bas (par sa poignee/son titre, ou depuis le haut de la liste) pour la fermer, comme sur iPhone
  function brancherGlisser(zone, corps) {
    var y0 = null, dy = 0, t0 = 0;
    zone.addEventListener('touchstart', function (e) {
      if (e.target.closest('button') && zone.classList.contains('vj-tete')) return;
      if (corps && corps.scrollTop > 0) return;
      y0 = e.touches[0].clientY; dy = 0; t0 = Date.now();
    }, { passive: true });
    zone.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0) { feuille.style.transform = ''; feuille.style.transition = ''; return; }
      if (e.cancelable) e.preventDefault();
      feuille.style.transition = 'none';
      feuille.style.transform = 'translateY(' + dy + 'px)';
      voile.style.opacity = String(Math.max(0, 1 - dy / feuille.offsetHeight));
    }, { passive: false });
    zone.addEventListener('touchend', function () {
      if (y0 === null) return;
      var rapide = dy > 30 && dy / Math.max(1, Date.now() - t0) > 0.5;
      y0 = null;
      if (dy > feuille.offsetHeight * 0.25 || rapide) fermer();
      else { feuille.style.transition = ''; feuille.style.transform = ''; voile.style.opacity = ''; }
    });
  }
  window.vjOuvrirReglages = ouvrir;

  // ---------- Notifications (Web Push) ----------
  var enregistrement = null;
  var estIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var installee = function () { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };
  var pushPossible = function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
  function octets(b64) { var p = '='.repeat((4 - b64.length % 4) % 4), brut = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(brut, function (c) { return c.charCodeAt(0); }); }
  function codeDe(abo) { var j = abo.toJSON(); return 'VJ1.' + btoa(JSON.stringify({ endpoint: j.endpoint, keys: j.keys })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  function activerPush() {
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') return null;
      return enregistrement.pushManager.getSubscription().then(function (abo) {
        return abo || enregistrement.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(CLE_PUBLIQUE) });
      });
    }).then(majNotifs, function (e) { afficherEtat('L\'activation a échoué (' + e.message + '). Réessaie dans un instant.'); });
  }
  function testerPush() {
    enregistrement.showNotification('Vols Japon', { body: 'Test réussi : les notifications marchent sur ce téléphone.', icon: '../../icons/icon-192.png', tag: 'test' });
  }
  function copierCode(btn, champ) {
    var texte = champ.value !== undefined ? champ.value : champ.textContent, avant = btn.textContent;
    var fait = function (t) { btn.textContent = t; setTimeout(function () { btn.textContent = avant; }, 2500); };
    var choisir = function () { if (champ.select) champ.select(); else getSelection().selectAllChildren(champ); fait('Sélectionné : copie-le'); };
    if (navigator.clipboard) navigator.clipboard.writeText(texte).then(function () { fait('Code copié'); }, choisir); else choisir();
  }
  var actif = false;
  var dernier = null; // dernier etat connu, reaffiche tout de suite quand un panneau s'ouvre (pas de texte qui saute)
  function afficherEtat(t) {
    dernier = dernier || {}; dernier.texte = t;
    if (feuille) feuille.vj.etat.textContent = t;
    var e = document.getElementById('notif-etat'); if (e) e.textContent = t;
    var n = document.getElementById('notif-note'); if (n) n.hidden = true;
  }
  // le panneau Notifications du design (cloche) montre le vrai etat, comme les reglages
  function majPanneau(abo, impossible) {
    actif = !!abo;
    dernier = { texte: dernier && dernier.texte, abo: abo, impossible: impossible };
    var a = document.getElementById('notif-activer'), c = document.getElementById('notif-code'), cp = document.getElementById('notif-copier');
    if (a) { a.hidden = !!impossible; (a.querySelector('span') || a).textContent = actif ? 'Tester sur ce téléphone' : 'Activer les notifications'; }
    if (c && abo) { if (c.value !== undefined) c.value = codeDe(abo); else c.textContent = codeDe(abo); }
    if (cp) cp.disabled = !abo;
  }

  function majNotifs() {
    var v = feuille ? feuille.vj : { etat: {}, activer: {}, tester: {}, blocCode: {}, code: {} };
    v.activer.hidden = true; v.tester.hidden = true; v.blocCode.hidden = true;
    var etatDe = function (t) { afficherEtat(t); majPanneau(null, true); };
    if (estIOS && !installee()) { etatDe('Sur iPhone, les notifications marchent seulement depuis l\'app installée : dans Safari, touche Partager, puis « Sur l\'écran d\'accueil », et ouvre l\'app depuis son icône.'); return; }
    if (!pushPossible() || !enregistrement) { etatDe('Ce navigateur ne gère pas les notifications. Sur iPhone, il faut iOS 16.4 ou plus récent et l\'app installée sur l\'écran d\'accueil.'); return; }
    if (Notification.permission === 'denied') { etatDe('Notifications refusées. Pour les autoriser : Réglages de l\'iPhone › Notifications › Vols Japon.'); return; }
    enregistrement.pushManager.getSubscription().then(function (abo) {
      if (Notification.permission === 'granted' && abo) {
        afficherEtat('Notifications activées sur ce téléphone.'); majPanneau(abo);
        v.tester.hidden = false; v.blocCode.hidden = false; v.code.value = codeDe(abo);
      } else {
        afficherEtat('Je te préviens quand une offre passe sous ton seuil. Touche le bouton, puis « Autoriser ».'); majPanneau(null);
        v.activer.hidden = false;
      }
    });
  }

  // ---------- Partager la meilleure offre (feuille de partage de l'iPhone) ----------
  function partager() {
    fetch('../../data.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      var o = d.offres && d.offres[0];
      if (!o) return;
      var texte = 'Vols Japon : ' + o.trajet + ', ' + o.dates + ' (' + o.jours + ' jours), ' + o.prix_pp + ' € par personne valise comprise, ' + o.compagnie + ', ' + o.escales + '.';
      if (navigator.share) navigator.share({ title: 'Vols Japon', text: texte, url: o.lien }).catch(function () { /* partage annule */ });
      else if (navigator.clipboard) navigator.clipboard.writeText(texte + ' ' + o.lien).then(function () { alert('Offre copiée : colle-la dans ta conversation.'); });
    });
  }

  // ---------- Branchement dans le design ----------
  function brancher() {
    // bouton rouage a cote du bouton Actualiser du design (meme style)
    var r = document.getElementById('actualiser');
    var b = el('button', r ? r.className + ' vj-rouage' : 'vj-rouage vj-rouage-seul'); b.type = 'button';
    b.setAttribute('aria-label', 'Réglages'); b.innerHTML = ROUAGE;
    var svgR = r && r.querySelector('svg');
    if (svgR) { var s = b.querySelector('svg'); s.setAttribute('width', svgR.getAttribute('width') || 22); s.setAttribute('height', svgR.getAttribute('height') || 22); }
    b.addEventListener('click', ouvrir);
    if (r) r.insertAdjacentElement('afterend', b); else document.body.append(b);

    // actualisation : le contenu s'estompe pendant le chargement puis revient en fondu (le design garde sa propre facon de charger)
    var main = document.querySelector('main');
    if (r && main) {
      var occupe = function () { return r.disabled || r.getAttribute('aria-busy') === 'true' || /\b(en-cours|tourne)\b/.test(r.className); };
      var debut = 0;
      var finir = function () {
        if (!main.classList.contains('vj-charge')) return;
        var reste = 260 - (Date.now() - debut); // le fondu dure au moins le temps d'etre vu
        if (reste > 0) { setTimeout(finir, reste); return; }
        main.classList.remove('vj-charge'); main.classList.add('vj-revele');
        setTimeout(function () { main.classList.remove('vj-revele'); }, 500);
      };
      new MutationObserver(function () { if (!occupe()) finir(); }).observe(r, { attributes: true });
      r.addEventListener('click', function () {
        debut = Date.now(); main.classList.remove('vj-revele'); main.classList.add('vj-charge');
        setTimeout(function () { if (!occupe()) finir(); }, 350); // chargement tres rapide : on revele quand meme
      });
    }

    // les boutons du panneau Notifications du design font les vraies actions (le design n'avait que des faux boutons)
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('#notif-activer, #notif-copier, #notif-code');
      if (!t) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (!enregistrement) return;
      if (t.id === 'notif-activer') { if (actif) testerPush(); else activerPush(); }
      else if (actif) copierCode(document.getElementById('notif-copier') || {}, document.getElementById('notif-code'));
    }, true);
    // certains designs recreent leur panneau a chaque ouverture : on le remet a jour quand il apparait
    new MutationObserver(function () {
      var e = document.getElementById('notif-etat');
      if (e && !e.dataset.vj) {
        e.dataset.vj = '1';
        if (dernier && dernier.texte) { var d = dernier; afficherEtat(d.texte); majPanneau(d.abo, d.impossible); }
        majNotifs();
      }
      // bouton Partager a cote du premier « Voir l'offre » (la meilleure offre), au style du bouton voisin
      var v = Array.prototype.find.call(document.querySelectorAll('a'), function (a) { return /^\s*Voir l.offre/.test(a.textContent) && !a.closest('.vj-feuille'); });
      if (v && !v.parentNode.parentNode.querySelector('.vj-partager')) {
        var voisin = v.nextElementSibling || v;
        // boutons deja empiles : Partager s'ajoute a la pile ; boutons cote a cote : sur sa propre ligne en dessous
        var empiles = voisin !== v && voisin.offsetTop > v.offsetTop + 5;
        var p = el('button', voisin.className + ' vj-partager' + (empiles ? ' vj-dans-pile' : '')); p.type = 'button';
        p.innerHTML = PARTAGE; p.append(' Partager'); p.setAttribute('aria-label', 'Partager la meilleure offre');
        p.addEventListener('click', partager);
        if (empiles) v.parentNode.append(p); else v.parentNode.insertAdjacentElement('afterend', p);
      }
    }).observe(document.body, { childList: true, subtree: true });
    if (!('serviceWorker' in navigator)) majNotifs();
    Array.prototype.forEach.call(document.querySelectorAll('*'), function (n) {
      var re = /Version d.essai/;
      if (!re.test(n.textContent) || n.closest('.vj-feuille') || /^(HTML|BODY|SCRIPT|STYLE)$/.test(n.tagName)) return;
      if (Array.prototype.some.call(n.children, function (c) { return re.test(c.textContent); })) return; // garde l'element le plus profond
      var cible = n.tagName === 'A' ? n : (n.querySelector('a') || n);
      if (n.querySelector('a') && n.tagName !== 'A') { n.textContent = ''; n.append(cible); }
      cible.textContent = 'Design ' + num + ' · changer de design';
      if (cible.tagName === 'A') cible.setAttribute('href', '#reglages');
      else { cible.setAttribute('role', 'button'); cible.tabIndex = 0; }
      cible.addEventListener('click', function (e) { e.preventDefault(); ouvrir(); });
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('../../sw.js', { scope: '../../' })
        .then(function () { return navigator.serviceWorker.ready; })
        .then(function (reg) { enregistrement = reg; majNotifs(); }, function () { enregistrement = null; majNotifs(); });
    }
    if (location.hash === '#reglages') ouvrir();
    surveillerPrix();
  }

  // ---------- Actualisation automatique ----------
  // Les designs ne rechargent qu'apres 5 min d'absence. Ici on relit data.json (petit fichier) au retour dans l'app,
  // au retour du reseau et toutes les minutes quand l'app est ouverte ; l'affichage n'est recharge que si les prix ont change.
  function surveillerPrix() {
    var r = document.getElementById('actualiser');
    if (!r) return;
    var connu = null, dernierCheck = 0;
    var majDe = function (d) { return (d && d.releve && d.releve[0] && d.releve[0].maj) || null; };
    var occupe = function () { return r.disabled || r.getAttribute('aria-busy') === 'true' || /\b(en-cours|tourne)\b/.test(r.className); };
    var verifier = function () {
      if (document.hidden || Date.now() - dernierCheck < 15000) return;
      dernierCheck = Date.now();
      fetch('../../data.json?v=' + Date.now(), { cache: 'no-store' }).then(function (rep) { return rep.json(); }).then(function (d) {
        var m = majDe(d);
        if (connu && m && m !== connu && !occupe()) r.click();
        if (m) connu = m;
      }).catch(function () { /* hors connexion : on reessaiera */ });
    };
    verifier();
    setInterval(verifier, 60000);
    document.addEventListener('visibilitychange', verifier);
    window.addEventListener('pageshow', verifier);
    window.addEventListener('online', verifier);
    window.addEventListener('focus', verifier);
  }
  if (sombreSysteme.addEventListener) sombreSysteme.addEventListener('change', function () { if (mode === 'auto') appliquerMode('auto'); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', brancher); else brancher();
})();
