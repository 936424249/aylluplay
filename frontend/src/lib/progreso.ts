// =====================================================================
//  Sincronía UI – API – SO (Actividad 25)
//  Problema detectado en el Service Blueprint: mientras la API y la base
//  de datos trabajan, la pantalla no decía nada y la persona volvía a
//  hacer clic. Ahora:
//   1. Barra de progreso fina arriba mientras haya peticiones en curso
//      (solo si tardan más de 150 ms, para no parpadear).
//   2. Si una carga pasa de 5 s, un aviso explica que sigue trabajando.
//   3. aria-busy en el contenido para lectores de pantalla.
// =====================================================================
import { t } from './i18n';
import { icon } from './icons';

const activas = new Map<string, number>();
let tmMostrar = 0;
let tmLento = 0;

function barra() {
  let b = document.getElementById('barra-progreso');
  if (!b) {
    b = document.createElement('div');
    b.id = 'barra-progreso';
    b.setAttribute('aria-hidden', 'true');
    document.body.append(b);
  }
  return b;
}

function avisoLento(mostrar: boolean) {
  let a = document.getElementById('aviso-lento');
  if (!mostrar) { a?.remove(); return; }
  if (a) return;
  a = document.createElement('div');
  a.id = 'aviso-lento';
  a.setAttribute('role', 'status');
  a.className = 'panel-entra fixed bottom-4 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy-900 px-4 py-2 text-sm font-semibold text-white shadow-xl dark:bg-white dark:text-navy-900';
  a.innerHTML = `${icon('timer', 'w-4 h-4')}<span>${t('Esto está tardando más de lo normal. Seguimos trabajando, no cierres la ventana.')}</span>`;
  document.body.append(a);
}

function actualizar() {
  const main = document.getElementById('contenido');
  if (activas.size) {
    main?.setAttribute('aria-busy', 'true');
    if (!tmMostrar) tmMostrar = window.setTimeout(() => { const b = barra(); b.classList.remove('fin'); void b.offsetWidth; b.classList.add('activa'); }, 150);
    if (!tmLento) tmLento = window.setTimeout(() => avisoLento(true), 5000);
  } else {
    main?.removeAttribute('aria-busy');
    clearTimeout(tmMostrar); clearTimeout(tmLento); tmMostrar = 0; tmLento = 0;
    const b = document.getElementById('barra-progreso');
    if (b?.classList.contains('activa')) { b.classList.remove('activa'); b.classList.add('fin'); }
    avisoLento(false);
  }
}

export function iniciarProgreso() {
  window.addEventListener('api-inicio', (e) => { activas.set((e as CustomEvent).detail.id, Date.now()); actualizar(); });
  window.addEventListener('api-fin', (e) => { activas.delete((e as CustomEvent).detail.id); actualizar(); });
}
