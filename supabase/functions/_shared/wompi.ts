/**
 * Las cuentas con Wompi que comparten las dos funciones del cobro. Solo usa Web
 * Crypto, así que corre igual en Supabase (Deno) y en las pruebas (Node).
 *
 * Wompi firma dos cosas:
 *
 *  1. El COBRO que mandamos: para que nadie cambie el monto en el camino, el
 *     checkout exige una «firma de integridad»:
 *         SHA256( referencia + monto_en_centavos + moneda + secreto_de_integridad )
 *
 *  2. El AVISO que nos llega (el webhook): trae `signature.properties` (rutas dentro
 *     de `data`) y `signature.checksum`. Se recalcula así:
 *         SHA256( valores_de_las_rutas… + timestamp + secreto_de_eventos )
 *     y solo si coincide el aviso viene de Wompi.
 */

export const MONEDA = 'COP';

export const sha256Hex = async (texto: string): Promise<string> => {
  const bytes = new TextEncoder().encode(texto);
  const resumen = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

/** Pesos → centavos, sin errores de coma flotante. */
export const aCentavos = (pesos: number): number => Math.round(pesos * 100);

export const firmaDeIntegridad = (
  referencia: string,
  centavos: number,
  secretoDeIntegridad: string,
  moneda: string = MONEDA,
): Promise<string> => sha256Hex(`${referencia}${centavos}${moneda}${secretoDeIntegridad}`);

export interface DatosDelCheckout {
  llavePublica: string;
  referencia: string;
  centavos: number;
  firma: string;
  /** A dónde vuelve la persona después de pagar. */
  volverA: string;
}

/** La dirección del checkout. Es la misma en pruebas y en producción: la llave decide. */
export const urlDelCheckout = (d: DatosDelCheckout): string => {
  const p = new URLSearchParams({
    'public-key': d.llavePublica,
    currency: MONEDA,
    'amount-in-cents': String(d.centavos),
    reference: d.referencia,
    'signature:integrity': d.firma,
    'redirect-url': d.volverA,
  });
  return `https://checkout.wompi.co/p/?${p.toString()}`;
};

export interface EventoDeWompi {
  event?: string;
  data?: Record<string, unknown>;
  timestamp?: number;
  signature?: { properties?: string[]; checksum?: string };
}

/** Lee `transaction.id` dentro de `data`. */
const leerRuta = (datos: unknown, ruta: string): string => {
  let actual: unknown = datos;
  for (const parte of ruta.split('.')) {
    if (actual === null || typeof actual !== 'object') return '';
    actual = (actual as Record<string, unknown>)[parte];
  }
  return actual === undefined || actual === null ? '' : String(actual);
};

export const checksumDelEvento = (evento: EventoDeWompi, secretoDeEventos: string): Promise<string> => {
  const propiedades = evento.signature?.properties ?? [];
  const valores = propiedades.map((ruta) => leerRuta(evento.data, ruta)).join('');
  return sha256Hex(`${valores}${evento.timestamp ?? ''}${secretoDeEventos}`);
};

/** Compara sin salirse al primer carácter distinto. */
const iguales = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
};

/**
 * ¿El aviso viene de Wompi? Sin propiedades, sin checksum o sin secreto: no.
 * `checksumDeLaCabecera` es el header X-Event-Checksum; si viene, debe coincidir
 * también.
 */
export const eventoValido = async (
  evento: EventoDeWompi,
  secretoDeEventos: string,
  checksumDeLaCabecera?: string | null,
): Promise<boolean> => {
  if (!secretoDeEventos) return false;
  const recibido = (evento.signature?.checksum ?? '').toLowerCase();
  if (!recibido || !evento.signature?.properties?.length) return false;
  const calculado = await checksumDelEvento(evento, secretoDeEventos);
  if (!iguales(calculado, recibido)) return false;
  if (checksumDeLaCabecera && !iguales(calculado, checksumDeLaCabecera.toLowerCase())) return false;
  return true;
};
