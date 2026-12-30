// ============================================================
// PliCall — chat enrichi (couche finale, chargée après crash-media.js)
// 30/12/2026, demande de Samy :
//  - supprimer son propre message (texte ou fichier) chez tout le monde,
//    l'hôte peut aussi supprimer celui d'un participant (modération) ;
//  - copier un message reçu (menu ⋯ tactile et bureau) ;
//  - copier-coller dans le chat : texte, image, capture d'écran,
//    doc, zip, tout fichier, avec aperçu avant envoi ;
//  - pièces jointes trombone / dossier / glisser-déposer : aperçu
//    avant envoi, nom + taille, progression et échec propres,
//    réception téléchargeable, aperçu image.
// Limite honnête P2P : 50 Mo par envoi (25 Mo en économie maximale,
// déjà appliqué par hardening.js). Au-delà, le transfert direct
// navigateur-à-navigateur devient lent et gourmand en mémoire chez
// le destinataire ; mieux vaut un lien de partage externe.
// Aucune régression visée : déduplication des messages (identifiant
// unique) et son une seule fois restent assurés par les couches
// précédentes ; cette couche tague chaque message avec son id.
// ============================================================
(function () {
  'use strict';
  const fr = () => (typeof appLang === 'undefined' || appLang === 'fr');
  const L = (a, b) => (fr() ? a : b);
  const $id = id => document.getElementById(id);
  const MAX_BYTES = 50 * 1024 * 1024;
  const MAX_FILES = 20;

  const registry = new Map();       // id -> {id, kind, author, member, text, name, el, deleted}
  const tombstones = new Map();     // id -> {member} suppression reçue avant le message
  let pendingIncoming = null;       // paquet chat en cours de traitement
  const unlinkedSelf = [];          // lignes texte envoyées, en attente de leur id
  const unlinkedLocalFiles = [];    // aperçus photo locaux, en attente de leur id
  const outgoingMeta = new Map();   // id -> meta fichier sortant

  function fmtBytes(n) {
    if (typeof formatBytes === 'function') return formatBytes(n);
    if (!Number.isFinite(n)) return '?';
    if (n < 1024) return n + ' o';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' Ko';
    return (n / 1048576).toFixed(1) + ' Mo';
  }
  function say(msg) { if (typeof toast === 'function') toast(msg); }
  function myId() { return typeof localMemberId !== 'undefined' ? localMemberId : null; }
  function hostMemberId() {
    try {
      if (typeof roomMembers !== 'undefined') {
        for (const m of roomMembers.values()) if (m && m.isHost) return m.id;
      }
    } catch (_) {}
    return null;
  }
  function iAmHost() { return typeof isHost !== 'undefined' && !!isHost; }

  function trimMap(map, cap) {
    while (map.size > cap) map.delete(map.keys().next().value);
  }

  /* ---------- Menu ⋯ sur chaque message ---------- */
  let openMenu = null;
  function closeMenu() {
    if (openMenu) { openMenu.remove(); openMenu = null; }
  }
  document.addEventListener('click', e => {
    if (openMenu && !openMenu.contains(e.target) &&
        !e.target.closest('.msg-menu-btn')) closeMenu();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', closeMenu);

  async function copyText(text) {
    const value = String(text == null ? '' : text);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        say(L('Copié.', 'Copied.'));
        return true;
      }
      throw new Error('clipboard indisponible');
    } catch (_) {
      try {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.append(ta);
        ta.select();
        const ok = document.execCommand && document.execCommand('copy');
        ta.remove();
        say(ok ? L('Copié.', 'Copied.')
               : L('Copie impossible ici.', 'Copy not available here.'));
        return !!ok;
      } catch (_) {
        say(L('Copie impossible ici.', 'Copy not available here.'));
        return false;
      }
    }
  }

  function canDelete(rec) {
    if (!rec || rec.deleted || !rec.id || rec.localOnly) return false;
    if (rec.member && rec.member === myId()) return true;
    return iAmHost(); // modération hôte, comme couper/exclure/bannir
  }

  function markDeleted(rec) {
    if (!rec || rec.deleted) return;
    rec.deleted = true;
    tombstones.set(rec.id, { member: rec.member || null });
    trimMap(tombstones, 500);
    const el = rec.el;
    if (!el) return;
    el.querySelectorAll('img,video,a.file-download,.zip-extracted').forEach(n => {
      const url = n.src || n.href;
      if (url && String(url).startsWith('blob:')) {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }
      n.remove();
    });
    // Ne garder que l'auteur + la mention, le fil reste lisible.
    [...el.childNodes].forEach(n => {
      if (!(n.nodeType === 1 && (n.tagName === 'B' ||
          n.classList.contains('msg-menu-btn')))) n.remove();
    });
    const note = document.createElement('span');
    note.className = 'msg-deleted-note';
    note.textContent = L('Message supprimé', 'Message deleted');
    const btn = el.querySelector('.msg-menu-btn');
    if (btn) el.insertBefore(note, btn); else el.append(note);
    el.classList.add('msg-deleted');
    rec.text = '';
  }

  function deleteMessage(rec) {
    if (!canDelete(rec)) return false;
    const label = rec.kind === 'file'
      ? L('Supprimer ce fichier pour tout le monde ?',
          'Delete this file for everyone?')
      : L('Supprimer ce message pour tout le monde ?',
          'Delete this message for everyone?');
    if (typeof window.confirm === 'function' && !window.confirm(label)) return false;
    markDeleted(rec);
    if (typeof sendRoomPacketToAll === 'function') {
      sendRoomPacketToAll({
        type: 'chat-delete', id: rec.id,
        member: myId(),
        author: typeof myName !== 'undefined' ? myName : ''
      });
    }
    say(L('Message supprimé.', 'Message deleted.'));
    return true;
  }

  function openMessageMenu(rec, anchor) {
    closeMenu();
    const menu = document.createElement('div');
    menu.className = 'msg-menu';
    menu.setAttribute('role', 'menu');
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.textContent = rec.kind === 'file'
      ? L('Copier le nom du fichier', 'Copy file name')
      : L('Copier le message', 'Copy message');
    copyBtn.onclick = () => {
      closeMenu();
      copyText(rec.kind === 'file' ? (rec.name || '') : (rec.text || ''));
    };
    menu.append(copyBtn);
    if (canDelete(rec)) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'msg-menu-danger';
      delBtn.textContent = L('Supprimer', 'Delete');
      delBtn.onclick = () => { closeMenu(); deleteMessage(rec); };
      menu.append(delBtn);
    }
    document.body.append(menu);
    openMenu = menu;
    // Position fixe clampée dans l'écran : aucun recouvrement hors
    // panneau, mobile comme bureau, menu toujours entièrement visible.
    const r = anchor.getBoundingClientRect();
    const mw = menu.offsetWidth || 190;
    const mh = menu.offsetHeight || 84;
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;
    menu.style.left = Math.max(8, Math.min(r.right - mw, vw - mw - 8)) + 'px';
    menu.style.top = (r.bottom + mh + 8 <= vh ? r.bottom + 4
      : Math.max(8, r.top - mh - 4)) + 'px';
    const first = menu.querySelector('button');
    if (first && first.focus) first.focus();
  }

  function decorate(rec) {
    const el = rec.el;
    if (!el || el.querySelector('.msg-menu-btn')) return;
    el.classList.add('msg-rich');
    if (rec.id) el.dataset.msgId = rec.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'msg-menu-btn';
    btn.textContent = '⋯';
    btn.setAttribute('aria-label', L('Options du message', 'Message options'));
    btn.setAttribute('aria-haspopup', 'menu');
    btn.title = L('Copier / supprimer', 'Copy / delete');
    btn.onclick = e => { e.stopPropagation(); openMessageMenu(rec, btn); };
    el.append(btn);
  }

  function register(rec) {
    if (!rec.id) {
      rec.id = 'local-' + Date.now().toString(36) +
        Math.random().toString(36).slice(2, 9);
      rec.localOnly = true;
    }
    registry.set(rec.id, rec);
    trimMap(registry, 500);
    decorate(rec);
    return rec;
  }

  /* ---------- Taguer les messages texte ---------- */
  if (typeof addChatMsg === 'function') {
    const _addChatMsg = addChatMsg;
    addChatMsg = function (author, text, self) {
      const log = $id('chatLog');
      const before = log ? log.lastElementChild : null;
      const out = _addChatMsg.apply(this, arguments);
      const el = log ? log.lastElementChild : null;
      if (el && el !== before && el.classList.contains('msg')) {
        if (pendingIncoming && !self) {
          const p = pendingIncoming;
          pendingIncoming = null;
          const rec = register({
            id: p.id || null, kind: 'text', author,
            member: p.member || null, text: String(text == null ? '' : text), el
          });
          const tomb = rec.id && tombstones.get(rec.id);
          if (tomb && (tomb.member === rec.member || tomb.fromHost)) {
            markDeleted(rec);
          }
        } else if (self) {
          const rec = register({
            id: null, kind: 'text', author, member: myId(),
            text: String(text == null ? '' : text), el
          });
          unlinkedSelf.push(rec);
          if (unlinkedSelf.length > 30) unlinkedSelf.shift();
        } else {
          register({
            id: null, kind: 'text', author, member: null,
            text: String(text == null ? '' : text), el
          });
        }
      }
      return out;
    };
  }

  /* ---------- Taguer les fichiers reçus / aperçus locaux ---------- */
  if (typeof addReceivedFile === 'function') {
    const _addReceivedFile = addReceivedFile;
    addReceivedFile = function (author, meta, blob) {
      const log = $id('chatLog');
      const before = log ? log.lastElementChild : null;
      const out = _addReceivedFile.apply(this, arguments);
      const el = log ? log.lastElementChild : null;
      if (el && el !== before) {
        const mine = author === (typeof myName !== 'undefined' ? myName : null);
        const rec = register({
          id: (meta && meta.id) || null, kind: 'file', author,
          member: (meta && meta.member) || (mine ? myId() : null),
          name: (meta && meta.name) || '', text: '', el
        });
        if (!meta || !meta.id) {
          unlinkedLocalFiles.push(rec);
          if (unlinkedLocalFiles.length > 30) unlinkedLocalFiles.shift();
        } else {
          const tomb = tombstones.get(rec.id);
          if (tomb && (tomb.member === rec.member || tomb.fromHost)) {
            markDeleted(rec);
          }
        }
      }
      return out;
    };
  }

  function linkSelfText(packet) {
    const idx = unlinkedSelf.findIndex(r => !r.deleted &&
      r.text === String(packet.value == null ? '' : packet.value));
    if (idx < 0) return;
    const rec = unlinkedSelf.splice(idx, 1)[0];
    registry.delete(rec.id);
    rec.id = packet.id;
    rec.localOnly = false;
    rec.member = packet.member || myId();
    registry.set(rec.id, rec);
    if (rec.el) rec.el.dataset.msgId = rec.id;
  }
  function linkLocalFile(meta) {
    const rec = unlinkedLocalFiles.find(r => !r.deleted && r.name === meta.name) ||
      unlinkedLocalFiles[0];
    if (!rec) return false;
    unlinkedLocalFiles.splice(unlinkedLocalFiles.indexOf(rec), 1);
    registry.delete(rec.id);
    rec.id = meta.id;
    rec.localOnly = false;
    rec.member = myId();
    registry.set(rec.id, rec);
    if (rec.el) rec.el.dataset.msgId = rec.id;
    return true;
  }

  /* ---------- Paquets sortants : récupérer les ids ---------- */
  if (typeof sendRoomPacketToAll === 'function') {
    const _sendAll = sendRoomPacketToAll;
    sendRoomPacketToAll = function (packet) {
      try {
        if (packet && packet.type === 'chat' && packet.id) linkSelfText(packet);
        if (packet && packet.type === 'file-meta' && packet.id) {
          packet.member = myId();
          outgoingMeta.set(packet.id, packet);
          linkLocalFile(packet);
        }
      } catch (_) {}
      return _sendAll.apply(this, arguments);
    };
  }

  /* ---------- Fichier sortant : ligne locale après envoi réussi ---------- */
  if (typeof sendFileBlob === 'function') {
    const _sendFileBlob = sendFileBlob;
    sendFileBlob = async function (blob, name, type, isFolderZip) {
      if (blob && blob.size > MAX_BYTES) {
        say(L('Fichier trop volumineux : 50 Mo maximum en envoi direct. ' +
              'Compresse-le ou partage un lien.',
              'File too large: 50 MB maximum for direct sending. ' +
              'Compress it or share a link.'));
        return false;
      }
      const knownBefore = new Set(outgoingMeta.keys());
      const out = await _sendFileBlob.apply(this, arguments);
      // Le meta envoyé pendant cet appel identifie le transfert.
      let meta = null;
      for (const [id, m] of outgoingMeta) {
        if (!knownBefore.has(id) && m.name === String(name).slice(0, 240)) meta = m;
      }
      if (meta) {
        const rec = registry.get(meta.id);
        const progressGone = typeof outgoingFiles === 'undefined' ||
          !outgoingFiles.has(meta.id);
        if (!rec && progressGone && typeof addReceivedFile === 'function') {
          // Pas d'aperçu local existant (doc, zip, dossier…) : on crée
          // la ligne fichier chez l'expéditeur, téléchargeable et
          // supprimable comme chez les destinataires.
          addReceivedFile(typeof myName !== 'undefined' ? myName : 'Moi',
            { ...meta }, blob);
        }
        outgoingMeta.delete(meta.id);
      }
      return out;
    };
  }

  /* ---------- Paquets entrants : suppression, tombstones, limite ---------- */
  function applyRemoteDelete(d, conn) {
    const id = String(d.id || '');
    if (!id || id.length > 120) return;
    const deleter = d.member ? String(d.member) : null;
    const fromHostPeer = !!(conn && typeof roomCode !== 'undefined' &&
      roomCode && conn.peer === 'pli-' + roomCode);
    const fromHost = fromHostPeer ||
      (deleter && deleter === hostMemberId());
    const rec = registry.get(id);
    if (rec) {
      if (rec.deleted) return;
      // Seul l'auteur du message, ou l'hôte en modération, peut le
      // supprimer chez les autres. Un tiers ne peut rien effacer.
      if (!fromHost && (!deleter || deleter !== rec.member)) return;
      markDeleted(rec);
      return;
    }
    // Suppression arrivée avant le message (reconnexion, ordre des
    // canaux) : on garde une pierre tombale, le message sera masqué
    // à son arrivée si l'auteur correspond ou si c'est l'hôte.
    tombstones.set(id, { member: deleter, fromHost });
    trimMap(tombstones, 500);
    // Transfert de fichier en cours supprimé : on jette la réception.
    try {
      if (typeof incomingFiles !== 'undefined' && incomingFiles.has(id)) {
        const r = incomingFiles.get(id);
        if (r && r.ui && r.ui.wrap) r.ui.wrap.remove();
        incomingFiles.delete(id);
      }
    } catch (_) {}
  }

  if (typeof handleRoomData === 'function') {
    const _handleRoomData = handleRoomData;
    handleRoomData = function (d, conn) {
      if (d && typeof d === 'object') {
        if (d.type === 'chat-delete') { applyRemoteDelete(d, conn); return; }
        if (d.type === 'chat' && d.id && tombstones.has(String(d.id))) {
          const tomb = tombstones.get(String(d.id));
          if (tomb.fromHost || (d.member && tomb.member === String(d.member))) {
            // Message déjà supprimé : on l'affiche comme supprimé,
            // sans son contenu, pour garder le fil cohérent.
            pendingIncoming = { id: String(d.id), member: d.member || null };
            const out = _handleRoomData(
              { ...d, value: L('Message supprimé', 'Message deleted') }, conn);
            pendingIncoming = null;
            return out;
          }
        }
        if (d.type === 'chat') {
          pendingIncoming = {
            id: d.id ? String(d.id) : null,
            member: d.member ? String(d.member) : null
          };
          try { return _handleRoomData.apply(this, arguments); }
          finally { pendingIncoming = null; }
        }
        if (d.type === 'file-meta') {
          if (d.id && tombstones.has(String(d.id))) return;
          if (Number.isFinite(d.size) && d.size > MAX_BYTES) {
            say(L('Transfert refusé : fichier de plus de 50 Mo.',
                  'Transfer refused: file larger than 50 MB.'));
            return;
          }
        }
        if (d.type === 'file-chunk' && d.id && tombstones.has(String(d.id))) {
          return;
        }
      }
      return _handleRoomData.apply(this, arguments);
    };
  }

  /* ---------- Aperçu avant envoi (collage, trombone, dossier, drop) ---------- */
  let pending = []; // [{file, label}]
  let pendingBar = null;

  function ensurePendingBar() {
    if (pendingBar && pendingBar.isConnected) return pendingBar;
    const panel = $id('chatPanel');
    const form = $id('chatForm');
    if (!panel || !form) return null;
    pendingBar = document.createElement('div');
    pendingBar.id = 'chatPending';
    pendingBar.className = 'chat-pending hidden';
    panel.insertBefore(pendingBar, form);
    return pendingBar;
  }

  function renderPending() {
    const bar = ensurePendingBar();
    if (!bar) return;
    bar.replaceChildren();
    if (!pending.length) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const total = pending.reduce((n, p) => n + (p.file.size || 0), 0);
    const list = document.createElement('div');
    list.className = 'chat-pending-list';
    pending.forEach((p, i) => {
      const item = document.createElement('div');
      item.className = 'chat-pending-item';
      if ((p.file.type || '').startsWith('image/')) {
        const img = document.createElement('img');
        img.className = 'chat-pending-thumb';
        img.alt = p.label;
        try { img.src = URL.createObjectURL(p.file); } catch (_) {}
        item.append(img);
      } else {
        const icon = document.createElement('span');
        icon.className = 'chat-pending-icon';
        icon.textContent = /\.zip$/i.test(p.label) ? '🗜' : '📄';
        item.append(icon);
      }
      const meta = document.createElement('span');
      meta.className = 'chat-pending-meta';
      meta.textContent = p.label + ' · ' + fmtBytes(p.file.size || 0);
      meta.title = p.label;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'chat-pending-remove';
      rm.textContent = '✕';
      rm.setAttribute('aria-label', L('Retirer', 'Remove') + ' ' + p.label);
      rm.onclick = () => { pending.splice(i, 1); renderPending(); };
      item.append(meta, rm);
      list.append(item);
    });
    const foot = document.createElement('div');
    foot.className = 'chat-pending-foot';
    const info = document.createElement('span');
    info.className = 'chat-pending-info';
    info.textContent = L('Total ', 'Total ') + fmtBytes(total) +
      L(' · 50 Mo max en direct', ' · 50 MB max direct');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn chat-pending-cancel';
    cancel.textContent = L('Annuler', 'Cancel');
    cancel.onclick = () => { pending = []; renderPending(); };
    const send = document.createElement('button');
    send.type = 'button';
    send.className = 'btn primary chat-pending-send';
    send.textContent = pending.length > 1
      ? L('Envoyer (' + pending.length + ')', 'Send (' + pending.length + ')')
      : L('Envoyer', 'Send');
    send.onclick = sendPending;
    foot.append(info, cancel, send);
    bar.append(list, foot);
  }

  function queueFiles(files, sourceLabel) {
    const list = [...files].filter(Boolean);
    if (!list.length) return false;
    if (typeof waitingForApproval !== 'undefined' && waitingForApproval) {
      say(L('En attente d’acceptation : envoi impossible pour le moment.',
            'Waiting for approval: cannot send yet.'));
      return false;
    }
    const folder = list.some(f => f.webkitRelativePath);
    let items;
    if (folder) {
      const root = (list[0].webkitRelativePath || 'dossier').split('/')[0];
      const total = list.reduce((n, f) => n + (f.size || 0), 0);
      items = [{
        file: { name: root + '.zip', size: total, type: 'application/zip' },
        label: root + L(' (dossier, ', ' (folder, ') + list.length +
          L(' fichiers)', ' files)'),
        folderFiles: list
      }];
    } else {
      items = list.map(f => ({ file: f, label: f.name || sourceLabel || 'fichier' }));
    }
    if (pending.length + items.length > MAX_FILES) {
      say(L('20 fichiers maximum à la fois.', 'Maximum 20 files at a time.'));
      return false;
    }
    const total = pending.reduce((n, p) => n + (p.file.size || 0), 0) +
      items.reduce((n, p) => n + (p.file.size || 0), 0);
    if (total > MAX_BYTES) {
      say(L('Trop volumineux : 50 Mo maximum par envoi direct (' +
            fmtBytes(total) + '). Compresse ou partage un lien.',
            'Too large: 50 MB maximum per direct send (' +
            fmtBytes(total) + '). Compress or share a link.'));
      return false;
    }
    pending.push(...items);
    renderPending();
    const panel = $id('chatPanel');
    if (panel && !panel.classList.contains('open') &&
        typeof toggleChat === 'function') toggleChat();
    return true;
  }

  async function compressImage(file) {
    if (!file.type || !file.type.startsWith('image/') ||
        file.type === 'image/gif' || file.size < 1500000) return file;
    try {
      const bmp = await createImageBitmap(file);
      if (Math.max(bmp.width, bmp.height) <= 1600) {
        if (bmp.close) bmp.close();
        return file;
      }
      const scale = 1600 / Math.max(bmp.width, bmp.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      if (bmp.close) bmp.close();
      const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.82));
      if (blob && blob.size < file.size) {
        return new File([blob],
          (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg',
          { type: 'image/jpeg' });
      }
    } catch (_) {}
    return file;
  }

  const _filesSelected = typeof filesSelected === 'function' ? filesSelected : null;
  async function sendPending() {
    if (!pending.length || !_filesSelected) return;
    const items = pending;
    pending = [];
    renderPending();
    // Envoi groupé : un seul passage dans les garde-fous existants
    // (débit, un transfert à la fois), dossier traité à part en ZIP.
    const plain = [];
    for (const item of items) {
      if (item.folderFiles) await _filesSelected(item.folderFiles);
      else plain.push(await compressImage(item.file));
    }
    if (plain.length) await _filesSelected(plain);
  }

  // Trombone, dossier et glisser-déposer passent par filesSelected :
  // on intercepte pour montrer l'aperçu avant l'envoi réel.
  if (_filesSelected) {
    filesSelected = function (list) { queueFiles(list); };
  }

  // Bouton photo 🖼 : même aperçu avant envoi que le reste.
  function retargetPhotoButton() {
    const btn = $id('attachPhoto');
    const input = $id('chatPhotos');
    if (!btn || !input || btn.dataset.richBound) return;
    btn.dataset.richBound = '1';
    const clone = btn.cloneNode(true);
    clone.dataset.richBound = '1';
    btn.replaceWith(clone);
    clone.onclick = () => input.click();
    const fresh = input.cloneNode(true);
    input.replaceWith(fresh);
    fresh.addEventListener('change', () => {
      queueFiles(fresh.files);
      fresh.value = '';
    });
  }

  /* ---------- Coller : texte, image, capture, doc, zip… ---------- */
  function pastedName(file) {
    const name = file.name || '';
    if (name && !/^image\.(png|jpe?g|webp|gif)$/i.test(name)) return file;
    const ext = (file.type || 'image/png').split('/')[1] || 'png';
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    try {
      return new File([file], 'capture-' + stamp + '.' + ext,
        { type: file.type || 'image/png' });
    } catch (_) { return file; }
  }
  function onPaste(e) {
    const panel = $id('chatPanel');
    const input = $id('chatInput');
    const inChat = panel && panel.contains(e.target);
    const chatOpen = panel && panel.classList.contains('open');
    const call = $id('call');
    const inCall = call && call.classList.contains('active');
    const otherField = e.target && e.target !== input &&
      (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (otherField) return; // ne jamais voler un collage à un autre champ
    if (!inChat && !chatOpen && !inCall) return;
    const dt = e.clipboardData;
    if (!dt) return;
    const files = [];
    if (dt.files && dt.files.length) files.push(...dt.files);
    if (!files.length && dt.items) {
      for (const item of dt.items) {
        if (item.kind === 'file') {
          const f = item.getAsFile && item.getAsFile();
          if (f) files.push(f);
        }
      }
    }
    if (files.length) {
      e.preventDefault();
      queueFiles(files.map(pastedName),
        L('capture collée', 'pasted capture'));
      return;
    }
    // Texte seul : collage normal dans le champ. Si le focus est
    // ailleurs dans le chat ouvert, on met le texte dans le champ.
    if (!inChat && !chatOpen) return;
    const text = dt.getData ? dt.getData('text/plain') : '';
    if (text && input && e.target !== input) {
      e.preventDefault();
      input.value = (input.value + text).slice(0, 1000);
      input.focus();
    }
  }
  document.addEventListener('paste', onPaste);

  /* ---------- Glisser-déposer sur tout l'appel ---------- */
  document.addEventListener('dragover', e => {
    if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) {
      e.preventDefault();
    }
  });
  document.addEventListener('drop', e => {
    const panel = $id('chatPanel');
    if (panel && panel.contains(e.target)) return; // géré par call-ui.js
    if (!e.dataTransfer || !e.dataTransfer.files ||
        !e.dataTransfer.files.length) return;
    const call = $id('call');
    if (!call || !call.classList.contains('active')) return;
    e.preventDefault();
    queueFiles(e.dataTransfer.files);
  });

  /* ---------- Aide visible + titres honnêtes ---------- */
  function installHints() {
    retargetPhotoButton();
    const panel = $id('chatPanel');
    const form = $id('chatForm');
    if (panel && form && !$id('chatHint')) {
      const hint = document.createElement('div');
      hint.id = 'chatHint';
      hint.className = 'chat-hint';
      hint.textContent = L(
        'Colle une capture ou un fichier (Ctrl+V), ou 📎 · 50 Mo max en direct',
        'Paste a capture or a file (Ctrl+V), or 📎 · 50 MB max direct');
      panel.insertBefore(hint, form);
    }
    const attach = $id('attachFiles');
    if (attach) {
      attach.title = L('Joindre doc, zip, image… (50 Mo max, aperçu avant envoi)',
                       'Attach doc, zip, image… (50 MB max, preview before sending)');
    }
    const folder = $id('attachFolder');
    if (folder) {
      folder.title = L('Envoyer un dossier en ZIP (50 Mo max, aperçu avant envoi)',
                       'Send a folder as ZIP (50 MB max, preview before sending)');
    }
    const input = $id('chatInput');
    if (input) {
      input.placeholder = L('Écrire, ou coller une capture…',
                            'Write, or paste a capture…');
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installHints);
  } else {
    installHints();
  }
  // Le bouton photo est installé par stability.js, parfois après nous.
  setTimeout(installHints, 0);
  setTimeout(installHints, 800);

  // Exposé pour les tests locaux (aucun secret).
  window.__pliChatRich = {
    registry, tombstones, queueFiles, deleteMessage, copyText,
    getPending: () => pending.slice(),
    sendPending, MAX_BYTES, MAX_FILES
  };
})();
