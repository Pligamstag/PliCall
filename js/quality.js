// Pli Call — qualité adaptative + chat (chargé APRÈS script.js et extras.js)

/* ================= CHAT : « Pseudo : texte » + liens cliquables ================= */
const URL_RE = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi;

function linkify(text) {
  const frag = document.createDocumentFragment(), s = String(text);
  let last = 0;
  for (const m of s.matchAll(URL_RE)) {
    let url = m[0], tail = '';
    const t = url.match(/[.,;:!?)\]}]+$/);          // ponctuation collée au lien : on la laisse hors du lien
    if (t) { tail = t[0]; url = url.slice(0, -tail.length); }
    let href = /^www\./i.test(url) ? 'https://' + url : url;
    try { href = new URL(href).href; } catch (e) { continue; }
    frag.append(s.slice(last, m.index));
    const a = document.createElement('a');
    a.href = href; a.textContent = url; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow';
    frag.append(a, tail);
    last = m.index + m[0].length;
  }
  frag.append(s.slice(last));
  return frag;
}

addChatMsg = function (author, text, self = false) {
  const div = document.createElement('div');
  div.className = 'msg' + (self ? ' self' : '');
  const b = document.createElement('b');
  b.textContent = author + ' :';
  div.append(b, linkify(text));                      // pas d'innerHTML : aucun risque d'injection
  const log = $('chatLog');
  log.appendChild(div);
  requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
};

const _chatStyle = document.createElement('style');
_chatStyle.textContent =
  '#chatLog .msg{overflow-wrap:anywhere}' +
  '#chatLog .msg a{color:#8ec5ff;text-decoration:underline;text-underline-offset:2px}' +
  '#chatLog .msg a:hover{color:#fff}';
document.head.appendChild(_chatStyle);

/* ================= QUALITÉ ADAPTATIVE ================= */
// Objectif unique : une conversation fluide. L'audio passe toujours en premier,
// la vidéo est sacrifiée dès que le réseau faiblit et ne revient que si c'est stable.
const LADDER = [                                   // niveau 0 = audio seul
  { name: 'Audio seul', h: 0,   fps: 0,  kbps: 0,   abps: 20000 },
  { name: '120p',       h: 120, fps: 8,  kbps: 45,  abps: 24000 },
  { name: '180p',       h: 180, fps: 12, kbps: 100, abps: 32000 },
  { name: '240p',       h: 240, fps: 15, kbps: 190, abps: 32000 },
  { name: '360p',       h: 360, fps: 20, kbps: 380, abps: 32000 },
  { name: '480p',       h: 480, fps: 24, kbps: 650, abps: 32000 },
  { name: '720p',       h: 720, fps: 30, kbps: 1200, abps: 48000 },
  { name: '1080p',      h: 1080,fps: 30, kbps: 2200, abps: 48000 }
];
const qc = {
  level: 4, max: 7, saver: false, manual: false, manualHeight: 360,
  up: 6,                    // secondes de stabilité exigées avant de monter (double si la montée échoue)
  good: 0, bad: 0, hold: 0, lastUp: 0, lastChange: 0,
  loss: null, rtt: null, aob: null, kbps: null,
  live: false, pc: null, applied: '', prev: {}, jb: null, busy: false
};
let remoteAudioOnly = false;

// On capte en 640×480 : l'encodeur réduit ensuite selon le niveau (impossible d'agrandir un 160p).
Object.keys(QUALITY_PRESETS).forEach(k => {
  if (k !== 'audio') QUALITY_PRESETS[k] = { width: 640, height: 480, fps: 24, bitrate: 650000 };
});
setQuality = function () {};                       // l'ancien choix manuel est remplacé par l'algorithme

