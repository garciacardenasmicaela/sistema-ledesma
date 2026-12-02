/**
 * Paso a paso de cada pantalla: se muestra abajo de la página ("¿Cómo funciona?") y en el botón "?" del título.
 * La clave es el comienzo de la dirección; gana la más específica (están ordenadas de más larga a más corta).
 */
export interface Paso { t: string; d: string }

const AYUDA: Record<string, Paso[]> = {
  // ---------------------------------------------------------------- administración
  '/admin': [
    { t: 'Mirá el día', d: 'Arriba ves cuántos están habilitados, qué hay por aprobar, qué vence esta semana y quién no pagó.' },
    { t: 'Resolvé lo pendiente', d: 'En "Pendientes de aprobación" tocá Revisar en cada comprobante o pedido.' },
    { t: 'Buscá a alguien', d: 'Escribí DNI o apellido en el buscador para abrir su ficha.' },
    { t: 'Inscribí', d: 'Con "Nueva inscripción" das de alta a una persona o le sumás un servicio.' },
  ],
  '/admin/alta': [
    { t: 'DNI primero', d: 'Si la persona ya está en el sistema, aparece en verde y solo se le agrega el servicio.' },
    { t: 'Datos', d: 'Si es nueva, completá sus datos. Marcá si tiene discapacidad o si la autorizó el director (no pagan).' },
    { t: 'Servicio', d: 'Actividades (cualquier clase, el profe la suma a su lista), pileta o colonia. Elegí un descuento si corresponde.' },
    { t: 'Pago', d: 'El total suma la cuota básica del mes. Marcá "Pagó" si abona ahora y guardá: le das usuario y clave.' },
  ],
  '/admin/usuarios': [
    { t: 'Buscá', d: 'Por DNI, apellido o nombre. Filtrá por servicio o por estado de pago.' },
    { t: 'Ficha', d: '"Ver ficha" muestra sus datos, inscripciones, cuota del mes y pagos.' },
    { t: 'Carnet', d: '"Ver carnet" lo muestra en pantalla para imprimirlo o mostrarlo.' },
    { t: 'Imprimir varios', d: 'Marcá las casillas (solo los habilitados) y tocá "Imprimir carnets".' },
  ],
  '/admin/personas': [
    { t: 'Revisá los avisos', d: 'Arriba aparece si debe la cuota del mes o si un pago venció.' },
    { t: 'Cuota del mes', d: 'Marcá "Pagó" cuando abona los $ de la cuota básica. Sin eso el carnet no habilita.' },
    { t: 'Pileta y colonia', d: '"Registrar pago" en cada una; podés cambiar el descuento ahí mismo.' },
    { t: 'Más opciones', d: '"Agregar servicio", "Nueva clave", editar datos o autorizar por el director.' },
  ],
  '/admin/pagos': [
    { t: 'Comprobantes', d: 'Los que suben las personas: miralos y aprobá o rechazá con un motivo.' },
    { t: 'Cuota del mes', d: 'Lista de quienes deben la cuota básica. Marcá "Pagó" cuando abonan.' },
    { t: 'Vencimientos', d: 'Pileta y colonia que vencen pronto o vencieron: avisales por WhatsApp con un toque.' },
    { t: 'Mes nuevo', d: 'El 1 de cada mes todos vuelven a "No pagó" solos. No hace falta hacer nada.' },
  ],
  '/admin/actividades': [
    { t: 'Creá la clase', d: 'Elegí la disciplina, los días, el horario, el espacio, el profe y el cupo.' },
    { t: 'El profe arma su lista', d: 'Cada profe suma a sus alumnos con el DNI desde su cuenta.' },
    { t: 'Mirá los alumnos', d: 'Desde cada clase ves quiénes están y si pagaron la cuota.' },
    { t: 'Exportá', d: 'Bajá la lista a Excel cuando la necesites.' },
  ],
  '/admin/profesores': [
    { t: 'Alta', d: '"Nuevo profesor" crea su cuenta y te da usuario y clave para pasarle.' },
    { t: 'Pedidos', d: 'En "Solicitudes" aparecen los horarios nuevos o cambios que piden. Al aprobar, la clase se crea o se cambia sola.' },
    { t: 'Disciplinas', d: 'Los profes eligen de la lista que cargás en Configuración.' },
    { t: 'Carnet y clave', d: 'Desde la lista imprimís su carnet o le generás una clave nueva.' },
  ],
  '/admin/calendario': [
    { t: 'La semana', d: 'Ves todas las clases y alquileres de la semana, por día y horario.' },
    { t: 'Filtrá', d: 'Elegí un espacio arriba para ver solo ese lugar.' },
    { t: 'Detalle', d: 'Tocá un bloque para ver de qué se trata.' },
  ],
  '/admin/temporadas': [
    { t: 'Cargá las fechas', d: 'Inicio y fin de la temporada (y el cupo de colonia) y tocá Guardar.' },
    { t: 'Abrí la inscripción', d: 'Con el interruptor de arriba de cada tarjeta. Se inscribe desde "Nueva inscripción".' },
    { t: 'Seguí el cupo', d: 'La colonia muestra cuántos lugares quedan; al llenarse no deja inscribir más.' },
    { t: 'Cierre automático', d: 'Al día siguiente del fin se guarda el historial y se dan de baja los inscriptos.' },
  ],
  '/admin/colegios': [
    { t: 'Alta del colegio', d: 'El admin lo da de alta y se genera un link.' },
    { t: 'Carga', d: 'El colegio carga a sus alumnos y adjunta el comprobante.' },
    { t: 'Aprobación', d: 'El admin revisa la cantidad y el pago.' },
    { t: 'Carnets', d: 'Se imprimen para plastificar.' },
  ],
  '/admin/alquileres': [
    { t: 'Nueva reserva', d: 'Cargá quién alquila, el espacio, el día y el horario. El sistema avisa si ya está ocupado.' },
    { t: 'Papeles', d: 'Adjuntá la nota de pedido y el comprobante de pago.' },
    { t: 'Seguí el día', d: 'Amarillo: hoy. Celeste: próximas. Gris: ya pasaron.' },
    { t: 'Fin de año', d: 'Las reservas del año pasan solas a un PDF en "Historial por año".' },
  ],
  '/admin/reportes': [
    { t: 'Números del complejo', d: 'Inscriptos, recaudación y ocupación de cada actividad.' },
    { t: 'Elegí el período', d: 'Cambiá el mes o el año para comparar.' },
    { t: 'Años anteriores', d: 'Lo que ya cerró está en Historiales, en PDF y Excel.' },
  ],
  '/admin/historiales': [
    { t: 'Se generan solos', d: 'Al terminar cada temporada y cada año, el sistema arma los historiales.' },
    { t: 'Descargá', d: 'PDF para leer o imprimir, Excel para trabajar los datos.' },
    { t: 'Guardalos afuera', d: 'Después del cierre el detalle se borra de la base. Guardá los archivos en Drive.' },
  ],
  '/admin/tarifas': [
    { t: 'Cambiá un precio', d: 'Escribí el monto nuevo y tocá "Guardar cambios".' },
    { t: 'Cuota básica', d: 'La pagan todos por mes e incluye todas las actividades. Pileta y colonia van aparte.' },
    { t: 'Descuentos', d: 'Agregá, editá o borrá. Aparecen para elegir al inscribir y al cobrar.' },
    { t: 'Sin cargo', d: 'Discapacidad y autorizados por el director no pagan: no hace falta un descuento.' },
  ],
  '/admin/equipo': [
    { t: 'Agregá a alguien', d: 'Nombre, usuario y si es administración o portería. Recibe una clave temporal.' },
    { t: 'Claves olvidadas', d: '"Clave" genera una temporal nueva.' },
    { t: 'Bajas', d: 'Si alguien se va, dalo de baja: no puede entrar más.' },
    { t: 'Emergencia', d: 'Si nadie puede entrar como admin: doble clic en recuperar_admin.command.' },
  ],
  '/admin/configuracion': [
    { t: 'Disciplinas', d: 'Las que ofrece el complejo. Los profes eligen de esta lista.' },
    { t: 'Espacios', d: 'Agregá o renombrá. "Dejar de usar" lo saca de las listas sin borrar lo viejo.' },
    { t: 'Datos del complejo', d: 'Teléfono, dirección, horario y el mensaje de WhatsApp de vencimientos.' },
  ],
  '/admin/respaldos': [
    { t: 'Automático', d: 'Todos los días se hace un respaldo solo.' },
    { t: 'A mano', d: 'Podés hacer uno cuando quieras y descargarlo.' },
    { t: 'Volver atrás', d: 'Para recuperar un respaldo: doble clic en restaurar.command.' },
  ],
  '/admin/estado': [
    { t: 'Mirá el color', d: 'Verde: todo bien. Rojo: algo para revisar, con el texto de qué hacer.' },
    { t: 'Aviso en el menú', d: 'Si hay un problema, "Estado del sistema" muestra un número rojo.' },
    { t: 'Una vez por semana', d: 'Con entrar y ver que esté en verde alcanza.' },
  ],
  // ---------------------------------------------------------------- portería
  '/escanear': [
    { t: 'Abrí la cámara', d: 'Apuntá al QR del carnet.' },
    { t: 'Mirá el color', d: 'Verde: puede pasar. Rojo: no pagó o el carnet no es válido.' },
    { t: 'Sin internet', d: 'Funciona igual con la lista guardada en el celular.' },
  ],
  // ---------------------------------------------------------------- profes
  '/profe': [
    { t: 'Tus clases', d: 'Ves tus clases con días, horario y cantidad de alumnos.' },
    { t: 'Tus alumnos', d: 'En "Mis alumnos" ves quién pagó la cuota del mes.' },
    { t: 'Sumá alumnos', d: 'Con el DNI de alguien que ya pasó por administración.' },
    { t: 'Horarios', d: 'En "Disciplinas y horarios" pedí un horario nuevo o un cambio.' },
  ],
  '/profe/alumnos': [
    { t: 'Elegí la clase', d: 'Arriba elegís de qué clase ver la lista.' },
    { t: 'Sumá a alguien', d: 'Escribí su DNI. Tiene que haber pasado antes por administración.' },
    { t: 'Mirá quién pagó', d: 'El estado muestra si pagó la cuota del mes.' },
    { t: 'Sacá a alguien', d: 'Sale de tu clase, pero sigue inscripto en el complejo.' },
  ],
  '/profe/horarios': [
    { t: 'Elegí la disciplina', d: 'De la lista del complejo. Si falta, pedíselo a administración.' },
    { t: 'Días y horario', d: 'Elegí los días, el horario, el espacio y el cupo.' },
    { t: 'Esperá la aprobación', d: 'Administración lo revisa y la clase aparece en "Mis clases".' },
  ],
  '/profe/perfil': [
    { t: 'Tus datos', d: 'Revisá que tu teléfono y tus datos estén bien.' },
    { t: 'Tu carnet', d: 'Mostralo en la entrada del complejo.' },
  ],
  // ---------------------------------------------------------------- usuarios
  '/mi/carnet': [
    { t: 'Tu carnet', d: 'Mostrá el QR en la entrada del complejo.' },
    { t: 'Habilitado', d: 'Se habilita cuando pagaste la cuota del mes (y la pileta o colonia si estás anotado).' },
    { t: 'Guardalo', d: 'Podés descargarlo o sacarle una foto.' },
  ],
  '/mi/pagos': [
    { t: 'Cuota del mes', d: 'Se paga en la administración del complejo.' },
    { t: 'Pileta o colonia', d: 'Pagá por transferencia y subí el comprobante acá.' },
    { t: 'Aprobación', d: 'Administración lo revisa y tu carnet queda habilitado.' },
  ],
  '/mi/inscripciones': [
    { t: 'Lo que hacés', d: 'Ves tus actividades, pileta o colonia.' },
    { t: 'Clases', d: 'Para sumarte a una clase, hablá con el profe: te agrega con tu DNI.' },
  ],
  '/mi/datos': [
    { t: 'Tus datos', d: 'Revisá que tu teléfono y domicilio estén bien.' },
    { t: 'Tu clave', d: 'Podés cambiarla cuando quieras.' },
  ],
};

const RUTAS = Object.keys(AYUDA).sort((a, b) => b.length - a.length);

/** Pasos de la pantalla (la ruta más específica que coincida). */
export const pasosDe = (url: string): Paso[] | null => {
  const u = url.split(/[?#]/)[0].replace(/\/$/, '') || '/';
  const r = RUTAS.find((x) => u === x || u.startsWith(x + '/'));
  return r ? AYUDA[r] : null;
};

/** Para el botón "?" del título. */
export const ayudaDe = (url: string) => pasosDe(url)?.map((p) => `${p.t}: ${p.d}`) ?? null;
