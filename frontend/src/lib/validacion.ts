// Validaciones del lado del cliente (espejo de las del backend)
import { hoyISO, toast } from './ui';
import { t } from './i18n';

export const RX = {
  soloLetras: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/,
  letraChar: /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]/,
  dni: /^\d{8}$/,
  telefono: /^9\d{8}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
};

type Valor = string;
export type Regla = (v: Valor, form: HTMLFormElement) => string | null;

const limpio = (v: string) => v.trim().replace(/\s+/g, ' ');

export const R = {
  requerido: (msg = 'Este campo es obligatorio'): Regla => (v) => (limpio(v) ? null : msg),
  min: (n: number, msg?: string): Regla => (v) => (limpio(v).length >= n ? null : msg ?? `Debe tener al menos ${n} caracteres`),
  max: (n: number, msg?: string): Regla => (v) => (limpio(v).length <= n ? null : msg ?? `Máximo ${n} caracteres`),
  soloLetras: (campo = 'Este campo'): Regla => (v) =>
    !limpio(v) || RX.soloLetras.test(limpio(v)) ? null : /\d/.test(v) ? `${campo} no puede contener números` : `${campo} solo puede contener letras`,
  dni: (): Regla => (v) => (!v ? null : /\D/.test(v) ? 'El DNI solo puede contener números' : RX.dni.test(v) ? null : 'El DNI debe tener 8 dígitos'),
  telefono: (): Regla => (v) => (!v ? null : /\D/.test(v) ? 'Solo números' : RX.telefono.test(v) ? null : 'Debe tener 9 dígitos y empezar con 9'),
  email: (): Regla => (v) => (!v.trim() || RX.email.test(v.trim()) ? null : 'Ingresa un correo válido (ej. nombre@correo.com)'),
  password: (): Regla => (v) => {
    if (!v) return null;
    if (v.length < 8) return 'Mínimo 8 caracteres';
    if (!/[A-Z]/.test(v)) return 'Incluye al menos una letra mayúscula';
    if (!/[a-z]/.test(v)) return 'Incluye al menos una letra minúscula';
    if (!/\d/.test(v)) return 'Incluye al menos un número';
    if (!/[^A-Za-z0-9]/.test(v)) return 'Incluye al menos un símbolo (ej. * ! @ #)';
    return null;
  },
  igualA: (otro: string, msg = 'Los valores no coinciden'): Regla => (v, f) => (v === (f.elements.namedItem(otro) as HTMLInputElement).value ? null : msg),
  entero: (min: number, max: number): Regla => (v) => {
    if (v === '') return null;
    if (!/^\d+$/.test(v)) return 'Ingresa un número entero';
    const n = Number(v);
    return n < min ? `El mínimo es ${min}` : n > max ? `El máximo es ${max}` : null;
  },
  fechaNoPasada: (msg = 'No puede ser una fecha pasada'): Regla => (v) => (!v || v >= hoyISO() ? null : msg),
  marcado: (msg: string): Regla => (v) => (v === 'true' ? null : msg),
};

/** Filtros de escritura: bloquean caracteres no permitidos mientras el usuario escribe */
export function activarFiltros(root: ParentNode = document) {
  root.querySelectorAll<HTMLInputElement>('[data-filtro]').forEach((inp) => {
    if (inp.dataset.filtroActivo) return;
    inp.dataset.filtroActivo = '1';
    const tipo = inp.dataset.filtro;
    const avisar = (msg: string) => {
      const err = inp.closest('form')?.querySelector(`[data-error="${inp.name}"]`);
      if (err) { err.textContent = t(msg); inp.classList.add('invalido'); }
    };
    inp.addEventListener('beforeinput', (e) => {
      const ev = e as InputEvent;
      if (!ev.data || ev.data.length > 1) return; // texto pegado: se limpia en 'input'
      if (tipo === 'digitos' && /\D/.test(ev.data)) { e.preventDefault(); avisar('Solo se permiten números'); }
      if (tipo === 'letras' && ![...ev.data].every((c) => RX.letraChar.test(c))) {
        e.preventDefault();
        avisar(/\d/.test(ev.data) ? 'No se permiten números en este campo' : 'Solo se permiten letras');
      }
    });
    // por si pegan texto o usan autocompletado
    inp.addEventListener('input', () => {
      const antes = inp.value;
      if (tipo === 'digitos') inp.value = inp.value.replace(/\D/g, '');
      if (tipo === 'letras') inp.value = [...inp.value].filter((c) => RX.letraChar.test(c)).join('').replace(/ {2,}/g, ' ');
      const max = Number(inp.getAttribute('maxlength'));
      if (max && inp.value.length > max) inp.value = inp.value.slice(0, max);
      if (antes !== inp.value) avisar(tipo === 'digitos' ? 'Se eliminaron caracteres no numéricos' : 'Se eliminaron números o símbolos');
    });
  });
}

/** Validador de formularios: muestra errores bajo cada campo ([data-error="nombre"]) */
export class Validador {
  form: HTMLFormElement;
  reglas: Record<string, Regla[]>;
  tocados = new Set<string>();

