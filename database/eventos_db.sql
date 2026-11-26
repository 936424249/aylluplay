-- =====================================================================
--  AylluPlay · Sistema de Gestión de Eventos Deportivos y Comunitarios
--  Base de datos: eventos_db   (MySQL 8 / MariaDB 10.4+ · XAMPP)
-- =====================================================================
SET NAMES utf8mb4;
DROP DATABASE IF EXISTS eventos_db;
CREATE DATABASE eventos_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eventos_db;

-- ---------------------------------------------------------------------
-- Usuarios: rol 'admin' (gestiona todo) y 'usuario' (solo crea)
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  nombres       VARCHAR(60)  NOT NULL,
  apellidos     VARCHAR(60)  NOT NULL,
  dni           CHAR(8)      NOT NULL UNIQUE,
  email         VARCHAR(120) NOT NULL UNIQUE,
  telefono      CHAR(9)      NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  rol           ENUM('admin','usuario') NOT NULL DEFAULT 'usuario',
  activo        TINYINT(1)   NOT NULL DEFAULT 1,
  creado_en     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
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
  cierre_inscripciones DATE NULL,
  imagen               VARCHAR(255) NULL,
  registro_publico     TINYINT(1) NOT NULL DEFAULT 1,
  notificaciones       TINYINT(1) NOT NULL DEFAULT 1,
  estado               ENUM('borrador','publicado','en_curso','finalizado','cancelado') NOT NULL DEFAULT 'publicado',
  contacto_nombre      VARCHAR(120) NOT NULL,
  contacto_telefono    CHAR(9) NOT NULL,
  contacto_email       VARCHAR(120) NOT NULL,
  creado_por           INT NOT NULL,
  creado_en            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en       DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_evento_usuario FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_evento_fecha (fecha_inicio),
  INDEX idx_evento_tipo (tipo)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Equipos de un evento
-- ---------------------------------------------------------------------
CREATE TABLE equipos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  evento_id      INT NOT NULL,
  nombre         VARCHAR(80) NOT NULL,
  delegado       VARCHAR(120) NULL,
  max_jugadores  INT NOT NULL DEFAULT 18,
  creado_en      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_equipo_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  UNIQUE KEY uq_equipo (evento_id, nombre)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Participantes / inscripciones
