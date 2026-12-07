// =====================================================================
//  Instrumentos que responde el participante: escala SAM y cuestionario SUS
//  (Actividades 20 y 27). Se muestran como ventanas grandes, con letra
//  clara y botones amplios, y se pueden responder con teclado o táctil.
// =====================================================================
import { maniqui, SUS_ITEMS, LIKERT, type SAM } from './usabilidad';
import { t } from './i18n';
import { icon } from './icons';
import { esc, toast } from './ui';
import { feedback } from './feedback';

const DIMS: { k: 'v' | 'a' | 'd'; titulo: string; izq: string; der: string; ayuda: string }[] = [
  { k: 'v', titulo: 'Agrado (valencia)', izq: 'Molesto / tenso', der: 'Contento / satisfecho', ayuda: '¿Cómo te sentiste al hacer esta tarea?' },
  { k: 'a', titulo: 'Activación (calma o tensión)', izq: 'Tranquilo / calmado', der: 'Muy activado / estresado', ayuda: '¿Qué tan calmado o agitado te sentiste?' },
  { k: 'd', titulo: 'Control (dominio)', izq: 'Superado / sin control', der: 'En control total', ayuda: '¿Sentiste que tenías el control de lo que pasaba?' },
];

function dialogo(html: string, ancho = 720) {
  const d = document.createElement('dialog');
  d.className = `modal !w-[min(${ancho}px,calc(100vw-1.5rem))]`;
  d.innerHTML = html;
  document.body.append(d);
  d.addEventListener('close', () => setTimeout(() => d.remove(), 200));
  return d;
}

/** Escala SAM de 9 puntos con las figuras de Bradley y Lang */
export function abrirSAM(o: { participante: string; flujo: string; nombreFlujo: string }): Promise<SAM | null> {
  return new Promise((resolve) => {
    const fila = (x: (typeof DIMS)[number]) => `
      <fieldset class="rounded-2xl border border-slate-200 p-4 dark:border-white/10">
        <legend class="px-2 text-base font-bold text-navy-900 dark:text-white">${t(x.titulo)}</legend>
        <p class="mb-2 text-sm text-slate-500 dark:text-slate-400">${t(x.ayuda)}</p>
        <div class="grid grid-cols-9 items-end text-slate-700 dark:text-slate-200">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<div class="flex justify-center">${n % 2 ? maniqui(x.k, (n + 1) / 2) : ''}</div>`).join('')}
        </div>
        <div class="mt-1 grid grid-cols-9" role="radiogroup" aria-label="${t(x.titulo)}">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<label class="flex flex-col items-center gap-1 cursor-pointer">
            <input type="radio" name="sam-${x.k}" value="${n}" class="peer sr-only">
            <span class="flex h-9 w-9 items-center justify-center rounded-full border-2 border-slate-300 text-sm font-bold peer-checked:border-brand-500 peer-checked:bg-brand-500 peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/40 dark:border-white/20">${n}</span></label>`).join('')}
        </div>
        <div class="mt-1 flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"><span>${t(x.izq)}</span><span>${t(x.der)}</span></div>
      </fieldset>`;
    const d = dialogo(`<form method="dialog" id="f-sam">
      <div class="modal-head"><h3 class="card-title">${icon('smile', 'w-5 h-5 text-brand-500')}${t('Escala SAM')} · <span data-no-traducir>${esc(o.participante)}</span></h3></div>
      <div class="modal-body space-y-4">
        <p class="rounded-xl bg-brand-50 px-4 py-3 text-sm text-navy-900 dark:bg-brand-500/10 dark:text-slate-100">${t('Acabas de terminar el flujo')} <b>${esc(t(o.nombreFlujo))}</b>. ${t('Marca en cada fila el número que mejor describe cómo te sentiste. No hay respuestas buenas ni malas.')}</p>
        ${DIMS.map(fila).join('')}
        <p class="field-error" id="sam-error"></p>
      </div>
      <div class="modal-foot"><button type="button" class="btn-outline" data-omitir>${t('Omitir')}</button><button class="btn-primary">${icon('check', 'w-4 h-4')}${t('Guardar respuesta')}</button></div>
    </form>`);
    let listo = false;
    d.querySelector('[data-omitir]')!.addEventListener('click', () => { feedback.cancelacion(); d.close(); });
    d.querySelector('form')!.addEventListener('submit', (e) => {
      const f = e.currentTarget as HTMLFormElement;
      const val = (k: string) => Number((f.querySelector(`input[name="sam-${k}"]:checked`) as HTMLInputElement | null)?.value ?? 0);
      const r = { v: val('v'), a: val('a'), d: val('d') };
      if (!r.v || !r.a || !r.d) {
        e.preventDefault();
        d.querySelector('#sam-error')!.textContent = t('Falta marcar una de las tres filas. Elige un número en cada una para continuar.');
        feedback.error();
        return;
      }
      listo = true;
      resolve(r);
    });
    d.addEventListener('close', () => { if (!listo) resolve(null); });
    d.showModal();
  });
}