// Mesures : pertes, ping, bande passante estimée, limite de l'encodeur
async function qcSample(pc) {
  const rep = await pc.getStats();
  const m = { loss: null, rtt: null, aob: null, limit: 'none', kbps: null };
  rep.forEach(s => {
    const kind = s.kind || s.mediaType;
    if (s.type === 'outbound-rtp' && kind === 'video') {
      m.limit = s.qualityLimitationReason || 'none';
      if (qc.prev.ts && s.timestamp > qc.prev.ts && s.bytesSent >= qc.prev.bytes)
        m.kbps = (s.bytesSent - qc.prev.bytes) * 8 / (s.timestamp - qc.prev.ts);
      qc.prev = { bytes: s.bytesSent, ts: s.timestamp };
    } else if (s.type === 'remote-inbound-rtp' && !(kind === 'video' && qc.level === 0)) {
      if (typeof s.fractionLost === 'number') m.loss = Math.max(m.loss || 0, s.fractionLost);
      if (typeof s.roundTripTime === 'number') m.rtt = Math.max(m.rtt || 0, s.roundTripTime);
    } else if (s.type === 'candidate-pair' && s.state === 'succeeded' && (s.nominated || s.selected)) {
      if (typeof s.availableOutgoingBitrate === 'number') m.aob = s.availableOutgoingBitrate;
      if (m.rtt == null && typeof s.currentRoundTripTime === 'number') m.rtt = s.currentRoundTripTime;
    }
  });
  return m;
}

// Décision : on descend vite, on remonte lentement (et de plus en plus lentement si ça échoue)
function qcDecide(m) {
  if (qc.manual) return;
  const now = Date.now(), loss = qc.loss || 0, rtt = qc.rtt || 0, L = LADDER[qc.level];
  const need = (L.kbps + 40) * 1000, aob = qc.level > 0 ? m.aob : null;
  const severe = loss > 0.18 || rtt > 1.5 || (aob && aob < need * 0.5);
  const bad = severe || loss > 0.06 || rtt > 0.7 || m.limit === 'cpu' ||
    (m.limit === 'bandwidth' && loss > 0.02) || (aob && aob < need * 0.85);
  const good = !bad && loss < 0.02 && rtt < 0.35 && (qc.level > 0 || !m.aob || m.aob > 100000);
  if (Date.now() < qc.hold) return;                // laisse le temps aux mesures de refléter le changement
  qc.bad = bad ? qc.bad + 1 : 0;
  if (good) qc.good++; else if (bad) qc.good = 0;

  let to = qc.level;
  if (severe) to -= 2;
  else if (qc.bad >= (qc.level === 1 ? 4 : 2)) to -= 1;
  else if (qc.good >= (qc.level === 0 ? Math.max(qc.up * 1.5, 12) : qc.up)) to += 1;
  // Une caméra activée explicitement reste envoyée au minimum en 120p ; audio seul
  // reste possible automatiquement seulement quand l'utilisateur a coupé/omis sa caméra.
  const floor = (typeof isCamOn !== 'undefined' && isCamOn) ? 1 : 0;
  to = Math.max(floor, Math.min(qc.max, to));

  if (to === qc.level) {                           // réseau stable depuis longtemps : on redevient plus audacieux
    if (good && now - qc.lastChange > 90000 && qc.up > 10) { qc.up = Math.max(10, qc.up / 2); qc.lastChange = now; }
    return;
  }
  const why = 'perte ' + Math.round(loss * 100) + ' %, ping ' + Math.round(rtt * 1000) + ' ms' +
    (m.limit !== 'none' ? ', limite ' + m.limit : '');
  if (to < qc.level) {
    qc.up = now - qc.lastUp < 25000 ? Math.min(64, qc.up * 2) : Math.max(qc.up, 12);
    qcSet(to, why);
    qc.hold = now + (severe ? 2500 : 4000);
  } else {
    qc.lastUp = now;
    qcSet(to, 'réseau stable');
    qc.hold = now + 3000;
  }
}
function qcSet(to, why) {
  dbg('Qualité ' + LADDER[qc.level].name + ' → ' + LADDER[to].name + ' (' + why + ')');
  qc.level = to; qc.good = qc.bad = 0; qc.loss = null; qc.lastChange = Date.now(); qc.applied = '';
  sendVq();
}

