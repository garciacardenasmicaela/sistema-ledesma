import {
  Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryColumn, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Rol } from '../common/tipos';

/** DECIMAL de MySQL llega como texto: lo pasamos a número */
const decimal = { to: (v?: number | null) => v, from: (v?: string | null) => (v == null ? null : Number(v)) };

export type Servicio = 'actividad' | 'pileta' | 'colonia';
export const DIAS = ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'] as const;

@Entity('config')
export class Config {
  @PrimaryColumn({ type: 'varchar', length: 40 }) clave: string;
  @Column({ type: 'varchar', length: 500 }) valor: string;
}

@Entity('espacios')
export class Espacio {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 80, unique: true }) nombre: string;
  @Column({ type: 'boolean', default: true }) activo: boolean;
}

@Entity('profesores')
export class Profesor {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 10, unique: true }) dni: string;
  @Column({ type: 'varchar', length: 80 }) apellido: string;
  @Column({ type: 'varchar', length: 80 }) nombre: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) telefono: string | null;
  @Column({ type: 'varchar', length: 120, nullable: true }) email: string | null;
  @Column({ type: 'text', nullable: true }) bio: string | null;
  @Column({ type: 'enum', enum: ['municipal', 'externo'] }) tipo: 'municipal' | 'externo';
  @Column({ type: 'enum', enum: ['pendiente', 'aprobado', 'rechazado'], default: 'pendiente' })
  estado: 'pendiente' | 'aprobado' | 'rechazado';
  @Column({ type: 'varchar', length: 255, nullable: true }) foto: string | null;
  @CreateDateColumn({ name: 'creado_en' }) creadoEn: Date;
}

@Entity('actividades')
export class Actividad {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 80 }) nombre: string;
  @Column({ type: 'enum', enum: ['interna', 'externa'] }) tipo: 'interna' | 'externa';
  @Column({ name: 'profesor_id', type: 'int', nullable: true }) profesorId: number | null;
  @ManyToOne(() => Profesor, { nullable: true }) @JoinColumn({ name: 'profesor_id' }) profesor: Profesor | null;
  @Column({ name: 'espacio_id', type: 'int' }) espacioId: number;
  @ManyToOne(() => Espacio) @JoinColumn({ name: 'espacio_id' }) espacio: Espacio;
  /** Se guarda como "Lun,Mie,Vie" */
  @Column({ type: 'simple-array' }) dias: string[];
  @Column({ name: 'hora_desde', type: 'time' }) horaDesde: string;
  @Column({ name: 'hora_hasta', type: 'time' }) horaHasta: string;
  @Column({ type: 'int' }) cupo: number;
  @Column({ type: 'boolean', default: true }) activa: boolean;
}

