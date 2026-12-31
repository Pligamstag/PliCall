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
  { name: 'Audio seul', h: 0,   fps: 0,  kbps: 0,   abps: 16000 },
  { name: '120p',       h: 120, fps: 8,  kbps: 45,  abps: 20000 },
  { name: '180p',       h: 180, fps: 12, kbps: 100, abps: 24000 },
  { name: '240p',       h: 240, fps: 15, kbps: 190, abps: 28000 },
  { name: '360p',       h: 360, fps: 20, kbps: 380, abps: 32000 },
  { name: '480p',       h: 480, fps: 24, kbps: 650, abps: 36000 },
  { name: '720p',       h: 720, fps: 30, kbps: 1400, abps: 48000 },
  { name: '1080p',      h: 1080,fps: 30, kbps: 2600, abps: 48000 }
];
const qc = {
  level: 4, max: 7, saver: false, manual: false, manualHeight: 360,
  up: 6,                    // secondes de stabilité exigées avant de monter (double si la montée échoue)
  good: 0, bad: 0, hold: 0, lastUp: 0, lastChange: 0,
  loss: null, rtt: null, aob: null, kbps: null,
  live: false, pc: null, applied: '', prev: {}, jb: null, busy: false,
  delayMs: null, avSkewMs: null, dropped: 0, freezes: 0, frozen: false,
  frozenStreak: 0, catchUpUntil: 0, lastCatchUp: 0, lastKeyframeReq: 0
};
let remoteAudioOnly = false;

// Capture haute par défaut pour pouvoir monter jusqu'au maximum sur très bonne
// connexion ; l'encodeur réduit ensuite selon le niveau. En économie maximale,
// getConstraintsForQuality (script.js) et le basculeur d'économie capturent plus bas.
Object.keys(QUALITY_PRESETS).forEach(k => {
  if (k !== 'audio') QUALITY_PRESETS[k] = { width: 1280, height: 720, fps: 30, bitrate: 1400000 };
});

// Toutes les connexions média actives : appel principal + mesh. Le budget
// d'envoi est un budget TOTAL, divisé entre les connexions, sinon un appel
// à 3+ envoie le plein débit à chaque participant.
function qcPeerConnections() {
  const pcs = [];
  if (typeof currentCall !== 'undefined' && currentCall && currentCall.peerConnection)
    pcs.push(currentCall.peerConnection);
  if (typeof meshCalls !== 'undefined')
    for (const c of meshCalls.values())
      if (c && c.peerConnection && !pcs.includes(c.peerConnection)) pcs.push(c.peerConnection);
  return pcs;
}
function qcConnectionCount() {
  const connected = qcPeerConnections().filter(pc =>
    pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed' ||
    pc.connectionState === 'connected');
  return Math.max(1, connected.length);
}
setQuality = function () {};                       // l'ancien choix manuel est remplacé par l'algorithme

