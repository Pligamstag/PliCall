// Pli Call — chat : « Pseudo : message », liens cliquables, pastille « non lu »
// + fermeture du menu « Plus » quand on clique à côté (chargé APRÈS extras.js et adapt.js)

function linkify(raw) {
  const re = /https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/gi;
  let out = '', last = 0, m;
  while ((m = re.exec(raw))) {
    let url = m[0], tail = '';
    const t = url.match(/[.,;:!?)\]]+$/);                 // la ponctuation finale ne fait pas partie du lien
    if (t) { tail = t[0]; url = url.slice(0, -tail.length); }
    const href = /^www\./i.test(url) ? 'https://' + url : url;
    out += escapeHtml(raw.slice(last, m.index)) +
      '<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer nofollow">' + escapeHtml(url) + '</a>' +
      escapeHtml(tail);
    last = m.index + m[0].length;
  }
  return out + escapeHtml(raw.slice(last));
}

const chatBtn = () => document.querySelector('#bar button[onclick="toggleChat()"]');

addChatMsg = function (author, text, self = false) {
  const div = document.createElement('div');
  div.className = 'msg' + (self ? ' self' : '');
  div.innerHTML = '<b>' + escapeHtml(author) + ' :</b> ' + linkify(String(text));
  $('chatLog').appendChild(div);
  $('chatLog').scrollTop = $('chatLog').scrollHeight;
  if (!self && !$('chatPanel').classList.contains('open')) chatBtn().classList.add('unread');
};

const _toggleChat2 = toggleChat;
toggleChat = function () {
  _toggleChat2();
  if ($('chatPanel').classList.contains('open')) chatBtn().classList.remove('unread');
};

// Un clic en dehors ferme le menu « Plus » et le panneau de réactions
document.addEventListener('click', e => {
  if (e.target.closest('#menu, #emojiPanel, #bar button[title="Plus"]')) return;
  $('menu').classList.remove('show');
  $('emojiPanel').classList.remove('show');
});
