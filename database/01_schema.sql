-- Los textos de este archivo están en UTF-8 (acentos, ñ): se le avisa a MySQL antes de leerlos
SET NAMES utf8mb4;

-- =====================================================================
--  Sistema de gestión · Complejo Deportivo Ledesma
--  Base de datos MySQL 8 (utf8mb4) · versión 2
-- =====================================================================
DROP DATABASE IF EXISTS ledesma;
CREATE DATABASE ledesma CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ledesma;

-- Valores generales (ej: valor de la unidad U)
CREATE TABLE config (
  clave  VARCHAR(40) PRIMARY KEY,
  valor  VARCHAR(500) NOT NULL
);

CREATE TABLE espacios (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  nombre  VARCHAR(80) NOT NULL UNIQUE,
  activo  TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE profesores (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  dni        VARCHAR(10)  NOT NULL UNIQUE,
  apellido   VARCHAR(80)  NOT NULL,
  nombre     VARCHAR(80)  NOT NULL,
  telefono   VARCHAR(30)  NULL,
  email      VARCHAR(120) NULL,
  bio        TEXT NULL,
  tipo       ENUM('municipal','externo') NOT NULL,
  estado     ENUM('pendiente','aprobado','rechazado') NOT NULL DEFAULT 'pendiente',
  foto       VARCHAR(255) NULL,
  creado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE actividades (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(80) NOT NULL,
  tipo         ENUM('interna','externa') NOT NULL,
  profesor_id  INT NULL,
  espacio_id   INT NOT NULL,
  dias         VARCHAR(40) NOT NULL,            -- ej: "Lun,Mie,Vie"
  hora_desde   TIME NOT NULL,
  hora_hasta   TIME NOT NULL,
  cupo         INT NOT NULL,
  activa       TINYINT(1) NOT NULL DEFAULT 1,
  FOREIGN KEY (profesor_id) REFERENCES profesores(id),
  FOREIGN KEY (espacio_id)  REFERENCES espacios(id)
);

CREATE TABLE personas (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  dni                  VARCHAR(10)  NOT NULL UNIQUE,
  apellido             VARCHAR(80)  NOT NULL,
  nombre               VARCHAR(80)  NOT NULL,
  domicilio            VARCHAR(150) NULL,
  obra_social          VARCHAR(80)  NULL,
  fecha_nacimiento     DATE NOT NULL,
  telefono             VARCHAR(30)  NOT NULL,
  telefono_de          VARCHAR(30)  NOT NULL DEFAULT 'Titular',
  discapacidad         TINYINT(1)   NOT NULL DEFAULT 0,
  tipo_discapacidad    VARCHAR(40)  NULL,
  autorizada_director  TINYINT(1)   NOT NULL DEFAULT 0,
  cuota_mes            TINYINT(1)   NOT NULL DEFAULT 0,
  certificado_archivo  VARCHAR(255) NULL,
  foto                 VARCHAR(255) NULL,
  creada_en            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_personas_apellido (apellido, nombre)
);

CREATE TABLE inscripciones (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  persona_id         INT NOT NULL,
  servicio           ENUM('actividad','pileta','colonia') NOT NULL,
  actividad_id       INT NULL,
  plan               VARCHAR(10) NULL,              -- pileta: pm, pt, f2m, f4m, f2t, f4t
  integrantes        TEXT NULL,                     -- pileta familiar: uno por línea
  hermanos           INT NOT NULL DEFAULT 1,        -- colonia
  descuento          VARCHAR(10) NOT NULL DEFAULT '',  -- '', univ, muni, libre
  descuento_archivo  VARCHAR(255) NULL,
  autorizado_por     VARCHAR(100) NULL,
  importe            DECIMAL(12,2) NOT NULL DEFAULT 0,
  pago_mes           TINYINT(1) NOT NULL DEFAULT 0,    -- actividades (talonario)
  estado_pago        ENUM('pendiente','ok') NOT NULL DEFAULT 'pendiente',
  vence              DATE NULL,
  activa             TINYINT(1) NOT NULL DEFAULT 1,
  creada_en          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (persona_id)   REFERENCES personas(id) ON DELETE CASCADE,
  FOREIGN KEY (actividad_id) REFERENCES actividades(id)
);

CREATE TABLE pagos (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  inscripcion_id       INT NOT NULL,
  fecha                DATE NOT NULL,
  monto                DECIMAL(12,2) NOT NULL,
  medio                VARCHAR(30) NOT NULL,
  comprobante_archivo  VARCHAR(255) NULL,
  registrado_por       VARCHAR(120) NULL,
  creado_en            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inscripcion_id) REFERENCES inscripciones(id) ON DELETE CASCADE
);

-- Comprobantes que sube la persona desde su cuenta (pileta y colonia)
CREATE TABLE comprobantes (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  inscripcion_id  INT NOT NULL,
  monto           DECIMAL(12,2) NOT NULL,
  fecha           DATE NOT NULL,
  archivo         VARCHAR(255) NOT NULL,
  estado          ENUM('pendiente','aprobado','rechazado') NOT NULL DEFAULT 'pendiente',
  motivo          VARCHAR(200) NULL,
  mensaje         VARCHAR(500) NULL,
  creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inscripcion_id) REFERENCES inscripciones(id) ON DELETE CASCADE
);

