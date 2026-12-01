/**
 * Nombre y ruta del PDF de un contrato.
 *
 * Dos cosas que ya fallaron:
 * - La ruta tiene que empezar por el id de quien sube. Desde el 22/09/2026 el
 *   almacenamiento solo deja escribir dentro de la carpeta de cada usuario; los
 *   contratos iban a `contracts/…` y desde entonces ninguno se pudo compartir
 *   (el último que entró es del 3/08/2026).
 * - El nombre del cliente va tal cual a la ruta: con tildes, ñ o signos, el
 *   almacenamiento puede rechazar la clave. Se deja en letras y números.
 */

/** «Contrato_Jose_Perez.pdf». Sin tildes, sin signos, sin espacios y con tope de largo. */
export const nombreDeArchivoDelContrato = (cliente: string): string => {
  const limpio = cliente
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
    .replace(/_+$/g, '');
  return `Contrato_${limpio || 'Generado'}.pdf`;
};

/** `<id del usuario>/contratos/<hora>_<nombre>`: la forma que el almacenamiento acepta. */
export const rutaDelContrato = (usuarioId: string, nombreDeArchivo: string, ahora: number = Date.now()): string =>
  `${usuarioId}/contratos/${ahora}_${nombreDeArchivo.replace(/[^A-Za-z0-9._-]/g, '_')}`;
