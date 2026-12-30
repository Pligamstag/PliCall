/* ============================================================
   Miroir automatique + barre du haut (30/12/2026)
   Aperçu local en miroir par défaut (caméra avant), comme
   Meet/Jitsi. Seul l'élément #local est inversé en CSS :
   la piste envoyée aux participants n'est jamais touchée,
   et les traitements canvas (flou, luminosité) dessinent
   l'image d'origine sans inversion — pas de double miroir.
   Exclusions : caméra arrière, partage d'écran (tuile
   séparée, jamais inversée), vidéo fichier partagée.
   Réglage persistant : Paramètres → Vidéo → Miroir.
   ============================================================ */
(function () {
  'use strict';
  function mirrorPref() {
    try { return localStorage.getItem('pliMirror') !== 'false'; }
    catch (_) { return true; } // défaut : activé
  }
  function shouldMirror() {
    if (!mirrorPref()) return false;
    if (typeof facing !== 'undefined' && facing === 'environment') return false;
    const local = document.getElementById('local');
    if (!local || !local.srcObject) return true;
    // Écran partagé affiché dans #local (anciens chemins) : jamais inversé.
    if (typeof isScreenSharing !== 'undefined' && isScreenSharing &&
        typeof screenStream !== 'undefined' && screenStream &&
        local.srcObject === screenStream) return false;
    // Vidéo fichier partagée : #local montre le fichier, pas la caméra.
    // Le flux canvas (flou/luminosité) reste un aperçu caméra : miroir OK.
    if (typeof localStream !== 'undefined' && localStream &&
        local.srcObject !== localStream &&
        !(typeof backgroundStream !== 'undefined' && backgroundStream &&
          local.srcObject === backgroundStream)) return false;
    return true;
  }
  function applyMirror() {
    const local = document.getElementById('local');
    if (!local) return;
    const want = shouldMirror() ? 'scaleX(-1)' : '';
    if (local.style.transform !== want) local.style.transform = want;
    // La tuile écran partagé n'est jamais inversée.
    const screenTile = document.querySelector('#selfScreenTile video');
    if (screenTile && screenTile.style.transform) screenTile.style.transform = '';
  }
  // Le réglage des paramètres passe par ici : choix persistant.
  window.setMirror = function (enabled) {
    try { localStorage.setItem('pliMirror', String(!!enabled)); } catch (_) {}
    applyMirror();
  };
  window.applyMirror = applyMirror;
  // La source de #local change (caméra, flou, vidéo, écran) et la
  // caméra avant/arrière bascule sans événement dédié : on revérifie
  // à intervalle court, uniquement si l'état doit changer.
  setInterval(applyMirror, 400);
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', applyMirror);
  else applyMirror();
})();
