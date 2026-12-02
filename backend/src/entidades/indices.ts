import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * Índices pensados para las consultas reales del sistema (listados, estados, vencimientos, calendario).
 * Se crean solos al arrancar si faltan, así las bases ya instaladas también los reciben.
 */
export const INDICES: { tabla: string; nombre: string; columnas: string }[] = [
  { tabla: 'personas', nombre: 'idx_personas_nombre', columnas: 'nombre' },
  { tabla: 'inscripciones', nombre: 'idx_insc_persona_activa', columnas: 'persona_id, activa' },
  { tabla: 'inscripciones', nombre: 'idx_insc_actividad_activa', columnas: 'actividad_id, activa' },
  { tabla: 'inscripciones', nombre: 'idx_insc_activa_servicio', columnas: 'activa, servicio' },
  { tabla: 'inscripciones', nombre: 'idx_insc_activa_vence', columnas: 'activa, vence' },
  { tabla: 'comprobantes', nombre: 'idx_comp_estado_creado', columnas: 'estado, creado_en' },
  { tabla: 'comprobantes', nombre: 'idx_comp_insc_estado', columnas: 'inscripcion_id, estado' },
  { tabla: 'pagos', nombre: 'idx_pagos_fecha', columnas: 'fecha' },
  { tabla: 'pagos', nombre: 'idx_pagos_insc_fecha', columnas: 'inscripcion_id, fecha' },
  { tabla: 'carnets', nombre: 'idx_carnets_persona_activo', columnas: 'persona_id, activo' },
  { tabla: 'alquileres', nombre: 'idx_alq_espacio_fecha', columnas: 'espacio_id, fecha' },
  { tabla: 'alquileres', nombre: 'idx_alq_fecha', columnas: 'fecha' },
  { tabla: 'actividades', nombre: 'idx_act_espacio_activa', columnas: 'espacio_id, activa' },
  { tabla: 'actividades', nombre: 'idx_act_profesor_activa', columnas: 'profesor_id, activa' },
  { tabla: 'solicitudes_profesor', nombre: 'idx_sol_estado', columnas: 'estado, profesor_id' },
  { tabla: 'colegios', nombre: 'idx_colegios_estado', columnas: 'estado' },
  { tabla: 'colegio_alumnos', nombre: 'idx_colalu_colegio', columnas: 'colegio_id' },
];

@Injectable()
export class IndicesService implements OnApplicationBootstrap {
  private readonly log = new Logger('Base de datos');
  constructor(private readonly ds: DataSource) {}

