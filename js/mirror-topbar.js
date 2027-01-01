/* ============================================================
   Miroir automatique + barre du haut (30/12/2026)
   Aperçu local en miroir par défaut (caméra avant), comme
   Meet/Jitsi. Seul l'élément #local est inversé en CSS :
   la piste envoyée aux participants n'est jamais touchée,
   et les traitements canvas (flou, luminosité) dessinent
   l'image d'origine sans inversion — pas de double miroir.
   Exclusions : caméra arrière, partage d'écran (tuile
   séparée, jamais inversée), vidéo fichier partagée,
   Picture-in-picture et pop-ups externes : le miroir ne
   vaut que pour l'aperçu local dans la page. En PiP, le
   navigateur affiche son texte « Lecture en mode
   Picture-in-picture » DANS l'élément vidéo : avec le
   scaleX(-1), ce texte et le badge ressortaient inversés
   (bug signalé par Samy le 01/01/2027).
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
    if (!local) return false;
    // PiP (en cours ou en train de s'ouvrir) : jamais de miroir,
    // sinon le texte navigateur du PiP s'affiche à l'envers.
    if (document.pictureInPictureElement === local) return false;
    if (local.dataset && local.dataset.pliNoMirror === '1') return false;
    // Mini-fenêtre flottante : pas de miroir non plus, même pour
    // soi. Il revient tout seul au retour dans la grille.
    const selfTile = document.getElementById('selfTile');
    if (selfTile && selfTile.classList.contains('tile-floating'))
      return false;
    if (!local.srcObject) return true;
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
    // Personne en face, partage, toute autre vidéo de la page :
    // jamais inversés. Seul #local (aperçu caméra) peut l'être,
    // et ses overlays texte/badge sont des frères, pas des
    // enfants de la vidéo : ils ne sont jamais transformés.
    document.querySelectorAll('#stage video').forEach(v => {
      if (v !== local && v.style.transform &&
          v.style.transform.indexOf('scaleX(-1)') !== -1)
        v.style.transform = '';
    });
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
  // Entrée/sortie PiP, y compris manuelle via le navigateur :
  // on retire le miroir tout de suite, on le remet à la sortie.
  document.addEventListener('enterpictureinpicture', applyMirror, true);
  document.addEventListener('leavepictureinpicture', () => {
    const local = document.getElementById('local');
    if (local && local.dataset) delete local.dataset.pliNoMirror;
    applyMirror();
  }, true);
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', applyMirror);
  else applyMirror();
})();
