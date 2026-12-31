// ============================================================
// Pli Call — Version "Meet-like" avec mode basse connexion
// ============================================================

let peer = null;
let currentCall = null;
let dataConn = null;
const roomMembers = new Map();
const roomDataConnections = new Map();
let localMemberId = null;
let nextJoinOrder = 0;
let isPromotingHost = false;
let hostRetryCount = 0;
let migrationInProgress = false;
let intentionalHangup = false;
let joinTimer = null;
let openTimer = null;
let peerOpened = false;
let usingRelay = false;
let redials = 0;
let discTimer = null;
const dbgLines = [];
let isHost = false;
let myName = 'Anonyme';
let remoteName = 'Correspondant';
let localStream = null;
let placeholderVideoTrack = null; // piste de réservation pour permettre replaceTrack sans renégociation PeerJS
let placeholderAudioTrack = null; // idem pour le micro : rejoindre sans micro, l'activer ensuite
let lastMediaError = null;
let screenStream = null;
let roomCode = null;
let createdRoomCode = null; // dernier code créé ici, conservé après un échec pour pouvoir réessayer
let lastJoinCode = null;
let isMicOn = true;
let isCamOn = true;
let isScreenSharing = false;
let quality = 'low';       // low | medium | high | audio

const $ = (id) => document.getElementById(id);

// ---- Contraintes vidéo selon la qualité ----
const QUALITY_PRESETS = {
  low:    { width: 160, height: 120, fps: 10, bitrate: 80000 },
  medium: { width: 320, height: 240, fps: 15, bitrate: 250000 },
  high:   { width: 640, height: 480, fps: 24, bitrate: 800000 },
  audio:  { width: 0,   height: 0,   fps: 0,  bitrate: 0 }
};

// ============================================================
// 1. PREVIEW À L'ACCUEIL
// ============================================================
async function initPreview() {
  try {
    const constraints = getConstraintsForQuality(quality);
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    const preview = $('preview');
    if (preview) {
      preview.srcObject = stream;
      preview.muted = true;
    }
    // On garde le stream pour l'utiliser au moment d'entrer
    window._previewStream = stream;
  } catch (e) {
    console.warn('Aperçu impossible :', e);
  }
}

function getConstraintsForQuality(q) {
  const p = QUALITY_PRESETS[q] || QUALITY_PRESETS.low;
  if (q === 'audio') {
    return { video: false, audio: { echoCancellation: true, noiseSuppression: true, channelCount: { ideal: 1 } } };
  }
  // Économie maximale ou niveau bas déjà connu : capturer directement plus bas
  // (moins de CPU/batterie). Sinon capture haute pour pouvoir monter au maximum
  // sur très bonne connexion ; l'encodeur réduit selon le réseau.
  const saver = typeof qc !== 'undefined' && qc.saver;
  const lowLevel = typeof qc !== 'undefined' && qc.level <= 2;
  const video = saver
    ? { width: { ideal: 320, max: 320 }, height: { ideal: 240, max: 240 }, frameRate: { ideal: 12, max: 12 } }
    : lowLevel
      ? { width: { ideal: 640, max: 640 }, height: { ideal: 360, max: 360 }, frameRate: { ideal: 15, max: 15 } }
      : {
          width: { ideal: p.width, max: 1280 },
          height: { ideal: p.height, max: 720 },
          frameRate: { ideal: p.fps, max: 30 }
        };
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 } };
  try {
    const micId = localStorage.getItem('pliMicId');
    const camId = localStorage.getItem('pliCamId');
    if (micId) audio.deviceId = { ideal: micId };
    if (camId && video) video.deviceId = { ideal: camId };
  } catch (_) {}
  return { audio, video };
}

function togglePreviewCam() {
  const s = window._previewStream;
  if (!s) return;
  const t = s.getVideoTracks()[0];
  if (!t) return;
  t.enabled = !t.enabled;
  $('btnPreviewCam').classList.toggle('off', !t.enabled);
}

function togglePreviewMic() {
  const s = window._previewStream;
  if (!s) return;
  const t = s.getAudioTracks()[0];
  if (!t) return;
  t.enabled = !t.enabled;
  $('btnPreviewMic').classList.toggle('off', !t.enabled);
}

// ============================================================
// 2. CRÉATION / REJOINTE
// ============================================================
// Format accepté avant toute demande caméra/micro : 6 lettres/chiffres,
// espaces et tirets tolérés à la saisie (ex. « ab1 2cd »).
function normalizeRoomCode(value) {
  return String(value || '').toUpperCase().replace(/[\s-]+/g, '');
}
function isValidRoomCode(code) {
  return /^[A-Z0-9]{6}$/.test(code || '');
}
function showJoinError(msg) {
  const st = $('status');
  if (st) { st.textContent = msg; st.classList.add('join-error'); }
}
function clearJoinError() {
  const st = $('status');
  if (st) { st.textContent = ''; st.classList.remove('join-error'); }
}
function showCodeError() {
  const input = $('code');
  if (input) { input.focus(); input.select(); }
  showJoinError('Code invalide : saisissez les 6 caractères du code de la réunion (lettres et chiffres uniquement).');
}

function createRoom() {
  const name = $('name').value.trim();
  if (!name) { $('name').focus(); return showJoinError('Veuillez saisir un pseudo pour créer la réunion.'); }
  clearJoinError();
  roomCode = generateCode();
  createdRoomCode = roomCode;
  isHost = true;
  $('code_out').textContent = roomCode;
  $('code').value = roomCode;
  // Comme Jitsi/Meet : créer mène directement dans l'appel.
  // Le lien d'invitation se copie ensuite avec le bouton « Inviter » de l'appel.
  enterCall();
}

function generateCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function copyCode() {
  const code = roomCode || $('code_out').textContent;
  const link = (typeof inviteLink === 'function') ? inviteLink() : code;
  navigator.clipboard.writeText(link)
    .then(() => { const h = $('copyHint'); if (h) { h.textContent = '✓ Lien d\'invitation copié'; h.classList.remove('hidden'); } })
    .catch(() => showJoinError('Copie impossible. Vous pouvez copier le lien manuellement : ' + link));
}

function joinRoom() {
  const name = $('name').value.trim();
  if (!name) {
    $('name').focus();
    return showJoinError('Veuillez saisir votre pseudo avant de rejoindre.');
  }
  clearJoinError();
  const code = normalizeRoomCode($('code').value);
  if (!isValidRoomCode(code)) return showCodeError();
  $('code').value = code;
  roomCode = code;
  lastJoinCode = code;
  isHost = false;
  enterCall();
}

// ============================================================
// 3. ENTRÉE DANS L'APPEL
// ============================================================
let enterGeneration = 0;
async function enterCall() {
  const myGeneration = ++enterGeneration;
  intentionalHangup = false;
  migrationInProgress = false;
  const name = $('name').value.trim();
  if (!name) {
    $('name').focus();
    return showJoinError('Veuillez saisir un pseudo.');
  }
  clearJoinError();
  roomCode = normalizeRoomCode(roomCode);
  if (!isValidRoomCode(roomCode)) return showCodeError();
  if (isHost) createdRoomCode = roomCode; else lastJoinCode = roomCode;
  try { localStorage.setItem('pliPseudo', name); } catch (e) {}
  myName = name;
  if (!localMemberId) { try { localMemberId = sessionStorage.getItem('pliMemberId'); } catch (_) {} if (!localMemberId) { localMemberId = (crypto.randomUUID ? crypto.randomUUID() : 'm-' + Math.random().toString(36).slice(2) + Date.now().toString(36)); try { sessionStorage.setItem('pliMemberId',localMemberId); } catch (_) {} } }
  registerLocalMember();
  $('selfLabel').textContent = name;
  $('selfAvatar').textContent = name[0];
  $('roomLabel').textContent = 'Code : ' + roomCode;

  // Choix à l'accueil (lobby) : micro et/ou caméra coupés dès l'entrée, comme Jitsi/Meet.
  const q = $('quality') ? $('quality').value : 'low';
  const wantCam = !($('audioOnly') && $('audioOnly').checked);
  const wantMic = !($('micOff') && $('micOff').checked);
  quality = wantCam ? q : 'audio';

  // Stopper l'aperçu
  if (window._previewStream) {
    window._previewStream.getTracks().forEach(t => t.stop());
    window._previewStream = null;
  }

  $('join').style.display = 'none';
  $('call').classList.add('active');
  updateNetBadge();

  // Acquérir le flux réel. Un refus micro/caméra ne bloque JAMAIS l'entrée :
  // on entre en mode écoute/chat, activation possible ensuite via les boutons.
  lastMediaError = null;
  localStream = await getLocalMedia(wantMic, wantCam);
  if (myGeneration !== enterGeneration || intentionalHangup) {
    // Raccroché pendant l'acquisition : ne pas entrer en fantôme.
    if (localStream) localStream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
    localStream = null;
    return;
  }
  ensurePlaceholderTracks(localStream);
  isMicOn = !!realAudioTrack();
  isCamOn = !!realVideoTrack();
  $('local').srcObject = localStream;
  $('local').style.display = isCamOn ? 'block' : 'none';
  $('selfAvatar').style.display = isCamOn ? 'none' : 'flex';
  $('btnMic').classList.toggle('off', !isMicOn);
  $('btnCam').classList.toggle('off', !isCamOn);
  dbg('Entrée dans l\'appel (micro ' + (isMicOn ? 'actif' : 'coupé') + ', caméra ' + (isCamOn ? 'active' : 'coupée') + ')');
  keepAwake();
  const camTrack = realVideoTrack();
  if (camTrack) {
    const warn = () => {
      $('selfLabel').textContent = myName + ' — caméra sans image (déjà utilisée ?)';
      $('selfAvatar').style.display = 'flex';
    };
    camTrack.onmute = warn;
    camTrack.onunmute = () => {
      $('selfLabel').textContent = myName;
      if (isCamOn) $('selfAvatar').style.display = 'none';
    };
    if (camTrack.muted) warn();
  }
  if (lastMediaError) {
    showMediaToast(lastMediaError + ' Vous êtes quand même dans l\'appel : vous pouvez écouter et utiliser le chat. Activez le micro ou la caméra avec les boutons du bas quand vous voulez.');
  } else if (!isMicOn && !isCamOn) {
    showMediaToast('Vous avez rejoint micro et caméra coupés. Vous pouvez écouter et utiliser le chat ; activez le micro ou la caméra avec les boutons du bas quand vous voulez.');
  }

  startPeer(false);
}

