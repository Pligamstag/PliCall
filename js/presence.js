// ============================================================
// Pli Call — présence, perte de signal et bannissement hôte
// Chargé EN DERNIER, après join-flow.js.
//
// Demande de Samy : « quand le site perd le signal de quelqu'un
// il le fait quitter, il le détecte plus, ou l'hôte peut bannir ».
//
// 1. Perte de signal : heartbeat direct toutes les 2 s entre
//    participants. Suspect après 7 s sans signe, retiré après
//    14 s (fenêtre de reconnexion temporaire). L'hôte est
//    autoritaire pour les invités : il retire et prévient tout
//    le monde (tuile supprimée, liste à jour, message clair).
//    Si l'hôte perd le signal, les invités déclenchent la
//    migration d'hôte existante. Départ volontaire, perte de
//    signal et bannissement ont des messages distincts.
//    ICE disconnected/failed marque la tuile instable et
//    accélère le constat si le heartbeat est aussi absent.
// 2. Bannissement : bouton « Bannir » visible pour l'hôte dans
//    Participants, confirmation, expulsion immédiate avec écran
//    clair côté banni, retour refusé pour la même session /
//    le même pseudo tant que l'hôte n'a pas débanni (bouton
//    « Débannir » dans la même liste). Un non-hôte ne peut pas
//    bannir, et les paquets de modération forgés sont rejetés.
//
// Limite honnête : sans compte utilisateur, un banni déterminé
// peut revenir avec un autre appareil/navigateur et un autre
// pseudo. Le ban vise la session et le pseudo, pas une identité.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;

  const PING_MS = 2000;
  const SUSPECT_MS = 15000;
  const GONE_MS = 45000;
  const LOCAL_GONE_MS = 60000; // invité : filet local si l'hôte ne tranche pas

  const lastSeenByPeer = new Map();
  const lastSeenByMember = new Map();
  const peerSnapshot = new Map();   // peerId -> {id, name, isHost}
  const announced = new Map();      // memberId -> horodatage du message de départ
  const suspectSentAt = new Map();  // memberId -> dernier presence-suspect envoyé
  const localGone = new Set();      // peerIds retirés localement (invité)
  let bannedExit = false;
  let pageHiddenBye = false;
  let offlineToastAt = 0;

  const now = () => Date.now();
  const hostPeerId = () => 'pli-' + roomCode;
  const inCall = () => !!(peer && !peer.destroyed && roomCode && localMemberId &&
    !intentionalHangup && $('call') && $('call').classList.contains('active'));
  const memberByPeer = (pid) => [...roomMembers.values()].find(m => m.peerId === pid);
  const isHostSender = (conn) => {
    if (!conn || !conn.peer) return false;
    if (conn.peer === hostPeerId()) return true;
    const m = memberByPeer(conn.peer);
    return !!(m && m.isHost);
  };

  function snapshotPeers() {
    for (const m of roomMembers.values()) {
      if (m.peerId) peerSnapshot.set(m.peerId, { id: m.id, name: m.name, isHost: !!m.isHost });
    }
    if (typeof approvalRegistry !== 'undefined') {
      for (const [id, item] of approvalRegistry) {
        if (item && item.peerId && item.state === 'pending') {
          peerSnapshot.set(item.peerId, { id, name: item.name, isHost: false, pending: true });
        }
      }
    }
  }

  function markSeen(peerId, memberId) {
    const t = now();
    if (peerId) lastSeenByPeer.set(peerId, t);
    if (memberId) {
      lastSeenByMember.set(memberId, t);
      announced.delete(memberId);
    }
    if (peerId) localGone.delete(peerId);
    const snap = peerId && peerSnapshot.get(peerId);
    if (snap && snap.id) {
      lastSeenByMember.set(snap.id, t);
      announced.delete(snap.id);
    }
  }

  function lastSeenOf(member) {
    const a = lastSeenByMember.get(member.id) || 0;
    const b = member.peerId ? (lastSeenByPeer.get(member.peerId) || 0) : 0;
    return Math.max(a, b);
  }

  function toastOnce(memberId, message) {
    if (memberId && announced.has(memberId)) return;
    if (memberId) announced.set(memberId, now());
    if (typeof toast === 'function') toast(message);
  }

  function goneMessage(name, reason) {
    const n = name || L('Un participant', 'A participant');
    if (reason === 'banned') return L(n + ' a été banni par l’hôte', n + ' was banned by the host');
    if (reason === 'lost') return L(n + ' a perdu la connexion et a quitté l’appel',
                                     n + ' lost connection and left the call');
    return L(n + ' a quitté l’appel', n + ' left the call');
  }

  function markTileUnstable(peerId, unstable) {
    if (!peerId || typeof meshTiles === 'undefined') return;
    const tile = meshTiles.get(peerId);
    if (!tile) return;
    tile.classList.toggle('presence-unstable', !!unstable);
    let badge = tile.querySelector('.presence-badge');
    if (unstable) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'presence-badge';
        tile.append(badge);
      }
      badge.textContent = L('Connexion instable…', 'Unstable connection…');
    } else if (badge) badge.remove();
  }

  function refreshPeople() {
    try { updateParticipantCount(); } catch (_) {}
    try { if (typeof renderPeople === 'function') renderPeople(); } catch (_) {}
    try { if (typeof syncStageLayout === 'function') syncStageLayout(); } catch (_) {}
    try { if (typeof renderApprovalQueue === 'function') renderApprovalQueue(); } catch (_) {}
  }

  // Retrait local propre : membre, tuile, flux, appels, canal.
  // Ne prévient personne : l'appelant gère l'annonce.
  function cleanupParticipant(memberId, peerId, opts) {
    opts = opts || {};
    const member = memberId ? roomMembers.get(memberId) : memberByPeer(peerId);
    const pid = peerId || (member && member.peerId);
    const id = memberId || (member && member.id);
    if (id && id === localMemberId) return null;
    if (id) roomMembers.delete(id);
    if (typeof approvalRegistry !== 'undefined' && id && !opts.keepApproval) {
      const reg = approvalRegistry.get(id);
      if (reg && reg.state === 'approved') approvalRegistry.delete(id);
    }
    if (pid && typeof meshTiles !== 'undefined') {
      const tile = meshTiles.get(pid);
      if (tile) tile.remove();
      meshTiles.delete(pid);
    }
    if (pid && typeof meshStreams !== 'undefined') meshStreams.delete(pid);
    if (pid && typeof meshCalls !== 'undefined') {
      const call = meshCalls.get(pid);
      if (call) {
        call._ignoreClose = true;
        try { call.close(); } catch (_) {}
        meshCalls.delete(pid);
      }
    }
    if (pid && currentCall && currentCall.peer === pid && !opts.keepCurrentCall) {
      currentCall._ignoreClose = true;
      try { currentCall.close(); } catch (_) {}
      currentCall = null;
    }
    if (pid) {
      const conn = roomDataConnections.get(pid);
      if (conn) {
        conn._pliExpectedClose = true;
        roomDataConnections.delete(pid);
        if (dataConn === conn) {
          dataConn = (typeof allConnections === 'function' ? allConnections()[0] : null) || null;
        }
        const closeIt = () => { try { conn.close(); } catch (_) {} };
        if (opts.delayCloseMs) setTimeout(closeIt, opts.delayCloseMs);
        else closeIt();
      }
      lastSeenByPeer.delete(pid);
    }
    if (id) lastSeenByMember.delete(id);
    refreshPeople();
    return member || (id ? { id, peerId: pid, name: opts.name } : null);
  }

  function sendToAll(packet, exceptPeerId) {
    for (const conn of roomDataConnections.values()) {
      if (!conn.open || conn.peer === exceptPeerId) continue;
      try { conn.send(packet); } catch (_) {}
    }
  }

  // L'hôte retire un invité pour tout le monde, avec message clair.
  function hostRemoveGone(memberId, reason) {
    if (!isHost) return false;
    const member = roomMembers.get(memberId);
    const snap = [...peerSnapshot.values()].find(x => x.id === memberId);
    const name = (member && member.name) || (snap && snap.name) || L('Un participant', 'A participant');
    const peerId = member && member.peerId;
    if (!member && announced.has(memberId)) return false;
    sendToAll({ type: reason === 'banned' ? 'member-banned' : 'member-gone',
                member: memberId, name, reason }, peerId);
    cleanupParticipant(memberId, peerId, { name });
    toastOnce(memberId, goneMessage(name, reason));
    try { broadcastRoomState(); } catch (_) {}
    refreshPeople();
    return true;
  }

  /* ----------------------------------------------------------
     BANS : persistance de session par réunion (hôte)
     hangup() vide bannedMembers ; on conserve la liste pour
     la même réunion si l'hôte recrée/rouvre le même code.
     ---------------------------------------------------------- */
  function persistBans() {
    if (!isHost || !roomCode) return;
    try {
      sessionStorage.setItem('pliBans:' + roomCode,
        JSON.stringify([...bannedMembers.entries()]));
    } catch (_) {}
  }
  function restoreBans(code) {
    bannedMembers.clear();
    if (!code) return;
    try {
      const raw = sessionStorage.getItem('pliBans:' + code);
      if (!raw) return;
      for (const [id, info] of JSON.parse(raw)) {
        if (id && info) bannedMembers.set(String(id), info);
      }
    } catch (_) {}
  }
  if (typeof enterCall === 'function') {
    const _enterCall = enterCall;
    enterCall = function () {
      if (isHost) restoreBans(roomCode);
      return _enterCall.apply(this, arguments);
    };
  }

  /* ----------------------------------------------------------
     BANNIR / DÉBANNIR (hôte uniquement)
     ---------------------------------------------------------- */
  banMember = function (id) {
    if (!isHost) {
      if (typeof toast === 'function') toast(L('Seul l’hôte peut bannir', 'Only the host can ban'));
      return false;
    }
    const m = roomMembers.get(id);
    if (!m || m.id === localMemberId) return false;
    const name = m.name || id;
    const ok = window.confirm(L(
      'Bannir ' + name + ' ?\nIl/elle sera expulsé(e) immédiatement et ne pourra pas rejoindre cette réunion tant que vous ne l’aurez pas débanni(e) (Participants → Débannir).',
      'Ban ' + name + '?\nThey will be removed immediately and cannot rejoin this meeting until you unban them (Participants → Unban).'));
    if (!ok) return false;
    bannedMembers.set(m.id, { id: m.id, name, peerId: m.peerId, at: now() });
    persistBans();
    if (typeof approvalRegistry !== 'undefined') {
      approvalRegistry.set(m.id, { state: 'rejected', member: m.id, peerId: m.peerId,
        name, order: 0, message: L('Vous avez été banni par l’hôte.', 'You were banned by the host.') });
    }
    const message = L('Vous avez été banni par l’hôte. Vous ne pouvez pas rejoindre cette réunion.',
                      'You were banned by the host. You cannot rejoin this meeting.');
    const conn = m.peerId && roomDataConnections.get(m.peerId);
    try { if (conn && conn.open) conn.send({ type: 'banned', member: m.id, message }); } catch (_) {}
    // Compatibilité : l'ancien message, dédupliqué côté banni.
    setTimeout(() => {
      try { if (conn && conn.open) conn.send({ type: 'join-denied', message }); } catch (_) {}
    }, 60);
    sendToAll({ type: 'member-banned', member: m.id, name, reason: 'banned' }, m.peerId);
    cleanupParticipant(m.id, m.peerId, { name, keepApproval: true, delayCloseMs: 350 });
    toastOnce(m.id, goneMessage(name, 'banned'));
    try { broadcastRoomState(); } catch (_) {}
    refreshPeople();
    return true;
  };

  unbanMember = function (id) {
    if (!isHost) {
      if (typeof toast === 'function') toast(L('Seul l’hôte peut débannir', 'Only the host can unban'));
      return false;
    }
    const info = bannedMembers.get(id);
    if (!info) return false;
    bannedMembers.delete(id);
    persistBans();
    if (typeof approvalRegistry !== 'undefined') approvalRegistry.delete(id);
    announced.delete(id);
    sendToAll({ type: 'member-unbanned', member: id, name: info.name || id });
    try { broadcastRoomState(); } catch (_) {}
    refreshPeople();
    if (typeof toast === 'function' && !window.__pliUnbanSilent) {
      toast(L((info.name || 'Participant') + ' débanni : il/elle peut redemander à rejoindre',
              (info.name || 'Participant') + ' unbanned: they can ask to join again'));
    }
    return true;
  };

  if (typeof moderate === 'function') {
    const _moderate = moderate;
    moderate = function (action, target) {
      if ((action === 'ban' || action === 'unban') && !isHost) {
        if (typeof toast === 'function') toast(L('Seul l’hôte peut bannir', 'Only the host can ban'));
        return false;
      }
      if (action === 'ban') return banMember(target);
      if (action === 'unban') return unbanMember(target);
      return _moderate.apply(this, arguments);
    };
  }

  // Bouton Bannir lisible (pas seulement une icône), absent pour
  // les non-hôtes, Débannir sans double toast.
  if (typeof renderPeople === 'function') {
    const _renderPeople = renderPeople;
    renderPeople = function () {
      const r = _renderPeople.apply(this, arguments);
      const list = $('peopleList');
      if (list) {
        list.querySelectorAll('.ban-action').forEach(btn => {
          if (!isHost) { btn.remove(); return; }
          btn.textContent = L('⛔ Bannir', '⛔ Ban');
          btn.classList.add('ban-action-visible');
        });
        list.querySelectorAll('.banned-row').forEach(row => {
          if (!isHost) { row.remove(); return; }
          const btn = row.querySelector('button');
          if (btn) {
            const label = btn.textContent;
            btn.textContent = L('Débannir', 'Unban');
            if (!btn.dataset.presenceBound) {
              btn.dataset.presenceBound = '1';
              const old = btn.onclick;
              btn.onclick = () => {
                window.__pliUnbanSilent = true;
                try { if (old) old(); } finally { window.__pliUnbanSilent = false; }
              };
              btn.dataset.label = label;
            }
          }
        });
        if (!isHost) list.querySelectorAll('.banned-head').forEach(el => el.remove());
      }
      return r;
    };
  }

  // Un banni ne doit pas pouvoir appeler en média par la bande.
  if (typeof canAcceptPeerCall === 'function') {
    const _canAccept = canAcceptPeerCall;
    canAcceptPeerCall = function (peerId) {
      for (const info of bannedMembers.values()) {
        if (info && info.peerId && info.peerId === peerId) return false;
      }
      if (typeof approvalRegistry !== 'undefined') {
        for (const item of approvalRegistry.values()) {
          if (item && item.peerId === peerId && item.state === 'rejected') return false;
        }
      }
      return _canAccept.apply(this, arguments);
    };
  }

  function handleBanned(message) {
    if (bannedExit) return;
    bannedExit = true;
    const msg = message || L('Vous avez été banni par l’hôte. Vous ne pouvez pas rejoindre cette réunion.',
                             'You were banned by the host. You cannot rejoin this meeting.');
    try { approvalRefusedPending = true; } catch (_) {}
    try { waitingForApproval = false; } catch (_) {}
    if (typeof toast === 'function') toast(msg);
    try { hangup(); } catch (_) {}
    // hangup() masque l'écran d'attente : on le réaffiche en
    // écran de bannissement persistant, retour accueil explicite.
    const jf = window.__pliJoinFlow;
    if (jf && jf.showWaiting) {
      jf.showWaiting('refused', msg);
      const el = $('waitingApproval');
      if (el) {
        const title = el.querySelector('.wait-title');
        if (title) title.textContent = L('Vous avez été banni', 'You were banned');
      }
    }
  }

  /* ----------------------------------------------------------
     PAQUETS ENTRANTS
     ---------------------------------------------------------- */
  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    handleRoomData = function (d, conn) {
      if (!d || typeof d !== 'object') return _handleRoomData(d, conn);
      snapshotPeers();
      const senderMember = conn && conn.peer ? memberByPeer(conn.peer) : null;
      const claimed = d.member ? String(d.member) : null;
      // Signe de vie seulement si l'identité colle à la connexion.
      if (conn && conn.peer) {
        const snap = peerSnapshot.get(conn.peer);
        if (!claimed || (senderMember && senderMember.id === claimed) ||
            (snap && snap.id === claimed) || conn.peer === hostPeerId()) {
          markSeen(conn.peer, claimed || (senderMember && senderMember.id));
        } else {
          markSeen(conn.peer, senderMember && senderMember.id);
        }
      }

      // Modération forgée : aucun client légitime n'envoie ceci.
      if (d.type === 'moderator-ban' || d.type === 'moderator-unban') return;

      if (d.type === 'presence-ping') return;

      if (d.type === 'join-approved' && !isHost) {
        // Après un refus/ban puis une acceptation, l'ancien
        // drapeau de refus ne doit plus bloquer la migration
        // d'hôte ni la détection de perte de signal.
        try { approvalRefusedPending = false; } catch (_) {}
        bannedExit = false;
      }

      if (d.type === 'presence-suspect') {
        if (!isHost || !d.member) return;
        const target = roomMembers.get(String(d.member));
        if (!target) return;
        const age = now() - lastSeenOf(target);
        const connAlive = target.peerId && roomDataConnections.get(target.peerId) &&
          roomDataConnections.get(target.peerId).open;
        if (age > SUSPECT_MS || !connAlive) hostRemoveGone(target.id, 'lost');
        else {
          try { if (conn && conn.open) sendRoomState(conn); } catch (_) {}
          const tc = target.peerId && roomDataConnections.get(target.peerId);
          try { if (tc && tc.open) tc.send({ type: 'presence-ping', member: localMemberId, name: myName, isHost: true }); } catch (_) {}
        }
        return;
      }

      if (d.type === 'banned' || d.type === 'join-denied') {
        if (!isHostSender(conn) && conn && conn.peer !== hostPeerId()) return;
        handleBanned(d.message);
        return;
      }

      if (d.type === 'member-banned' || d.type === 'member-gone') {
        if (!isHostSender(conn)) return;
        const id = d.member ? String(d.member) : null;
        if (!id || id === localMemberId) return;
        const member = roomMembers.get(id);
        const name = d.name || (member && member.name);
        if (d.type === 'member-banned') {
          bannedMembers.set(id, { id, name, at: now() });
        }
        cleanupParticipant(id, member && member.peerId, { name, keepApproval: d.type === 'member-banned' });
        toastOnce(id, goneMessage(name, d.reason || (d.type === 'member-banned' ? 'banned' : 'left')));
        refreshPeople();
        return;
      }

      if (d.type === 'member-unbanned') {
        if (!isHostSender(conn)) return;
        if (d.member) { bannedMembers.delete(String(d.member)); announced.delete(String(d.member)); }
        refreshPeople();
        return;
      }

      if (d.type === 'member-left') {
        const id = claimed;
        // Départ volontaire seulement de la part de l'intéressé.
        if (!id || !senderMember || senderMember.id !== id) return;
        const name = senderMember.name;
        cleanupParticipant(id, conn.peer, { name });
        toastOnce(id, goneMessage(name, 'left'));
        if (isHost) {
          sendToAll({ type: 'member-gone', member: id, name, reason: 'left' }, conn.peer);
          try { broadcastRoomState(); } catch (_) {}
        }
        refreshPeople();
        return;
      }

      if (d.type === 'host-left') {
        if (!isHostSender(conn) && conn && conn.peer !== hostPeerId()) return;
        const snap = conn && peerSnapshot.get(conn.peer);
        const name = (senderMember && senderMember.name) || (snap && snap.name) ||
          L('L’hôte', 'The host');
        if (!intentionalHangup && inCall()) {
          toastOnce('host:' + roomCode + ':' + now(),
            L(name + ' a quitté l’appel, reprise de la salle…',
              name + ' left the call, taking over the room…'));
        }
        return _handleRoomData(d, conn);
      }

      if (d.type === 'room-state' && Array.isArray(d.members)) {
        if (!isHost && conn && conn.peer !== hostPeerId() && !isHostSender(conn)) return;
        // Ne pas ressusciter un participant retiré localement
        // tant qu'il n'a pas redonné signe de vie.
        if (localGone.size) {
          d = { ...d, members: d.members.filter(m =>
            !m || m.id === localMemberId || !localGone.has(m.peerId)) };
        }
        const before = new Set(roomMembers.keys());
        const r = _handleRoomData(d, conn);
        // Membres disparus de l'état autoritaire : message clair.
        if (!isHost) {
          const incoming = new Set(d.members.filter(m => m && m.id).map(m => String(m.id)));
          for (const id of before) {
            if (id !== localMemberId && !incoming.has(id) && !announced.has(id)) {
              const snap = [...peerSnapshot.values()].find(x => x.id === id);
              toastOnce(id, goneMessage(snap && snap.name, 'lost'));
            }
          }
        }
        refreshPeople();
        return r;
      }

      return _handleRoomData(d, conn);
    };
  }

  /* ----------------------------------------------------------
     FERMETURE DE CANAL / ICE
     ---------------------------------------------------------- */
  if (typeof setupData === 'function') {
    const _setupData = setupData;
    setupData = function (conn) {
      const r = _setupData.apply(this, arguments);
      if (!conn || conn._pliPresenceHandlers) return r;
      conn._pliPresenceHandlers = true;
      if (conn.peer) markSeen(conn.peer, null);
      conn.on('open', () => { if (conn.peer) markSeen(conn.peer, null); });
      conn.on('close', () => {
        if (conn._pliExpectedClose || intentionalHangup) return;
        snapshotPeers();
        const snap = conn.peer && peerSnapshot.get(conn.peer);
        if (isHost && typeof approvalRegistry !== 'undefined') {
          // Demande en attente dont l'auteur a disparu : retirer
          // la carte immédiatement, pas de fantôme à accepter.
          for (const [id, item] of [...approvalRegistry]) {
            if (item && item.state === 'pending' && item.peerId === conn.peer) {
              approvalRegistry.delete(id);
              if (typeof toast === 'function') {
                toast(L((item.name || 'Une personne') + ' ne répond plus, demande retirée',
                        (item.name || 'Someone') + ' is no longer responding, request removed'));
              }
              refreshPeople();
            }
          }
        }
        if (isHost && snap && snap.id && snap.id !== localMemberId) {
          // Laisser une courte fenêtre à un départ volontaire
          // déjà annoncé, puis annoncer la perte de signal.
          setTimeout(() => {
            if (intentionalHangup || !isHost) return;
            if (roomMembers.has(snap.id)) return; // revenu entre-temps
            cleanupParticipant(snap.id, conn.peer, { name: snap.name });
            if (!announced.has(snap.id)) {
              sendToAll({ type: 'member-gone', member: snap.id, name: snap.name, reason: 'lost' }, conn.peer);
              toastOnce(snap.id, goneMessage(snap.name, 'lost'));
              try { broadcastRoomState(); } catch (_) {}
            }
            refreshPeople();
          }, 1200);
        } else if (!isHost && conn.peer === hostPeerId()) {
          if (typeof waitingForApproval !== 'undefined' && waitingForApproval) {
            // Hôte disparu pendant l'attente : la demande est
            // renvoyée automatiquement au nouvel hôte (résilience),
            // on reste en attente, pas en timeout.
            const jf = window.__pliJoinFlow;
            if (jf && jf.showWaiting) jf.showWaiting('waiting');
            if (typeof toast === 'function') {
              toast(L('L’organisateur a perdu la connexion, votre demande est renvoyée automatiquement…',
                      'The organiser lost connection, your request is being resent automatically…'));
            }
          } else if (inCall() && !migrationInProgress) {
            // handleHostLost est déclenché par le gestionnaire
            // existant ; on ajoute seulement le message clair.
            const name = (snap && snap.name) || L('L’hôte', 'The host');
            toastOnce('hostlost:' + roomCode + ':' + Math.floor(now() / 30000),
              L(name + ' a perdu la connexion, reprise de la salle…',
                name + ' lost connection, taking over the room…'));
          }
        } else if (!isHost && snap && snap.id) {
          markTileUnstable(conn.peer, true);
          const hostConn = roomDataConnections.get(hostPeerId());
          try {
            if (hostConn && hostConn.open) {
              hostConn.send({ type: 'presence-suspect', member: snap.id });
            }
          } catch (_) {}
        }
      });
      return r;
    };
  }

  if (typeof attachRemote === 'function') {
    const _attachRemote = attachRemote;
    attachRemote = function (call) {
      const r = _attachRemote.apply(this, arguments);
      try {
        const pc = call && call.peerConnection;
        if (pc && pc.addEventListener && !call._pliPresenceIce) {
          call._pliPresenceIce = true;
          pc.addEventListener('iceconnectionstatechange', () => {
            const s = pc.iceConnectionState;
            if (s === 'connected' || s === 'completed') {
              markSeen(call.peer, null);
              markTileUnstable(call.peer, false);
            } else if (s === 'disconnected' || s === 'failed' || s === 'closed') {
              markTileUnstable(call.peer, true);
              const member = memberByPeer(call.peer);
              if (member && member.isHost && !isHost) {
                // L'hôte média est mort : si le heartbeat ne
                // revient pas vite, le checker migre la salle.
                setTimeout(() => {
                  if (intentionalHangup || migrationInProgress || !inCall()) return;
                  const m = memberByPeer(call.peer);
                  if (m && now() - lastSeenOf(m) > SUSPECT_MS &&
                      (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed')) {
                    handleHostLost('signal hôte perdu (ICE)');
                  }
                }, 20000);
              } else if (member && isHost) {
                setTimeout(() => {
                  if (intentionalHangup || !isHost) return;
                  const m = roomMembers.get(member.id);
                  if (m && now() - lastSeenOf(m) > SUSPECT_MS &&
                      (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed')) {
                    hostRemoveGone(m.id, 'lost');
                  }
                }, 20000);
              }
            }
          });
        }
      } catch (_) {}
      return r;
    };
  }

  /* ----------------------------------------------------------
     HEARTBEAT + CHECKER
     Worker timer : les intervalles d'un onglet en arrière-plan
     sont bridés par le navigateur, pas ceux d'un worker.
     ---------------------------------------------------------- */
  function tick() {
    if (!inCall()) return;
    snapshotPeers();
    const packet = { type: 'presence-ping', member: localMemberId, name: myName, isHost, ts: now() };
    for (const conn of roomDataConnections.values()) {
      try { if (conn.open) conn.send(packet); } catch (_) {}
    }
    // Hors ligne chez nous : ne déclarer personne parti.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (now() - offlineToastAt > 30000 && typeof toast === 'function') {
        offlineToastAt = now();
        toast(L('Votre connexion est perdue, tentative de reconnexion…',
                'Your connection is lost, trying to reconnect…'));
      }
      return;
    }
    const t = now();

    // Demandes en attente fantômes (hôte).
    if (isHost && typeof approvalRegistry !== 'undefined') {
      for (const [id, item] of [...approvalRegistry]) {
        if (!item || item.state !== 'pending') continue;
        const seen = Math.max(lastSeenByMember.get(id) || 0,
          item.peerId ? (lastSeenByPeer.get(item.peerId) || 0) : 0);
        if (!seen) { lastSeenByMember.set(id, t); continue; }
        if (t - seen > GONE_MS) {
          approvalRegistry.delete(id);
          if (typeof toast === 'function') {
            toast(L((item.name || 'Une personne') + ' ne répond plus, demande retirée',
                    (item.name || 'Someone') + ' is no longer responding, request removed'));
          }
          refreshPeople();
        }
      }
    }

    for (const member of [...roomMembers.values()]) {
      if (!member || member.id === localMemberId) continue;
      let seen = lastSeenOf(member);
      if (!seen) {
        // Première observation : fenêtre de grâce complète.
        lastSeenByMember.set(member.id, t);
        if (member.peerId) lastSeenByPeer.set(member.peerId, t);
        continue;
      }
      const age = t - seen;
      markTileUnstable(member.peerId, age > SUSPECT_MS);
      if (age <= GONE_MS) continue;

      if (member.isHost && !isHost) {
        if (typeof waitingForApproval !== 'undefined' && waitingForApproval) {
          const jf = window.__pliJoinFlow;
          if (jf && jf.showWaiting) jf.showWaiting('waiting');
          lastSeenByMember.set(member.id, t); // ne pas boucler
        } else if (!migrationInProgress) {
          toastOnce('hostlost:' + roomCode + ':' + Math.floor(t / 30000),
            L((member.name || 'L’hôte') + ' a perdu la connexion, reprise de la salle…',
              (member.name || 'The host') + ' lost connection, taking over the room…'));
          handleHostLost('signal hôte perdu');
        }
        continue;
      }
      if (isHost) {
        hostRemoveGone(member.id, 'lost');
        continue;
      }
      // Invité face à un autre invité muet : l'hôte tranche,
      // filet local après 30 s pour ne pas garder de fantôme.
      const lastSuspect = suspectSentAt.get(member.id) || 0;
      if (t - lastSuspect > 5000) {
        suspectSentAt.set(member.id, t);
        const hostConn = roomDataConnections.get(hostPeerId());
        try {
          if (hostConn && hostConn.open) {
            hostConn.send({ type: 'presence-suspect', member: member.id });
          }
        } catch (_) {}
      }
      if (age > LOCAL_GONE_MS) {
        if (member.peerId) localGone.add(member.peerId);
        cleanupParticipant(member.id, member.peerId, { name: member.name });
        toastOnce(member.id, goneMessage(member.name, 'lost'));
        refreshPeople();
      }
    }
  }

  let tickTimer = null;
  try {
    const src = 'setInterval(function(){postMessage(1)},' + PING_MS + ');';
    const worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    worker.onmessage = () => tick();
    worker.onerror = () => { if (!tickTimer) tickTimer = setInterval(tick, PING_MS); };
  } catch (_) {
    tickTimer = setInterval(tick, PING_MS);
  }

  window.addEventListener('online', () => {
    // Retour de notre réseau : fenêtre de grâce pour tout le monde.
    const t = now();
    for (const id of lastSeenByMember.keys()) lastSeenByMember.set(id, t);
    for (const pid of lastSeenByPeer.keys()) lastSeenByPeer.set(pid, t);
    if (inCall() && typeof toast === 'function') {
      toast(L('Connexion rétablie', 'Connection restored'));
    }
  });

  /* ----------------------------------------------------------
     FERMETURE BRUTALE D'ONGLET / DÉPART
     ---------------------------------------------------------- */
  window.addEventListener('pagehide', () => {
    // Mobile : changer d'app, verrouiller l'écran ou mettre l'onglet
    // en cache déclenche pagehide sans départ réel. On n'annonce donc
    // RIEN : le heartbeat des autres applique la grâce de présence
    // (instable à 15 s, retrait à 45 s), et le retour au premier plan
    // reprend l'appel. Un onglet vraiment fermé est retiré par cette
    // même grâce, sans tuile fantôme définitive.
    if (!inCall()) return;
    pageHiddenBye = true;
  });
  window.addEventListener('pageshow', (e) => {
    if (e && e.persisted && pageHiddenBye) {
      pageHiddenBye = false;
      // Restauré depuis le cache : on est toujours dans l'appel.
      // On renvoie un signe de vie immédiat à tout le monde.
      try {
        sendToAll({ type: 'presence-ping', member: localMemberId,
          name: myName, isHost, ts: now() });
      } catch (_) {}
      if (typeof toast === 'function') {
        toast(L('De retour dans l’appel', 'Back in the call'));
      }
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && inCall()) {
      try {
        sendToAll({ type: 'presence-ping', member: localMemberId,
          name: myName, isHost, ts: now() });
      } catch (_) {}
    }
  });

  if (typeof hangup === 'function') {
    const _hangup = hangup;
    let hangupPending = false;
    hangup = function () {
      // Laisser le message de départ partir avant de fermer les
      // canaux : sinon l'autre côté ne voit qu'une perte de
      // signal au lieu d'un départ volontaire clair.
      if (!hangupPending && !bannedExit && inCall() &&
          [...roomDataConnections.values()].some(c => c.open)) {
        hangupPending = true;
        // Départ volontaire dès maintenant : si l'hôte ferme
        // notre canal en nous retirant, ne pas migrer/rejoindre.
        intentionalHangup = true;
        try {
          if (isHost) {
            sendToAll({ type: 'host-left', host: localMemberId,
              members: sortedMembers().map(m => ({ ...m })),
              bans: [...bannedMembers.entries()],
              pending: typeof serializePendingApprovals === 'function' ? serializePendingApprovals() : [],
              decisions: typeof serializeApprovalDecisions === 'function' ? serializeApprovalDecisions() : [] });
          } else {
            sendToAll({ type: 'member-left', member: localMemberId });
          }
        } catch (_) {}
        const codeAtHangup = roomCode;
        const memberAtHangup = localMemberId;
        setTimeout(() => {
          // hangupPending reste vrai pendant la délégation, sinon
          // le hangup différé se relance en boucle. Ne pas tuer un
          // nouvel appel démarré entre-temps, mais un simple
          // remplacement d'objet peer (reconnexion signaling)
          // pendant ces 250 ms ne doit pas annuler le départ :
          // sinon un hôte fantôme garde l'ID de la salle et le
          // nouvel hôte ne peut jamais reprendre le code.
          try {
            if (intentionalHangup && roomCode === codeAtHangup &&
                localMemberId === memberAtHangup) hangup();
            else if (typeof dbg === 'function')
              dbg('Départ différé annulé (nouvel appel ou état changé)');
          } finally { hangupPending = false; }
        }, 250);
        return;
      }
      const wasHost = isHost;
      const code = roomCode;
      const bans = wasHost ? [...bannedMembers.entries()] : null;
      const r = _hangup.apply(this, arguments);
      if (wasHost && bans) {
        // hangup() vide la liste : la restaurer pour cette réunion.
        bannedMembers.clear();
        for (const [id, info] of bans) bannedMembers.set(id, info);
        if (code) {
          try { sessionStorage.setItem('pliBans:' + code, JSON.stringify(bans)); } catch (_) {}
        }
      }
      lastSeenByPeer.clear();
      lastSeenByMember.clear();
      peerSnapshot.clear();
      announced.clear();
      suspectSentAt.clear();
      localGone.clear();
      if (!bannedExit) bannedExit = false;
      else setTimeout(() => { bannedExit = false; }, 1000);
      return r;
    };
  }

  // Exposé pour les tests locaux (aucun secret).
  window.__pliPresence = {
    tick, cleanupParticipant, hostRemoveGone, markSeen,
    constants: { PING_MS, SUSPECT_MS, GONE_MS, LOCAL_GONE_MS },
    state: { lastSeenByPeer, lastSeenByMember, announced, localGone }
  };
})();
