// ============================================================
// Pli Call — crash/migration + état caméra/micro honnête
// (chargé EN DERNIER, après resilience.js)
// 30/12/2026, retour réel de Samy : Fortnite crash, tout crash,
// le nouvel hôte ne peut pas accepter, l'ancien hôte qui revient
// est buggé, et « le site me fait buguer totalement ma cam, je
// pense que c'est mon micro, ils pensent qu'ils sont encore
// activés ».
//
// Causes caméra/micro corrigées ici :
// 1. Couper la caméra ne faisait que track.enabled=false, et
//    l'arrêt du traitement luminosité/flou RESTAURAIT la vraie
//    piste caméra (enabled=true) sur les senders : interface
//    « coupée », les autres recevaient de nouveau l'image.
// 2. À la sortie, la piste d'entrée du traitement n'était plus
//    dans localStream : jamais arrêtée, voyant caméra allumé.
// 3. Micro/caméra coupés restaient live : voyant du PC allumé.
//    Désormais coupé = piste réellement arrêtée, sender sur la
//    piste de réservation, réacquisition à la réactivation.
// 4. États dérivés de booléens, pas des pistes : piste terminée,
//    mutée, débranchée, remplacée sans mise à jour, partage
//    écran/vidéo/audio restaurant une piste morte ou coupée,
//    changement de périphérique rallumant une caméra coupée.
//    Ici : état unique dérivé des pistes réelles, audit périodique
//    des senders, indicateurs tuile/barre/aria synchronisés,
//    état envoyé aux autres seulement quand il change vraiment.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;
  const $id = id => document.getElementById(id);
  const inCall = () => !!(typeof roomCode !== 'undefined' && roomCode &&
    $id('call') && $id('call').classList.contains('active') &&
    !intentionalHangup);

  let micWanted = null;   // intention utilisateur (null = hors appel)
  let camWanted = null;
  let micBusy = false;
  let camBusyLocal = false;
  let lastSentMic = null;
  let lastSentCam = null;
  let camLostToastAt = 0;
  let micMutedToastAt = 0;
  let camMutedToastAt = 0;

  /* ---------- Pistes réelles ---------- */
  function inputVideoTrack() {
    // La vraie caméra, même si le traitement luminosité/flou a
    // remplacé la piste dans localStream par une piste canvas.
    if (typeof adaptiveVideoInput !== 'undefined' && adaptiveVideoInput)
      return adaptiveVideoInput;
    if (typeof originalVideoTrack !== 'undefined' && originalVideoTrack)
      return originalVideoTrack;
    return (typeof realVideoTrack === 'function') ? realVideoTrack() : null;
  }
  function outputVideoTrack() {
    const inStream = t => t && localStream && localStream.getTracks().includes(t);
    if (typeof processedVideoTrack !== 'undefined' && inStream(processedVideoTrack))
      return processedVideoTrack;
    if (typeof adaptiveVideoTrack !== 'undefined' && inStream(adaptiveVideoTrack))
      return adaptiveVideoTrack;
    if (typeof processedVideoTrack !== 'undefined' && processedVideoTrack)
      return processedVideoTrack;
    if (typeof adaptiveVideoTrack !== 'undefined' && adaptiveVideoTrack)
      return adaptiveVideoTrack;
    return (typeof realVideoTrack === 'function') ? realVideoTrack() : null;
  }
  function realMicTrack() {
    return (typeof realAudioTrack === 'function') ? realAudioTrack() : null;
  }
  const live = t => !!t && t.readyState === 'live';
  function actualMic() {
    const t = realMicTrack();
    return live(t) && t.enabled && !t.muted;
  }
  function actualCam() {
    const t = inputVideoTrack();
    return live(t) && t.enabled && !t.muted;
  }
  function screenOnMainSender() {
    return !!(window.__pliShareUi && window.__pliShareUi.hasFallback &&
      window.__pliShareUi.hasFallback());
  }
  function sharingVideo() {
    // Partage écran en second appel : la caméra reste sur le sender
    // principal, on peut la basculer. Seul le repli ancien client
    // ou la vidéo fichier occupent le sender caméra.
    return screenOnMainSender() ||
      !!(window.__pliMoreMenu && window.__pliMoreMenu.isVideoSharing &&
         window.__pliMoreMenu.isVideoSharing());
  }
  function sharingAudio() {
    const screenAudio = typeof isScreenSharing !== 'undefined' && isScreenSharing &&
      typeof screenStream !== 'undefined' && screenStream &&
      screenStream.getAudioTracks().length > 0;
    return screenAudio ||
      !!(window.__pliHardening && window.__pliHardening.isAudioSharing &&
         window.__pliHardening.isAudioSharing()) ||
      !!(window.__pliMoreMenu && window.__pliMoreMenu.isVideoSharing &&
         window.__pliMoreMenu.isVideoSharing());
  }

  function sendersOfKind(kind) {
    const out = [];
    const collect = call => {
      const pc = call && call.peerConnection;
      if (!pc) return;
      (pc.getTransceivers ? pc.getTransceivers() : []).forEach(t => {
        const k = (t.sender && t.sender.track && t.sender.track.kind) ||
                  (t.receiver && t.receiver.track && t.receiver.track.kind);
        if (k === kind && t.sender && !out.includes(t.sender)) out.push(t.sender);
      });
      (pc.getSenders ? pc.getSenders() : []).forEach(s => {
        if (s.track && s.track.kind === kind && !out.includes(s)) out.push(s);
      });
    };
    if (typeof currentCall !== 'undefined') collect(currentCall);
    if (typeof meshCalls !== 'undefined')
      for (const c of meshCalls.values()) collect(c);
    return out;
  }
  async function replaceSenders(kind, track) {
    for (const s of sendersOfKind(kind)) {
      if (s.track !== track) {
        try { await s.replaceTrack(track || null); } catch (_) {}
      }
    }
  }
  function ensurePlaceholder(kind) {
    if (!localStream || typeof ensurePlaceholderTracks !== 'function') return null;
    ensurePlaceholderTracks(localStream);
    return kind === 'audio'
      ? (typeof placeholderAudioTrack !== 'undefined' ? placeholderAudioTrack : null)
      : (typeof placeholderVideoTrack !== 'undefined' ? placeholderVideoTrack : null);
  }

  /* ---------- État unique et honnête ---------- */
  function broadcastStates(force) {
    const mic = actualMic(), cam = actualCam();
    if (force || lastSentMic !== mic) {
      lastSentMic = mic;
      if (typeof sendMicState === 'function') { isMicOn = mic; sendMicState(); }
    }
    if (force || lastSentCam !== cam) {
      lastSentCam = cam;
      if (typeof sendCamState === 'function') { isCamOn = cam; sendCamState(); }
    }
  }
  function syncUI() {
    const mic = actualMic(), cam = actualCam();
    isMicOn = mic;
    isCamOn = cam;
    const btnMic = $id('btnMic'), btnCam = $id('btnCam');
    if (btnMic) {
      btnMic.classList.toggle('off', !mic);
      btnMic.setAttribute('aria-pressed', String(mic));
      btnMic.title = mic ? L('Micro activé (M) — cliquer pour couper',
                             'Microphone on (M) — click to mute')
                         : L('Micro coupé (M) — cliquer pour activer',
                             'Microphone off (M) — click to unmute');
    }
    if (btnCam) {
      btnCam.classList.toggle('off', !cam);
      btnCam.setAttribute('aria-pressed', String(cam));
      btnCam.title = cam ? L('Caméra activée (V) — cliquer pour couper',
                             'Camera on (V) — click to turn off')
                         : L('Caméra coupée (V) — cliquer pour activer',
                             'Camera off (V) — click to turn on');
    }
    const selfStatus = $id('selfMicStatus');
    if (selfStatus) selfStatus.classList.toggle('hidden', mic);
    const local = $id('local'), avatar = $id('selfAvatar');
    if (!sharingVideo()) {
      if (local) local.style.display = cam ? 'block' : 'none';
      if (avatar) avatar.style.display = cam ? 'none' : 'flex';
    }
    broadcastStates(false);
    return { mic, cam };
  }

  /* ---------- Couper = arrêter vraiment la piste ---------- */
  async function stopMicTrack() {
    if (!localStream) return;
    const mic0 = realMicTrack();
    if (mic0) mic0.enabled = false;
    if (!sharingAudio()) {
      const ph0 = ensurePlaceholder('audio');
      if (ph0) await replaceSenders('audio', ph0);
    }
    const tracks = localStream.getAudioTracks()
      .filter(t => !t._pliPlaceholder);
    for (const t of tracks) {
      try { localStream.removeTrack(t); } catch (_) {}
      t.onended = null; t.onmute = null; t.onunmute = null;
      try { t.stop(); } catch (_) {}
    }
    const ph = ensurePlaceholder('audio');
    if (!sharingAudio()) await replaceSenders('audio', ph);
    syncUI();
  }
  async function stopCamTrack() {
    if (!localStream) return;
    const input = inputVideoTrack();
    if (input) input.enabled = false;
    if (!sharingVideo()) {
      const ph0 = ensurePlaceholder('video');
      if (ph0) await replaceSenders('video', ph0);
    }
    // Arrêter les traitements d'abord, mais leur restauration de
    // la piste d'entrée ne doit jamais rallumer la caméra.
    try {
      if (typeof adaptiveVideoTrack !== 'undefined' && adaptiveVideoTrack &&
          typeof stopAdaptiveVideo === 'function')
        await stopAdaptiveVideo();
    } catch (_) {}
    try {
      if (typeof processedVideoTrack !== 'undefined' && processedVideoTrack &&
          typeof stopBackgroundEffect === 'function')
        await stopBackgroundEffect();
    } catch (_) {}
    const tracks = new Set(localStream.getVideoTracks()
      .filter(t => !t._pliPlaceholder));
    if (input) tracks.add(input);
    if (typeof originalVideoTrack !== 'undefined' && originalVideoTrack)
      tracks.add(originalVideoTrack);
    for (const t of tracks) {
      try { localStream.removeTrack(t); } catch (_) {}
      t.onended = null; t.onmute = null; t.onunmute = null;
      try { t.stop(); } catch (_) {}
    }
    const ph = ensurePlaceholder('video');
    if (!sharingVideo()) await replaceSenders('video', ph);
    const local = $id('local');
    if (local && !sharingVideo()) local.srcObject = localStream;
    syncUI();
  }

  /* ---------- Bascule micro / caméra ---------- */
  if (typeof toggleMic === 'function') {
    const _toggleMic = toggleMic;
    toggleMic = async function () {
      if (!localStream || micBusy) return;
      if (micWanted === null) micWanted = actualMic();
      if (micWanted) {
        micWanted = false;
        micBusy = true;
        try { await stopMicTrack(); } finally { micBusy = false; }
        if (typeof toast === 'function')
          toast(L('Micro coupé : piste arrêtée, le voyant doit s’éteindre.',
                  'Microphone off: track stopped, the light should go out.'));
        return;
      }
      micWanted = true;
      micBusy = true;
      try {
        // Pendant un partage audio/vidéo, la base remplacerait la
        // piste partagée par le micro : on acquiert sans toucher
        // aux senders, le partage continue, l'arrêt du partage
        // restaurera le micro (audit des senders).
        if (sharingAudio() && !realMicTrack()) {
          const s = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true,
                     autoGainControl: true, channelCount: { ideal: 1 } }
          });
          const t = s.getAudioTracks()[0];
          if (!t) throw new Error('no audio track');
          const ph = (typeof placeholderAudioTrack !== 'undefined')
            ? placeholderAudioTrack : null;
          if (ph) { try { localStream.removeTrack(ph); ph.stop(); } catch (_) {} placeholderAudioTrack = null; }
          localStream.addTrack(t);
          t.enabled = true;
        } else {
          await _toggleMic.apply(this, arguments);
        }
      } catch (e) {
        micWanted = false;
        if (typeof showMediaToast === 'function' &&
            typeof mediaErrorMessage === 'function')
          showMediaToast(mediaErrorMessage(e) +
            L(' Vous restez dans l’appel en mode écoute/chat.',
              ' You stay in the call in listen/chat mode.'));
      } finally { micBusy = false; }
      if (!actualMic()) micWanted = false;
      if (window.__pliRefreshScreenAudioMix) window.__pliRefreshScreenAudioMix();
      syncUI();
    };
  }

  if (typeof toggleCam === 'function') {
    const _toggleCam = toggleCam;
    toggleCam = async function () {
      if (!localStream || camBusyLocal) return;
      if (camWanted === null) camWanted = actualCam();
      if (camWanted) {
        camWanted = false;
        camBusyLocal = true;
        try { await stopCamTrack(); } finally { camBusyLocal = false; }
        if (typeof toast === 'function')
          toast(L('Caméra coupée : piste arrêtée, le voyant doit s’éteindre.',
                  'Camera off: track stopped, the light should go out.'));
        return;
      }
      camWanted = true;
      camBusyLocal = true;
      try {
        if (sharingVideo() && !inputVideoTrack()) {
          // Acquérir sans écraser le partage sur les senders.
          const q = (typeof quality !== 'undefined' && quality !== 'audio')
            ? quality : 'low';
          const constraints = (typeof getConstraintsForQuality === 'function')
            ? getConstraintsForQuality(q).video : true;
          const s = await navigator.mediaDevices.getUserMedia({ video: constraints });
          const t = s.getVideoTracks()[0];
          if (!t) throw new Error('no video track');
          const ph = (typeof placeholderVideoTrack !== 'undefined')
            ? placeholderVideoTrack : null;
          if (ph) { try { localStream.removeTrack(ph); ph.stop(); } catch (_) {} placeholderVideoTrack = null; }
          localStream.addTrack(t);
          t.enabled = true;
        } else {
          await _toggleCam.apply(this, arguments);
        }
      } catch (e) {
        camWanted = false;
        if (typeof showMediaToast === 'function' &&
            typeof mediaErrorMessage === 'function')
          showMediaToast(mediaErrorMessage(e) +
            L(' Vous restez dans l’appel ; réessayez avec le bouton Caméra.',
              ' You stay in the call; try again with the Camera button.'));
      } finally { camBusyLocal = false; }
      if (!actualCam()) camWanted = false;
      if (actualCam() && typeof setBackgroundEffect === 'function') {
        let mode = null;
        try { mode = localStorage.getItem('pliVideoPreview'); } catch (_) {}
        if (mode && mode !== 'none' &&
            !(typeof processedVideoTrack !== 'undefined' && processedVideoTrack)) {
          try { await setBackgroundEffect(mode); } catch (_) {}
        }
      }
      syncUI();
    };
  }

  /* ---------- Entrée / sortie ---------- */
  if (typeof enterCall === 'function') {
    const _enterCall = enterCall;
    enterCall = async function () {
      micWanted = !($id('micOff') && $id('micOff').checked);
      camWanted = !($id('audioOnly') && $id('audioOnly').checked);
      lastSentMic = null; lastSentCam = null;
      const r = await _enterCall.apply(this, arguments);
      // Permission refusée / périphérique absent : l'intention ne
      // doit pas faire croire que c'est activé.
      if (!actualMic()) micWanted = false;
      if (!actualCam()) camWanted = false;
      // Aperçu lobby : aucune piste ne doit survivre à l'entrée.
      if (window._previewStream) {
        window._previewStream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
        window._previewStream = null;
      }
      syncUI();
      return r;
    };
  }

  if (typeof hangup === 'function') {
    const _hangup = hangup;
    hangup = function () {
      // Capturer les pistes d'entrée des traitements AVANT la
      // sortie : après, localStream est null et personne ne les
      // arrêtait (voyant caméra allumé après avoir quitté).
      const orphan = new Set();
      if (typeof adaptiveVideoInput !== 'undefined' && adaptiveVideoInput)
        orphan.add(adaptiveVideoInput);
      if (typeof originalVideoTrack !== 'undefined' && originalVideoTrack)
        orphan.add(originalVideoTrack);
      if (localStream) localStream.getTracks().forEach(t => orphan.add(t));
      if (typeof screenStream !== 'undefined' && screenStream)
        screenStream.getTracks().forEach(t => orphan.add(t));
      micWanted = null; camWanted = null;
      lastSentMic = null; lastSentCam = null;
      const r = _hangup.apply(this, arguments);
      orphan.forEach(t => { try { t.stop(); } catch (_) {} });
      if (window._previewStream) {
        window._previewStream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
        window._previewStream = null;
      }
      return r;
    };
  }

  /* ---------- Changement de périphérique / flip / flou ---------- */
  if (typeof changeDevice === 'function') {
    const _changeDevice = changeDevice;
    changeDevice = async function (kind, id) {
      const wanted = kind === 'audioinput' ? micWanted : camWanted;
      if (wanted === false) {
        try {
          localStorage.setItem(kind === 'audioinput' ? 'pliMicId' : 'pliCamId', id);
        } catch (_) {}
        if (typeof toast === 'function')
          toast(kind === 'audioinput'
            ? L('Micro choisi, il reste coupé. Cliquez sur Micro pour l’activer.',
                'Microphone selected, it stays off. Click Microphone to turn it on.')
            : L('Caméra choisie, elle reste coupée. Cliquez sur Caméra pour l’activer.',
                'Camera selected, it stays off. Click Camera to turn it on.'));
        syncUI();
        return;
      }
      const r = await _changeDevice.apply(this, arguments);
      if (kind === 'audioinput') {
        if (wanted === false) {
          // Choisir un micro ne rallume pas un micro coupé.
          await stopMicTrack();
          if (typeof toast === 'function')
            toast(L('Micro choisi, il reste coupé. Cliquez sur Micro pour l’activer.',
                    'Microphone selected, it stays off. Click Microphone to turn it on.'));
        } else {
          const t = realMicTrack();
          if (t && live(t)) { t.enabled = true; micWanted = true; }
          if (!sharingAudio() && t) await replaceSenders('audio', t);
        }
      } else if (kind === 'videoinput') {
        if (wanted === false) {
          await stopCamTrack();
          if (typeof toast === 'function')
            toast(L('Caméra choisie, elle reste coupée. Cliquez sur Caméra pour l’activer.',
                    'Camera selected, it stays off. Click Camera to turn it on.'));
        } else {
          const t = inputVideoTrack();
          if (t && live(t)) { t.enabled = true; camWanted = true; }
          if (!sharingVideo()) await replaceSenders('video', outputVideoTrack());
        }
      }
      syncUI();
      return r;
    };
  }

  if (typeof flipCamera === 'function') {
    const _flipCamera = flipCamera;
    flipCamera = async function () {
      if (camWanted === false) {
        if (typeof toast === 'function')
          toast(L('Activez d’abord la caméra, puis changez de caméra.',
                  'Turn the camera on first, then switch camera.'));
        return;
      }
      const r = await _flipCamera.apply(this, arguments);
      const t = inputVideoTrack();
      if (t && live(t)) t.enabled = camWanted !== false;
      if (camWanted === false) await stopCamTrack();
      syncUI();
      return r;
    };
  }

  if (typeof setBackgroundEffect === 'function') {
    const _setBackgroundEffect = setBackgroundEffect;
    setBackgroundEffect = async function (mode) {
      if (mode && mode !== 'none' && !actualCam()) {
        if (typeof toast === 'function')
          toast(L('Activez d’abord la caméra : l’arrière-plan a besoin de votre image.',
                  'Turn your camera on first: the background needs your video.'));
        const sel = $id('prefBackground');
        if (sel) sel.value = 'none';
        try { localStorage.setItem('pliVideoPreview', 'none'); } catch (_) {}
        return;
      }
      const r = await _setBackgroundEffect.apply(this, arguments);
      if (camWanted === false) await stopCamTrack();
      else if (!sharingVideo()) await replaceSenders('video', outputVideoTrack());
      syncUI();
      return r;
    };
  }

  /* ---------- Partages : restauration honnête à l'arrêt ---------- */
  async function afterShareStop() {
    // Les restaurations « exactes » des partages peuvent remettre
    // une piste arrêtée/coupée : réaligner sur l'état voulu.
    if (camWanted === false) await stopCamTrack();
    else if (!sharingVideo()) {
      const out = outputVideoTrack();
      await replaceSenders('video', live(out) ? out : ensurePlaceholder('video'));
      if (camWanted && !actualCam() && inputVideoTrack() &&
          inputVideoTrack().readyState === 'ended') camWanted = false;
    }
    if (micWanted === false) await stopMicTrack();
    else if (!sharingAudio()) {
      const t = realMicTrack();
      await replaceSenders('audio', live(t) ? t : ensurePlaceholder('audio'));
    }
    syncUI();
    broadcastStates(true);
  }
  if (typeof stopScreenShare === 'function') {
    const _stopScreenShare = stopScreenShare;
    stopScreenShare = async function () {
      const r = await _stopScreenShare.apply(this, arguments);
      await afterShareStop();
      return r;
    };
  }
  if (typeof shareAudioOnly === 'function') {
    const _shareAudioOnly = shareAudioOnly;
    shareAudioOnly = async function () {
      const wasSharing = !!(window.__pliHardening &&
        window.__pliHardening.isAudioSharing &&
        window.__pliHardening.isAudioSharing());
      const r = await _shareAudioOnly.apply(this, arguments);
      if (wasSharing) await afterShareStop();
      else syncUI();
      return r;
    };
  }
  if (typeof window.shareVideoFile === 'function') {
    const _shareVideoFile = window.shareVideoFile;
    window.shareVideoFile = function () {
      const wasSharing = !!(window.__pliMoreMenu &&
        window.__pliMoreMenu.isVideoSharing &&
        window.__pliMoreMenu.isVideoSharing());
      const r = _shareVideoFile.apply(this, arguments);
      if (wasSharing) setTimeout(() => afterShareStop(), 350);
      return r;
    };
  }

  /* ---------- Acceptation : jamais sur une connexion morte ---------- */
  function freshPendingConn(item) {
    if (item && item.conn && item.conn.open) return item.conn;
    const peerId = item && item.peerId;
    const conn = peerId && typeof roomDataConnections !== 'undefined'
      ? roomDataConnections.get(peerId) : null;
    return (conn && conn.open) ? conn : null;
  }
  if (typeof approveJoin === 'function') {
    const _approveJoin = approveJoin;
    approveJoin = function (member) {
      const item = (typeof approvalRegistry !== 'undefined')
        ? approvalRegistry.get(String(member)) : null;
      if (item && item.state === 'pending') {
        const conn = freshPendingConn(item);
        if (!conn) {
          // La demande reste affichée : la personne renvoie sa
          // demande automatiquement (crash/migration), on
          // n'accepte pas un fantôme sur un canal fermé.
          if (typeof toast === 'function')
            toast(L((item.name || 'Cette personne') +
                    ' ne répond plus pour le moment, demande conservée : elle repartira automatiquement.',
                    (item.name || 'This person') +
                    ' is not responding right now, request kept: it will be resent automatically.'));
          if (typeof renderApprovalQueue === 'function') renderApprovalQueue();
          return;
        }
        item.conn = conn;
        // Ancienne tuile du même membre sous un autre peerId.
        const known = roomMembers.get(String(member));
        if (known && known.peerId && known.peerId !== item.peerId) {
          try {
            const oldTile = meshTiles.get(known.peerId);
            if (oldTile) oldTile.remove();
            meshTiles.delete(known.peerId);
          } catch (_) {}
          try { meshStreams.delete(known.peerId); } catch (_) {}
          try {
            const old = meshCalls.get(known.peerId);
            if (old) { meshCalls.delete(known.peerId); old._ignoreClose = true; old.close(); }
          } catch (_) {}
        }
      }
      const r = _approveJoin.apply(this, arguments);
      // Le nouvel arrivant reçoit tout de suite nos vrais états.
      setTimeout(() => broadcastStates(true), 250);
      return r;
    };
  }
  if (typeof rejectJoin === 'function') {
    const _rejectJoin = rejectJoin;
    rejectJoin = function (member) {
      const item = (typeof approvalRegistry !== 'undefined')
        ? approvalRegistry.get(String(member)) : null;
      if (item && item.state === 'pending') {
        const conn = freshPendingConn(item);
        if (conn) item.conn = conn;
      }
      return _rejectJoin.apply(this, arguments);
    };
  }

  /* ---------- États distants sur les tuiles ---------- */
  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    handleRoomData = function (d, conn) {
      const r = _handleRoomData.apply(this, arguments);
      if (d && (d.type === 'mic' || d.type === 'cam')) {
        const member = d.member && typeof roomMembers !== 'undefined'
          ? roomMembers.get(String(d.member)) : null;
        const peerId = (member && member.peerId) || (conn && conn.peer);
        if (member) member[d.type] = !!d.value;
        const tile = peerId && typeof meshTiles !== 'undefined'
          ? meshTiles.get(peerId) : null;
        if (tile) {
          if (d.type === 'mic') {
            const st = tile.querySelector('.tile-status');
            if (st) st.classList.toggle('hidden', !!d.value);
          } else {
            const av = tile.querySelector('.avatar');
            const v = tile.querySelector('video');
            if (av) av.style.display = d.value ? 'none' : 'flex';
            if (v) v.style.visibility = d.value ? '' : 'hidden';
          }
        }
        if (peerId === 'pli-' + roomCode) {
          if (d.type === 'mic') {
            const st = $id('remoteMicStatus');
            if (st) st.classList.toggle('hidden', !!d.value);
          } else {
            const av = $id('remoteAvatar');
            if (av && !d.value) av.style.display = 'flex';
          }
        }
      }
      if (d && d.type === 'join-approved' && !isHost)
        setTimeout(() => broadcastStates(true), 250);
      return r;
    };
  }

  /* ---------- Audit périodique : pistes, senders, tuiles ---------- */
  function watchTrack(t, kind) {
    if (!t || t._pliCrashMediaWatched) return;
    t._pliCrashMediaWatched = true;
    const prevMute = t.onmute, prevUnmute = t.onunmute, prevEnded = t.onended;
    t.onmute = e => {
      if (prevMute) try { prevMute(e); } catch (_) {}
      const now = Date.now();
      if (kind === 'audio' && micWanted && now - micMutedToastAt > 15000) {
        micMutedToastAt = now;
        if (typeof toast === 'function')
          toast(L('Micro sans signal (casque retiré ou utilisé ailleurs) : les autres ne vous entendent plus.',
                  'Microphone has no signal (headset removed or in use elsewhere): others cannot hear you.'));
      }
      if (kind === 'video' && camWanted && now - camMutedToastAt > 15000) {
        camMutedToastAt = now;
        if (typeof toast === 'function')
          toast(L('Caméra sans image (déjà utilisée par une autre application ?) : les autres voient votre avatar.',
                  'Camera has no picture (already in use by another app?): others see your avatar.'));
      }
      syncUI();
    };
    t.onunmute = e => {
      if (prevUnmute) try { prevUnmute(e); } catch (_) {}
      syncUI();
    };
    t.onended = e => {
      if (prevEnded) try { prevEnded(e); } catch (_) {}
      setTimeout(audit, 60);
    };
  }

  async function audit() {
    if (!inCall() || !localStream) return;
    // Doublons réels : une piste live oubliée garde le voyant allumé.
    for (const kind of ['audio', 'video']) {
      const tracks = (kind === 'audio'
        ? localStream.getAudioTracks() : localStream.getVideoTracks())
        .filter(t => !t._pliPlaceholder);
      const keep = kind === 'audio' ? realMicTrack() : outputVideoTrack();
      for (const t of tracks) {
        if (t !== keep && live(t)) {
          try { localStream.removeTrack(t); } catch (_) {}
          try { t.stop(); } catch (_) {}
        }
      }
    }
    // Réservation + vraie piste en même temps : retirer la
    // réservation, sinon un nouvel appel média envoie les deux.
    if (live(realMicTrack()) && typeof placeholderAudioTrack !== 'undefined' &&
        placeholderAudioTrack && localStream.getTracks().includes(placeholderAudioTrack)) {
      try { localStream.removeTrack(placeholderAudioTrack); placeholderAudioTrack.stop(); } catch (_) {}
      placeholderAudioTrack = null;
    }
    if (live(inputVideoTrack()) && typeof placeholderVideoTrack !== 'undefined' &&
        placeholderVideoTrack && localStream.getTracks().includes(placeholderVideoTrack)) {
      try { localStream.removeTrack(placeholderVideoTrack); placeholderVideoTrack.stop(); } catch (_) {}
      placeholderVideoTrack = null;
    }
    const mic = realMicTrack(), camIn = inputVideoTrack();
    watchTrack(mic, 'audio');
    watchTrack(camIn, 'video');

    // Piste terminée : état coupé propre, pas d'interface menteuse.
    if (camIn && camIn.readyState === 'ended' && camWanted && !camBusyLocal) {
      camWanted = false;
      await stopCamTrack();
      const now = Date.now();
      if (now - camLostToastAt > 15000) {
        camLostToastAt = now;
        if (typeof toast === 'function')
          toast(L('Caméra déconnectée : caméra coupée, vous restez dans l’appel. Rebranchez-la puis cliquez sur Caméra.',
                  'Camera disconnected: camera off, you stay in the call. Plug it back in and click Camera.'));
      }
    }
    if (mic && mic.readyState === 'ended' && micWanted && !micBusy) {
      // Laisser la réacquisition casque/micro (résilience) agir,
      // puis seulement déclarer coupé si rien n'est revenu.
      setTimeout(async () => {
        const cur = realMicTrack();
        if (micWanted && (!cur || cur.readyState === 'ended')) {
          micWanted = false;
          await stopMicTrack();
        }
        syncUI();
      }, 2200);
    }
    // enabled=false sans passer par nos boutons (qualité audio,
    // ancien chemin) = intention coupée : arrêter vraiment.
    if (micWanted && live(mic) && !mic.enabled && !micBusy) {
      micWanted = false;
      await stopMicTrack();
    }
    if (camWanted && live(camIn) && !camIn.enabled && !camBusyLocal) {
      camWanted = false;
      await stopCamTrack();
    }
    // Coupé mais piste encore live (ancien chemin, partage…) :
    if (micWanted === false && live(realMicTrack()) && !micBusy) await stopMicTrack();
    if (camWanted === false && live(inputVideoTrack()) && !camBusyLocal) await stopCamTrack();

    // Senders alignés sur l'état réel (hors partages).
    if (!sharingAudio()) {
      const want = actualMic() ? realMicTrack() : ensurePlaceholder('audio');
      if (want) await replaceSenders('audio', want);
    }
    if (!sharingVideo()) {
      const want = actualCam() ? outputVideoTrack() : ensurePlaceholder('video');
      if (want) await replaceSenders('video', want);
    }

    // Tuiles distantes : avatar/icône selon l'état annoncé.
    if (typeof meshTiles !== 'undefined' && typeof roomMembers !== 'undefined') {
      for (const m of roomMembers.values()) {
        if (!m || m.id === localMemberId || !m.peerId) continue;
        const tile = meshTiles.get(m.peerId);
        if (!tile) continue;
        if (typeof m.mic === 'boolean') {
          const st = tile.querySelector('.tile-status');
          if (st) st.classList.toggle('hidden', m.mic);
        }
        if (typeof m.cam === 'boolean') {
          const av = tile.querySelector('.avatar');
          const v = tile.querySelector('video');
          if (av) av.style.display = m.cam ? 'none' : 'flex';
          if (v) v.style.visibility = m.cam ? '' : 'hidden';
        }
      }
    }
    syncUI();
  }
  setInterval(() => { audit().catch(() => {}); }, 700);

  window.__pliCrashMedia = {
    syncUI, audit, actualMic, actualCam,
    wanted: () => ({ mic: micWanted, cam: camWanted }),
    setWanted(mic, cam) { micWanted = mic; camWanted = cam; }
  };
})();