// ---- Diagnostic (copiable depuis Options) ----
function dbg(msg) {
  const t = new Date().toLocaleTimeString('fr-FR');
  dbgLines.push(t + ' ' + msg);
  if (dbgLines.length > 80) dbgLines.shift();
  console.log('[pli]', msg);
}
// Affiche le diagnostic en plein écran (lisible, photographiable : pas besoin de copier-coller)
function showDiag() {
  const menu = $('menu'); if (menu) menu.classList.remove('show');
  const count = (s) => dbgLines.filter(l => l.includes(s)).length;
  const lastIce = [...dbgLines].reverse().find(l => l.includes('ICE :')) || '—';
  const summary =
    'RÉSUMÉ\n' +
    'Rôle : ' + (isHost ? 'hôte' : 'invité') + ' · mode : ' + (usingRelay ? 'relais seul' : 'automatique') + '\n' +
    'Serveur de mise en relation joint : ' + (peerOpened ? 'oui' : 'NON') + '\n' +
    'Candidats → host : ' + count('candidat host') + ' · srflx : ' + count('candidat srflx') +
    ' · relay : ' + count('candidat relay') + '\n' +
    'Erreurs serveurs STUN/TURN : ' + count('erreur serveur') + '\n' +
    'Dernier état ICE : ' + lastIce.replace(/^\S+\s/, '') + '\n' +
    'Navigateur : ' + navigator.userAgent + '\n\n' +
    'Participants connus : ' + sortedMembers().map(m => m.name + (m.id === localMemberId ? ' (moi)' : '')).join(', ') + '\n' +
    'Migration hôte : ' + (migrationInProgress ? 'en cours' : isPromotingHost ? 'reprise ID en cours' : 'stable') + '\n\n' +
    'JOURNAL\n';

  let p = $('diagPanel');
  if (!p) {
    p = document.createElement('div');
    p.id = 'diagPanel';
    p.style.cssText = 'position:fixed;inset:0;z-index:96;background:#101114;color:#e8eaed;' +
      'font:13px/1.5 ui-monospace,Consolas,monospace;padding:56px 16px 16px;overflow:auto;' +
      'white-space:pre-wrap;word-break:break-word;';
    const close = document.createElement('button');
    close.textContent = '✕ Fermer';
    close.style.cssText = 'position:fixed;top:10px;right:10px;z-index:501;';
    close.onclick = () => { p.style.display = 'none'; close.style.display = 'none'; };
    p._close = close;
    document.body.appendChild(p);
    document.body.appendChild(close);
  }
  p.textContent = summary + (dbgLines.length ? dbgLines.join('\n') : '(rien d\'enregistré pour l\'instant : essayez de rejoindre une réunion d\'abord)');
  p.style.display = 'block';
  p._close.style.display = 'inline-flex';
}

// Crée (ou recrée) la connexion au serveur de mise en relation.
//  - l'hôte prend l'ID fixe "pli-CODE", l'invité un ID aléatoire et appelle l'hôte
//  - relayOnly = true : tout passe par le relais TURN chiffré (TLS/443), qui ressemble
//    à du HTTPS et traverse la plupart des pare-feux (lycée, entreprise…).
//    C'est activé automatiquement si la connexion directe échoue.
function startPeer(relayOnly, peerIdRetry = 0) {
  usingRelay = relayOnly;
  dbg('Connexion au serveur de mise en relation (' + (relayOnly ? 'relais sécurisé seul' : 'automatique') + ')');

  const TURN_USER = '403d8a7db25a819098d7d8c9';
  const TURN_PASS = 'go7c76Oi2qYbDGN1';
  const peerConfig = {
    config: {
      iceTransportPolicy: relayOnly ? 'relay' : 'all',
      iceServers: [
        { urls: 'stun:stun.relay.metered.ca:80' },
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'turn:global.relay.metered.ca:80', username: TURN_USER, credential: TURN_PASS },
        { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: TURN_USER, credential: TURN_PASS },
        { urls: 'turn:global.relay.metered.ca:443', username: TURN_USER, credential: TURN_PASS },
        { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: TURN_USER, credential: TURN_PASS }
      ]
    }
  };
  const hostId = 'pli-' + roomCode;
  if (typeof Peer === 'undefined') {
    hangup();
    showJoinError('Impossible de charger le service d’appel. Vérifiez votre connexion internet, puis réessayez.');
    return;
  }
  peerOpened = false;
  clearTimeout(openTimer);
  // Si le serveur de mise en relation ne répond jamais (réseau qui le bloque)
  openTimer = setTimeout(() => {
    if (!peerOpened && peer) {
      dbg('Serveur de mise en relation injoignable (15 s)');
      // Déjà dans l'appel : on sauve au lieu d'expulser.
      if (!intentionalHangup && window.__pliResilience &&
          window.__pliResilience.wasApproved() &&
          window.__pliResilience.restartSignaling('serveur muet')) {
        $('remoteLabel').textContent = 'Reconnexion…';
        return;
      }
      hangup();
      showJoinError('Impossible de joindre le serveur de connexion (réseau qui le bloque ?). Essayez avec un autre réseau (4G, partage de connexion), puis réessayez.');
    }
  }, 15000);
  // Jamais deux objets Peer vivants : un ancien peer oublié garde
  // l'ID de la salle, accepte les invités en fantôme et empêche le
  // nouvel hôte de reprendre le code (double hôte).
  if (peer && !peer.destroyed) { try { peer.destroy(); } catch (_) {} }
  peer = isHost ? new Peer(hostId, peerConfig) : new Peer(peerConfig);
  const me = peer;

  peer.on('open', (id) => {
    if (me !== peer) return; // peer périmé remplacé
    peerOpened = true;
    clearTimeout(openTimer);
    dbg('Serveur joint, mon id = ' + id);
    $('remoteLabel').textContent = isHost ? 'En attente d\'un participant…' : 'Connexion à la réunion…';
    if (isHost) {
      registerLocalMember();
      const selfRecord = roomMembers.get(localMemberId);
      if (selfRecord) { selfRecord.peerId = id; selfRecord.isHost = true; }
      if (isPromotingHost) { migrationInProgress = false; isPromotingHost = false; hostRetryCount = 0; dbg('ID de salle repris avec succès : ' + id); }
      broadcastRoomState();
    } else {
      registerLocalMember();
      connectToHost(hostId);
    }
  });

  // L'hôte reçoit l'appel et le canal de données
  peer.on('call', (call) => {
    if (me !== peer) { try { call.close(); } catch (_) {} return; }
    const recognizedReturn = window.__pliResilience &&
      window.__pliResilience.isRecognizedCall(call);
    if (!recognizedReturn && typeof canAcceptPeerCall === 'function' && !canAcceptPeerCall(call.peer)) { try { call.close(); } catch (_) {} return; }
    dbg('Appel entrant');
    // Second appel dédié au partage d'écran : tuile séparée, la
    // caméra de la personne reste visible en même temps (share-ui.js).
    if (call.metadata && call.metadata.pliScreen &&
        window.__pliShareUi && window.__pliShareUi.handleScreenCall &&
        window.__pliShareUi.handleScreenCall(call)) return;
    call.answer(localStream);
    currentCall = call;
    attachRemote(call);
  });
  peer.on('connection', (conn) => { if (me === peer) setupData(conn); });
  peer.on('disconnected', () => {
    if (me !== peer) return;   // ancien peer remplacé (bascule relais) : on ne le reconnecte pas
    const delay = Math.min(8000, 800 * Math.pow(2, Math.min(redials, 3)));
    dbg('Signaling déconnecté, reconnexion dans ' + delay + ' ms');
    setTimeout(() => { if (me === peer && !intentionalHangup) { try { me.reconnect(); } catch (e) {} } }, delay);
  });

  peer.on('error', (err) => {
    if (me !== peer) return; // erreur d'un peer périmé
    console.error(err);
    dbg('Erreur PeerJS : ' + err.type);
    if (err.type === 'unavailable-id') {
      if (isHost && isPromotingHost && peerIdRetry < 8) {
        dbg('ID de salle encore occupé, reprise dans ' + (700 + peerIdRetry * 450) + ' ms');
        try { if (peer) peer.destroy(); } catch (_) {}
        peer = null;
        setTimeout(() => { if (isHost && !intentionalHangup) startPeer(relayOnly, peerIdRetry + 1); }, 700 + peerIdRetry * 450);
      } else if (isHost && isPromotingHost) {
        dbg('Échec de reprise de l’ID de salle après 9 tentatives');
        $('remoteLabel').textContent = 'Reprise de la salle impossible. Réessayez de rejoindre.';
      } else { hangup(); showJoinError('Ce code de réunion est déjà utilisé. Créez une nouvelle réunion pour obtenir un autre code.'); }
    } else if (err.type === 'peer-unavailable') {
      if (!isHost && migrationInProgress && !intentionalHangup) {
        hostRetryCount++;
        dbg('Nouvel hôte momentanément indisponible (' + hostRetryCount + '), nouvelle tentative');
        clearTimeout(joinTimer);
        joinTimer = setTimeout(() => { if (migrationInProgress && peer && !peer.destroyed) connectToHost(hostId); }, Math.min(3000, 500 + hostRetryCount * 350));
      } else if (!isHost && [...roomMembers.values()].some(m => m.isHost && m.id !== localMemberId)) {
        // Pair mesh disparu (onglet fermé, réseau coupé) : ce n'est
        // pas la réunion qui est introuvable. La présence retire
        // ce participant ; l'appel avec l'hôte continue.
        dbg('Pair mesh indisponible, appel conservé');
      } else if (!isHost && !intentionalHangup && window.__pliResilience &&
                 window.__pliResilience.shouldRetryUnavailable()) {
        // On était dans cet appel : l'hôte revient peut-être
        // (reconnexion, migration). On réessaie avant d'abandonner.
        dbg('Hôte momentanément absent, nouvelle tentative automatique');
        $('remoteLabel').textContent = 'Reconnexion…';
        window.__pliResilience.scheduleUnavailableRetry();
      } else { hangup(); showJoinError('Réunion introuvable. Vérifiez le code, et que l’hôte a bien créé la réunion.'); }
    } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed') {
      if (!peerOpened) {
        if (!intentionalHangup && window.__pliResilience &&
            window.__pliResilience.wasApproved() &&
            window.__pliResilience.restartSignaling('erreur ' + err.type)) {
          $('remoteLabel').textContent = 'Reconnexion…';
          return;
        }
        hangup();
        showJoinError('Le serveur de connexion ne répond pas. Réessayez dans un instant.');
      } else {
        $('remoteLabel').textContent = 'Problème de connexion au serveur…';
      }
    } else {
      $('remoteLabel').textContent = 'Erreur de connexion (' + err.type + ')';
    }
  });
}

