// =====================================================================
//  Micro-copywriting humanizado para excepciones (Actividad 23)
//  Cada mensaje responde tres preguntas: ¿qué pasó?, ¿por qué importa?
//  y ¿qué puedo hacer ahora? Sin culpar a la persona ni usar jerga.
//  Los textos del servidor que llegan "técnicos" se cambian aquí, en un
//  solo lugar, antes de mostrarse (api.ts → humanizar()).
// =====================================================================

/** Registro de cambios: mensaje anterior → mensaje humanizado y dónde aparece */
export const MICROCOPY: { donde: string; antes: string; ahora: string }[] = [
  {
    donde: 'Cualquier pantalla · el servidor no responde',
    antes: 'No se pudo conectar con el servidor. Verifica que el backend esté encendido.',
    ahora: 'No pudimos comunicarnos con AylluPlay. Revisa tu conexión a internet; lo que escribiste sigue aquí y puedes volver a intentarlo.',
  },
  {
    donde: 'Cualquier pantalla · fallo interno (500)',
    antes: 'Error interno del servidor',
    ahora: 'Algo falló de nuestro lado y el cambio no se guardó. No es tu culpa: inténtalo de nuevo en unos segundos.',
  },
  {
    donde: 'Cualquier pantalla · base de datos apagada (503)',
    antes: 'No se pudo conectar a la base de datos. ¿Está encendido MySQL?',
    ahora: 'El sistema está en pausa por un momento y no pudo leer los datos. Nada se perdió: vuelve a intentarlo en unos minutos.',
  },
  {
    donde: 'Inscripciones y registro · dato repetido (409)',
    antes: 'El registro ya existe',
    ahora: 'Ya existe un registro con esos datos (por ejemplo, el mismo DNI o correo). Revisa si ya estaba inscrito o usa otro dato.',
  },
  {
    donde: 'Inicio de sesión · datos incorrectos',
    antes: 'Correo o contraseña incorrectos',
    ahora: 'El correo o la contraseña no coinciden. Revisa que estén bien escritos (las mayúsculas cuentan) e inténtalo otra vez.',
  },
  {
    donde: 'Cualquier pantalla · sesión vencida',
    antes: 'Tu sesión expiró. Vuelve a iniciar sesión.',
    ahora: 'Por seguridad cerramos tu sesión tras un tiempo sin uso. Ingresa de nuevo y continúa donde te quedaste.',
  },
  {
    donde: 'Usuarios, estados y resultados · acción no permitida (403)',
    antes: 'Solo el administrador puede realizar esta acción',
    ahora: 'Esta acción la realiza solo el administrador. Si la necesitas, envíale una observación desde Reclamos.',
  },
  {
    donde: 'Menú y enlaces · sección solo para administrador',
    antes: 'Esa sección es solo para el administrador',
    ahora: 'Esa sección es solo para el administrador. Te trajimos al inicio para que sigas trabajando.',
  },
  {
    donde: 'Detalle de evento · evento inexistente (404)',
    antes: 'Evento no encontrado',
    ahora: 'No encontramos este evento: puede que lo hayan eliminado o que el enlace esté incompleto. Búscalo en la lista de eventos.',
  },
  {
    donde: 'Eventos · búsqueda sin coincidencias',
    antes: 'No se encontraron eventos con esos filtros.',
    ahora: 'No encontramos eventos con esa búsqueda. Prueba con otra palabra o quita algunos filtros.',
  },
  {
    donde: 'Formularios · campo obligatorio vacío',
    antes: 'Este campo es obligatorio',
    ahora: 'Completa este dato para continuar',
  },
  {
    donde: 'Formularios · DNI incompleto',
    antes: 'El DNI debe tener 8 dígitos',
    ahora: 'El DNI tiene 8 números; te faltan 3  (se calcula según lo escrito)',
  },
  {
    donde: 'Formularios · celular mal escrito',
    antes: 'Debe tener 9 dígitos y empezar con 9',
    ahora: 'El celular empieza con 9 (ejemplo: 987654321)  ·  El celular tiene 9 números; te faltan 2',
  },
  {
    donde: 'Formularios · correo mal escrito',
    antes: 'Ingresa un correo válido (ej. nombre@correo.com)',
    ahora: 'Al correo le falta la @ (ejemplo: nombre@correo.com)  ·  Al correo le falta el final después de la @ (ejemplo: @gmail.com)',
  },
  {
    donde: 'Formularios · varios errores al enviar',
    antes: 'Hay 3 datos por corregir. Revisa los campos marcados en rojo.',
    ahora: 'Faltan 3 datos para continuar. Te llevamos al primero marcado en rojo.',
  },
  {
    donde: 'Formularios · fecha pasada',
    antes: 'No puede ser una fecha pasada',
    ahora: 'Esa fecha ya pasó: elige hoy o una fecha futura',
  },
];

/** Mensajes técnicos del servidor → mensajes humanos (se aplica a todo lo que devuelve la API) */
const REEMPLAZOS: Record<string, string> = {
  'Error interno del servidor': MICROCOPY[1].ahora,
  'No se pudo conectar a la base de datos. ¿Está encendido MySQL?': MICROCOPY[2].ahora,
  'El registro ya existe': MICROCOPY[3].ahora,
  'Correo o contraseña incorrectos': MICROCOPY[4].ahora,
  'Sesión expirada, vuelve a iniciar sesión': MICROCOPY[5].ahora,
  'Debes iniciar sesión': MICROCOPY[5].ahora,
  'Solo el administrador puede realizar esta acción': MICROCOPY[6].ahora,
  'Evento no encontrado': MICROCOPY[8].ahora,
  'Ruta no encontrada': 'Esa dirección no existe en AylluPlay. Vuelve al inicio o usa el buscador.',
  'JSON inválido': 'Los datos llegaron incompletos. Vuelve a enviar el formulario.',
  'Ocurrió un error': 'Algo no salió como esperábamos. Inténtalo de nuevo; si sigue pasando, avísanos desde Reclamos.',
};

export const MSJ_SIN_CONEXION = MICROCOPY[0].ahora;
export const MSJ_SESION = MICROCOPY[5].ahora;

export function humanizar(status: number, mensaje: string): string {
  if (REEMPLAZOS[mensaje]) return REEMPLAZOS[mensaje];
  if (status >= 500 && /error|fall|exception|sql|stack/i.test(mensaje)) return MICROCOPY[1].ahora;
  return mensaje;
}

/** Envío guardado en la cola sin conexión: no es un error, se informa como aviso */
export const MSJ_EN_COLA = 'Estás sin conexión. Guardamos lo que enviaste en este dispositivo y se enviará solo cuando vuelva la red.';