  constructor(form: HTMLFormElement, reglas: Record<string, Regla[]>) {
    this.form = form;
    this.reglas = reglas;
    form.noValidate = true;
    activarFiltros(form);
    for (const nombre of Object.keys(reglas)) {
      const el = this.el(nombre);
      if (!el) continue;
      const evento = el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'file' || el.type === 'date' || el.type === 'time') ? 'change' : 'input';
      el.addEventListener('blur', () => { this.tocados.add(nombre); this.validarCampo(nombre); });
      el.addEventListener(evento, () => { if (this.tocados.has(nombre) || evento === 'change') this.validarCampo(nombre); });
    }
  }

  el(nombre: string) {
    return this.form.elements.namedItem(nombre) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
  }
  valor(nombre: string) {
    const el = this.el(nombre);
    if (!el) return '';
    if (el instanceof HTMLInputElement && el.type === 'checkbox') return String(el.checked);
    return el.value;
  }

  mostrar(nombre: string, msg: string | null) {
    const el = this.el(nombre);
    const err = this.form.querySelector(`[data-error="${nombre}"]`);
    if (err) err.textContent = msg ? t(msg) : '';
    if (el && 'classList' in el) {
      el.classList.toggle('invalido', !!msg);
      el.classList.toggle('valido', !msg && !!this.valor(nombre) && el.type !== 'checkbox');
      el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
  }

  validarCampo(nombre: string) {
    const v = this.valor(nombre);
    for (const regla of this.reglas[nombre] ?? []) {
      const msg = regla(v, this.form);
      if (msg) { this.mostrar(nombre, msg); return false; }
    }
    this.mostrar(nombre, null);
    return true;
  }

  /** Nombre visible del campo (texto de su <label>) para mencionarlo en la alerta */
  etiqueta(nombre: string) {
    const el = this.el(nombre) as HTMLElement | null;
    const lab = el?.id ? this.form.querySelector(`label[for="${el.id}"]`) : null;
    return (lab?.textContent ?? '').replace('*', '').trim();
  }

  /** Alerta grande + sonido de error que explica qué corregir */
  alertar(errores: [string, string][]) {
    if (!errores.length) return;
    if (errores.length === 1) {
      const [campo, msg] = errores[0];
      const lab = this.etiqueta(campo);
      toast(lab ? `${t(lab)}: ${t(msg)}` : t(msg), 'error');
    } else toast(t('Hay {n} datos por corregir. Revisa los campos marcados en rojo.').replace('{n}', String(errores.length)), 'error');
  }

  validarTodo() {
    let ok = true;
    let primero: string | null = null;
    const errores: [string, string][] = [];
    for (const nombre of Object.keys(this.reglas)) {
      this.tocados.add(nombre);
      if (!this.validarCampo(nombre)) {
        ok = false; primero ??= nombre;
        errores.push([nombre, this.form.querySelector(`[data-error="${nombre}"]`)?.textContent ?? '']);
      }
    }
    if (primero) {
      this.alertar(errores); // alerta visible + sonido de error
      const el = this.el(primero);
      el?.focus();
      (el as HTMLElement)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    }
    return ok;
  }

  /** Muestra errores devueltos por el servidor (422) */
  errores(errs: Record<string, string>) {
    let primero = true;
    const lista: [string, string][] = [];
    for (const [k, msg] of Object.entries(errs)) {
      if (!this.form.querySelector(`[data-error="${k}"]`)) { lista.push(['', msg]); continue; }
      this.mostrar(k, msg);
      lista.push([k, msg]);
      if (primero) { this.el(k)?.focus(); primero = false; }
    }
    this.alertar(lista);
  }

  limpiar() {
    this.tocados.clear();
    this.form.querySelectorAll('[data-error]').forEach((e) => (e.textContent = ''));
    this.form.querySelectorAll('.invalido, .valido').forEach((e) => e.classList.remove('invalido', 'valido'));
  }
}

/** Indicador de fortaleza de contraseña */
export function medidorPassword(input: HTMLInputElement, cont: HTMLElement) {
  const reqs: [string, (v: string) => boolean][] = [
    ['8+ caracteres', (v) => v.length >= 8],
    ['Mayúscula', (v) => /[A-Z]/.test(v)],
    ['Minúscula', (v) => /[a-z]/.test(v)],
    ['Número', (v) => /\d/.test(v)],
    ['Símbolo', (v) => /[^A-Za-z0-9]/.test(v)],
  ];
  const pintar = () => {
    const v = input.value;
    const n = reqs.filter(([, f]) => f(v)).length;
    const colores = ['bg-slate-200 dark:bg-white/10', 'bg-rose-500', 'bg-rose-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500'];
    const textos = ['', 'Muy débil', 'Débil', 'Regular', 'Buena', 'Segura'];
    cont.innerHTML = `<div class="flex gap-1">${[1, 2, 3, 4, 5].map((i) => `<span class="h-1.5 flex-1 rounded-full ${i <= n ? colores[n] : colores[0]}"></span>`).join('')}</div>
      <div class="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">${reqs
        .map(([t, f]) => `<span class="${f(v) ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}">${f(v) ? '✓' : '○'} ${t}</span>`)
        .join('')}${v ? `<span class="ml-auto font-semibold">${textos[n]}</span>` : ''}</div>`;
  };
  input.addEventListener('input', pintar);
  pintar();
}

/** Botón mostrar/ocultar contraseña: <button data-ver="idInput"> */
export function activarVerPassword(root: ParentNode = document) {
  root.querySelectorAll<HTMLButtonElement>('[data-ver]').forEach((b) =>
    b.addEventListener('click', () => {
      const inp = document.getElementById(b.dataset.ver!) as HTMLInputElement;
      const ver = inp.type === 'password';
      inp.type = ver ? 'text' : 'password';
      b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
      b.querySelector('.ic-ver')?.classList.toggle('hidden', ver);
      b.querySelector('.ic-ocultar')?.classList.toggle('hidden', !ver);
    }),
  );
}
