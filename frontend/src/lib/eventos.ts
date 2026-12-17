import { contenido } from './contenido';
import { icon } from './icons';
import { imagenUrl, sesion } from './api';
import { t } from './i18n';
import { esc, rangoFechas, hora, rangoHoras, fecha, badgeTipo, badgeEstadoEvento, portada, hoyISO } from './ui';

export type Evento = {
  id: number; nombre: string; tipo: string; descripcion: string; fecha_inicio: string; fecha_fin: string;
  hora_inicio: string; hora_fin: string; lugar: string; capacidad: number; unidad_capacidad: 'equipos' | 'personas';
  cierre_inscripciones: string | null; imagen: string | null; registro_publico: number; notificaciones: number;
  estado: string; contacto_nombre: string; contacto_telefono: string; contacto_email: string; creado_por: number;
  creador: string; inscritos: number; num_equipos: number; creado_en: string;
};

export const favoritos = {
  lista: (): number[] => { try { return JSON.parse(localStorage.getItem('ap_favs') ?? '[]'); } catch { return []; } },
  es: (id: number) => favoritos.lista().includes(id),
  alternar(id: number) {
    const l = favoritos.lista();
    const nueva = l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
    localStorage.setItem('ap_favs', JSON.stringify(nueva));
    return nueva.includes(id);
  },
};

export function ocupacion(e: Evento) {
  const usado = e.unidad_capacidad === 'equipos' ? Number(e.num_equipos) : Number(e.inscritos);
  return { usado, total: e.capacidad, pct: Math.min(100, Math.round((usado / Math.max(1, e.capacidad)) * 100)) };
}

/**
 * [Norman · Conductual] ¿El evento acepta inscripciones ahora mismo?
 * Replica las reglas del backend para avisar ANTES de que el usuario llene el formulario
 * (antes se enteraba recién al pulsar "Registrar").
 */
export function inscripcionAbierta(e: Evento): { ok: boolean; motivo: string } {
  if (e.estado === 'borrador') return { ok: false, motivo: t('Evento en borrador') };
  if (e.estado === 'finalizado') return { ok: false, motivo: t('Evento finalizado') };
  if (e.estado === 'cancelado') return { ok: false, motivo: t('Evento cancelado') };
  if (e.fecha_fin.slice(0, 10) < hoyISO()) return { ok: false, motivo: t('El evento ya se realizó') };
  if (e.cierre_inscripciones && e.cierre_inscripciones.slice(0, 10) < hoyISO())
    return { ok: false, motivo: `${t('Inscripciones cerradas el')} ${fecha(e.cierre_inscripciones)}` };
  if (e.unidad_capacidad === 'personas' && Number(e.inscritos) >= e.capacidad) return { ok: false, motivo: t('Cupo lleno') };
  return { ok: true, motivo: '' };
}

/** Tarjeta de evento usada en Inicio y en el listado */
export function tarjetaEvento(e: Evento, compacta = false) {
  const admin = sesion.esAdmin();
  const img = imagenUrl(e.imagen);
  const oc = ocupacion(e);
  const fav = favoritos.es(e.id);
  const abierta = inscripcionAbierta(e);
  return `<article class="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg" data-id="${e.id}">
    <div class="relative">
      ${img ? `<img src="${esc(img)}" alt="" class="h-44 w-full object-cover" loading="lazy" />` : portada(e.tipo, 'h-44')}
      <div class="absolute top-3 left-3 flex gap-1.5">${badgeEstadoEvento(e.estado, e)}</div>
      <button class="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow ${fav ? 'text-brand-500' : 'text-slate-500'} hover:text-brand-500" data-fav="${e.id}" aria-label="Marcar como favorito" aria-pressed="${fav}">
        ${icon('star', `w-4.5 h-4.5 ${fav ? 'fill-current' : ''}`)}
      </button>
      <div class="absolute bottom-3 left-3">${badgeTipo(e.tipo)}</div>
    </div>
    <div class="flex flex-1 flex-col p-4">
      <h3 class="text-lg leading-snug font-extrabold text-navy-900 dark:text-white">${esc(contenido(e.nombre))}</h3>
      ${compacta ? '' : `<p class="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">${esc(contenido(e.descripcion))}</p>`}
      <ul class="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
        <li class="flex items-center gap-2">${icon('calendar', 'w-4 h-4 text-slate-400')}${esc(rangoFechas(e.fecha_inicio, e.fecha_fin))}</li>
        <li class="flex items-center gap-2">${icon('clock', 'w-4 h-4 text-slate-400')}${rangoHoras(e.hora_inicio, e.hora_fin)}</li>
        <li class="flex items-center gap-2">${icon('mapPin', 'w-4 h-4 text-slate-400')}<span class="truncate">${esc(contenido(e.lugar))}</span></li>
        ${compacta ? '' : `<li class="flex items-center gap-2">${icon('user', 'w-4 h-4 text-slate-400')}<span class="truncate">${t('Organiza:')} ${esc(e.creador)}</span></li>`}
      </ul>
      <div class="mt-3 ${compacta ? 'hidden' : ''}">
        <div class="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"><span>${oc.usado} / ${oc.total} ${e.unidad_capacidad}</span><span>${oc.pct}%</span></div>
        <div class="mt-1 h-1.5 rounded-full bg-slate-100 dark:bg-white/10"><div class="h-1.5 rounded-full ${oc.pct >= 100 ? 'bg-emerald-500' : 'bg-brand-500'}" style="width:${oc.pct}%"></div></div>
      </div>
      <div class="mt-4 grid ${admin ? 'grid-cols-[1fr_1fr_auto]' : 'grid-cols-2'} gap-2 pt-1">
        ${admin
          ? /* [Norman · Visceral] Un solo color fuerte por pantalla: "Editar" deja de ser naranja en cada tarjeta */
            `<a href="/eventos/detalle?id=${e.id}" class="btn-outline btn-sm !py-2">${icon('eye', 'w-4 h-4')}${t('Ver detalles')}</a>
             <a href="/eventos/editar?id=${e.id}" class="btn-outline btn-sm !py-2">${icon('edit', 'w-4 h-4')}${t('Editar')}</a>
             <button class="btn-ghost btn-sm !py-2 hover:!bg-rose-50 hover:!text-rose-600 dark:hover:!bg-rose-500/10" data-eliminar="${e.id}" data-nombre="${esc(e.nombre)}" aria-label="${t('Eliminar evento')}" title="${t('Eliminar evento')}">${icon('trash', 'w-4 h-4')}</button>`
          : `<a href="/eventos/detalle?id=${e.id}" class="btn-outline btn-sm !py-2">${icon('eye', 'w-4 h-4')}${t('Ver detalles')}</a>
             ${abierta.ok
               ? `<a href="/participantes?evento=${e.id}&nuevo=1" class="btn-primary btn-sm !py-2">${icon('userPlus', 'w-4 h-4')}${t('Inscribir')}</a>`
               : `<span class="btn btn-sm !py-2 !text-xs cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400" title="${esc(abierta.motivo)}">${icon('clock', 'w-4 h-4')}${t('Cerrado')}</span>`}`}
      </div>
      ${!admin && !abierta.ok ? `<p class="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">${esc(abierta.motivo)}</p>` : ''}
    </div>
  </article>`;
}
