// Se carga en los tres layouts; no afecta el arranque de Astro.
(() => {
  let prompt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const labels = {
    es: ['Instalar AylluPlay', 'Ya está instalada o abierta como aplicación.', 'Lista para uso sin conexión limitado.', 'Abre el menú de Chrome y busca Instalar aplicación, si está disponible.', 'No se pudo activar el modo sin conexión.', 'En iPhone: toca Compartir y luego «Agregar a pantalla de inicio».'],
    en: ['Install AylluPlay', 'Already installed or opened as an app.', 'Ready for limited offline use.', 'Open the Chrome menu and look for Install app, if available.', 'Could not enable offline mode.', 'On iPhone: tap Share, then «Add to Home Screen».'],
    qu: ['AylluPlay churay', 'Aplicación instalada / abierta.', 'Mana internetwan: wakichisqa (uso limitado).', 'Chrome menú: Instalar aplicación.', 'Mana atikurqachu.', 'iPhonepi: Compartir ñitiy, chaymanta «Agregar a pantalla de inicio».']
  };
  const lang = () => labels[localStorage.getItem('ap_idioma')] || labels.es;
  const button = () => document.getElementById('pwa-install');
  const status = (s) => { const node = document.getElementById('pwa-status'); if (node) node.textContent = s; };
  // Caja de instalación de la pantalla de entrada (login/registro): visible solo cuando se puede instalar
  const caja = () => document.getElementById('pwa-instalar-caja');
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  function update() {
    const b = button();
    if (b) { const t = b.querySelector('span') || b; t.textContent = lang()[0]; b.disabled = standalone(); }
    if (standalone()) status(lang()[1]);
    const c = caja();
    if (c) {
      const mostrar = !standalone() && (prompt !== null || esIOS);
      c.classList.toggle('hidden', !mostrar);
      if (esIOS && !prompt && b) { b.hidden = true; status(lang()[5]); }
    }
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; update(); });
  addEventListener('appinstalled', () => { prompt = null; if(button()) button().disabled = true; status(lang()[1]); setTimeout(() => caja()?.classList.add('hidden'), 4000); });
  button()?.addEventListener('click', async () => {
    if (!prompt) { status(lang()[3]); return; }
    const current = prompt; prompt = null;
    try { await current.prompt(); const choice = await current.userChoice; if (choice.outcome === 'accepted') status(lang()[1]); else status(lang()[3]); }
    catch { status(lang()[3]); }
  });
  update();
  // Control de actualizaciones: si hay una versión nueva del Service Worker, se avisa y la persona decide cuándo aplicarla
  const textosAct = {
    es: ['Hay una versión nueva de AylluPlay.', 'Actualizar', 'Más tarde'],
    en: ['A new version of AylluPlay is available.', 'Update', 'Later'],
    qu: ['AylluPlay musuq versión kachkan.', 'Musuqchay', 'Qhipaman'],
  };
  function avisarVersion(reg) {
    if (!reg.waiting || !navigator.serviceWorker.controller || document.getElementById('pwa-actualizar')) return;
    const w = textosAct[localStorage.getItem('ap_idioma')] || textosAct.es;
    const caja = document.createElement('div');
    caja.id = 'pwa-actualizar';
    caja.setAttribute('role', 'status');
    caja.className = 'card no-print';
    caja.style.cssText = 'position:fixed;left:1rem;right:1rem;bottom:1rem;z-index:60;max-width:28rem;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;padding:1rem';
    const p = document.createElement('p'); p.textContent = w[0]; p.style.cssText = 'flex:1;font-weight:600;font-size:.875rem';
    const si = document.createElement('button'); si.type = 'button'; si.className = 'btn-primary btn-sm'; si.textContent = w[1];
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn-outline btn-sm'; no.textContent = w[2];
    si.addEventListener('click', () => { si.disabled = true; pidioActualizar = true; reg.waiting && reg.waiting.postMessage('SKIP_WAITING'); });
    no.addEventListener('click', () => caja.remove());
    caja.append(p, si, no); document.body.append(caja); si.focus();
  }
  // Solo se recarga cuando la persona eligió «Actualizar»; la primera instalación no interrumpe lo que está haciendo
  let pidioActualizar = false, recargando = false;
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => { if (pidioActualizar && !recargando) { recargando = true; location.reload(); } });

  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        avisarVersion(reg);
        reg.addEventListener('updatefound', () => {
          const nuevo = reg.installing;
          nuevo && nuevo.addEventListener('statechange', () => { if (nuevo.state === 'installed') avisarVersion(reg); });
        });
        setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);   // busca versiones nuevas cada hora
        return navigator.serviceWorker.ready;
      })
      .then(() => { if (!standalone()) status(lang()[2]); })
      .catch(err => { console.warn('AylluPlay PWA:', err); status(lang()[4]); });
  } else status(lang()[4]);
})();
