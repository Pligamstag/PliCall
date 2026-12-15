(function () {
  'use strict';
  const triggers = Array.from(document.querySelectorAll('[data-support-trigger]'));
  function closeMenus(returnFocus) {
    triggers.forEach((trigger) => {
      const menu = document.getElementById(trigger.getAttribute('aria-controls'));
      if (!menu || menu.hidden) return;
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (returnFocus) trigger.focus();
    });
  }
  triggers.forEach((trigger) => {
    const menu = document.getElementById(trigger.getAttribute('aria-controls'));
    if (!menu) return;
    trigger.addEventListener('click', () => {
      const willOpen = menu.hidden;
      closeMenus(false);
      menu.hidden = !willOpen;
      trigger.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        const firstLink = menu.querySelector('a');
        if (firstLink) firstLink.focus();
      }
    });
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenus(true);
      }
    });
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.support-wrap')) closeMenus(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenus(true);
  });
})();
