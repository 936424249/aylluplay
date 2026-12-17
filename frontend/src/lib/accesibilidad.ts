// =====================================================================
//  Modo Alto Contraste Externo (Actividad 18 – Diseño inclusivo)
//  - Se guarda en el navegador (ap_alto_contraste)
//  - Atajo de teclado: Alt + C (usuarios que operan solo con teclado)
// =====================================================================
import { aplicarTema } from './tema';
import { t } from './i18n';

const K = 'ap_alto_contraste';

export function altoContraste(): boolean {
  try { return localStorage.getItem(K) === '1'; } catch { return false; }
}

export function aplicarAltoContraste(activo = altoContraste()) {
  document.documentElement.classList.toggle('alto-contraste', activo);
  // el alto contraste siempre usa fondo blanco: se desactiva el tema oscuro mientras esté activo
  aplicarTema();
  document.querySelectorAll<HTMLButtonElement>('[data-alto-contraste]').forEach((b) => {
    b.setAttribute('aria-pressed', String(activo));
    // [Evaluación heurística H1] Antes se pintaba con fondo negro y el texto quedaba negro (ilegible).
    // Ahora el estado activo se marca con la clase .ac-activo, que en alto contraste usa fondo negro y texto blanco.
    b.classList.toggle('ac-activo', activo);
    const txt = b.querySelector('[data-i18n]');
    if (txt) txt.textContent = t(activo ? 'Alto contraste: activado' : 'Alto contraste');
  });
  const aviso = document.getElementById('aviso-contraste');
  if (aviso) aviso.textContent = activo ? 'Alto contraste activado' : 'Alto contraste desactivado';
}

export function alternarAltoContraste() {
  const nuevo = !altoContraste();
  try { localStorage.setItem(K, nuevo ? '1' : '0'); } catch {}
  aplicarAltoContraste(nuevo);
}

/** Activa los botones [data-alto-contraste] y el atajo Alt + C */
export function iniciarAltoContraste() {
  document.querySelectorAll('[data-alto-contraste]').forEach((b) => b.addEventListener('click', alternarAltoContraste));
  document.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && e.key.toLowerCase() === 'c') { e.preventDefault(); alternarAltoContraste(); }
  });
  // región oculta que anuncia el cambio a los lectores de pantalla
  if (!document.getElementById('aviso-contraste')) {
    const a = document.createElement('p');
    a.id = 'aviso-contraste';
    a.className = 'sr-only';
    a.setAttribute('aria-live', 'polite');
    document.body.append(a);
  }
  aplicarAltoContraste();
}
