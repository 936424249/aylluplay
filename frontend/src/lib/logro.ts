// =====================================================================
//  Tarjeta de logro (Norman · nivel Conductual y Reflexivo — Actividad 19)
//  Al cerrar una tarea importante la persona ve: qué se hizo, en qué
//  estado quedó, qué sigue y a dónde ir. Transmite orden y respaldo.
// =====================================================================
import { icon } from './icons';
import { esc } from './ui';
import { t } from './i18n';
import { feedback } from './feedback';

type Paso = { texto: string; estado: 'hecho' | 'actual' | 'futuro' };
type Accion = { texto: string; href?: string; primario?: boolean; alPulsar?: () => void };

export function mostrarLogro(o: { titulo: string; detalle: string; codigo?: string; pasos?: Paso[]; siguiente?: string; acciones?: Accion[] }) {
  const d = document.createElement('dialog');
  d.className = 'modal !w-[min(480px,calc(100vw-2rem))]';
  d.setAttribute('aria-labelledby', 'logro-titulo');
  const paso = (p: Paso) => {
    const c = p.estado === 'hecho' ? 'border-emerald-500 bg-emerald-500 text-white' : p.estado === 'actual' ? 'border-amber-500 bg-amber-50 text-amber-600 dark:bg-amber-500/10' : 'border-slate-300 text-slate-400 dark:border-white/20';
    const ic = p.estado === 'hecho' ? 'check' : p.estado === 'actual' ? 'clock' : 'checkCircle';
    return `<li class="flex flex-1 flex-col items-center gap-1.5 text-center text-xs font-semibold ${p.estado === 'futuro' ? 'text-slate-400' : p.estado === 'actual' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}">
      <span class="flex h-9 w-9 items-center justify-center rounded-full border-2 ${c}">${icon(ic, 'w-4 h-4')}</span>${esc(t(p.texto))}</li>`;
  };
  d.innerHTML = `
    <div class="modal-body text-center">
      <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">${icon('checkCircle', 'w-9 h-9')}</span>
      <h3 id="logro-titulo" class="mt-3 text-xl font-extrabold text-navy-900 dark:text-white">${esc(t(o.titulo))}</h3>
      <p class="mt-1 text-slate-600 dark:text-slate-300">${esc(t(o.detalle))}</p>
      ${o.codigo ? `<p class="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-sm font-bold text-navy-800 dark:bg-white/10 dark:text-white" data-no-traducir>${esc(o.codigo)}</p>` : ''}
      ${o.pasos ? `<ol class="mt-5 flex items-start justify-between gap-2" aria-label="${t('Estado')}">${o.pasos.map(paso).join('')}</ol>` : ''}
      ${o.siguiente ? `<p class="mt-5 rounded-xl bg-blue-50 px-4 py-3 text-left text-sm text-blue-900 dark:bg-blue-500/10 dark:text-blue-100">${icon('info', 'inline w-4 h-4 -mt-0.5 mr-1')}${esc(t(o.siguiente))}</p>` : ''}
    </div>
    <div class="modal-foot !justify-center">${(o.acciones ?? [{ texto: 'Entendido', primario: true }])
      .map((a, i) => a.href ? `<a href="${a.href}" class="${a.primario ? 'btn-primary' : 'btn-outline'}" data-i="${i}">${esc(t(a.texto))}</a>` : `<button type="button" class="${a.primario ? 'btn-primary' : 'btn-outline'}" data-i="${i}">${esc(t(a.texto))}</button>`)
      .join('')}</div>`;
  document.body.append(d);
  d.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (b) { o.acciones?.[Number(b.dataset.i)]?.alPulsar?.(); if (b.tagName === 'BUTTON') d.close(); }
    else if (e.target === d) d.close();
  });
  d.addEventListener('close', () => setTimeout(() => d.remove(), 200));
  d.showModal();
  feedback.exito();
  (d.querySelector('.modal-foot [data-i]') as HTMLElement)?.focus();
}
