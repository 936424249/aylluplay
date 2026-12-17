-- =====================================================================
--  AylluPlay · Limpieza de datos de prueba (observaciones de la evaluación heurística)
--  Ejecutar en TiDB Cloud → SQL Editor (o phpMyAdmin), sobre la base eventos_db.
--  1) Muestra primero qué se va a borrar (revisa la lista antes de seguir).
--  2) Corrige el evento «campeonato» (id 9), cuyo nombre y descripción eran genéricos.
--  3) Elimina eventos con nombres de relleno como «qqqqqqqq» (y sus inscritos, equipos y partidos).
-- =====================================================================
USE eventos_db;

-- 1) Vista previa: eventos con una letra repetida 4 veces seguidas (qqqq…) o nombres de prueba
--    (se usa una lista aaaa|bbbb|… porque TiDB no admite referencias \1 en REGEXP)
SELECT id, nombre, descripcion, creado_en
FROM eventos
WHERE LOWER(nombre) REGEXP 'aaaa|bbbb|cccc|dddd|eeee|ffff|gggg|hhhh|iiii|jjjj|kkkk|llll|mmmm|nnnn|oooo|pppp|qqqq|rrrr|ssss|tttt|uuuu|vvvv|wwww|xxxx|yyyy|zzzz' OR LOWER(TRIM(nombre)) IN ('prueba', 'test', 'asd', 'asdasd');

-- 2) Evento 9: nombre y descripción que la comunidad pueda reconocer
UPDATE eventos
SET nombre = 'Campeonato Relámpago de Fútbol – Estadio Maucacalle',
    descripcion = 'Campeonato relámpago de fútbol entre equipos del barrio. Partidos de 2 tiempos de 20 minutos; cada equipo debe presentarse 15 minutos antes con su delegado.'
WHERE id = 9 AND LOWER(TRIM(nombre)) = 'campeonato';

-- 3) Borrado de los eventos de relleno (borra en cascada sus participantes, equipos y partidos)
DELETE FROM eventos
WHERE LOWER(nombre) REGEXP 'aaaa|bbbb|cccc|dddd|eeee|ffff|gggg|hhhh|iiii|jjjj|kkkk|llll|mmmm|nnnn|oooo|pppp|qqqq|rrrr|ssss|tttt|uuuu|vvvv|wwww|xxxx|yyyy|zzzz' OR LOWER(TRIM(nombre)) IN ('prueba', 'test', 'asd', 'asdasd');
