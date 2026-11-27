# AylluPlay · Gestión de Eventos Deportivos y Comunitarios

**AylluPlay** = *Ayllu* (comunidad, en quechua) + *Play* (jugar).
Sistema web para organizar campeonatos, faenas, ferias, chocolatadas, maratones y reuniones de la comunidad.

| Capa | Tecnología |
|---|---|
| Frontend | **Astro 6** + **Tailwind CSS 4** (tema claro / oscuro) |
| Backend | **Node.js 24** + Express 5 (API REST, JWT, bcrypt, validación con Zod) |
| Base de datos | **MySQL / MariaDB** (XAMPP) — `eventos_db` |

---

## 1. Requisitos

- Node.js **24** o superior (`node -v`)
- XAMPP (MySQL/MariaDB encendido) o MySQL 8

## 2. Base de datos

1. Abre XAMPP y enciende **MySQL**.
2. Entra a **phpMyAdmin** → pestaña **Importar** → elige `database/eventos_db.sql` → **Continuar**.
   (o por consola: `mysql -u root < database/eventos_db.sql`)

El script crea la BD `eventos_db`, todas las tablas y datos de ejemplo.

## 3. Backend (API) — puerto 4000

```bash
cd backend
npm install
copy .env.example .env      # en Linux/Mac: cp .env.example .env
npm run dev
```

Revisa en `.env` el usuario y contraseña de MySQL (en XAMPP por defecto: `root` sin contraseña).
Comprueba que funcione en: http://localhost:4000/api/health

## 4. Frontend — puerto 4321

En otra terminal:

```bash
cd frontend
npm install
copy .env.example .env      # en Linux/Mac: cp .env.example .env
npm run dev
```

Abre **http://localhost:4321**

## 5. Cuentas de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@aylluplay.pe | Admin123* |
| Usuario | usuario@aylluplay.pe | Usuario123* |

En la pantalla de login hay botones para entrar con cada una en un clic.

---

## Roles y permisos

| Acción | Usuario | Administrador |
|---|:---:|:---:|
| Registrarse / iniciar sesión | ✔ | ✔ |
| Crear eventos (borrador o publicado) | ✔ | ✔ |
| Inscribir participantes y registrar equipos | ✔ (quedan *pendientes*) | ✔ (quedan *confirmados*) |
| Enviar reclamos, observaciones y sugerencias | ✔ | ✔ |
| Editar, reprogramar, cambiar estado y eliminar eventos | ✘ | ✔ |
| Confirmar / rechazar inscripciones, marcar asistencia, editar y eliminar participantes | ✘ | ✔ |
| Editar y eliminar equipos | ✘ | ✔ |
| Programar partidos y registrar resultados | ✘ | ✔ |
| Responder y eliminar reclamos | ✘ | ✔ |
| Gestionar usuarios (rol, activar/desactivar, eliminar) | ✘ | ✔ |

Los permisos se validan **en el backend** (no solo ocultando botones). Los usuarios no administradores ven el DNI y celular de terceros enmascarados (`•••••548`).

## Validaciones principales (frontend + backend)

- **Nombres y apellidos:** solo letras (tildes y ñ permitidas). Los números se bloquean al escribir.
- **DNI:** solo números, **exactamente 8 dígitos**; las letras no se pueden escribir. No se repite.
- **Celular:** 9 dígitos y empieza con 9.
- **Correo:** formato válido y único.
- **Contraseña:** mínimo 8 caracteres, mayúscula, minúscula, número y símbolo; con medidor de seguridad y confirmación.
- **Eventos:** fecha no pasada, fin ≥ inicio, hora fin > hora inicio (mismo día), cierre de inscripciones ≤ fecha de inicio, capacidad 1–10 000, imagen JPG/PNG/WEBP máx. 5 MB.
- **Inscripciones:** no se repite el DNI en un mismo evento, respeta capacidad, cupo del equipo y fecha de cierre.
- **Reclamos:** asunto 5–120 y descripción 15–1000 caracteres; el admin debe escribir respuesta para cerrar un caso.

