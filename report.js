(function () {
  'use strict';
  const form = document.getElementById('reportForm');
  if (!form) return;
  // Placeholder à remplacer par l'adresse de contact réellement surveillée.
  const recipient = 'contact@example.com';
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const description = String(data.get('body') || '').trim();
    const subject = String(data.get('subject') || 'Signalement Pli Call').trim();
    const body = [description, '', name ? `Nom : ${name}` : '', email ? `E-mail : ${email}` : ''].filter(Boolean).join('\n');
    document.getElementById('formNote').textContent = 'Votre logiciel de messagerie va s’ouvrir. Vérifiez puis envoyez le message pour transmettre le signalement.';
    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
})();
