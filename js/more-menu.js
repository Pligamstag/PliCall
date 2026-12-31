// ============================================================
// Pli Call — menu Plus ⋯ façon Jitsi Meet (chargé EN DERNIER)
//
// 1. CORRIGE le bouton Plus qui ne s'ouvrait pas : le gestionnaire
//    document de call-ui.js refermait le menu dans le même clic
//    (il n'excluait pas #btnMore). Ici, le clic est arrêté net et
//    l'ouverture/fermeture est gérée à un seul endroit.
// 2. Menu riche, chaque entrée fonctionnelle : statistiques de
//    l'appel, arrière-plan, suppression du bruit, partage audio,
//    partage d'une vidéo, enregistrement local, plein écran,
//    paramètres de performance, économie maximale, diagnostic…
//    (Pas d'options de sécurité : Samy n'en veut pas.)
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;
  const pref = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }
  };
  const menu = () => $('menu');
  const closeMenu = () => { const m = menu(); if (m) m.classList.remove('show'); syncAria(); };
  function syncAria() {
    const b = $('btnMore'), m = menu();
    if (b && m) b.setAttribute('aria-expanded', String(m.classList.contains('show')));
  }
  function anchor() {
    const m = menu();
    if (m && m.classList.contains('show') && window.__pliHardening)
      window.__pliHardening.anchorPanel(m, $('btnMore'));
  }

  /* ----------------------------------------------------------
     1. OUVERTURE / FERMETURE — un seul endroit, clic arrêté
     ---------------------------------------------------------- */
  toggleMenu = function (ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    const m = menu(); if (!m) return;
    const was = m.classList.contains('show');
    if (typeof closePopups === 'function') closePopups();
    if (!was) {
      buildMenu();
      refreshLabels();
      m.classList.add('show');
      anchor();
      const first = m.querySelector('button:not(.popup-close)');
      if (first) first.focus();
    }
    syncAria();
  };
  // Même bug sur le bouton Réaction : même correctif.
  const _toggleEmoji = toggleEmoji;
  toggleEmoji = function (ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    _toggleEmoji.apply(this, arguments);
    const e = $('emojiPanel');
    if (e && e.classList.contains('show') && window.__pliHardening) {
      const anchorEl = ($('btnReaction') && $('btnReaction').offsetParent !== null)
        ? $('btnReaction') : $('btnMore');
      window.__pliHardening.anchorPanel(e, anchorEl);
    }
  };

  /* ----------------------------------------------------------
     2. SUPPRESSION DU BRUIT (micro)
     Préférence persistante, appliquée à la piste en cours et
     à toute capture micro suivante.
     ---------------------------------------------------------- */
  let noiseOn = pref.get('pliNoiseSuppression') !== '0'; // activée par défaut
  function applyNoiseToTrack() {
    const t = typeof realAudioTrack === 'function' ? realAudioTrack() : null;
    if (!t || !t.applyConstraints) return Promise.resolve(false);
    return t.applyConstraints({
      noiseSuppression: noiseOn, echoCancellation: true, autoGainControl: true
    }).then(() => {
      const s = t.getSettings ? t.getSettings() : {};
      return s.noiseSuppression === undefined || s.noiseSuppression === noiseOn;
    }).catch(() => false);
  }
  // Toute capture micro future respecte la préférence.
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia &&
      !navigator.mediaDevices.__pliNoiseWrapped) {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = function (constraints) {
      if (constraints && constraints.audio) {
        const audio = constraints.audio === true ? {} : { ...constraints.audio };
        audio.noiseSuppression = noiseOn; // préférence toujours prioritaire
        constraints = { ...constraints, audio };
      }
      return orig(constraints);
    };
    navigator.mediaDevices.__pliNoiseWrapped = true;
  }
  window.toggleNoiseSuppression = async function () {
    noiseOn = !noiseOn;
    pref.set('pliNoiseSuppression', noiseOn ? '1' : '0');
    const applied = await applyNoiseToTrack();
    toast(noiseOn
      ? L('Suppression du bruit activée' + (applied ? '.' : ' (appliquée à la prochaine activation du micro).'),
          'Noise suppression on' + (applied ? '.' : ' (applies next time the mic turns on).'))
      : L('Suppression du bruit désactivée.', 'Noise suppression off.'));
    refreshLabels();
  };

  /* ----------------------------------------------------------
     3. STATISTIQUES DE L'APPEL (par participant)
     Débit, perte, ping, résolution, images/s, codec.
     ---------------------------------------------------------- */
  const prevStats = new WeakMap();
  function callList() {
    const out = [];
    const seen = new Set();
    const add = (call) => {
      if (!call || !call.peerConnection || seen.has(call.peerConnection)) return;
      seen.add(call.peerConnection);
      const member = typeof getMemberByPeer === 'function' ? getMemberByPeer(call.peer) : null;
      out.push({ pc: call.peerConnection, name: (member && member.name) || call.peer || 'Participant' });
    };
    if (typeof currentCall !== 'undefined') add(currentCall);
    if (typeof meshCalls !== 'undefined') for (const c of meshCalls.values()) add(c);
    return out;
  }
  async function statsText() {
    const lines = [];
    lines.push(L('Niveau qualité : ', 'Quality level: ') +
      (typeof qc !== 'undefined' && typeof LADDER !== 'undefined' ? LADDER[qc.level].name : '—') +
      (typeof qc !== 'undefined' ? (qc.manual ? L(' (manuel)', ' (manual)') : L(' (automatique)', ' (automatic)')) +
        (qc.saver ? L(' · économie maximale', ' · maximum saver') : '') : ''));
    const calls = callList();
    if (!calls.length) {
      lines.push('', L('Aucun participant connecté pour le moment : les statistiques apparaîtront dès qu’une personne rejoindra.',
                       'No participant connected yet: statistics will appear as soon as someone joins.'));
      return lines.join('\n');
    }
    for (const { pc, name } of calls) {
      lines.push('', '— ' + name + ' —');
      lines.push(L('État connexion : ', 'Connection state: ') + (pc.iceConnectionState || '—'));
      let report;
      try { report = await pc.getStats(); } catch (_) { lines.push(L('Statistiques indisponibles.', 'Statistics unavailable.')); continue; }
      const now = Date.now();
      const prev = prevStats.get(pc) || {};
      const cur = { ts: now };
      const rate = (key, bytes) => {
        cur[key] = bytes;
        if (prev[key] == null || !prev.ts || now <= prev.ts) return null;
        return Math.max(0, Math.round((bytes - prev[key]) * 8 / ((now - prev.ts) / 1000) / 1000));
      };
      const codecs = {};
      report.forEach(s => { if (s.type === 'codec') codecs[s.id] = (s.mimeType || '').replace('video/', '').replace('audio/', ''); });
      let rtt = null;
      report.forEach(s => {
        if (s.type === 'candidate-pair' && (s.state === 'succeeded' || s.nominated) && s.currentRoundTripTime != null)
          rtt = Math.round(s.currentRoundTripTime * 1000);
      });
      if (rtt != null) lines.push('Ping : ' + rtt + ' ms');
      report.forEach(s => {
        const kind = s.kind || s.mediaType;
        if (s.type === 'inbound-rtp' && kind) {
          const kbps = rate('in-' + kind, s.bytesReceived || 0);
          let line = L('Reçu ', 'Received ') + (kind === 'video' ? L('vidéo', 'video') : 'audio') + ' : ' +
            (kbps == null ? '…' : kbps + ' kb/s');
          if (kind === 'video' && s.frameWidth) line += ' · ' + s.frameWidth + '×' + s.frameHeight +
            (s.framesPerSecond ? ' · ' + Math.round(s.framesPerSecond) + ' img/s' : '');
          if (s.packetsLost != null) line += L(' · paquets perdus ', ' · packets lost ') + s.packetsLost;
          if (s.jitter != null) line += ' · jitter ' + Math.round(s.jitter * 1000) + ' ms';
          // Retard réel du tampon (delta sur la période) + gels/pertes.
          const jbKey = 'jb-' + kind, jbcKey = 'jbc-' + kind;
          const prevJb = prev[jbKey], prevJbc = prev[jbcKey];
          cur[jbKey] = s.jitterBufferDelay; cur[jbcKey] = s.jitterBufferEmittedCount;
          if (prevJbc != null && s.jitterBufferEmittedCount > prevJbc &&
              typeof s.jitterBufferDelay === 'number' && typeof prevJb === 'number')
            line += L(' · retard ', ' · lag ') + Math.round(
              (s.jitterBufferDelay - prevJb) /
              (s.jitterBufferEmittedCount - prevJbc) * 1000) + ' ms';
          if (kind === 'video') {
            if (s.framesDropped != null) line += L(' · images perdues ', ' · dropped frames ') + s.framesDropped;
            if (s.freezeCount) line += L(' · gels ', ' · freezes ') + s.freezeCount +
              (s.totalFreezesDuration ? ' (' + s.totalFreezesDuration.toFixed(1) + ' s)' : '');
          }
          if (codecs[s.codecId]) line += ' · ' + codecs[s.codecId];
          lines.push(line);
        } else if (s.type === 'outbound-rtp' && kind) {
          const kbps = rate('out-' + kind, s.bytesSent || 0);
          let line = L('Envoyé ', 'Sent ') + (kind === 'video' ? L('vidéo', 'video') : 'audio') + ' : ' +
            (kbps == null ? '…' : kbps + ' kb/s');
          if (kind === 'video' && s.frameWidth) line += ' · ' + s.frameWidth + '×' + s.frameHeight +
            (s.framesPerSecond ? ' · ' + Math.round(s.framesPerSecond) + ' img/s' : '');
          if (codecs[s.codecId]) line += ' · ' + codecs[s.codecId];
          lines.push(line);
        }
      });
      prevStats.set(pc, cur);
    }
    return lines.join('\n');
  }
  let statsTimer = null;
  window.openCallStats = async function () {
    closeMenu();
    const modal = $('statsModal'), content = $('statsContent');
    if (!modal || !content) return;
    modal.classList.remove('hidden');
    const render = async () => {
      if (modal.classList.contains('hidden')) { clearInterval(statsTimer); statsTimer = null; return; }
      content.textContent = await statsText();
    };
    await render();
    clearInterval(statsTimer);
    statsTimer = setInterval(render, 1500);
  };
  openStats = window.openCallStats;

  /* ----------------------------------------------------------
     4. PARTAGER UNE VIDÉO (fichier, façon Jitsi)
     La vidéo remplace caméra (+ micro si elle a du son) sur
     toutes les connexions. Arrêt = restauration exacte.
     ---------------------------------------------------------- */
  let videoShare = null; // { el, stream, url, originals: [[sender, track]…] }
  function sendersOfKind(kind) {
    const out = [];
    for (const { pc } of callList()) {
      (pc.getTransceivers ? pc.getTransceivers() : []).forEach(t => {
        const k = (t.sender && t.sender.track && t.sender.track.kind) ||
                  (t.receiver && t.receiver.track && t.receiver.track.kind);
        if (k === kind && t.sender && !out.includes(t.sender)) out.push(t.sender);
      });
      pc.getSenders().forEach(s => { if (s.track && s.track.kind === kind && !out.includes(s)) out.push(s); });
    }
    return out;
  }
  async function stopVideoShare(silent) {
    if (!videoShare) return;
    const { el, stream, url, originals } = videoShare;
    videoShare = null;
    for (const [sender, track] of originals) {
      try { await sender.replaceTrack(track || null); } catch (_) {}
    }
    try { el.pause(); el.removeAttribute('src'); el.load(); } catch (_) {}
    if (stream) stream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
    if (url) URL.revokeObjectURL(url);
    const local = $('local');
    if (local && typeof localStream !== 'undefined') local.srcObject = localStream;
    if (typeof sendRoomPacketToAll === 'function')
      sendRoomPacketToAll({ type: 'video-share', value: false, author: typeof myName !== 'undefined' ? myName : '' });
    if (!silent) toast(L('Partage vidéo arrêté, caméra restaurée.', 'Video sharing stopped, camera restored.'));
    refreshLabels();
  }
  window.shareVideoFile = function () {
    closeMenu();
    if (videoShare) { stopVideoShare(false); return; }
    if (typeof isScreenSharing !== 'undefined' && isScreenSharing) {
      toast(L('Arrêtez d’abord le partage d’écran.', 'Stop screen sharing first.')); return;
    }
    if (window.__pliHardening && window.__pliHardening.isAudioSharing()) {
      toast(L('Arrêtez d’abord le partage audio.', 'Stop audio sharing first.')); return;
    }
    if (!callList().length) {
      toast(L('Attendez qu’un participant rejoigne pour partager une vidéo.',
              'Wait for a participant to join before sharing a video.')); return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      const el = document.createElement('video');
      el.src = url; el.playsInline = true; el.loop = false;
      el.volume = 0; // pas d'écho local ; le son part quand même dans l'appel
      try { await el.play(); } catch (_) {
        URL.revokeObjectURL(url);
        toast(L('Cette vidéo ne peut pas être lue par ce navigateur.', 'This video cannot be played by this browser.'));
        return;
      }
      const capture = el.captureStream || el.mozCaptureStream;
      if (!capture) {
        el.pause(); URL.revokeObjectURL(url);
        toast(L('Partage vidéo non pris en charge par ce navigateur.', 'Video sharing is not supported by this browser.'));
        return;
      }
      const stream = capture.call(el);
      const vTrack = stream.getVideoTracks()[0];
      const aTrack = stream.getAudioTracks()[0];
      if (!vTrack) {
        el.pause(); URL.revokeObjectURL(url);
        toast(L('Aucune piste vidéo dans ce fichier.', 'No video track in this file.'));
        return;
      }
      const originals = [];
      for (const s of sendersOfKind('video')) { originals.push([s, s.track]); try { await s.replaceTrack(vTrack); } catch (_) {} }
      if (aTrack) for (const s of sendersOfKind('audio')) { originals.push([s, s.track]); try { await s.replaceTrack(aTrack); } catch (_) {} }
      videoShare = { el, stream, url, originals };
      const local = $('local');
      if (local) { local.srcObject = stream; local.style.display = 'block'; }
      const av = $('selfAvatar'); if (av) av.style.display = 'none';
      el.onended = () => stopVideoShare(false);
      if (typeof sendRoomPacketToAll === 'function')
        sendRoomPacketToAll({ type: 'video-share', value: true, author: typeof myName !== 'undefined' ? myName : '' });
      toast(L('Partage vidéo : ', 'Sharing video: ') + file.name);
      refreshLabels();
    };
    input.click();
  };

  /* ----------------------------------------------------------
     5. ENREGISTREMENT LOCAL (façon Jitsi, sans serveur)
     Composite vidéo (toutes les tuiles) + audio mixé, fichier
     téléchargé sur l'appareil. Les participants sont prévenus.
     ---------------------------------------------------------- */
  let recorder = null; // { rec, chunks, canvas, raf, ctx, startedAt, timer, badge }
  function recBadge(show, mine) {
    let b = $('recBadge');
    if (show && !b) {
      b = document.createElement('div');
      b.id = 'recBadge'; b.className = 'rec-badge';
      b.setAttribute('role', 'status');
      document.body.append(b);
    }
    if (b) {
      b.style.display = show ? 'flex' : 'none';
      if (show && !mine) b.textContent = L('● Enregistrement en cours (par un participant)', '● Recording in progress (by a participant)');
    }
    return b;
  }
  function drawComposite(canvas) {
    const ctx = canvas.getContext('2d');
    const vids = [...document.querySelectorAll('#stage .tile video')]
      .filter(v => v.srcObject && v.videoWidth > 0 && v.style.display !== 'none');
    ctx.fillStyle = '#0e0f1a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!vids.length) {
      ctx.fillStyle = '#fff'; ctx.font = '28px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Pli Call', canvas.width / 2, canvas.height / 2);
      return;
    }
    const cols = Math.ceil(Math.sqrt(vids.length));
    const rows = Math.ceil(vids.length / cols);
    const cw = canvas.width / cols, ch = canvas.height / rows;
    vids.forEach((v, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      const scale = Math.max(cw / v.videoWidth, ch / v.videoHeight);
      const w = v.videoWidth * scale, h = v.videoHeight * scale;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip();
      ctx.drawImage(v, x + (cw - w) / 2, y + (ch - h) / 2, w, h);
      ctx.restore();
    });
  }
  window.toggleRecording = function () {
    closeMenu();
    if (recorder) { stopRecording(); return; }
    if (typeof MediaRecorder === 'undefined') {
      toast(L('Enregistrement non pris en charge par ce navigateur.', 'Recording is not supported by this browser.'));
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 1280; canvas.height = 720;
    const stream = canvas.captureStream(15);
    let actx = null, recDest = null;
    const recSources = new Set();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
      const dest = actx.createMediaStreamDestination(); recDest = dest;
      const sources = recSources;
      document.querySelectorAll('#stage .tile video').forEach(v => { if (v.srcObject) sources.add(v.srcObject); });
      if (typeof localStream !== 'undefined' && localStream) sources.add(localStream);
      let anyAudio = false;
      sources.forEach(s => {
        if (s.getAudioTracks && s.getAudioTracks().length) {
          try { actx.createMediaStreamSource(s).connect(dest); anyAudio = true; } catch (_) {}
        }
      });
      if (anyAudio) dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      if (actx.state === 'suspended') actx.resume();
    } catch (_) { actx = null; }
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
      .find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (_) { return false; } });
    let rec;
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); }
    catch (_) { toast(L('Enregistrement impossible ici.', 'Recording is not possible here.')); return; }
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const type = rec.mimeType || 'video/webm';
      const blob = new Blob(chunks, { type });
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'plicall-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.' + ext;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(L('Enregistrement téléchargé sur votre appareil.', 'Recording downloaded to your device.'));
    };
    recorder = { rec, chunks, canvas, ctx: actx, startedAt: Date.now(), raf: 0, timer: null, dest: recDest, sources: recSources };
    const loop = () => { if (!recorder) return; drawComposite(canvas); recorder.raf = requestAnimationFrame(loop); };
    loop();
    rec.start(1000);
    const badge = recBadge(true, true);
    const tick = () => {
      if (!recorder || !badge) return;
      // Arrivant tardif : ajouter sa voix au mixage en cours.
      if (recorder.ctx && recorder.dest) {
        document.querySelectorAll('#stage .tile video').forEach(v => {
          const s = v.srcObject;
          if (s && !recorder.sources.has(s) && s.getAudioTracks && s.getAudioTracks().length) {
            recorder.sources.add(s);
            try { recorder.ctx.createMediaStreamSource(s).connect(recorder.dest); } catch (_) {}
          }
        });
      }
      const s = Math.floor((Date.now() - recorder.startedAt) / 1000);
      badge.textContent = '● REC ' + String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    };
    tick(); recorder.timer = setInterval(tick, 500);
    if (typeof sendRoomPacketToAll === 'function')
      sendRoomPacketToAll({ type: 'recording', value: true, author: typeof myName !== 'undefined' ? myName : '' });
    toast(L('Enregistrement commencé (local, aucun envoi serveur). Les participants sont prévenus.',
            'Recording started (local, nothing sent to a server). Participants have been notified.'));
    refreshLabels();
  };
  function stopRecording(silent) {
    if (!recorder) return;
    const r = recorder; recorder = null;
    cancelAnimationFrame(r.raf);
    clearInterval(r.timer);
    recBadge(false);
    try { if (r.rec.state !== 'inactive') r.rec.stop(); } catch (_) {}
    if (r.ctx) try { r.ctx.close(); } catch (_) {}
    if (typeof sendRoomPacketToAll === 'function')
      sendRoomPacketToAll({ type: 'recording', value: false, author: typeof myName !== 'undefined' ? myName : '' });
    if (!silent) toast(L('Enregistrement arrêté.', 'Recording stopped.'));
    refreshLabels();
  }
  // Avis aux participants : enregistrement / partage vidéo d'un autre
  if (typeof handleRoomData === 'function') {
    const _handle = handleRoomData;
    const noticeAt = {};
    handleRoomData = function (d, conn) {
      if (d && (d.type === 'recording' || d.type === 'video-share')) {
        const t = Date.now();
        if (t - (noticeAt[d.type] || 0) < 3000) {
          if (d.type === 'recording') recBadge(!!d.value, false);
          return;
        }
        noticeAt[d.type] = t;
      }
      if (d && d.type === 'recording') {
        recBadge(!!d.value, false);
        toast(d.value
          ? L((String(d.author || 'Un participant').slice(0, 40)) + ' a commencé un enregistrement local de l’appel.',
              (String(d.author || 'A participant').slice(0, 40)) + ' started a local recording of the call.')
          : L('Enregistrement arrêté.', 'Recording stopped.'));
        return;
      }
      if (d && d.type === 'video-share') {
        toast(d.value
          ? L((String(d.author || 'Un participant').slice(0, 40)) + ' partage une vidéo.', (String(d.author || 'A participant').slice(0, 40)) + ' is sharing a video.')
          : L('Partage vidéo arrêté.', 'Video sharing stopped.'));
        return;
      }
      return _handle.apply(this, arguments);
    };
  }
  // Quitter l'appel arrête proprement enregistrement et partage vidéo
  if (typeof hangup === 'function') {
    const _hangup = hangup;
    hangup = function () {
      if (recorder) stopRecording(true);
      if (videoShare) stopVideoShare(true);
      recBadge(false);
      return _hangup.apply(this, arguments);
    };
  }

  /* ----------------------------------------------------------
     6. PARAMÈTRES DE PERFORMANCE
     ---------------------------------------------------------- */
  window.openPerformanceSettings = function () {
    closeMenu();
    let modal = $('perfModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'perfModal'; modal.className = 'modal hidden';
      modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
      modal.innerHTML = '<div class="modal-card"><header><h2></h2>' +
        '<button type="button" aria-label="Fermer">✕</button></header>' +
        '<div class="perf-body"></div></div>';
      modal.querySelector('header button').onclick = () => modal.classList.add('hidden');
      modal.addEventListener('click', e => { if (e.target === modal) modal.classList.add('hidden'); });
      document.body.append(modal);
    }
    modal.querySelector('h2').textContent = L('Paramètres de performance', 'Performance settings');
    const body = modal.querySelector('.perf-body');
    body.innerHTML = '';
    const info = document.createElement('p');
    info.className = 'muted';
    const levelName = (typeof qc !== 'undefined' && typeof LADDER !== 'undefined') ? LADDER[qc.level].name : '—';
    info.textContent = L('Niveau actuel : ', 'Current level: ') + levelName +
      (typeof qc !== 'undefined' && qc.saver ? L(' · économie maximale activée', ' · maximum saver on') : '') +
      L('. En automatique, la qualité monte au maximum sur très bonne connexion et baisse intelligemment quand le réseau faiblit, audio toujours en premier.',
        '. In automatic mode, quality rises to the maximum on a very good connection and drops intelligently when the network weakens, audio always first.');
    body.append(info);
    const addBtn = (label, fn, active) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'perf-choice' + (active ? ' active' : '');
      b.textContent = (active ? '✓ ' : '') + label;
      b.onclick = () => { fn(); window.openPerformanceSettings(); };
      body.append(b);
    };
    const manual = typeof qc !== 'undefined' && qc.manual;
    addBtn(L('Automatique (recommandé)', 'Automatic (recommended)'), () => {
      if (typeof setQualityMode === 'function') setQualityMode(false);
    }, !manual);
    [120, 240, 360, 480, 720, 1080].forEach(h => {
      addBtn(L('Manuel : ', 'Manual: ') + h + 'p', () => {
        if (typeof applyManualResolution === 'function') applyManualResolution(h);
        else if (typeof setQualityMode === 'function') setQualityMode(true);
      }, manual && typeof qc !== 'undefined' && qc.manualHeight === h);
    });
    addBtn(L('Économie maximale : ', 'Maximum saver: ') +
      (typeof qc !== 'undefined' && qc.saver ? 'ON' : 'OFF'), () => {
      if (typeof toggleDataSaver === 'function') toggleDataSaver();
    }, typeof qc !== 'undefined' && qc.saver);
    modal.classList.remove('hidden');
  };

  /* ----------------------------------------------------------
     7. CONSTRUCTION DU MENU (ordre façon Jitsi)
     ---------------------------------------------------------- */
  function item(key, label, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.moreKey = key;
    b.textContent = label;
    b.onclick = () => { closeMenu(); fn(); };
    return b;
  }
  function heading(text) {
    const h = document.createElement('div');
    h.className = 'menu-heading';
    h.textContent = text;
    return h;
  }
  function findExisting(pred) {
    return [...menu().querySelectorAll('button')].find(pred) || null;
  }
  function buildMenu() {
    const m = menu();
    if (!m) return;
    // Rejoué à chaque ouverture : les entrées ajoutées par controls.js
    // au DOMContentLoaded sont ainsi toujours remises dans l'ordre.
    const close = m.querySelector('.popup-close');
    const byOnclick = name => findExisting(b => (b.getAttribute('onclick') || '').includes(name));
    const byKey = key => findExisting(b => b.dataset.menuKey === key);
    const existing = {
      background: byKey('background') || byOnclick('setBackground'),
      audio: byOnclick('shareAudioOnly'),
      full: byOnclick('toggleFull'),
      shortcuts: byOnclick('openShortcuts'),
      screen: byKey('screen'), reaction: byKey('reaction'), hand: byKey('hand'),
      flip: byKey('flip'), settings: byKey('settings'), saver: byKey('saver'), diag: byKey('diag')
    };
    // On repart d'un ordre propre, en réutilisant les boutons existants
    // (leurs handlers restent ceux déjà testés).
    [...m.children].forEach(c => { if (c !== close) c.remove(); });
    const add = el => { if (el) m.append(el); };
    if (close) m.prepend(close);

    const ours = key => findExisting(b => b.dataset.moreKey === key);
    add(heading(L('Appel', 'Call')));
    add(ours('stats') || item('stats', L('Statistiques de l’appel', 'Call statistics'), () => window.openCallStats()));
    add(existing.background);
    add(ours('noise') || item('noise', '', () => window.toggleNoiseSuppression()));
    add(heading(L('Partager', 'Share')));
    add(existing.audio);
    add(ours('share-video') || item('share-video', L('Partager une vidéo…', 'Share a video…'), () => window.shareVideoFile()));
    add(existing.screen);
    add(heading(L('Enregistrement et affichage', 'Recording and display')));
    add(ours('record') || item('record', '', () => window.toggleRecording()));
    add(existing.full);
    add(ours('perf') || item('perf', L('Paramètres de performance', 'Performance settings'), () => window.openPerformanceSettings()));
    add(existing.saver);
    add(ours('sounds') || item('sounds', '', () => { if (window.toggleEventSounds) window.toggleEventSounds(); }));
    add(ours('tile-layout') || item('tile-layout', '', () => { if (window.toggleTileLayout) window.toggleTileLayout(); }));
    add(ours('self-size') || item('self-size', '', () => { if (window.cycleSelfTileSize) window.cycleSelfTileSize(); }));
    // Plein écran / raccourcis ferment aussi le menu (pas de menu derrière la modale)
    [existing.full, existing.shortcuts].forEach(b => {
      if (b && !b.dataset.pliCloseWrapped) {
        b.dataset.pliCloseWrapped = '1';
        const prev = b.onclick;
        b.onclick = function (ev) { closeMenu(); if (prev) return prev.call(this, ev); };
        // attribut onclick conservé : buildMenu retrouve l'entrée par ce biais
      }
    });
    add(heading(L('Plus d’options', 'More options')));
    add(existing.reaction);
    add(existing.hand);
    add(existing.flip);
    add(existing.settings);
    add(existing.shortcuts);
    add(existing.diag);
    refreshLabels();
  }
  function refreshLabels() {
    const m = menu(); if (!m) return;
    const set = (key, text, pressed) => {
      const b = m.querySelector('[data-more-key="' + key + '"]');
      if (b) { b.textContent = text; if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed)); }
    };
    set('noise', L('Suppression du bruit : ', 'Noise suppression: ') + (noiseOn ? 'ON' : 'OFF'), noiseOn);
    set('record', recorder
      ? L('⏹ Arrêter l’enregistrement', '⏹ Stop recording')
      : L('⏺ Commencer l’enregistrement', '⏺ Start recording'), !!recorder);
    set('share-video', videoShare
      ? L('Arrêter le partage vidéo', 'Stop video sharing')
      : L('Partager une vidéo…', 'Share a video…'), !!videoShare);
    const saver = $('dsLabel');
    if (saver && typeof qc !== 'undefined')
      saver.textContent = L('Économie maximale : ', 'Maximum saver: ') + (qc.saver ? 'ON' : 'OFF');
    set('sounds', L('Sons des événements : ', 'Event sounds: ') + ((typeof uiSoundsEnabled === 'undefined' || uiSoundsEnabled) ? 'ON' : 'OFF'), typeof uiSoundsEnabled === 'undefined' || uiSoundsEnabled);
    if (window.refreshTileMenuLabels) window.refreshTileMenuLabels();
    syncAria();
  }
  window.toggleMoreMenu = toggleMenu;
  window.__pliMoreMenu = { buildMenu, refreshLabels, isRecording: () => !!recorder, noiseOn: () => noiseOn, isVideoSharing: () => !!videoShare };

  document.addEventListener('DOMContentLoaded', () => {
    buildMenu();
    const b = $('btnMore');
    if (b) { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-controls', 'menu'); b.setAttribute('aria-expanded', 'false'); }
    applyNoiseToTrack();
  });
})();
