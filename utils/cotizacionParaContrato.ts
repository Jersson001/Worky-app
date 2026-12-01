/**
 * Una cotización hecha en Worky, lista para adjuntarla a un contrato.
 *
 * Los contratos de obra y de carpintería llevan en su primera cláusula el cuadro
 * de lo que se contrata, con cantidades y valores: es la cotización ya aprobada.
 * Antes había que volver a escribirla a mano en la descripción, con el riesgo de
 * que el contrato dijera una cosa y la cotización otra.
 *
 * La cotización viaja dentro de un mensaje del chat (`metadata`). Aquí se lee
 * ese formato y se deja en una forma simple: líneas con su total, el impuesto y
 * el total general. Sin React ni red, para poder probarlo.
 */
import { subtotalDeItem } from './tallas';

export interface LineaAdjunta {
  descripcion: string;
  /** Notas de la línea: acabados, medidas, condiciones. */
  detalle?: string;
  cantidad: number;
  unitario: number;
  total: number;
}

export interface CotizacionAdjunta {
  /** El id del mensaje, para elegirla en la lista. */
  id: string;
  numero: string;
  cliente: string;
  documento?: string;
  estado: 'pendiente' | 'aceptada' | 'rechazada';
  lineas: LineaAdjunta[];
  subtotal: number;
  impuesto: number;
  /** «IVA (19 %)», «AIU e IVA», o vacío si no lleva. */
  etiquetaImpuesto: string;
  total: number;
  /** Porcentaje de anticipo que dejó la cotización, si lo hay. */
  anticipoPorcentaje?: number;
}

interface MensajeDeCotizacion {
  id: string;
  type: string;
  metadata?: any;
}

const aNumero = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Lee una cotización de un mensaje. Devuelve null si el mensaje no es una
 * cotización o no trae líneas: sin líneas no hay cuadro que adjuntar.
 */
export const cotizacionDesdeMensaje = (msg: MensajeDeCotizacion, clienteDelChat = ''): CotizacionAdjunta | null => {
  if (msg.type !== 'quote' || !msg.metadata) return null;
  const meta = msg.metadata;
  const items: any[] = Array.isArray(meta.items) ? meta.items : [];

  const lineas: LineaAdjunta[] = items
    .filter(it => it && String(it.description ?? '').trim())
    .map(it => {
      const total = subtotalDeItem({ price: aNumero(it.price), quantity: aNumero(it.quantity), tallas: it.tallas });
      const cantidad = it.tallas?.activo ? aNumero(it.quantity) || 1 : aNumero(it.quantity);
      return {
        descripcion: String(it.description).trim(),
        detalle: it.comments ? String(it.comments).trim() || undefined : undefined,
        cantidad,
        unitario: cantidad > 0 ? Math.round(total / cantidad) : aNumero(it.price),
        total,
      };
    });
  if (lineas.length === 0) return null;

  const subtotal = meta.subtotal != null ? aNumero(meta.subtotal) : lineas.reduce((s, l) => s + l.total, 0);
  const total = meta.total != null ? aNumero(meta.total) : subtotal;
  const impuesto = Math.max(0, Math.round(total - subtotal));
  const etiquetaImpuesto = impuesto === 0
    ? ''
    : meta.taxType === 'aiu' ? 'AIU e IVA'
      : meta.taxPercentage ? `IVA (${aNumero(meta.taxPercentage)} %)` : 'Impuestos';

  return {
    id: msg.id,
    numero: String(meta.number ?? '').trim(),
    cliente: String(meta.clientName ?? clienteDelChat).trim() || clienteDelChat,
    documento: meta.clientDocumento ? String(meta.clientDocumento).trim() || undefined : undefined,
    estado: meta.status === 'accepted' || meta.approved === true ? 'aceptada' : meta.status === 'rejected' ? 'rechazada' : 'pendiente',
    lineas,
    subtotal,
    impuesto,
    etiquetaImpuesto,
    total,
    anticipoPorcentaje: aNumero(meta.formaPago?.anticipoPorcentaje) || undefined,
  };
};

/** «$12.000.000». */
export const enPesosCO = (n: number): string => `$${Math.round(n).toLocaleString('es-CO')}`;

/** El texto de la forma de pago a partir del anticipo de la cotización. Vacío si no hay. */
export const formaDePagoDeLaCotizacion = (anticipo?: number): string =>
  anticipo && anticipo > 0 && anticipo < 100
    ? `${anticipo}% de anticipo, ${100 - anticipo}% al finalizar la obra`
    : '';

/** Una línea para la lista de elegir: «Wilson Hernández · #COT-A001 · $12.000.000 · aprobada». */
export const rotuloDeLaCotizacion = (c: CotizacionAdjunta): string =>
  [c.cliente || 'Sin nombre', c.numero ? `#${c.numero}` : '', enPesosCO(c.total),
    c.estado === 'aceptada' ? 'aprobada' : c.estado === 'rechazada' ? 'rechazada' : '']
    .filter(Boolean).join(' · ');
