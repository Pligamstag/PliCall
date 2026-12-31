// ============================================================
// Pli Call — correctifs vidéos (chargé EN DERNIER)
// 31/12/2026, Samy : « les vidéos sont buggées vérifie tout ».
// - 'pli-request' (image clé fraîche) était mort : le handler de
//   quality.js était écrasé par call-ui.js chargé après.
// - 'vq' audio seul : avatar sur la tuile du bon participant,
//   pas d'image figée derrière.
// - Nom/avatar/micro des tuiles resynchronisés en continu.
// ============================================================
(function () {
  'use strict';
  const audioOnlyMembers = new Set();

  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    handleRoomData = function (d, conn) {
      if (d && d.type === 'pli-request') {
        if (typeof qcForceKeyframe === 'function') qcForceKeyframe();
        return;
      }
      if (d && d.type === 'vq') {
        const member = d.member ||
          (conn && typeof roomMembers !== 'undefined'
            ? [...roomMembers.values()].find(m => m.peerId === conn.peer)?.id
            : null);
        if (member) {
          if (d.audio) audioOnlyMembers.add(String(member));
          else audioOnlyMembers.delete(String(member));
        }
        if (typeof showRemoteQuality === 'function') showRemoteQuality(d);
        syncTiles();
        return;
      }
      if (d && d.type === 'hello' && typeof sendVq === 'function') {
        try { sendVq(); } catch (_) {}
      }
      return _handleRoomData.apply(this, arguments);
    };
  }

  function syncTiles() {
    if (typeof roomMembers === 'undefined' || typeof meshTiles === 'undefined')
      return;
    for (const m of roomMembers.values()) {
      if (!m || m.id === localMemberId || !m.peerId) continue;
      const tile = meshTiles.get(m.peerId);
      if (!tile) continue;
      const label = tile.querySelector('.label');
      if (label && m.name && label.textContent !== m.name)
        label.textContent = m.name;
      const audioOnly = audioOnlyMembers.has(String(m.id));
      const camOff = m.cam === false || audioOnly;
      const av = tile.querySelector('.avatar');
      const v = tile.querySelector('video');
      if (av) {
        av.style.display = camOff ? 'flex' : 'none';
        if (m.name) av.textContent = m.name[0].toUpperCase();
      }
      if (v) v.style.visibility = camOff ? 'hidden' : '';
      if (typeof m.mic === 'boolean') {
        const st = tile.querySelector('.tile-status');
        if (st) st.classList.toggle('hidden', m.mic);
      }
    }
  }
  setInterval(syncTiles, 900);

  if (typeof hangup === 'function') {
    const _hangup = hangup;
    hangup = function () {
      audioOnlyMembers.clear();
      return _hangup.apply(this, arguments);
    };
  }

  window.__pliVideoFix = { syncTiles, audioOnly: () => [...audioOnlyMembers] };
})();
