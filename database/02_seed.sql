-- Los textos de este archivo están en UTF-8 (acentos, ñ): se le avisa a MySQL antes de leerlos
SET NAMES utf8mb4;

USE ledesma;


INSERT INTO espacios (nombre) VALUES
 ('Pileta olímpica'),('Cancha 1 (fútbol 5)'),('Cancha 2 (hockey)'),
 ('Gimnasio cubierto'),('Pista de atletismo'),('SUM');

-- Tarifas vigentes (en pesos; se cambian desde la pantalla Tarifas)
INSERT INTO tarifas (codigo, concepto, unidades, pesos, orden) VALUES
 ('act','Cuota básica mensual (incluye actividades)',NULL,7000,0),
 ('pm','Pileta · 1 persona · por mes',NULL,45000,1),
 ('pt','Pileta · 1 persona · temporada (Dic/Ene/Feb)',NULL,110000,2),
 ('f2m','Grupo familiar · padres hasta 2 hijos · por mes',NULL,100000,3),
 ('f4m','Grupo familiar · padres hasta 4 hijos · por mes',NULL,120000,4),
 ('f2t','Temporada (Dic/Ene/Feb) · grupo familiar con 2 hijos',NULL,200000,5),
 ('f4t','Temporada (Dic/Ene/Feb) · grupo familiar con 4 hijos',NULL,230000,6),
 ('col1','Colonia de verano · 1 chico',NULL,40000,7),
 ('colh','Colonia de verano · cada chico, si van 2 o más hermanos',NULL,30000,8),
 ('esc','Colegios con convenio · por alumno',NULL,20000,9);

-- Descuentos (se agregan, cambian o dan de baja desde Tarifas)
INSERT INTO descuentos (codigo, nombre, pct, requisito, orden) VALUES
 ('univ','Estudiante universitario',20,'Certificado de alumno regular',1),
 ('muni','Empleado municipal o jubilado',50,'Recibo de sueldo o de jubilación',2),
 ('libre','Carnet sin cargo',100,'Autorización del Sr. Director',3);

INSERT INTO temporadas (tipo, nombre, inicio, fin, abierta, cupo) VALUES
 ('pileta','Temporada de pileta 2026/27','2026-12-01','2027-02-28',1,NULL),
 ('colonia','Colonia de verano 2027','2027-01-04','2027-02-12',1,250);

-- Los datos de ejemplo (profesores, personas, colegios, alquileres y cuentas de prueba)
-- los carga el backend al arrancar si en el .env está DATOS_DEMO=1