@Entity('personas')
export class Persona {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 10, unique: true }) dni: string;
  @Column({ type: 'varchar', length: 80 }) apellido: string;
  @Column({ type: 'varchar', length: 80 }) nombre: string;
  @Column({ type: 'varchar', length: 150, nullable: true }) domicilio: string | null;
  @Column({ name: 'obra_social', type: 'varchar', length: 80, nullable: true }) obraSocial: string | null;
  @Column({ name: 'fecha_nacimiento', type: 'date' }) fechaNacimiento: string;
  @Column({ type: 'varchar', length: 30 }) telefono: string;
  @Column({ name: 'telefono_de', type: 'varchar', length: 30, default: 'Titular' }) telefonoDe: string;
  @Column({ type: 'boolean', default: false }) discapacidad: boolean;
  @Column({ name: 'tipo_discapacidad', type: 'varchar', length: 40, nullable: true }) tipoDiscapacidad: string | null;
  /** Persona autorizada por el director: no paga nada (como con certificado de discapacidad). */
  @Column({ name: 'autorizada_director', type: 'boolean', default: false }) autorizadaDirector: boolean;
  /** Pagó la cuota básica de este mes (la pagan todos, incluye las actividades). Se reinicia el 1 de cada mes. */
  @Column({ name: 'cuota_mes', type: 'boolean', default: false }) cuotaMes: boolean;
  @Column({ name: 'certificado_archivo', type: 'varchar', length: 255, nullable: true }) certificadoArchivo: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) foto: string | null;
  @Column({ name: 'creada_en', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' }) creadaEn: string;
  @OneToMany(() => Inscripcion, (i) => i.persona) inscripciones: Inscripcion[];
}

@Entity('inscripciones')
export class Inscripcion {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'persona_id', type: 'int' }) personaId: number;
  @ManyToOne(() => Persona, (p) => p.inscripciones, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'persona_id' }) persona: Persona;
  @Column({ type: 'enum', enum: ['actividad', 'pileta', 'colonia'] }) servicio: Servicio;
  @Column({ name: 'actividad_id', type: 'int', nullable: true }) actividadId: number | null;
  @ManyToOne(() => Actividad, { nullable: true }) @JoinColumn({ name: 'actividad_id' }) actividad: Actividad | null;
  @Column({ type: 'varchar', length: 10, nullable: true }) plan: string | null;
  @Column({ type: 'text', nullable: true }) integrantes: string | null;
  @Column({ type: 'int', default: 1 }) hermanos: number;
  @Column({ type: 'varchar', length: 10, default: '' }) descuento: string;
  @Column({ name: 'descuento_archivo', type: 'varchar', length: 255, nullable: true }) descuentoArchivo: string | null;
  @Column({ name: 'autorizado_por', type: 'varchar', length: 100, nullable: true }) autorizadoPor: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0, transformer: decimal }) importe: number;
  @Column({ name: 'pago_mes', type: 'boolean', default: false }) pagoMes: boolean;
  @Column({ name: 'estado_pago', type: 'enum', enum: ['pendiente', 'ok'], default: 'pendiente' }) estadoPago: 'pendiente' | 'ok';
  @Column({ type: 'date', nullable: true }) vence: string | null;
  @Column({ type: 'boolean', default: true }) activa: boolean;
  @Column({ name: 'creada_en', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' }) creadaEn: string;
  @OneToMany(() => Pago, (p) => p.inscripcion) pagos: Pago[];
}

@Entity('pagos')
export class Pago {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'inscripcion_id', type: 'int' }) inscripcionId: number;
  @ManyToOne(() => Inscripcion, (i) => i.pagos, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'inscripcion_id' }) inscripcion: Inscripcion;
  @Column({ type: 'date' }) fecha: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: decimal }) monto: number;
  @Column({ type: 'varchar', length: 30 }) medio: string;
  @Column({ name: 'comprobante_archivo', type: 'varchar', length: 255, nullable: true }) comprobanteArchivo: string | null;
  @Column({ name: 'registrado_por', type: 'varchar', length: 120, nullable: true }) registradoPor: string | null;
}

@Entity('comprobantes')
export class Comprobante {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'inscripcion_id', type: 'int' }) inscripcionId: number;
  @ManyToOne(() => Inscripcion, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'inscripcion_id' }) inscripcion: Inscripcion;
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: decimal }) monto: number;
  @Column({ type: 'date' }) fecha: string;
  @Column({ type: 'varchar', length: 255 }) archivo: string;
  @Column({ type: 'enum', enum: ['pendiente', 'aprobado', 'rechazado'], default: 'pendiente' })
  estado: 'pendiente' | 'aprobado' | 'rechazado';
  @Column({ type: 'varchar', length: 200, nullable: true }) motivo: string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) mensaje: string | null;
  @Column({ name: 'creado_en', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' }) creadoEn: string;
}

@Entity('carnets')
export class Carnet {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'persona_id', type: 'int' }) personaId: number;
  @ManyToOne(() => Persona, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'persona_id' }) persona: Persona;
  @Column({ type: 'char', length: 16, unique: true }) token: string;
  @Column({ type: 'boolean', default: true }) activo: boolean;
  @CreateDateColumn({ name: 'creado_en' }) creadoEn: Date;
}

