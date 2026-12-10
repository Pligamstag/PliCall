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
