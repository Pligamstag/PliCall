// ============================================================
// Pli Call — flux de jonction façon Google Meet / Jitsi
// Chargé EN DERNIER. Corrige la régression « rejoindre ne marche
// plus » et met en place le parcours demandé :
//   lien → pop-up pseudo → « En attente de la réponse de
//   l'autre… » → l'hôte accepte (carte bien visible) → entrée.
//
// Causes exactes de la régression (audit + harnais) :
// 1. L'écran d'attente invité et la file hôte sont supprimés/masqués
//    par la dernière section de call-ui.js et call-ui.css
//    (display:none!important) : demande seulement dans Participants
//    + toast de 5,2 s, attente réduite à un libellé.
// 2. setupData envoie hello + room-state à un invité NON approuvé :
//    il connaît la salle, se maille aux participants et contourne
//    l'attente, pendant que l'hôte ne voit pas sa tuile.
// 3. La garde d'approbation rejette côté hôte les paquets sans champ
//    member (chat invité→hôte perdu).
// 4. Double appel média : l'hôte initiait aussi un appel mesh vers
//    l'invité pendant que l'invité appelait l'hôte.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;

  /* ----------------------------------------------------------
     1. FILE D'APPROBATION UNIFIÉE (call-ui.js) + PLAFOND
        On s'appuie sur addPendingApproval/approveJoin/rejectJoin
        existants (registre approvalRegistry, états pending/
        approved/rejected), on ajoute seulement le plafond.
     ---------------------------------------------------------- */
  const approvalAttempts = new Map();
  function approvalRateOk(peerId) {
    const t = Date.now();
    const list = (approvalAttempts.get(peerId) || []).filter(x => t - x < 5 * 60 * 1000);
    if (list.length >= 5) { approvalAttempts.set(peerId, list); return false; }
    list.push(t); approvalAttempts.set(peerId, list); return true;
  }
  if (typeof addPendingApproval === 'function') {
    const _addPendingApproval = addPendingApproval;
    addPendingApproval = function (d, conn) {
      if (isHost && intentionalHangup) {
        // Hôte en train de partir (délai d'envoi du host-left) :
        // ne pas approuver en fantôme, renvoyer la demande vers
        // la migration / le nouvel hôte qui reprendra le code.
        try {
          conn.send({ type: 'host-left', host: localMemberId,
            members: sortedMembers().map(m => ({ ...m })),
            bans: [...bannedMembers.entries()],
            pending: typeof serializePendingApprovals === 'function' ? serializePendingApprovals() : [],
            decisions: typeof serializeApprovalDecisions === 'function' ? serializeApprovalDecisions() : [] });
        } catch (_) {}
        return;
      }
      const member = String((d && d.member) || '');
      const peerId = String((conn && conn.peer) || '');
      const prior = typeof approvalRegistry !== 'undefined'
        ? approvalRegistry.get(member) : null;
      // Nouvelle entrée après départ ou refus : l'hôte ré-accepte,
      // comme Meet. Une reconnexion d'un membre présent reste fluide.
      if (prior && prior.state !== 'pending' && !roomMembers.has(member)) {
        approvalRegistry.delete(member);
      }
      if (isHost && (!prior || prior.state !== 'pending')) {
        const pending = typeof approvalPendingEntries === 'function'
          ? approvalPendingEntries().length : 0;
        if (pending >= 12 || !approvalRateOk(peerId)) {
          try {
            conn.send({ type: 'join-refused', member,
              message: L('File d’attente pleine. Réessayez dans un instant.',
                         'Waiting queue is full. Try again in a moment.') });
          } catch (_) {}
          setTimeout(() => { try { conn.close(); } catch (_) {} }, 250);
          return;
        }
      }
      const r = _addPendingApproval(d, conn);
      renderApprovalQueue();
      return r;
    };
  }
  // La file unifiée ne rafraîchit que le panneau Participants :
  // on rafraîchit aussi la carte bien visible après chaque décision.
  if (typeof approveJoin === 'function') {
    const _approveJoin = approveJoin;
    approveJoin = function () {
      const r = _approveJoin.apply(this, arguments);
      renderApprovalQueue(); syncStageLayout();
      return r;
    };
  }
  if (typeof rejectJoin === 'function') {
    const _rejectJoin = rejectJoin;
    rejectJoin = function () {
      const r = _rejectJoin.apply(this, arguments);
      renderApprovalQueue();
      return r;
    };
  }

  /* ----------------------------------------------------------
     1b. setupData : ne jamais révéler la salle avant approbation
         Hôte → pair inconnu : silence (il enverra join-request).
         Invité → hôte : join-request. Membres connus / mesh entre
         invités approuvés : hello + room-state comme avant.
     ---------------------------------------------------------- */
  setupData = function (conn) {
    if (!conn || conn._pliJoinFlowHandlers) return;
    conn._pliJoinFlowHandlers = true;
    if (conn.peer) roomDataConnections.set(conn.peer, conn);
    dataConn = conn;
    if (typeof dbg === 'function') dbg('Canal ' + (isHost ? 'entrant de ' : 'sortant vers ') + conn.peer);
    conn.on('open', () => {
      if (typeof dbg === 'function') dbg('Canal OUVERT avec ' + conn.peer);
      if (!isHost && conn.peer === 'pli-' + roomCode) {
        if (!approvalRequestSettled && !approvalRequestSent) {
          approvalRequestSent = true;
          try { conn.send({ type: 'join-request', member: localMemberId, name: myName }); } catch (_) {}
          if (typeof waitingForApproval !== 'undefined') waitingForApproval = true;
          showWaiting('waiting');
        }
        return;
      }
      const known = [...roomMembers.values()]
        .some(m => m.peerId === conn.peer && m.id !== localMemberId);
      if (isHost && !known) return; // en attente d'approbation : rien n'est révélé
      const me = roomMembers.get(localMemberId);
      if (me) { me.peerId = (peer && peer.id) || me.peerId; me.isHost = isHost; }
      try {
        conn.send({ type: conn._meshDirect ? 'direct-hello' : 'hello',
          member: localMemberId, value: myName, order: (me && me.order) || 0, isHost });
      } catch (_) {}
      if (isHost) sendRoomState(conn);
      try {
        conn.send({ type: 'mic', value: isMicOn, member: localMemberId });
        conn.send({ type: 'cam', value: isCamOn, member: localMemberId });
      } catch (_) {}
      ensurePeerMesh();
    });
    conn.on('data', d => handleRoomData(d, conn));
    conn.on('close', () => {
      if (roomDataConnections.get(conn.peer) === conn) roomDataConnections.delete(conn.peer);
      if (dataConn === conn) {
        dataConn = (typeof allConnections === 'function' ? allConnections()[0] : null) || null;
      }
      if (isHost && conn.peer) {
        for (const [id, m] of roomMembers) if (m.peerId === conn.peer) roomMembers.delete(id);
        broadcastRoomState(); updateParticipantCount();
      } else if (!isHost && conn.peer === 'pli-' + roomCode && !intentionalHangup &&
                 !approvalRefusedPending && !waitingForApproval) {
        handleHostLost('canal hôte fermé');
      }
    });
    conn.on('error', e => console.warn('Data mesh', e));
  };

  /* ----------------------------------------------------------
     2. HÔTE : demande bien visible et persistante
        « [pseudo] veut rejoindre » + Accepter / Refuser
     ---------------------------------------------------------- */
  const seenPending = new Set();
  window.renderApprovalQueue = function () {
    let box = $('approvalQueue');
    if (!box) {
      box = document.createElement('aside');
      box.id = 'approvalQueue';
      box.className = 'approval-queue';
      box.setAttribute('aria-live', 'assertive');
      document.body.append(box);
    }
    box.replaceChildren();
    const items = (typeof approvalPendingEntries === 'function' && isHost)
      ? approvalPendingEntries().map(([, v]) => v) : [];
    if (typeof renderPendingApprovals === 'function') {
      try { renderPendingApprovals(); } catch (_) {}
    }
    if (!items.length) { box.classList.add('hidden'); seenPending.clear(); return; }
    box.classList.remove('hidden');
    const heading = document.createElement('strong');
    heading.textContent = items.length > 1
      ? L(items.length + ' personnes veulent rejoindre', items.length + ' people want to join')
      : L('Une personne veut rejoindre', 'Someone wants to join');
    box.append(heading);
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'approval-item';
      const av = document.createElement('span');
      av.className = 'approval-av';
      av.textContent = (item.name || '?')[0].toUpperCase();
      const label = document.createElement('span');
      label.className = 'approval-name';
      label.textContent = L(item.name + ' veut rejoindre l’appel',
                            item.name + ' wants to join the call');
      const actions = document.createElement('span');
      actions.className = 'approval-actions';
      const ok = document.createElement('button');
      ok.type = 'button'; ok.className = 'approval-accept';
      ok.textContent = L('Accepter', 'Accept');
      ok.onclick = () => approveJoin(item.member);
      const no = document.createElement('button');
      no.type = 'button'; no.className = 'approval-reject';
      no.textContent = L('Refuser', 'Decline');
      no.onclick = () => rejectJoin(item.member);
      actions.append(ok, no);
      row.append(av, label, actions);
      box.append(row);
      if (!seenPending.has(item.member)) {
        seenPending.add(item.member);
        try { if (typeof approvalTone === 'function') approvalTone(); } catch (_) {}
        try { if (navigator.vibrate) navigator.vibrate(120); } catch (_) {}
      }
    }
    // Badge sur Participants, en plus de la carte (pas à sa place).
    const btn = $('btnPeople');
    if (btn) {
      let badge = btn.querySelector('.approval-count');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'approval-count';
        btn.append(badge);
      }
      badge.textContent = String(items.length);
      badge.classList.remove('hidden');
    }
  };

  /* ----------------------------------------------------------
     3. INVITÉ : « En attente de la réponse de l'autre… »
        persistante, annuler, timeout + relance, refus clair
     ---------------------------------------------------------- */
  let waitTimer = null;
  function waitingEl() {
    let el = $('waitingApproval');
    if (!el || !el.querySelector('.wait-card')) {
      if (el) el.remove();
      el = document.createElement('div');
      el.id = 'waitingApproval';
      el.className = 'approval-wait hidden';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.innerHTML =
        '<div class="wait-card">' +
          '<div class="wait-spinner" aria-hidden="true"></div>' +
          '<h2 class="wait-title"></h2>' +
          '<p class="wait-sub"></p>' +
          '<div class="wait-actions">' +
            '<button type="button" class="btn primary wait-retry hidden"></button>' +
            '<button type="button" class="btn wait-cancel"></button>' +
          '</div>' +
        '</div>';
      document.body.append(el);
      el.querySelector('.wait-cancel').onclick = () => { hideWaiting(); hangup(); };
      el.querySelector('.wait-retry').onclick = () => retryJoinRequest();
    }
    return el;
  }
  function showWaiting(state, message) {
    const el = waitingEl();
    const title = el.querySelector('.wait-title');
    const sub = el.querySelector('.wait-sub');
    const retry = el.querySelector('.wait-retry');
    const cancel = el.querySelector('.wait-cancel');
    el.classList.remove('hidden');
    retry.classList.add('hidden');
    cancel.textContent = L('Annuler', 'Cancel');
    if (state === 'waiting') {
      title.textContent = L('En attente de la réponse de l’autre…',
                            'Waiting for the other person to respond…');
      sub.textContent = L('L’organisateur doit accepter votre demande. Ne fermez pas cette page.',
                          'The organiser needs to accept your request. Keep this page open.');
      clearTimeout(waitTimer);
      waitTimer = setTimeout(() => {
        if (typeof waitingForApproval !== 'undefined' && waitingForApproval) showWaiting('timeout');
      }, 20000);
    } else if (state === 'timeout') {
      title.textContent = L('Toujours en attente…', 'Still waiting…');
      sub.textContent = L('L’organisateur n’a pas encore répondu. Vous pouvez relancer la demande ou annuler.',
                          'The organiser has not responded yet. You can send the request again or cancel.');
      retry.textContent = L('Relancer la demande', 'Send request again');
      retry.classList.remove('hidden');
    } else if (state === 'refused') {
      clearTimeout(waitTimer);
      title.textContent = L('Demande refusée', 'Request declined');
      sub.textContent = message || L('L’organisateur a refusé votre demande d’accès.',
                                     'The organiser declined your join request.');
      cancel.textContent = L('Retour à l’accueil', 'Back to home');
    }
  }
  function hideWaiting() {
    clearTimeout(waitTimer);
    const el = $('waitingApproval');
    if (el) el.classList.add('hidden');
  }
  function retryJoinRequest() {
    approvalRequestSettled = false; approvalRequestSent = false;
    if (typeof waitingForApproval !== 'undefined') waitingForApproval = true;
    showWaiting('waiting');
    const hostId = 'pli-' + roomCode;
    if (dataConn && dataConn.open) {
      try { dataConn.send({ type: 'join-request', member: localMemberId, name: myName }); return; }
      catch (_) {}
    }
    if (peer && !peer.destroyed) connectToHost(hostId);
  }
  window.ensureWaitingScreen = waitingEl;
  window.setWaitingApproval = function (on) {
    if (typeof waitingForApproval !== 'undefined') waitingForApproval = !!on;
    if (on) showWaiting('waiting'); else hideWaiting();
  };

  // Refus hôte : écran clair qui reste, pas un toast + retour forcé.
  // Acceptation : on masque l'attente puis on laisse le flux existant.
  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    handleRoomData = function (d, conn) {
      if (d && d.type === 'join-refused' && !isHost) {
        if (typeof approvalRefusedPending !== 'undefined') approvalRefusedPending = true;
        if (typeof waitingForApproval !== 'undefined') waitingForApproval = false;
        showWaiting('refused', d.message);
        // Refus définitif : caméra/micro ne restent pas allumés
        // derrière l'écran de refus.
        try { if (localStream) localStream.getTracks().forEach(t => t.stop()); } catch (_) {}
        try { if (peer && !peer.destroyed) peer.destroy(); } catch (_) {}
        return;
      }
      if (d && d.type === 'join-approved' && !isHost) hideWaiting();
      // La garde d'approbation de call-ui rejette côté hôte tout paquet
      // sans champ member : or chat/emoji/fichiers n'en portent pas tous.
      // Un pair déjà membre de la salle est identifié par sa connexion.
      if (isHost && d && !d.member && conn && conn.peer) {
        const member = [...roomMembers.values()].find(m => m.peerId === conn.peer);
        if (member) d = { ...d, member: member.id };
      }
      return _handleRoomData(d, conn);
    };
  }
  // Nouvelle tentative = nouvel état d'approbation propre.
  if (typeof connectToHost === 'function') {
    const _connectToHost = connectToHost;
    connectToHost = function (hostId) {
      approvalRequestSettled = false; approvalRequestSent = false;
      return _connectToHost(hostId);
    };
  }
  if (typeof hangup === 'function') {
    const _hangup = hangup;
    hangup = function () {
      // Prévenir tout le monde du départ (l'ancien code ne prévenait
      // qu'une seule connexion, l'hôte gardait un membre fantôme).
      if (!isHost && localMemberId) {
        for (const conn of roomDataConnections.values()) {
          try { if (conn.open) conn.send({ type: 'member-left', member: localMemberId }); } catch (_) {}
        }
      }
      hideWaiting();
      approvalRequestSettled = false; approvalRequestSent = false;
      joinConfirmed = false;
      const box = $('approvalQueue');
      if (box) box.classList.add('hidden');
      const badge = document.querySelector('#btnPeople .approval-count');
      if (badge) badge.classList.add('hidden');
      return _hangup.apply(this, arguments);
    };
  }

  /* ----------------------------------------------------------
     4. DOUBLE APPEL MÉDIA + GARDE D'ACCEPTATION
        L'hôte n'initie jamais le mesh (les invités l'appellent,
        les invités se maillent entre eux par ordre croissant).
        Un appel mesh fermé trop tôt (membre pas encore connu)
        est relancé, au lieu d'être perdu.
     ---------------------------------------------------------- */
  if (typeof ensurePeerMesh === 'function') {
    const _ensurePeerMesh = ensurePeerMesh;
    ensurePeerMesh = function () {
      if (!peer || peer.destroyed || !localStream || isHost) return;
      const hostId = 'pli-' + roomCode;
      const self = roomMembers.get(localMemberId);
      for (const m of roomMembers.values()) {
        if (!m.peerId || m.id === localMemberId || m.peerId === peer.id) continue;
        if (m.peerId === hostId) continue;              // l'hôte : déjà appelé directement
        if (typeof meshCalls !== 'undefined' && meshCalls.has(m.peerId)) continue;
        if (self && Number(self.order) > Number(m.order)) continue; // l'autre initie
        try {
          const c = peer.connect(m.peerId, { reliable: true });
          c._meshDirect = true;
          setupData(c);
          const call = peer.call(m.peerId, localStream);
          if (call) { meshCalls.set(m.peerId, call); attachRemote(call); }
        } catch (e) { console.warn('Mesh pair creation failed', e); }
      }
    };
  }
  window.canAcceptPeerCall = function (peerId) {
    if (!isHost && peerId === 'pli-' + roomCode) return true;
    if ([...roomMembers.values()].some(m => m.peerId === peerId && m.id !== localMemberId)) return true;
    // Course approbation/appel : l'invité approuvé appelle avant que
    // l'enregistrement soit visible partout.
    if (typeof approvalRegistry !== 'undefined' &&
        [...approvalRegistry.values()].some(x => x.peerId === peerId && x.state === 'approved')) return true;
    return false;
  };
  if (typeof attachRemote === 'function') {
    const _attachRemote = attachRemote;
    attachRemote = function (call) {
      const r = _attachRemote.apply(this, arguments);
      if (call && call.peer && call.peer !== 'pli-' + roomCode && !isHost) {
        let retries = 0;
        call.on('close', () => {
          if (intentionalHangup || retries >= 3) return;
          const member = [...roomMembers.values()].find(m => m.peerId === call.peer);
          if (!member || !peer || peer.destroyed || !localStream) return;
          retries++;
          setTimeout(() => {
            if (intentionalHangup || !peer || peer.destroyed) return;
            if (typeof meshCalls !== 'undefined' && meshCalls.has(call.peer)) return;
            try {
              const again = peer.call(call.peer, localStream);
              if (again) { meshCalls.set(call.peer, again); attachRemote(again); }
            } catch (_) {}
          }, 1500 * retries);
        });
      }
      syncStageLayout();
      return r;
    };
  }

  /* ----------------------------------------------------------
     5. POP-UP PSEUDO (lien d'invitation et jonction par code)
     ---------------------------------------------------------- */
  let joinConfirmed = false;
  function popupEl() { return $('joinPopup'); }
  function openJoinPopup(code) {
    const pop = popupEl();
    if (!pop) return false;
    const nameInput = $('joinPopupName');
    let saved = '';
    try { saved = localStorage.getItem('pliPseudo') || ''; } catch (_) {}
    nameInput.value = ($('name').value || saved || '').trim();
    $('joinPopupMicOff').checked = !!($('micOff') && $('micOff').checked);
    $('joinPopupNoCam').checked = !!($('audioOnly') && $('audioOnly').checked);
    const codeLabel = $('joinPopupCode');
    if (codeLabel) codeLabel.textContent = code
      ? L('Réunion ' + code, 'Meeting ' + code) : '';
    const err = $('joinPopupError');
    if (err) { err.textContent = ''; err.classList.add('hidden'); }
    pop.classList.remove('hidden');
    setTimeout(() => { nameInput.focus(); nameInput.select(); }, 30);
    return true;
  }
  function closeJoinPopup() {
    const pop = popupEl();
    if (pop) pop.classList.add('hidden');
  }
  function confirmJoinPopup() {
    const name = $('joinPopupName').value.trim();
    const err = $('joinPopupError');
    if (!name) {
      if (err) {
        err.textContent = L('Choisissez un pseudo pour rejoindre.',
                            'Choose a name to join.');
        err.classList.remove('hidden');
      }
      $('joinPopupName').focus();
      return;
    }
    $('name').value = name;
    if ($('micOff')) $('micOff').checked = $('joinPopupMicOff').checked;
    if ($('audioOnly')) $('audioOnly').checked = $('joinPopupNoCam').checked;
    try { localStorage.setItem('pliPseudo', name); } catch (_) {}
    closeJoinPopup();
    joinConfirmed = true;
    joinRoom();
  }
  window.openJoinPopup = openJoinPopup;
  window.closeJoinPopup = closeJoinPopup;
  window.confirmJoinPopup = confirmJoinPopup;

  if (typeof joinRoom === 'function') {
    const _joinRoom = joinRoom;
    joinRoom = function () {
      if (!joinConfirmed) {
        const code = typeof normalizeRoomCode === 'function'
          ? normalizeRoomCode($('code').value) : '';
        if (typeof isValidRoomCode === 'function' && !isValidRoomCode(code)) {
          return _joinRoom.apply(this, arguments); // erreur de code claire, sans pop-up
        }
        if (openJoinPopup(code)) return;
      }
      joinConfirmed = false;
      return _joinRoom.apply(this, arguments);
    };
  }
  document.addEventListener('DOMContentLoaded', () => {
    const pop = popupEl();
    if (pop) {
      pop.addEventListener('click', (e) => { if (e.target === pop) closeJoinPopup(); });
      $('joinPopupName').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirmJoinPopup(); }
        if (e.key === 'Escape') closeJoinPopup();
      });
    }
    // Lien d'invitation : petite fenêtre pseudo d'emblée, comme Meet.
    const q = new URLSearchParams(location.search);
    const room = q.get('room');
    if (room) {
      const code = (typeof normalizeRoomCode === 'function'
        ? normalizeRoomCode(room) : room.toUpperCase()).slice(0, 6);
      if ($('code')) $('code').value = code;
      if (typeof isValidRoomCode === 'function' && isValidRoomCode(code)) {
        setTimeout(() => openJoinPopup(code), 60);
      }
    }
    syncStageLayout();
  });

  /* ----------------------------------------------------------
     6. DISPOSITION : face au plus grand, grille à plusieurs
        1 distant : plein écran bord à bord, aperçu local en coin.
        2+ distants : grille équilibrée (total avec soi-même),
        noms + micro coupé, personne qui parle mise en avant.
     ---------------------------------------------------------- */
  function gridShape(total) {
    if (total <= 2) return [1, 1];
    if (total <= 4) return [2, 2];
    if (total <= 6) return [3, 2];
    if (total <= 9) return [3, 3];
    if (total <= 12) return [4, 3];
    return [4, Math.ceil(total / 4)];
  }
  function syncStageLayout() {
    const stage = $('stage');
    if (!stage) return;
    const tiles = [...stage.querySelectorAll('.remote-mesh-tile')];
    stage.dataset.remoteCount = String(tiles.length);
    // Noms à jour sur chaque tuile
    for (const tile of tiles) {
      const member = [...roomMembers.values()].find(m => m.peerId === tile.dataset.peer);
      const label = tile.querySelector('.label');
      if (label && member && member.name) label.textContent = member.name;
      const avatar = tile.querySelector('.avatar');
      if (avatar && member && member.name) avatar.textContent = member.name[0].toUpperCase();
    }
    const screenTiles = stage.querySelectorAll(
      '.remote-screen-tile,.self-screen-tile').length;
    if (tiles.length <= 1) {
      stage.classList.remove('stage-grid');
      // Épinglage multiple : tile-layout.js possède les templates,
      // ne pas les effacer sous lui (clignotement toutes les 2 s).
      if (!stage.classList.contains('stage-multi-pin')) {
        stage.style.gridTemplateColumns = '';
        stage.style.gridTemplateRows = '';
      }
      return;
    }
    const [cols, rows] = gridShape(tiles.length + screenTiles + 1); // + partage + soi-même
    stage.classList.add('stage-grid');
    stage.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0,1fr))';
    stage.style.gridTemplateRows = 'repeat(' + rows + ', minmax(0,1fr))';
  }
  window.syncStageLayout = syncStageLayout;
  document.addEventListener('DOMContentLoaded', () => {
    const stage = $('stage');
    if (stage && window.MutationObserver) {
      new MutationObserver(() => syncStageLayout())
        .observe(stage, { childList: true });
    }
    setInterval(syncStageLayout, 2000);
    startSpeakerWatch();
  });

  // Personne active : niveau audio de chaque flux distant.
  const analysers = new Map();
  function startSpeakerWatch() {
    setInterval(() => {
      try {
        if (typeof meshStreams === 'undefined' || !meshStreams.size) return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!startSpeakerWatch.ctx) startSpeakerWatch.ctx = new AC();
        const ctx = startSpeakerWatch.ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        for (const [pid, stream] of meshStreams) {
          if (!stream || !stream.getAudioTracks().length) continue;
          let rec = analysers.get(pid);
          if (!rec || rec.stream !== stream) {
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            src.connect(analyser);
            rec = { stream, analyser, data: new Uint8Array(analyser.frequencyBinCount) };
            analysers.set(pid, rec);
          }
          rec.analyser.getByteTimeDomainData(rec.data);
          let peak = 0;
          for (const v of rec.data) peak = Math.max(peak, Math.abs(v - 128) / 128);
          const tile = document.querySelector('.remote-mesh-tile[data-peer="' + CSS.escape(pid) + '"]');
          if (tile) tile.classList.toggle('speaking', peak > 0.08);
        }
        for (const pid of [...analysers.keys()]) {
          if (!meshStreams.has(pid)) analysers.delete(pid);
        }
      } catch (_) {}
    }, 300);
  }

  // Exposé pour les tests locaux (aucun secret).
  window.__pliJoinFlow = { openJoinPopup, confirmJoinPopup, showWaiting, hideWaiting, gridShape, syncStageLayout };
})();
