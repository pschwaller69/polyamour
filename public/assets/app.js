// Service worker (application installable) + petits comportements de formulaire.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');

let promptInstall = null;
window.addEventListener('beforeinstallprompt', ev => {
  ev.preventDefault();
  promptInstall = ev;
  const b = document.getElementById('install');
  if (b) b.hidden = false;
});

document.addEventListener('DOMContentLoaded', () => {
  const b = document.getElementById('install');
  b?.addEventListener('click', async () => { if (!promptInstall) return; promptInstall.prompt(); await promptInstall.userChoice; promptInstall = null; b.hidden = true; });

  // Compteur de caractères sur les champs à minimum
  document.querySelectorAll('textarea[data-count]').forEach(t => {
    const min = +t.dataset.count, c = document.createElement('div');
    c.className = 'counter'; t.after(c);
    const up = () => { const n = t.value.trim().length; c.textContent = n + ' / ' + min + ' caractères minimum'; c.style.color = n >= min ? 'var(--ok)' : ''; };
    t.addEventListener('input', up); up();
  });

  // Champs « en relation » visibles seulement si besoin
  const rel = document.querySelector('.if-relation');
  if (rel) {
    const up = () => { rel.hidden = document.querySelector('input[name=situation]:checked')?.value !== 'en_relation'; };
    document.querySelectorAll('input[name=situation]').forEach(r => r.addEventListener('change', up)); up();
  }

  // Confirmation avant action destructive
  document.querySelectorAll('form[data-confirm]').forEach(f => f.addEventListener('submit', ev => { if (!confirm(f.dataset.confirm)) ev.preventDefault(); }));
});