// Messages compréhensibles pour les erreurs de capture audio/vidéo.
function mediaErrorMessage(e) {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'PermissionDeniedError') return 'Permission micro/caméra refusée. Autorisez-les dans les réglages du navigateur (icône à gauche de la barre d\'adresse) puis réessayez avec les boutons Micro/Caméra.';
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return 'Caméra ou micro introuvable. Vérifiez le branchement et le périphérique sélectionné.';
  if (n === 'NotReadableError' || n === 'TrackStartError') return 'Caméra indisponible ou utilisée par une autre application. Fermez les autres applications qui l’utilisent puis réessayez.';
  if (n === 'OverconstrainedError' || n === 'ConstraintNotSatisfiedError') return 'La caméra ne prend pas en charge les réglages demandés. Réessayez ou choisissez une autre caméra.';
  if (n === 'SecurityError' || n === 'TypeError') return 'Accès caméra impossible : ouvrez cette page en HTTPS et vérifiez les autorisations du site.';
  return (e && e.message) ? 'Accès caméra impossible : ' + e.message : 'Accès caméra impossible. Vérifiez les autorisations et le périphérique.';
}

function showMediaToast(message) {
  // Message persistant (pas un toast éphémère) : il reste jusqu'à fermeture manuelle.
  let t = $('mediaToast');
  if (!t) {
    t = document.createElement('div'); t.id = 'mediaToast';
    t.setAttribute('role', 'alert');
    t.style.cssText = 'position:fixed;z-index:92;left:50%;bottom:110px;transform:translateX(-50%);max-width:min(92vw,560px);padding:12px 44px 12px 16px;border-radius:12px;background:#321f29;color:#fff;border:1px solid #ff8a8a;box-shadow:0 8px 30px #0008;font:500 14px/1.45 system-ui;text-align:center';
    const txt = document.createElement('span'); txt.id = 'mediaToastText';
    const close = document.createElement('button');
    close.type = 'button'; close.textContent = '✕'; close.setAttribute('aria-label', 'Fermer ce message');
    close.style.cssText = 'position:absolute;top:6px;right:6px;padding:4px 10px;background:transparent;color:#fff';
    close.onclick = () => { t.style.display = 'none'; };
    t.append(txt, close);
    document.body.appendChild(t);
  }
  $('mediaToastText').textContent = message;
  t.style.display = 'block';
}
function hideMediaToast() { const t = $('mediaToast'); if (t) t.style.display = 'none'; }

// Piste noire locale: elle est incluse dans l'offre initiale uniquement pour réserver
// le m-line vidéo. Elle est remplacée par la caméra réelle à la demande.
function createPlaceholderVideoTrack() {
  try {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 2;
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.captureStream) return null;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 2, 2);
    const stream = canvas.captureStream(1);
    const track = stream.getVideoTracks()[0];
    if (track) track._pliPlaceholder = true;
    return track || null;
  } catch (e) { console.warn('Réservation de la piste vidéo impossible', e); return null; }
}

// Piste audio silencieuse de réservation, même rôle que la piste vidéo noire :
// elle réserve le m-line audio pour activer le vrai micro plus tard sans renégociation.
function createPlaceholderAudioTrack() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const dest = ctx.createMediaStreamDestination();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(gain); gain.connect(dest); osc.start();
    const track = dest.stream.getAudioTracks()[0];
    if (track) { track._pliPlaceholder = true; track._pliAudioCtx = ctx; track._pliOsc = osc; }
    return track || null;
  } catch (e) { console.warn('Réservation de la piste audio impossible', e); return null; }
}
function realAudioTrack() {
  return localStream ? localStream.getAudioTracks().find(t => t !== placeholderAudioTrack && !t._pliPlaceholder) : null;
}
function realVideoTrack() {
  return localStream ? localStream.getVideoTracks().find(t => t !== placeholderVideoTrack && !t._pliPlaceholder) : null;
}
// Garantit une piste audio ET une piste vidéo (réelles ou de réservation) dans le flux
// envoyé aux autres, pour que micro/caméra soient activables à tout moment.
function ensurePlaceholderTracks(stream) {
  if (!stream.getAudioTracks().length) {
    placeholderAudioTrack = createPlaceholderAudioTrack();
    if (placeholderAudioTrack) stream.addTrack(placeholderAudioTrack);
  }
  if (!stream.getVideoTracks().length) {
    placeholderVideoTrack = createPlaceholderVideoTrack();
    if (placeholderVideoTrack) stream.addTrack(placeholderVideoTrack);
  }
}
// Remplace une piste sur toutes les connexions (appel principal + mesh), si elles existent.
async function replaceTrackOnAllSenders(kind, track) {
  const senders = [];
  const collect = (call) => {
    const pc = call && call.peerConnection;
    if (!pc) return;
    // Via les transceivers : un sender dont la piste a été mise à null
    // (ancien mode qualité audio) reste retrouvable grâce au receiver.
    if (pc.getTransceivers) pc.getTransceivers().forEach(t => {
      const k = (t.sender && t.sender.track && t.sender.track.kind) ||
                (t.receiver && t.receiver.track && t.receiver.track.kind);
      if (k === kind && t.sender && !senders.includes(t.sender)) senders.push(t.sender);
    });
    pc.getSenders().forEach(x => { if (x.track && x.track.kind === kind && !senders.includes(x)) senders.push(x); });
  };
  collect(currentCall);
  if (typeof meshCalls !== 'undefined') for (const c of meshCalls.values()) collect(c);
  for (const sender of senders) await sender.replaceTrack(track);
  return senders.length;
}
// Réapplique la qualité adaptative sur toutes les connexions (principal + mesh),
// pour réactiver l'envoi vidéo partout après un niveau 0 (audio seul).
async function applyQualityAll() {
  if (typeof qc === 'undefined' || typeof qcApply !== 'function') return;
  const pcs = [];
  if (currentCall && currentCall.peerConnection) pcs.push(currentCall.peerConnection);
  if (typeof meshCalls !== 'undefined') for (const c of meshCalls.values())
    if (c.peerConnection && !pcs.includes(c.peerConnection)) pcs.push(c.peerConnection);
  for (const pc of pcs) { qc.applied = ''; try { await qcApply(pc); } catch (_) {} }
}