-- ---------------------------------------------------------------------
CREATE TABLE participantes (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  evento_id      INT NOT NULL,
  equipo_id      INT NULL,
  nombres        VARCHAR(60) NOT NULL,
  apellidos      VARCHAR(60) NOT NULL,
  dni            CHAR(8) NOT NULL,
  telefono       CHAR(9) NOT NULL,
  categoria      ENUM('jugador','delegado','preparador','voluntario','asistente') NOT NULL DEFAULT 'jugador',
  estado         ENUM('pendiente','confirmado','rechazado') NOT NULL DEFAULT 'pendiente',
  asistio        TINYINT(1) NOT NULL DEFAULT 0,
  registrado_por INT NULL,
  creado_en      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_part_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  CONSTRAINT fk_part_equipo FOREIGN KEY (equipo_id) REFERENCES equipos(id) ON DELETE SET NULL,
  CONSTRAINT fk_part_usuario FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE SET NULL,
  UNIQUE KEY uq_part_dni (evento_id, dni)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Partidos (programación y resultados)
-- ---------------------------------------------------------------------
CREATE TABLE partidos (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  evento_id       INT NOT NULL,
  jornada         INT NOT NULL DEFAULT 1,
  local_id        INT NOT NULL,
  visitante_id    INT NOT NULL,
  fecha           DATE NOT NULL,
  hora            TIME NOT NULL,
  lugar           VARCHAR(150) NULL,
  goles_local     INT NULL,
  goles_visitante INT NULL,
  jugado          TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_partido_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  CONSTRAINT fk_partido_local FOREIGN KEY (local_id) REFERENCES equipos(id) ON DELETE CASCADE,
  CONSTRAINT fk_partido_visit FOREIGN KEY (visitante_id) REFERENCES equipos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Reclamos y observaciones
-- ---------------------------------------------------------------------
CREATE TABLE reclamos (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id     INT NOT NULL,
  evento_id      INT NULL,
  tipo           ENUM('reclamo','observacion','sugerencia') NOT NULL,
  asunto         VARCHAR(120) NOT NULL,
  descripcion    VARCHAR(1000) NOT NULL,
  prioridad      ENUM('baja','media','alta') NOT NULL DEFAULT 'media',
  estado         ENUM('pendiente','en_revision','resuelto','rechazado') NOT NULL DEFAULT 'pendiente',
  respuesta      VARCHAR(1000) NULL,
  creado_en      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  respondido_en  DATETIME NULL,
  CONSTRAINT fk_reclamo_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_reclamo_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- =====================================================================
--  DATOS DE EJEMPLO
--  admin@aylluplay.pe   / Admin123*     (administrador)
--  usuario@aylluplay.pe / Usuario123*   (usuario)
-- =====================================================================
INSERT INTO usuarios (nombres, apellidos, dni, email, telefono, password_hash, rol) VALUES
('Carlos', 'Méndez Quispe', '45871236', 'admin@aylluplay.pe',   '987654321', '$2b$10$EiqmOpUSoXb19aQ8nbd0GOfME55mKVjIv.vH.K3JEC9a0FUBOGmF6', 'admin'),
('María',  'Huamán Ccori',  '72145896', 'usuario@aylluplay.pe', '912345678', '$2b$10$8Rw6Hfc2FQDIvBPfYZdLW.1jfIggZzl0ssZMm21ingAJo6jnS8SJ6', 'usuario');

INSERT INTO eventos (nombre, tipo, descripcion, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar, capacidad, unidad_capacidad, cierre_inscripciones, estado, contacto_nombre, contacto_telefono, contacto_email, creado_por) VALUES
('Campeonato Comunal Fútbol 11', 'deportivo', 'Torneo de fútbol 11 dirigido a los equipos de la comunidad, con el objetivo de fomentar el deporte, la integración vecinal y la sana competencia.', '2026-11-14', '2026-12-19', '09:00', '18:00', 'Estadio Municipal – Tamburco', 16, 'equipos', '2026-11-12', 'en_curso', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Torneo de Vóley Interbarrios', 'deportivo', 'Campeonato de vóley mixto entre los barrios del distrito para promover la actividad física y la convivencia.', '2026-11-21', '2026-12-05', '18:00', '21:00', 'Coliseo Comunal – Villa Norte', 12, 'equipos', '2026-11-19', 'publicado', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Maratón por la Comunidad', 'recreativo', 'Carrera recreativa y saludable de 5K y 10K para promover el deporte y el bienestar comunitario.', '2026-11-28', '2026-11-28', '07:00', '11:00', 'Plaza Principal – Abancay', 300, 'personas', '2026-11-25', 'publicado', 'María Huamán', '912345678', 'usuario@aylluplay.pe', 2),
('Reunión de organizadores', 'reunion', 'Reunión de coordinación con los delegados de todos los equipos para revisar el fixture y el reglamento.', '2026-11-13', '2026-11-13', '19:00', '21:00', 'Local Comunal – Barrio Central', 40, 'personas', NULL, 'publicado', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Feria Cultural Apurimeña', 'cultural', 'Muestra de danzas, música y gastronomía típica de la región con la participación de las asociaciones culturales.', '2026-12-06', '2026-12-06', '10:00', '19:00', 'Parque Central – Tamburco', 400, 'personas', '2026-12-03', 'publicado', 'María Huamán', '912345678', 'usuario@aylluplay.pe', 2),
('Chocolatada Navideña 2026', 'solidario', 'Actividad solidaria dirigida a los niños y familias de la comunidad, con entrega de juguetes y chocolate caliente.', '2026-12-20', '2026-12-20', '16:00', '19:00', 'Plaza Principal – Centro Comunal', 500, 'personas', '2026-12-15', 'publicado', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1),
('Faena comunal de limpieza', 'comunitario', 'Jornada de limpieza y arborización de las áreas verdes del barrio con participación de todas las familias.', '2026-11-22', '2026-11-22', '08:00', '12:00', 'Parque Las Flores – Barrio Alto', 120, 'personas', '2026-11-20', 'publicado', 'María Huamán', '912345678', 'usuario@aylluplay.pe', 2),
('Campeonato de Ajedrez Escolar', 'recreativo', 'Torneo de ajedrez para estudiantes de primaria y secundaria de la comunidad.', '2026-10-17', '2026-10-18', '09:00', '17:00', 'Biblioteca Municipal', 64, 'personas', '2026-10-15', 'finalizado', 'Carlos Méndez', '987654321', 'admin@aylluplay.pe', 1);

INSERT INTO equipos (evento_id, nombre, delegado, max_jugadores) VALUES
(1, 'C.D. Los Pinos', 'Renato Ccahuana', 18),
(1, 'Juventud Central', 'Luis Quispe', 18),
(1, 'Unión Comunal', 'José Vargas', 18),
(1, 'Deportivo Tamburco', 'Diego Soto', 18),
(1, 'Atlético Mirador', 'Álvaro Tapia', 18),
(1, 'Real San Miguel', 'Jhonatan Ayala', 18),
(2, 'Las Águilas', 'Camila Paredes', 12),
(2, 'Villa Norte Vóley', 'Rosa Pillco', 12);

INSERT INTO participantes (evento_id, equipo_id, nombres, apellidos, dni, telefono, categoria, estado, asistio, registrado_por, creado_en) VALUES
(1, 2, 'Luis Alberto', 'Quispe Valdez', '73264518', '987654321', 'delegado', 'confirmado', 1, 1, '2026-11-02 10:00:00'),
(1, 1, 'Renato Pablo', 'Ccahuana Ríos', '74896325', '912345678', 'delegado', 'confirmado', 1, 1, '2026-11-02 11:20:00'),
(1, 3, 'José Miguel', 'Vargas Condori', '73659874', '934221009', 'delegado', 'pendiente', 0, 2, '2026-11-03 09:15:00'),
(1, 4, 'María Elena', 'Huamán Quispe', '75123098', '989776543', 'preparador', 'confirmado', 1, 1, '2026-11-03 16:40:00'),
(1, 1, 'Diego Rafael', 'Soto Ramírez', '74568932', '930112233', 'jugador', 'confirmado', 1, 2, '2026-11-04 08:30:00'),
(1, 6, 'Álvaro César', 'Tapia Salcedo', '73987456', '986445210', 'jugador', 'rechazado', 0, 1, '2026-11-04 12:00:00'),
(1, 5, 'Camila Sofía', 'Paredes Lima', '73321045', '915667890', 'preparador', 'confirmado', 1, 1, '2026-11-05 14:10:00'),
(1, 6, 'Jhonatan Luis', 'Ayala Quispe', '74219876', '972334567', 'jugador', 'pendiente', 0, 2, '2026-11-05 18:25:00'),
(1, 2, 'Edwin Raúl', 'Pillco Huaraca', '70451236', '965874123', 'jugador', 'confirmado', 1, 1, '2026-11-06 10:05:00'),
(1, 3, 'Kevin Andrés', 'Chipana Sulca', '71236548', '954123678', 'jugador', 'confirmado', 0, 1, '2026-11-06 11:45:00'),
(1, 4, 'Brayan Omar', 'Ccori Palomino', '72365412', '943216587', 'jugador', 'confirmado', 1, 2, '2026-11-07 09:00:00'),
(1, 5, 'Fredy Iván', 'Taipe Alarcón', '76541239', '921456783', 'jugador', 'pendiente', 0, 2, '2026-11-07 15:30:00'),
(2, 7, 'Rosa Isabel', 'Pillco Mamani', '72589631', '976543218', 'delegado', 'confirmado', 0, 1, '2026-11-05 17:00:00'),
(2, 8, 'Lucía Fernanda', 'Rojas Gutiérrez', '73698521', '963258741', 'jugador', 'pendiente', 0, 2, '2026-11-06 19:20:00'),
(3, NULL, 'Andrés Felipe', 'Cáceres Molina', '70125896', '958741236', 'asistente', 'confirmado', 0, 2, '2026-11-07 07:45:00'),
(3, NULL, 'Gabriela Paola', 'Serrano Inca', '71478523', '947852369', 'asistente', 'confirmado', 0, 2, '2026-11-08 08:10:00'),
(6, NULL, 'Elena Maribel', 'Contreras Puma', '72014785', '936985214', 'voluntario', 'confirmado', 0, 1, '2026-11-08 12:00:00'),
(7, NULL, 'Pedro Pablo', 'Huillca Rojas', '70896541', '925874136', 'voluntario', 'pendiente', 0, 2, '2026-11-08 16:30:00');

INSERT INTO partidos (evento_id, jornada, local_id, visitante_id, fecha, hora, lugar, goles_local, goles_visitante, jugado) VALUES
(1, 1, 1, 2, '2026-11-14', '09:00', 'Estadio Municipal – Tamburco', 2, 1, 1),
(1, 1, 3, 4, '2026-11-14', '11:00', 'Estadio Municipal – Tamburco', 1, 1, 1),
(1, 1, 5, 6, '2026-11-14', '15:00', 'Estadio Municipal – Tamburco', 0, 2, 1),
(1, 2, 1, 3, '2026-11-21', '09:00', 'Estadio Municipal – Tamburco', NULL, NULL, 0),
(1, 2, 2, 5, '2026-11-21', '11:00', 'Estadio Municipal – Tamburco', NULL, NULL, 0),
(1, 2, 4, 6, '2026-11-21', '15:00', 'Estadio Municipal – Tamburco', NULL, NULL, 0);

INSERT INTO reclamos (usuario_id, evento_id, tipo, asunto, descripcion, prioridad, estado, respuesta, creado_en, respondido_en) VALUES
(2, 1, 'observacion', 'Horario de la jornada 2', 'Sugiero mover el partido de las 15:00 porque coincide con la feria del barrio y muchos jugadores no podrán asistir.', 'media', 'en_revision', NULL, '2026-11-08 18:00:00', NULL),
(2, 3, 'reclamo', 'Falta de puntos de hidratación', 'En la ruta publicada de la maratón no figuran puntos de hidratación entre el km 4 y el km 8.', 'alta', 'resuelto', 'Se agregaron dos puntos de hidratación en el km 5 y km 7. Gracias por el aviso.', '2026-11-07 10:30:00', '2026-11-08 09:00:00');
