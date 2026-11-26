import { icon } from './icons';
import { imagenUrl, sesion } from './api';
import { t } from './i18n';
import { esc, rangoFechas, hora, badgeTipo, badgeEstadoEvento, portada } from './ui';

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

/** Tarjeta de evento usada en Inicio y en el listado */
export function tarjetaEvento(e: Evento) {
  const admin = sesion.esAdmin();
  const img = imagenUrl(e.imagen);
  const oc = ocupacion(e);
  const fav = favoritos.es(e.id);
  return `<article class="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg" data-id="${e.id}">
    <div class="relative">
      ${img ? `<img src="${esc(img)}" alt="" class="h-44 w-full object-cover" loading="lazy" />` : portada(e.tipo, 'h-44')}
      <div class="absolute top-3 left-3 flex gap-1.5">${badgeEstadoEvento(e.estado)}</div>
      <button class="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow ${fav ? 'text-brand-500' : 'text-slate-500'} hover:text-brand-500" data-fav="${e.id}" aria-label="Marcar como favorito" aria-pressed="${fav}">
        ${icon('star', `w-4.5 h-4.5 ${fav ? 'fill-current' : ''}`)}
      </button>
      <div class="absolute bottom-3 left-3">${badgeTipo(e.tipo)}</div>
    </div>
    <div class="flex flex-1 flex-col p-4">
      <h3 class="text-lg leading-snug font-extrabold text-navy-900 dark:text-white">${esc(e.nombre)}</h3>
      <p class="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">${esc(e.descripcion)}</p>
      <ul class="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
        <li class="flex items-center gap-2">${icon('calendar', 'w-4 h-4 text-slate-400')}${esc(rangoFechas(e.fecha_inicio, e.fecha_fin))}</li>
        <li class="flex items-center gap-2">${icon('clock', 'w-4 h-4 text-slate-400')}${hora(e.hora_inicio)} – ${hora(e.hora_fin)}</li>
        <li class="flex items-center gap-2">${icon('mapPin', 'w-4 h-4 text-slate-400')}<span class="truncate">${esc(e.lugar)}</span></li>
        <li class="flex items-center gap-2">${icon('user', 'w-4 h-4 text-slate-400')}<span class="truncate">${t('Organiza:')} ${esc(e.creador)}</span></li>
      </ul>
      <div class="mt-3">
        <div class="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"><span>${oc.usado} / ${oc.total} ${e.unidad_capacidad}</span><span>${oc.pct}%</span></div>
        <div class="mt-1 h-1.5 rounded-full bg-slate-100 dark:bg-white/10"><div class="h-1.5 rounded-full ${oc.pct >= 100 ? 'bg-emerald-500' : 'bg-brand-500'}" style="width:${oc.pct}%"></div></div>
      </div>
      <div class="mt-4 grid ${admin ? 'grid-cols-[1fr_1fr_auto]' : 'grid-cols-2'} gap-2 pt-1">
        <a href="/eventos/detalle?id=${e.id}" class="btn-outline btn-sm !py-2">${icon('eye', 'w-4 h-4')}${t('Ver detalles')}</a>
        ${admin
          ? `<a href="/eventos/editar?id=${e.id}" class="btn-primary btn-sm !py-2">${icon('edit', 'w-4 h-4')}${t('Editar')}</a>
             <button class="btn-outline btn-sm !py-2 !text-rose-600 hover:!border-rose-400" data-eliminar="${e.id}" data-nombre="${esc(e.nombre)}" aria-label="Eliminar evento">${icon('trash', 'w-4 h-4')}</button>`
          : `<a href="/participantes?evento=${e.id}&nuevo=1" class="btn-primary btn-sm !py-2">${icon('userPlus', 'w-4 h-4')}${t('Inscribir')}</a>`}
      </div>
    </div>
  </article>`;
}