// Micro + caméra : la caméra est tentée d'abord; un échec vidéo n'empêche pas l'appel audio.
// Ne lève jamais : en cas de refus/absence de micro ou de caméra, renvoie ce qui
// est disponible (éventuellement un flux vide) et note l'erreur dans lastMediaError.
// L'entrée dans l'appel n'est donc jamais bloquée par les permissions.
async function getLocalMedia(wantMic = true, wantCam = true) {
  if (!wantMic && !wantCam) return new MediaStream();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    lastMediaError = 'Micro/caméra indisponibles : cette page doit être ouverte en HTTPS.';
    return new MediaStream();
  }
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 } };
  const video = getConstraintsForQuality(quality === 'audio' ? 'low' : quality).video;
  const attempts = [];
  if (wantMic && wantCam) attempts.push({ audio, video }, { audio }, { video });
  else if (wantMic) attempts.push({ audio });
  else attempts.push({ video });
  let firstError = null;
  for (const constraints of attempts) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (firstError) lastMediaError = mediaErrorMessage(firstError);
      return stream;
    } catch (e) {
      if (!firstError) firstError = e;
      dbg('Capture ' + Object.keys(constraints).join('+') + ' impossible : ' + mediaErrorMessage(e));
    }
  }
  lastMediaError = mediaErrorMessage(firstError);
  return new MediaStream();
}

// Invité : si la connexion directe n'aboutit pas, on retente tout via le relais sécurisé
function retryWithRelay() {
  if (usingRelay || isHost || !localStream) return;
  dbg('Pas de connexion directe : bascule automatique en mode relais sécurisé');
  clearTimeout(joinTimer);
  if (currentCall) { currentCall._ignoreClose = true; try { currentCall.close(); } catch (e) {} }
  try { if (dataConn) dataConn.close(); } catch (e) {}
  try { if (peer) peer.destroy(); } catch (e) {}
  currentCall = null; dataConn = null; peer = null;
  $('remote').srcObject = null;
  $('remoteLabel').textContent = 'Nouvelle tentative via le relais sécurisé…';
  startPeer(true);
}

// Invité : relance l'appel (et le canal de chat) vers l'hôte après une coupure, 3 essais max
function redial() {
  if (isHost || !peer || peer.destroyed || !localStream) return;
  if (redials >= 3) {
    dbg('Reconnexion impossible après 3 essais');
    $('remoteLabel').textContent = 'Connexion impossible. Quittez puis rejoignez à nouveau.';
    return;
  }
  redials++;
  const delay = Math.min(6400, 800 * Math.pow(2, redials - 1));
  dbg('Reconnexion automatique (' + redials + '/3) dans ' + delay + ' ms');
  if (delay > 800) {
    $('remoteLabel').textContent = 'Reconnexion…';
    setTimeout(() => { if (!intentionalHangup && !isHost) redialNow(); }, delay);
    return;
  }
  redialNow();
}
function redialNow() {
  if (isHost || !peer || peer.destroyed || !localStream) return;
  const hostId = 'pli-' + roomCode;
  if (currentCall) { currentCall._ignoreClose = true; try { currentCall.close(); } catch (e) {} }
  try { if (dataConn) dataConn.close(); } catch (e) {}
  $('remoteLabel').textContent = 'Reconnexion…';
  $('remote').srcObject = null;
  setupData(peer.connect(hostId, { reliable: true }));
  const call = peer.call(hostId, localStream);
  if (!call) return;
  currentCall = call;
  attachRemote(call);
}

function connectToHost(hostId) {
  // Pas de flux après 10 s → on bascule sur le relais ; puis message clair si ça échoue encore
  clearTimeout(joinTimer);
  joinTimer = setTimeout(() => {
    if ($('remote').srcObject) return;
    if (!usingRelay) retryWithRelay();
    else $('remoteLabel').textContent = 'Pas de réponse. Vérifiez le code et que l\'hôte est bien dans l\'appel.';
  }, usingRelay ? 20000 : 10000);
  dbg('Appel de l\'hôte ' + hostId);
  setupData(peer.connect(hostId, { reliable: true }));
  const call = peer.call(hostId, localStream);
  if (!call) return;
  currentCall = call;
  attachRemote(call);
}

function setupData(conn) {
  dataConn = conn;
  if (conn.peer) roomDataConnections.set(conn.peer, conn);
  conn.on('open', () => {
    if (!isHost && migrationInProgress) { migrationInProgress = false; hostRetryCount = 0; dbg('Reconnexion au nouvel hôte réussie'); }
    if (localMemberId) registerLocalMember();
    const own = roomMembers.get(localMemberId);
    if (own && isHost) { own.peerId = peer?.id || ('pli-' + roomCode); own.isHost = true; }
    conn.send({ type: 'hello', value: myName, member: localMemberId, order: own?.order, isHost });
    sendCamState();
    if (isHost) sendRoomState(conn);
  });
  conn.on('data', data => handleRoomData(data, conn));
  conn.on('close', () => {
    if (dataConn === conn) dataConn = null;
    if (conn.peer) roomDataConnections.delete(conn.peer);
    if (isHost && conn.peer) {
      for (const [id, member] of roomMembers) if (member.peerId === conn.peer) roomMembers.delete(id);
      broadcastRoomState(); updateParticipantCount();
    } else if (!isHost && conn.peer === 'pli-' + roomCode && !intentionalHangup) {
      handleHostLost('canal de données fermé');
    }
  });
}

