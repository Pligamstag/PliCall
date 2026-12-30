// ============================================================
// PliCall — raccourcis clavier configurables (couche finale)
// 30/12/2026, demande de Samy : « faire un système de raccourcis
// qu'on peut configurer dans Plus ».
//  - entrée « Raccourcis clavier » du menu Plus (déjà présente,
//    openShortcuts) : liste des actions, touche actuelle affichée ;
//  - chaque raccourci reconfigurable par capture de touche
//    (touche seule ou Ctrl/Alt/Cmd + touche), Échap annule,
//    Suppr/Retour arrière efface l'affectation ;
//  - conflit détecté et signalé, l'ancienne affectation est gardée ;
//  - réinitialisation aux valeurs par défaut, persistance navigateur ;
//  - aucun raccourci pendant qu'on tape dans le chat ou un champ,
//    ni quand une modale est ouverte, ni en répétition de touche.
// Défauts inchangés pour les raccourcis historiques M V E C P R H F ?.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => (fr() ? a : b);
  const $id = id => document.getElementById(id);
  const STORE_KEY = 'pliShortcutsV1';

  const ACTIONS = [
    { id: 'mic',        label: () => L('Micro couper / rallumer', 'Mute / unmute microphone'), def: 'm', btn: 'btnMic',
      run: () => typeof toggleMic === 'function' && toggleMic() },
    { id: 'cam',        label: () => L('Caméra couper / rallumer', 'Camera on / off'), def: 'v', btn: 'btnCam',
      run: () => typeof toggleCam === 'function' && toggleCam() },
    { id: 'screen',     label: () => L('Partager l’écran (menu)', 'Share screen (menu)'), def: 'e', btn: 'btnScreen',
      run: () => typeof toggleScreen === 'function' && toggleScreen() },
    { id: 'chat',       label: () => L('Chat ouvrir / fermer', 'Chat open / close'), def: 'c',
      run: () => typeof toggleChat === 'function' && toggleChat() },
    { id: 'people',     label: () => L('Participants', 'Participants'), def: 'p', btn: 'btnPeople',
      run: () => typeof togglePeople === 'function' && togglePeople() },
    { id: 'hand',       label: () => L('Main levée', 'Raise hand'), def: 'h', btn: 'btnHand',
      run: () => typeof toggleHand === 'function' && toggleHand() },
    { id: 'reactions',  label: () => L('Réactions', 'Reactions'), def: 'r', btn: 'btnReaction',
      run: () => typeof toggleEmoji === 'function' && toggleEmoji() },
    { id: 'fullscreen', label: () => L('Plein écran', 'Fullscreen'), def: 'f',
      run: () => typeof toggleFull === 'function' && toggleFull() },
    { id: 'record',     label: () => L('Enregistrer démarrer / arrêter', 'Recording start / stop'), def: 'g',
      run: () => window.toggleRecording && window.toggleRecording() },
    { id: 'shareAudio', label: () => L('Partager uniquement l’audio', 'Share audio only'), def: '',
      run: () => typeof shareAudioOnly === 'function' && shareAudioOnly() },
    { id: 'background', label: () => L('Arrière-plan flou / aucun', 'Background blur / none'), def: '',
      run: () => typeof setBackground === 'function' && setBackground() },
    { id: 'more',       label: () => L('Menu Plus', 'More menu'), def: '', btn: 'btnMore',
      run: () => window.toggleMoreMenu && window.toggleMoreMenu() },
    { id: 'settings',   label: () => L('Paramètres', 'Settings'), def: '',
      run: () => typeof openSettings === 'function' && openSettings() },
    { id: 'leave',      label: () => L('Quitter l’appel', 'Leave the call'), def: '', btn: 'btnLeave',
      run: () => {
        if (typeof window.confirm === 'function' &&
            !window.confirm(L('Quitter l’appel ?', 'Leave the call?'))) return;
        if (typeof hangup === 'function') hangup();
      } },
    { id: 'help',       label: () => L('Aide raccourcis', 'Shortcuts help'), def: '?',
      run: () => openShortcuts() }
  ];
  const byId = {};
  ACTIONS.forEach(a => { byId[a.id] = a; });

  function defaults() {
    const out = {};
    ACTIONS.forEach(a => { out[a.id] = a.def; });
    return out;
  }
  function validCombo(c) {
    return typeof c === 'string' && c.length <= 40 &&
      /^((ctrl|alt|meta|shift)\+)*[^\s+]+$/.test(c);
  }
  function load() {
    const map = defaults();
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return map;
      const saved = JSON.parse(raw);
      const used = new Set();
      for (const a of ACTIONS) {
        const c = saved && saved[a.id];
        if (c === '') { map[a.id] = ''; continue; }
        if (validCombo(c) && !used.has(c)) { map[a.id] = c; used.add(c); }
      }
      // Un défaut écrasé par une affectation personnalisée ne doit
      // pas créer de doublon silencieux.
      const seen = new Set();
      for (const a of ACTIONS) {
        const c = map[a.id];
        if (c && seen.has(c)) map[a.id] = '';
        else if (c) seen.add(c);
      }
    } catch (_) {}
    return map;
  }
  let bindings = load();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(bindings)); } catch (_) {}
    syncTitles();
  }
  function comboOf(e) {
    const key = String(e.key || '');
    if (!key || ['Control', 'Alt', 'Meta', 'Shift'].includes(key)) return null;
    const parts = [];
    if (e.ctrlKey) parts.push('ctrl');
    if (e.altKey) parts.push('alt');
    if (e.metaKey) parts.push('meta');
    // Maj+lettre = la lettre ; Maj n'est gardé que pour les touches
    // nommées ou symboles où il change vraiment la touche visée,
    // sauf '?' déjà distinct tel quel.
    if (e.shiftKey && key.length > 1) parts.push('shift');
    parts.push(key.length === 1 ? key.toLowerCase() : key.toLowerCase());
    return parts.join('+');
  }
  function displayCombo(c) {
    if (!c) return L('Aucun', 'None');
    return c.split('+').map(p => {
      if (p === 'ctrl') return 'Ctrl';
      if (p === 'alt') return 'Alt';
      if (p === 'meta') return 'Cmd';
      if (p === 'shift') return 'Maj';
      if (p === ' ') return 'Espace';
      return p.length === 1 ? p.toUpperCase() : p;
    }).join(' + ');
  }
  function actionForCombo(c) {
    return ACTIONS.find(a => bindings[a.id] && bindings[a.id] === c) || null;
  }
  function syncTitles() {
    for (const a of ACTIONS) {
      if (!a.btn) continue;
      const el = $id(a.btn);
      if (!el) continue;
      const base = (el.getAttribute('aria-label') || a.label())
        .replace(/\s*\([^)]*\)\s*$/, '');
      el.title = bindings[a.id]
        ? base + ' (' + displayCombo(bindings[a.id]) + ')' : base;
    }
  }

  /* ---------- Capture d'une nouvelle touche ---------- */
  let capturing = null; // {action, btn, status}
  function endCapture() {
    if (!capturing) return;
    capturing.btn.textContent = L('Modifier', 'Change');
    capturing.btn.classList.remove('capturing');
    capturing = null;
  }
  function setBinding(action, combo, statusEl) {
    if (combo) {
      const other = actionForCombo(combo);
      if (other && other.id !== action.id) {
        const msg = L('Conflit : ', 'Conflict: ') + displayCombo(combo) +
          L(' est déjà utilisé pour « ', ' is already used for “') +
          other.label() + ' ».';
        if (statusEl) {
          statusEl.textContent = msg;
          statusEl.className = 'shortcut-status conflict';
        }
        if (typeof toast === 'function') toast(msg);
        return false;
      }
      const reserved = /^(ctrl|meta)\+[tnwrlpq]$/.test(combo);
      if (reserved && typeof toast === 'function') {
        toast(L('Attention : ce raccourci est souvent réservé par le navigateur.',
                'Warning: this shortcut is often reserved by the browser.'));
      }
    }
    bindings[action.id] = combo || '';
    save();
    if (statusEl) {
      statusEl.textContent = combo
        ? L('Enregistré : ', 'Saved: ') + displayCombo(combo)
        : L('Raccourci effacé.', 'Shortcut cleared.');
      statusEl.className = 'shortcut-status ok';
    }
    renderList();
    return true;
  }
  function startCapture(action, btn, statusEl) {
    endCapture();
    capturing = { action, btn, status: statusEl };
    btn.textContent = L('Appuie sur une touche…', 'Press a key…');
    btn.classList.add('capturing');
    if (statusEl) {
      statusEl.textContent = L(
        'Échap annule · Suppr efface · Ctrl/Alt/Cmd + touche acceptés',
        'Esc cancels · Delete clears · Ctrl/Alt/Cmd + key accepted');
      statusEl.className = 'shortcut-status';
    }
    btn.focus();
  }

  /* ---------- Liste configurable dans la modale existante ---------- */
  function renderList() {
    const list = $id('shortcutList');
    if (!list) return;
    list.replaceChildren();
    const intro = document.createElement('p');
    intro.className = 'shortcut-intro';
    intro.textContent = L(
      'Clique « Modifier » puis appuie sur la touche voulue. ' +
      'Les raccourcis ne se déclenchent jamais pendant que tu tapes ' +
      'dans le chat ou un champ. Ils sont gardés dans ce navigateur.',
      'Click “Change”, then press the key you want. Shortcuts never ' +
      'fire while you type in the chat or a field. They are kept in ' +
      'this browser.');
    list.append(intro);
    for (const action of ACTIONS) {
      const row = document.createElement('div');
      row.className = 'shortcut-row';
      row.dataset.action = action.id;
      const label = document.createElement('span');
      label.className = 'shortcut-label';
      label.textContent = action.label();
      const kbd = document.createElement('kbd');
      kbd.className = 'shortcut-kbd';
      kbd.textContent = displayCombo(bindings[action.id]);
      const status = document.createElement('span');
      status.className = 'shortcut-status';
      status.setAttribute('aria-live', 'polite');
      const change = document.createElement('button');
      change.type = 'button';
      change.className = 'btn shortcut-change';
      change.textContent = L('Modifier', 'Change');
      change.setAttribute('aria-label',
        L('Modifier le raccourci : ', 'Change shortcut: ') + action.label());
      change.onclick = () => startCapture(action, change, status);
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'btn shortcut-reset-one';
      reset.textContent = '↺';
      reset.title = L('Revenir au défaut (', 'Back to default (') +
        displayCombo(action.def) + ')';
      reset.setAttribute('aria-label', reset.title + ' : ' + action.label());
      reset.onclick = () => setBinding(action, action.def, status);
      row.append(label, kbd, change, reset, status);
      list.append(row);
    }
    const foot = document.createElement('div');
    foot.className = 'shortcut-foot';
    const resetAll = document.createElement('button');
    resetAll.type = 'button';
    resetAll.className = 'btn shortcut-reset-all';
    resetAll.textContent = L('Tout réinitialiser par défaut',
                             'Reset all to defaults');
    resetAll.onclick = () => {
      bindings = defaults();
      save();
      renderList();
      if (typeof toast === 'function') {
        toast(L('Raccourcis réinitialisés.', 'Shortcuts reset.'));
      }
    };
    foot.append(resetAll);
    list.append(foot);
  }

  function openShortcuts() {
    renderList();
    const modal = $id('shortcutsModal');
    if (modal) modal.classList.remove('hidden');
  }
  // Remplace l'aide statique : l'entrée du menu Plus et la touche
  // d'aide affichent maintenant les raccourcis actuels, modifiables.
  window.openShortcuts = openShortcuts;
  try { openShortcuts = window.openShortcuts; } catch (_) {}

  /* ---------- Déclenchement ---------- */
  const LEGACY = new Set(['m', 'v', 'e', 'c', 'p', 'r', 'h', 'f', '?']);
  function typingTarget(e) {
    const t = e.target;
    if (!t) return false;
    if (t.isContentEditable) return true;
    const tag = t.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }
  function modalOpen() {
    return !!document.querySelector('.modal:not(.hidden)');
  }
  function inCall() {
    const call = $id('call');
    return !!(call && call.classList.contains('active'));
  }
  function onKeyDown(e) {
    if (capturing) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        const st = capturing.status;
        endCapture();
        if (st) { st.textContent = L('Annulé.', 'Cancelled.'); st.className = 'shortcut-status'; }
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const { action, status } = capturing;
        endCapture();
        setBinding(action, '', status);
        return;
      }
      const combo = comboOf(e);
      if (!combo) return; // modificateur seul : on attend la touche
      const { action, status } = capturing;
      endCapture();
      setBinding(action, combo, status);
      return;
    }
    if (e.repeat || e.isComposing) return;
    if (typingTarget(e)) return;      // chat et champs : jamais
    if (modalOpen()) return;          // modale ouverte : jamais
    const combo = comboOf(e);
    if (!combo) return;
    const action = actionForCombo(combo);
    if (!action) {
      // Ancienne touche par défaut réaffectée/effacée : empêcher
      // l'ancien gestionnaire de la déclencher quand même.
      if (LEGACY.has(combo)) e.stopPropagation();
      return;
    }
    if (action.id !== 'help' && !inCall()) return;
    e.preventDefault();
    e.stopPropagation();
    action.run();
  }
  // Capture : passer avant l'ancien gestionnaire de call-ui.js, et
  // le retirer quand c'est possible pour éviter tout double effet.
  try {
    if (typeof handleKeys === 'function') {
      document.removeEventListener('keydown', handleKeys);
    }
  } catch (_) {}
  document.addEventListener('keydown', onKeyDown, true);

  syncTitles();
  setTimeout(syncTitles, 800);

  // Exposé pour les tests locaux (aucun secret).
  window.__pliShortcuts = {
    ACTIONS, defaults, displayCombo, comboOf,
    getBindings: () => ({ ...bindings }),
    setBinding, renderList, openShortcuts,
    resetAll: () => { bindings = defaults(); save(); renderList(); }
  };
})();