@Entity('cuentas')
export class Cuenta {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 50, unique: true }) usuario: string;
  @Column({ name: 'clave_hash', type: 'varchar', length: 100, select: false }) claveHash: string;
  @Column({ type: 'enum', enum: ['admin', 'profesor', 'usuario', 'control'] }) rol: Rol;
  @Column({ name: 'persona_id', type: 'int', nullable: true }) personaId: number | null;
  @Column({ name: 'profesor_id', type: 'int', nullable: true }) profesorId: number | null;
  @Column({ name: 'nombre_visible', type: 'varchar', length: 120 }) nombreVisible: string;
  @Column({ type: 'boolean', default: true }) activa: boolean;
  @Column({ name: 'debe_cambiar_clave', type: 'boolean', default: true }) debeCambiarClave: boolean;
  @CreateDateColumn({ name: 'creada_en' }) creadaEn: Date;
}

@Entity('tarifas')
export class Tarifa {
  @PrimaryColumn({ type: 'varchar', length: 10 }) codigo: string;
  @Column({ type: 'varchar', length: 120 }) concepto: string;
  @Column({ type: 'int', nullable: true }) unidades: number | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true, transformer: decimal }) pesos: number | null;
  @Column({ type: 'int', default: 0 }) orden: number;
}

/** Descuentos que la administración define (ej: "Afiliados a tal gremio · 10 %"). Se dan de baja, no se borran. */
@Entity('descuentos')
export class Descuento {
  @PrimaryColumn({ type: 'varchar', length: 10 }) codigo: string;
  @Column({ type: 'varchar', length: 80 }) nombre: string;
  @Column({ type: 'int' }) pct: number;
  @Column({ type: 'varchar', length: 200, default: '' }) requisito: string;
  @Column({ type: 'boolean', default: true }) activo: boolean;
  @Column({ type: 'int', default: 0 }) orden: number;
}

/** Disciplinas que ofrece el complejo (las crea la administración; los profes eligen de esta lista). */
@Entity('disciplinas')
export class Disciplina {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 80, unique: true }) nombre: string;
  @Column({ type: 'boolean', default: true }) activa: boolean;
}

@Entity('temporadas')
export class Temporada {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'enum', enum: ['pileta', 'colonia'], unique: true }) tipo: 'pileta' | 'colonia';
  @Column({ type: 'varchar', length: 80 }) nombre: string;
  @Column({ type: 'date' }) inicio: string;
  @Column({ type: 'date' }) fin: string;
  @Column({ type: 'boolean', default: true }) abierta: boolean;
  @Column({ type: 'int', nullable: true }) cupo: number | null;
}

export type EstadoColegio = 'esperando' | 'por_aprobar' | 'aprobado' | 'rechazado';

@Entity('colegios')
export class Colegio {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 120 }) nombre: string;
  @Column({ type: 'varchar', length: 120, nullable: true }) contacto: string | null;
  @Column({ type: 'varchar', length: 12, unique: true }) codigo: string;
  @Column({ name: 'link_token', type: 'char', length: 24, unique: true }) linkToken: string;
  @Column({ type: 'enum', enum: ['esperando', 'por_aprobar', 'aprobado', 'rechazado'], default: 'esperando' }) estado: EstadoColegio;
  @Column({ type: 'varchar', length: 255, nullable: true }) comprobante: string | null;
  @Column({ name: 'enviado_en', type: 'date', nullable: true }) enviadoEn: string | null;
  @Column({ name: 'aprobado_en', type: 'date', nullable: true }) aprobadoEn: string | null;
  @OneToMany(() => ColegioAlumno, (a) => a.colegio) alumnos: ColegioAlumno[];
}

@Entity('colegio_alumnos')
export class ColegioAlumno {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'colegio_id', type: 'int' }) colegioId: number;
  @ManyToOne(() => Colegio, (c) => c.alumnos, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'colegio_id' }) colegio: Colegio;
  @Column({ type: 'varchar', length: 10 }) dni: string;
  @Column({ type: 'varchar', length: 80 }) apellido: string;
  @Column({ type: 'varchar', length: 80 }) nombre: string;
  @Column({ name: 'fecha_nacimiento', type: 'date', nullable: true }) fechaNacimiento: string | null;
}

export type EstadoAlquiler = 'confirmada' | 'falta_comprobante' | 'cancelada';