function registerLocalMember() {
  if (!localMemberId) return;
  if (!roomMembers.has(localMemberId)) {
    roomMembers.set(localMemberId, { id: localMemberId, name: myName, isHost, order: isHost ? 0 : ++nextJoinOrder });
  } else roomMembers.get(localMemberId).name = myName;
}
function sortedMembers(members = roomMembers) {
  return [...members.values()].sort((a,b) => a.order - b.order || a.id.localeCompare(b.id));
}
function hostCandidate(members = roomMembers) { return sortedMembers(members)[0] || null; }
function sendRoomState(target) {
  const packet = { type: 'room-state', members: sortedMembers().map(m => ({...m})) };
  if (target?.open) target.send(packet);
  else for (const conn of roomDataConnections.values()) if (conn.open) conn.send(packet);
}
function broadcastRoomState() { if (isHost) sendRoomState(null); }
function handleRoomData(data, conn) {
  if (!data || typeof data !== 'object') return;
  if (data.type === 'hello') {
    if (data.member && data.member !== localMemberId) {
      const known = roomMembers.get(data.member);
      const order = known ? known.order : (isHost ? ++nextJoinOrder : (Number.isFinite(data.order) ? data.order : ++nextJoinOrder));
      roomMembers.set(data.member, { id: data.member, peerId: conn.peer, name: String(data.value || 'Anonyme'), isHost:!!data.isHost, order });
      nextJoinOrder = Math.max(nextJoinOrder, order);
      handleData(data);
      if (isHost) { broadcastRoomState(); updateParticipantCount(); }
    }
  } else if (data.type === 'room-state' && Array.isArray(data.members)) {
    for (const m of data.members) if (m && m.id) {
      roomMembers.set(m.id, { id: String(m.id), peerId:m.peerId, isHost:!!m.isHost, name: String(m.name || 'Anonyme'), order: Number(m.order) || 0 });
    }
    const own = roomMembers.get(localMemberId);
    if (own) own.name = myName;
    updateParticipantCount();
  } else if (data.type === 'member-left') {
    if (data.member) roomMembers.delete(data.member);
    if (isHost) for (const [id, member] of roomMembers) if (member.peerId === conn.peer) roomMembers.delete(id);
    if (isHost) { broadcastRoomState(); updateParticipantCount(); }
  } else if (data.type === 'host-left') {
    // host-left retardé d'un ANCIEN hôte (déjà remplacé) : ne pas
    // migrer une deuxième fois, sinon double hôte. Les décisions
    // de migration ont déjà été importées par les couches externes.
    const currentHost = [...roomMembers.values()]
      .find(m => m.isHost && m.id !== localMemberId);
    if (!isHost && data.host && currentHost &&
        String(data.host) !== String(currentHost.id)) {
      dbg('host-left ancien hôte ignoré (nouvel hôte déjà en place)');
      return;
    }
    if (Array.isArray(data.members)) {
      roomMembers.clear();
      data.members.forEach(m => { if (m?.id) roomMembers.set(m.id, { id:String(m.id), peerId:m.peerId, name:String(m.name||'Anonyme'), isHost:!!m.isHost, order:Number(m.order)||0 }); });
    }
    if (data.host) roomMembers.delete(data.host);
    handleHostLost('l’hôte a quitté', true);
  } else handleData(data);
}
function updateParticipantCount() {
  const count = Math.max(1, roomMembers.size || (currentCall || dataConn?.open ? 2 : 1));
  if ($('participantCount')) $('participantCount').textContent = String(count);
}
function updateHostRoleUI(hostName = myName) {
  if (typeof toast === 'function') toast(hostName + ' est maintenant l’hôte');
  dbg('Rôle mis à jour : ' + (isHost ? 'hôte' : 'participant') + ' · membres=' + roomMembers.size);
  if (typeof renderPeople === 'function') renderPeople();
}
function handleHostLost(reason, signaled = false) {
  if (intentionalHangup || migrationInProgress || !roomCode || !peer || peer.destroyed) return;
  migrationInProgress = true;
  dbg('Migration hôte déclenchée (' + reason + ')');
  const oldHostId = 'pli-' + roomCode;
  // Sur perte non signalée, ne retirer que l’ancien hôte : en départ simultané, les survivants partagent le même registre.
  const formerHost = [...roomMembers.values()].find(m => m.peerId === oldHostId || m.isHost);
  if (formerHost) roomMembers.delete(formerHost.id);
  roomMembers.delete(oldHostId);
  const elected = hostCandidate();
  if (!elected) { dbg('Aucun participant restant pour reprendre la salle'); migrationInProgress = false; return; }
  const amElected = elected.id === localMemberId;
  try { if (currentCall) { currentCall._ignoreClose = true; currentCall.close(); } } catch (_) {}
  currentCall = null;
  try { if (dataConn) dataConn.close(); } catch (_) {}
  dataConn = null;
  try { if (peer) peer.destroy(); } catch (_) {}
  peer = null;
  $('remote').srcObject = null;
  $('remoteLabel').textContent = amElected ? 'Reprise de la salle…' : 'Reconnexion au nouvel hôte…';
  isHost = amElected;
  isPromotingHost = amElected;
  hostRetryCount = 0;
  if (amElected) updateHostRoleUI(elected.name || myName);
  else { if (typeof toast === 'function') toast((elected.name || 'Un participant') + ' est maintenant l’hôte'); }
  setTimeout(() => {
    if (intentionalHangup || !migrationInProgress) return;
    startPeer(false);
  }, amElected ? 700 : 350);
  if (!amElected) {
    const electedId = elected.id;
    setTimeout(() => {
      if (intentionalHangup || !migrationInProgress || isHost) return;
      // L'élu n'a jamais repris la salle : le retirer, réélire.
      roomMembers.delete(electedId);
      migrationInProgress = false;
      dbg('Élu de migration absent, nouvelle élection');
      handleHostLost('élu absent', true);
    }, 15000);
  }
}
function restartAsGuest() {
  if (intentionalHangup || !migrationInProgress || isHost) return;
  try { if (peer) peer.destroy(); } catch (_) {}
  peer = null;
  startPeer(false);
}

function attachRemote(call) {
  // Suivi de l'état réel de la connexion réseau (diagnostic visible)
  const pc = call.peerConnection;
  if (pc && pc.addEventListener) {
    // addEventListener (et pas onXxx) pour ne pas écraser les handlers internes de PeerJS
    pc.addEventListener('icecandidate', (e) => {
      if (e.candidate) dbg('candidat ' + e.candidate.type + ' ' + (e.candidate.protocol || ''));
    });
    pc.addEventListener('icecandidateerror', (e) => dbg('erreur serveur ' + (e.url || '') + ' code ' + e.errorCode));
    pc.addEventListener('iceconnectionstatechange', () => {
      const s = pc.iceConnectionState;
      dbg('ICE : ' + s);
      if (call._ignoreClose) return;
      clearTimeout(discTimer);
      if (s === 'checking') $('remoteLabel').textContent = 'Connexion en cours…';
      if (s === 'connected' || s === 'completed') {
        $('remoteLabel').textContent = remoteName;
        redials = 0;
      }
      if (s === 'disconnected') {
        $('remoteLabel').textContent = 'Connexion instable…';
        // Si ça ne revient pas tout seul en 6 s, l'invité relance l'appel
        discTimer = setTimeout(() => {
          if (call._ignoreClose || isHost) return;
          if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
            usingRelay ? redial() : retryWithRelay();
          }
        }, 6000);
      }
      if (s === 'failed') {
        if (isHost) { $('remoteLabel').textContent = 'Connexion perdue, en attente de l\'autre personne…'; return; }
        return usingRelay ? redial() : retryWithRelay();
      }
    });
  }

  call.on('stream', (remoteStream) => {
    const v = $('remote');
    // PeerJS émet cet évènement une fois par piste (audio + vidéo) avec le même flux :
    // ne pas le réassigner, sinon la lecture en cours est interrompue.
    if (v.srcObject === remoteStream) { applyRemoteCam(); return; }
    v.srcObject = remoteStream;
    $('remoteLabel').textContent = remoteName;
    dbg('Flux de l\'autre personne reçu (' + remoteStream.getTracks().map(t => t.kind).join('+') + ')');
    v.style.display = 'block';
    remoteFrameOk = false;
    applyRemoteCam();
    watchRemoteFrames();
    // Lecture : si le navigateur refuse le son sans clic (NotAllowedError), on lance l'image
    // en muet et on affiche un vrai bouton « Activer le son » (visible, sur PC comme mobile).
    v.muted = false;
    const p = v.play();
    if (p && p.catch) p.catch((err) => {
      dbg('lecture : ' + (err && err.name));
      if (err && err.name === 'NotAllowedError') {
        v.muted = true;
        Promise.resolve(v.play()).catch(() => {});
        showUnmuteButton(v);
      }
    });
  });
  call.on('close', () => {
    if (call._ignoreClose) return;
    if (!isHost && !intentionalHangup) { handleHostLost('appel hôte fermé'); return; }
    dbg('Appel terminé');
    clearInterval(frameTimer);
    remoteFrameOk = false;
    if ($('unmuteBtn')) $('unmuteBtn').remove();
    $('remote').srcObject = null;
    $('remote').style.display = 'none';
    $('remoteAvatar').style.display = 'flex';
    $('remoteLabel').textContent = 'Appel terminé';
  });
  call.on('error', (e) => console.error('Erreur appel', e));
}

// ============================================================
// 4. CONTRÔLES
// ============================================================
async function toggleMic() {
  if (!localStream) return;
  const t = realAudioTrack();
  if (t) {
    isMicOn = !isMicOn;
    t.enabled = isMicOn;
    $('btnMic').classList.toggle('off', !isMicOn);
    if (typeof sendMicState === 'function') sendMicState();
    if (typeof updateMicIndicators === 'function') updateMicIndicators();
    return;
  }
  // Pas de vrai micro (refusé/absent/coupé à l'entrée) : le demander maintenant.
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showMediaToast('Accès micro indisponible : cette page doit être ouverte en HTTPS. Vous pouvez continuer à écouter et utiliser le chat.');
    return;
  }
  let micStream;
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 } }
    });
    const newTrack = micStream.getAudioTracks()[0];
    if (!newTrack) throw new Error('Le navigateur n’a fourni aucune piste audio.');
    await replaceTrackOnAllSenders('audio', newTrack);
    if (placeholderAudioTrack) {
      localStream.removeTrack(placeholderAudioTrack);
      try { placeholderAudioTrack._pliOsc && placeholderAudioTrack._pliOsc.stop(); } catch (_) {}
      try { placeholderAudioTrack._pliAudioCtx && placeholderAudioTrack._pliAudioCtx.close(); } catch (_) {}
      placeholderAudioTrack.stop(); placeholderAudioTrack = null;
    }
    localStream.addTrack(newTrack);
    newTrack.enabled = true;
    isMicOn = true;
    $('btnMic').classList.remove('off');
    hideMediaToast();
    dbg('Micro activé à la demande : ' + (newTrack.label || 'périphérique audio'));
    if (typeof sendMicState === 'function') sendMicState();
    if (typeof updateMicIndicators === 'function') updateMicIndicators();
  } catch (e) {
    if (micStream) micStream.getTracks().forEach(t => t.stop());
    isMicOn = false;
    $('btnMic').classList.add('off');
    const msg = mediaErrorMessage(e);
    dbg('Activation micro impossible : ' + msg);
    showMediaToast(msg + ' Vous restez dans l’appel en mode écoute/chat.');
    if (typeof sendMicState === 'function') sendMicState();
    if (typeof updateMicIndicators === 'function') updateMicIndicators();
  }
}

