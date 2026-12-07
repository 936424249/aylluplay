// =====================================================================
//  Botón multimodal para botones creados con JavaScript (tablas con innerHTML)
//  Mismo comportamiento que components/BotonMultimodal.astro:
//   VISUAL  : se hunde al presionar → «Aprobando…» → verde ✓ / rojo ⓘ
//   AUDITIVO: feedback.progreso() mientras espera + feedback.exito() / feedback.error()
//   HÁPTICO : 10 ms al presionar + patrones de feedback.ts
//  Accesibilidad: texto visible en el nombre, aria-busy / aria-disabled y anuncio en role="status" / "alert".
// =====================================================================
import { feedback, leerPrefs } from './feedback';

const ICONOS = `
  <span class="mm-icon" aria-hidden="true">
    <svg class="i-idle" viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>
    <span class="i-load"><i></i><i></i><i></i></span>
    <svg class="i-ok" viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>
    <svg class="i-err" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 17h.01"/></svg>
  </span>`;

/** HTML del botón. `extra` = atributos (data-*), `contexto` = texto solo para lectores de pantalla. */
export function htmlBotonMultimodal(texto: string, extra = '', contexto = '') {
  return `<button type="button" class="mm-btn" data-state="idle" ${extra}>${ICONOS}<span class="mm-txt">${texto}</span>${contexto ? `<span class="mm-sr"> ${contexto}</span>` : ''}</button>`;
}

// ---------- Estilos (se insertan una sola vez) ----------
const CSS = `
.mm-btn{--mm-bg:#FF7A28;--mm-fg:#111214;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:116px;min-height:40px;padding:0 14px;border:0;border-radius:999px;cursor:pointer;font:inherit;font-size:14px;font-weight:600;line-height:1;background:var(--mm-bg);color:var(--mm-fg);box-shadow:0 6px 14px rgb(255 122 40/.28);transition:transform 90ms ease-out,box-shadow 90ms ease-out,background-color 160ms ease;-webkit-tap-highlight-color:transparent}
.mm-btn:hover{box-shadow:0 8px 20px rgb(255 122 40/.42)}
.mm-btn:focus-visible{outline:3px solid #93C5FD;outline-offset:3px}
.mm-btn[data-pressed]{transform:scale(.96) translateY(1px);box-shadow:inset 0 2px 4px rgb(0 0 0/.28),0 2px 4px rgb(255 122 40/.25)}
.mm-icon{width:18px;height:18px;display:inline-grid;place-items:center}
.mm-icon>*{grid-area:1/1;display:none}
.mm-icon svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.mm-btn[data-state=idle] .i-idle,.mm-btn[data-state=loading] .i-load,.mm-btn[data-state=success] .i-ok,.mm-btn[data-state=error] .i-err{display:inline-flex}
.i-load{gap:3px;align-items:center}
.i-load i{width:4px;height:4px;border-radius:50%;background:currentColor;animation:mm-pulse 1s infinite ease-in-out}
.i-load i:nth-child(2){animation-delay:160ms}.i-load i:nth-child(3){animation-delay:320ms}
.mm-btn[data-state=loading]{--mm-bg:#7A3A14;--mm-fg:#fff;box-shadow:none;cursor:progress}
.mm-btn[data-state=success]{--mm-bg:#15803D;--mm-fg:#fff;cursor:default;box-shadow:0 0 0 4px rgb(21 128 61/.25);animation:mm-pop 260ms cubic-bezier(.34,1.56,.64,1)}
.mm-btn[data-state=error]{--mm-bg:#B91C1C;--mm-fg:#fff;box-shadow:0 0 0 4px rgb(185 28 28/.22);animation:mm-shake 220ms ease-in-out}
.mm-btn[data-state=success] .i-ok path{stroke-dasharray:24;stroke-dashoffset:24;animation:mm-draw 260ms ease-out forwards}
@keyframes mm-pulse{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1)}}
@keyframes mm-pop{0%{transform:scale(.94)}60%{transform:scale(1.04)}100%{transform:scale(1)}}
@keyframes mm-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@keyframes mm-draw{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){.mm-btn,.mm-btn[data-state]{animation:none!important;transition:background-color 120ms linear}.mm-btn[data-pressed]{transform:none}.i-load i{animation:none;opacity:1}.mm-btn[data-state=success] .i-ok path{animation:none;stroke-dashoffset:0}}
.mm-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}`;

