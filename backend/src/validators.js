import { z } from 'zod';

// ---------- Reglas base (las mismas que usa el frontend) ----------
export const RX = {
  soloLetras: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/,
  dni: /^\d{8}$/,
  telefono: /^9\d{8}$/,
  fecha: /^\d{4}-\d{2}-\d{2}$/,
  hora: /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
};

const txt = (s) => (typeof s === 'string' ? s.trim().replace(/\s+/g, ' ') : s);

const nombrePersona = (campo) =>
  z.preprocess(
    txt,
    z
      .string({ error: `${campo} es obligatorio` })
      .min(2, `${campo} debe tener al menos 2 letras`)
      .max(60, `${campo} no puede superar 60 caracteres`)
      .regex(RX.soloLetras, `${campo} solo puede contener letras (sin números ni símbolos)`),
  );

const dni = z
  .string({ error: 'El DNI es obligatorio' })
  .trim()
  .regex(/^\d*$/, 'El DNI solo puede contener números')
  .regex(RX.dni, 'El DNI debe tener exactamente 8 dígitos');

const telefono = z
  .string({ error: 'El teléfono es obligatorio' })
  .trim()
  .regex(/^\d*$/, 'El teléfono solo puede contener números')
  .regex(RX.telefono, 'El teléfono debe tener 9 dígitos y empezar con 9');

const email = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
  z.email({ error: 'Ingresa un correo electrónico válido' }).max(120, 'Correo demasiado largo'),
);

export const password = z
  .string({ error: 'La contraseña es obligatoria' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(64, 'La contraseña no puede superar 64 caracteres')
  .regex(/[A-Z]/, 'La contraseña debe incluir una letra mayúscula')
  .regex(/[a-z]/, 'La contraseña debe incluir una letra minúscula')
  .regex(/\d/, 'La contraseña debe incluir un número')
  .regex(/[^A-Za-z0-9]/, 'La contraseña debe incluir un símbolo (ej. * ! @ #)');

const bool = z.preprocess((v) => v === true || v === 'true' || v === '1' || v === 1 || v === 'on', z.boolean());

export function hoyLima() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
}

// ---------- Usuarios ----------
export const registroSchema = z
  .object({
    nombres: nombrePersona('El nombre'),
    apellidos: nombrePersona('El apellido'),
    dni,
    email,
    telefono,
    password,
    confirmar: z.string({ error: 'Confirma tu contraseña' }),
    terminos: bool.refine((v) => v, 'Debes aceptar los términos de uso'),
  })
  .refine((d) => d.password === d.confirmar, { path: ['confirmar'], message: 'Las contraseñas no coinciden' });

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'La contraseña es obligatoria' }).min(1, 'La contraseña es obligatoria'),
});

export const perfilSchema = z.object({
  nombres: nombrePersona('El nombre'),
  apellidos: nombrePersona('El apellido'),
  telefono,
});

export const cambioPasswordSchema = z
  .object({ actual: z.string().min(1, 'Ingresa tu contraseña actual'), nueva: password, confirmar: z.string() })
  .refine((d) => d.nueva === d.confirmar, { path: ['confirmar'], message: 'Las contraseñas no coinciden' })
  .refine((d) => d.nueva !== d.actual, { path: ['nueva'], message: 'La nueva contraseña debe ser distinta a la actual' });

// ---------- Eventos ----------
export const TIPOS_EVENTO = ['deportivo', 'recreativo', 'comunitario', 'cultural', 'solidario', 'reunion'];
export const ESTADOS_EVENTO = ['borrador', 'publicado', 'en_curso', 'finalizado', 'cancelado'];

/** Texto de relleno: una letra repetida 4+ veces, menos de 3 letras distintas o una sílaba repetida («asdasdasd») */
export function pareceRelleno(v) {
  const x = String(v ?? '').trim().toLowerCase();
  if (!x) return false;
  const letras = x.replace(/[^a-záéíóúñü]/g, '');
  return /([a-záéíóúñü])\1{3,}/.test(x) || new Set(letras).size < 3 || /^(.{1,3})\1{2,}$/.test(x.replace(/\s/g, ''));
}