let camBusy = false;
async function toggleCam() {
  if (!localStream || camBusy) return;
  let track = realVideoTrack();
  if (track && track.readyState === 'ended') {
    // Caméra débranchée ou permission révoquée : on jette la piste morte
    // et on retente une acquisition propre ci-dessous.
    localStream.removeTrack(track);
    track = null;
    isCamOn = false;
  }
  if (track) {
    isCamOn = !isCamOn;
    track.enabled = isCamOn;
    $('btnCam').classList.toggle('off', !isCamOn);
    $('local').style.display = isCamOn ? 'block' : 'none';
    $('selfAvatar').style.display = isCamOn ? 'none' : 'flex';
    if (isCamOn && typeof qc !== 'undefined') {
      if (qc.level === 0) qc.level = 1;
      qc.applied = '';
      applyQualityAll().catch(() => {});
      if (typeof sendVq === 'function') sendVq();
    }
    sendCamState();
    return;
  }

  // Aucun périphérique vidéo actif (audio seul ou placeholder): demander la caméra maintenant.
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const msg = 'Accès caméra indisponible : cette page doit être ouverte en HTTPS.';
    dbg(msg); showMediaToast(msg); return;
  }
  let cameraStream;
  camBusy = true;
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: getConstraintsForQuality(quality === 'audio' ? 'low' : quality).video
    });
    const newTrack = cameraStream.getVideoTracks()[0];
    if (!newTrack) throw new Error('Le navigateur n’a fourni aucune piste vidéo.');
    await replaceTrackOnAllSenders('video', newTrack);
    if (placeholderVideoTrack) {
      localStream.removeTrack(placeholderVideoTrack);
      placeholderVideoTrack.stop(); placeholderVideoTrack = null;
    }
    localStream.addTrack(newTrack);
    $('local').srcObject = localStream;
    $('local').style.display = 'block';
    $('selfAvatar').style.display = 'none';
    newTrack.enabled = true;
    isCamOn = true;
    $('btnCam').classList.remove('off');
    if (typeof qc !== 'undefined') {
      if (qc.level === 0) { qc.level = 1; qc.good = qc.bad = 0; }
      qc.applied = '';
      await applyQualityAll();
      if (typeof sendVq === 'function') sendVq();
    }
    hideMediaToast();
    dbg('Caméra activée à la demande : ' + (newTrack.label || 'périphérique vidéo'));
    sendCamState();
    Promise.resolve($('local').play()).catch(() => {});
  } catch (e) {
    if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
    const msg = mediaErrorMessage(e);
    dbg('Activation caméra impossible : ' + msg);
    showMediaToast(msg + ' Vous restez dans l’appel ; réessayez avec le bouton Caméra.');
  } finally {
    camBusy = false;
  }
}

// Prévient l'autre personne que la caméra est allumée/coupée
let remoteCamOn = true;
function sendCamState() {
  if (dataConn && dataConn.open) dataConn.send({ type: 'cam', value: isCamOn });
}
// On montre l'image seulement si l'autre a sa caméra allumée ET que des images arrivent vraiment.
// Sinon (caméra coupée, absente, ou image toute noire) : avatar. Ça ne dépend plus du seul
// message « cam », qui n'arrive pas si le canal de données n'a pas pu s'ouvrir.
let remoteFrameOk = false;
let frameTimer = null;
function applyRemoteCam() {
  const show = remoteCamOn && remoteFrameOk;
  $('remoteAvatar').style.display = show ? 'none' : 'flex';
}
function watchRemoteFrames() {
  clearInterval(frameTimer);
  const v = $('remote');
  let canvas, ctx, dark = 0;
  try {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    ctx = canvas.getContext('2d', { willReadFrequently: true });
  } catch (e) { ctx = null; }
  frameTimer = setInterval(() => {
    let ok;
    try {
      if (!(v.videoWidth > 0 && v.readyState >= 2)) ok = false;       // aucune image reçue
      else if (!ctx) ok = true;                                        // pas de canvas : on fait confiance
      else {
        ctx.drawImage(v, 0, 0, 8, 8);
        const d = ctx.getImageData(0, 0, 8, 8).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
        ok = sum > 64 * 3 * 2;                                         // pas entièrement noir
      }
    } catch (e) { ok = true; }
    if (ok) { dark = 0; if (!remoteFrameOk) { remoteFrameOk = true; applyRemoteCam(); } }
    else if (++dark >= 3 && remoteFrameOk) { remoteFrameOk = false; applyRemoteCam(); }
  }, 1000);
}

function showUnmuteButton(v) {
  let b = $('unmuteBtn');
  if (!b) {
    b = document.createElement('button');
    b.id = 'unmuteBtn';
    b.className = 'primary';
    b.textContent = '🔊 Activer le son';
    b.style.cssText = 'position:absolute;top:14px;left:50%;transform:translateX(-50%);z-index:6;';
    b.onclick = () => { v.muted = false; Promise.resolve(v.play()).catch(() => {}); b.remove(); };
    $('remoteTile').appendChild(b);
  }
}

// ---- Changement de qualité en direct ----
async function setQuality(q) {
  quality = q;
  updateNetBadge();
  $('menu').classList.remove('show');

  if (!currentCall || !localStream) return;

  // Si audio only : couper la vidéo sans détruire la piste ni le sender,
  // sinon le bouton Caméra ne peut plus jamais la réactiver.
  if (q === 'audio') {
    const vt = realVideoTrack();
    if (vt) vt.enabled = false;
    isCamOn = false;
    $('local').style.display = 'none';
    $('selfAvatar').style.display = 'flex';
    $('btnCam').classList.add('off');
    sendCamState();
    return;
  }

  // Sinon : appliquer les nouvelles contraintes
  const p = QUALITY_PRESETS[q] || QUALITY_PRESETS.low;
  const vt = realVideoTrack();

  if (vt) {
    try {
      await vt.applyConstraints({
        width: { ideal: p.width },
        height: { ideal: p.height },
        frameRate: { ideal: p.fps, max: p.fps }
      });
    } catch (e) {
      console.warn('applyConstraints a échoué, on recrée la track', e);
      await replaceVideoTrack(q);
    }
  } else {
    await replaceVideoTrack(q);
  }

  // Limiter le bitrate via SDP si possible
  await limitBitrate(currentCall.peerConnection, p.bitrate);
}

async function replaceVideoTrack(q) {
  const p = QUALITY_PRESETS[q] || QUALITY_PRESETS.low;
  let newStream;
  try {
    newStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: p.width }, height: { ideal: p.height }, frameRate: { ideal: p.fps } }
    });
    const newTrack = newStream.getVideoTracks()[0];
    if (!newTrack) throw new Error('Le navigateur n’a fourni aucune piste vidéo.');

    await replaceTrackOnAllSenders('video', newTrack);

    // Swap dans le flux local (ancienne piste réelle et réservation comprises)
    localStream.getVideoTracks().forEach(t => { localStream.removeTrack(t); t.stop(); });
    placeholderVideoTrack = null;
    localStream.addTrack(newTrack);
    newTrack.enabled = true;
    $('local').srcObject = localStream;
    $('local').style.display = 'block';
    $('selfAvatar').style.display = 'none';
    $('btnCam').classList.remove('off');
    isCamOn = true;
    sendCamState();
  } catch (e) {
    if (newStream) newStream.getTracks().forEach(t => t.stop());
    console.error('Impossible de recréer la track vidéo', e);
    showMediaToast(mediaErrorMessage(e) + ' Vous restez dans l’appel ; réessayez avec le bouton Caméra.');
  }
}

// Baisser le bitrate via l'API SDP
async function limitBitrate(pc, maxBitrate) {
  if (!pc || !maxBitrate) return;
  try {
    const senders = pc.getSenders();
    for (const sender of senders) {
      if (sender.track && sender.track.kind === 'video') {
        const params = sender.getParameters();
        if (!params.encodings) params.encodings = [{}];
        params.encodings.forEach(e => { e.maxBitrate = maxBitrate; });
        await sender.setParameters(params);
      }
    }
  } catch (e) {
    console.warn('setParameters bitrate échoué', e);
  }
}

