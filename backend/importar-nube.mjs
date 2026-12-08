// Importa un archivo .sql en la base de datos de la nube (TiDB Cloud).
// Uso:  node importar-nube.mjs "ruta\del\archivo.sql"
import mysql from 'mysql2/promise';
import fs from 'node:fs';
import readline from 'node:readline/promises';

const archivo = process.argv[2];
if (!archivo || !fs.existsSync(archivo)) {
  console.log('No encuentro el archivo .sql. Uso: node importar-nube.mjs "ruta\\del\\archivo.sql"');
  process.exit(1);
}
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const host = process.env.HOST ?? 'gateway01.us-east-1.prod.aws.tidbcloud.com';
const user = process.env.USUARIO ?? '45rE9c5yuwfcWXf.root';
const password = await rl.question('Contraseña de TiDB: ');
rl.close();

console.log('Conectando con TiDB Cloud...');
const local = process.env.SIN_SSL === 'true';
const con = await mysql.createConnection({
  host, port: Number(process.env.PUERTO ?? 4000), user, password,
  ssl: local ? undefined : { minVersion: 'TLSv1.2', rejectUnauthorized: true },
  multipleStatements: true, charset: 'utf8mb4',
});
// Adapta el volcado de phpMyAdmin a TiDB: TiDB no permite agregar AUTO_INCREMENT con ALTER TABLE,
// así que la clave primaria y el AUTO_INCREMENT se declaran directamente en CREATE TABLE.
let sql = fs.readFileSync(archivo, 'utf8').replace(/\r\n/g, '\n');
sql = sql.replace(/^\s*(CREATE DATABASE|USE |DROP TABLE)[^;]*;\s*$/gim, '');
const autos = [...sql.matchAll(/ALTER TABLE `(\w+)`\s+MODIFY `(\w+)` ([^,;]+?) AUTO_INCREMENT(?:, AUTO_INCREMENT=(\d+))?;/g)];
for (const [stmt, tabla, col] of autos) {
  sql = sql.replace(stmt, '');
  sql = sql.replace(new RegExp('(CREATE TABLE `' + tabla + '` \\([\\s\\S]*?`' + col + '` [^,\\n]*?NOT NULL)(,)'), '$1 AUTO_INCREMENT PRIMARY KEY$2');
  sql = sql.replace(new RegExp('(ALTER TABLE `' + tabla + '`\\s+)ADD PRIMARY KEY \\(`' + col + '`\\);'), '');
  sql = sql.replace(new RegExp('(ALTER TABLE `' + tabla + '`\\s+)ADD PRIMARY KEY \\(`' + col + '`\\),\\s*'), '$1');
}
const tablas = [...sql.matchAll(/CREATE TABLE `(\w+)`/g)].map((m) => '`' + m[1] + '`');
console.log('Preparando la base eventos_db (' + tablas.length + ' tablas)...');
await con.query('CREATE DATABASE IF NOT EXISTS eventos_db');
await con.query('USE eventos_db');
await con.query('SET FOREIGN_KEY_CHECKS = 0');
if (tablas.length) await con.query('DROP TABLE IF EXISTS ' + tablas.join(', '));
console.log('Importando (puede tardar un minuto)...');
await con.query(sql);
await con.query('SET FOREIGN_KEY_CHECKS = 1');
const [r] = await con.query(`SELECT (SELECT COUNT(*) FROM eventos_db.usuarios) usuarios, (SELECT COUNT(*) FROM eventos_db.eventos) eventos,
  (SELECT COUNT(*) FROM eventos_db.equipos) equipos, (SELECT COUNT(*) FROM eventos_db.participantes) participantes,
  (SELECT COUNT(*) FROM eventos_db.partidos) partidos, (SELECT COUNT(*) FROM eventos_db.reclamos) reclamos`);
console.log('¡Listo! Registros en la nube:', r[0]);
await con.end();