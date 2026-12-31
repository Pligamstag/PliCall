// ============================================================
// Pli Call — taille des tuiles (chargé EN DERNIER, après presence.js)
//
// Demande de Samy : régler la taille des tuiles pour bien se voir.
// 1. Cliquer/taper une tuile (distante ou locale) l'épingle en
//    grande tuile principale, les autres passent en bande réduite.
//    Reclic, bouton 📌 ou bouton « Retour à la grille » = grille
//    équilibrée. Partage épinglé en grand à l'arrivée, toujours
//    dé-épinglable, combinable avec la caméra de la personne.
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
  let pinnedIds = new Set();    // épinglage libre : soi, personne(s), partage, combinés
  let autoPinId = null;         // partage épinglé automatiquement à son arrivée (dé-épinglable)
  let seenScreenKey = null;     // partage déjà vu : on ne ré-épingle pas après un dé-épinglage
  let downPos = null;

  const stage = () => $('stage');
  const tiles = () => {
    const s = stage(); if (!s) return [];
    return [...s.querySelectorAll(':scope > .tile')].filter(t =>
      t.id !== 'remoteTile' && !t.classList.contains('gone') &&
      !t.classList.contains('tile-floating'));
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
    if (tiles().length < 2) {
      if (!opts.silent && typeof toast === 'function')
        toast(L('Il faut au moins deux tuiles pour en épingler une en grand.',
                'You need at least two tiles to pin one large.'));
      return false;
    }
    pinnedIds.add(id);
    setLayoutMode('spotlight');
    sync();
    return true;
  }
  function unpinTile(id) {
    if (!pinnedIds.has(id)) return false;
    pinnedIds.delete(id);
    if (autoPinId === id) autoPinId = null;
    if (!pinnedIds.size) setLayoutMode('grid');
    sync();
    return true;
  }
  function unpinToGrid(opts) {
    // Toujours libre, même pendant un partage : Samy décide.
    pinnedIds.clear();
    autoPinId = null;
    setLayoutMode('grid');
    sync();
    return true;
  }
  function togglePin(id) {
    if (pinnedIds.has(id)) unpinTile(id);
    else pinTile(id);
  }
  window.pinTileLarge = pinTile;
  window.unpinTileToGrid = unpinToGrid;
  window.unpinTile = unpinTile;
  window.toggleTilePin = togglePin;
  window.toggleTileLayout = function () {
    if (pinnedIds.size) { unpinToGrid(); return; }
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
      if (t.classList.contains('remote-screen-tile'))
        return { id, key: id };
      if (String(id).endsWith('__screen')) return { id, key: id };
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
    const pinned = pinnedIds.has(id);
    const btn = t.querySelector(':scope > .tile-pin-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(pinned));
      btn.setAttribute('aria-label', pinned
        ? L('Désépingler ', 'Unpin ') + tileName(t)
        : L('Épingler ', 'Pin ') + tileName(t) + L(' en grand', ' large'));
      btn.title = btn.getAttribute('aria-label');
      const txt = btn.querySelector('.tile-pin-txt');
      if (txt) txt.textContent = pinned ? L(' Épinglé', ' Pinned') : '';
      btn.classList.toggle('active', pinned);
    }
    t.setAttribute('aria-label', tileName(t) + (pinned
      ? L(' — tuile épinglée en grand. Entrée pour désépingler.',
          ' — pinned large tile. Press Enter to unpin.')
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

    // Épinglages devenus invalides (participant parti, partage fini)
    for (const id of [...pinnedIds]) if (!tileById(id)) pinnedIds.delete(id);
    if (autoPinId && !tileById(autoPinId)) autoPinId = null;

    // Partage : épinglé en grand à son arrivée seulement si rien
    // n'est épinglé, et toujours dé-épinglable. Si Samy épingle la
    // personne en plus, les deux restent en grand côte à côte.
    const screen = detectScreenTile();
    if (screen) {
      if (screen.key !== seenScreenKey) {
        seenScreenKey = screen.key;
        if (!pinnedIds.size) { pinnedIds.add(screen.id); autoPinId = screen.id; }
      }
    } else {
      seenScreenKey = null;
      autoPinId = null;
    }
    // Disposition mémorisée « grande tuile + bande » sans partage :
    // première tuile distante en grand dès qu'un participant rejoint.
    if (!pinnedIds.size && layoutMode === 'spotlight' && list.length >= 2 && !screen) {
      const firstRemote = list.find(t => tileId(t) !== 'self' && tileId(t) !== '__screen' &&
        !t.classList.contains('remote-screen-tile'));
      if (firstRemote) pinnedIds.add(tileId(firstRemote));
    }
    if (list.length < 2) pinnedIds.clear();

    const pinCount = pinnedIds.size;
    const spotlight = pinCount === 1;
    const multi = pinCount >= 2;
    s.classList.toggle('stage-spotlight', spotlight);
    s.classList.toggle('stage-multi-pin', multi);
    s.classList.toggle('stage-has-screen', !!screen);
    s.dataset.tileLayout = multi ? 'multi-pin' : spotlight ? 'spotlight' : 'grid';
    s.dataset.pinnedTile = [...pinnedIds].join(',');
    const others = list.filter(t => !pinnedIds.has(tileId(t)));
    s.style.setProperty('--strip-count', String(Math.max(1, others.length)));
    s.style.setProperty('--pin-count', String(Math.max(1, pinCount)));
    s.classList.toggle('stage-has-strip', multi && others.length > 0);
    s.classList.toggle('stage-share-grid', !!screen && pinCount === 0);
    if (multi) {
      // Templates explicites : repeat(var(--pin-count)) n'est pas
      // fiable partout. Bureau : épinglées côte à côte, bande en bas.
      // Mobile : épinglées empilées, bande en bas.
      const mobile = window.matchMedia && window.matchMedia('(max-width:780px)').matches;
      if (mobile) {
        s.style.gridTemplateColumns = 'minmax(0,1fr)';
        s.style.gridTemplateRows = 'repeat(' + pinCount + ',minmax(0,1fr))' +
          (others.length ? ' 104px' : '');
      } else {
        const cols = Math.max(pinCount, others.length);
        s.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
        s.style.gridTemplateRows = 'minmax(0,1fr)' + (others.length ? ' 124px' : '');
        s.dataset.pinCols = String(cols);
      }
    } else if (s.dataset.multiTemplates === '1') {
      s.style.gridTemplateColumns = '';
      s.style.gridTemplateRows = '';
    }
    s.dataset.multiTemplates = multi ? '1' : '';

    for (const t of list) {
      const id = tileId(t);
      t.classList.toggle('tile-pinned-main', pinnedIds.has(id));
      if (multi && pinnedIds.has(id) && !(window.matchMedia && window.matchMedia('(max-width:780px)').matches)) {
        const cols = Number(s.dataset.pinCols || pinCount);
        t.style.gridColumn = 'span ' + Math.max(1, Math.floor(cols / pinCount));
      } else t.style.gridColumn = '';
      t.classList.toggle('tile-strip', pinCount > 0 && !pinnedIds.has(id));
      decorateTile(t);
    }
    const back = ensureReturnButton();
    if (back) back.classList.toggle('hidden', pinCount === 0);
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
      const spotlight = pinnedIds.size > 0;
      layoutBtn.textContent = L('Disposition : ', 'Layout: ') + (spotlight
        ? (pinnedIds.size > 1 ? L('tuiles épinglées côte à côte', 'pinned tiles side by side')
                              : L('grande tuile + bande', 'large tile + strip'))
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
      if (!t || t.id === 'remoteTile' || t.classList.contains('tile-floating')) return;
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
    reset() {
      pinnedIds.clear(); autoPinId = null; seenScreenKey = null;
      const s = stage();
      if (s) { s.style.gridTemplateColumns = ''; s.style.gridTemplateRows = ''; }
      sync();
    },
    setSelfTileSize: window.setSelfTileSize,
    state: () => ({ layoutMode, pinnedIds: [...pinnedIds], autoPinId, selfSizeName })
  };
})();
