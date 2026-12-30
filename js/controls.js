// ============================================================
// Pli Call — petits contrôles : flèches micro/caméra, menus,
// réglages secondaires. Chargé en dernier, après tuto.js.
// Objectif (demande Samy) : chaque petit élément doit fonctionner,
// y compris les flèches à côté de Micro et Caméra, comme Jitsi/Meet.
// ============================================================
(function () {
  'use strict';

  const pref = {
    get(k) { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } },
    set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (_) {} }
  };
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (frTxt, enTxt) => fr() ? frTxt : enTxt;

  /* ----------------------------------------------------------
     1. FLÈCHES MICRO / CAMÉRA : menu périphériques complet
     ---------------------------------------------------------- */
  let deviceMenuKind = null;      // 'audioinput' | 'videoinput' | null
  let deviceMenuAnchor = null;

  function chevrons() { return [...document.querySelectorAll('.chevron')]; }
  function syncChevronAria() {
    chevrons().forEach((b, i) => {
      const kind = i === 0 ? 'audioinput' : 'videoinput';
      b.setAttribute('aria-haspopup', 'menu');
      b.setAttribute('aria-expanded', String(deviceMenuKind === kind));
      b.type = 'button';
    });
  }
  function closeDeviceMenu() {
    const box = $('deviceMenu');
    if (box) box.classList.add('hidden');
    deviceMenuKind = null; deviceMenuAnchor = null;
    syncChevronAria();
  }

  function deviceRow(label, active, onPick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'device-row' + (active ? ' active' : '');
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(!!active));
    const check = document.createElement('span');
    check.className = 'device-check';
    check.textContent = active ? '✓' : '';
    const txt = document.createElement('span');
    txt.textContent = label;
    b.append(check, txt);
    b.onclick = () => { closeDeviceMenu(); onPick(); };
    return b;
  }
  function deviceHead(text) {
    const d = document.createElement('div');
    d.className = 'device-head';
    d.textContent = text;
    return d;
  }
  function deviceNote(text) {
    const p = document.createElement('p');
    p.className = 'device-note';
    p.textContent = text;
    return p;
  }

  async function listDevices(kind) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return { devices: [], denied: false };
    let devices = await navigator.mediaDevices.enumerateDevices();
    let denied = false;
    // Libellés vides = permission pas encore donnée. On n'allume
    // JAMAIS micro/caméra juste pour ouvrir le menu (voyant du PC
    // alors que coupés, état incohérent) : choix par numéro, les
    // vrais noms apparaissent après la première activation.
    if (devices.some(d => d.kind === kind && !d.label)) denied = true;
    return { devices, denied };
  }

  function currentDeviceId(kind) {
    const track = kind === 'audioinput'
      ? (typeof realAudioTrack === 'function' ? realAudioTrack() : null)
      : (typeof realVideoTrack === 'function' ? realVideoTrack() : null);
    const id = track && track.getSettings && track.getSettings().deviceId;
    return id || pref.get(kind === 'audioinput' ? 'pliMicId' : 'pliCamId');
  }

  async function buildDeviceMenu(kind) {
    const box = $('deviceMenu');
    box.innerHTML = '';
    box.setAttribute('role', 'menu');
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'popup-close'; close.textContent = '✕';
    close.setAttribute('aria-label', L('Fermer le sélecteur', 'Close picker'));
    close.onclick = closeDeviceMenu;
    box.append(close);
    box.append(deviceHead(kind === 'audioinput' ? tr('microphone') : tr('camera')));
    box.append(deviceNote(L('Recherche des périphériques…', 'Looking for devices…')));

    const { devices, denied } = await listDevices(kind);
    if (deviceMenuKind !== kind) return; // fermé ou remplacé entre-temps
    box.querySelector('.device-note')?.remove();

    const list = devices.filter(d => d.kind === kind);
    const activeId = currentDeviceId(kind);
    if (!list.length) {
      box.append(deviceNote(denied
        ? L('Permission refusée : autorisez le micro/la caméra dans le navigateur pour voir la liste.', 'Permission denied: allow microphone/camera in the browser to see the list.')
        : tr('noDevices')));
    }
    list.forEach((d, i) => {
      box.append(deviceRow(
        d.label || `${kind === 'audioinput' ? tr('microphone') : tr('camera')} ${i + 1}`,
        !!activeId && d.deviceId === activeId,
        () => changeDevice(kind, d.deviceId)
      ));
    });
    if (denied && list.length) {
      box.append(deviceNote(L('Noms masqués : permission non accordée, choix par numéro.', 'Names hidden: permission not granted, choose by number.')));
    }

    if (kind === 'audioinput') {
      // Haut-parleur, comme dans le menu micro de Jitsi/Meet
      if ('setSinkId' in HTMLMediaElement.prototype) {
        const outs = devices.filter(d => d.kind === 'audiooutput');
        if (outs.length) {
          box.append(deviceHead(tr('speaker')));
          const activeOut = pref.get('pliSpeakerId');
          outs.forEach((d, i) => {
            box.append(deviceRow(d.label || `${tr('speaker')} ${i + 1}`,
              !!activeOut && d.deviceId === activeOut,
              () => selectSpeaker(d.deviceId)));
          });
        }
      }
      const test = document.createElement('button');
      test.type = 'button'; test.className = 'device-row device-action';
      test.textContent = '🔊 ' + L('Tester le haut-parleur', 'Test speaker');
      test.onclick = () => testSpeaker();
      box.append(test);
    } else {
      const flip = document.createElement('button');
      flip.type = 'button'; flip.className = 'device-row device-action';
      flip.textContent = '🔄 ' + L('Changer de caméra (avant / arrière)', 'Switch camera (front / back)');
      flip.onclick = () => { closeDeviceMenu(); flipCamera(); };
      box.append(flip);
    }

    const settings = document.createElement('button');
    settings.type = 'button'; settings.className = 'device-row device-action';
    settings.textContent = '⚙ ' + (kind === 'audioinput'
      ? L('Paramètres audio…', 'Audio settings…')
      : L('Paramètres vidéo…', 'Video settings…'));
    settings.onclick = () => { closeDeviceMenu(); openSettings(kind === 'audioinput' ? 'audio' : 'video'); };
    box.append(settings);
  }

  // Remplace l'ancien openDeviceMenu : re-cliquer la flèche referme le menu.
  openDeviceMenu = async function (ev, kind) {
    ev.preventDefault(); ev.stopPropagation();
    if (deviceMenuKind === kind) { closeDeviceMenu(); return; }
    if (typeof closePopups === 'function') closePopups();
    deviceMenuKind = kind;
    deviceMenuAnchor = ev.currentTarget;
    syncChevronAria();
    const box = $('deviceMenu');
    await buildDeviceMenu(kind);
    if (deviceMenuKind !== kind) return;
    box.classList.remove('hidden');
    const r = deviceMenuAnchor.getBoundingClientRect();
    const w = Math.min(290, innerWidth - 16);
    box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    box.style.bottom = Math.max(8, innerHeight - r.top + 6) + 'px';
    const first = box.querySelector('.device-row');
    if (first) first.focus();
  };
  // closePopups (clic extérieur / Échap) doit aussi resynchroniser les flèches
  const _closePopups = closePopups;
  closePopups = function () { _closePopups(); deviceMenuKind = null; deviceMenuAnchor = null; syncChevronAria(); };

  // Un périphérique branché/débranché pendant que le menu est ouvert : on rafraîchit.
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => {
      if (deviceMenuKind) buildDeviceMenu(deviceMenuKind);
      if (!$('settingsModal').classList.contains('hidden')) renderSettings();
    });
  }

  /* ----------------------------------------------------------
     2. CHANGEMENT DE PÉRIPHÉRIQUE : correctifs
     - la piste audio de réservation est bien retirée
     - choisir un micro alors qu'on était sans micro l'active
     - confirmation visible, préférence mémorisée
     ---------------------------------------------------------- */
  const _changeDevice = changeDevice;
  changeDevice = async function (kind, id) {
    if (!id) return;
    if (kind === 'videoinput' && isScreenSharing) {
      toast(L('Arrêtez d’abord le partage d’écran pour changer de caméra.', 'Stop screen sharing first to change camera.'));
      return;
    }
    const hadReal = kind === 'audioinput'
      ? !!(typeof realAudioTrack === 'function' && realAudioTrack())
      : !!(typeof realVideoTrack === 'function' && realVideoTrack());
    const beforeTrack = kind === 'audioinput'
      ? (typeof realAudioTrack === 'function' && realAudioTrack())
      : (typeof realVideoTrack === 'function' && realVideoTrack());
    await _changeDevice(kind, id);
    const track = kind === 'audioinput' ? realAudioTrack() : realVideoTrack();
    if (!track) return; // échec déjà signalé par changeDevice
    // Échec avalé par la base : même piste qu'avant = rien n'a changé,
    // on ne mémorise pas une préférence fausse.
    if (beforeTrack && track.id === beforeTrack.id) return;
    if (kind === 'audioinput' && track.getSettings && track.getSettings().deviceId &&
        track.getSettings().deviceId !== id) return;
    if (kind === 'audioinput') {
      if (placeholderAudioTrack && localStream) {
        localStream.removeTrack(placeholderAudioTrack);
        try { placeholderAudioTrack._pliOsc && placeholderAudioTrack._pliOsc.stop(); } catch (_) {}
        try { placeholderAudioTrack._pliAudioCtx && placeholderAudioTrack._pliAudioCtx.close(); } catch (_) {}
        try { placeholderAudioTrack.stop(); } catch (_) {}
        placeholderAudioTrack = null;
      }
      pref.set('pliMicId', id);
      if (!hadReal) { // on était sans micro : le choix du micro l'active, comme Meet
        isMicOn = true; track.enabled = true;
        $('btnMic').classList.remove('off');
        if (typeof hideMediaToast === 'function') hideMediaToast();
      }
      if (typeof sendMicState === 'function') sendMicState();
    } else {
      pref.set('pliCamId', id);
    }
    if (typeof updateMicIndicators === 'function') updateMicIndicators();
    toast((kind === 'audioinput' ? tr('microphone') : tr('camera')) + ' : ' + (track.label || tr('apply') + ' ✓'));
  };

  // Haut-parleur : appliqué à TOUTES les vidéos distantes (pas seulement #remote)
  selectSpeaker = async function (id) {
    if (!('setSinkId' in HTMLMediaElement.prototype)) {
      toast(L('Sélection du haut-parleur non prise en charge par ce navigateur.', 'Speaker selection is not supported by this browser.'));
      return;
    }
    let ok = false, lastErr = null;
    const videos = [...document.querySelectorAll('#stage video')].filter(v => v.id !== 'local');
    for (const v of videos) {
      try { await v.setSinkId(id); ok = true; } catch (e) { lastErr = e; }
    }
    if (ok || !videos.length) {
      pref.set('pliSpeakerId', id);
      toast(tr('speaker') + ' ✓');
    } else if (lastErr) {
      toast(lastErr.message);
    }
  };

  // Nouvelles tuiles distantes : même haut-parleur choisi
  try {
    const stageEl = $('stage');
    if (stageEl && 'setSinkId' in HTMLMediaElement.prototype) {
      new MutationObserver(muts => {
        const spk = pref.get('pliSpeakerId');
        if (!spk) return;
        for (const m of muts) for (const n of m.addedNodes) {
          if (n.querySelectorAll) n.querySelectorAll('video').forEach(v => {
            if (v.id !== 'local') v.setSinkId(spk).catch(() => {});
          });
        }
      }).observe(stageEl, { childList: true, subtree: true });
    }
  } catch (_) {}

  // Test haut-parleur : petit son de confirmation
  window.testSpeaker = function () {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const spk = pref.get('pliSpeakerId');
      if (spk && ctx.setSinkId) ctx.setSinkId(spk).catch(() => {});
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.5);
      osc.onended = () => ctx.close().catch(() => {});
      toast(L('Si vous entendez un bip, le haut-parleur fonctionne.', 'If you hear a beep, the speaker works.'));
    } catch (_) {
      toast(L('Test du haut-parleur impossible dans ce navigateur.', 'Speaker test unavailable in this browser.'));
    }
  };

  // Micro débranché (piste terminée) : le bouton Micro doit réacquérir, pas basculer dans le vide
  const _toggleMic = toggleMic;
  toggleMic = async function () {
    const t = typeof realAudioTrack === 'function' ? realAudioTrack() : null;
    if (t && t.readyState === 'ended' && localStream) {
      localStream.removeTrack(t);
      isMicOn = false;
    }
    return _toggleMic.apply(this, arguments);
  };

  // Flip caméra : ne pas laisser le traitement luminosité branché sur l'ancienne piste
  const _flipCamera = flipCamera;
  flipCamera = async function () {
    if (typeof stopAdaptiveVideo === 'function' && typeof adaptiveVideoTrack !== 'undefined' && adaptiveVideoTrack) {
      try { await stopAdaptiveVideo(); } catch (_) {}
    }
    const r = await _flipCamera.apply(this, arguments);
    if (typeof ensureAdaptiveVideo === 'function') ensureAdaptiveVideo();
    return r;
  };

  /* ----------------------------------------------------------
     3. MENU ⋯ : toutes les actions, y compris celles masquées
        sur mobile (Écran / Réaction / Main), économie, diagnostic
     ---------------------------------------------------------- */
  const MENU_ITEMS = [
    ['screen', () => toggleScreen(), 'Partager l’écran', 'Share screen'],
    ['reaction', () => toggleEmoji(), 'Réaction', 'React'],
    ['hand', () => toggleHand(), 'Lever / baisser la main', 'Raise / lower hand'],
    ['flip', () => flipCamera(), 'Changer de caméra (avant / arrière)', 'Switch camera (front / back)'],
    ['settings', () => openSettings(), 'Paramètres', 'Settings'],
    ['saver', () => toggleDataSaver(), 'Économie maximale : OFF', 'Maximum saver: OFF'],
    ['diag', () => showDiag(), 'Diagnostic de connexion', 'Connection diagnostic']
  ];
  function buildExtraMenuItems() {
    const menu = $('menu');
    if (!menu || menu.dataset.controlsBuilt) return;
    menu.dataset.controlsBuilt = '1';
    const sep = document.createElement('hr');
    sep.className = 'menu-sep';
    menu.append(sep);
    for (const [key, fn, frTxt, enTxt] of MENU_ITEMS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.menuKey = key;
      b.textContent = L(frTxt, enTxt);
      if (key === 'saver') b.id = 'dsLabel';
      b.onclick = () => { menu.classList.remove('show'); fn(); refreshMenuLabels(); };
      menu.append(b);
    }
    refreshMenuLabels();
  }
  function refreshMenuLabels() {
    const saver = $('dsLabel');
    if (saver && typeof qc !== 'undefined') {
      saver.textContent = L('Économie maximale : ', 'Maximum saver: ') + (qc.saver ? 'ON' : 'OFF');
    }
    const bg = document.querySelector('#menu [data-menu-key="background"]');
    if (bg) {
      const mode = pref.get('pliVideoPreview') || 'none';
      bg.textContent = L('Arrière-plan : ', 'Background: ') + (mode === 'blur' ? L('flou', 'blur') : L('aucun', 'none'));
    }
  }

  // Arrière-plan du menu ⋯ : vrai effet envoyé aux autres (pas juste l'aperçu local)
  setBackground = async function () {
    const current = pref.get('pliVideoPreview') || 'none';
    const next = current === 'blur' ? 'none' : 'blur';
    if (typeof setBackgroundEffect === 'function') {
      try { await setBackgroundEffect(next); }
      catch (_) { setVideoPreview(next); }
    } else {
      setVideoPreview(next);
    }
    pref.set('pliVideoPreview', next);
    toast(L('Arrière-plan : ', 'Background: ') + (next === 'blur' ? L('flou activé', 'blur on') : L('aucun', 'none')));
    refreshMenuLabels();
  };

  // Plein écran non pris en charge (iPhone…) : le dire au lieu de ne rien faire
  const _toggleFull = toggleFull;
  toggleFull = function () {
    if (!document.fullscreenElement && !document.documentElement.requestFullscreen) {
      toast(L('Plein écran non pris en charge par ce navigateur.', 'Fullscreen is not supported by this browser.'));
      return;
    }
    return _toggleFull.apply(this, arguments);
  };

  /* ----------------------------------------------------------
     4. PARTAGE D'ÉCRAN : état du bouton + arrêt explicite
     ---------------------------------------------------------- */
  function syncScreenButton() {
    const b = $('btnScreen');
    if (!b) return;
    b.classList.toggle('active', !!isScreenSharing);
    const lbl = b.querySelector('.lbl');
    if (lbl) lbl.textContent = isScreenSharing ? L('Arrêter', 'Stop') : tr('screen');
    const stopItem = $('screenStopItem');
    if (stopItem) stopItem.classList.toggle('hidden', !isScreenSharing);
  }
  const _startScreenShare = startScreenShare;
  startScreenShare = async function () {
    const r = await _startScreenShare.apply(this, arguments);
    syncScreenButton();
    return r;
  };
  const _stopScreenShare = stopScreenShare;
  stopScreenShare = async function () {
    const r = await _stopScreenShare.apply(this, arguments);
    syncScreenButton();
    return r;
  };
  function buildScreenMenuExtras() {
    const menu = $('screenMenu');
    if (!menu || $('screenStopItem')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'screenStopItem'; b.className = 'hidden';
    b.textContent = L('Arrêter le partage', 'Stop sharing');
    b.onclick = () => { closeScreenMenu(); stopScreenShare(); };
    menu.prepend(b);
  }
  // Les libellés traduits ne doivent pas écraser le bouton ✕ ajouté aux menus
  const _applyTranslations = applyTranslations;
  applyTranslations = function () {
    _applyTranslations();
    const items = [...document.querySelectorAll('#screenMenu button:not(.popup-close):not(#screenStopItem)')];
    const labels = [tr('screenWithAudio'), tr('screenWithoutAudio'), tr('tabAudio'), tr('useCamera')];
    items.forEach((b, i) => { if (labels[i]) b.textContent = labels[i]; });
    const stopItem = $('screenStopItem');
    if (stopItem) stopItem.textContent = L('Arrêter le partage', 'Stop sharing');
    document.querySelectorAll('#menu [data-menu-key]').forEach(b => {
      const item = MENU_ITEMS.find(m => m[0] === b.dataset.menuKey);
      if (item && b.dataset.menuKey !== 'saver') b.textContent = L(item[2], item[3]);
    });
    refreshMenuLabels();
    syncScreenButton();
  };

  /* ----------------------------------------------------------
     5. PARAMÈTRES : selects sur le bon périphérique, test
        haut-parleur, niveau micro, notifications mémorisées
     ---------------------------------------------------------- */
  const _fillDeviceSelect = fillDeviceSelect;
  fillDeviceSelect = async function (kind, id) {
    await _fillDeviceSelect(kind, id);
    const sel = $(id);
    if (!sel) return;
    if (!sel.options.length || (sel.options.length === 1 && !sel.options[0].value)) {
      sel.disabled = true;
      if (sel.options[0]) sel.options[0].textContent = tr('noDevices');
      return;
    }
    sel.disabled = false;
    const wanted = kind === 'audiooutput' ? pref.get('pliSpeakerId') : currentDeviceId(kind);
    if (wanted && [...sel.options].some(o => o.value === wanted)) sel.value = wanted;
  };

  // Notifications : relire + mémoriser les choix
  try {
    const saved = JSON.parse(localStorage.getItem('pliNotif') || 'null');
    if (saved && typeof notificationSettings !== 'undefined') Object.assign(notificationSettings, saved);
  } catch (_) {}

  let micMeterStream = null, micMeterTimer = null;
  function stopMicMeter() {
    clearInterval(micMeterTimer); micMeterTimer = null;
    if (micMeterStream) { micMeterStream.getTracks().forEach(t => t.stop()); micMeterStream = null; }
  }
  async function startMicMeter(bar) {
    stopMicMeter();
    try {
      const id = currentDeviceId('audioinput');
      micMeterStream = await navigator.mediaDevices.getUserMedia({
        audio: id ? { deviceId: { ideal: id } } : true
      });
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(micMeterStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      micMeterTimer = setInterval(() => {
        const modal = $('settingsModal');
        if (!bar.isConnected || (modal && modal.classList.contains('hidden'))) {
          // Paramètres fermés (croix, extérieur, Échap) : le test
          // micro s'arrête, le voyant ne reste pas allumé.
          stopMicMeter(); ctx.close().catch(() => {}); return;
        }
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
        bar.value = Math.min(100, Math.round(peak * 140));
      }, 90);
    } catch (_) {
      bar.value = 0;
      toast(L('Niveau micro indisponible : permission refusée ou aucun micro.', 'Mic level unavailable: permission denied or no microphone.'));
    }
  }

  const _renderSettings = renderSettings;
  renderSettings = function () {
    _renderSettings();
    const c = $('settingsContent');
    if (!c) return;
    if (activeSettingsTab === 'audio' && !$('prefTestSpeaker')) {
      const wrap = document.createElement('div');
      wrap.className = 'settings-test';
      const testBtn = document.createElement('button');
      testBtn.type = 'button'; testBtn.id = 'prefTestSpeaker'; testBtn.className = 'btn';
      testBtn.textContent = '🔊 ' + L('Tester le haut-parleur', 'Test speaker');
      testBtn.onclick = () => testSpeaker();
      const meterLabel = document.createElement('label');
      meterLabel.textContent = L('Niveau du micro (parlez pour tester)', 'Microphone level (speak to test)');
      const bar = document.createElement('progress');
      bar.id = 'micLevel'; bar.max = 100; bar.value = 0; bar.className = 'mic-level';
      const meterBtn = document.createElement('button');
      meterBtn.type = 'button'; meterBtn.className = 'btn';
      meterBtn.textContent = L('Tester le micro', 'Test microphone');
      meterBtn.onclick = () => startMicMeter(bar);
      wrap.append(testBtn, meterLabel, bar, meterBtn);
      c.append(wrap);
    }
    if (activeSettingsTab === 'video') {
      const bg = $('prefBackground');
      const saved = pref.get('pliVideoPreview');
      if (bg && saved && [...bg.options].some(o => o.value === saved)) bg.value = saved;
    }
    if (activeSettingsTab === 'notifications') {
      ['notifSound', 'notifToast', 'notifJoin'].forEach(id => {
        const el = $(id);
        if (!el || el.dataset.persistBound) return;
        el.dataset.persistBound = '1';
        el.addEventListener('change', () => {
          try { localStorage.setItem('pliNotif', JSON.stringify(notificationSettings)); } catch (_) {}
        });
      });
    }
  };
  const _closeModal = closeModal;
  closeModal = function (id) {
    if (id === 'settingsModal') stopMicMeter();
    return _closeModal(id);
  };

  /* ----------------------------------------------------------
     6. PARTICIPANTS : liste des bannis + débannir (hôte)
     ---------------------------------------------------------- */
  const _renderPeople = renderPeople;
  renderPeople = function () {
    _renderPeople();
    const list = $('peopleList');
    if (!list || !isHost || typeof bannedMembers === 'undefined' || !bannedMembers.size) return;
    const head = document.createElement('li');
    head.className = 'banned-head';
    head.textContent = L('Participants bannis', 'Banned participants');
    list.append(head);
    for (const [id, info] of bannedMembers) {
      const li = document.createElement('li');
      li.className = 'banned-row';
      const name = document.createElement('span');
      name.className = 'nm';
      name.textContent = '⛔ ' + (info.name || id);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'participant-action';
      btn.textContent = L('Débannir', 'Unban');
      btn.onclick = () => { unbanMember(id); renderPeople(); toast(L('Participant débanni', 'Participant unbanned')); };
      li.append(name, btn);
      list.append(li);
    }
  };

  /* ----------------------------------------------------------
     7. QUALITÉ DE TUILE : la demande doit arriver au bon membre
        (l'ancien code visait le peerId, le receveur attendait
        l'identifiant membre : le select ne faisait rien)
     ---------------------------------------------------------- */
  const _sendRoomPacketToAll = sendRoomPacketToAll;
  sendRoomPacketToAll = function (packet) {
    if (packet && packet.type === 'tile-quality' && typeof getMemberByPeer === 'function') {
      const member = getMemberByPeer(packet.target);
      if (member) packet = { ...packet, target: member.id };
    }
    return _sendRoomPacketToAll(packet);
  };

  /* ----------------------------------------------------------
     8. BANDEAU LANGUE : « Oui » et « Changer » faisaient la
        même chose ; un seul bouton d'acceptation + fermeture
     ---------------------------------------------------------- */
  offerLanguage = function (code) {
    const e = $('languageBanner');
    e.innerHTML = '';
    const txt = document.createElement('span');
    txt.textContent = tr('langOffer').replace('{lang}', LANGS[code].name);
    const yes = document.createElement('button');
    yes.type = 'button'; yes.textContent = tr('yes');
    yes.onclick = () => acceptLanguage(code);
    const no = document.createElement('button');
    no.type = 'button'; no.textContent = '✕';
    no.setAttribute('aria-label', tr('close'));
    no.onclick = () => e.classList.add('hidden');
    e.append(txt, yes, no);
    e.classList.remove('hidden');
    e.dataset.language = code;
  };

  /* ----------------------------------------------------------
     9. DIVERS : aria des boutons bascule, menu Aide au clavier
     ---------------------------------------------------------- */
  function syncToggleAria() {
    const map = [
      ['btnMic', () => isMicOn], ['btnCam', () => isCamOn],
      ['btnHand', () => typeof myHand !== 'undefined' && myHand],
      ['btnScreen', () => isScreenSharing]
    ];
    for (const [id, get] of map) {
      const b = $(id);
      if (b) b.setAttribute('aria-pressed', String(!!get()));
    }
  }
  setInterval(() => { if ($('call').classList.contains('active')) syncToggleAria(); }, 800);

  document.addEventListener('DOMContentLoaded', () => {
    buildExtraMenuItems();
    buildScreenMenuExtras();
    syncChevronAria();
    syncScreenButton();
    refreshMenuLabels();
    // Menu Aide : le focus clavier doit aller au premier élément, bouton tuto compris
    document.querySelectorAll('[data-support-trigger]').forEach(trigger => {
      trigger.addEventListener('click', () => {
        const menu = document.getElementById(trigger.getAttribute('aria-controls'));
        if (menu && !menu.hidden) {
          const first = menu.querySelector('button, a');
          if (first) first.focus();
        }
      });
    });
  });
})();
