import { contenido } from './contenido';
import { api } from './api';
import { esc, rangoFechas } from './ui';
import type { Evento } from './eventos';

/** Llena un <select> con los eventos y devuelve la lista */
export async function llenarEventos(sel: HTMLSelectElement, opts: { vacio?: string; filtro?: (e: Evento) => boolean; preferido?: string | null } = {}) {
  const eventos = (await api<Evento[]>('/eventos')).filter(opts.filtro ?? (() => true));
  sel.innerHTML = (opts.vacio !== undefined ? `<option value="">${esc(opts.vacio)}</option>` : '') +
    eventos.map((e) => `<option value="${e.id}">${esc(contenido(e.nombre))} · ${esc(rangoFechas(e.fecha_inicio, e.fecha_fin))}</option>`).join('');
  if (opts.preferido && eventos.some((e) => String(e.id) === opts.preferido)) sel.value = opts.preferido;
  return eventos;
}