let listo = false;
let vozEstado: HTMLElement;
let vozAlerta: HTMLElement;
function preparar() {
  if (listo) return;
  listo = true;
  const s = document.createElement('style');
  s.dataset.multimodal = '';
  s.textContent = CSS;
  document.head.append(s);
  vozEstado = Object.assign(document.createElement('p'), { className: 'mm-sr' });
  vozEstado.setAttribute('role', 'status');
  vozEstado.setAttribute('aria-live', 'polite');
  vozAlerta = Object.assign(document.createElement('p'), { className: 'mm-sr' });
  vozAlerta.setAttribute('role', 'alert');
  document.body.append(vozEstado, vozAlerta);
}

/** Activa la microinteracción de «presionado» (+ vibración de 10 ms) en todos los .mm-btn de un contenedor,
 *  incluidos los que se creen después con innerHTML (delegación de eventos). Llamar UNA vez. */
export function activarPresion(cont: HTMLElement) {
  preparar();
  const soltar = () => cont.querySelectorAll<HTMLElement>('.mm-btn[data-pressed]').forEach((b) => delete b.dataset.pressed);
  cont.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.mm-btn');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    b.dataset.pressed = '';
    if (leerPrefs().vibracion) { try { navigator.vibrate?.(10); } catch {} }
  });
  ['pointerup', 'pointercancel', 'pointerout'].forEach((ev) => cont.addEventListener(ev, soltar));
  cont.addEventListener('keydown', (e) => {
    const b = (e.target as HTMLElement).closest?.<HTMLButtonElement>('.mm-btn');
    if (b && (e.key === ' ' || e.key === 'Enter') && b.getAttribute('aria-disabled') !== 'true') b.dataset.pressed = '';
  });
  cont.addEventListener('keyup', soltar);
}

export type TextosMultimodal = {
  cargando: string;       // «Aprobando»
  exito: string;          // «Aprobado»
  error?: string;         // «Reintentar»
  anuncioExito: string;   // lo que dirá el lector de pantalla
  anuncioError?: string;
};

/** Ejecuta la acción con retroalimentación visual + sonora + háptica sincronizada.
 *  Devuelve true si la acción salió bien. */
export async function ejecutarMultimodal(btn: HTMLButtonElement, accion: () => Promise<unknown>, t: TextosMultimodal): Promise<boolean> {
  if (btn.getAttribute('aria-disabled') === 'true') return false;   // evita el doble envío
  preparar();
  const txt = btn.querySelector<HTMLElement>('.mm-txt');
  const estado = (e: string, texto: string) => {
    btn.dataset.state = e;
    if (txt) txt.textContent = texto;
    btn.setAttribute('aria-busy', String(e === 'loading'));
    btn.setAttribute('aria-disabled', String(e === 'loading' || e === 'success'));
  };
  delete btn.dataset.pressed;
  vozAlerta.textContent = '';
  estado('loading', t.cargando);
  vozEstado.textContent = `${t.cargando}…`;
  const pararProgreso = feedback.progreso();                         // tics + micro-pulsos mientras espera
  let ok = true;
  let detalle = '';
  try { await accion(); } catch (err) { ok = false; detalle = (err as Error)?.message ?? ''; }
  // Sincronía: visual + sonido + vibración del resultado en el mismo frame
  await new Promise<void>((fin) => requestAnimationFrame(() => {
    pararProgreso();
    if (ok) {
      estado('success', t.exito);
      vozEstado.textContent = t.anuncioExito;
      feedback.exito();
    } else {
      estado('error', t.error ?? 'Reintentar');
      vozAlerta.textContent = t.anuncioError ?? (detalle || 'No se pudo completar la acción. Inténtalo de nuevo.');
      feedback.error();
    }
    fin();
  }));
  return ok;
}