  async onApplicationBootstrap() {
    try {
      // tablas agregadas después de la primera versión (bases ya instaladas)
      await this.ds.query(`CREATE TABLE IF NOT EXISTS alquileres_anuales (
        anio SMALLINT PRIMARY KEY, archivo VARCHAR(255) NOT NULL, cantidad INT NOT NULL,
        realizadas INT NOT NULL, canceladas INT NOT NULL, generado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
      await this.ds.query(`CREATE TABLE IF NOT EXISTS historiales (
        id INT AUTO_INCREMENT PRIMARY KEY, tipo VARCHAR(40) NOT NULL, periodo VARCHAR(40) NOT NULL, titulo VARCHAR(160) NOT NULL,
        desde DATE NOT NULL, hasta DATE NOT NULL, pdf VARCHAR(255) NOT NULL, csv VARCHAR(255) NULL, resumen VARCHAR(500) NOT NULL,
        registros INT NOT NULL DEFAULT 0, generado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_historial (tipo, periodo))`);
      // personas autorizadas por el director (no pagan)
      const [colAut] = await this.ds.query("SHOW COLUMNS FROM personas LIKE 'autorizada_director'");
      if (!colAut) await this.ds.query('ALTER TABLE personas ADD COLUMN autorizada_director TINYINT(1) NOT NULL DEFAULT 0 AFTER tipo_discapacidad');
      // cuota básica mensual por persona (antes se marcaba por actividad)
      const [colCuota] = await this.ds.query("SHOW COLUMNS FROM personas LIKE 'cuota_mes'");
      if (!colCuota) {
        await this.ds.query('ALTER TABLE personas ADD COLUMN cuota_mes TINYINT(1) NOT NULL DEFAULT 0 AFTER autorizada_director');
        await this.ds.query(`UPDATE personas p SET cuota_mes = 1 WHERE EXISTS (
          SELECT 1 FROM inscripciones i WHERE i.persona_id = p.id AND i.activa = 1 AND i.servicio = 'actividad' AND i.pago_mes = 1)`);
        await this.ds.query(`UPDATE inscripciones i JOIN personas p ON p.id = i.persona_id SET i.pago_mes = p.cuota_mes WHERE i.servicio = 'actividad' AND i.activa = 1`);
      }
      await this.ds.query("UPDATE tarifas SET concepto = 'Cuota básica mensual (incluye actividades)' WHERE codigo = 'act' AND concepto = 'Actividades · cuota mensual'");
      // descuentos editables (antes eran fijos en el código)
      await this.ds.query(`CREATE TABLE IF NOT EXISTS descuentos (
        codigo VARCHAR(10) PRIMARY KEY, nombre VARCHAR(80) NOT NULL, pct INT NOT NULL, requisito VARCHAR(200) NOT NULL DEFAULT '',
        activo TINYINT(1) NOT NULL DEFAULT 1, orden INT NOT NULL DEFAULT 0)`);
      await this.ds.query(`INSERT IGNORE INTO descuentos (codigo, nombre, pct, requisito, orden) VALUES
        ('univ', 'Estudiante universitario', 20, 'Certificado de alumno regular', 1),
        ('muni', 'Empleado municipal o jubilado', 50, 'Recibo de sueldo o de jubilación', 2),
        ('libre', 'Carnet sin cargo', 100, 'Autorización del Sr. Director', 3)`);
      // disciplinas: las crea la administración; la primera vez se arman con los nombres de las clases que ya existen
      await this.ds.query(`CREATE TABLE IF NOT EXISTS disciplinas (
        id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(80) NOT NULL UNIQUE, activa TINYINT(1) NOT NULL DEFAULT 1)`);
      const [{ n: hayDisc }] = await this.ds.query('SELECT COUNT(*) AS n FROM disciplinas');
      if (!Number(hayDisc)) await this.ds.query('INSERT IGNORE INTO disciplinas (nombre) SELECT DISTINCT TRIM(nombre) FROM actividades');
      // tarifas: todo en pesos (se dejó de usar el valor U) y cuota de actividades
      const [u] = await this.ds.query("SELECT valor FROM config WHERE clave = 'u_valor'");
      await this.ds.query('UPDATE tarifas SET pesos = ROUND(unidades * ? / 500) * 500, unidades = NULL WHERE unidades IS NOT NULL', [Number(u?.valor ?? 23)]);
      await this.ds.query("INSERT IGNORE INTO tarifas (codigo, concepto, unidades, pesos, orden) VALUES ('act', 'Actividades · cuota mensual', NULL, 7000, 0)");
      await this.ds.query("UPDATE tarifas SET concepto = 'Colonia de verano · 1 chico' WHERE codigo = 'col1' AND concepto LIKE '%1 niño%'");
      await this.ds.query("UPDATE tarifas SET concepto = 'Colonia de verano · cada chico, si van 2 o más hermanos' WHERE codigo = 'colh' AND concepto LIKE '%cada hermano%'");
      // config.valor más largo (textos editables como el mensaje de aviso)
      await this.ds.query('ALTER TABLE config MODIFY valor VARCHAR(500) NOT NULL').catch(() => {});
      // espacios: baja lógica (para no romper actividades y reservas viejas)
      const [col] = await this.ds.query(`SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'espacios' AND COLUMN_NAME = 'activo'`);
      if (!Number(col.n)) await this.ds.query('ALTER TABLE espacios ADD COLUMN activo TINYINT(1) NOT NULL DEFAULT 1');
      const existentes: { t: string; n: string }[] = await this.ds.query(
        'SELECT DISTINCT TABLE_NAME AS t, INDEX_NAME AS n FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE()',
      );
      const ya = new Set(existentes.map((x) => `${x.t}.${x.n}`));
      for (const i of INDICES) {
        if (ya.has(`${i.tabla}.${i.nombre}`)) continue;
        await this.ds.query(`CREATE INDEX ${i.nombre} ON ${i.tabla} (${i.columnas})`);
        this.log.log(`Índice creado: ${i.tabla}(${i.columnas})`);
      }
    } catch (e) {
      // un índice que no se pudo crear no impide que el sistema funcione
      this.log.warn(`No se pudieron revisar los índices: ${(e as Error).message}`);
    }
  }
}