/** Cuestionario SUS (10 ítems, escala de 1 a 5) */
export function abrirSUS(o: { participante: string }): Promise<number[] | null> {
  return new Promise((resolve) => {
    const d = dialogo(`<form method="dialog" id="f-sus">
      <div class="modal-head"><h3 class="card-title">${icon('clipboard', 'w-5 h-5 text-brand-500')}${t('Cuestionario SUS')} · <span data-no-traducir>${esc(o.participante)}</span></h3></div>
      <div class="modal-body space-y-3">
        <p class="rounded-xl bg-brand-50 px-4 py-3 text-sm text-navy-900 dark:bg-brand-500/10 dark:text-slate-100">${t('Piensa en todo lo que hiciste hoy en AylluPlay. Marca qué tan de acuerdo estás con cada frase. Responde rápido, con tu primera impresión.')}</p>
        <ol class="space-y-3">
          ${SUS_ITEMS.map((txt, i) => `<li class="rounded-xl border border-slate-200 p-3 dark:border-white/10">
            <p class="font-semibold text-navy-900 dark:text-white">${i + 1}. ${t(txt)}</p>
            <div class="mt-2 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="${t('Frase')} ${i + 1}">
              ${LIKERT.map((l, j) => `<label class="cursor-pointer"><input type="radio" name="sus-${i}" value="${j + 1}" class="peer sr-only">
                <span class="flex h-full flex-col items-center gap-1 rounded-lg border-2 border-slate-200 p-1.5 text-center text-[11px] leading-tight peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/40 dark:border-white/10 dark:peer-checked:bg-brand-500/15"><b class="text-base">${j + 1}</b>${t(l)}</span></label>`).join('')}
            </div></li>`).join('')}
        </ol>
        <p class="field-error" id="sus-error"></p>
      </div>
      <div class="modal-foot"><button type="button" class="btn-outline" data-omitir>${t('Omitir')}</button><button class="btn-primary">${icon('check', 'w-4 h-4')}${t('Guardar respuestas')}</button></div>
    </form>`, 760);
    let listo = false;
    d.querySelector('[data-omitir]')!.addEventListener('click', () => { feedback.cancelacion(); d.close(); });
    d.querySelector('form')!.addEventListener('submit', (e) => {
      const f = e.currentTarget as HTMLFormElement;
      const r = SUS_ITEMS.map((_, i) => Number((f.querySelector(`input[name="sus-${i}"]:checked`) as HTMLInputElement | null)?.value ?? 0));
      const faltan = r.map((x, i) => (x ? 0 : i + 1)).filter(Boolean);
      if (faltan.length) {
        e.preventDefault();
        d.querySelector('#sus-error')!.textContent = t(`Faltan ${faltan.length} frases por responder (n.º ${faltan.join(', ')}). Marca una opción en cada una.`);
        (f.querySelector(`input[name="sus-${faltan[0] - 1}"]`) as HTMLElement)?.closest('li')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        feedback.error();
        return;
      }
      listo = true;
      toast(t('Respuestas guardadas. ¡Gracias por tu tiempo!'));
      resolve(r);
    });
    d.addEventListener('close', () => { if (!listo) resolve(null); });
    d.showModal();
  });
}
