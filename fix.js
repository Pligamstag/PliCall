// Pli Call — correctif « deux appels séparés » (chargé APRÈS call-ui.js)
// Cause : retryWithRelay()/redial() ferment le canal de données de l'invité, ce qui
// déclenche handleHostLost() : l'invité s'élit hôte tout seul et crée une 2e salle.
(function () {
  let switching = false, t = null;
  const guard = () => { switching = true; clearTimeout(t); t = setTimeout(() => { switching = false; }, 4000); };

  const _lost = handleHostLost;
  handleHostLost = function (reason, signaled) {
    if (!signaled) {
      if (switching) { dbg('Migration ignorée (bascule/reconnexion en cours)'); return; }
      // Un invité qui n'a encore jamais reçu l'autre personne n'a aucune salle à reprendre
      if (!isHost && !$('remote').srcObject) { dbg('Migration ignorée (jamais connecté à l\'hôte)'); return; }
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
      else { $('remoteLabel').textContent = 'Connexion impossible sur ce réseau. Essaie en 4G / partage de connexion.'; }
    }, usingRelay ? 20000 : 8000);
    return r;
  };
})();