// Mesures : pertes, ping, bande passante estimée, limite de l'encodeur
async function qcSample(pc) {
  const rep = await pc.getStats();
  const m = { loss: null, rtt: null, aob: null, limit: 'none', kbps: null,
    delayMs: null, avSkewMs: null, dropped: 0, freezes: 0, frozen: false };
  rep.forEach(s => {
    const kind = s.kind || s.mediaType;
    if (s.type === 'outbound-rtp' && kind === 'video') {
      m.limit = s.qualityLimitationReason || 'none';
      if (!qc.prevByPc) qc.prevByPc = new WeakMap();
      const prev = qc.prevByPc.get(pc) || {};
      if (prev.ts && s.timestamp > prev.ts && s.bytesSent >= prev.bytes)
        m.kbps = (s.bytesSent - prev.bytes) * 8 / (s.timestamp - prev.ts);
      qc.prevByPc.set(pc, { bytes: s.bytesSent, ts: s.timestamp });
    } else if (s.type === 'inbound-rtp' && kind) {
      // Retard REEL de lecture : délai moyen du tampon sur la dernière
      // seconde (delta jitterBufferDelay / delta échantillons émis).
      // C'est lui qui dit si l'image a plusieurs secondes de retard,
      // pas le ping. Images perdues/gelées en delta aussi.
      if (!qc.prevInbound) qc.prevInbound = new WeakMap();
      const bag = qc.prevInbound.get(pc) || {};
      const prev = bag[kind] || {};
      const cur = { jbDelay: s.jitterBufferDelay, jbCount: s.jitterBufferEmittedCount,
        dropped: s.framesDropped || 0, freezeCount: s.freezeCount || 0,
        freezeDur: s.totalFreezesDuration || 0, decoded: s.framesDecoded || 0,
        bytes: s.bytesReceived || 0 };
      if (prev.jbCount != null && cur.jbCount > prev.jbCount &&
          typeof cur.jbDelay === 'number' && typeof prev.jbDelay === 'number') {
        const avg = (cur.jbDelay - prev.jbDelay) / (cur.jbCount - prev.jbCount) * 1000;
        if (avg >= 0 && avg < 30000) {
          bag[kind + 'Delay'] = avg;
          m.delayMs = Math.max(m.delayMs || 0, avg);
        }
      }
      if (prev.dropped != null) m.dropped += Math.max(0, cur.dropped - prev.dropped);
      if (prev.freezeCount != null) m.freezes += Math.max(0, cur.freezeCount - prev.freezeCount);
      if (kind === 'video') {
        // Image figée : plus aucune image décodée alors que la piste
        // distante n'est pas mutée (caméra coupée = muted, pas un gel).
        let muted = false;
        try {
          const vr = pc.getReceivers().find(r => r.track && r.track.kind === 'video');
          muted = !!(vr && vr.track && vr.track.muted);
        } catch (_) {}
        m.frozen = !muted && prev.decoded != null && prev.decoded > 0 &&
          cur.decoded === prev.decoded;
        m.decodedDelta = prev.decoded == null ? null : cur.decoded - prev.decoded;
      }
      bag[kind] = cur;
      qc.prevInbound.set(pc, bag);
      if (bag.videoDelay != null && bag.audioDelay != null)
        m.avSkewMs = Math.abs(bag.videoDelay - bag.audioDelay);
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
  // availableOutgoingBitrate est mesuré par connexion : le besoin comparé est
  // donc la part du budget total revenant à chaque connexion.
  const need = ((L.kbps + L.abps / 1000) / qcConnectionCount() + 25) * 1000;
  const aob = qc.level > 0 ? m.aob : null;
  const delay = m.delayMs != null ? m.delayMs : (qc.delayMs || 0);
  const severe = loss > 0.18 || rtt > 1.5 || delay > 1400 || (aob && aob < need * 0.5);
  const bad = severe || loss > 0.06 || rtt > 0.7 || delay > 650 || m.frozen || m.limit === 'cpu' ||
    (m.limit === 'bandwidth' && loss > 0.02) || (aob && aob < need * 0.85);
  const measured = m.loss != null || m.rtt != null || m.aob != null;
  const good = measured && !bad && loss < 0.02 && rtt < 0.35 && delay < 350 && (qc.level > 0 || !m.aob || m.aob > 100000);
  // Retard énorme : on n'attend pas la fin du gel de décision, la file
  // d'envoi continue de gonfler pendant qu'on attend.
  if (Date.now() < qc.hold && delay <= 1800) return;
  qc.bad = bad ? qc.bad + 1 : 0;
  if (good) qc.good++; else if (bad) qc.good = 0;

  let to = qc.level;
  if (delay > 2200) to -= 3;                       // saut au direct : on vide la file
  else if (severe) to -= 2;
  else if (qc.bad >= (qc.level === 1 ? 4 : 2)) to -= 1;
  else if (qc.good >= (qc.level === 0 ? Math.max(qc.up * 1.5, 12) : qc.up)) to += 1;
  // Une caméra activée explicitement reste envoyée au minimum en 120p ; audio seul
  // reste possible automatiquement seulement quand l'utilisateur a coupé/omis sa caméra.
  const floor = (qc.saver || loss > 0.25) ? 0
    : (typeof isCamOn !== 'undefined' && isCamOn) ? 1 : 0;
  // Caméra coupée : ne pas grimper à l'aveugle, repartir du niveau
  // actuel à la réactivation plutôt qu'en 1080p sur réseau faible.
  if ((typeof isCamOn === 'undefined' || !isCamOn) && to > qc.level) to = qc.level;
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
    qc.hold = now + (delay > 1400 ? 1200 : severe ? 2500 : 4000);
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
    // Fluidité d'abord : l'encodeur baisse la résolution plutôt que
    // d'empiler des images en file (file = décalage qui s'accumule).
    try { p.degradationPreference = 'maintain-framerate'; } catch (_) {}
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    p.encodings.forEach(fn);
    await sender.setParameters(p);
  } catch (e) { dbg('réglage envoi : ' + e.name); }
}
let qcCaptureHeight = 720;
function qcEnsureCapture() {
  const want = (!qc.saver && ((qc.manual && (qc.manualHeight || 0) >= 1080) || (!qc.manual && qc.level >= 7))) ? 1080 : 720;
  if (want === qcCaptureHeight) return;
  qcCaptureHeight = want;
  try {
    const t = typeof realVideoTrack === 'function' ? realVideoTrack() : null;
    if (t && t.applyConstraints && !(typeof isScreenSharing !== 'undefined' && isScreenSharing))
      t.applyConstraints({ width: { ideal: Math.round(want * 16 / 9) }, height: { ideal: want } }).catch(() => {});
  } catch (_) {}
}
async function qcApply(pc) {
  qcEnsureCapture();
  const ss = pc.getSenders();
  const vs = ss.find(s => s.track && s.track.kind === 'video');
  const as = ss.find(s => s.track && s.track.kind === 'audio');
  const count = qcConnectionCount();
  const sharing = typeof isScreenSharing !== 'undefined' && isScreenSharing;
  if (qc.manual && !qc.saver) {
    const manualHeight = qc.manualHeight || 360;
    let totalVideo = ({120:60000,240:180000,360:380000,480:650000,720:1400000,1080:2600000})[manualHeight] || 380000;
    if (sharing) totalVideo = Math.min(totalVideo, manualHeight <= 480 ? 350000 : manualHeight <= 720 ? 800000 : 1600000);
    const mh = vs ? (vs.track.getSettings().height || manualHeight) : manualHeight;
    const mkey = 'manual|' + manualHeight + '|' + count + '|' + mh;
    if (!qc.appliedByPc) qc.appliedByPc = new WeakMap();
    if (qc.appliedByPc.get(pc) === mkey) return;
    qc.appliedByPc.set(pc, mkey);
    if (vs) await qcTweak(vs, e => { e.active = true; e.priority = 'low'; e.networkPriority = 'low'; e.maxBitrate = Math.round(totalVideo / count); e.maxFramerate = sharing ? 15 : (manualHeight >= 720 ? 30 : 24); e.scaleResolutionDownBy = Math.max(1, mh / manualHeight); });
    if (as) await qcTweak(as, e => { e.maxBitrate = Math.max(16000, Math.round(32000 / count)); e.priority = 'high'; e.networkPriority = 'high'; });
    qc.applied = mkey; return;
  }
  const h = vs ? (vs.track.getSettings().height || 480) : 0;
  const key = qc.level + '|' + h + '|' + (vs ? 1 : 0) + '|' + count + '|' + (sharing ? 'screen' : 'cam') + '|' + (qc.saver ? 'saver' : 'normal');
  // qc.applied est global alors qu'on applique à plusieurs connexions : on ne
  // court-circuite que si CETTE connexion a déjà reçu exactement ce réglage.
  if (!qc.appliedByPc) qc.appliedByPc = new WeakMap();
  if (qc.appliedByPc.get(pc) === key) return;
  qc.appliedByPc.set(pc, key);
  qc.applied = key;
  const L = LADDER[qc.level];
  // Audio : budget total divisé entre connexions, plancher 12 kb/s par envoi
  // pour garder une voix intelligible même en mesh + économie maximale.
  const audioBps = Math.max(12000, Math.round(L.abps / count));
  if (as) await qcTweak(as, e => { e.maxBitrate = audioBps; e.priority = 'high'; e.networkPriority = 'high'; });
  if (vs) await qcTweak(vs, e => {
    e.priority = 'low'; e.networkPriority = 'low';
    if (sharing) {
      // Partage d'écran : plafond propre selon le niveau, texte lisible d'abord.
      const screen = qc.saver ? { kbps: 180, fps: 5, h: 360 }
        : qc.level <= 2 ? { kbps: 350, fps: 8, h: 480 }
        : qc.level <= 4 ? { kbps: 800, fps: 12, h: 720 }
        : qc.level <= 6 ? { kbps: 1600, fps: 15, h: 1080 }
        : { kbps: 2400, fps: 15, h: 1080 };
      e.active = true;
      e.maxBitrate = Math.round(screen.kbps * 1000 / count);
      e.maxFramerate = screen.fps;
      e.scaleResolutionDownBy = Math.max(1, h / screen.h);
      try { vs.track.contentHint = 'detail'; } catch (_) {}
      return;
    }
    e.active = L.kbps > 0;                         // niveau 0 : on coupe l'envoi vidéo sans toucher à la caméra
    if (L.kbps) {
      e.maxBitrate = Math.round(L.kbps * 1000 / count);
      e.maxFramerate = L.fps;
      e.scaleResolutionDownBy = Math.max(1, h / L.h);
    }
  });
}

// Tampon de réception BORNÉ, jamais remis à null : l'ancien code montait
// à 250 ms pendant le bug puis remettait la cible à null, le navigateur
// gardait le tampon gonflé et la vidéo restait en retard des secondes.
// Normal : cible basse (direct). Bug : montée limitée et temporaire.
// Retard mesuré élevé ou image figée : cible forcée à ~0 quelques
// secondes (saut au direct, on jette le retard au lieu de le jouer),
// plus demande d'image clé fraîche à l'émetteur.
function qcRequestKeyframe() {
  const now = Date.now();
  if (now - qc.lastKeyframeReq < 4000) return;
  qc.lastKeyframeReq = now;
  try {
    const conns = (typeof allConnections === 'function') ? allConnections()
      : (dataConn && dataConn.open ? [dataConn] : []);
    conns.forEach(c => { try { c.send({ type: 'pli-request' }); } catch (_) {} });
  } catch (_) {}
}
function qcJitter(pc) {
  const loss = qc.loss || 0, rtt = qc.rtt || 0, delay = qc.delayMs || 0;
  const now = Date.now();
  if ((delay > 900 || qc.frozen) && now - qc.lastCatchUp > 4000) {
    qc.lastCatchUp = now;
    qc.catchUpUntil = now + 3000;                  // 3 s de vidage forcé
    qcRequestKeyframe();
    dbg('Retard vidéo ' + Math.round(delay) + ' ms : saut au direct');
  }
  const catchingUp = now < qc.catchUpUntil;
  const unstable = loss > 0.04 || rtt > 0.5;
  pc.getReceivers().forEach(r => {
    const kind = r.track && r.track.kind;
    const ms = catchingUp ? (kind === 'audio' ? 30 : 0)
      : unstable ? (kind === 'audio' ? 120 : 150)
      : loss > 0.015 ? 80
      : (kind === 'audio' ? 30 : 50);
    try { if ('jitterBufferTarget' in r) r.jitterBufferTarget = ms; } catch (e) {}
    try { if ('playoutDelayHint' in r) r.playoutDelayHint = ms / 1000; } catch (e) {}
    qc.jb = ms;
  });
}
// Image clé fraîche côté émetteur (demande 'pli-request' du receveur en
// retard) : on éteint/rallume l'encodage vidéo 150 ms, l'encodeur repart
// sur une image clé au lieu de références vieilles de plusieurs secondes.
let qcLastKeyframeForce = 0;
function qcForceKeyframe() {
  const now = Date.now();
  if (now - qcLastKeyframeForce < 3000) return;
  qcLastKeyframeForce = now;
  for (const pc of qcPeerConnections()) {
    const vs = pc.getSenders().find(s => s.track && s.track.kind === 'video');
    if (!vs || !vs.track.enabled) continue;
    if (!qc.manual && qc.level === 0) continue;    // audio seul : rien à relancer
    qcTweak(vs, e => { e.active = false; }).then(() => {
      setTimeout(() => {
        if (qc.appliedByPc) qc.appliedByPc.delete(pc);  // qcApply réapplique le niveau
        qcTweak(vs, e => { e.active = true; });
      }, 150);
    });
  }
}

// Boucle : une mesure par seconde, sur TOUTES les connexions (principal + mesh).
// On retient le pire cas (perte/ping max, bande passante min) pour décider,
// et on applique le réglage à chaque connexion.
async function qcTick() {
  const pcs = qcPeerConnections().filter(pc =>
    pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed');
  if (!pcs.length || qc.busy) {
    if (!pcs.length && qc.live) { qc.live = false; updateNetBadge(); }
    return;
  }
  qc.busy = true;
  try {
    const primary = pcs[0];
    if (qc.pc !== primary) {                       // nouvelle connexion principale : on repart prudemment
      Object.assign(qc, { pc: primary, applied: '', prev: {}, loss: null, rtt: null, good: 0, bad: 0, jb: null,
        level: Math.min(qc.level, 3), hold: Date.now() + 3000 });
      qc.appliedByPc = new WeakMap();
    }
    const samples = [];
    for (const pc of pcs) {
      try { samples.push(await qcSample(pc)); } catch (_) {}
    }
    const agg = { loss: null, rtt: null, aob: null, limit: 'none', kbps: null,
      delayMs: null, avSkewMs: null, dropped: 0, freezes: 0, frozen: false };
    for (const m of samples) {
      if (m.loss != null) agg.loss = Math.max(agg.loss || 0, m.loss);
      if (m.rtt != null) agg.rtt = Math.max(agg.rtt || 0, m.rtt);
      if (m.aob != null) agg.aob = agg.aob == null ? m.aob : Math.min(agg.aob, m.aob);
      if (m.kbps != null) agg.kbps = (agg.kbps || 0) + m.kbps;
      if (m.limit && m.limit !== 'none') agg.limit = m.limit;
      if (m.delayMs != null) agg.delayMs = Math.max(agg.delayMs || 0, m.delayMs);
      if (m.avSkewMs != null) agg.avSkewMs = Math.max(agg.avSkewMs || 0, m.avSkewMs);
      agg.dropped += m.dropped || 0; agg.freezes += m.freezes || 0;
      if (m.frozen) agg.frozen = true;
    }
    const ew = (a, b) => b == null ? a : (a == null ? b : 0.55 * a + 0.45 * b);
    qc.loss = ew(qc.loss, agg.loss); qc.rtt = ew(qc.rtt, agg.rtt); qc.aob = agg.aob; qc.kbps = agg.kbps;
    qc.delayMs = agg.delayMs; qc.avSkewMs = agg.avSkewMs;
    qc.dropped = agg.dropped; qc.freezes = agg.freezes;
    qc.frozenStreak = agg.frozen ? qc.frozenStreak + 1 : 0;
    qc.frozen = qc.frozenStreak >= 2;              // 2 s sans image décodée = gel honnête
    if (!qc.live) { qc.live = true; sendVq(); }
    qcDecide(agg);
    for (const pc of pcs) { await qcApply(pc); qcJitter(pc); }
    updateNetBadge();
  } catch (e) { dbg('qualité : ' + e.name); }
  qc.busy = false;
}
setInterval(qcTick, 1000);

/* ---------- Affichage ---------- */
updateNetBadge = function () {
  const b = $('netBadge'); if (!b) return;
  const L = LADDER[qc.level];
  const delayBad = qc.delayMs != null && qc.delayMs > 900;
  const delayWarn = qc.delayMs != null && qc.delayMs > 450;
  b.className = 'net-badge ' + (!qc.live ? '' : delayBad || qc.frozen ? 'bad' : delayWarn || qc.level < 4 ? (qc.level >= 2 && !delayBad ? 'warn' : 'bad') : 'ok');
  b.innerHTML = '<span class="dot"></span> ' +
    (qc.live ? 'Ta connexion · ' + (qc.manual ? 'Manuel ' + qc.manualHeight + 'p' : 'Auto ' + L.name) + (qc.saver ? ' · éco' : '') + ' · ' + (qc.rtt == null ? '—' : Math.round(qc.rtt*1000)+' ms') +
      (qc.frozen ? ' · image figée' : delayWarn ? ' · retard ' + (qc.delayMs/1000).toFixed(1).replace('.', ',') + ' s' : '') : 'Ta connexion…');
  b.title = qc.live
    ? 'Ta connexion — qualité vidéo que tu envoies. Perte ' + Math.round((qc.loss || 0) * 100) + ' % · ping ' + Math.round((qc.rtt || 0) * 1000) + ' ms' +
      (qc.kbps != null ? ' · envoi ' + Math.round(qc.kbps) + ' kb/s' : '') +
      (qc.delayMs != null ? ' · retard vidéo ' + Math.round(qc.delayMs) + ' ms' : '') +
      (qc.avSkewMs != null && qc.avSkewMs > 120 ? ' · décalage audio/vidéo ' + Math.round(qc.avSkewMs) + ' ms' : '') +
      (qc.dropped ? ' · ' + qc.dropped + ' images perdues/s' : '') +
      (qc.freezes ? ' · gel détecté' : '')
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
  if (d.type === 'pli-request') qcForceKeyframe();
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
    live: false, pc: null, applied: '', prev: {}, jb: null,
    delayMs: null, avSkewMs: null, dropped: 0, freezes: 0, frozen: false,
    frozenStreak: 0, catchUpUntil: 0 });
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
