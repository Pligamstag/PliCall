// ============================================================
// Pli Call — stabilité (chargé EN DERNIER, après tile-layout.js)
// 30/12/2026, retours réels de Samy :
//  - sons d'événements distincts, dédupliqués, réglage persistant
//    dans le menu Plus, aucun son pour ses propres actions ;
//  - photo dans le chat : bouton dédié, aperçu local, compression ;
//  - casque Bluetooth débranché/rebranché : bascule automatique
//    micro + haut-parleur sans raccrocher ;
//  - indicateur de parole sur sa propre tuile (niveau micro réel).
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => fr() ? a : b;
  const $id = id => document.getElementById(id);

  /* ---------- Sons d'événements : déduplication globale ---------- */
  let lastSoundAt = 0;
  const lastSoundByKind = {};
  if (typeof playUiSound === 'function') {
    const _play = playUiSound;
    playUiSound = function (kind, detail) {
      const t = Date.now();
      // Déduplication par type seulement : un message ne doit jamais
      // avaler le son d'une demande de jonction qui suit.
      if (t - (lastSoundByKind[kind] || 0) < 450) return;
      lastSoundByKind[kind] = t;
      lastSoundAt = t;
      return _play(kind, detail);
    };
  }
  window.toggleEventSounds = function () {
    const on = !(typeof uiSoundsEnabled === 'undefined' || uiSoundsEnabled);
    if (typeof setUiSoundsEnabled === 'function') setUiSoundsEnabled(on);
    else { try { localStorage.setItem('pliUiSounds', String(on)); } catch (_) {} }
    if (typeof toast === 'function') {
      toast(L('Sons des événements : ', 'Event sounds: ') + (on ? 'ON' : 'OFF'));
    }
    // Aperçu audible au rallumage : on entend tout de suite que ça marche.
    if (on && typeof playUiSound === 'function') { lastSoundByKind.message = 0; playUiSound('message'); }
    if (window.__pliMoreMenu) window.__pliMoreMenu.refreshLabels();
  };

  // Message / photo reçus : son même chat ouvert, jamais pour soi.
  if (typeof addChatMsg === 'function') {
    const _add = addChatMsg;
    addChatMsg = function (author, text, self) {
      const r = _add.apply(this, arguments);
      if (!self && typeof playUiSound === 'function' &&
          (typeof notificationSettings === 'undefined' || notificationSettings.messageSound)) playUiSound('message');
      return r;
    };
  }
  if (typeof addReceivedFile === 'function') {
    const _recv = addReceivedFile;
    addReceivedFile = function (author, meta, blob) {
      const r = _recv.apply(this, arguments);
      const mime = (meta && (meta.mime || meta.type)) || '';
      if (author !== (typeof myName !== 'undefined' ? myName : null) &&
          typeof playUiSound === 'function') {
        playUiSound(mime.startsWith('image/') ? 'photo' : 'message');
      }
      return r;
    };
  }
  // Demande de jonction : son distinct à l'apparition de la carte hôte.
  if (typeof addPendingApproval === 'function') {
    const _pending = addPendingApproval;
    addPendingApproval = function (d, conn) {
      const before = (typeof approvalRegistry !== 'undefined') ? approvalRegistry.size : 0;
      const r = _pending.apply(this, arguments);
      const after = (typeof approvalRegistry !== 'undefined') ? approvalRegistry.size : 0;
      if (after > before && typeof playUiSound === 'function') playUiSound('join-request');
      return r;
    };
  }

  /* ---------- Photo dans le chat ---------- */
  async function compressImage(file) {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
    if (file.size < 1500000) {
      try {
        const bmp = await createImageBitmap(file);
        if (Math.max(bmp.width, bmp.height) <= 1600) { bmp.close && bmp.close(); return file; }
        bmp.close && bmp.close();
      } catch (_) { return file; }
    }
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      bmp.close && bmp.close();
      const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.82));
      if (blob && blob.size < file.size) {
        return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg',
          { type: 'image/jpeg' });
      }
    } catch (_) {}
    return file;
  }
  async function sendPhotos(list) {
    const files = [...list].filter(f => f.type.startsWith('image/'));
    if (!files.length) {
      if (typeof toast === 'function') toast(L('Choisis une image.', 'Choose an image.'));
      return;
    }
    for (const f of files) {
      const out = await compressImage(f);
      if (typeof addReceivedFile === 'function') {
        addReceivedFile(typeof myName !== 'undefined' ? myName : 'Moi',
          { name: out.name, size: out.size, mime: out.type }, out);
      }
      if (typeof sendFileBlob === 'function') await sendFileBlob(out, out.name, out.type, false);
    }
  }
  function installPhotoButton() {
    const form = $id('chatForm');
    if (!form || $id('attachPhoto')) return;
    const input = document.createElement('input');
    input.type = 'file'; input.id = 'chatPhotos'; input.hidden = true;
    input.accept = 'image/*'; input.multiple = true;
    input.setAttribute('aria-label', L('Envoyer une photo', 'Send a photo'));
    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'attachPhoto'; btn.className = 'attach-btn';
    btn.textContent = '🖼';
    btn.setAttribute('aria-label', L('Envoyer une photo', 'Send a photo'));
    btn.title = L('Envoyer une photo (galerie ou caméra)', 'Send a photo (gallery or camera)');
    btn.onclick = () => input.click();
    input.addEventListener('change', () => { sendPhotos(input.files); input.value = ''; });
    const attach = $id('attachFiles');
    form.insertBefore(btn, attach || form.lastElementChild);
    form.append(input);
  }

  /* ---------- Casque Bluetooth : bascule automatique ---------- */
  let knownDevices = null;   // Map deviceId -> kind
  let deviceBusy = false;
  let deviceTimer = null;
  const inCallNow = () => !!(typeof roomCode !== 'undefined' && roomCode &&
    $id('call') && $id('call').classList.contains('active'));

  async function applySpeaker(id) {
    if (!('setSinkId' in HTMLMediaElement.prototype)) return false;
    let ok = false;
    for (const v of document.querySelectorAll('#stage video')) {
      if (v.id === 'local') continue;
      try { await v.setSinkId(id); ok = true; } catch (_) {}
    }
    return ok;
  }
  async function handleDeviceChange() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    let devices = [];
    try { devices = await navigator.mediaDevices.enumerateDevices(); } catch (_) { return; }
    const now = new Map(devices.filter(d => d.deviceId)
      .map(d => [d.deviceId, d.kind]));
    const added = knownDevices
      ? devices.filter(d => d.deviceId && !knownDevices.has(d.deviceId))
      : [];
    knownDevices = now;
    if (!inCallNow() || deviceBusy) return;
    deviceBusy = true;
    try {
      const track = (typeof realAudioTrack === 'function') ? realAudioTrack() : null;
      const trackDevice = track && track.getSettings && track.getSettings().deviceId;
      const micGone = track && (track.readyState === 'ended' ||
        (trackDevice && !now.has(trackDevice)));
      const newMic = added.find(d => d.kind === 'audioinput');
      const newSpeaker = added.find(d => d.kind === 'audiooutput');
      if ((micGone || newMic) && typeof changeDevice === 'function') {
        const target = newMic ||
          devices.find(d => d.kind === 'audioinput' && d.deviceId !== 'default') ||
          devices.find(d => d.kind === 'audioinput');
        if (target && target.deviceId !== trackDevice) {
          await changeDevice('audioinput', target.deviceId);
          if (typeof toast === 'function') {
            toast(L('Micro basculé : ', 'Microphone switched: ') +
              (target.label || L('nouveau périphérique', 'new device')));
          }
        }
      }
      let speakerPref = null;
      try { speakerPref = localStorage.getItem('pliSpeakerId'); } catch (_) {}
      if (newSpeaker) {
        if (await applySpeaker(newSpeaker.deviceId)) {
          try { localStorage.setItem('pliSpeakerId', newSpeaker.deviceId); } catch (_) {}
          if (typeof toast === 'function') {
            toast(L('Haut-parleur basculé : ', 'Speaker switched: ') +
              (newSpeaker.label || L('nouveau casque', 'new headset')));
          }
        }
      } else if (speakerPref && !now.has(speakerPref)) {
        await applySpeaker('');
        try { localStorage.removeItem('pliSpeakerId'); } catch (_) {}
        if (typeof toast === 'function') {
          toast(L('Casque déconnecté : son revenu sur l’appareil',
                  'Headset disconnected: sound back on this device'));
        }
      }
    } catch (_) {
    } finally { deviceBusy = false; }
  }
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => {
      clearTimeout(deviceTimer);
      deviceTimer = setTimeout(handleDeviceChange, 800);
    });
    // Photographie initiale des périphériques (sans basculer).
    handleDeviceChange();
  }

  /* ---------- Indicateur de parole sur sa propre tuile ---------- */
  let selfAnalyser = null, selfAnalyserTrack = null, selfCtx = null;
  function selfSpeakingTick() {
    const tile = $id('selfTile');
    if (!tile) return;
    const track = (typeof realAudioTrack === 'function') ? realAudioTrack() : null;
    const micOn = typeof isMicOn !== 'undefined' && isMicOn;
    if (!track || !micOn || track.enabled === false || track.readyState === 'ended') {
      tile.classList.remove('speaking');
      return;
    }
    try {
      if (!selfAnalyser || selfAnalyserTrack !== track) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!selfCtx) selfCtx = new AC();
        const src = selfCtx.createMediaStreamSource(new MediaStream([track]));
        selfAnalyser = selfCtx.createAnalyser();
        selfAnalyser.fftSize = 512;
        src.connect(selfAnalyser);
        selfAnalyserTrack = track;
      }
      if (selfCtx.state === 'suspended') selfCtx.resume().catch(() => {});
      const data = new Uint8Array(selfAnalyser.frequencyBinCount);
      selfAnalyser.getByteTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
      tile.classList.toggle('speaking', peak > 0.08);
      tile.style.setProperty('--self-level', String(Math.min(1, peak * 2.2)));
    } catch (_) { tile.classList.remove('speaking'); }
  }
  setInterval(selfSpeakingTick, 200);

  /* ---------- Qualité distante : « Audio seul / Vidéo réduite » ----------
     Le wrapper handleData de quality.js était écrasé par call-ui.js :
     on traite vq ici, couche presque finale, par tuile émettrice. */
  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    handleRoomData = function (d, conn) {
      if (d && d.type === 'vq') {
        if (!Number.isInteger(d.level) || d.level < 0 || d.level > 7) return;
        const vqPeer = String((conn && conn.peer) || 'unknown');
        const vqNow = Date.now();
        if (!window.__pliVqRate) window.__pliVqRate = new Map();
        const vqHits = (window.__pliVqRate.get(vqPeer) || [])
          .filter(x => vqNow - x < 10000);
        if (vqHits.length >= 20) return;
        vqHits.push(vqNow); window.__pliVqRate.set(vqPeer, vqHits);
        try {
          const member = d.member && typeof roomMembers !== 'undefined'
            ? roomMembers.get(String(d.member)) : null;
          const peerId = (member && member.peerId) || (conn && conn.peer);
          const tile = peerId && typeof meshTiles !== 'undefined' ? meshTiles.get(peerId) : null;
          if (tile) {
            let tag = tile.querySelector('.quality-tag');
            if (!tag) {
              tag = document.createElement('span');
              tag.className = 'quality-tag';
              tile.append(tag);
            }
            if (d.audio || d.level === 0) {
              tag.textContent = L('Audio seul : réseau trop faible', 'Audio only: weak network');
              tag.className = 'quality-tag show bad';
            } else if (d.level <= 2) {
              tag.textContent = L('Vidéo réduite : réseau faible', 'Reduced video: weak network');
              tag.className = 'quality-tag show low';
            } else {
              tag.className = 'quality-tag';
              tag.textContent = '';
            }
          }
          if (typeof showRemoteQuality === 'function') showRemoteQuality(d);
        } catch (_) {}
        return;
      }
      return _handleRoomData(d, conn);
    };
  }

  if (typeof toggleScreen === 'function') {
    const _toggleScreen = toggleScreen;
    toggleScreen = function () {
      const sharing = typeof isScreenSharing !== 'undefined' && isScreenSharing;
      if (!sharing && window.__pliMoreMenu && window.__pliMoreMenu.isVideoSharing &&
          window.__pliMoreMenu.isVideoSharing()) {
        if (typeof toast === 'function') toast(L('Arrêtez d’abord le partage vidéo.', 'Stop video sharing first.'));
        return;
      }
      if (!sharing && window.__pliHardening && window.__pliHardening.isAudioSharing()) {
        if (typeof toast === 'function') toast(L('Arrêtez d’abord le partage audio.', 'Stop audio sharing first.'));
        return;
      }
      return _toggleScreen.apply(this, arguments);
    };
  }

  document.addEventListener('DOMContentLoaded', installPhotoButton);
  if (document.readyState !== 'loading') installPhotoButton();

  window.__pliStability = { sendPhotos, compressImage, handleDeviceChange,
    selfSpeakingTick, toggleEventSounds: window.toggleEventSounds };
})();
