// =====================================================================
//  Actividad práctica 16 · Matriz de cambio de modalidad (voz ⇄ teclado)
//  Se usa en la tabla de la página y en el componente FormularioMultimodal
// =====================================================================

export type ReglaId =
  | 'sin-soporte' | 'permiso' | 'sin-microfono' | 'sin-conexion' | 'ruido' | 'ruido-ambiente'
  | 'silencio' | 'no-entendido' | 'manual-teclado'
  | 'manos-ocupadas' | 'errores-teclado' | 'inactividad' | 'reconexion' | 'manual-voz';

export type Regla = {
  id: ReglaId;
  codigo: string;
  de: 'Voz' | 'Teclado';
  a: 'Voz' | 'Teclado';
  situacion: string;
  deteccion: string;
  tipo: 'Automático' | 'Sugerencia' | 'Manual';
  porque: string;
  titulo: string; // título del aviso que ve el usuario
  mensaje: string; // texto claro del aviso
  reintentar: boolean; // ¿tiene sentido ofrecer "Reintentar voz"?
};

export const REGLAS: Regla[] = [
  // ---------- De VOZ a TECLADO ----------
  {
    id: 'sin-soporte', codigo: 'R1', de: 'Voz', a: 'Teclado', tipo: 'Automático',
    situacion: 'El navegador no tiene reconocimiento de voz (Firefox, Safari antiguo).',
    deteccion: 'No existe window.SpeechRecognition ni webkitSpeechRecognition, o error «language-not-supported».',
    porque: 'La voz nunca podrá funcionar en ese navegador; esperar sería frustrante.',
    titulo: 'Tu navegador no permite dictar',
    mensaje: 'Sigue escribiendo con el teclado o tocando las opciones. Para usar la voz abre AylluPlay en Chrome o Edge.',
    reintentar: false,
  },
  {
    id: 'permiso', codigo: 'R2', de: 'Voz', a: 'Teclado', tipo: 'Automático',
    situacion: 'El usuario no dio permiso al micrófono (o lo bloqueó).',
    deteccion: 'Error «not-allowed» o «service-not-allowed» del reconocedor.',
    porque: 'Sin permiso no entra audio; se pasa al teclado sin borrar nada.',
    titulo: 'No hay permiso para usar el micrófono',
    mensaje: 'Activamos el teclado y conservamos lo que ya ingresaste. Si quieres dictar, permite el micrófono con el ícono del candado en la barra de direcciones y pulsa «Reintentar voz».',
    reintentar: true,
  },
  {
    id: 'sin-microfono', codigo: 'R3', de: 'Voz', a: 'Teclado', tipo: 'Automático',
    situacion: 'No hay micrófono conectado o lo está usando otra aplicación.',
    deteccion: 'Error «audio-capture» del reconocedor o fallo de getUserMedia.',
    porque: 'El hardware no está disponible; el teclado sí.',
    titulo: 'No encontramos un micrófono',
    mensaje: 'Activamos el teclado y tus datos siguen aquí. Conecta un micrófono (o cierra la app que lo usa) y pulsa «Reintentar voz».',
    reintentar: true,
  },
  {
    id: 'sin-conexion', codigo: 'R4', de: 'Voz', a: 'Teclado', tipo: 'Automático',
    situacion: 'Se cae el internet mientras se dicta (Chrome procesa la voz en línea).',
    deteccion: 'Error «network» del reconocedor o evento «offline» del navegador.',
    porque: 'El dictado depende del servidor; el teclado funciona sin conexión.',
    titulo: 'Se perdió la conexión a internet',
    mensaje: 'El dictado necesita internet, así que activamos el teclado. Nada de lo ingresado se perdió.',
    reintentar: true,
  },
  {
    id: 'ruido', codigo: 'R5', de: 'Voz', a: 'Teclado', tipo: 'Automático',
    situacion: 'La voz pierde precisión: hay mucho ruido o se entiende mal.',
    deteccion: '2 resultados seguidos con confianza menor a 55 %.',
    porque: 'Seguir dictando produciría datos equivocados.',
    titulo: 'Hay mucho ruido, no te entiendo bien',
    mensaje: 'Activamos el teclado para evitar datos equivocados. Lo último que escuché quedó guardado abajo por si quieres usarlo.',
    reintentar: true,
  },
  {
    id: 'ruido-ambiente', codigo: 'R6', de: 'Voz', a: 'Teclado', tipo: 'Sugerencia',
    situacion: 'El medidor detecta ruido ambiente alto (estadio, feria, calle).',
    deteccion: 'Nivel de audio mayor a 60 / 100 durante 4 s sin ninguna orden reconocida.',
    porque: 'Es probable que la voz falle, pero el usuario decide.',
    titulo: 'El ambiente está ruidoso',
    mensaje: '¿Prefieres escribir? El teclado será más preciso aquí.',
    reintentar: false,
  },
  {
    id: 'silencio', codigo: 'R7', de: 'Voz', a: 'Teclado', tipo: 'Sugerencia',
    situacion: 'El micrófono está activo pero no se escucha nada.',
    deteccion: '2 errores «no-speech» seguidos (≈ 8 s cada uno).',
    porque: 'Puede que el usuario ya no quiera dictar o el micrófono esté en silencio.',
    titulo: 'No escucho nada',
    mensaje: '¿Quieres seguir con el teclado? También puedes hablar más cerca del micrófono.',
    reintentar: false,
  },
  {
    id: 'no-entendido', codigo: 'R8', de: 'Voz', a: 'Teclado', tipo: 'Sugerencia',
    situacion: 'Se escucha bien, pero las frases no son órdenes válidas.',
    deteccion: '3 frases seguidas que no coinciden con ninguna orden.',
    porque: 'El usuario no conoce las órdenes: se le muestra la ayuda y la opción de escribir.',
    titulo: 'No reconozco esas órdenes',
    mensaje: 'Prueba frases como «nombre Luis» o «categoría jugador», o cambia al teclado.',
    reintentar: false,
  },
  {
    id: 'manual-teclado', codigo: 'R9', de: 'Voz', a: 'Teclado', tipo: 'Manual',
    situacion: 'El usuario decide escribir.',
    deteccion: 'Dice «teclado» o «detener», pulsa el botón Teclado o Alt + K.',
    porque: 'Control y libertad del usuario (Nielsen #3).',
    titulo: 'Teclado activado',
    mensaje: 'Puedes volver a dictar cuando quieras con el botón Voz o Alt + V.',
    reintentar: false,
  },
  // ---------- De TECLADO a VOZ ----------
  {
    id: 'manos-ocupadas', codigo: 'R10', de: 'Teclado', a: 'Voz', tipo: 'Automático',
    situacion: 'El usuario indica que no puede usar las manos (lleva una pelota, cuida a un niño, discapacidad motriz).',
    deteccion: 'Activa el interruptor «Tengo las manos ocupadas».',
    porque: 'La voz es la única opción cómoda; además se leen en voz alta las confirmaciones.',
    titulo: 'Modo manos libres',
    mensaje: 'Dicta tus datos; te confirmaré cada uno en voz alta.',
    reintentar: false,
  },
  {
    id: 'errores-teclado', codigo: 'R11', de: 'Teclado', a: 'Voz', tipo: 'Sugerencia',
    situacion: 'Escribir le cuesta al usuario (pantalla pequeña, dedos grandes, poca práctica).',
    deteccion: '3 errores de validación en el mismo campo.',
    porque: 'Dictar puede ser más fácil; se ofrece sin imponerlo.',
    titulo: '¿Te ayudo a dictarlo?',
    mensaje: 'Parece difícil escribir este dato. Puedes decirlo en voz alta.',
    reintentar: false,
  },
  {
    id: 'inactividad', codigo: 'R12', de: 'Teclado', a: 'Voz', tipo: 'Sugerencia',
    situacion: 'El usuario se detiene con el formulario a medias.',
    deteccion: '25 s sin teclear ni tocar con el foco dentro del formulario incompleto.',
    porque: 'Puede tener las manos ocupadas en ese momento.',
    titulo: '¿Prefieres dictar?',
    mensaje: 'Si tienes las manos ocupadas, puedes completar el formulario con la voz.',
    reintentar: false,
  },
  {
    id: 'reconexion', codigo: 'R13', de: 'Teclado', a: 'Voz', tipo: 'Sugerencia',
    situacion: 'Vuelve el internet después de un cambio por R4.',
    deteccion: 'Evento «online» del navegador.',
    porque: 'La causa del fallo desapareció; se devuelve la opción original.',
    titulo: 'Volvió la conexión',
    mensaje: '¿Quieres volver a dictar?',
    reintentar: false,
  },
  {
    id: 'manual-voz', codigo: 'R14', de: 'Teclado', a: 'Voz', tipo: 'Manual',
    situacion: 'El usuario decide dictar.',
    deteccion: 'Pulsa el botón Voz, el micrófono de un campo o Alt + V.',
    porque: 'Flexibilidad y eficiencia de uso (Nielsen #7).',
    titulo: 'Voz activada',
    mensaje: 'Te escucho. Di por ejemplo «nombre Luis Alberto».',
    reintentar: false,
  },
];

export const REGLA = Object.fromEntries(REGLAS.map((r) => [r.id, r])) as Record<ReglaId, Regla>;

/** Parámetros de detección (se muestran en la página para transparencia) */
export const UMBRALES = {
  confianzaMinima: 0.55,
  bajasSeguidas: 2,
  silenciosSeguidos: 2,
  noEntendidosSeguidos: 3,
  ruidoNivel: 60,
  ruidoMs: 4000,
  erroresTeclado: 3,
  inactividadMs: 25000,
  ventanaConflictoMs: 4000,
};