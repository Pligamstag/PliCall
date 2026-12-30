// Pli Call — extras (chargé APRÈS script.js, n'en modifie aucune ligne)
let myHand = false, remoteHand = false;
let callName = '', callStart = 0, callTimerId = null, idleT = null, selfSize = 1;

/* ---------- Codes : 3 lettres + 3 chiffres, mélangés ---------- */
function generateCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', D = '23456789', r = new Uint32Array(12);
  crypto.getRandomValues(r);
  const a = [0, 1, 2].map(i => L[r[i] % L.length]).concat([3, 4, 5].map(i => D[r[i] % D.length]));
  for (let i = 5; i > 0; i--) { const j = r[6 + i] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.join('');
}

/* ---------- Nom d'appel : fait partie de l'identifiant de la salle ---------- */
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '');

const _enterCall = enterCall;
enterCall = function () {
  const nm = $('callName').value.trim();
  const base = (roomCode || '').split('-')[0];
  roomCode = base;   // l'ID de salle ne dépend QUE du code ; le nom de l'appel n'est qu'un titre
  const p = _enterCall.apply(this, arguments);
  if ($('call').classList.contains('active')) {
    callName = nm;
    $('roomLabel').textContent = 'Code : ' + base;
    $('callTitle').textContent = nm || 'Pli Call';
    startTimer();
    wake();
  }
  return p;
};

/* ---------- Lien d'invitation ---------- */
function inviteLink() {
  const u = new URL(location.href);
  u.search = ''; u.hash = '';
  u.searchParams.set('room', (roomCode || $('code_out').textContent).split('-')[0]);
  const n = callName || $('callName').value.trim();
  if (n) u.searchParams.set('n', n);
  return u.toString();
}
function flashHint() {
  const h = $('copyHint'); if (!h) return;
  h.classList.remove('hidden'); setTimeout(() => h.classList.add('hidden'), 2000);
}
function copyInviteLink() {
  $('menu').classList.remove('show');
  navigator.clipboard.writeText(inviteLink()).then(flashHint).catch(() => prompt('Copiez ce lien :', inviteLink()));
}
function copyCode() {
  navigator.clipboard.writeText(inviteLink()).then(flashHint).catch(() => prompt('Copiez ce lien :', inviteLink()));
}

/* ---------- Chrono de l'appel ---------- */
function tick() {
  const s = Math.floor((Date.now() - callStart) / 1000), h = Math.floor(s / 3600);
  const m = String(Math.floor(s % 3600 / 60)).padStart(2, '0'), x = String(s % 60).padStart(2, '0');
  $('callTimer').textContent = (h ? h + ':' : '') + m + ':' + x;
}
function startTimer() { clearInterval(callTimerId); callStart = Date.now(); tick(); callTimerId = setInterval(tick, 1000); }

/* ---------- Masquage automatique de l'interface ---------- */
function uiPinned() {
  return ['menu', 'emojiPanel'].some(i => $(i).classList.contains('show')) ||
    !!document.querySelector('#chatPanel.open,#peoplePanel.open,#bar:hover,#topbar .topbar-left:hover') ||
    document.activeElement === $('chatInput');
}
function wake() {
  const c = $('call');
  c.classList.remove('idle');
  clearTimeout(idleT);
  idleT = setTimeout(() => {
    if (!c.classList.contains('active')) return;
    if (uiPinned()) return wake();
    c.classList.add('idle');
  }, 3000);
}
['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach(e =>
  document.addEventListener(e, wake, { passive: true }));

/* ---------- Ma vignette : taille, masquer, déplacer ---------- */
function cycleSelfSize() {
  const st = $('selfTile');
  selfSize = (selfSize + 1) % 3;                 // 1 (normal) → 2 (grand) → 0 (petit)
  st.classList.remove('size-0', 'size-2');
  if (selfSize !== 1) st.classList.add('size-' + selfSize);
  if (st.classList.contains('moved')) requestAnimationFrame(() => {   // reste dans l'écran
    const s = $('stage').getBoundingClientRect();
    st.style.left = Math.max(0, Math.min(parseFloat(st.style.left) || 0, s.width - st.offsetWidth)) + 'px';
    st.style.top = Math.max(0, Math.min(parseFloat(st.style.top) || 0, s.height - st.offsetHeight)) + 'px';
  });
}
function hideSelf(hide) {
  $('selfTile').classList.toggle('gone', hide);
  $('selfShow').classList.toggle('hidden', !hide);
}
function resetSelfTile() {
  const st = $('selfTile');
  st.classList.remove('moved', 'dragging', 'gone', 'size-0', 'size-2');
  st.style.left = st.style.top = st.style.right = st.style.bottom = '';
  selfSize = 1;
  $('selfShow').classList.add('hidden');
}

/* ---------- Main levée ---------- */
function toggleHand() {
  myHand = !myHand;
  $('btnHand').classList.toggle('active', myHand);
  $('selfHand').classList.toggle('hidden', !myHand);
  if (dataConn && dataConn.open) dataConn.send({ type: 'hand', value: myHand });
  renderPeople();
}