function labelQuality(q) {
  return {
    low: 'Basse conso (160p)',
    medium: 'Équilibré (360p)',
    high: 'Haute qualité (720p)',
    audio: 'Audio uniquement'
  }[q] || q;
}

function updateNetBadge() {
  const badge = $('netBadge');
  if (!badge) return;
  const labels = {
    low: '🔋 Mode basse conso',
    medium: '⚖️ Qualité équilibrée',
    high: '✨ Haute qualité',
    audio: '🎧 Audio uniquement'
  };
  badge.innerHTML = '<span class="dot"></span> ' + (labels[quality] || '');
  badge.className = 'net-badge ' + (quality === 'high' ? 'warn' : 'ok');
}

// ---- Mode basse connexion (bouton du menu Options) ----
function toggleDataSaver() {
  const lowOn = quality === 'low';
  $('dsLabel').textContent = 'Mode basse connexion : ' + (lowOn ? 'OFF' : 'ON');
  $('menu').classList.remove('show');
  setQuality(lowOn ? 'medium' : 'low');
}

// ---- Partage d'écran ----
async function toggleScreen() {
  if (!currentCall) { showMediaToast('Attendez qu’un participant rejoigne pour partager votre écran.'); return; }
  if (!isScreenSharing) {
    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 15 }
      });
      const vt = screenStream.getVideoTracks()[0];
      const sender = currentCall.peerConnection
        .getSenders()
        .find(s => s.track && s.track.kind === 'video');
      if (sender) await sender.replaceTrack(vt);
      $('local').srcObject = screenStream;
      isScreenSharing = true;
      vt.onended = () => stopScreenShare();
    } catch (e) {
      console.warn('Partage annulé', e);
    }
  } else {
    stopScreenShare();
  }
}

async function stopScreenShare() {
  if (!screenStream) return;
  const vt = localStream.getVideoTracks()[0];
  const sender = currentCall?.peerConnection
    .getSenders()
    .find(s => s.track && s.track.kind === 'video');
  if (sender && vt) await sender.replaceTrack(vt);
  screenStream.getTracks().forEach(t => t.stop());
  screenStream = null;
  isScreenSharing = false;
  $('local').srcObject = localStream;
}

// ---- Sons d'interface (synthèse Web Audio, sans ressource externe) ----
let uiAudioContext = null;
let uiSoundsEnabled = true;
let uiSoundVolume = 0.5;
try {
  uiSoundsEnabled = localStorage.getItem('pliUiSounds') !== 'false';
  // Bug corrigé 30/12/2026 : Number(null) vaut 0, donc sans réglage
  // sauvegardé le volume passait à 0 et AUCUN son d'événement ne partait.
  const rawVolume = localStorage.getItem('pliUiSoundVolume');
  if (rawVolume !== null) {
    const savedVolume = Number(rawVolume);
    if (Number.isFinite(savedVolume) && savedVolume >= 0 && savedVolume <= 1) uiSoundVolume = savedVolume;
  }
} catch (e) {}

function unlockUiAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return Promise.resolve(false);
  try {
    if (!uiAudioContext) uiAudioContext = new AudioCtx();
    if (uiAudioContext.state === 'suspended') {
      return uiAudioContext.resume().then(() => uiAudioContext.state === 'running').catch(() => false);
    }
    return Promise.resolve(uiAudioContext.state === 'running');
  } catch (e) { return Promise.resolve(false); }
}
['pointerdown', 'keydown', 'touchstart'].forEach(type =>
  document.addEventListener(type, unlockUiAudio, { passive: true }));

function setUiSoundsEnabled(enabled) {
  uiSoundsEnabled = !!enabled;
  try { localStorage.setItem('pliUiSounds', String(uiSoundsEnabled)); } catch (e) {}
}
function setUiSoundVolume(value) {
  uiSoundVolume = Math.max(0, Math.min(1, Number(value) / 100 || 0));
  try { localStorage.setItem('pliUiSoundVolume', String(uiSoundVolume)); } catch (e) {}
}
function playUiSound(kind, detail) {
  if (!uiSoundsEnabled || uiSoundVolume <= 0) return;
  // Si le navigateur bloque encore l'audio (aucun geste), on débloque
  // d'abord, puis on joue : programmer sur un contexte suspendu
  // rendait le son inaudible.
  unlockUiAudio().then(running => { if (running) playUiSoundNow(kind, detail); });
}
function playUiSoundNow(kind, detail) {
  const ctx = uiAudioContext;
  if (!ctx || ctx.state !== 'running') return;
  const notes = kind === 'join-request' ? [784, 988, 1175] : kind === 'message' ? [880, 1175] : kind === 'photo' ? [659, 880, 1318] : kind === 'hand-up' ? [523, 784] : kind === 'hand-down' ? [392, 294] : (() => {
    const tones = {
      '👍':[660,880], '👎':[330,260], '😂':[740,988], '❤️':[523,659], '🎉':[784,1047],
      '😮':[587,784], '😢':[440,349], '👏':[698,880], '🔥':[880,1175], '🙏':[494,622]
    };
    return tones[detail] || [659,784];
  })();
  const now = ctx.currentTime;
  notes.forEach((freq, i) => {
    try {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = kind === 'hand-down' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      gain.gain.setValueAtTime(0.0001, now + i * 0.075);
      // Pic audible sur haut-parleurs de portable (avant : ~4 %).
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, uiSoundVolume * 0.45), now + i * 0.075 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + (kind === 'hand-down' ? 0.24 : 0.18));
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now + i * 0.075); osc.stop(now + i * 0.075 + 0.21);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    } catch (e) {}
  });
}

// ---- Emojis ----
function toggleEmoji() {
  $('emojiPanel').classList.toggle('show');
  $('menu').classList.remove('show');
  const panel = $('emojiPanel');
  if (!panel.dataset.filled) {
    ['👍','👎','😂','❤️','🎉','😮','😢','👏','🔥','🙏'].forEach(e => {
      const btn = document.createElement('button');
      btn.textContent = e;
      btn.onclick = () => sendEmoji(e);
      panel.appendChild(btn);
    });
    panel.dataset.filled = '1';
  }
}

function sendEmoji(emoji) {
  if (dataConn && dataConn.open) {
    dataConn.send({ type: 'emoji', value: emoji });
  }
  playUiSound('reaction', emoji);
  showFloatingEmoji(emoji);
}

let floatingEmojiCount = 0;
function showFloatingEmoji(emoji) {
  const el = document.createElement('div');
  const offset = ((floatingEmojiCount++ % 7) - 3) * 42;
  el.textContent = emoji;
  el.style.cssText = `
    position:fixed;bottom:120px;left:calc(50% + ${offset}px);transform:translateX(-50%);
    font-size:64px;pointer-events:none;z-index:55;
    animation:floatUp 2s ease-out forwards;
  `;
  document.body.appendChild(el);
  const cleanup = () => { if (el.isConnected) el.remove(); };
  el.addEventListener('animationend', cleanup, { once: true });
  setTimeout(cleanup, 2200);
}

// Injection animation
const _s = document.createElement('style');
_s.textContent = `
  @keyframes floatUp {
    0% { opacity: 1; transform: translate(-50%, 0) scale(1); }
    100% { opacity: 0; transform: translate(-50%, -220px) scale(1.6); }
  }
`;
document.head.appendChild(_s);

// ---- Chat ----
function toggleChat() {
  const p = $('chatPanel');
  p.classList.toggle('open');
}

function switchTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.textContent.includes(tab === 'chat' ? 'Chat' : 'Infos')));
  $('tabChat').classList.toggle('hidden', tab !== 'chat');
  $('tabInfo').classList.toggle('hidden', tab !== 'info');
}

function sendChat(ev) {
  ev.preventDefault();
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  if (dataConn && dataConn.open) {
    dataConn.send({ type: 'chat', value: text });
  }
  addChatMsg('Moi', text, true);
}

function addChatMsg(author, text, self = false) {
  const div = document.createElement('div');
  div.className = 'msg' + (self ? ' self' : '');
  div.innerHTML = `<b>${escapeHtml(author)}</b>${escapeHtml(text)}`;
  $('chatLog').appendChild(div);
  $('chatLog').scrollTop = $('chatLog').scrollHeight;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[c]);
}

function handleData(data) {
  if (data.type === 'hello') {
    remoteName = String(data.value || 'Correspondant');
    $('remoteLabel').textContent = remoteName;
    $('remoteAvatar').textContent = remoteName[0] || '?';
  }
  if (data.type === 'cam') {
    remoteCamOn = !!data.value;
    applyRemoteCam();
  }
  if (data.type === 'chat') addChatMsg(remoteName, data.value, false);
  if (data.type === 'emoji') showFloatingEmoji(data.value);
}

// ---- Menu qualité ----
function toggleMenu() {
  $('menu').classList.toggle('show');
  $('emojiPanel').classList.remove('show');
}

