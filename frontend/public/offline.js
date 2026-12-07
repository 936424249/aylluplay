(() => {
  const KEY = 'ap_pwa_catalogo_v1';
  const words = {
    es: ['Sin conexión', 'Consulta de eventos sin conexión', 'Puedes consultar la copia de eventos públicos que guardaste. Para registrar o editar información, vuelve al sistema cuando se restablezca la conexión.', 'Volver al sistema', 'Borrar copia local', 'Eventos guardados', 'No hay eventos guardados para esta sesión. Guárdalos desde Eventos cuando tengas conexión.', 'Copia guardada:', 'Lugar:', 'Fechas:', 'Conexión disponible. Puedes volver al sistema.', 'Los nombres se muestran en su idioma original.'],
    en: ['Offline', 'Offline event catalog', 'Browse your saved public events. To register or edit information, return to the system when the connection is restored.', 'Return to the system', 'Delete local copy', 'Saved events', 'No events saved for this session. Save them from Events while online.', 'Saved copy:', 'Location:', 'Dates:', 'Connection available. You can return to the system.', 'Event names are shown in their original language.'],
    qu: ['Mana internetwan / Sin conexión', 'Raymikuna — consulta sin conexión', 'Waqaychasqa raymikunata qaway. Para registrar o editar, vuelve al sistema cuando haya conexión.', 'Qallariyman kutiy', 'Borrar copia local', 'Waqaychasqa raymikuna', 'No hay eventos guardados para esta sesión. Guárdalos desde Raymikuna.', 'Copia guardada:', 'Maypi:', 'Punchawkuna:', 'Conexión disponible. Qallariyman kutiy.', 'Los nombres se muestran en su idioma original.']
  };
  const get = id => document.getElementById(id);
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const lang = read('ap_idioma') || 'es'; const w = words[lang] || words.es;
  document.documentElement.lang = words[lang] ? lang : 'es';
  const theme = read('ap_tema');
  document.documentElement.classList.toggle('dark', theme === 'oscuro' || ((!theme || theme === 'sistema') && matchMedia('(prefers-color-scheme: dark)').matches));
  document.documentElement.classList.toggle('high', read('ap_alto_contraste') === '1');
  ['connection','heading','intro','retry','clear','saved-heading'].forEach((id,i) => { get(id).textContent = w[i]; });
  function connection() { get('connection').textContent = navigator.onLine ? w[10] : w[0]; }
  function render() {
    let data, user;
    try { data = JSON.parse(read(KEY)); user = JSON.parse(read('ap_usuario')); } catch {}
    const list = get('events'); list.replaceChildren();
    const valid = read('ap_token') && user?.id != null && data?.owner === String(user.id) && Array.isArray(data.items) && data.items.length && Number.isFinite(data.savedAt) && Date.now() - data.savedAt < 7 * 86400000;
    if (!valid) { get('meta').textContent = w[6]; return; }
    get('meta').textContent = `${w[7]} ${new Date(data.savedAt).toLocaleString()} · ${data.items.length} · ${w[11]}`;
    for (const item of data.items) {
      const card = document.createElement('article');
      const title = document.createElement('h3'); title.textContent = item.nombre; card.append(title);
      for (const str of [`${w[8]} ${item.lugar}`, `${w[9]} ${item.inicio} – ${item.fin}`]) { const p = document.createElement('p'); p.textContent = str; card.append(p); }
      list.append(card);
    }
  }
  // Si se abrió como sustituto de otra ruta, el enlace vuelve a Inicio, no repite una escritura.
  get('clear').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch {} render(); });
  addEventListener('online', connection); addEventListener('offline', connection);
  addEventListener('storage', render); connection(); render();
})();