/* ---------- Participants ---------- */
function togglePeople() {
  $('chatPanel').classList.remove('open');
  $('peoplePanel').classList.toggle('open');
  renderPeople();
}
function renderPeople() {
  const connected = !!(currentCall || (dataConn && dataConn.open));
  const row = (n, hand, me, on) =>
    `<li><span class="av">${escapeHtml((n || '?')[0])}</span><span class="nm">${escapeHtml(n)}${me ? ' <i class="muted">(moi)</i>' : ''}</span>` +
    `${hand ? '<span class="hd">✋</span>' : ''}<span class="st ${on ? 'on' : ''}"></span></li>`;
  $('peopleList').innerHTML = row(myName, myHand, true, true) +
    (connected ? row(remoteName, remoteHand, false, true) : '<li class="muted empty">En attente d\'un participant…</li>');
}

/* ---------- Branchement sur le script existant ---------- */
const _handleData = handleData;
handleData = function (d) {
  _handleData(d);
  if (d.type === 'hand') {
    remoteHand = !!d.value;
    $('remoteHand').classList.toggle('hidden', !remoteHand);
    if (remoteHand) addChatMsg(remoteName, '✋ lève la main', false);
  }
  if (d.type === 'hello') renderPeople();
};
const _toggleChat = toggleChat;
toggleChat = function () { $('peoplePanel').classList.remove('open'); _toggleChat(); };
const _hangup = hangup;
hangup = function () {
  _hangup();
  myHand = remoteHand = false;
  ['selfHand', 'remoteHand'].forEach(i => $(i).classList.add('hidden'));
  $('btnHand').classList.remove('active');
  $('peoplePanel').classList.remove('open');
  clearInterval(callTimerId); clearTimeout(idleT);
  $('callTimer').textContent = '00:00';
  $('callTitle').textContent = 'Pli Call';
  $('call').classList.remove('idle');
  callName = '';
  resetSelfTile();
};

/* ---------- Construction de l'interface ajoutée ---------- */
window.addEventListener('DOMContentLoaded', () => {
  // Champ « nom de l'appel » sous le pseudo
  const f = document.createElement('label');
  f.className = 'field';
  f.innerHTML = '<span class="muted">Nom de l\'appel (facultatif)</span>' +
    '<input id="callName" maxlength="40" placeholder="Ex : Soirée jeux" autocomplete="off">' +
    '<span class="muted">Le nom s’affiche en titre de l’appel. C’est le code qui identifie l’appel : même code = même appel.</span>';
  $('name').closest('label').after(f);

  // Titre + chrono dans la pastille du haut
  document.querySelector('#topbar .title').id = 'callTitle';
  const t = document.createElement('span');
  t.id = 'callTimer'; t.textContent = '00:00';
  document.querySelector('.topbar-left').appendChild(t);

  // Outils de ma vignette + bouton pour la réafficher
  const tools = document.createElement('div');
  tools.className = 'selfTools';
  tools.innerHTML =
    '<button title="Changer la taille" onclick="cycleSelfSize()"><svg><use href="#i-full"/></svg></button>' +
    '<button title="Masquer ma caméra" onclick="hideSelf(true)"><svg><use href="#i-leave"/></svg></button>';
  $('selfTile').appendChild(tools);
  const chip = document.createElement('button');
  chip.id = 'selfShow'; chip.className = 'hidden'; chip.onclick = () => hideSelf(false);
  chip.innerHTML = '<svg><use href="#i-cam"/></svg> Afficher ma caméra';
  $('stage').appendChild(chip);

  // Glisser-déposer de ma vignette (souris et tactile)
  const st = $('selfTile');
  st.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = st.getBoundingClientRect(), s = $('stage').getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    st.classList.add('moved', 'dragging');
    st.style.right = 'auto'; st.style.bottom = 'auto';
    st.style.left = (r.left - s.left) + 'px'; st.style.top = (r.top - s.top) + 'px';
    st.setPointerCapture(e.pointerId);
    const mv = ev => {
      st.style.left = Math.min(Math.max(ev.clientX - dx - s.left, 0), s.width - st.offsetWidth) + 'px';
      st.style.top = Math.min(Math.max(ev.clientY - dy - s.top, 0), s.height - st.offsetHeight) + 'px';
    };
    const up = () => {
      st.classList.remove('dragging');
      st.removeEventListener('pointermove', mv);
      st.removeEventListener('pointerup', up);
      st.removeEventListener('pointercancel', up);
    };
    st.addEventListener('pointermove', mv);
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
  });

  // Lien d'invitation : pré-remplit le code et le nom
  const q = new URLSearchParams(location.search);
  if (q.get('n')) $('callName').value = q.get('n');
  if (q.get('room')) {
    $('code').value = (typeof normalizeRoomCode === 'function' ? normalizeRoomCode(q.get('room')) : q.get('room').toUpperCase()).slice(0, 6);
    ($('name').value ? $('code') : $('name')).focus();
  }
});
