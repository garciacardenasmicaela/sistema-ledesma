/**
 * EMERGENCIA: si nadie puede entrar como administrador (se olvidaron todas las claves o se dieron de baja),
 * esto deja una cuenta de administración activa con una clave temporal nueva.
 *   node dist/scripts/recuperar-admin.js [usuario]      (por defecto: admin)
 * Lo corre recuperar_admin.command con doble clic. No borra ni cambia nada más.
 */
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { createConnection } from 'mysql2/promise';
import { join } from 'path';

function leerEnv() {
  const archivo = join(process.cwd(), '.env');
  if (!existsSync(archivo)) return;
  for (const linea of readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*)\s*$/.exec(linea);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

async function main() {
  leerEnv();
  const usuario = (process.argv[2] || 'admin').trim().toLowerCase();
  const db = await createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'ledesma',
  });
  try {
    const clave = `Ledesma-${randomInt(100000, 1000000)}`;
    const hash = await bcrypt.hash(clave, 10);
    const [filas] = await db.query('SELECT id, rol FROM cuentas WHERE usuario = ?', [usuario]);
    const existe = (filas as { id: number; rol: string }[])[0];
    if (existe && existe.rol !== 'admin') {
      console.log(`\n"${usuario}" es una cuenta de ${existe.rol}, no de administración. Probá con otro nombre, por ejemplo: admin2\n`);
      process.exitCode = 1;
      return;
    }
    if (existe) {
      await db.query('UPDATE cuentas SET clave_hash = ?, activa = 1, debe_cambiar_clave = 1 WHERE id = ?', [hash, existe.id]);
    } else {
      await db.query(
        "INSERT INTO cuentas (usuario, clave_hash, rol, nombre_visible, activa, debe_cambiar_clave) VALUES (?, ?, 'admin', 'Administración', 1, 1)",
        [usuario, hash],
      );
    }
    console.log('\n==============================================');
    console.log('  Cuenta de administración lista');
    console.log(`  Usuario: ${usuario}`);
    console.log(`  Clave temporal: ${clave}`);
    console.log('  Al entrar, el sistema pide elegir una clave nueva.');
    console.log('==============================================\n');
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error('\nNo se pudo conectar a la base de datos:', (e as Error).message);
  console.error('Revisá que el sistema (XAMPP o Docker) esté prendido.\n');
  process.exitCode = 1;
});