@Entity('alquileres')
export class Alquiler {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'espacio_id', type: 'int' }) espacioId: number;
  @ManyToOne(() => Espacio) @JoinColumn({ name: 'espacio_id' }) espacio: Espacio;
  @Column({ type: 'date' }) fecha: string;
  @Column({ name: 'hora_desde', type: 'time' }) horaDesde: string;
  @Column({ name: 'hora_hasta', type: 'time' }) horaHasta: string;
  @Column({ type: 'varchar', length: 120 }) nombre: string;
  @Column({ type: 'varchar', length: 12 }) dni: string;
  @Column({ type: 'varchar', length: 60 }) contacto: string;
  @Column({ name: 'nota_archivo', type: 'varchar', length: 255, nullable: true }) notaArchivo: string | null;
  @Column({ name: 'comprobante_archivo', type: 'varchar', length: 255, nullable: true }) comprobanteArchivo: string | null;
  @Column({ type: 'enum', enum: ['confirmada', 'falta_comprobante', 'cancelada'] }) estado: EstadoAlquiler;
}

/** Un año de alquileres ya cerrado: queda un solo registro con el PDF del historial. */
@Entity('alquileres_anuales')
export class AlquilerAnual {
  @PrimaryColumn({ type: 'smallint' }) anio: number;
  @Column({ type: 'varchar', length: 255 }) archivo: string;
  @Column({ type: 'int' }) cantidad: number;
  @Column({ type: 'int' }) realizadas: number;
  @Column({ type: 'int' }) canceladas: number;
  @Column({ name: 'generado_en', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' }) generadoEn: string;
}

/** Un período cerrado (año o temporada): queda un registro con su PDF y su CSV descargables. */
@Entity('historiales')
@Unique(['tipo', 'periodo'])
export class Historial {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 40 }) tipo: string;
  @Column({ type: 'varchar', length: 40 }) periodo: string;
  @Column({ type: 'varchar', length: 160 }) titulo: string;
  @Column({ type: 'date' }) desde: string;
  @Column({ type: 'date' }) hasta: string;
  @Column({ type: 'varchar', length: 255 }) pdf: string;
  @Column({ type: 'varchar', length: 255, nullable: true }) csv: string | null;
  @Column({ type: 'varchar', length: 500 }) resumen: string;
  @Column({ type: 'int', default: 0 }) registros: number;
  @Column({ name: 'generado_en', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' }) generadoEn: string;
}

@Entity('solicitudes_profesor')
export class Solicitud {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'profesor_id', type: 'int' }) profesorId: number;
  @ManyToOne(() => Profesor, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'profesor_id' }) profesor: Profesor;
  @Column({ type: 'enum', enum: ['cambio', 'nueva'] }) tipo: 'cambio' | 'nueva';
  @Column({ name: 'actividad_id', type: 'int', nullable: true }) actividadId: number | null;
  @ManyToOne(() => Actividad, { nullable: true, onDelete: 'CASCADE' }) @JoinColumn({ name: 'actividad_id' }) actividad: Actividad | null;
  @Column({ type: 'varchar', length: 80, nullable: true }) nombre: string | null;
  @Column({ name: 'espacio_id', type: 'int', nullable: true }) espacioId: number | null;
  @Column({ type: 'simple-array' }) dias: string[];
  @Column({ name: 'hora_desde', type: 'time' }) horaDesde: string;
  @Column({ name: 'hora_hasta', type: 'time' }) horaHasta: string;
  @Column({ type: 'int', nullable: true }) cupo: number | null;
  @Column({ type: 'varchar', length: 300 }) detalle: string;
  @Column({ type: 'enum', enum: ['pendiente', 'aprobada', 'rechazada'], default: 'pendiente' }) estado: 'pendiente' | 'aprobada' | 'rechazada';
  @Column({ name: 'creada_en', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' }) creadaEn: string;
}

export const ENTIDADES = [
  Config, Espacio, Profesor, Actividad, Persona, Inscripcion, Pago, Comprobante, Carnet, Cuenta, Tarifa, Temporada,
  Colegio, ColegioAlumno, Alquiler, AlquilerAnual, Historial, Solicitud, Descuento, Disciplina,
];