## Pantallas

Login · Registro · Inicio (dashboard) · Eventos (filtros, pestañas por tipo, favoritos, exportar) · Crear/Editar evento (pasos + vista previa en vivo) · Detalle del evento (agregar a calendario .ics, compartir, WhatsApp, mapa) · Calendario (mes/semana, programación de partidos, gestión de horarios con detección de cruces, reprogramar) · Participantes (tabla paginada, acciones del admin) · Equipos · Resultados y reportes (tabla de posiciones, fixture, gráficos, PDF/Excel/compartir) · Reclamos y observaciones · Usuarios (admin) · Configuración (perfil, contraseña, tema).

## Mejoras de diseño emocional (Práctica 19 · 3 niveles de Norman)

| Nivel | Ajuste aplicado | Dónde |
|---|---|---|
| Visceral | Portadas de evento con degradado suave del color de cada tipo (antes: bloque azul oscuro idéntico) | `lib/ui.ts` → `portada()`, `styles/global.css` |
| Visceral | Un solo color fuerte por zona: "Editar" ya no es naranja en cada tarjeta; sin botón "Crear evento" duplicado en Inicio/Eventos; barra de desarrollo de Astro oculta | `lib/eventos.ts`, `Topbar.astro`, `astro.config.mjs` |
| Conductual | Panel "¿Qué sigue?" al publicar o guardar un evento (difundir, inscribir, calendario) | `eventos/detalle.astro`, `EventoForm.astro` |
| Conductual | Eventos cerrados, llenos o ya realizados se avisan antes de llenar el formulario (botón "Cerrado", opciones deshabilitadas) | `lib/eventos.ts` → `inscripcionAbierta()`, `participantes.astro` |
| Conductual | Confirmación con línea de estado (Registrada → En revisión → Confirmada), filtro "Mis inscripciones" y aviso en la campana cuando el admin confirma o rechaza | `participantes.astro`, `routes/participantes.js`, `routes/stats.js` |
| Conductual | El admin confirma/rechaza pendientes con un clic (✓ / ✗) sin abrir el menú ⋯ | `participantes.astro` |
| Reflexivo | Constancia de inscripción imprimible / PDF con código `AP-EEE-NNNNN` | `lib/constancia.ts` |

No requiere cambios en la base de datos.

## Accesibilidad y uso sencillo

- **Modo fácil** (botón arriba, activo por defecto para usuarios): letra más grande, menú con 5 opciones, inicio con 4 botones grandes ("Ver eventos", "Inscribir a una persona", "Mis inscripciones", "Crear un evento") y sin filtros, exportaciones ni gráficos. El administrador empieza en **modo completo**. Código: `lib/modo.ts` y la clase `.avanzado`.
- **Idioma completo (español / quechua):** `lib/i18n.ts` traduce *todo* el texto de la interfaz, incluso el que se agrega después (tarjetas, tablas, modales, alertas y mensajes del servidor). El diccionario está en `src/i18n/qu-extra.json` (~850 frases, más plantillas con números y fechas). Lo que escriben los usuarios (nombres de eventos, lugares, personas) no se traduce. ⚠ Es una traducción de referencia: hay que validarla con un hablante de quechua chanka.
- **Alertas:** cada acción muestra una alerta grande arriba al centro, con ícono, sonido y vibración: verde "¡Listo!" y roja "Hay un problema", que explica qué campo corregir. Las de error se quedan 9 s o hasta pulsar "Entendido", y también aparecen encima de los modales.
- **Sonido al pulsar botones:** un "toc" corto y suave. Se puede apagar en Configuración → Sonido y vibración.

## Cambiar el nombre de la app

Edita `frontend/src/lib/config.ts` → objeto `APP`.

## Estructura

```
aylluplay/
├── database/eventos_db.sql
├── backend/
│   └── src/ (server.js, db.js, validators.js, middleware/, routes/)
└── frontend/
    └── src/ (pages/, layouts/, components/, lib/, styles/global.css)
```
