// Pli Call — extras : lien d'invitation, main levée, participants.
// Chargé APRÈS script.js ; n'en modifie aucune ligne.
let myHand = false, remoteHand = false;

// ---- Lien d'invitation ----
function inviteLink() {
  const u = new URL(location.href);
  u.search = ''; u.hash = '';
  u.searchParams.set('room', roomCode || $('code_out').textContent);
  return u.toString();
}
function flashHint() {
  const h = $('copyHint'); if (!h) return;
  h.classList.remove('hidden'); setTimeout(() => h.classList.add('hidden'), 2000);
}
function copyInviteLink() {
  $('menu').classList.remove('show');
  navigator.clipboard.writeText(inviteLink()).then(flashHint).catch(() => prompt('Copie ce lien :', inviteLink()));
}
function copyCode() { // remplace la version avec alert()
  navigator.clipboard.writeText(inviteLink()).then(flashHint).catch(() => prompt('Copie ce lien :', inviteLink()));
}
window.addEventListener('DOMContentLoaded', () => {
  const room = new URLSearchParams(location.search).get('room');
  if (room) { $('code').value = room.toUpperCase().slice(0, 12); ($('name').value ? $('code') : $('name')).focus(); }
});

// ---- Main levée ----
function toggleHand() {
  myHand = !myHand;
  $('btnHand').classList.toggle('active', myHand);
  $('selfHand').classList.toggle('hidden', !myHand);
  if (dataConn && dataConn.open) dataConn.send({ type: 'hand', value: myHand });
  renderPeople();
}

// ---- Participants ----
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

// ---- Branchement sur les messages existants (sans toucher script.js) ----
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
};extras.js
