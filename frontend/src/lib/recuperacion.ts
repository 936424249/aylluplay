// =====================================================================
//  Recuperación guiada ante FALLO DEL SERVIDOR (500 / 503) — Actividad 24
//  Si al cargar una pantalla la API falla, en lugar de dejar la pantalla
//  vacía o con "esqueletos" eternos, se muestra un panel que explica qué
//  pasó y ofrece: Reintentar · Volver al inicio · Ver detalles técnicos.
//  Lo escrito en formularios no se pierde (lib/conexion.ts guarda borradores).
// =====================================================================
import { t } from './i18n';
import { icon } from './icons';
import { esc, hora } from './ui';
import { feedback } from './feedback';

let mostrado = false;

function textos(status: number) {
  if (status === 0) return {
    titulo: 'No pudimos comunicarnos con AylluPlay',
    texto: 'Puede ser tu conexión a internet o que el servicio esté reiniciándose. Tus datos no se perdieron.',
    icono: 'wifiOff',
  };
  if (status === 503) return {
    titulo: 'El sistema está en pausa por un momento',
    texto: 'No pudimos leer los datos en este momento. Nada se perdió: vuelve a intentarlo en unos minutos.',
    icono: 'server',
  };
  return {
    titulo: 'Algo falló de nuestro lado',
    texto: 'No es tu culpa. Esta pantalla no pudo cargar su información; puedes reintentar o seguir en otra sección.',
    icono: 'server',
  };
}

export function mostrarRecuperacion(d: { status: number; ruta: string; metodo: string; mensaje: string }) {
  if (d.status === 0 && !navigator.onLine) return; // de eso se encarga la banda "sin conexión"
  if (mostrado) return;
  const main = document.getElementById('contenido');
  if (!main) return;
  mostrado = true;
  const x = textos(d.status);
  const p = document.createElement('section');
  p.id = 'panel-recuperacion';
  p.className = 'card panel-entra mb-6 border-rose-200 p-5 sm:p-6 dark:border-rose-500/30';
  p.setAttribute('role', 'alert');
  const ahora = new Date();
  const hh = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  p.innerHTML = `
    <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
      <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">${icon(x.icono, 'w-7 h-7')}</span>
      <div class="min-w-0 flex-1">
        <p class="text-xs font-bold tracking-wide text-rose-600 uppercase dark:text-rose-300">${d.status ? `${t('Error')} ${d.status}` : t('Sin respuesta')}</p>
        <h2 class="mt-0.5 text-xl font-extrabold text-navy-900 dark:text-white">${t(x.titulo)}</h2>
        <p class="mt-1 text-slate-600 dark:text-slate-300">${t(x.texto)}</p>
        <div class="mt-4 flex flex-wrap gap-2">
          <button type="button" class="btn-primary" data-rc="reintentar">${icon('refresh', 'w-4 h-4')}${t('Reintentar')}</button>
          <a href="/" class="btn-outline">${icon('home', 'w-4 h-4')}${t('Volver al inicio')}</a>
          <a href="/500?desde=${encodeURIComponent(location.pathname + location.search)}&codigo=${d.status}" class="btn-ghost">${icon('help', 'w-4 h-4')}${t('Más opciones de ayuda')}</a>
        </div>
        <details class="mt-4 text-sm text-slate-500 dark:text-slate-400">
          <summary class="cursor-pointer font-semibold">${t('Detalles técnicos (para soporte)')}</summary>
          <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1" data-no-traducir>
            <dt>${t('Código')}</dt><dd>${d.status || '—'}</dd>
            <dt>${t('Petición')}</dt><dd class="break-all">${esc(d.metodo)} /api${esc(d.ruta)}</dd>
            <dt>${t('Hora')}</dt><dd>${hora(hh)}</dd>
          </dl>
        </details>
      </div>
    </div>`;
  main.prepend(p);
  p.querySelector('[data-rc="reintentar"]')!.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    b.disabled = true;
    b.innerHTML = `${icon('refresh', 'w-4 h-4 animate-spin')}${t('Reintentando…')}`;
    setTimeout(() => location.reload(), 350);
  });
  // los "esqueletos" de carga que quedaron se marcan como detenidos (no prometen algo que no llegará)
  document.querySelectorAll('.skeleton').forEach((s) => s.classList.remove('animate-pulse', 'skeleton'));
  feedback.error();
}

export function iniciarRecuperacion() {
  window.addEventListener('api-fallo', (e) => {
    const d = (e as CustomEvent).detail;
    // solo las lecturas que arman la pantalla; un "Guardar" fallido ya muestra su aviso
    if (d.metodo === 'GET' && (d.status === 0 || d.status >= 500)) mostrarRecuperacion(d);
  });
}
