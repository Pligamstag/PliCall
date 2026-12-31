// ============================================================
// Pli Call — résilience (chargé EN DERNIER, après mirror-topbar.js)
// 30/12/2026, retours réels de Samy :
//  1. Perte de connexion (micro/casque retiré, réseau coupé,
//     onglet en arrière-plan) : le site détecte, essaie de
//     SAUVER l'appel tout seul (reconnexion automatique,
//     délais progressifs), la personne reste dans l'appel.
//     Tuile « Reconnexion… » des deux côtés, bouton
//     « Réessayer » seulement après échec prolongé.
//  2. Retour sans réacceptation : une personne déjà acceptée
//     dans CET appel revient toute seule, sans que l'hôte ait
//     à réaccepter. Système de compte léger : identifiant de
//     session lié à la salle, conservé dans le navigateur,
//     reconnu par l'hôte, transmis au nouvel hôte en cas de
//     migration, effacé/invalide à la fin de l'appel (jeton
//     de session de salle). AUCUNE adresse IP stockée : le
//     jeton fait le même travail, en plus fiable (une IP
//     change, se partage dans un foyer/un lycée, et un
//     navigateur ne peut pas la lire sans serveur).
//     Banni ou refusé : jamais automatique. Nouvel appareil
//     ou navigateur : nouvelle demande normale.
//  3. Connexion de la personne d'en face : indicateur simple
//     sur chaque tuile distante (Bonne / Moyenne / Faible /
//     Reconnexion), détail au survol et dans les statistiques.
//  4. Haut d'écran : carte compacte (plus étirée sur toute la
//     largeur), hauteur réelle mesurée dynamiquement pour que
//     « Retour à la grille », panneaux et cartes ne
//     chevauchent jamais la barre du haut.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;
  const $id = id => document.getElementById(id);
  const now = () => Date.now();
  const hostPeerId = () => 'pli-' + roomCode;
  const inCall = () => !!(typeof roomCode !== 'undefined' && roomCode &&
    $id('call') && $id('call').classList.contains('active') &&
    !intentionalHangup);
  const memberByPeer = pid =>
    [...roomMembers.values()].find(m => m.peerId === pid);

  function randToken() {
    try {
      const a = new Uint8Array(18);
      crypto.getRandomValues(a);
      return [...a].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (_) {
      return 't' + Math.random().toString(36).slice(2) +
        Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
  }

  /* ==========================================================
     2. RETOUR SANS RÉACCEPTATION (compte léger, sans IP)
     ========================================================== */
  const RETURN_TTL_MS = 12 * 60 * 60 * 1000; // filet : 12 h max
  const approvedTokens = new Map();  // member -> {token,name,order,roomSession}
  const candidateTokens = new Map(); // member -> {token,validated,name}
  let hostRoomSession = null;        // jeton de CET appel côté hôte
  let myToken = null;                // mon jeton de retour (invité)
  let myRoomSession = null;          // session de salle où j'ai été accepté
  let approvedOnce = false;          // accepté au moins une fois ici
  let waitingMigration = false;      // demande en attente pendant crash/migration
  let registryHashes = new Map();    // empreintes reçues de l'hôte (survivent à son crash)

  const returnKey = code => 'pliReturn:' + code;
  function loadReturn(code) {
    try {
      const raw = localStorage.getItem(returnKey(code));
      if (!raw) return null;
      const rec = JSON.parse(raw);
      if (!rec || !rec.member || !rec.token) return null;
      if (rec.at && now() - rec.at > RETURN_TTL_MS) {
        localStorage.removeItem(returnKey(code));
        return null;
      }
      return rec;
    } catch (_) { return null; }
  }
  function hashToken(token) {
    // Empreinte du jeton aléatoire : les membres acceptés ne reçoivent
    // que l'empreinte, jamais le jeton de retour des autres.
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    const str = String(token || '');
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
         Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
         Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(36) + '.' + (h1 >>> 0).toString(36);
  }
  function saveReturn() {
    // L'hôte initial aussi : après un crash il revient reconnu.
    if (!roomCode || !localMemberId || !myToken) return;
    try {
      localStorage.setItem(returnKey(roomCode), JSON.stringify({
        member: localMemberId, token: myToken,
        roomSession: myRoomSession, name: myName, at: now()
      }));
    } catch (_) {}
  }
  function clearReturn(code) {
    try { localStorage.removeItem(returnKey(code || roomCode)); } catch (_) {}
    myRoomSession = null;
  }
  function isBannedOrRefused(member, name) {
    if (typeof bannedMembers !== 'undefined') {
      if (bannedMembers.has(member)) return true;
      const norm = s => String(s || '').normalize('NFD')
        .replace(/[̀-ͯ]/g, '').trim().toLocaleLowerCase();
      for (const info of bannedMembers.values()) {
        if (info && info.name && norm(info.name) === norm(name)) return true;
      }
    }
    if (typeof approvalRegistry !== 'undefined') {
      const reg = approvalRegistry.get(member);
      if (reg && reg.state === 'rejected') return true;
    }
    return false;
  }
  function bindApproved(member, token, name, order) {
    if (!member || !token) return;
    approvedTokens.set(member, {
      token, tokenHash: hashToken(token), name: name || '',
      order: Number(order) || 0, roomSession: hostRoomSession
    });
    broadcastReturnRegistry();
  }
  // L'hôte diffuse aux seuls membres acceptés les empreintes de
  // retour (la sienne incluse). Crash sans host-left : le nouvel
  // hôte reconnaît quand même l'ancien hôte et les acceptés.
  let registryTimer = null;
  function broadcastReturnRegistry() {
    if (!isHost || !hostRoomSession) return;
    clearTimeout(registryTimer);
    registryTimer = setTimeout(() => {
      if (!isHost) return;
      importRegistryHashes(); // propagation après migration
      const entries = [...approvedTokens.entries()].slice(0, 60)
        .map(([member, r]) => ({
          member, hash: r.tokenHash || hashToken(r.token),
          name: r.name || '', order: r.order || 0
        }));
      if (!entries.length) return;
      const packet = { type: 'return-registry',
                       roomSession: hostRoomSession, entries };
      const memberPeers = new Set([...roomMembers.values()]
        .map(m => m.peerId).filter(Boolean));
      roomDataConnections.forEach((conn, peerId) => {
        if (!memberPeers.has(peerId)) return; // jamais en attente
        try { if (conn.open) conn.send(packet); } catch (_) {}
      });
    }, 60);
  }
  function importRegistryHashes() {
    if (!isHost || !registryHashes.size) return;
    registryHashes.forEach((r, member) => {
      if (!approvedTokens.has(member)) {
        approvedTokens.set(member, {
          token: null, tokenHash: r.hash, name: r.name || '',
          order: r.order || 0, roomSession: hostRoomSession
        });
      }
    });
  }
  // Reconnu = déjà accepté dans cet appel, même jeton, même
  // session de salle, ni banni ni refusé.
  function recognized(member, token, roomSession) {
    if (!member || !token) return false;
    importRegistryHashes();
    const rec = approvedTokens.get(member);
    if (!rec) return false;
    if (rec.token !== token &&
        !(rec.tokenHash && rec.tokenHash === hashToken(token)))
      return false;
    if (rec.roomSession && hostRoomSession &&
        rec.roomSession !== hostRoomSession) return false;
    if (roomSession && hostRoomSession && roomSession !== hostRoomSession)
      return false;
    return true;
  }
  function autoApprove(member, conn, name, token) {
    if (!isHost || intentionalHangup) return false; // hôte en départ : le nouvel hôte reconnaîtra
    if (isBannedOrRefused(member, name)) return false;
    const prior = approvedTokens.get(member);
    const known = roomMembers.get(member);
    // Retour après crash sous un nouveau peerId : nettoyer
    // l'ancienne tuile/appel du même membre (pas de fantôme,
    // pas de double hôte).
    if (known && known.peerId && conn && known.peerId !== conn.peer) {
      const oldPeer = known.peerId;
      try {
        const oldTile = meshTiles.get(oldPeer);
        if (oldTile) oldTile.remove();
        meshTiles.delete(oldPeer);
      } catch (_) {}
      try { meshStreams.delete(oldPeer); } catch (_) {}
      try {
        const oldCall = meshCalls.get(oldPeer);
        if (oldCall) { meshCalls.delete(oldPeer); oldCall._ignoreClose = true; oldCall.close(); }
      } catch (_) {}
      try {
        if (currentCall && currentCall.peer === oldPeer) {
          currentCall._ignoreClose = true; currentCall.close(); currentCall = null;
        }
      } catch (_) {}
      try { roomDataConnections.delete(oldPeer); } catch (_) {}
    }
    const rec = {
      id: member, peerId: conn && conn.peer,
      name: String(name || (prior && prior.name) ||
        (known && known.name) || 'Anonyme').slice(0, 80),
      isHost: false,
      order: Number((prior && prior.order) || (known && known.order)) ||
        ++nextJoinOrder
    };
    roomMembers.set(member, rec);
    nextJoinOrder = Math.max(nextJoinOrder, rec.order);
    if (typeof approvalRegistry !== 'undefined') {
      approvalRegistry.set(member, {
        state: 'approved', member, peerId: rec.peerId,
        name: rec.name, order: rec.order, message: ''
      });
    }
    if (token && String(token).length >= 16) bindApproved(member, token, rec.name, rec.order);
    candidateTokens.delete(member);
    try {
      if (conn && conn.open) conn.send({
        type: 'join-approved', member, host: (peer && peer.id) || hostPeerId(),
        order: rec.order, roomSession: hostRoomSession, returning: true
      });
    } catch (_) {}
    if (typeof dbg === 'function')
      dbg('Retour reconnu sans réacceptation : ' + rec.name);
    try { broadcastRoomState(); } catch (_) {}
    try { updateParticipantCount(); } catch (_) {}
    try { if (typeof renderPeople === 'function') renderPeople(); } catch (_) {}
    try { if (typeof renderApprovalQueue === 'function') renderApprovalQueue(); } catch (_) {}
    try { if (typeof renderPendingApprovals === 'function') renderPendingApprovals(); } catch (_) {}
    return true;
  }

  /* Entrée dans l'appel : identité stable pour cette salle,
     jeton de retour prêt, session de salle si je suis hôte. */
  if (typeof enterCall === 'function') {
    const _enterCall = enterCall;
    enterCall = function () {
      waitingMigration = false;
      try {
        if (isHost) {
          hostRoomSession = randToken();
          myRoomSession = hostRoomSession;
          myToken = randToken();
          registryHashes.clear();
          approvedTokens.clear();
          candidateTokens.clear();
          approvedOnce = false;
        } else if (roomCode) {
          const rec = loadReturn(roomCode);
          if (rec) {
            localMemberId = rec.member;
            myToken = rec.token;
            myRoomSession = rec.roomSession || null;
          } else {
            myToken = randToken();
            myRoomSession = null;
          }
          approvedOnce = false;
        }
      } catch (_) {}
      const result = _enterCall.apply(this, arguments);
      if (isHost) {
        // localMemberId est posé par enterCall de base : lier et
        // sauvegarder le jeton de retour de l'hôte initial.
        Promise.resolve(result).then(() => {
          if (!isHost || !localMemberId || !myToken) return;
          const callEl = $id('call');
          if (!callEl || !callEl.classList.contains('active')) return;
          approvedOnce = true;
          bindApproved(localMemberId, myToken, myName, 0);
          saveReturn();
        }).catch(() => {});
      }
      return result;
    };
  }

  /* Le jeton voyage aussi dans les métadonnées d'appel média :
     l'hôte peut accepter l'appel d'un revenant reconnu avant
     même la fin de l'échange de données. */
  function patchPeer(p) {
    if (!p || p._pliResiliencePatched) return;
    p._pliResiliencePatched = true;
    const origCall = p.call.bind(p);
    p.call = function (id, stream, options) {
      options = options || {};
      options.metadata = {
        ...(options.metadata || {}),
        member: localMemberId, returnToken: myToken,
        roomSession: myRoomSession, name: myName
      };
      return origCall(id, stream, options);
    };
  }
  if (typeof startPeer === 'function') {
    const _startPeer = startPeer;
    startPeer = function () {
      const r = _startPeer.apply(this, arguments);
      try { patchPeer(peer); } catch (_) {}
      return r;
    };
  }

  /* setupData : l'invité annonce son jeton AVANT la demande
     (handler enregistré avant les couches existantes), pour
     que l'hôte reconnaisse avant de créer une carte d'attente. */
  if (typeof setupData === 'function') {
    const _setupData = setupData;
    setupData = function (conn) {
      if (conn && !conn._pliReturnAnnounce) {
        conn._pliReturnAnnounce = true;
        conn.on('open', () => {
          if (isHost || !roomCode || conn.peer !== hostPeerId()) return;
          if (!myToken) myToken = randToken();
          try {
            conn.send({
              type: 'join-return', member: localMemberId, name: myName,
              token: myToken, roomSession: myRoomSession
            });
          } catch (_) {}
        });
      }
      conn.on('close', () => {
        if (intentionalHangup || isHost || !roomCode) return;
        if (conn.peer !== hostPeerId()) return;
        if (typeof waitingForApproval !== 'undefined' && waitingForApproval) {
          // Hôte crashé pendant l'attente : renvoyer la demande
          // au nouvel hôte, sinon sa carte n'existe jamais.
          waitingMigration = true;
          setTimeout(() => reconnectWaitingGuest('hôte disparu pendant l’attente'), 1500);
        }
      });
      conn.on('open', () => { if (isHost) broadcastReturnRegistry(); });
      return _setupData.apply(this, arguments);
    };
  }

  // Demande en attente renvoyée au nouvel hôte (connexion fraîche,
  // aucun appel média avant acceptation).
  function reconnectWaitingGuest(reason) {
    if (isHost || intentionalHangup || !roomCode) return;
    if (!peer || peer.destroyed || peer.disconnected) return;
    if (typeof waitingForApproval === 'undefined' || !waitingForApproval) return;
    const hostConn = roomDataConnections.get(hostPeerId());
    if (hostConn && hostConn.open) return;
    if (typeof dbg === 'function') dbg('Renvoi demande en attente : ' + reason);
    try { approvalRequestSettled = false; approvalRequestSent = false; } catch (_) {}
    try { if (typeof setWaitingApproval === 'function') setWaitingApproval(true); } catch (_) {}
    try { setupData(peer.connect(hostPeerId(), { reliable: true })); } catch (_) {}
  }

  /* Décisions hôte : lier le jeton à l'acceptation, l'oublier
     au refus/ban. L'invité reçoit la session de salle. */
  if (typeof approveJoin === 'function') {
    const _approveJoin = approveJoin;
    approveJoin = function (member) {
      const key = String(member);
      const item = (typeof approvalRegistry !== 'undefined')
        ? approvalRegistry.get(key) : null;
      const cand = candidateTokens.get(key);
      const r = _approveJoin.apply(this, arguments);
      const reg = (typeof approvalRegistry !== 'undefined')
        ? approvalRegistry.get(key) : null;
      if (reg && reg.state === 'approved' && cand && cand.token &&
          (!cand.peerId || !item || cand.peerId === item.peerId)) {
        bindApproved(key, cand.token, reg.name, reg.order);
        candidateTokens.delete(key);
        const conn = (item && item.conn) ||
          (reg.peerId && roomDataConnections.get(reg.peerId));
        try {
          if (conn && conn.open)
            conn.send({ type: 'return-ack', roomSession: hostRoomSession });
        } catch (_) {}
      }
      return r;
    };
  }
  if (typeof rejectJoin === 'function') {
    const _rejectJoin = rejectJoin;
    rejectJoin = function (member) {
      approvedTokens.delete(String(member));
      candidateTokens.delete(String(member));
      return _rejectJoin.apply(this, arguments);
    };
  }
  if (typeof banMember === 'function') {
    const _banMember = banMember;
    banMember = function (id) {
      const r = _banMember.apply(this, arguments);
      if (r !== false) {
        approvedTokens.delete(String(id));
        candidateTokens.delete(String(id));
      }
      return r;
    };
  }
  if (typeof unbanMember === 'function') {
    const _unbanMember = unbanMember;
    unbanMember = function (id) {
      // Débanni = il redemande normalement, pas de retour auto.
      approvedTokens.delete(String(id));
      candidateTokens.delete(String(id));
      return _unbanMember.apply(this, arguments);
    };
  }
  /* Migration d'hôte : les jetons reconnus suivent le nouvel hôte. */
  if (typeof serializeApprovalDecisions === 'function') {
    const _serialize = serializeApprovalDecisions;
    serializeApprovalDecisions = function () {
      const list = _serialize.apply(this, arguments) || [];
      // L'ancien hôte part aussi dans le paquet de migration.
      if (isHost && localMemberId && myToken &&
          !list.some(x => x && String(x.member) === String(localMemberId))) {
        list.unshift({ member: localMemberId, approved: true,
          name: myName || '', order: 0, peerId: '',
          returnTokenHash: hashToken(myToken), roomSession: hostRoomSession });
      }
      for (const x of list) {
        const rec = x && approvedTokens.get(String(x.member));
        if (rec && x.approved) {
          // Empreinte seulement : le jeton en clair diffusé à tous
          // permettrait d'usurper le retour d'un autre participant.
          x.returnTokenHash = rec.tokenHash || (rec.token ? hashToken(rec.token) : null);
          x.roomSession = rec.roomSession || hostRoomSession;
        }
      }
      return list;
    };
  }

  /* ==========================================================
     1. RECONNEXION AUTOMATIQUE / SAUVETAGE
     ========================================================== */
  const reconnecting = new Map(); // peerId -> {since, attempts, timer, name}
  const BACKOFF = [4000, 8000, 16000, 30000, 30000];
  let signalingAttempts = 0;
  let lastSignalingTry = 0;
  let unavailableAttempts = 0;

  function tileFor(peerId) {
    if (typeof meshTiles !== 'undefined' && meshTiles.get(peerId))
      return meshTiles.get(peerId);
    return document.querySelector(
      '.remote-mesh-tile[data-peer="' + CSS.escape(peerId) + '"]');
  }
  function setReconnectBadge(peerId, on) {
    const tile = tileFor(peerId);
    if (!tile) return;
    tile.classList.toggle('reconnecting', !!on);
    let badge = tile.querySelector('.reconnect-badge');
    if (on) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'reconnect-badge';
        tile.append(badge);
      }
      const rec = reconnecting.get(peerId);
      const long = rec && now() - rec.since > 45000;
      badge.replaceChildren();
      const txt = document.createElement('span');
      txt.textContent = L('Reconnexion…', 'Reconnecting…');
      badge.append(txt);
      if (long) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reconnect-retry';
        btn.textContent = L('Réessayer', 'Retry');
        btn.onclick = (e) => {
          e.stopPropagation();
          const r = reconnecting.get(peerId);
          if (r) { r.attempts = 0; r.since = now(); }
          redialPeer(peerId, 'manuel');
        };
        badge.append(btn);
      }
    } else if (badge) badge.remove();
  }
  function markReconnecting(peerId) {
    if (!peerId || peerId === (peer && peer.id)) return;
    if (!reconnecting.has(peerId)) {
      const m = memberByPeer(peerId);
      reconnecting.set(peerId, {
        since: now(), attempts: 0, timer: null,
        name: (m && m.name) || L('La personne d’en face', 'The other person')
      });
    }
    setReconnectBadge(peerId, true);
  }
  function clearReconnecting(peerId, announce) {
    const rec = reconnecting.get(peerId);
    if (!rec) { setReconnectBadge(peerId, false); return; }
    clearTimeout(rec.timer);
    reconnecting.delete(peerId);
    setReconnectBadge(peerId, false);
    if (announce && now() - rec.since > 3000 && typeof toast === 'function') {
      toast(L('Connexion rétablie avec ' + rec.name,
              'Connection restored with ' + rec.name));
    }
  }
  function scheduleRedial(peerId, delay) {
    const rec = reconnecting.get(peerId);
    if (!rec || rec.timer) return;
    rec.timer = setTimeout(() => {
      rec.timer = null;
      redialPeer(peerId, 'auto');
    }, delay);
  }
  function callStillBad(peerId) {
    const call = (typeof meshCalls !== 'undefined' && meshCalls.get(peerId)) ||
      (currentCall && currentCall.peer === peerId ? currentCall : null);
    if (!call || !call.peerConnection) return true;
    const s = call.peerConnection.iceConnectionState;
    return s === 'disconnected' || s === 'failed' || s === 'closed';
  }
  function redialPeer(peerId, reason) {
    if (!inCall() || !peer || peer.destroyed || !localStream) return false;
    if (!callStillBad(peerId) && reason !== 'manuel') {
      clearReconnecting(peerId, true);
      return true;
    }
    markReconnecting(peerId);
    const rec = reconnecting.get(peerId);
    rec.attempts++;
    setReconnectBadge(peerId, true);
    if (typeof dbg === 'function')
      dbg('Sauvetage connexion ' + peerId + ' (' + reason +
          ', essai ' + rec.attempts + ')');
    const isHostPeer = peerId === hostPeerId();
    try {
      if (!isHost && isHostPeer) {
        // Invité → hôte : nouvel appel média transparent. Le
        // canal de données, s'il est mort, est rouvert : la
        // demande est reconnue sans réacceptation (jeton).
        const hostConn = roomDataConnections.get(peerId);
        if (!hostConn || !hostConn.open) {
          approvalRequestSettled = false;
          approvalRequestSent = false;
          setupData(peer.connect(peerId, { reliable: true }));
        }
        if (currentCall && currentCall.peer === peerId) {
          currentCall._ignoreClose = true;
          try { currentCall.close(); } catch (_) {}
        }
        const call = peer.call(peerId, localStream);
        if (call) { currentCall = call; attachRemote(call); }
      } else if (!isHost) {
        // Invité → invité : le plus ancien initie, l'autre demande.
        const self = roomMembers.get(localMemberId);
        const other = memberByPeer(peerId);
        if (self && other && Number(self.order) > Number(other.order)) {
          const conn = roomDataConnections.get(peerId);
          try {
            if (conn && conn.open)
              conn.send({ type: 'media-restart-request', member: localMemberId });
          } catch (_) {}
        } else {
          const old = typeof meshCalls !== 'undefined' && meshCalls.get(peerId);
          if (old) { old._ignoreClose = true; try { old.close(); } catch (_) {} }
          const call = peer.call(peerId, localStream);
          if (call) {
            if (typeof meshCalls !== 'undefined') meshCalls.set(peerId, call);
            attachRemote(call);
          }
        }
      } else {
        // Hôte → invité : on demande à l'invité de rappeler
        // (c'est lui qui initie toujours vers l'hôte).
        const conn = roomDataConnections.get(peerId);
        try {
          if (conn && conn.open)
            conn.send({ type: 'media-restart-request', member: localMemberId });
        } catch (_) {}
      }
    } catch (e) {
      if (typeof dbg === 'function') dbg('Sauvetage impossible : ' + e.name);
    }
    scheduleRedial(peerId,
      BACKOFF[Math.min(rec.attempts - 1, BACKOFF.length - 1)]);
    return true;
  }

  /* ICE : la couche finale écoute aussi, sans écraser les autres. */
  if (typeof attachRemote === 'function') {
    const _attachRemote = attachRemote;
    attachRemote = function (call) {
      const r = _attachRemote.apply(this, arguments);
      try {
        const pc = call && call.peerConnection;
        if (pc && pc.addEventListener && !call._pliResilienceIce) {
          call._pliResilienceIce = true;
          pc.addEventListener('iceconnectionstatechange', () => {
            const s = pc.iceConnectionState;
            if (call._ignoreClose || intentionalHangup) return;
            if (s === 'connected' || s === 'completed') {
              unavailableAttempts = 0;
              clearReconnecting(call.peer, true);
            } else if (s === 'disconnected') {
              markReconnecting(call.peer);
              // Redémarrage ICE d'abord (souvent suffisant),
              // nouvel appel transparent si ça ne revient pas.
              setTimeout(() => {
                if (pc.iceConnectionState !== 'disconnected' &&
                    pc.iceConnectionState !== 'failed') return;
                try { if (pc.restartIce) pc.restartIce(); } catch (_) {}
              }, 2000);
              scheduleRedial(call.peer, 8000);
            } else if (s === 'failed') {
              markReconnecting(call.peer);
              try { if (pc.restartIce) pc.restartIce(); } catch (_) {}
              scheduleRedial(call.peer, 4000);
            }
          });
        }
      } catch (_) {}
      return r;
    };
  }

  /* Signaling : watchdog. Déconnecté → reconnect progressif.
     Détruit sans départ volontaire → redémarrage complet,
     l'appel et les états (micro/caméra) sont conservés. */
  function restartSignaling(reason) {
    if (!inCall() || typeof startPeer !== 'function') return false;
    if (now() - lastSignalingTry < 3000) return false;
    lastSignalingTry = now();
    signalingAttempts++;
    if (typeof dbg === 'function')
      dbg('Reprise signaling (' + reason + ', essai ' +
          signalingAttempts + ')');
    if (isHost) isPromotingHost = true; // reprendre l'ID de salle
    try { if (peer && !peer.destroyed) peer.destroy(); } catch (_) {}
    peer = null;
    startPeer(typeof usingRelay !== 'undefined' ? usingRelay : false);
    return true;
  }
  function watchdog() {
    if (!inCall()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (!peer || peer.destroyed) {
      if (typeof migrationInProgress !== 'undefined' && migrationInProgress)
        return;
      restartSignaling('peer détruit');
      return;
    }
    if (peer.disconnected) {
      if (now() - lastSignalingTry > 4000) {
        lastSignalingTry = now();
        try { peer.reconnect(); } catch (_) { restartSignaling('reconnect refusé'); }
        // Si reconnect() échoue en silence, le prochain passage
        // après 12 s redémarre complètement.
        setTimeout(() => {
          if (inCall() && peer && peer.disconnected && !peer.destroyed)
            restartSignaling('reconnect sans effet');
        }, 12000);
      }
      return;
    }
    signalingAttempts = 0;
    // Demande en attente dont l'hôte a disparu (crash) : renvoi
    // périodique vers l'ID de salle repris par le nouvel hôte.
    if (!isHost && waitingMigration && !approvedOnce &&
        typeof waitingForApproval !== 'undefined' && waitingForApproval &&
        !(typeof migrationInProgress !== 'undefined' && migrationInProgress)) {
      const hostConn = roomDataConnections.get(hostPeerId());
      if ((!hostConn || !hostConn.open) && now() - lastSignalingTry > 5000) {
        lastSignalingTry = now();
        reconnectWaitingGuest('surveillance demande en attente');
      }
    }
    // Invité approuvé dont le canal hôte est mort sans migration :
    // on rouvre vers l'ID de salle (ancien ou nouvel hôte, même ID),
    // reconnu sans réacceptation.
    if (!isHost && approvedOnce &&
        !(typeof migrationInProgress !== 'undefined' && migrationInProgress) &&
        !(typeof waitingForApproval !== 'undefined' && waitingForApproval)) {
      const hostConn = roomDataConnections.get(hostPeerId());
      if (!hostConn || !hostConn.open) {
        markReconnecting(hostPeerId());
        if (now() - lastSignalingTry > 6000) {
          lastSignalingTry = now();
          approvalRequestSettled = false;
          approvalRequestSent = false;
          try { setupData(peer.connect(hostPeerId(), { reliable: true })); }
          catch (_) {}
          redialPeer(hostPeerId(), 'canal hôte mort');
        }
      }
    }
  }
  setInterval(watchdog, 2000);
  window.addEventListener('online', () => {
    lastSignalingTry = 0;
    watchdog();
    for (const pid of [...reconnecting.keys()]) scheduleRedial(pid, 600);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && inCall()) {
      lastSignalingTry = 0;
      watchdog();
      for (const pid of [...reconnecting.keys()]) {
        if (callStillBad(pid)) scheduleRedial(pid, 600);
        else clearReconnecting(pid, true);
      }
    }
  });

  /* Micro/casque retiré : piste terminée sans événement clair.
     On laisse d'abord la bascule Bluetooth existante agir,
     puis on réacquiert, sinon micro coupé propre + message,
     réactivation automatique quand un micro revient. */
  let micLost = false;
  let micBusy = false;
  let micWantedOn = false;
  async function reacquireMic() {
    if (micBusy || !inCall()) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
      return false;
    micBusy = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true,
                 autoGainControl: true, channelCount: { ideal: 1 } }
      });
      const track = stream.getAudioTracks()[0];
      if (!track) return false;
      const old = localStream ? localStream.getAudioTracks() : [];
      for (const t of old) {
        if (t !== track) { try { localStream.removeTrack(t); } catch (_) {} }
      }
      if (localStream && !localStream.getTracks().includes(track))
        localStream.addTrack(track);
      track.enabled = micWantedOn;
      isMicOn = micWantedOn;
      if (typeof replaceTrackOnAllSenders === 'function')
        await replaceTrackOnAllSenders('audio', track);
      const btn = $id('btnMic');
      if (btn) btn.classList.toggle('off', !isMicOn);
      if (typeof sendMicState === 'function') sendMicState();
      if (typeof updateMicIndicators === 'function') updateMicIndicators();
      micLost = false;
      if (typeof toast === 'function')
        toast(L('Micro retrouvé, vous êtes toujours dans l’appel',
                'Microphone back, you are still in the call'));
      return true;
    } catch (_) {
      return false;
    } finally { micBusy = false; }
  }
  function micWatch() {
    if (!inCall() || !localStream) return;
    const track = typeof realAudioTrack === 'function'
      ? realAudioTrack() : null;
    if (track && track.readyState === 'live') {
      if (micLost) micLost = false;
      return;
    }
    if (!track && !micLost) return; // entré sans micro : normal
    if (track && track.readyState === 'ended' && !micLost) {
      micLost = true;
      micWantedOn = !!isMicOn;
      if (typeof toast === 'function')
        toast(L('Micro déconnecté, tentative de reconnexion…',
                'Microphone disconnected, trying to reconnect…'));
      setTimeout(async () => {
        if (!inCall()) return;
        const cur = typeof realAudioTrack === 'function'
          ? realAudioTrack() : null;
        if (cur && cur.readyState === 'live') { micLost = false; return; }
        if (await reacquireMic()) return;
        // Aucun micro disponible : coupé proprement, appel conservé.
        isMicOn = false;
        const btn = $id('btnMic');
        if (btn) btn.classList.add('off');
        if (typeof sendMicState === 'function') sendMicState();
        if (typeof toast === 'function')
          toast(L('Aucun micro disponible : micro coupé, vous restez dans l’appel. Rebranchez un casque, il se réactivera tout seul.',
                  'No microphone available: mic off, you stay in the call. Plug a headset back in and it will reactivate by itself.'));
      }, 1500);
    }
  }
  setInterval(micWatch, 1000);
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => {
      if (micLost && inCall()) setTimeout(reacquireMic, 900);
    });
  }

  /* ==========================================================
     PAQUETS : retour, ack, refus, migration, restart média
     ========================================================== */
  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    handleRoomData = function (d, conn) {
      if (!d || typeof d !== 'object') return _handleRoomData(d, conn);

      if (d.type === 'return-registry') {
        // Seulement de l'hôte de la salle, même session.
        if (!isHost && conn && conn.peer === hostPeerId() &&
            Array.isArray(d.entries) && d.entries.length <= 60 &&
            (!myRoomSession || !d.roomSession ||
             d.roomSession === myRoomSession)) {
          if (d.roomSession) hostRoomSession = String(d.roomSession);
          registryHashes = new Map(d.entries
            .filter(e => e && e.member && e.hash)
            .map(e => [String(e.member), {
              hash: String(e.hash),
              name: String(e.name || '').slice(0, 40),
              order: Number(e.order) || 0
            }]));
        }
        return;
      }

      if (d.type === 'join-return' && isHost) {
        const member = String(d.member || '');
        const token = String(d.token || '');
        if (!member || !token || token.length < 16) return;
        if (isBannedOrRefused(member, d.name)) {
          candidateTokens.delete(member);
          try {
            if (conn && conn.open) conn.send({
              type: 'join-refused', member,
              message: L('Vous avez été banni par l’hôte. Vous ne pouvez pas rejoindre cette réunion.',
                         'You were banned by the host. You cannot rejoin this meeting.')
            });
          } catch (_) {}
          return;
        }
        const ok = recognized(member, token, d.roomSession);
        candidateTokens.set(member, {
          token, validated: ok, name: String(d.name || '').slice(0, 80),
          peerId: conn && conn.peer
        });
        if (ok) {
          // Déjà en attente (demande arrivée avant) : on accepte
          // tout de suite, la carte disparaît sans action hôte.
          const reg = typeof approvalRegistry !== 'undefined'
            ? approvalRegistry.get(member) : null;
          if (reg && reg.state === 'pending')
            autoApprove(member, conn, d.name, token);
        }
        return;
      }
      if (d.type === 'join-request' && isHost) {
        const member = String(d.member || '');
        const cand = candidateTokens.get(member);
        // Déjà membre accepté de cette salle (reconnexion après
        // migration/crash) : jamais de nouvelle carte d'attente,
        // même si son jeton n'a pas encore été lié ici.
        if (member && member !== localMemberId &&
            roomMembers.has(member) &&
            cand && cand.validated && cand.peerId === (conn && conn.peer) &&
            recognized(member, cand.token, null) &&
            !isBannedOrRefused(member, d.name)) {
          autoApprove(member, conn, d.name, cand.token);
          return;
        }
        if (cand && cand.validated && cand.peerId === (conn && conn.peer) &&
            recognized(member, cand.token, null) &&
            !isBannedOrRefused(member, d.name)) {
          autoApprove(member, conn, d.name, cand.token);
          return;
        }
        return _handleRoomData(d, conn);
      }
      if (d.type === 'join-approved' && !isHost) {
        approvedOnce = true;
        // Migration terminée : sans ce nettoyage, un second départ
        // d'hôte serait ignoré pour toujours.
        try { migrationInProgress = false; hostRetryCount = 0; } catch (_) {}
        waitingMigration = false;
        unavailableAttempts = 0;
        if (d.roomSession) myRoomSession = String(d.roomSession);
        if (!myToken) myToken = randToken();
        saveReturn();
        clearReconnecting(hostPeerId(), false);
        return _handleRoomData(d, conn);
      }
      if (d.type === 'return-ack' && !isHost) {
        approvedOnce = true;
        if (d.roomSession) myRoomSession = String(d.roomSession);
        saveReturn();
        return;
      }
      if ((d.type === 'join-refused' || d.type === 'banned' ||
           d.type === 'join-denied') && !isHost) {
        clearReturn(roomCode);
        approvedOnce = false;
        return _handleRoomData(d, conn);
      }
      if (d.type === 'host-left') {
        // Les jetons reconnus et la session de salle suivent :
        // le nouvel hôte reconnaîtra les revenants, les invités
        // gardent leur jeton valable pour le même appel.
        if (Array.isArray(d.decisions)) {
          for (const x of d.decisions) {
            if (x && x.member && x.approved && (x.returnTokenHash || x.returnToken)) {
              approvedTokens.set(String(x.member), {
                token: null, tokenHash: String(x.returnTokenHash || hashToken(x.returnToken)),
                name: String(x.name || ''), order: Number(x.order) || 0,
                roomSession: x.roomSession || hostRoomSession
              });
              if (x.roomSession) hostRoomSession = String(x.roomSession);
            }
          }
        }
        if (d.roomSession) hostRoomSession = String(d.roomSession);
        if (!isHost && typeof waitingForApproval !== 'undefined' &&
            waitingForApproval) {
          // En attente pendant la migration : renvoi au nouvel hôte.
          waitingMigration = true;
          setTimeout(() => reconnectWaitingGuest('migration hôte'), 1200);
        }
        return _handleRoomData(d, conn);
      }
      if (d.type === 'media-restart-request') {
        const sender = conn && conn.peer;
        // Anti-abus : seulement un membre accepté de cette salle,
        // débit plafonné par pair (sinon relances en boucle).
        const known = sender && [...roomMembers.values()]
          .some(m => m.peerId === sender && m.id !== localMemberId);
        const t = Date.now();
        if (!window.__pliRestartRate) window.__pliRestartRate = new Map();
        const hits = (window.__pliRestartRate.get(sender) || [])
          .filter(x => t - x < 10000);
        if (sender && known && inCall() && hits.length < 6) {
          hits.push(t); window.__pliRestartRate.set(sender, hits);
          markReconnecting(sender);
          redialPeer(sender, 'demande pair');
        }
        return;
      }
      return _handleRoomData(d, conn);
    };
  }

  /* Départ : on nettoie les sauvetages en cours. Le jeton de
     retour invité est conservé (revenir sans réacceptation) ;
     côté hôte, la session de salle meurt avec l'appel. */
  if (typeof hangup === 'function') {
    const _hangup = hangup;
    hangup = function () {
      for (const rec of reconnecting.values()) clearTimeout(rec.timer);
      reconnecting.clear();
      micLost = false;
      waitingMigration = false;
      const r = _hangup.apply(this, arguments);
      if (isHost) {
        // Différé : le message host-left (jetons reconnus pour le
        // nouvel hôte) part pendant le hangup, parfois après un
        // court délai. Effacer avant casserait la migration.
        setTimeout(() => {
          if (!inCall()) {
            approvedTokens.clear();
            candidateTokens.clear();
            hostRoomSession = null;
          }
        }, 1500);
      }
      return r;
    };
  }

  /* ==========================================================
     3. CONNEXION DE LA PERSONNE D'EN FACE
     ========================================================== */
  const prevConnStats = new WeakMap();
  function classify(ice, loss, rtt, jitter, delayMs, frozen) {
    if (ice === 'disconnected' || ice === 'failed' || ice === 'closed')
      return ['reconnecting', L('Reconnexion', 'Reconnecting'), '▂'];
    if (ice === 'checking' || ice === 'new')
      return ['checking', L('Connexion…', 'Connecting…'), '▂▄'];
    if (frozen)
      return ['reconnecting', L('Reconnexion', 'Reconnecting'), '▂'];
    // Retard réel mesuré : le badge ne dit plus « Bonne » pendant que
    // l'image a plusieurs secondes de retard.
    if (delayMs != null && delayMs > 900)
      return ['weak', L('Retard ', 'Lag ') +
        (delayMs / 1000).toFixed(1).replace('.', ',') + ' s', '▂'];
    if ((loss != null && loss > 0.08) || (rtt != null && rtt > 600) ||
        (jitter != null && jitter > 0.08) || (delayMs != null && delayMs > 500))
      return ['weak', L('Faible', 'Weak'), '▂'];
    if ((loss != null && loss > 0.03) || (rtt != null && rtt > 300) ||
        (jitter != null && jitter > 0.04))
      return ['medium', L('Moyenne', 'Fair'), '▂▄'];
    return ['good', L('Bonne', 'Good'), '▂▄▆'];
  }
  async function connBadgeTick() {
    if (!inCall()) return;
    const calls = [];
    const seen = new Set();
    const add = call => {
      if (!call || !call.peer || seen.has(call.peer)) return;
      seen.add(call.peer);
      calls.push(call);
    };
    if (typeof currentCall !== 'undefined') add(currentCall);
    if (typeof meshCalls !== 'undefined')
      for (const c of meshCalls.values()) add(c);
    for (const call of calls) {
      const tile = tileFor(call.peer);
      if (!tile) continue;
      const pc = call.peerConnection;
      let loss = null, rtt = null, jitter = null, kbps = null;
      let delayMs = null, dropped = 0, freezes = 0, frozen = false;
      if (pc && pc.getStats) {
        try {
          const report = await pc.getStats();
          const prev = prevConnStats.get(pc) || {};
          const cur = { ts: now(), bytes: 0, lost: 0, recv: 0, kinds: {} };
          report.forEach(s => {
            const kind = s.kind || s.mediaType;
            if (s.type === 'inbound-rtp' && kind) {
              cur.bytes += s.bytesReceived || 0;
              cur.lost += s.packetsLost || 0;
              cur.recv += s.packetsReceived || 0;
              if (typeof s.jitter === 'number')
                jitter = Math.max(jitter || 0, s.jitter);
              const pk = (prev.kinds || {})[kind] || {};
              const ck = { jbDelay: s.jitterBufferDelay,
                jbCount: s.jitterBufferEmittedCount,
                dropped: s.framesDropped || 0,
                freezeCount: s.freezeCount || 0,
                decoded: s.framesDecoded || 0 };
              if (pk.jbCount != null && ck.jbCount > pk.jbCount &&
                  typeof ck.jbDelay === 'number' && typeof pk.jbDelay === 'number') {
                const avg = (ck.jbDelay - pk.jbDelay) /
                  (ck.jbCount - pk.jbCount) * 1000;
                if (avg >= 0 && avg < 30000)
                  delayMs = Math.max(delayMs || 0, avg);
              }
              if (pk.dropped != null)
                dropped += Math.max(0, ck.dropped - pk.dropped);
              if (pk.freezeCount != null)
                freezes += Math.max(0, ck.freezeCount - pk.freezeCount);
              if (kind === 'video') {
                let muted = false;
                try {
                  const vr = pc.getReceivers().find(r =>
                    r.track && r.track.kind === 'video');
                  muted = !!(vr && vr.track && vr.track.muted);
                } catch (_) {}
                const streak = (!muted && pk.decoded != null &&
                  pk.decoded > 0 && ck.decoded === pk.decoded)
                  ? (prev.frozenStreak || 0) + 1 : 0;
                cur.frozenStreak = streak;
                frozen = streak >= 1;   // tick de 2 s : 1 tick = ~2 s de gel
              }
              cur.kinds[kind] = ck;
            } else if (s.type === 'candidate-pair' &&
                       (s.state === 'succeeded' || s.nominated) &&
                       s.currentRoundTripTime != null) {
              rtt = Math.round(s.currentRoundTripTime * 1000);
            }
          });
          if (prev.ts && cur.ts > prev.ts) {
            const dLost = Math.max(0, cur.lost - prev.lost);
            const dRecv = Math.max(0, cur.recv - prev.recv);
            if (dLost + dRecv > 0) loss = dLost / (dLost + dRecv);
            kbps = Math.max(0, Math.round(
              (cur.bytes - prev.bytes) * 8 / ((cur.ts - prev.ts) / 1000) / 1000));
          }
          prevConnStats.set(pc, cur);
        } catch (_) {}
      }
      const ice = pc ? pc.iceConnectionState : null;
      const [cls, label, bars] = classify(ice, loss, rtt, jitter, delayMs, frozen);
      let badge = tile.querySelector('.remote-conn');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'remote-conn';
        badge.innerHTML = '<span class="rc-bars" aria-hidden="true"></span>' +
          '<span class="rc-label"></span>';
        tile.append(badge);
      }
      badge.className = 'remote-conn rc-' + cls;
      badge.querySelector('.rc-bars').textContent = bars;
      badge.querySelector('.rc-label').textContent = label;
      const member = memberByPeer(call.peer);
      badge.title = L('Connexion de ', 'Connection of ') +
        ((member && member.name) || L('la personne d’en face', 'the other person')) +
        ' : ' + label +
        (rtt != null ? ' · ping ' + rtt + ' ms' : '') +
        (loss != null ? ' · ' + L('perte ', 'loss ') +
          Math.round(loss * 100) + ' %' : '') +
        (kbps != null ? ' · ' + L('reçu ', 'received ') + kbps + ' kb/s' : '') +
        (delayMs != null ? ' · ' + L('retard vidéo ', 'video lag ') +
          Math.round(delayMs) + ' ms' : '') +
        (dropped ? ' · ' + dropped + L(' images perdues', ' dropped frames') : '') +
        (freezes ? ' · ' + L('gel détecté', 'freeze detected') : '');
      badge.setAttribute('aria-label', badge.title);
    }
  }
  setInterval(connBadgeTick, 2000);

  /* ==========================================================
     4. HAUT D'ÉCRAN : hauteur réelle mesurée dynamiquement
     ========================================================== */
  function syncTopbarHeight() {
    const bar = $id('topbar');
    if (!bar) return;
    const h = Math.round(bar.getBoundingClientRect().height);
    if (h > 0)
      document.documentElement.style.setProperty('--topbar-h', h + 'px');
  }
  if (window.ResizeObserver) {
    const bar = $id('topbar');
    if (bar) new ResizeObserver(syncTopbarHeight).observe(bar);
  }
  window.addEventListener('resize', syncTopbarHeight);
  window.addEventListener('orientationchange', () =>
    setTimeout(syncTopbarHeight, 120));
  setInterval(syncTopbarHeight, 1500);
  syncTopbarHeight();

  // Exposé pour script.js (erreurs PeerJS) et les tests locaux.
  window.__pliResilience = {
    isRecognizedCall(call) {
      const md = call && call.metadata;
      if (!md || !isHost) return false;
      if (isBannedOrRefused(String(md.member || ''), md.name)) return false;
      return recognized(String(md.member || ''),
        String(md.returnToken || ''), md.roomSession || null);
    },
    wasApproved() { return approvedOnce || !!loadReturn(roomCode); },
    // Réunion introuvable alors qu'on était dedans : l'hôte est
    // peut-être en train de revenir, on réessaie quelques fois
    // avant d'abandonner avec un message clair.
    shouldRetryUnavailable() {
      if (intentionalHangup || isHost) return false;
      // Aussi l'invité en attente dont l'hôte crash : le nouvel
      // hôte n'a peut-être pas encore repris l'ID de la salle.
      if (!approvedOnce && !waitingMigration && !loadReturn(roomCode))
        return false;
      unavailableAttempts++;
      return unavailableAttempts <=
        (waitingMigration && !approvedOnce ? 14 : 6);
    },
    scheduleUnavailableRetry() {
      markReconnecting(hostPeerId());
      const delay = Math.min(8000, 1200 * unavailableAttempts);
      setTimeout(() => {
        if (!inCall() || !peer || peer.destroyed) return;
        if (waitingMigration && !approvedOnce &&
            typeof waitingForApproval !== 'undefined' && waitingForApproval) {
          // Pas encore accepté : données fraîches seulement,
          // aucun appel média avant l'acceptation du nouvel hôte.
          reconnectWaitingGuest('nouvel hôte pas encore prêt');
          return;
        }
        approvalRequestSettled = false;
        approvalRequestSent = false;
        try { setupData(peer.connect(hostPeerId(), { reliable: true })); }
        catch (_) {}
        redialPeer(hostPeerId(), 'hôte momentanément absent');
      }, delay);
    },
    restartSignaling,
    redialPeer,
    classify,
    hashToken,
    broadcastReturnRegistry,
    reconnectWaitingGuest,
    waitingMigration: () => waitingMigration,
    registrySize: () => registryHashes.size,
    state: { approvedTokens, candidateTokens, reconnecting,
             get hostRoomSession() { return hostRoomSession; },
             get myToken() { return myToken; } }
  };
})();