export function eventoSchema({ esNuevo }) {
  return z
    .object({
      nombre: z.preprocess(txt, z.string({ error: 'El nombre es obligatorio' }).min(3, 'El nombre debe tener al menos 3 caracteres').max(100, 'Máximo 100 caracteres')),
      tipo: z.enum(TIPOS_EVENTO, { error: 'Selecciona un tipo de evento válido' }),
      descripcion: z.preprocess(txt, z.string({ error: 'La descripción es obligatoria' }).min(10, 'La descripción debe tener al menos 10 caracteres').max(500, 'Máximo 500 caracteres')),
      fecha_inicio: z.string({ error: 'La fecha es obligatoria' }).regex(RX.fecha, 'Fecha inválida'),
      fecha_fin: z.string({ error: 'La fecha de fin es obligatoria' }).regex(RX.fecha, 'Fecha inválida'),
      hora_inicio: z.string({ error: 'La hora de inicio es obligatoria' }).regex(RX.hora, 'Hora inválida'),
      hora_fin: z.string({ error: 'La hora de fin es obligatoria' }).regex(RX.hora, 'Hora inválida'),
      lugar: z.preprocess(txt, z.string({ error: 'El lugar es obligatorio' }).min(3, 'El lugar debe tener al menos 3 caracteres').max(150, 'Máximo 150 caracteres')),
      capacidad: z.coerce.number({ error: 'Capacidad inválida' }).int('La capacidad debe ser un número entero').min(1, 'La capacidad mínima es 1').max(10000, 'La capacidad máxima es 10 000'),
      unidad_capacidad: z.enum(['equipos', 'personas']).default('personas'),
      cierre_inscripciones: z.preprocess((v) => (v === '' || v == null ? null : v), z.string().regex(RX.fecha, 'Fecha inválida').nullable()),
      registro_publico: bool.default(true),
      notificaciones: bool.default(true),
      estado: z.enum(ESTADOS_EVENTO).default('publicado'),
      contacto_nombre: z.preprocess(txt, z.string({ error: 'El nombre de contacto es obligatorio' }).min(3, 'Nombre de contacto muy corto').max(120).regex(RX.soloLetras, 'El nombre de contacto solo puede contener letras')),
      contacto_telefono: telefono,
      contacto_email: email,
      quitar_imagen: bool.optional(),
    })
    .superRefine((d, ctx) => {
      const hoy = hoyLima();
      // [Evaluación heurística H2/H5] No se publican textos de prueba («qqqqqq») ni descripciones que repiten el nombre
      if (pareceRelleno(d.nombre)) ctx.addIssue({ code: 'custom', path: ['nombre'], message: 'Escribe un nombre que la comunidad entienda, por ejemplo «Copa Interbarrios de Vóley»' });
      if (pareceRelleno(d.descripcion)) ctx.addIssue({ code: 'custom', path: ['descripcion'], message: 'La descripción parece de prueba: explica qué se hará y para quién' });
      else if (d.descripcion.trim().toLowerCase() === d.nombre.trim().toLowerCase()) ctx.addIssue({ code: 'custom', path: ['descripcion'], message: 'La descripción no puede ser igual al nombre: explica qué se hará y para quién' });
      if (esNuevo && d.fecha_inicio < hoy) ctx.addIssue({ code: 'custom', path: ['fecha_inicio'], message: 'La fecha del evento no puede ser anterior a hoy' });
      if (d.fecha_fin < d.fecha_inicio) ctx.addIssue({ code: 'custom', path: ['fecha_fin'], message: 'La fecha de fin no puede ser anterior a la de inicio' });
      if (d.fecha_fin === d.fecha_inicio && d.hora_fin.slice(0, 5) <= d.hora_inicio.slice(0, 5))
        ctx.addIssue({ code: 'custom', path: ['hora_fin'], message: 'La hora de fin debe ser posterior a la de inicio' });
      if (d.cierre_inscripciones) {
        if (d.cierre_inscripciones > d.fecha_inicio) ctx.addIssue({ code: 'custom', path: ['cierre_inscripciones'], message: 'El cierre de inscripciones debe ser antes o el mismo día del evento' });
        if (esNuevo && d.cierre_inscripciones < hoy) ctx.addIssue({ code: 'custom', path: ['cierre_inscripciones'], message: 'El cierre de inscripciones no puede ser una fecha pasada' });
      }
    });
}

export const reprogramarSchema = z
  .object({
    fecha_inicio: z.string().regex(RX.fecha, 'Fecha inválida'),
    fecha_fin: z.string().regex(RX.fecha, 'Fecha inválida'),
    hora_inicio: z.string().regex(RX.hora, 'Hora inválida'),
    hora_fin: z.string().regex(RX.hora, 'Hora inválida'),
  })
  .superRefine((d, ctx) => {
    if (d.fecha_inicio < hoyLima()) ctx.addIssue({ code: 'custom', path: ['fecha_inicio'], message: 'No puedes reprogramar a una fecha pasada' });
    if (d.fecha_fin < d.fecha_inicio) ctx.addIssue({ code: 'custom', path: ['fecha_fin'], message: 'La fecha de fin no puede ser anterior a la de inicio' });
    if (d.fecha_fin === d.fecha_inicio && d.hora_fin.slice(0, 5) <= d.hora_inicio.slice(0, 5))
      ctx.addIssue({ code: 'custom', path: ['hora_fin'], message: 'La hora de fin debe ser posterior a la de inicio' });
  });

