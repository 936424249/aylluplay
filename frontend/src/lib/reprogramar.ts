import { contenido } from './contenido';
import { api, ApiError } from './api';
import { $, toast, conCarga, hoyISO, abrirModal, cerrarModal, fecha } from './ui';
import { t } from './i18n';
import { Validador, R, type Regla } from './validacion';

let actual: { id: number; nombre: string; cierre_inscripciones?: string | null } | null = null;
let alGuardar: () => unknown = () => {};
let v: Validador | null = null;

function iniciar() {
  const form = $<HTMLFormElement>('#form-reprogramar');
  const g = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const finOk: Regla = (x) => (x && x < g('fecha_inicio').value ? 'No puede ser anterior al inicio' : null);
  const horaOk: Regla = (x) => (x && g('fecha_inicio').value === g('fecha_fin').value && x <= g('hora_inicio').value ? 'Debe ser posterior a la hora de inicio' : null);
  v = new Validador(form, {
    fecha_inicio: [R.requerido('Selecciona la fecha'), R.fechaNoPasada('No puedes reprogramar a una fecha pasada')],
    fecha_fin: [R.requerido('Selecciona la fecha'), finOk],
    hora_inicio: [R.requerido('Indica la hora')],
    hora_fin: [R.requerido('Indica la hora'), horaOk],
  });
  g('fecha_inicio').addEventListener('change', () => {
    if (!g('fecha_fin').value || g('fecha_fin').value < g('fecha_inicio').value) g('fecha_fin').value = g('fecha_inicio').value;
    g('fecha_fin').min = g('fecha_inicio').value;
    pintarCierre();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!actual || !v!.validarTodo()) return;
    const body = Object.fromEntries(new FormData(form));
    await conCarga($<HTMLButtonElement>('#rp-guardar'), async () => {
      try {
        await api(`/eventos/${actual!.id}/reprogramar`, { method: 'PATCH', body });
        cerrarModal('modal-reprogramar');
        toast('Evento reprogramado');
        alGuardar();
      } catch (err) {
        if (err instanceof ApiError) v!.errores(err.errores);
        toast((err as Error).message, 'error');
      }
    });
  });
}

/** Muestra cómo quedará el cierre de inscripciones con la nueva fecha (misma regla que el servidor) */
function pintarCierre() {
  const caja = $('#rp-cierre');
  const ini = ($<HTMLFormElement>('#form-reprogramar').elements.namedItem('fecha_inicio') as HTMLInputElement).value;
  const cierre = actual?.cierre_inscripciones?.slice(0, 10);
  if (!cierre) { caja.textContent = t('Este evento no tiene fecha de cierre de inscripciones: no cambiará.'); return; }
  caja.textContent = ini && cierre > ini
    ? `${t('El cierre de inscripciones cambiará del')} ${fecha(cierre)} ${t('al')} ${fecha(ini)} ${t('(el mismo día del nuevo inicio).')}`
    : `${t('El cierre de inscripciones se mantiene el')} ${fecha(cierre)}.`;
}

export function abrirReprogramar(ev: { id: number; nombre: string; fecha_inicio: string; fecha_fin: string; hora_inicio: string; hora_fin: string; cierre_inscripciones?: string | null }, recargar: () => unknown) {
  if (!v) iniciar();
  actual = ev;
  alGuardar = recargar;
  const form = $<HTMLFormElement>('#form-reprogramar');
  const g = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  v!.limpiar();
  $('#rp-nombre').textContent = contenido(ev.nombre);
  g('fecha_inicio').value = ev.fecha_inicio;
  g('fecha_fin').value = ev.fecha_fin;
  g('hora_inicio').value = ev.hora_inicio.slice(0, 5);
  g('hora_fin').value = ev.hora_fin.slice(0, 5);
  g('fecha_inicio').min = hoyISO();
  pintarCierre();
  abrirModal('modal-reprogramar');
}