CREATE TABLE carnets (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  persona_id  INT NOT NULL,
  token       CHAR(16) NOT NULL UNIQUE,         -- va dentro del QR
  activo      TINYINT(1) NOT NULL DEFAULT 1,
  creado_en   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE CASCADE
);

CREATE TABLE cuentas (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  usuario             VARCHAR(50)  NOT NULL UNIQUE,   -- DNI o nombre de usuario
  clave_hash          VARCHAR(100) NOT NULL,
  rol                 ENUM('admin','profesor','usuario','control') NOT NULL,
  persona_id          INT NULL,
  profesor_id         INT NULL,
  nombre_visible      VARCHAR(120) NOT NULL,
  activa              TINYINT(1) NOT NULL DEFAULT 1,
  debe_cambiar_clave  TINYINT(1) NOT NULL DEFAULT 1,
  creada_en           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (persona_id)  REFERENCES personas(id)  ON DELETE CASCADE,
  FOREIGN KEY (profesor_id) REFERENCES profesores(id) ON DELETE CASCADE
);

-- Tarifas: si tiene unidades, el precio es unidades × valor de la U (redondeado a $500)
CREATE TABLE tarifas (
  codigo    VARCHAR(10) PRIMARY KEY,
  concepto  VARCHAR(120) NOT NULL,
  unidades  INT NULL,
  pesos     DECIMAL(12,2) NULL,
  orden     INT NOT NULL DEFAULT 0
);

CREATE TABLE descuentos (
  codigo    VARCHAR(10) PRIMARY KEY,
  nombre    VARCHAR(80) NOT NULL,
  pct       INT NOT NULL,
  requisito VARCHAR(200) NOT NULL DEFAULT '',
  activo    TINYINT(1) NOT NULL DEFAULT 1,
  orden     INT NOT NULL DEFAULT 0
);

CREATE TABLE disciplinas (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  nombre  VARCHAR(80) NOT NULL UNIQUE,
  activa  TINYINT(1) NOT NULL DEFAULT 1
);

CREATE TABLE temporadas (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  tipo     ENUM('pileta','colonia') NOT NULL UNIQUE,
  nombre   VARCHAR(80) NOT NULL,
  inicio   DATE NOT NULL,
  fin      DATE NOT NULL,
  abierta  TINYINT(1) NOT NULL DEFAULT 1,
  cupo     INT NULL
);

