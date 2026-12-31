// ============================================================
// Tutoriel nouveau visiteur
// Premier passage (aucune trace locale) : affiché automatiquement.
// « Passer le tuto », fermeture ou fin : marqué vu, plus jamais
// affiché tout seul. Relançable via Aide → « Revoir le tutoriel ».
// ============================================================
(function () {
  var KEY = 'plicall_tuto_vu';
  // Traces d'une visite antérieure au tuto : ces visiteurs ne sont
  // pas nouveaux, on ne leur impose pas le tutoriel.
  var PRIOR_KEYS = ['pliPseudo', 'pliLang'];

  var STEPS = [
    {
      title: 'Bienvenue sur Pli Call 👋',
      text: 'D’abord, écris ton pseudo. Tu peux aussi donner un nom à ton appel, par exemple « Soirée jeux » : il s’affichera en haut de l’appel.',
      targets: ['#name', '#callName']
    },
    {
      title: 'Micro et caméra, à toi de choisir',
      text: 'Coche « Rejoindre micro coupé » et/ou « Rejoindre sans caméra » si tu veux entrer en douceur. Même en refusant les permissions du navigateur, tu entres quand même : tu pourras écouter, utiliser le chat, puis activer le micro ou la caméra dans l’appel.',
      targets: ['.join-toggles']
    },
    {
      title: 'Créer un appel',
      text: 'Clique sur « Créer une réunion » : tu entres directement dans l’appel, pas d’étape en plus. Ensuite, bouton « Inviter » dans l’appel pour copier le lien et l’envoyer à tes invités.',
      targets: ['#btnCreate']
    },
    {
      title: 'Rejoindre un appel',
      text: 'On t’a donné un code ? Écris-le ici (6 caractères, lettres et chiffres), puis clique sur « Rejoindre une réunion ». Si tu as reçu un lien d’invitation, ouvre-le directement : le code sera déjà rempli.',
      targets: ['#code', '#btnJoin']
    },
    {
      title: 'Dans l’appel',
      text: 'En bas de l’écran, tout est regroupé : Micro et Caméra pour t’activer ou te couper, Partage pour partager ton écran (ta caméra reste visible), Réaction et Main pour réagir sans couper la parole, Chat pour écrire, Participants pour voir qui est là, Inviter pour copier le lien, Plus (⋯) pour le reste, et Quitter (en rouge) pour sortir. Les petites flèches ⌄ à côté de Micro et Caméra servent à choisir ton micro, ton haut-parleur ou ta caméra. C’est tout, bon appel !',
      targets: []
    }
  ];

  var overlay, card, stepEl, titleEl, textEl, dotsEl, prevBtn, nextBtn, skipBtn;
  var index = 0, open = false, lastFocus = null;

  function storageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function markSeen() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }

  function clearHighlight() {
    document.querySelectorAll('.tuto-highlight').forEach(function (el) {
      el.classList.remove('tuto-highlight');
    });
  }

  function render() {
    var step = STEPS[index];
    stepEl.textContent = 'Étape ' + (index + 1) + ' sur ' + STEPS.length;
    titleEl.textContent = step.title;
    textEl.textContent = step.text;
    prevBtn.disabled = index === 0;
    nextBtn.textContent = index === STEPS.length - 1 ? 'C’est parti !' : 'Suivant';
    dotsEl.innerHTML = '';
    STEPS.forEach(function (_, i) {
      var d = document.createElement('span');
      d.className = 'tuto-dot' + (i === index ? ' active' : '');
      dotsEl.appendChild(d);
    });
    clearHighlight();
    var first = null;
    step.targets.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) { el.classList.add('tuto-highlight'); if (!first) first = el; }
    });
    if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function start() {
    if (open) return;
    open = true;
    index = 0;
    lastFocus = document.activeElement;
    overlay.classList.remove('hidden');
    document.body.classList.add('tuto-open');
    render();
    nextBtn.focus();
  }

  function finish() {
    if (!open) return;
    open = false;
    markSeen();
    clearHighlight();
    overlay.classList.add('hidden');
    document.body.classList.remove('tuto-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function build() {
    overlay = document.createElement('div');
    overlay.id = 'tutoOverlay';
    overlay.className = 'tuto-overlay hidden';
    overlay.innerHTML =
      '<div class="tuto-card" role="dialog" aria-modal="true" aria-labelledby="tutoTitle" aria-describedby="tutoText">' +
        '<div class="tuto-head"><span class="tuto-step" id="tutoStep"></span>' +
        '<button type="button" class="tuto-close" id="tutoClose" aria-label="Fermer le tutoriel">✕</button></div>' +
        '<h2 id="tutoTitle"></h2>' +
        '<p id="tutoText" aria-live="polite"></p>' +
        '<div class="tuto-dots" id="tutoDots" aria-hidden="true"></div>' +
        '<div class="tuto-actions">' +
          '<button type="button" class="tuto-skip" id="tutoSkip">Passer le tuto</button>' +
          '<span class="tuto-nav">' +
            '<button type="button" id="tutoPrev">Précédent</button>' +
            '<button type="button" class="primary" id="tutoNext">Suivant</button>' +
          '</span>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    card = overlay.querySelector('.tuto-card');
    stepEl = overlay.querySelector('#tutoStep');
    titleEl = overlay.querySelector('#tutoTitle');
    textEl = overlay.querySelector('#tutoText');
    dotsEl = overlay.querySelector('#tutoDots');
    prevBtn = overlay.querySelector('#tutoPrev');
    nextBtn = overlay.querySelector('#tutoNext');
    skipBtn = overlay.querySelector('#tutoSkip');

    skipBtn.addEventListener('click', finish);
    overlay.querySelector('#tutoClose').addEventListener('click', finish);
    prevBtn.addEventListener('click', function () { if (index > 0) { index--; render(); } });
    nextBtn.addEventListener('click', function () {
      if (index < STEPS.length - 1) { index++; render(); } else { finish(); }
    });
    // Clic sur le fond assombri = passer
    overlay.addEventListener('click', function (e) { if (e.target === overlay) finish(); });
    document.addEventListener('keydown', function (e) {
      if (!open) return;
      if (e.key === 'Escape') { finish(); return; }
      if (e.key === 'ArrowRight' && index < STEPS.length - 1) { index++; render(); }
      if (e.key === 'ArrowLeft' && index > 0) { index--; render(); }
      if (e.key === 'Tab') {
        var focusables = Array.prototype.filter.call(
          card.querySelectorAll('button:not(:disabled)'),
          function (b) { return b.offsetParent !== null; }
        );
        if (!focusables.length) return;
        var first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // Relance manuelle : Aide → « Revoir le tutoriel »
    document.querySelectorAll('[data-tuto-relaunch]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var menu = btn.closest('.support-menu');
        if (menu) menu.hidden = true;
        start();
      });
    });
  }

  window.startTuto = start;

  document.addEventListener('DOMContentLoaded', function () {
    build();
    if (storageGet(KEY)) return; // déjà vu
    // Lien d'invitation : le pop-up pseudo d'abord, jamais le tuto par-dessus.
    if (/[?&](room|code)=/.test(location.search)) return;
    var returning = PRIOR_KEYS.some(function (k) { return storageGet(k); });
    if (returning) { markSeen(); return; } // visiteur déjà venu avant le tuto
    // Nouveau visiteur : petit délai pour laisser la page (et le champ
    // nom d'appel injecté par extras.js) se mettre en place.
    setTimeout(start, 600);
  });
})();
