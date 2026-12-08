import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'eventos_db',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true, // fechas como 'YYYY-MM-DD' (sin desfase de zona horaria)
  charset: 'utf8mb4',
  // En la nube (TiDB Cloud) la conexión exige cifrado: pon DB_SSL=true en las variables de entorno
  ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
});

export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}