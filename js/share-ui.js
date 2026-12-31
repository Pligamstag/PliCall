// ============================================================
// Pli Call — partage et interface (chargé EN DERNIER)
// Demande de Samy (31/12/2026) :
// 1. Caméra de la personne + partage d'écran ensemble : le
//    partage part en second appel média dédié, tuile séparée,
//    la caméra n'est plus remplacée. Épinglage libre et
//    combinable (tile-layout.js) : soi, personne, partage.
// 2. Menu Partage simplifié : un choix « avec le son »
//    mémorisé, un bouton. Audio seul / vidéo fichier : Plus ⋯.
// 3. Interface masquable par une petite flèche (haut + bas
//    glissent vers l'extérieur, flèche toujours visible).
// 4. Mini-fenêtres déplaçables dans la page (moi / personne /
//    partage, les trois en même temps si on veut).
// 5. Pop-ups séparables façon Meet : fenêtres externes
//    déplaçables (une par vidéo), et PiP automatique tenté au
//    changement d'onglet. Limite navigateur honnête : le PiP
//    système n'affiche qu'une vidéo à la fois et son ouverture
//    automatique peut être refusée sans geste de l'utilisateur.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;
  const pref = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  };
  const say = (m) => { if (typeof toast === 'function') toast(m); };

  /* ----------------------------------------------------------
     1. PARTAGE EN SECOND APPEL MÉDIA (caméra conservée)
     ---------------------------------------------------------- */
  const screenCallsOut = new Map(); // peerId -> {call, answered, timer, fallback}
  const screenCallsIn = new Map();  // peerId -> {call, tile}

  function mediaPeerIds() {
    const ids = new Set();
    try {
      if (typeof meshCalls !== 'undefined') for (const pid of meshCalls.keys()) ids.add(pid);
    } catch (_) {}
    try {
      if (typeof currentCall !== 'undefined' && currentCall && currentCall.peer)
        ids.add(currentCall.peer);
    } catch (_) {}
    return [...ids];
  }
  function mainCallFor(pid) {
    try {
      if (typeof meshCalls !== 'undefined' && meshCalls.get(pid)) return meshCalls.get(pid);
    } catch (_) {}
    try {
      if (typeof currentCall !== 'undefined' && currentCall && currentCall.peer === pid)
        return currentCall;
    } catch (_) {}
    return null;
  }
  function capScreenSender(call) {
    try {
      const pc = call && call.peerConnection;
      if (!pc || !pc.getSenders) return;
      for (const sender of pc.getSenders()) {
        if (!sender.track || sender.track.kind !== 'video') continue;
        sender.track.contentHint = 'detail';
        if (!sender.getParameters || !sender.setParameters) continue;
        const params = sender.getParameters();
        if (!params.encodings || !params.encodings.length) params.encodings = [{}];
        // Plafond honnête : caméra + partage en même temps ne doit
        // pas écraser une connexion moyenne.
        params.encodings[0].maxBitrate = 1500000;
        params.encodings[0].maxFramerate = 15;
        sender.setParameters(params).catch(() => {});
      }
    } catch (_) {}
  }
  function fallbackReplace(pid, rec) {
    // Ancien client qui ne répond pas au second appel : on retombe
    // sur l'ancien comportement pour ce pair seulement (le partage
    // remplace sa caméra), restauré à l'arrêt.
    const main = mainCallFor(pid);
    const pc = main && main.peerConnection;
    if (!pc || typeof screenStream === 'undefined' || !screenStream) return;
    const vt = screenStream.getVideoTracks()[0];
    const sender = (pc.getSenders ? pc.getSenders() : [])
      .find(x => x.track && x.track.kind === 'video');
    if (!sender || !vt) return;
    rec.fallback = { sender, original: sender.track };
    sender.replaceTrack(vt).catch(() => {});
  }
  function sendScreenTo(pid) {
    if (!pid) return false;
    if (typeof isScreenSharing === 'undefined' || !isScreenSharing) return false;
    if (typeof screenStream === 'undefined' || !screenStream) return false;
    if (typeof peer === 'undefined' || !peer || peer.destroyed || !peer.call) return false;
    if (screenCallsOut.has(pid)) return true;
    let call = null;
    try {
      call = peer.call(pid, screenStream, {
        metadata: {
          pliScreen: true,
          member: typeof localMemberId !== 'undefined' ? localMemberId : '',
          name: typeof myName !== 'undefined' ? myName : ''
        }
      });
    } catch (_) { call = null; }
    if (!call) return false;
    const rec = { call, answered: false, timer: 0, fallback: null };
    screenCallsOut.set(pid, rec);
    call.on('stream', () => {
      rec.answered = true;
      clearTimeout(rec.timer);
      capScreenSender(call);
    });
    const cleanup = () => {
      clearTimeout(rec.timer);
      if (screenCallsOut.get(pid) === rec) screenCallsOut.delete(pid);
    };
    call.on('close', cleanup);
    call.on('error', cleanup);
    rec.timer = setTimeout(() => {
      if (!rec.answered && screenCallsOut.get(pid) === rec) {
        try { call.close(); } catch (_) {}
        fallbackReplace(pid, rec);
      }
    }, 9000);
    capScreenSender(call);
    return true;
  }
  function sendScreenToAll() {
    let sent = 0;
    for (const pid of mediaPeerIds()) if (sendScreenTo(pid)) sent++;
    return sent;
  }
  async function closeScreenCalls() {
    const camTrack = (typeof localStream !== 'undefined' && localStream)
      ? (localStream.getVideoTracks()[0] || null) : null;
    for (const rec of [...screenCallsOut.values()]) {
      clearTimeout(rec.timer);
      if (rec.fallback && rec.fallback.sender) {
        try { await rec.fallback.sender.replaceTrack(camTrack); } catch (_) {}
      }
      try { rec.call.close(); } catch (_) {}
    }
    screenCallsOut.clear();
  }

  function memberForPeer(pid) {
    try {
      if (typeof roomMembers !== 'undefined')
        return [...roomMembers.values()].find(m => m.peerId === pid) || null;
    } catch (_) {}
    return null;
  }
  function handleScreenCall(call) {
    if (!call || !call.peer) return false;
    const pid = call.peer;
    const member = memberForPeer(pid);
    const isHostPeer = typeof roomCode !== 'undefined' && pid === 'pli-' + roomCode;
    if (!member && !isHostPeer) {
      // Partage venant d'un pair inconnu de la salle : refusé.
      try { call.close(); } catch (_) {}
      return true;
    }
    const old = screenCallsIn.get(pid);
    if (old) { try { old.call.close(); } catch (_) {} removeScreenTile(pid); }
    const name = (member && member.name) ||
      (call.metadata && call.metadata.name) || L('Participant', 'Participant');
    const tile = document.createElement('div');
    tile.className = 'tile remote-screen-tile';
    tile.dataset.peer = pid + '__screen';
    tile.dataset.ownerPeer = pid;
    tile.innerHTML = '<video autoplay muted playsinline></video>' +
      '<div class="label"></div>';
    tile.querySelector('.label').textContent =
      L('Partage de ', 'Share from ') + name;
    const stage = $('stage');
    if (stage) stage.insertBefore(tile, $('selfTile'));
    const rec = { call, tile };
    screenCallsIn.set(pid, rec);
    call.on('stream', (s) => {
      const v = tile.querySelector('video');
      if (v) { try { v.srcObject = s; } catch (_) {} v.muted = true; v.play().catch(() => {}); }
      if (window.__pliTileLayout) window.__pliTileLayout.sync();
    });
    const gone = () => {
      if (screenCallsIn.get(pid) === rec) screenCallsIn.delete(pid);
      removeScreenTile(pid);
    };
    call.on('close', gone);
    call.on('error', gone);
    try { call.answer(new MediaStream()); }
    catch (_) { try { call.answer(); } catch (__) {} }
    if (window.__pliTileLayout) window.__pliTileLayout.sync();
    decorateTiles();
    return true;
  }
  function removeScreenTile(pid) {
    const tile = document.querySelector(
      '.remote-screen-tile[data-owner-peer="' + CSS.escape(pid) + '"]');
    if (tile) tile.remove();
    if (window.unpinTile) window.unpinTile(pid + '__screen');
    if (window.__pliTileLayout) window.__pliTileLayout.sync();
  }

  /* ----------------------------------------------------------
     2. MENU PARTAGE SIMPLIFIÉ + SON MÉMORISÉ
     ---------------------------------------------------------- */
  function syncShareMenu() {
    const box = $('shareWithAudio');
    if (box && !box.dataset.bound) {
      box.dataset.bound = '1';
      box.checked = pref.get('pliShareWithAudio') !== '0';
      box.addEventListener('change', () => {
        pref.set('pliShareWithAudio', box.checked ? '1' : '0');
        say(box.checked
          ? L('Partage avec le son : mémorisé.', 'Share with audio: saved.')
          : L('Partage sans son : mémorisé.', 'Share without audio: saved.'));
      });
    }
    const sharing = typeof isScreenSharing !== 'undefined' && isScreenSharing;
    const start = $('shareStartBtn');
    if (start) start.classList.toggle('hidden', !!sharing);
    const hint = document.querySelector('.share-menu-hint');
    if (hint) hint.textContent = sharing
      ? L('Partage en cours : ta caméra reste visible. Le choix du son vaut pour le prochain partage.',
          'Sharing now: your camera stays visible. The audio choice applies to the next share.')
      : L('Ta caméra reste visible en même temps que le partage. Audio seul et vidéo fichier sont dans Plus ⋯.',
          'Your camera stays visible alongside the share. Audio-only and video file are in More ⋯.');
    const btn = $('btnScreen');
    if (btn) {
      btn.title = sharing ? L('Partage en cours — arrêter', 'Sharing — stop')
                          : L('Partager l’écran', 'Share screen');
      btn.setAttribute('aria-label', btn.title);
    }
  }

  /* ----------------------------------------------------------
     3. INTERFACE MASQUABLE PAR FLÈCHE
     ---------------------------------------------------------- */
  let uiHidden = false;
  function setUiHidden(hidden) {
    uiHidden = !!hidden;
    const call = $('call');
    if (call) call.classList.toggle('ui-hidden', uiHidden);
    const arrow = $('uiHideArrow');
    if (arrow) {
      arrow.textContent = uiHidden ? '‹' : '›';
      arrow.setAttribute('aria-expanded', String(!uiHidden));
      arrow.setAttribute('aria-label', uiHidden
        ? L('Afficher l’interface', 'Show interface')
        : L('Masquer l’interface', 'Hide interface'));
      arrow.title = arrow.getAttribute('aria-label');
    }
    if (uiHidden) {
      if (typeof closePopups === 'function') closePopups();
      if (typeof closeScreenMenu === 'function') closeScreenMenu();
      const chat = $('chatPanel'), people = $('peoplePanel');
      if (chat) chat.classList.remove('open');
      if (people) people.classList.remove('open');
    }
  }
  function buildHideArrow() {
    if ($('uiHideArrow')) return;
    const call = $('call');
    if (!call) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'uiHideArrow';
    b.textContent = '›';
    b.setAttribute('aria-expanded', 'true');
    b.setAttribute('aria-label', L('Masquer l’interface', 'Hide interface'));
    b.title = b.getAttribute('aria-label');
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      setUiHidden(!uiHidden);
    });
    call.appendChild(b);
  }

  /* ----------------------------------------------------------
     4. MINI-FENÊTRES DÉPLAÇABLES DANS LA PAGE
     ---------------------------------------------------------- */
  let floatZ = 66;
  function tileByPinId(id) {
    if (id === 'self') return $('selfTile');
    if (id === '__screen') return $('selfScreenTile');
    return document.querySelector('#stage > .tile[data-peer="' + CSS.escape(id) + '"]');
  }
  function pinIdOf(tile) {
    if (!tile) return null;
    if (tile.id === 'selfTile') return 'self';
    if (tile.id === 'selfScreenTile') return '__screen';
    return tile.dataset.peer || null;
  }
  function clampFloat(tile) {
    const r = tile.getBoundingClientRect();
    const left = Math.max(4, Math.min(r.left, innerWidth - Math.min(r.width, innerWidth - 8) - 4));
    const top = Math.max(4, Math.min(r.top, innerHeight - 56));
    tile.style.left = left + 'px';
    tile.style.top = top + 'px';
  }
  function toggleFloating(tile, force) {
    if (!tile) return false;
    const on = force !== undefined ? !!force : !tile.classList.contains('tile-floating');
    if (on) {
      const r = tile.getBoundingClientRect();
      tile.classList.add('tile-floating');
      tile.style.width = Math.min(340, Math.max(200, r.width)) + 'px';
      tile.style.height = '';
      tile.style.left = Math.max(4, Math.min(r.left, innerWidth - 220)) + 'px';
      tile.style.top = Math.max(4, Math.min(r.top, innerHeight - 160)) + 'px';
      tile.style.zIndex = String(++floatZ);
      clampFloat(tile);
    } else {
      tile.classList.remove('tile-floating', 'moved', 'dragging');
      tile.style.left = tile.style.top = tile.style.width =
        tile.style.height = tile.style.zIndex = '';
      tile.style.right = tile.style.bottom = '';
    }
    const btn = tile.querySelector(':scope > .tile-pop-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? L('Remettre dans la grille', 'Back to grid')
                     : L('Mini-fenêtre déplaçable', 'Draggable mini window');
      btn.setAttribute('aria-label', btn.title);
    }
    if (window.__pliTileLayout) window.__pliTileLayout.sync();
    return on;
  }
  function decorateTiles() {
    document.querySelectorAll('#stage > .tile').forEach(tile => {
      if (tile.id === 'remoteTile') return;
      if (!tile.querySelector(':scope > .tile-pop-btn')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tile-pop-btn';
        b.textContent = '⧉';
        b.title = L('Mini-fenêtre déplaçable', 'Draggable mini window');
        b.setAttribute('aria-label', b.title);
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          toggleFloating(tile);
        });
        tile.appendChild(b);
      }
      if (!tile.dataset.floatBound) {
        tile.dataset.floatBound = '1';
        tile.addEventListener('pointerdown', (e) => {
          if (!tile.classList.contains('tile-floating')) return;
          tile.style.zIndex = String(++floatZ);
          if (e.target.closest('button,select,input,a')) return;
          e.preventDefault(); e.stopPropagation();
          const r = tile.getBoundingClientRect();
          const dx = e.clientX - r.left, dy = e.clientY - r.top;
          tile.classList.add('dragging');
          try { tile.setPointerCapture(e.pointerId); } catch (_) {}
          const mv = (ev) => {
            tile.style.left = Math.max(4, Math.min(ev.clientX - dx,
              innerWidth - Math.min(tile.offsetWidth, innerWidth - 8) - 4)) + 'px';
            tile.style.top = Math.max(4, Math.min(ev.clientY - dy,
              innerHeight - 56)) + 'px';
          };
          const up = () => {
            tile.classList.remove('dragging');
            tile.removeEventListener('pointermove', mv);
            tile.removeEventListener('pointerup', up);
            tile.removeEventListener('pointercancel', up);
          };
          tile.addEventListener('pointermove', mv);
          tile.addEventListener('pointerup', up);
          tile.addEventListener('pointercancel', up);
        }, true);
      }
    });
  }

  /* ----------------------------------------------------------
     5. POP-UPS EXTERNES SÉPARABLES + PiP CHANGEMENT D'ONGLET
     ---------------------------------------------------------- */
  const popups = new Map(); // key -> {win, pinId, video, label, pinBtn}
  function popupTargets() {
    const out = [];
    const self = $('selfTile');
    if (self) out.push({ key: 'self', pinId: 'self', tile: self });
    const remote = document.querySelector('#stage > .remote-mesh-tile');
    if (remote) out.push({ key: 'remote', pinId: remote.dataset.peer, tile: remote });
    const share = document.querySelector('#stage > .remote-screen-tile') ||
      $('selfScreenTile');
    if (share) out.push({ key: 'share', pinId: pinIdOf(share), tile: share });
    return out.filter(t => {
      const v = t.tile.querySelector('video');
      return v && v.srcObject;
    });
  }
  function buildPopupDoc(win, target) {
    const doc = win.document;
    doc.title = 'Pli Call';
    doc.body.style.cssText = 'margin:0;background:#0e0f1a;color:#fff;' +
      'font:600 13px system-ui;display:flex;flex-direction:column;height:100vh';
    const bar = doc.createElement('div');
    bar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 10px;' +
      'background:rgba(17,18,34,.98)';
    const label = doc.createElement('span');
    label.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    const pinBtn = doc.createElement('button');
    pinBtn.type = 'button';
    pinBtn.textContent = '📌';
    pinBtn.title = L('Épingler / désépingler dans l’appel', 'Pin / unpin in the call');
    pinBtn.style.cssText = 'min-width:38px;min-height:34px;border-radius:999px;' +
      'border:1px solid #3b3e66;background:#1b1c31;color:#fff;cursor:pointer';
    pinBtn.addEventListener('click', () => {
      if (window.toggleTilePin) window.toggleTilePin(target.pinId);
      syncPopups();
    });
    bar.append(label, pinBtn);
    const video = doc.createElement('video');
    video.autoplay = true; video.muted = true; video.playsInline = true;
    video.style.cssText = 'flex:1;min-height:0;width:100%;object-fit:contain;background:#000';
    doc.body.append(bar, video);
    return { video, label, pinBtn };
  }
  function openExternalPopups() {
    const targets = popupTargets();
    if (!targets.length) {
      say(L('Aucune vidéo à mettre en pop-up pour le moment.',
            'No video to pop out yet.'));
      return 0;
    }
    let opened = 0, blocked = 0;
    targets.forEach((t, i) => {
      const existing = popups.get(t.key);
      if (existing && !existing.win.closed) { existing.win.focus(); opened++; return; }
      const w = Math.min(420, Math.max(280, Math.floor(innerWidth * 0.32)));
      const h = Math.round(w * 0.62) + 46;
      const left = Math.max(0, innerWidth - w - 24 - i * 36);
      const top = 24 + i * 36;
      const win = window.open('', 'pliPop_' + t.key,
        'popup=yes,width=' + w + ',height=' + h + ',left=' + left + ',top=' + top);
      if (!win) { blocked++; return; }
      try {
        const parts = buildPopupDoc(win, t);
        popups.set(t.key, { win, pinId: t.pinId, ...parts });
        opened++;
      } catch (_) { blocked++; try { win.close(); } catch (__) {} }
    });
    syncPopups();
    if (blocked) {
      say(L('Le navigateur a bloqué ' + blocked + ' pop-up(s) : autorise les fenêtres pour ce site, ou utilise les mini-fenêtres ⧉ dans la page.',
            'The browser blocked ' + blocked + ' popup(s): allow popups for this site, or use the ⧉ mini windows in the page.'));
    } else if (opened) {
      say(L(opened + ' pop-up(s) ouverte(s) : déplace-les où tu veux, 📌 épingle dans l’appel.',
            opened + ' popup(s) opened: move them anywhere, 📌 pins in the call.'));
    }
    return opened;
  }
  function syncPopups() {
    for (const [key, rec] of [...popups]) {
      if (!rec.win || rec.win.closed) { popups.delete(key); continue; }
      const tile = tileByPinId(rec.pinId);
      const src = tile && tile.querySelector('video');
      if (!tile || !src || !src.srcObject) {
        try { rec.win.close(); } catch (_) {}
        popups.delete(key);
        continue;
      }
      if (rec.video.srcObject !== src.srcObject) {
        try { rec.video.srcObject = src.srcObject; } catch (_) {}
        rec.video.play().catch(() => {});
      }
      const lbl = tile.querySelector('.label');
      rec.label.textContent = lbl ? lbl.textContent : 'Pli Call';
      try { rec.win.document.title = 'Pli Call — ' + rec.label.textContent; } catch (_) {}
      const pinned = tile.classList.contains('tile-pinned-main');
      rec.pinBtn.style.background = pinned ? '#176d55' : '#1b1c31';
      rec.pinBtn.setAttribute('aria-pressed', String(pinned));
    }
  }
  function closePopupsExternal() {
    for (const rec of popups.values()) {
      try { rec.win.close(); } catch (_) {}
    }
    popups.clear();
  }

  let autoPipOpened = false;
  function autoPipOn() { return pref.get('pliAutoPip') !== '0'; }
  function pipCandidate() {
    const pinnedShare = document.querySelector(
      '#stage > .remote-screen-tile.tile-pinned-main video, #stage > #selfScreenTile.tile-pinned-main video');
    const share = document.querySelector(
      '#stage > .remote-screen-tile video, #stage > #selfScreenTile video');
    const pinnedRemote = document.querySelector(
      '#stage > .remote-mesh-tile.tile-pinned-main video');
    const remote = document.querySelector('#stage > .remote-mesh-tile video');
    const self = $('local');
    return [pinnedShare, share, pinnedRemote, remote, self]
      .find(v => v && v.srcObject && v.readyState >= 2) || null;
  }
  async function enterAutoPip() {
    if (!autoPipOn()) return false;
    const call = $('call');
    if (!call || !call.classList.contains('active')) return false;
    if (!document.pictureInPictureEnabled || document.pictureInPictureElement)
      return false;
    const v = pipCandidate();
    if (!v || !v.requestPictureInPicture) return false;
    try {
      await v.requestPictureInPicture();
      autoPipOpened = true;
      return true;
    } catch (_) {
      // Refus fréquent sans geste récent : on ne casse rien, les
      // pop-ups manuelles et mini-fenêtres restent disponibles.
      return false;
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) enterAutoPip();
    else if (autoPipOpened && document.pictureInPictureElement) {
      autoPipOpened = false;
      document.exitPictureInPicture().catch(() => {});
    }
  });
  try {
    if (navigator.mediaSession && navigator.mediaSession.setActionHandler) {
      navigator.mediaSession.setActionHandler('enterpictureinpicture', () => {
        enterAutoPip();
      });
    }
  } catch (_) {}

  /* ----------------------------------------------------------
     6. ENTRÉES DANS LE MENU PARTAGE + NETTOYAGE
     ---------------------------------------------------------- */
  function buildShareMenuExtras() {
    const menu = $('screenMenu');
    if (!menu || $('sharePopupsBtn')) return;
    const popBtn = document.createElement('button');
    popBtn.type = 'button';
    popBtn.id = 'sharePopupsBtn';
    popBtn.textContent = L('Ouvrir les pop-ups (moi / personne / partage)',
                           'Open popups (me / person / share)');
    popBtn.addEventListener('click', () => {
      if (typeof closeScreenMenu === 'function') closeScreenMenu();
      openExternalPopups();
    });
    const autoLabel = document.createElement('label');
    autoLabel.className = 'share-audio-pref';
    const autoBox = document.createElement('input');
    autoBox.type = 'checkbox';
    autoBox.id = 'shareAutoPip';
    autoBox.checked = autoPipOn();
    autoBox.addEventListener('change', () => {
      pref.set('pliAutoPip', autoBox.checked ? '1' : '0');
      say(autoBox.checked
        ? L('Pop-up auto en changeant d’onglet : activé (selon le navigateur).',
            'Auto popup on tab switch: on (browser permitting).')
        : L('Pop-up auto en changeant d’onglet : désactivé.',
            'Auto popup on tab switch: off.'));
    });
    const autoTxt = document.createElement('span');
    autoTxt.textContent = L('Pop-up auto en changeant d’onglet',
                            'Auto popup on tab switch');
    autoLabel.append(autoBox, autoTxt);
    menu.append(popBtn, autoLabel);
  }

  if (typeof hangup === 'function') {
    const _hangupShareUi = hangup;
    hangup = function () {
      closePopupsExternal();
      closeScreenCalls();
      for (const rec of [...screenCallsIn.values()]) {
        try { rec.call.close(); } catch (_) {}
      }
      screenCallsIn.clear();
      document.querySelectorAll('#stage > .tile-floating')
        .forEach(t => toggleFloating(t, false));
      setUiHidden(false);
      if (document.pictureInPictureElement)
        document.exitPictureInPicture().catch(() => {});
      return _hangupShareUi.apply(this, arguments);
    };
  }

  function init() {
    buildHideArrow();
    buildShareMenuExtras();
    syncShareMenu();
    decorateTiles();
  }
  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
  setInterval(() => {
    syncShareMenu();
    decorateTiles();
    syncPopups();
    // Participant parti sans fermer son appel partage : tuile retirée.
    for (const [pid, rec] of [...screenCallsIn]) {
      const isHostPeer = typeof roomCode !== 'undefined' && pid === 'pli-' + roomCode;
      if (!isHostPeer && !memberForPeer(pid)) {
        try { rec.call.close(); } catch (_) {}
        screenCallsIn.delete(pid);
        removeScreenTile(pid);
      }
    }
    // Une demande d'entrée ne doit jamais rester cachée derrière
    // l'interface masquée.
    if (uiHidden) {
      const q = $('approvalQueue');
      if (q && !q.classList.contains('hidden')) setUiHidden(false);
    }
  }, 800);
  window.addEventListener('resize', () => {
    document.querySelectorAll('#stage > .tile-floating').forEach(clampFloat);
  });

  window.__pliShareUi = {
    sendScreenTo, sendScreenToAll, closeScreenCalls, handleScreenCall,
    openExternalPopups, toggleFloating, setUiHidden, enterAutoPip,
    state: () => ({
      uiHidden,
      screenOut: [...screenCallsOut.keys()],
      screenIn: [...screenCallsIn.keys()],
      popups: [...popups.keys()],
      floating: [...document.querySelectorAll('#stage > .tile-floating')]
        .map(t => pinIdOf(t))
    })
  };
})();