CREATE TABLE colegios (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(120) NOT NULL,
  contacto     VARCHAR(120) NULL,
  codigo       VARCHAR(12)  NOT NULL UNIQUE,
  link_token   CHAR(24)     NOT NULL UNIQUE,
  estado       ENUM('esperando','por_aprobar','aprobado','rechazado') NOT NULL DEFAULT 'esperando',
  comprobante  VARCHAR(255) NULL,
  enviado_en   DATE NULL,
  aprobado_en  DATE NULL,
  creado_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE colegio_alumnos (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  colegio_id        INT NOT NULL,
  dni               VARCHAR(10) NOT NULL,
  apellido          VARCHAR(80) NOT NULL,
  nombre            VARCHAR(80) NOT NULL,
  fecha_nacimiento  DATE NULL,
  FOREIGN KEY (colegio_id) REFERENCES colegios(id) ON DELETE CASCADE
);

CREATE TABLE alquileres (
  id                   INT AUTO_INCREMENT PRIMARY KEY,
  espacio_id           INT NOT NULL,
  fecha                DATE NOT NULL,
  hora_desde           TIME NOT NULL,
  hora_hasta           TIME NOT NULL,
  nombre               VARCHAR(120) NOT NULL,
  dni                  VARCHAR(12)  NOT NULL,
  contacto             VARCHAR(60)  NOT NULL,
  nota_archivo         VARCHAR(255) NULL,
  comprobante_archivo  VARCHAR(255) NULL,
  estado               ENUM('confirmada','falta_comprobante','cancelada') NOT NULL,
  creado_en            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (espacio_id) REFERENCES espacios(id)
);

-- Períodos cerrados (años y temporadas): PDF + CSV descargables
CREATE TABLE historiales (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  tipo        VARCHAR(40)  NOT NULL,
  periodo     VARCHAR(40)  NOT NULL,
  titulo      VARCHAR(160) NOT NULL,
  desde       DATE NOT NULL,
  hasta       DATE NOT NULL,
  pdf         VARCHAR(255) NOT NULL,
  csv         VARCHAR(255) NULL,
  resumen     VARCHAR(500) NOT NULL,
  registros   INT NOT NULL DEFAULT 0,
  generado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_historial (tipo, periodo)
);

-- Años de alquileres ya cerrados: un registro por año con el PDF del historial
CREATE TABLE alquileres_anuales (
  anio         SMALLINT PRIMARY KEY,
  archivo      VARCHAR(255) NOT NULL,
  cantidad     INT NOT NULL,
  realizadas   INT NOT NULL,
  canceladas   INT NOT NULL,
  generado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Pedidos de los profes: cambio de horario o nueva disciplina
CREATE TABLE solicitudes_profesor (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  profesor_id  INT NOT NULL,
  tipo         ENUM('cambio','nueva') NOT NULL,
  actividad_id INT NULL,            -- cambio: la actividad a modificar
  nombre       VARCHAR(80) NULL,    -- nueva: nombre de la disciplina
  espacio_id   INT NULL,
  dias         VARCHAR(40) NOT NULL,
  hora_desde   TIME NOT NULL,
  hora_hasta   TIME NOT NULL,
  cupo         INT NULL,
  detalle      VARCHAR(300) NOT NULL,
  estado       ENUM('pendiente','aprobada','rechazada') NOT NULL DEFAULT 'pendiente',
  creada_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (profesor_id)  REFERENCES profesores(id) ON DELETE CASCADE,
  FOREIGN KEY (actividad_id) REFERENCES actividades(id) ON DELETE CASCADE,
  FOREIGN KEY (espacio_id)   REFERENCES espacios(id)
);

-- Índices para las consultas frecuentes (el backend también los crea solo si faltan)
CREATE INDEX idx_personas_nombre        ON personas (nombre);
CREATE INDEX idx_insc_persona_activa    ON inscripciones (persona_id, activa);
CREATE INDEX idx_insc_actividad_activa  ON inscripciones (actividad_id, activa);
CREATE INDEX idx_insc_activa_servicio   ON inscripciones (activa, servicio);
CREATE INDEX idx_insc_activa_vence      ON inscripciones (activa, vence);
CREATE INDEX idx_comp_estado_creado     ON comprobantes (estado, creado_en);
CREATE INDEX idx_comp_insc_estado       ON comprobantes (inscripcion_id, estado);
CREATE INDEX idx_pagos_fecha            ON pagos (fecha);
CREATE INDEX idx_pagos_insc_fecha       ON pagos (inscripcion_id, fecha);
CREATE INDEX idx_carnets_persona_activo ON carnets (persona_id, activo);
CREATE INDEX idx_alq_espacio_fecha      ON alquileres (espacio_id, fecha);
CREATE INDEX idx_alq_fecha              ON alquileres (fecha);
CREATE INDEX idx_act_espacio_activa     ON actividades (espacio_id, activa);
CREATE INDEX idx_act_profesor_activa    ON actividades (profesor_id, activa);
CREATE INDEX idx_sol_estado             ON solicitudes_profesor (estado, profesor_id);
CREATE INDEX idx_colegios_estado        ON colegios (estado);
CREATE INDEX idx_colalu_colegio         ON colegio_alumnos (colegio_id);