// ---- Plein écran ----
function toggleFull() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen();
  }
}

// ---- Changement de périphérique ----
async function switchDevice(kind) {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const list = devices.filter(d => d.kind === kind);
    if (!list.length) { showMediaToast('Aucun périphérique de ce type n’a été trouvé.'); return; }
    const choice = prompt(
      'Choisissez un périphérique :\n' +
      list.map((d, i) => `${i + 1}. ${d.label || 'Sans nom'}`).join('\n')
    );
    const idx = parseInt(choice, 10) - 1;
    if (isNaN(idx) || !list[idx]) return;

    const constraints = kind === 'audioinput'
      ? { audio: { deviceId: { exact: list[idx].deviceId } } }
      : { video: { deviceId: { exact: list[idx].deviceId } } };

    const newStream = await navigator.mediaDevices.getUserMedia(constraints);
    const newTrack = kind === 'audioinput'
      ? newStream.getAudioTracks()[0]
      : newStream.getVideoTracks()[0];

    await replaceTrackOnAllSenders(newTrack.kind, newTrack);

    const old = (kind === 'audioinput'
      ? localStream.getAudioTracks()
      : localStream.getVideoTracks());
    old.forEach(t => { t.stop(); localStream.removeTrack(t); });
    localStream.addTrack(newTrack);
    if (kind === 'videoinput') {
      if (placeholderVideoTrack && newTrack !== placeholderVideoTrack) {
        placeholderVideoTrack.stop(); placeholderVideoTrack = null;
      }
      isCamOn = true; $('btnCam').classList.remove('off');
      $('local').srcObject = localStream; $('local').style.display = 'block'; $('selfAvatar').style.display = 'none';
      sendCamState();
    }
  } catch (e) {
    console.error(e);
    showMediaToast('Impossible de changer de périphérique. Vérifiez les autorisations puis réessayez.');
  }
}

// ---- Caméra avant / arrière (mobile) ----
let facing = 'user';
async function flipCamera() {
  $('menu').classList.remove('show');
  if (!localStream || !realVideoTrack()) {
    showMediaToast('Activez d’abord la caméra avec le bouton Caméra, puis changez de caméra.');
    return;
  }
  const next = facing === 'user' ? 'environment' : 'user';
  const p = QUALITY_PRESETS[quality] || QUALITY_PRESETS.low;
  const old = realVideoTrack();
  try {
    old.stop(); // un mobile ne peut souvent pas ouvrir deux caméras à la fois
    const s = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: next },
        width: { ideal: p.width || 160 },
        height: { ideal: p.height || 120 },
        frameRate: { ideal: p.fps || 10, max: p.fps || 10 }
      }
    });
    const t = s.getVideoTracks()[0];
    t.enabled = isCamOn;
    await replaceTrackOnAllSenders('video', t);
    localStream.removeTrack(old);
    localStream.addTrack(t);
    $('local').srcObject = localStream;
    facing = next;
  } catch (e) {
    console.error(e);
    await replaceVideoTrack(quality);   // on récupère la caméra précédente
    showMediaToast('Impossible de changer de caméra. Votre caméra précédente a été réactivée si possible.');
  }
}

// ---- Garder l'écran allumé pendant l'appel (mobile) ----
let wakeLock = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
  } catch (e) {}
}
function releaseAwake() {
  try { if (wakeLock) wakeLock.release(); } catch (e) {}
  wakeLock = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && peer) keepAwake();
});

// ---- Quitter ----
function hangup() {
  enterGeneration++;
  const wasHost = isHost;
  const endedRoomCode = normalizeRoomCode(roomCode);
  intentionalHangup = true;
  migrationInProgress = false;
  clearTimeout(joinTimer);
  clearTimeout(openTimer);
  clearTimeout(discTimer);
  usingRelay = false;
  redials = 0;
  if (isHost) {
    const bye = { type:'host-left', host:localMemberId, members:sortedMembers().map(m=>({...m})), bans: typeof bannedMembers !== 'undefined' ? [...bannedMembers.entries()] : [], pending: typeof serializePendingApprovals === 'function' ? serializePendingApprovals() : [], decisions: typeof serializeApprovalDecisions === 'function' ? serializeApprovalDecisions() : [] };
    for (const conn of roomDataConnections.values()) try { if (conn.open) conn.send(bye); } catch (_) {}
  } else if (dataConn?.open) { try { dataConn.send({ type:'member-left', member:localMemberId }); } catch (_) {} }
  if (currentCall) currentCall.close();
  if (dataConn) dataConn.close();
  if (peer) peer.destroy();
  dataConn = null;
  isHost = false;
  isPromotingHost = false;
  hostRetryCount = 0;
  localMemberId = null;
  roomMembers.clear();
  roomDataConnections.clear();
  nextJoinOrder = 0;
  remoteName = 'Correspondant';
  remoteCamOn = true;
  clearInterval(frameTimer);
  remoteFrameOk = false;
  if ($('unmuteBtn')) $('unmuteBtn').remove();
  $('remoteLabel').textContent = 'En attente…';
  $('remoteAvatar').textContent = '?';
  $('remoteAvatar').style.display = 'flex';
  if (localStream) localStream.getTracks().forEach(t => t.stop());
  if (placeholderAudioTrack) {
    try { placeholderAudioTrack._pliOsc && placeholderAudioTrack._pliOsc.stop(); } catch (_) {}
    try { placeholderAudioTrack._pliAudioCtx && placeholderAudioTrack._pliAudioCtx.close(); } catch (_) {}
  }
  placeholderVideoTrack = null;
  placeholderAudioTrack = null;
  lastMediaError = null;
  hideMediaToast();
  if (screenStream) screenStream.getTracks().forEach(t => t.stop());

  currentCall = null;
  peer = null;
  localStream = null;
  screenStream = null;
  isScreenSharing = false;
  isMicOn = true;
  isCamOn = true;

  $('local').srcObject = null;
  $('remote').srcObject = null;
  $('call').classList.remove('active');
  $('join').style.display = 'flex';
  $('chatLog').innerHTML = '';
  // Conserver le code après un échec (média, réseau, réunion introuvable…)
  // pour réessayer sans le retaper ni régénérer un lien déjà partagé.
  if (wasHost && isValidRoomCode(createdRoomCode || endedRoomCode)) {
    roomCode = createdRoomCode || endedRoomCode;
    createdRoomCode = roomCode;
    isHost = true;
    $('code_out').textContent = roomCode;
    $('code').value = roomCode;
    $('inviteBox').classList.remove('hidden');
  } else {
    if (isValidRoomCode(lastJoinCode || endedRoomCode)) $('code').value = lastJoinCode || endedRoomCode;
    $('inviteBox').classList.add('hidden');
  }
  $('btnMic').classList.remove('off');
  $('btnCam').classList.remove('off');
  $('local').style.display = 'block';

  releaseAwake();
}

// ============================================================
// DÉMARRAGE
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  const soundToggle = $('soundEnabled'), soundSlider = $('soundVolume');
  if (soundToggle) soundToggle.checked = uiSoundsEnabled;
  if (soundSlider) soundSlider.value = String(Math.round(uiSoundVolume * 100));
  // Pré-remplir le pseudo mémorisé
  try {
    const saved = localStorage.getItem('pliPseudo');
    if (saved && !$('name').value) $('name').value = saved;
  } catch (e) {}

  // Adapter l'interface à l'appareil
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const hide = (id) => { const el = $(id); if (el) el.style.display = 'none'; };
  if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) {
    hide('btnScreen');                           // pas de partage d'écran sur mobile
  }
  if (!document.documentElement.requestFullscreen) {
    hide('btnFull');                             // iPhone / Safari
  }
  if (isTouch) {
    const flip = $('btnFlip');
    if (flip) flip.classList.remove('hidden');   // caméra avant/arrière
    hide('btnPickCam');                          // sélecteur par prompt() peu adapté au tactile
    hide('btnPickMic');
  }
  // Entrée dans le pseudo : créer si aucun code saisi, sinon rejoindre.
  // Entrée dans le code : rejoindre directement.
  const nameInput = $('name'), codeInput = $('code');
  if (nameInput) nameInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    if (!$('inviteBox').classList.contains('hidden') && isValidRoomCode(createdRoomCode)) { roomCode = createdRoomCode; isHost = true; enterCall(); }
    else if (normalizeRoomCode(codeInput && codeInput.value)) joinRoom();
    else createRoom();
  });
  if (codeInput) codeInput.addEventListener('input', () => {
    const filtered = normalizeRoomCode(codeInput.value).replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (codeInput.value !== filtered) codeInput.value = filtered;
  });
  if (codeInput) codeInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    joinRoom();
  });

  // L'aperçu caméra à l'accueil n'est plus lancé : il allumait la caméra
  // (et demandait l'autorisation) avant même de rejoindre un appel.
});
