// Se carga en los tres layouts; no afecta el arranque de Astro.
(() => {
  let prompt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const labels = {
    es: ['Instalar AylluPlay', 'Ya está instalada o abierta como aplicación.', 'Lista para uso sin conexión limitado.', 'Abre el menú de Chrome y busca Instalar aplicación, si está disponible.', 'No se pudo activar el modo sin conexión.'],
    en: ['Install AylluPlay', 'Already installed or opened as an app.', 'Ready for limited offline use.', 'Open the Chrome menu and look for Install app, if available.', 'Could not enable offline mode.'],
    qu: ['AylluPlay churay', 'Aplicación instalada / abierta.', 'Mana internetwan: wakichisqa (uso limitado).', 'Chrome menú: Instalar aplicación.', 'Mana atikurqachu.']
  };
  const lang = () => labels[localStorage.getItem('ap_idioma')] || labels.es;
  const button = () => document.getElementById('pwa-install');
  const status = (s) => { const node = document.getElementById('pwa-status'); if (node) node.textContent = s; };
  function update() {
    const b = button();
    if (b) { b.textContent = lang()[0]; b.disabled = standalone(); }
    if (standalone()) status(lang()[1]);
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; update(); });
  addEventListener('appinstalled', () => { prompt = null; if(button()) button().disabled = true; status(lang()[1]); });
  button()?.addEventListener('click', async () => {
    if (!prompt) { status(lang()[3]); return; }
    const current = prompt; prompt = null;
    try { await current.prompt(); const choice = await current.userChoice; if (choice.outcome === 'accepted') status(lang()[1]); else status(lang()[3]); }
    catch { status(lang()[3]); }
  });
  update();
  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => { if (!standalone()) status(lang()[2]); })
      .catch(err => { console.warn('AylluPlay PWA:', err); status(lang()[4]); });
  } else status(lang()[4]);
})();