// Application : débit, images/s, résolution, priorité audio > vidéo
async function qcTweak(sender, fn) {
  try {
    const p = sender.getParameters();
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    p.encodings.forEach(fn);
    await sender.setParameters(p);
  } catch (e) { dbg('réglage envoi : ' + e.name); }
}
async function qcApply(pc) {
  const ss = pc.getSenders();
  const vs = ss.find(s => s.track && s.track.kind === 'video');
  const as = ss.find(s => s.track && s.track.kind === 'audio');
  if (qc.manual) {
    const manualHeight = qc.manualHeight || 360;
    if (vs) await qcTweak(vs, e => { e.active = true; e.priority = 'low'; e.networkPriority = 'low'; e.maxBitrate = ({120:60000,240:180000,360:380000,480:650000,720:1200000,1080:2200000})[manualHeight]; e.maxFramerate = manualHeight >= 720 ? 30 : 24; e.scaleResolutionDownBy = 1; });
    if (as) await qcTweak(as, e => { e.maxBitrate = 32000; e.priority = 'high'; e.networkPriority = 'high'; });
    qc.applied = 'manual|' + manualHeight; return;
  }
  const h = vs ? (vs.track.getSettings().height || 480) : 0;
  const key = qc.level + '|' + h + '|' + (vs ? 1 : 0);
  if (key === qc.applied) return;
  qc.applied = key;
  const L = LADDER[qc.level];
  if (as) await qcTweak(as, e => { e.maxBitrate = L.abps; e.priority = 'high'; e.networkPriority = 'high'; });
  if (vs) await qcTweak(vs, e => {
    e.active = L.kbps > 0;                         // niveau 0 : on coupe l'envoi vidéo sans toucher à la caméra
    e.priority = 'low'; e.networkPriority = 'low';
    if (L.kbps) {
      e.maxBitrate = L.kbps * 1000;
      e.maxFramerate = L.fps;
      e.scaleResolutionDownBy = Math.max(1, h / L.h);
    }
  });
}

// Réseau instable : on grossit un peu le tampon de réception pour lisser le son
function qcJitter(pc) {
  const loss = qc.loss || 0, rtt = qc.rtt || 0;
  const ms = (loss > 0.04 || rtt > 0.5) ? 250 : loss > 0.015 ? 120 : null;
  if (ms === qc.jb) return;
  qc.jb = ms;
  pc.getReceivers().forEach(r => { try { if ('jitterBufferTarget' in r) r.jitterBufferTarget = ms; } catch (e) {} });
}

// Boucle : une mesure par seconde
async function qcTick() {
  const pc = currentCall && currentCall.peerConnection;
  if (!pc || qc.busy) return;
  const st = pc.iceConnectionState;
  if (st !== 'connected' && st !== 'completed') {
    if (qc.live) { qc.live = false; updateNetBadge(); }
    return;
  }
  qc.busy = true;
  try {
    if (qc.pc !== pc) {                            // nouvelle connexion (reconnexion, relais…) : on repart prudemment
      Object.assign(qc, { pc, applied: '', prev: {}, loss: null, rtt: null, good: 0, bad: 0, jb: null,
        level: Math.min(qc.level, 3), hold: Date.now() + 3000 });
    }
    const m = await qcSample(pc);
    const ew = (a, b) => b == null ? a : (a == null ? b : 0.55 * a + 0.45 * b);
    qc.loss = ew(qc.loss, m.loss); qc.rtt = ew(qc.rtt, m.rtt); qc.aob = m.aob; qc.kbps = m.kbps;
    if (!qc.live) { qc.live = true; sendVq(); }
    qcDecide(m);
    await qcApply(pc);
    qcJitter(pc);
    updateNetBadge();
  } catch (e) { dbg('qualité : ' + e.name); }
  qc.busy = false;
}
setInterval(qcTick, 1000);

