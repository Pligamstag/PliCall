// ============================================================
// Pli Call — taille des tuiles (chargé EN DERNIER, après presence.js)
//
// Demande de Samy : régler la taille des tuiles pour bien se voir.
// 1. Cliquer/taper une tuile (distante ou locale) l'épingle en
//    grande tuile principale, les autres passent en bande réduite.
//    Reclic, bouton 📌 ou bouton « Retour à la grille » = grille
//    équilibrée. Partage d'écran prioritaire : l'écran partagé
//    prend la grande tuile automatiquement.
// 2. Taille de l'aperçu local : petit / moyen / grand, persistante,
//    en appel à deux (coin), en grille et en bande.
// 3. Disposition grille / grande tuile + bande mémorisée.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;
  const pref = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  };

  const SIZES = ['small', 'medium', 'large'];
  const SIZE_LABEL = () => ({
    small: L('petit', 'small'), medium: L('moyen', 'medium'), large: L('grand', 'large')
  });
  let selfSizeName = SIZES.includes(pref.get('pliSelfTileSize'))
    ? pref.get('pliSelfTileSize') : 'medium';
  let layoutMode = pref.get('pliTileLayout') === 'spotlight' ? 'spotlight' : 'grid';
  let pinnedId = null;          // 'self' | peerId | '__screen' (auto)
  let manualPinId = null;       // épinglage choisi par l'utilisateur
  let screenAuto = false;       // grande tuile imposée par un partage d'écran
  let suppressedScreenKey = null;
  let downPos = null;

  const stage = () => $('stage');
  const tiles = () => {
    const s = stage(); if (!s) return [];
    return [...s.querySelectorAll(':scope > .tile')].filter(t =>
      t.id !== 'remoteTile' && !t.classList.contains('gone'));
  };
  const tileId = (t) => t.id === 'selfTile' ? 'self'
    : t.id === 'selfScreenTile' ? '__screen' : (t.dataset.peer || null);
  const tileById = (id) => tiles().find(t => tileId(t) === id) || null;
  const tileName = (t) => {
    const lbl = t.querySelector('.label');
    return (lbl && lbl.textContent.trim()) || L('Participant', 'Participant');
  };

  /* ----------------------------------------------------------
     1. TAILLE DE L'APERÇU LOCAL (petit / moyen / grand)
     ---------------------------------------------------------- */
  function applySelfSize() {
    const s = stage(), self = $('selfTile');
    if (s) {
      SIZES.forEach(n => s.classList.toggle('self-size-' + n, n === selfSizeName));
      s.dataset.selfSize = selfSizeName;
    }
    if (self) {
      self.dataset.selfSize = selfSizeName;
      // Compatibilité avec l'ancien cycle d'extras.js (0 petit, 1 moyen, 2 grand)
      self.classList.remove('size-0', 'size-2');
      if (selfSizeName === 'small') self.classList.add('size-0');
      if (selfSizeName === 'large') self.classList.add('size-2');
      if (typeof selfSize !== 'undefined') selfSize = SIZES.indexOf(selfSizeName);
      // Aperçu déplacé à la main : rester dans l'écran après redimensionnement
      if (self.classList.contains('moved') && s) {
        requestAnimationFrame(() => {
          const r = s.getBoundingClientRect();
          const left = Math.max(0, Math.min(parseFloat(self.style.left) || 0, r.width - self.offsetWidth));
          const top = Math.max(0, Math.min(parseFloat(self.style.top) || 0, r.height - self.offsetHeight));
          self.style.left = left + 'px'; self.style.top = top + 'px';
        });
      }
    }
    refreshMenuLabels();
  }
  window.setSelfTileSize = function (name, silent) {
    if (!SIZES.includes(name)) return;
    selfSizeName = name;
    pref.set('pliSelfTileSize', name);
    applySelfSize();
    if (!silent && typeof toast === 'function')
      toast(L('Taille de mon aperçu : ', 'My preview size: ') + SIZE_LABEL()[name] + '.');
  };
  window.cycleSelfTileSize = function () {
    const next = SIZES[(SIZES.indexOf(selfSizeName) + 1) % SIZES.length];
    window.setSelfTileSize(next);
  };
  // Le bouton taille déjà présent sur l'aperçu (extras.js) devient
  // persistant et efficace avec la nouvelle interface.
  if (typeof cycleSelfSize === 'function') {
    cycleSelfSize = function () { window.cycleSelfTileSize(); };
  }

  /* ----------------------------------------------------------
     2. ÉPINGLAGE / GRANDE TUILE + BANDE
     ---------------------------------------------------------- */
  function setLayoutMode(mode) {
    layoutMode = mode;
    pref.set('pliTileLayout', mode);
  }
  function pinTile(id, opts) {
    opts = opts || {};
    if (!id || !tileById(id)) return false;
    if (tiles().length < 2 && id !== '__screen') {
      if (!opts.silent && typeof toast === 'function')
        toast(L('Il faut au moins deux tuiles pour en épingler une en grand.',
                'You need at least two tiles to pin one large.'));
      return false;
    }
    manualPinId = id;
    setLayoutMode('spotlight');
    sync();
    return true;
  }
  function unpinToGrid(opts) {
    opts = opts || {};
    if (screenAuto && !opts.force) {
      if (typeof toast === 'function')
        toast(L('Partage d’écran prioritaire : il reste en grand jusqu’à la fin du partage.',
                'Screen sharing takes priority: it stays large until sharing ends.'));
      return false;
    }
    manualPinId = null;
    setLayoutMode('grid');
    sync();
    return true;
  }
  function togglePin(id) {
    if (screenAuto) { unpinToGrid(); return; }
    if (manualPinId === id) unpinToGrid();
    else pinTile(id);
  }
  window.pinTileLarge = pinTile;
  window.unpinTileToGrid = unpinToGrid;
  window.toggleTileLayout = function () {
    if (layoutMode === 'spotlight' && (manualPinId || screenAuto)) { unpinToGrid(); return; }
    const firstRemote = tiles().find(t => tileId(t) !== 'self' && tileId(t) !== '__screen');
    if (firstRemote) pinTile(tileId(firstRemote));
    else if (typeof toast === 'function')
      toast(L('La grande tuile + bande s’active dès qu’un participant rejoint.',
              'Large tile + strip activates as soon as a participant joins.'));
  };

  // Partage d'écran prioritaire : écran local partagé, ou piste
  // distante détectée comme un écran (displaySurface quand le
  // navigateur le transmet).
  function detectScreenTile() {
    const local = tileById('__screen');
    if (local && typeof isScreenSharing !== 'undefined' && isScreenSharing)
      return { id: '__screen', key: 'local-screen' };
    for (const t of tiles()) {
      const id = tileId(t);
      if (!id || id === 'self' || id === '__screen') continue;
      const v = t.querySelector('video');
      const track = v && v.srcObject && v.srcObject.getVideoTracks
        ? v.srcObject.getVideoTracks()[0] : null;
      const settings = track && track.getSettings ? track.getSettings() : null;
      if (settings && settings.displaySurface)
        return { id, key: id + ':' + (track.id || '') };
    }
    return null;
  }

  function decorateTile(t) {
    const id = tileId(t);
    if (!id) return;
    if (!t.querySelector(':scope > .tile-pin-btn')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile-pin-btn';
      b.innerHTML = '<span aria-hidden="true">📌</span><span class="tile-pin-txt"></span>';
      b.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        togglePin(id);
      });
      t.appendChild(b);
    }
    if (!t.dataset.pinDecorated) {
      t.dataset.pinDecorated = '1';
      t.tabIndex = 0;
      t.setAttribute('role', 'group');
    }
    const pinned = pinnedId === id;
    const btn = t.querySelector(':scope > .tile-pin-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(pinned));
      btn.setAttribute('aria-label', pinned
        ? L('Désépingler ', 'Unpin ') + tileName(t) + L(' et revenir à la grille', ' and return to grid')
        : L('Épingler ', 'Pin ') + tileName(t) + L(' en grand', ' large'));
      btn.title = btn.getAttribute('aria-label');
      const txt = btn.querySelector('.tile-pin-txt');
      if (txt) txt.textContent = pinned ? L(' Épinglé', ' Pinned') : '';
      btn.classList.toggle('active', pinned);
    }
    t.setAttribute('aria-label', tileName(t) + (pinned
      ? L(' — grande tuile épinglée. Entrée pour revenir à la grille.',
          ' — pinned large tile. Press Enter to return to grid.')
      : L(' — Entrée pour épingler en grand.', ' — Press Enter to pin large.')));
  }

  function ensureReturnButton() {
    let b = $('tileLayoutReturn');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'tileLayoutReturn';
      b.className = 'tile-layout-return hidden';
      b.textContent = L('⊞ Retour à la grille', '⊞ Back to grid');
      b.setAttribute('aria-label', L('Retour à la grille équilibrée', 'Back to balanced grid'));
      b.addEventListener('click', () => unpinToGrid());
      const call = $('call');
      if (call) call.appendChild(b);
    }
    return b;
  }

  function sync() {
    const s = stage(); if (!s) return;
    const list = tiles();

    // Épinglage devenu invalide (participant parti, banni, signal perdu)
    if (manualPinId && !tileById(manualPinId)) manualPinId = null;

    // Partage d'écran prioritaire, sans écraser le choix manuel
    // auquel on revient à la fin du partage.
    const screen = detectScreenTile();
    if (screen && screen.key !== suppressedScreenKey) {
      screenAuto = true;
      pinnedId = screen.id;
    } else {
      if (!screen) suppressedScreenKey = null;
      screenAuto = false;
      pinnedId = manualPinId;
      // Disposition mémorisée « grande tuile + bande » : dès qu'il y a
      // un participant, la première tuile distante prend le grand.
      if (!pinnedId && layoutMode === 'spotlight' && list.length >= 2) {
        const firstRemote = list.find(t => tileId(t) !== 'self' && tileId(t) !== '__screen');
        if (firstRemote) { manualPinId = tileId(firstRemote); pinnedId = manualPinId; }
      }
    }
    if (pinnedId && !tileById(pinnedId)) pinnedId = null;
    if (pinnedId && list.length < 2 && pinnedId !== '__screen') pinnedId = null;

    const spotlight = !!pinnedId;
    s.classList.toggle('stage-spotlight', spotlight);
    s.dataset.tileLayout = spotlight ? 'spotlight' : 'grid';
    s.dataset.pinnedTile = pinnedId || '';
    const others = list.filter(t => tileId(t) !== pinnedId);
    s.style.setProperty('--strip-count', String(Math.max(1, others.length)));

    for (const t of list) {
      const id = tileId(t);
      t.classList.toggle('tile-pinned-main', spotlight && id === pinnedId);
      t.classList.toggle('tile-strip', spotlight && id !== pinnedId);
      decorateTile(t);
    }
    const back = ensureReturnButton();
    if (back) back.classList.toggle('hidden', !spotlight || screenAuto);
    applySelfSizeClassesOnly();
    refreshMenuLabels();
  }
  // Évite la boucle sync <-> applySelfSize : classes seulement ici.
  function applySelfSizeClassesOnly() {
    const s = stage(); if (!s) return;
    SIZES.forEach(n => s.classList.toggle('self-size-' + n, n === selfSizeName));
    s.dataset.selfSize = selfSizeName;
  }

  /* ----------------------------------------------------------
     3. ENTRÉES DU MENU PLUS (disposition + taille aperçu)
     ---------------------------------------------------------- */
  function refreshMenuLabels() {
    const m = $('menu'); if (!m) return;
    const layoutBtn = m.querySelector('[data-more-key="tile-layout"]');
    if (layoutBtn) {
      const spotlight = layoutMode === 'spotlight' && (manualPinId || screenAuto);
      layoutBtn.textContent = L('Disposition : ', 'Layout: ') + (spotlight
        ? L('grande tuile + bande', 'large tile + strip')
        : L('grille', 'grid'));
      layoutBtn.setAttribute('aria-pressed', String(!!spotlight));
    }
    const sizeBtn = m.querySelector('[data-more-key="self-size"]');
    if (sizeBtn) sizeBtn.textContent =
      L('Taille de mon aperçu : ', 'My preview size: ') + SIZE_LABEL()[selfSizeName];
  }
  window.refreshTileMenuLabels = refreshMenuLabels;

  /* ----------------------------------------------------------
     4. CLIC / TAP / CLAVIER SUR LES TUILES
     ---------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    const s = stage(); if (!s) return;
    applySelfSize();
    ensureReturnButton();
    sync();

    s.addEventListener('pointerdown', (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    }, true);
    s.addEventListener('click', (e) => {
      // Jamais en conflit avec les contrôles de la tuile.
      if (e.target.closest('button,select,input,a,.tile-resize,.selfTools')) return;
      // Glisser-déposer de l'aperçu local : ce n'est pas un clic d'épinglage.
      if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;
      const t = e.target.closest('#stage > .tile');
      if (!t || t.id === 'remoteTile') return;
      const id = tileId(t);
      if (id) togglePin(id);
    });
    s.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const t = e.target.closest ? e.target.closest('#stage > .tile') : null;
      if (!t || e.target !== t || t.id === 'remoteTile') return;
      e.preventDefault();
      const id = tileId(t);
      if (id) togglePin(id);
    });

    if (window.MutationObserver) {
      new MutationObserver(() => sync()).observe(s, { childList: true });
    }
    // join-flow resynchronise la grille toutes les 2 s ; on réaffirme
    // l'épinglage et on détecte départs/partages sans boucle.
    setInterval(sync, 600);
    window.addEventListener('resize', sync);
  });

  // Exposé pour les tests locaux (aucun secret).
  window.__pliTileLayout = {
    sync, pinTile, unpinToGrid, togglePin,
    setSelfTileSize: window.setSelfTileSize,
    state: () => ({ layoutMode, pinnedId, manualPinId, screenAuto, selfSizeName })
  };
})();
