// Pli Call — correctif « deux appels séparés » (chargé APRÈS call-ui.js)
// Cause : retryWithRelay()/redial() ferment le canal de données de l'invité, ce qui
// déclenche handleHostLost() : l'invité s'élit hôte tout seul et crée une 2e salle.
(function () {
  let switching = false, t = null;
  const guard = () => { switching = true; clearTimeout(t); t = setTimeout(() => { switching = false; }, 4000); };

  const _lost = handleHostLost;
  let hostLostTimer = null;
  handleHostLost = function (reason, signaled) {
    if (!signaled && !isHost && !intentionalHangup &&
        typeof migrationInProgress !== 'undefined' && !migrationInProgress) {
      // Fermeture non signalée du canal hôte : l'hôte peut être
      // en pleine reconnexion/reprise de l'ID de salle (migration,
      // signaling). Élire tout de suite crée un double hôte qui se
      // dispute le code. Grâce courte, puis migration si le canal
      // vers pli-CODE n'est pas revenu.
      if (hostLostTimer) return;
      const codeAtLoss = roomCode;
      hostLostTimer = setTimeout(() => {
        hostLostTimer = null;
        if (intentionalHangup || isHost || migrationInProgress ||
            roomCode !== codeAtLoss) return;
        const hostConn = typeof roomDataConnections !== 'undefined'
          ? roomDataConnections.get('pli-' + roomCode) : null;
        if (hostConn && hostConn.open) {
          dbg('Migration annulée : canal hôte revenu');
          return;
        }
        _lost(reason, signaled);
      }, 2500);
      dbg('Perte hôte non signalée : grâce 2,5 s avant migration');
      return;
    }
    if (!signaled) {
      if (switching) { dbg('Migration ignorée (bascule/reconnexion en cours)'); return; }
      // Un invité qui n'a encore jamais reçu l'autre personne n'a aucune salle à reprendre.
      // Architecture mesh : le flux hôte vit dans une tuile, pas forcément
      // dans l'ancien élément #remote ; un membre hôte connu ou un flux
      // mesh reçu prouve aussi la connexion réelle.
      const connectedToHost = !!($('remote') && $('remote').srcObject) ||
        (typeof meshStreams !== 'undefined' && meshStreams.size > 0) ||
        [...roomMembers.values()].some(m => m.isHost && m.id !== localMemberId);
      if (!isHost && !connectedToHost) { dbg('Migration ignorée (jamais connecté à l\'hôte)'); return; }
    }
    return _lost.apply(this, arguments);
  };

  const _relay = retryWithRelay;
  retryWithRelay = function () { guard(); return _relay.apply(this, arguments); };
  const _redial = redial;
  redial = function () { guard(); return _redial.apply(this, arguments); };
})();

// Réseaux restrictifs (lycée, entreprise…) : si le canal vers l'hôte ne s'ouvre pas en 8 s,
// l'invité bascule automatiquement sur le relais TURN (port 443 / TLS), comme avant l'ajout de l'approbation.
(function () {
  const _connect = connectToHost;
  connectToHost = function (hostId) {
    const r = _connect.apply(this, arguments);
    const mine = peer;
    setTimeout(() => {
      if (isHost || intentionalHangup || peer !== mine) return;
      if (dataConn && dataConn.open) return;           // canal ouvert : on attend simplement l'approbation de l'hôte
      if (!usingRelay) { dbg('Canal vers l\'hôte non ouvert après 8 s : bascule relais'); retryWithRelay(); }
      else { $('remoteLabel').textContent = 'Connexion impossible sur ce réseau. Essayez en 4G / partage de connexion.'; }
    }, usingRelay ? 20000 : 8000);
    return r;
  };
})();

/* ============ Panneau de diagnostic (bouton 🐞 en bas à gauche) ============ */
(function () {
  const DEBUG_ALWAYS = false;   // passe à false pour ne l'afficher qu'avec ?debug=1 ou Ctrl+Alt+D
  // Journalise ce qui compte pour la connexion
  const _sd = setupData;
  setupData = function (conn) {
    if (conn) {
      dbg('Canal ' + (isHost ? 'entrant de ' : 'sortant vers ') + conn.peer);
      const hook = () => {                       // erreurs STUN/TURN : 701 = serveur injoignable, 401 = identifiants refusés
        const pc = conn.peerConnection;
        if (!pc || pc._pliHooked) return;
        pc._pliHooked = true;
        pc.addEventListener('icecandidateerror', e => dbg('ERREUR serveur ICE ' + (e.url || '?') + ' code ' + e.errorCode + ' ' + (e.errorText || '')));
        pc.addEventListener('icecandidate', e => { if (e.candidate) dbg('candidat ' + e.candidate.type + ' ' + (e.candidate.protocol || '')); });
        pc.addEventListener('iceconnectionstatechange', () => dbg('ICE canal : ' + pc.iceConnectionState));
      };
      hook(); setTimeout(hook, 30); setTimeout(hook, 300); setTimeout(hook, 1200);
      conn.on('open', () => dbg('Canal OUVERT avec ' + conn.peer));
      conn.on('close', () => dbg('Canal fermé avec ' + conn.peer));
      conn.on('error', e => dbg('Erreur canal : ' + (e && (e.type || e.message) || e)));
    }
    return _sd.apply(this, arguments);
  };
  const _hrd = handleRoomData;
  handleRoomData = function (d, conn) {
    if (d && ['join-request', 'join-approved', 'join-refused'].includes(d.type))
      dbg('Reçu : ' + d.type + ' de ' + (conn && conn.peer));
    return _hrd.apply(this, arguments);
  };

  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:98;font:12px/1.4 monospace;max-width:min(92vw,560px)';
  box.innerHTML = '<button id="dbgBtn" style="padding:6px 10px;border-radius:999px;opacity:.7">🐞</button>' +
    '<div id="dbgPanel" style="display:none;margin-top:6px;background:#05060f;color:#cfe;border:1px solid #445;border-radius:10px;padding:8px;max-height:45vh;overflow:auto;white-space:pre-wrap;word-break:break-word"></div>';
  const show = () => document.body.appendChild(box);
  if (document.body) show(); else addEventListener('DOMContentLoaded', show);
  const btn = box.querySelector('#dbgBtn'), pan = box.querySelector('#dbgPanel');
  const wanted = DEBUG_ALWAYS || /[?&]debug=1/.test(location.search);
  box.style.display = wanted ? '' : 'none';
  const toggle = () => { pan.style.display = pan.style.display === 'none' ? 'block' : 'none'; render(); };
  btn.onclick = toggle;
  addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'd') { box.style.display = ''; toggle(); } });
  function render() {
    if (pan.style.display === 'none') return;
    let pend = 0; try { pend = pendingApprovals.size; } catch (_) {}
    const st = [
      'rôle=' + (isHost ? 'HÔTE' : 'invité'), 'salle=pli-' + roomCode, 'peer=' + (peer && peer.id || '—'),
      'relais=' + usingRelay, 'attente-approbation=' + (typeof waitingForApproval !== 'undefined' && waitingForApproval),
      'canal=' + (dataConn ? (dataConn.open ? 'ouvert' : 'fermé/en cours') : 'aucun'),
      'demandes-en-attente=' + pend, 'membre=' + String(localMemberId).slice(0, 8)
    ].join(' | ');
    pan.textContent = st + '\n' + '—'.repeat(20) + '\n' + dbgLines.slice(-40).join('\n');
    pan.scrollTop = pan.scrollHeight;
  }
  setInterval(render, 1000);
})();