// ---------- Equipos ----------
export const equipoSchema = z.object({
  evento_id: z.coerce.number().int().positive('Selecciona un evento'),
  nombre: z.preprocess(txt, z.string({ error: 'El nombre del equipo es obligatorio' }).min(3, 'El nombre del equipo debe tener al menos 3 caracteres').max(80, 'Máximo 80 caracteres')),
  delegado: z.preprocess((v) => (txt(v) === '' || v == null ? null : txt(v)), z.string().max(120).regex(RX.soloLetras, 'El delegado solo puede contener letras').nullable()),
  max_jugadores: z.coerce.number().int('Debe ser un número entero').min(5, 'Mínimo 5 jugadores').max(40, 'Máximo 40 jugadores'),
});

// ---------- Participantes ----------
export const CATEGORIAS = ['jugador', 'delegado', 'preparador', 'voluntario', 'asistente'];
export const participanteSchema = z.object({
  evento_id: z.coerce.number().int().positive('Selecciona un evento'),
  equipo_id: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().positive().nullable()),
  nombres: nombrePersona('El nombre'),
  apellidos: nombrePersona('El apellido'),
  dni,
  telefono,
  categoria: z.enum(CATEGORIAS, { error: 'Selecciona una categoría válida' }),
});
export const estadoParticipanteSchema = z.object({
  estado: z.enum(['pendiente', 'confirmado', 'rechazado']).optional(),
  asistio: bool.optional(),
});

// ---------- Partidos ----------
export const partidoSchema = z
  .object({
    evento_id: z.coerce.number().int().positive('Selecciona un evento'),
    jornada: z.coerce.number().int().min(1, 'La jornada mínima es 1').max(60, 'Jornada inválida'),
    local_id: z.coerce.number().int().positive('Selecciona el equipo local'),
    visitante_id: z.coerce.number().int().positive('Selecciona el equipo visitante'),
    fecha: z.string().regex(RX.fecha, 'Fecha inválida'),
    hora: z.string().regex(RX.hora, 'Hora inválida'),
    lugar: z.preprocess((v) => (txt(v) === '' || v == null ? null : txt(v)), z.string().max(150).nullable()),
  })
  .refine((d) => d.local_id !== d.visitante_id, { path: ['visitante_id'], message: 'Un equipo no puede jugar contra sí mismo' });

export const resultadoSchema = z.object({
  goles_local: z.coerce.number({ error: 'Marcador inválido' }).int('Solo números enteros').min(0, 'No puede ser negativo').max(199, 'Marcador demasiado alto'),
  goles_visitante: z.coerce.number({ error: 'Marcador inválido' }).int('Solo números enteros').min(0, 'No puede ser negativo').max(199, 'Marcador demasiado alto'),
});

// ---------- Reclamos ----------
export const reclamoSchema = z.object({
  tipo: z.enum(['reclamo', 'observacion', 'sugerencia'], { error: 'Selecciona el tipo' }),
  evento_id: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().positive().nullable()),
  asunto: z.preprocess(txt, z.string({ error: 'El asunto es obligatorio' }).min(5, 'El asunto debe tener al menos 5 caracteres').max(120, 'Máximo 120 caracteres')),
  descripcion: z.preprocess(txt, z.string({ error: 'La descripción es obligatoria' }).min(15, 'Describe tu caso con al menos 15 caracteres').max(1000, 'Máximo 1000 caracteres')),
  prioridad: z.enum(['baja', 'media', 'alta']).default('media'),
});
export const respuestaReclamoSchema = z.object({
  estado: z.enum(['pendiente', 'en_revision', 'resuelto', 'rechazado']),
  respuesta: z.preprocess((v) => (txt(v) === '' || v == null ? null : txt(v)), z.string().min(5, 'La respuesta debe tener al menos 5 caracteres').max(1000).nullable()),
});

// ---------- Helper ----------
export class ValidationError extends Error {
  constructor(errores) {
    super('Revisa los datos ingresados');
    this.status = 422;
    this.errores = errores;
  }
}

export function validar(schema, data) {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const errores = {};
  for (const issue of r.error.issues) {
    const k = issue.path[0] ?? '_';
    if (!errores[k]) errores[k] = issue.message;
  }
  throw new ValidationError(errores);
}
