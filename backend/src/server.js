import express from 'express';
import cors from 'cors';
import { pool } from './db.js';
import auth from './routes/auth.js';
import eventos, { UPLOADS } from './routes/eventos.js';
import participantes from './routes/participantes.js';
import equipos from './routes/equipos.js';
import partidos from './routes/partidos.js';
import reclamos from './routes/reclamos.js';
import usuarios from './routes/usuarios.js';
import stats from './routes/stats.js';

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(cors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:4321,http://localhost:4322').split(',').map((o) => o.trim().replace(/\/$/, '')) }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOADS));

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true, app: 'AylluPlay API' });
});

// Prueba de recuperación (Actividad 24): provoca un fallo real 500 para ver la pantalla de ayuda
app.get('/api/health/fallo', () => {
  throw new Error('Fallo simulado para pruebas de recuperación');
});

app.use('/api/auth', auth);
app.use('/api/eventos', eventos);
app.use('/api/participantes', participantes);
app.use('/api/equipos', equipos);
app.use('/api/partidos', partidos);
app.use('/api/reclamos', reclamos);
app.use('/api/usuarios', usuarios);
app.use('/api/stats', stats);

app.use((_req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada' }));

// Manejador de errores (Express 5 captura los errores de funciones async)
app.use((err, _req, res, _next) => {
  if (err.status === 422) return res.status(422).json({ mensaje: err.message, errores: err.errores });
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ mensaje: 'El registro ya existe' });
  if (err.code === 'ECONNREFUSED' || err.code === 'ER_BAD_DB_ERROR' || err.code === 'ER_ACCESS_DENIED_ERROR')
    return res.status(503).json({ mensaje: 'No se pudo conectar a la base de datos. ¿Está encendido MySQL?' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'JSON inválido' });
  console.error(err);
  res.status(500).json({ mensaje: 'Error interno del servidor' });
});

app.listen(PORT, () => console.log(`✅ AylluPlay API escuchando en http://localhost:${PORT}`));
