-- =====================================================================
--  AylluPlay · Sistema de Gestión de Eventos Deportivos y Comunitarios
--  Base de datos: eventos_db   (MySQL 8 / MariaDB 10.4+ / XAMPP)
-- =====================================================================
DROP DATABASE IF EXISTS eventos_db;
CREATE DATABASE eventos_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eventos_db;

-- ---------------------------------------------------------------------
-- Usuarios (rol admin: control total · rol usuario: solo crea)
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  nombres        VARCHAR(60)  NOT NULL,
  apellidos      VARCHAR(60)  NOT NULL,
  dni            CHAR(8)      NOT NULL UNIQUE,
  email          VARCHAR(120) NOT NULL UNIQUE,
  telefono       CHAR(9)      NOT NULL,
  password_hash  VARCHAR(100) NOT NULL,
  rol            ENUM('admin','usuario') NOT NULL DEFAULT 'usuario',
  activo         TINYINT(1)   NOT NULL DEFAULT 1,
  creado_en      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Eventos
-- ---------------------------------------------------------------------
CREATE TABLE eventos (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  nombre               VARCHAR(100) NOT NULL,
  tipo                 ENUM('deportivo','recreativo','comunitario','cultural','solidario','reunion') NOT NULL,
  descripcion          VARCHAR(500) NOT NULL,
  fecha_inicio         DATE NOT NULL,
  fecha_fin            DATE NOT NULL,
  hora_inicio          TIME NOT NULL,
  hora_fin             TIME NOT NULL,
  lugar                VARCHAR(150) NOT NULL,
  capacidad            INT NOT NULL,
  unidad_capacidad     ENUM('equipos','personas') NOT NULL DEFAULT 'personas',
  cierre_inscripciones DATE NOT NULL,
  imagen_url           VARCHAR(255) NULL,
  registro_publico     TINYINT(1) NOT NULL DEFAULT 1,
  notificaciones       TINYINT(1) NOT NULL DEFAULT 1,
  estado               ENUM('borrador','publicado','en_curso','finalizado','cancelado') NOT NULL DEFAULT 'publicado',
  contacto_nombre      VARCHAR(120) NOT NULL,
  contacto_telefono    CHAR(9) NOT NULL,
  contacto_email       VARCHAR(120) NOT NULL,
  creado_por           INT NOT NULL,
  creado_en            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en       DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_evento_usuario FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Equipos (por evento)
-- ---------------------------------------------------------------------
CREATE TABLE equipos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  evento_id      INT NOT NULL,
  nombre         VARCHAR(80) NOT NULL,
  max_jugadores  INT NOT NULL DEFAULT 18,
  delegado       VARCHAR(120) NULL,
  creado_en      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_equipo_evento (evento_id, nombre),
  CONSTRAINT fk_equipo_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Participantes / inscripciones
-- ---------------------------------------------------------------------
CREATE TABLE participantes (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  evento_id       INT NOT NULL,
  equipo_id       INT NULL,
  nombres         VARCHAR(60) NOT NULL,
  apellidos       VARCHAR(60) NOT NULL,
  dni             CHAR(8) NOT NULL,
  telefono        CHAR(9) NOT NULL,
  categoria       ENUM('jugador','delegado','preparador','voluntario','asistente') NOT NULL DEFAULT 'jugador',
  estado          ENUM('pendiente','confirmado','rechazado') NOT NULL DEFAULT 'pendiente',
  asistio         TINYINT(1) NOT NULL DEFAULT 0,
  registrado_por  INT NULL,
  creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_participante_evento (evento_id, dni),
  CONSTRAINT fk_part_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  CONSTRAINT fk_part_equipo FOREIGN KEY (equipo_id) REFERENCES equipos(id) ON DELETE SET NULL,
  CONSTRAINT fk_part_usuario FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Partidos (programación y resultados)
-- ---------------------------------------------------------------------
CREATE TABLE partidos (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  evento_id        INT NOT NULL,
  jornada          INT NOT NULL,
  equipo_local     INT NOT NULL,
  equipo_visitante INT NOT NULL,
  fecha            DATE NOT NULL,
  hora             TIME NOT NULL,
  goles_local      INT NULL,
  goles_visitante  INT NULL,
  jugado           TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_partido_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  CONSTRAINT fk_partido_local FOREIGN KEY (equipo_local) REFERENCES equipos(id) ON DELETE CASCADE,
  CONSTRAINT fk_partido_visit FOREIGN KEY (equipo_visitante) REFERENCES equipos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Reclamos y observaciones
-- ---------------------------------------------------------------------
CREATE TABLE reclamos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id     INT NOT NULL,
  evento_id      INT NULL,
  tipo           ENUM('reclamo','observacion','sugerencia') NOT NULL,
  asunto         VARCHAR(100) NOT NULL,
  descripcion    VARCHAR(1000) NOT NULL,
  estado         ENUM('pendiente','en_revision','resuelto','rechazado') NOT NULL DEFAULT 'pendiente',
  respuesta      VARCHAR(1000) NULL,
  creado_en      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  respondido_en  DATETIME NULL,
  CONSTRAINT fk_reclamo_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_reclamo_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- =====================================================================
--  DATOS DE EJEMPLO
--  Admin:   admin@aylluplay.pe    / Admin123*
--  Usuario: usuario@aylluplay.pe  / Usuario123*
-- =====================================================================
INSERT INTO usuarios (nombres, apellidos, dni, email, telefono, password_hash, rol) VALUES
('Carlos', 'Méndez Quispe', '70123456', 'admin@aylluplay.pe',   '987654321', '$2b$10$EiqmOpUSoXb19aQ8nbd0GOfME55mKVjIv.vH.K3JEC9a0FUBOGmF6', 'admin'),
('Rosa',   'Huamán Ccahuana','71234567', 'usuario@aylluplay.pe', '912345678', '$2b$10$8Rw6Hfc2FQDIvBPfYZdLW.1jfIggZzl0ssZMm21ingAJo6jnS8SJ6', 'usuario');

INSERT INTO eventos (nombre, tipo, descripcion, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar, capacidad, unidad_capacidad, cierre_inscripciones, estado, contacto_nombre, contacto_telefono, contacto_email, creado_por) VALUES
('Campeonato Comunal Fútbol 11', 'deportivo', 'Torneo de fútbol 11 dirigido a los equipos de la comunidad, con el objetivo de fomentar el deporte, la integración vecinal y la sana competencia.', '2026-11-14', '2026-12-19', '09:00', '18:00', 'Estadio Municipal - Abancay', 8, 'equipos', '2026-11-12', 'en_curso', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Torneo de Vóley Interbarrios', 'recreativo', 'Vóley mixto entre barrios para promover la integración y la actividad física de jóvenes y adultos.', '2026-11-18', '2026-11-28', '18:00', '21:00', 'Coliseo Comunal - Tamburco', 12, 'equipos', '2026-11-16', 'publicado', 'Rosa Huamán', '912345678', 'usuario@aylluplay.pe', 2),
('Maratón por la Comunidad', 'deportivo', 'Carrera recreativa y saludable de 10K para promover el deporte y el bienestar comunitario.', '2026-11-22', '2026-11-22', '07:00', '11:00', 'Plaza Principal - Abancay', 300, 'personas', '2026-11-20', 'publicado', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Reunión de organizadores', 'reunion', 'Coordinación general de los responsables de cada evento del mes de diciembre.', '2026-11-15', '2026-11-15', '19:00', '21:00', 'Local Comunal - Barrio Central', 30, 'personas', '2026-11-14', 'publicado', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Feria Cultural Apurimeña', 'cultural', 'Feria con danzas, música y gastronomía típica de la región para revalorar nuestras costumbres.', '2026-12-05', '2026-12-06', '10:00', '20:00', 'Parque Micaela Bastidas', 400, 'personas', '2026-12-01', 'publicado', 'Rosa Huamán', '912345678', 'usuario@aylluplay.pe', 2),
('Chocolatada Navideña 2026', 'solidario', 'Actividad solidaria dirigida a los niños y familias de la comunidad con chocolate, panetón y juguetes.', '2026-12-20', '2026-12-20', '16:00', '19:00', 'Plaza Principal - Centro Comunal', 500, 'personas', '2026-12-15', 'publicado', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Faena Comunal de Limpieza', 'comunitario', 'Jornada de limpieza y arborización del río y las áreas verdes del barrio.', '2026-11-29', '2026-11-29', '08:00', '13:00', 'Ribera del río Mariño', 80, 'personas', '2026-11-27', 'borrador', 'Rosa Huamán', '912345678', 'usuario@aylluplay.pe', 2);

INSERT INTO equipos (evento_id, nombre, max_jugadores, delegado) VALUES
(1, 'C.D. Los Pinos', 18, 'Renato Ccahuana'),
(1, 'Juventud Central', 18, 'Luis Quispe'),
(1, 'Unión Comunal', 18, 'María Huamán'),
(1, 'Deportivo Tamburco', 18, 'Diego Soto'),
(1, 'Atlético Mirador', 18, 'Álvaro Tapia'),
(1, 'Real Apurímac', 18, 'Camila Paredes'),
(2, 'Las Águilas', 10, 'Lucía Flores'),
(2, 'Villa Norte', 10, 'Pedro Rojas');

INSERT INTO participantes (evento_id, equipo_id, nombres, apellidos, dni, telefono, categoria, estado, asistio, registrado_por, creado_en) VALUES
(1, 2, 'Luis Alberto', 'Quispe Valdez', '73264518', '987654321', 'delegado', 'confirmado', 1, 1, '2026-11-02 10:00'),
(1, 1, 'Renato Paul', 'Ccahuana Rojas', '74896325', '912345678', 'delegado', 'confirmado', 1, 1, '2026-11-02 11:30'),
(1, 2, 'José Manuel', 'Vargas Condori', '73659874', '934221009', 'jugador', 'pendiente', 0, 2, '2026-11-03 09:15'),
(1, 3, 'María Elena', 'Huamán Quispe', '75123098', '989776543', 'delegado', 'confirmado', 1, 1, '2026-11-03 16:40'),
(1, 4, 'Diego Rafael', 'Soto Ramírez', '74568932', '930112233', 'jugador', 'confirmado', 1, 1, '2026-11-04 08:20'),
(1, 5, 'Álvaro César', 'Tapia Salcedo', '73987456', '986445210', 'jugador', 'rechazado', 0, 2, '2026-11-04 12:10'),
(1, 6, 'Camila Sofía', 'Paredes Lima', '73321045', '915667890', 'preparador', 'confirmado', 1, 1, '2026-11-05 14:00'),
(1, 6, 'Jhonatan Luis', 'Ayala Quispe', '74219876', '972334567', 'jugador', 'pendiente', 0, 2, '2026-11-05 15:30'),
(1, 1, 'Edwin', 'Pumacayo Torres', '72345678', '951234567', 'jugador', 'confirmado', 1, 1, '2026-11-06 09:00'),
(1, 3, 'Kevin', 'Huillca Mamani', '76543210', '963852741', 'jugador', 'confirmado', 0, 1, '2026-11-06 10:45'),
(1, 4, 'Brayan', 'Chipana Sullca', '70987654', '941258963', 'jugador', 'confirmado', 1, 2, '2026-11-07 17:20'),
(1, 5, 'Yeferson', 'Layme Ccorahua', '71456789', '978456123', 'jugador', 'confirmado', 1, 1, '2026-11-08 18:00'),
(2, 7, 'Lucía', 'Flores Arias', '72222333', '999111222', 'delegado', 'confirmado', 0, 2, '2026-11-07 10:00'),
(2, 8, 'Pedro', 'Rojas Alarcón', '73333444', '999333444', 'delegado', 'pendiente', 0, 2, '2026-11-08 11:00'),
(3, NULL, 'Ana Lucía', 'Gutiérrez Pinto', '74444555', '988777666', 'asistente', 'confirmado', 0, 1, '2026-11-08 12:00'),
(3, NULL, 'Marco', 'Salas Ortiz', '75555666', '977666555', 'asistente', 'pendiente', 0, 2, '2026-11-09 08:00'),
(6, NULL, 'Gloria', 'Ccori Huamaní', '76666777', '966555444', 'voluntario', 'confirmado', 0, 1, '2026-11-09 09:00');

INSERT INTO partidos (evento_id, jornada, equipo_local, equipo_visitante, fecha, hora, goles_local, goles_visitante, jugado) VALUES
(1, 1, 1, 2, '2026-11-14', '09:00', 2, 1, 1),
(1, 1, 3, 4, '2026-11-14', '11:00', 1, 1, 1),
(1, 1, 5, 6, '2026-11-14', '15:00', 0, 2, 1),
(1, 2, 1, 3, '2026-11-21', '09:00', NULL, NULL, 0),
(1, 2, 2, 5, '2026-11-21', '11:00', NULL, NULL, 0),
(1, 2, 4, 6, '2026-11-21', '15:00', NULL, NULL, 0);

INSERT INTO reclamos (usuario_id, evento_id, tipo, asunto, descripcion, estado, respuesta, respondido_en) VALUES
(2, 1, 'reclamo', 'Horario del partido inaugural', 'El horario de las 9:00 coincide con la feria dominical; solicitamos evaluar un cambio para la segunda jornada.', 'resuelto', 'Gracias por el aviso. La jornada 2 se mantendrá a las 9:00 pero se coordinó con la municipalidad el acceso.', '2026-11-08 10:00'),
(2, 6, 'sugerencia', 'Puntos de donación', 'Sugiero habilitar un punto de recojo de juguetes en el mercado central.', 'pendiente', NULL, NULL);