/* ---------- Affichage ---------- */
updateNetBadge = function () {
  const b = $('netBadge'); if (!b) return;
  const L = LADDER[qc.level];
  b.className = 'net-badge ' + (!qc.live ? '' : qc.level >= 4 ? 'ok' : qc.level >= 2 ? 'warn' : 'bad');
  b.innerHTML = '<span class="dot"></span> ' +
    (qc.live ? (qc.manual ? 'Manuel · ' + qc.manualHeight + 'p' : 'Auto · ' + L.name) + (qc.saver ? ' · éco' : '') + ' · ' + (qc.rtt == null ? '—' : Math.round(qc.rtt*1000)+' ms') : 'Connexion…');
  b.title = qc.live
    ? 'Perte ' + Math.round((qc.loss || 0) * 100) + ' % · ping ' + Math.round((qc.rtt || 0) * 1000) + ' ms' +
      (qc.kbps != null ? ' · envoi ' + Math.round(qc.kbps) + ' kb/s' : '')
    : '';
};

// L'autre personne est prévenue quand notre vidéo est réduite ou coupée
function sendVq() {
  if (dataConn && dataConn.open) dataConn.send({ type: 'vq', level: qc.level, audio: qc.level === 0 });
}
function showRemoteQuality(d) {
  const t = $('remoteQuality');
  remoteAudioOnly = !!d.audio;
  if (d.audio) { t.textContent = 'Audio seul : réseau de ' + remoteName + ' trop faible'; t.className = 'quality-tag show bad'; }
  else if (d.level <= 2) { t.textContent = 'Vidéo réduite : réseau de ' + remoteName; t.className = 'quality-tag show low'; }
  else t.className = 'quality-tag';
  applyRemoteCam();
}
applyRemoteCam = function () {
  const show = remoteCamOn && remoteFrameOk && !remoteAudioOnly;
  $('remoteAvatar').style.display = show ? 'none' : 'flex';
  $('remote').style.visibility = remoteAudioOnly ? 'hidden' : '';   // pas d'image figée derrière l'avatar
};

const _handleData2 = handleData;
handleData = function (d) {
  _handleData2(d);
  if (d.type === 'vq') showRemoteQuality(d);
  if (d.type === 'hello') sendVq();
};

/* ---------- Bouton « Économie maximale » (remplace « Mode basse connexion ») ---------- */
toggleDataSaver = function () {
  qc.saver = !qc.saver;
  qc.max = qc.saver ? 1 : 7;
  if ($('dsLabel')) $('dsLabel').textContent = 'Économie maximale : ' + (qc.saver ? 'ON' : 'OFF');
  $('menu').classList.remove('show');
  if (qc.level > qc.max) { qcSet(qc.max, 'économie maximale'); qc.hold = Date.now() + 3000; }
  updateNetBadge();
};

const _hangup2 = hangup;
hangup = function () {
  _hangup2();
  Object.assign(qc, { level: Math.min(qc.level, 3), up: 6, good: 0, bad: 0, hold: 0, loss: null, rtt: null,
    live: false, pc: null, applied: '', prev: {}, jb: null });
  remoteAudioOnly = false;
  $('remoteQuality').className = 'quality-tag';
  $('remote').style.visibility = '';
  updateNetBadge();
};

window.addEventListener('DOMContentLoaded', () => {
  if ($('dsLabel')) $('dsLabel').textContent = 'Économie maximale : OFF';
  const h = document.querySelector('.quality-hint');
  if (h) h.innerHTML = '<b>Qualité adaptative</b><br><span class="muted">L\'audio passe toujours en premier ; la vidéo s\'ajuste en direct selon votre réseau.</span>';
});
