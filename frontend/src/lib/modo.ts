// =====================================================================
//  Modo fácil
//  Pensado para vecinos con poca experiencia usando páginas web:
//  - letra y botones más grandes
//  - menú reducido a lo esencial (Inicio, Eventos, Participantes, Reclamos, Configuración)
//  - se ocultan buscadores avanzados, filtros, exportaciones y gráficos (todo lo marcado con .avanzado)
//  Por defecto está ACTIVO para usuarios y desactivado para el administrador.
//  Se guarda en el navegador (ap_modo = 'facil' | 'completo').
//  El script en <head> (ThemeHead.astro) aplica la clase antes de pintar para evitar parpadeos.
// =====================================================================
import { t } from './i18n';
import { toast } from './ui';

const K = 'ap_modo';

export function modoFacil(): boolean {
  return document.documentElement.classList.contains('modo-facil');
}

function pintarBotones() {
  const activo = modoFacil();
  // [Evaluación heurística H4] Solo el interruptor de la barra superior anuncia estado (presionado / no presionado).
  // El enlace «Activa el modo completo» del menú es una acción simple: antes se anunciaba como «presionado».
  document.querySelectorAll<HTMLButtonElement>('[data-modo-facil]').forEach((b) => {
    if (b.hasAttribute('data-modo-boton')) b.setAttribute('aria-pressed', String(activo));
    const txt = b.querySelector('[data-modo-txt]');
    if (txt) txt.textContent = activo ? t('Modo fácil') : t('Modo completo');
    b.title = activo ? t('Ver todas las opciones (modo completo)') : t('Ver solo lo esencial (modo fácil)');
  });
}

export function alternarModoFacil() {
  const nuevo = !modoFacil();
  try { localStorage.setItem(K, nuevo ? 'facil' : 'completo'); } catch {}
  document.documentElement.classList.toggle('modo-facil', nuevo);
  pintarBotones();
  toast(nuevo ? t('Modo fácil activado: solo verás lo esencial, con letra más grande') : t('Modo completo activado: ahora ves todas las opciones'), 'info');
}

export function iniciarModoFacil() {
  document.querySelectorAll('[data-modo-facil]').forEach((b) => b.addEventListener('click', alternarModoFacil));
  pintarBotones();
}
