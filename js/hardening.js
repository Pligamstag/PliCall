// ============================================================
// Pli Call — durcissement (chargé EN DERNIER, après controls.js)
// 1. Menu Plus ⋯ / réactions : position fixed ancrée au bouton,
//    jamais rognés par la barre défilante mobile.
// 2. Partage audio seul et arrière-plan flou : comportements
//    honnêtes, toutes connexions, état visible.
// 3. Appel optimisé : préférence codec VP8, Opus mono/FEC/DTX,
//    coupure des traitements canvas en économie / basse qualité.
// 4. Anti-abus côté client : créations, codes, chat, réactions,
//    fichiers, file d'approbation. (La vraie protection serveur
//    reste les identifiants TURN temporaires, en attente des
//    variables Metered de Samy dans Netlify.)
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;
  const now = () => Date.now();

  /* ----------------------------------------------------------
     1. MENUS FIXES ANCRÉS (menu Plus, réactions)
     ---------------------------------------------------------- */
  function anchorPanel(panel, anchor) {
    if (!panel || !anchor) return;
    const r = anchor.getBoundingClientRect();
    const w = Math.min(panel.id === 'menu' ? 320 : 260, innerWidth - 16);
    panel.style.position = 'fixed';
    panel.style.width = panel.id === 'menu' ? w + 'px' : '';
    panel.style.maxWidth = 'calc(100vw - 16px)';
    panel.style.maxHeight = 'min(62dvh, 520px)';
    panel.style.overflowY = 'auto';
    panel.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
    panel.style.right = 'auto';
    panel.style.bottom = Math.max(8, innerHeight - r.top + 8) + 'px';
    panel.style.top = 'auto';
    // Pas de z-index inline : l'échelle CSS (interface.css) fait foi.
  }
  function visibleAnchor(id) {
    const el = $(id);
    if (el && el.offsetParent !== null && getComputedStyle(el).display !== 'none') return el;
    return $('btnMore');
  }
  function repositionOpenPanels() {
    const menu = $('menu'), emoji = $('emojiPanel');
    if (menu && menu.classList.contains('show')) anchorPanel(menu, $('btnMore'));
    if (emoji && emoji.classList.contains('show')) anchorPanel(emoji, visibleAnchor('btnReaction'));
  }
  const _toggleMenu = toggleMenu;
  toggleMenu = function () {
    _toggleMenu.apply(this, arguments);
    repositionOpenPanels();
    const menu = $('menu');
    if (menu && menu.classList.contains('show')) {
      const first = menu.querySelector('button:not(.popup-close)');
      if (first) first.focus();
    }
  };
  const _toggleEmoji = toggleEmoji;
  toggleEmoji = function () {
    _toggleEmoji.apply(this, arguments);
    repositionOpenPanels();
  };
  addEventListener('resize', repositionOpenPanels);
  addEventListener('orientationchange', () => setTimeout(repositionOpenPanels, 60));
  document.addEventListener('DOMContentLoaded', () => {
    const bar = $('bar');
    if (bar) bar.addEventListener('scroll', repositionOpenPanels, { passive: true });
    const more = $('btnMore');
    if (more) { more.setAttribute('aria-haspopup', 'menu'); more.setAttribute('aria-controls', 'menu'); }
  });

  /* ----------------------------------------------------------
     2a. PARTAGE AUDIO SEUL : toutes les connexions, piste vidéo
         gardée vivante (la stopper termine souvent le partage),
         état visible, restauration exacte par sender.
     ---------------------------------------------------------- */
  let audioShare = null; // { stream, originals: [[sender, track], …] }
  function audioSendersAll() {
    const senders = [];
    const collect = (pc) => {
      if (!pc) return;
      (pc.getTransceivers ? pc.getTransceivers() : []).forEach(t => {
        const k = (t.sender && t.sender.track && t.sender.track.kind) ||
                  (t.receiver && t.receiver.track && t.receiver.track.kind);
        if (k === 'audio' && t.sender && !senders.includes(t.sender)) senders.push(t.sender);
      });
      pc.getSenders().forEach(s => {
        if (s.track && s.track.kind === 'audio' && !senders.includes(s)) senders.push(s);
      });
    };
    if (typeof currentCall !== 'undefined') collect(currentCall && currentCall.peerConnection);
    if (typeof meshCalls !== 'undefined') for (const c of meshCalls.values()) collect(c.peerConnection);
    return senders;
  }
  function syncAudioShareItem() {
    document.querySelectorAll('#menu button').forEach(b => {
      if ((b.getAttribute('onclick') || '').includes('shareAudioOnly')) {
        b.textContent = audioShare
          ? L('Arrêter le partage audio', 'Stop audio sharing')
          : L('Partager uniquement l’audio', 'Share audio only');
        b.setAttribute('aria-pressed', String(!!audioShare));
      }
    });
  }
  async function stopAudioShare(silent) {
    if (!audioShare) return;
    const { stream, originals } = audioShare;
    audioShare = null;
    for (const [sender, track] of originals) {
      try { await sender.replaceTrack(track || null); } catch (_) {}
    }
    stream.getTracks().forEach(t => { t.onended = null; try { t.stop(); } catch (_) {} });
    syncAudioShareItem();
    if (!silent) toast(L('Partage audio arrêté, micro restauré.', 'Audio sharing stopped, microphone restored.'));
  }
  shareAudioOnly = async function () {
    const menu = $('menu'); if (menu) menu.classList.remove('show');
    if (audioShare) { await stopAudioShare(false); return; }
    if (typeof isScreenSharing !== 'undefined' && isScreenSharing) {
      toast(L('Arrêtez d’abord le partage d’écran.', 'Stop screen sharing first.'));
      return;
    }
    if (window.__pliMoreMenu && window.__pliMoreMenu.isVideoSharing && window.__pliMoreMenu.isVideoSharing()) {
      toast(L('Arrêtez d’abord le partage vidéo.', 'Stop video sharing first.'));
      return;
    }
    const senders = audioSendersAll();
    if (!senders.length) {
      toast(L('Attendez qu’un participant rejoigne pour partager l’audio.', 'Wait for a participant to join before sharing audio.'));
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      toast(tr('shareAudioUnsupported'));
      return;
    }
    let stream = null;
    try {
      // Chrome exige une piste vidéo dans la demande pour proposer l'audio
      // d'onglet ; on la garde vivante mais désactivée au lieu de la stopper.
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 1, max: 1 }, width: { ideal: 320 }, height: { ideal: 180 } },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const audio = stream.getAudioTracks()[0];
      if (!audio) {
        stream.getTracks().forEach(t => t.stop());
        toast(tr('shareAudioUnsupported'));
        return;
      }
      stream.getVideoTracks().forEach(t => { t.enabled = false; });
      const originals = [];
      for (const sender of senders) {
        originals.push([sender, sender.track]);
        await sender.replaceTrack(audio);
      }
      audioShare = { stream, originals };
      const ended = () => { stopAudioShare(false); };
      audio.onended = ended;
      stream.getVideoTracks().forEach(t => { t.onended = ended; });
      syncAudioShareItem();
      toast(L('Partage audio activé : les autres entendent cette source à la place de votre micro. Recliquez dans Plus ⋯ pour arrêter.',
              'Audio sharing on: others hear this source instead of your microphone. Click again in More ⋯ to stop.'));
    } catch (e) {
      if (stream) stream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
      audioShare = null;
      syncAudioShareItem();
      if (!e || e.name !== 'AbortError') toast(tr('shareAudioUnsupported'));
    }
  };

  if (typeof hangup === 'function') {
    const _hangupAudioShare = hangup;
    hangup = function () {
      if (audioShare) stopAudioShare(true);
      return _hangupAudioShare.apply(this, arguments);
    };
  }

  /* ----------------------------------------------------------
     2b. ARRIÈRE-PLAN FLOU : jamais d'état trompeur.
         Sans caméra active, en partage d'écran ou en économie,
         on refuse clairement et on ne mémorise pas « flou ».
     ---------------------------------------------------------- */
  const _setBackgroundControls = setBackground;
  setBackground = async function () {
    const menu = $('menu'); if (menu) menu.classList.remove('show');
    let current = 'none';
    try { current = localStorage.getItem('pliVideoPreview') || 'none'; } catch (_) {}
    const next = current === 'blur' ? 'none' : 'blur';
    if (next === 'blur') {
      const cam = typeof realVideoTrack === 'function' ? realVideoTrack() : null;
      if (!cam || cam.readyState === 'ended' || (typeof isCamOn !== 'undefined' && !isCamOn)) {
        toast(L('Activez d’abord la caméra : le flou d’arrière-plan a besoin de votre image.',
                'Turn your camera on first: background blur needs your video.'));
        return;
      }
      if (typeof isScreenSharing !== 'undefined' && isScreenSharing) {
        toast(L('Le flou d’arrière-plan ne s’applique pas au partage d’écran.',
                'Background blur does not apply to screen sharing.'));
        return;
      }
      if (typeof qc !== 'undefined' && (qc.saver || qc.level <= 2)) {
        toast(L('Flou d’arrière-plan désactivé en économie / très faible connexion pour garder l’appel fluide.',
                'Background blur is off in saver / very low connection mode to keep the call smooth.'));
        return;
      }
    }
    try {
      await _setBackgroundControls.apply(this, arguments);
      // Vérification honnête : le flou n'est « activé » que si une piste
      // traitée est réellement envoyée, sinon on revient à « aucun ».
      if (next === 'blur' && typeof processedVideoTrack !== 'undefined' && !processedVideoTrack) {
        try { localStorage.setItem('pliVideoPreview', 'none'); } catch (_) {}
        if (typeof setVideoPreview === 'function') setVideoPreview('none');
        toast(L('Flou d’arrière-plan indisponible ici : aucun effet appliqué, votre image normale est envoyée.',
                'Background blur unavailable here: no effect applied, your normal video is sent.'));
      }
    } catch (_) {
      try { localStorage.setItem('pliVideoPreview', 'none'); } catch (_) {}
      toast(L('Flou d’arrière-plan indisponible ici : aucun effet appliqué.',
              'Background blur unavailable here: no effect applied.'));
    }
  };

  /* ----------------------------------------------------------
     3a. CODEC VIDÉO + OPUS : VP8 d'abord (compatibilité, CPU
         faible), AV1 en dernier et jamais en économie/mobile
         faible ; Opus mono, FEC en bande, DTX, débit moyen
         maximal selon le niveau (16 kb/s en ultra-économie).
     ---------------------------------------------------------- */
  function opusBitrate() {
    if (typeof qc === 'undefined') return 32000;
    if (qc.saver || qc.level === 0) return 16000;
    if (qc.level <= 2) return 20000;
    if (qc.level >= 6) return 48000;
    return 32000;
  }
  function mungeSdp(sdp) {
    if (!sdp || typeof sdp !== 'string') return sdp;
    const lines = sdp.split(/\r\n|\n/);
    let opusPayload = null;
    for (const line of lines) {
      const m = line.match(/^a=rtpmap:(\d+) opus\/48000/i);
      if (m) { opusPayload = m[1]; break; }
    }
    if (!opusPayload) return sdp;
    const params = 'minptime=20;useinbandfec=1;usedtx=1;stereo=0;sprop-stereo=0;maxaveragebitrate=' + opusBitrate();
    let found = false;
    const out = lines.map(line => {
      if (line.startsWith('a=fmtp:' + opusPayload + ' ')) {
        found = true;
        const existing = line.slice(('a=fmtp:' + opusPayload + ' ').length)
          .split(';').map(s => s.trim()).filter(Boolean)
          .filter(s => !/^(minptime|useinbandfec|usedtx|stereo|sprop-stereo|maxaveragebitrate)=/i.test(s));
        return 'a=fmtp:' + opusPayload + ' ' + existing.concat(params.split(';')).join(';');
      }
      return line;
    });
    if (!found) {
      const idx = out.findIndex(l => l.startsWith('a=rtpmap:' + opusPayload + ' '));
      if (idx >= 0) out.splice(idx + 1, 0, 'a=fmtp:' + opusPayload + ' ' + params);
    }
    return out.join('\r\n');
  }
  function preferVideoCodecs(pc) {
    try {
      if (!pc || !pc.getTransceivers || typeof RTCRtpSender === 'undefined' ||
          !RTCRtpSender.getCapabilities) return;
      const caps = RTCRtpSender.getCapabilities('video');
      if (!caps || !caps.codecs) return;
      const saver = typeof qc !== 'undefined' && qc.saver;
      const rank = (mime) => {
        const m = String(mime || '').toLowerCase();
        if (m.includes('vp8')) return 0;
        if (m.includes('vp9')) return 1;
        if (m.includes('h264')) return 2;
        if (m.includes('av1')) return saver ? 99 : 3; // AV1 : économe en débit, coûteux en CPU
        return 4;
      };
      let codecs = [...caps.codecs].sort((a, b) => rank(a.mimeType) - rank(b.mimeType));
      if (saver) codecs = codecs.filter(c => !String(c.mimeType).toLowerCase().includes('av1'));
      pc.getTransceivers().forEach(t => {
        const kind = (t.sender && t.sender.track && t.sender.track.kind) ||
                     (t.receiver && t.receiver.track && t.receiver.track.kind);
        if (kind === 'video' && t.setCodecPreferences) {
          try { t.setCodecPreferences(codecs); } catch (_) {}
        }
      });
    } catch (_) {}
  }
  if (typeof window !== 'undefined' && window.RTCPeerConnection && !window.__pliPcPatched) {
    window.__pliPcPatched = true;
    const NativePC = window.RTCPeerConnection;
    class PliPeerConnection extends NativePC {
      async createOffer(options) {
        preferVideoCodecs(this);
        const offer = await super.createOffer(options);
        if (offer && offer.sdp) {
          try { return new RTCSessionDescription({ type: offer.type, sdp: mungeSdp(offer.sdp) }); }
          catch (_) { return offer; }
        }
        return offer;
      }
      async createAnswer(options) {
        preferVideoCodecs(this);
        const answer = await super.createAnswer(options);
        if (answer && answer.sdp) {
          try { return new RTCSessionDescription({ type: answer.type, sdp: mungeSdp(answer.sdp) }); }
          catch (_) { return answer; }
        }
        return answer;
      }
    }
    window.RTCPeerConnection = PliPeerConnection;
  }

  /* ----------------------------------------------------------
     3b. TRAITEMENTS CANVAS : coupés en économie, audio seul
         et basse qualité (luminosité adaptative + flou), pour
         rendre CPU/batterie à l'appel. Réactivés ensuite.
     ---------------------------------------------------------- */
  function canvasProcessingAllowed() {
    if (typeof qc === 'undefined') return true;
    return !qc.saver && qc.level > 2;
  }
  async function gateCanvasProcessing() {
    if (canvasProcessingAllowed()) return;
    try {
      if (typeof adaptiveVideoTrack !== 'undefined' && adaptiveVideoTrack &&
          typeof stopAdaptiveVideo === 'function') await stopAdaptiveVideo();
    } catch (_) {}
    try {
      if (typeof processedVideoTrack !== 'undefined' && processedVideoTrack &&
          typeof stopBackgroundEffect === 'function') {
        await stopBackgroundEffect();
        // Préférence conservée : l'effet reviendra quand le réseau ira mieux,
        // on ne l'efface pas définitivement pour une coupure temporaire.
        toast(L('Effets vidéo coupés pour garder l’appel fluide sur ce réseau.',
                'Video effects turned off to keep the call smooth on this network.'));
      }
    } catch (_) {}
  }
  if (typeof ensureAdaptiveVideo === 'function') {
    const _ensureAdaptive = ensureAdaptiveVideo;
    ensureAdaptiveVideo = function () {
      if (!canvasProcessingAllowed()) { gateCanvasProcessing(); return; }
      return _ensureAdaptive.apply(this, arguments);
    };
  }
  if (typeof startAdaptiveVideo === 'function') {
    const _startAdaptive = startAdaptiveVideo;
    startAdaptiveVideo = function () {
      if (!canvasProcessingAllowed()) return Promise.resolve();
      return _startAdaptive.apply(this, arguments);
    };
  }
  if (typeof qcSet === 'function') {
    const _qcSet = qcSet;
    qcSet = function () {
      const r = _qcSet.apply(this, arguments);
      gateCanvasProcessing();
      return r;
    };
  }
  if (typeof toggleDataSaver === 'function') {
    const _toggleSaver = toggleDataSaver;
    toggleDataSaver = async function () {
      const r = _toggleSaver.apply(this, arguments);
      const saver = typeof qc !== 'undefined' && qc.saver;
      if (saver) {
        await gateCanvasProcessing();
        // Capture directement plus basse en économie.
        try {
          const track = typeof realVideoTrack === 'function' ? realVideoTrack() : null;
          if (track && track.applyConstraints) {
            await track.applyConstraints({
              width: { ideal: 320, max: 320 }, height: { ideal: 240, max: 240 },
              frameRate: { ideal: 12, max: 12 }
            });
          }
        } catch (_) {}
        if (typeof qcApply === 'function' && typeof qcPeerConnections === 'function') {
          for (const pc of qcPeerConnections()) { try { await qcApply(pc); } catch (_) {} }
        }
      } else {
        // Retour au maximum possible : recapture haute, l'adaptatif décidera.
        try {
          const track = typeof realVideoTrack === 'function' ? realVideoTrack() : null;
          if (track && track.applyConstraints) {
            await track.applyConstraints({
              width: { ideal: 1280, max: 1280 }, height: { ideal: 720, max: 720 },
              frameRate: { ideal: 30, max: 30 }
            });
          }
        } catch (_) {}
        if (typeof ensureAdaptiveVideo === 'function') ensureAdaptiveVideo();
      }
      return r;
    };
  }
  // Partage d'écran : contentHint texte + plafond appliqué tout de suite.
  if (typeof startScreenShare === 'function') {
    const _startScreen = startScreenShare;
    startScreenShare = async function () {
      const r = await _startScreen.apply(this, arguments);
      try {
        const track = typeof screenStream !== 'undefined' && screenStream &&
          screenStream.getVideoTracks()[0];
        if (track) track.contentHint = 'detail';
      } catch (_) {}
      if (typeof qc !== 'undefined') qc.applied = '';
      if (typeof qcApply === 'function' && typeof qcPeerConnections === 'function') {
        for (const pc of qcPeerConnections()) { try { await qcApply(pc); } catch (_) {} }
      }
      return r;
    };
  }

  /* ----------------------------------------------------------
     4. ANTI-ABUS CLIENT
     ---------------------------------------------------------- */
  const buckets = new Map();
  function rateOk(key, max, windowMs) {
    const t = now();
    const list = (buckets.get(key) || []).filter(x => t - x < windowMs);
    if (list.length >= max) { buckets.set(key, list); return false; }
    list.push(t);
    buckets.set(key, list);
    return true;
  }
  function tooFast(key, minMs) {
    const t = now(), last = buckets.get(key + ':last') || 0;
    if (t - last < minMs) return true;
    buckets.set(key + ':last', t);
    return false;
  }

  // Créations / tentatives de code en rafale
  if (typeof createRoom === 'function') {
    const _createRoom = createRoom;
    createRoom = function () {
      if (tooFast('create', 2500) || !rateOk('create:burst', 20, 10 * 60 * 1000)) {
        showJoinError(L('Créations trop rapprochées. Attendez quelques secondes puis réessayez.',
                        'Too many creations in a row. Wait a few seconds and try again.'));
        return;
      }
      return _createRoom.apply(this, arguments);
    };
  }
  if (typeof joinRoom === 'function') {
    const _joinRoom = joinRoom;
    joinRoom = function () {
      if (tooFast('join', 1200) || !rateOk('join:burst', 30, 5 * 60 * 1000)) {
        showJoinError(L('Trop de tentatives rapprochées. Attendez un instant puis réessayez.',
                        'Too many attempts in a row. Wait a moment and try again.'));
        return;
      }
      return _joinRoom.apply(this, arguments);
    };
  }

  // Chat sortant : longueur + débit
  if (typeof sendChat === 'function') {
    const _sendChat = sendChat;
    sendChat = function (ev) {
      const input = $('chatInput');
      if (input && input.value.trim().length > 1000) {
        ev.preventDefault();
        input.value = input.value.trim().slice(0, 1000);
        toast(L('Message limité à 1 000 caractères.', 'Messages are limited to 1,000 characters.'));
        return;
      }
      if (input && input.value.trim() && (tooFast('chat', 250) || !rateOk('chat:burst', 10, 10000))) {
        ev.preventDefault();
        toast(L('Messages trop rapprochés, ralentissez un peu.', 'Messages too fast, please slow down a little.'));
        return;
      }
      return _sendChat.apply(this, arguments);
    };
  }
  // Réactions sortantes
  if (typeof sendEmoji === 'function') {
    const _sendEmoji = sendEmoji;
    sendEmoji = function () {
      if (!rateOk('emoji:burst', 15, 10000)) return;
      return _sendEmoji.apply(this, arguments);
    };
  }
  // Fichiers sortants : nombre, taille en économie, un transfert à la fois
  if (typeof filesSelected === 'function') {
    const _filesSelected = filesSelected;
    filesSelected = function (list) {
      const files = [...list];
      if (!files.length) return;
      if (files.length > 20) {
        toast(L('20 fichiers maximum à la fois.', 'Maximum 20 files at a time.'));
        return;
      }
      if (typeof outgoingFiles !== 'undefined' && outgoingFiles.size > 0) {
        toast(L('Un transfert est déjà en cours. Attendez sa fin.', 'A transfer is already running. Wait for it to finish.'));
        return;
      }
      const total = files.reduce((n, f) => n + (f.size || 0), 0);
      const saver = typeof qc !== 'undefined' && qc.saver;
      const limit = saver ? 25 * 1024 * 1024 : 200 * 1024 * 1024;
      if (total > limit) {
        toast(saver
          ? L('En économie maximale, les fichiers sont limités à 25 Mo.', 'In maximum saver mode, files are limited to 25 MB.')
          : L('Sélection trop volumineuse (limite : 200 Mo).', 'Selection too large (200 MB limit).'));
        return;
      }
      if (!rateOk('files:burst', 6, 60000)) {
        toast(L('Transferts trop rapprochés, attendez un instant.', 'Transfers too close together, wait a moment.'));
        return;
      }
      return _filesSelected.apply(this, arguments);
    };
  }

  // File d'approbation : plafonnée, dédupliquée par membre (déjà le cas),
  // tentatives par pair limitées.
  if (typeof addPendingApproval === 'function') {
    const _addPending = addPendingApproval;
    addPendingApproval = function (d, conn) {
      const member = String((d && d.member) || '');
      const peerId = String((conn && conn.peer) || '');
      const already = typeof approvalRegistry !== 'undefined' && approvalRegistry.has(member) &&
        approvalRegistry.get(member).state === 'pending';
      if (!already) {
        const pending = typeof approvalPendingEntries === 'function'
          ? approvalPendingEntries().length : 0;
        if (pending >= 12) { // débit par pair déjà limité dans join-flow.js
          try {
            if (conn && conn.send) conn.send({
              type: 'join-refused', member,
              message: L('File d’attente pleine. Réessayez dans un instant.',
                         'Waiting queue is full. Try again in a moment.')
            });
          } catch (_) {}
          setTimeout(() => { try { conn && conn.close && conn.close(); } catch (_) {} }, 250);
          return;
        }
      }
      return _addPending.apply(this, arguments);
    };
  }

  // Données entrantes : validation + débit par pair, avant tout traitement.
  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    const REACTIONS = ['👍', '👎', '😂', '❤️', '🎉', '😮', '😢', '👏', '🔥', '🙏', '✋'];
    handleRoomData = function (d, conn) {
      if (!d || typeof d !== 'object' || typeof d.type !== 'string') return;
      const peerId = String((conn && conn.peer) || 'unknown');
      if (d.type === 'chat') {
        if (typeof d.value !== 'string' || d.value.length > 1000) return;
        if (!rateOk('in-chat:' + peerId, 15, 10000)) return;
      } else if (d.type === 'emoji') {
        if (!REACTIONS.includes(d.value)) return;
        if (!rateOk('in-emoji:' + peerId, 25, 10000)) return;
      } else if (d.type === 'hand' || d.type === 'mic' || d.type === 'cam' || d.type === 'vq') {
        if (!rateOk('in-state:' + peerId, 40, 10000)) return;
      } else if (d.type === 'file-meta') {
        const limit = 200 * 1024 * 1024;
        if (typeof d.id !== 'string' || d.id.length > 80 ||
            typeof d.name !== 'string' || d.name.length > 240 ||
            !Number.isFinite(d.size) || d.size < 0 || d.size > limit ||
            !Number.isInteger(d.chunks) || d.chunks < 1 ||
            d.chunks !== Math.max(1, Math.ceil(d.size / (24 * 1024)))) return;
        if (typeof incomingFiles !== 'undefined' && incomingFiles.size >= 2 &&
            !incomingFiles.has(d.id)) return;
        if (!rateOk('in-file:' + peerId, 30, 60000)) return; // envoi autorisé : 20 fichiers d'un coup
      } else if (d.type === 'file-chunk') {
        if (typeof d.data !== 'string' || d.data.length > 40000) return;
        const rec = typeof incomingFiles !== 'undefined' ? incomingFiles.get(d.id) : null;
        if (rec && rec.bytes > rec.meta.size) {
          incomingFiles.delete(d.id);
          return;
        }
      } else if (d.type === 'tile-quality') {
        if (![160, 240, 360, 480, 720].includes(d.height)) return;
        if (!rateOk('in-tileq:' + peerId, 10, 10000)) return;
      } else if (d.type === 'room-state' || d.type === 'host-left') {
        if (Array.isArray(d.members) && d.members.length > 100) return;
        if (!rateOk('in-room:' + peerId, 60, 10000)) return;
      } else if (d.type === 'hello' || d.type === 'direct-hello' || d.type === 'join-request') {
        if (d.name != null && String(d.name).length > 80) d = { ...d, name: String(d.name).slice(0, 80) };
        if (d.value != null && String(d.value).length > 80) d = { ...d, value: String(d.value).slice(0, 80) };
      }
      return _handleRoomData(d, conn);
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const input = $('chatInput');
    if (input) input.maxLength = 1000;
    syncAudioShareItem();
    repositionOpenPanels();
  });

  // Exposé pour les tests locaux (aucun secret, fonctions pures).
  window.__pliHardening = { mungeSdp, opusBitrate, rateOk, anchorPanel, isAudioSharing: () => !!audioShare };
})();
