// Cambia aquí el nombre y lema de la aplicación (se refleja en todas las páginas)
export const APP = {
  nombre: 'AylluPlay',
  parte1: 'Ayllu', // se muestra en blanco
  parte2: 'Play', // se muestra en naranja
  lema: 'Gestión de Eventos Deportivos y Comunitarios',
  significado: 'Ayllu (comunidad, en quechua) + Play (jugar)',
};

export const API_URL: string = import.meta.env.PUBLIC_API_URL ?? 'http://localhost:4000';

// Metadatos de los tipos de evento: etiqueta, color e ícono
export const TIPOS: Record<string, { label: string; plural: string; color: string; bg: string; text: string; icon: string }> = {
  deportivo: { label: 'Deportivo', plural: 'Deportivos', color: '#22c55e', bg: 'bg-emerald-100 dark:bg-emerald-500/15', text: 'text-emerald-700 dark:text-emerald-300', icon: 'ball' },
  recreativo: { label: 'Recreativo', plural: 'Recreativos', color: '#a855f7', bg: 'bg-purple-100 dark:bg-purple-500/15', text: 'text-purple-700 dark:text-purple-300', icon: 'run' },
  comunitario: { label: 'Comunitario', plural: 'Comunitarios', color: '#ec4899', bg: 'bg-pink-100 dark:bg-pink-500/15', text: 'text-pink-700 dark:text-pink-300', icon: 'community' },
  cultural: { label: 'Cultural', plural: 'Culturales', color: '#3b82f6', bg: 'bg-blue-100 dark:bg-blue-500/15', text: 'text-blue-700 dark:text-blue-300', icon: 'masks' },
  solidario: { label: 'Solidario', plural: 'Solidarios', color: '#f43f5e', bg: 'bg-rose-100 dark:bg-rose-500/15', text: 'text-rose-700 dark:text-rose-300', icon: 'gift' },
  reunion: { label: 'Reunión', plural: 'Reuniones', color: '#eab308', bg: 'bg-amber-100 dark:bg-amber-500/15', text: 'text-amber-700 dark:text-amber-300', icon: 'megaphone' },
};

export const ESTADOS_EVENTO: Record<string, { label: string; cls: string }> = {
  borrador: { label: 'Borrador', cls: 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300' },
  publicado: { label: 'En inscripción', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  // Estado calculado (no se guarda): publicado, pero ya pasó el cierre o se llenó el cupo
  cerrado: { label: 'Inscripciones cerradas', cls: 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200' },
  en_curso: { label: 'Activo', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  finalizado: { label: 'Finalizado', cls: 'bg-navy-100 text-navy-700 dark:bg-navy-500/20 dark:text-navy-100' },
  cancelado: { label: 'Cancelado', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
};

export const ESTADOS_PART: Record<string, { label: string; cls: string; icon: string }> = {
  confirmado: { label: 'Confirmado', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300', icon: 'check' },
  pendiente: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300', icon: 'clock' },
  rechazado: { label: 'Rechazado', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300', icon: 'x' },
};

export const CATEGORIAS: Record<string, { label: string; cls: string }> = {
  jugador: { label: 'Jugador', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  delegado: { label: 'Delegado', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300' },
  preparador: { label: 'Preparador', cls: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:text-fuchsia-300' },
  voluntario: { label: 'Voluntario', cls: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300' },
  asistente: { label: 'Asistente', cls: 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300' },
};

export const ESTADOS_RECLAMO: Record<string, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  en_revision: { label: 'En revisión', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  resuelto: { label: 'Resuelto', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  rechazado: { label: 'Rechazado', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
};
