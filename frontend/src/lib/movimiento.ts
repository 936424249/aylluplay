// =====================================================================
//  Motion Spec de AylluPlay (Actividades 21 y 22)
//  Los mismos valores que styles/movimiento.css, para usarlos en scripts
//  (avisos, tarjetas de logro, contadores) sin inventar tiempos sueltos.
// =====================================================================
export const MOV = {
  micro: 120, // botón presionado, check de campo, interruptor
  corta: 180, // desplegables, pestañas, salidas
  media: 240, // modales, avisos, tarjeta de logro
  larga: 300, // menú lateral en móvil
  curvaEntrada: 'cubic-bezier(0.2, 0, 0, 1)', // aparece: ágil y se asienta
  curvaSalida: 'cubic-bezier(0.4, 0, 1, 1)',  // desaparece: acelera al irse
  curvaEstandar: 'cubic-bezier(0.2, 0, 0.2, 1)',
} as const;

/** Ficha técnica (se muestra en Configuración y sirve para el informe) */
export const MOTION_SPEC = [
  { componente: 'Botones (presionar)', duracion: '120 ms', curva: 'cubic-bezier(0.2, 0, 0.2, 1)', fisica: 'Escala 1 → 0,97 en el sitio; cambio de color', objetivo: 'Velocidad' },
  { componente: 'Menús desplegables', duracion: '180 ms', curva: 'cubic-bezier(0.2, 0, 0, 1)', fisica: 'Baja 6 px desde el botón y se aclara (opacidad 0 → 1)', objetivo: 'Velocidad' },
  { componente: 'Modales y confirmaciones', duracion: '240 ms entrada / 180 ms salida', curva: 'Entrada (0.2, 0, 0, 1) · Salida (0.4, 0, 1, 1)', fisica: 'Sube 8 px y escala 0,98 → 1 con opacidad; fondo se oscurece', objetivo: 'Confianza' },
  { componente: 'Menú lateral (móvil)', duracion: '300 ms entrada / 240 ms salida', curva: 'Entrada (0.2, 0, 0, 1) · Salida (0.4, 0, 1, 1)', fisica: 'Entra desde la izquierda (eje X); el fondo se oscurece con opacidad', objetivo: 'Calma' },
  { componente: 'Pestañas y paneles', duracion: '180 ms', curva: 'cubic-bezier(0.2, 0, 0, 1)', fisica: 'El contenido nuevo sube 8 px y aparece; sin parpadeo', objetivo: 'Velocidad' },
  { componente: 'Avisos (toast)', duracion: '240 ms entrada / 180 ms salida', curva: 'Entrada (0.2, 0, 0, 1) · Salida (0.4, 0, 1, 1)', fisica: 'Baja 12 px desde arriba al centro; sale aclarándose', objetivo: 'Confianza' },
  { componente: 'Validación de campo', duracion: '120 ms (check) · 300 ms (vaivén)', curva: 'cubic-bezier(0.2, 0, 0, 1)', fisica: 'Check verde escala 0,6 → 1; un solo vaivén horizontal de 5 px si falta un dato', objetivo: 'Confianza' },
  { componente: 'Barra de progreso de la API', duracion: 'Hasta 8 s (avanza lento) · 180 ms al terminar', curva: 'cubic-bezier(0.1, 0.6, 0.2, 1)', fisica: 'Crece de izquierda a derecha en el borde superior', objetivo: 'Calma' },
];

const K = 'ap_reducir_mov';

export function reducirMovimiento(): boolean {
  try { return localStorage.getItem(K) === '1'; } catch { return false; }
}
export function fijarReducirMovimiento(on: boolean) {
  try { localStorage.setItem(K, on ? '1' : '0'); } catch {}
  document.documentElement.classList.toggle('reducir-movimiento', on);
}
/** true si no se deben animar desplazamientos (preferencia del sistema o de la app) */
export function sinMovimiento(): boolean {
  return reducirMovimiento() || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Vuelve a disparar una animación CSS de una sola vez (pulso, sacudida) */
export function animar(el: Element | null, clase: 'mi-pulso' | 'mi-sacudir') {
  if (!el) return;
  el.classList.remove(clase);
  void (el as HTMLElement).offsetWidth; // reinicia la animación
  el.classList.add(clase);
  el.addEventListener('animationend', () => el.classList.remove(clase), { once: true });
}
