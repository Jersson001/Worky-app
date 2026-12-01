/**
 * El documento del contrato: de texto corrido a una página con formato.
 *
 * Salía como una masa de texto negro, sin respiro entre cláusulas, que parecía un
 * borrador. Aquí se le da la forma de un contrato de verdad: membrete con el
 * logo y los datos de quien contrata, título con una línea, cada cláusula con su
 * encabezado en azul, los nombres y los montos en negrilla y las firmas con el
 * nombre y el documento de cada parte.
 *
 * El texto lo escribe y lo puede editar el usuario, así que todo se escapa: esto
 * es HTML que se inyecta en la vista previa y en el PDF.
 *
 * Un solo constructor para los tres sitios que lo muestran —la vista previa, el
 * PDF y la impresión—: antes eran tres copias que se desajustaban.
 */

import type { CotizacionAdjunta } from './cotizacionParaContrato';

export const TITULO_DEL_CONTRATO = 'CONTRATO DE PRESTACIÓN DE SERVICIOS DE OBRA CIVIL';
const AZUL = '#1e3a5f';

const escapar = (t: string): string =>
  t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const escaparRegExp = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export interface PartesDelContrato {
  /** Lo de antes de la primera cláusula: «Entre los suscritos…». */
  intro: string[];
  clausulas: Array<{ encabezado: string; cuerpo: string }>;
  /** Lo de después de la última: «Para constancia se firma…». */
  cierre: string[];
}

/**
 * Parte el texto en introducción, cláusulas y cierre. Una cláusula es un bloque
 * que empieza como «PRIMERA - OBJETO: …». Lo que no encaja se conserva como
 * párrafo: el texto es editable y puede traer cualquier cosa.
 */
export const partirContrato = (texto: string): PartesDelContrato => {
  const sinTitulo = texto.replace(/^\s*CONTRATO DE PRESTACIÓN DE SERVICIOS DE OBRA CIVIL\s*/i, '');
  const bloques = sinTitulo.split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
  const partes: PartesDelContrato = { intro: [], clausulas: [], cierre: [] };
  for (const b of bloques) {
    const m = b.match(/^([A-ZÁÉÍÓÚÑ]{3,})\s*[-–—]\s*([A-ZÁÉÍÓÚÑ ]{3,}?)\s*:\s*([\s\S]*)$/);
    if (m) partes.clausulas.push({ encabezado: `${m[1]} – ${m[2].trim()}`, cuerpo: m[3].trim() });
    else if (partes.clausulas.length === 0) partes.intro.push(b);
    else partes.cierre.push(b);
  }
  return partes;
};

/** Pone en negrilla los nombres de las partes, sus papeles y los montos. Recibe texto ya escapado. */
const resaltar = (html: string, nombres: string[]): string => {
  const terminos = [
    ...nombres.map(n => n.trim()).filter(n => n.length >= 3).map(n => escaparRegExp(escapar(n))),
    'EL CONTRATISTA', 'EL CLIENTE', 'CONTRATISTA', 'CLIENTE',
    '\\$\\s?\\d[\\d.,]*',
  ].sort((a, b) => b.length - a.length);
  return html.replace(new RegExp(`(${terminos.join('|')})`, 'g'), '<b>$1</b>');
};

/** «$12.000.000». Se repite aquí en vez de importarla: este archivo se prueba solo. */
const pesos = (n: number): string => `$${Math.round(n).toLocaleString('es-CO')}`;

/**
 * El cuadro de lo que se contrata: ítem, descripción, cantidad y valores, y debajo
 * el subtotal, el impuesto y el total. Es la cotización de Worky, adjunta.
 */
const tablaDeLaCotizacion = (c: CotizacionAdjunta): string => {
  const filas = c.lineas.map((l, i) => `
    <tr>
      <td class="num">${i + 1}</td>
      <td><b>${escapar(l.descripcion)}</b>${l.detalle ? `<div class="detalle">${escapar(l.detalle)}</div>` : ''}</td>
      <td class="c">${escapar(String(l.cantidad))}</td>
      <td class="r">${pesos(l.unitario)}</td>
      <td class="r">${pesos(l.total)}</td>
    </tr>`).join('');
  const resumen = [
    c.impuesto > 0 ? `<tr class="sub"><td colspan="4" class="r">Subtotal</td><td class="r">${pesos(c.subtotal)}</td></tr>` : '',
    c.impuesto > 0 ? `<tr class="sub"><td colspan="4" class="r">${escapar(c.etiquetaImpuesto || 'Impuestos')}</td><td class="r">${pesos(c.impuesto)}</td></tr>` : '',
    `<tr class="total"><td colspan="4" class="r">TOTAL</td><td class="r">${pesos(c.total)}</td></tr>`,
  ].join('');
  return `
    <table class="cotizacion">
      <thead><tr><th class="num">Ítem</th><th>Descripción del producto / labor</th><th class="c">Cant.</th><th class="r">Vr. unitario</th><th class="r">Vr. total</th></tr></thead>
      <tbody>${filas}${resumen}</tbody>
    </table>
    ${c.numero ? `<p class="nota">Cotización No. ${escapar(c.numero)}, que se anexa y hace parte integral de este contrato.</p>` : ''}`;
};

export interface DatosDelDocumento {
  texto: string;
  /** Una cotización de Worky que va como cuadro dentro de la cláusula del objeto. */
  cotizacion?: CotizacionAdjunta | null;
  logo?: string;
  firmaContratista?: string;
  contratista: { nombre: string; documento: string };
  cliente: { nombre: string; documento: string };
  mostrarFirmas: boolean;
}

/** El pie de cada página del PDF, a la izquierda. */
export const textoDelPie = (negocio: string): string =>
  `Contrato de Prestación de Servicios${negocio.trim() ? ` • ${negocio.trim()}` : ''}`;

export const construirDocumentoDelContrato = (d: DatosDelDocumento): string => {
  const partes = partirContrato(d.texto);
  const nombres = [d.contratista.nombre.toUpperCase(), d.cliente.nombre.toUpperCase()];
  const parrafo = (t: string) => `<p>${resaltar(escapar(t), nombres)}</p>`;

  const logo = d.logo ? `<img src="${escapar(d.logo)}" alt="Logo">` : '<span></span>';
  const datosContratista = [
    d.contratista.nombre.trim() ? `<b>${escapar(d.contratista.nombre.trim())}</b>` : '',
    d.contratista.documento.trim() ? `NIT / C.C. ${escapar(d.contratista.documento.trim())}` : '',
  ].filter(Boolean).join('<br>');

  // El cuadro va justo debajo de la cláusula del objeto; si el texto editado ya no
  // la tiene, debajo de la introducción. Fuera de la sección: una tabla larga no
  // debe obligar a la cláusula a no partirse y dejar media página en blanco.
  const iObjeto = partes.clausulas.findIndex(c => /OBJETO/i.test(c.encabezado));
  const tabla = d.cotizacion ? tablaDeLaCotizacion(d.cotizacion) : '';
  const clausulas = partes.clausulas
    .map((c, i) => `<section class="clausula"><h2>${escapar(c.encabezado)}</h2>${parrafo(c.cuerpo)}</section>${i === iObjeto ? tabla : ''}`)
    .join('');

  const firmaImg = d.firmaContratista
    ? `<img src="${escapar(d.firmaContratista)}" alt="Firma" style="max-height:52px;max-width:170px;object-fit:contain">`
    : '';
  const firmas = d.mostrarFirmas ? `
    <div class="firmas">
      <div class="firma">
        <div class="espacio">${firmaImg}</div>
        <div class="linea"><b>EL CONTRATISTA</b><br>${escapar(d.contratista.nombre.toUpperCase()) || '&nbsp;'}<br>${d.contratista.documento.trim() ? `NIT / C.C. ${escapar(d.contratista.documento.trim())}` : '&nbsp;'}</div>
      </div>
      <div class="firma">
        <div class="espacio"></div>
        <div class="linea"><b>EL CLIENTE</b><br>${escapar(d.cliente.nombre.toUpperCase()) || '&nbsp;'}<br>${d.cliente.documento.trim() ? `C.C. / NIT ${escapar(d.cliente.documento.trim())}` : '&nbsp;'}</div>
      </div>
    </div>` : '';

  return `
    <div class="contrato">
      <style>
        /* El colchón de abajo: al mover un bloque a la página siguiente, html2pdf recorta el final
           del documento y dejaba el último renglón de las firmas cortado a la mitad. */
        .contrato { font-family: Georgia, 'Times New Roman', serif; color: #1f2937; font-size: 12px; line-height: 1.65; background: #fff; padding-bottom: 56px; }
        .contrato .membrete { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
        .contrato .membrete img { max-height: 62px; max-width: 190px; object-fit: contain; }
        .contrato .datos { font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #4b5563; text-align: right; line-height: 1.55; }
        .contrato h1 { font-family: Arial, Helvetica, sans-serif; font-size: 16px; font-weight: bold; color: ${AZUL}; text-transform: uppercase;
          line-height: 1.3; margin: 0 0 18px; padding-bottom: 10px; border-bottom: 2px solid ${AZUL}; }
        .contrato p { text-align: justify; margin: 0 0 10px; white-space: pre-line; }
        .contrato b { color: #111827; }
        .contrato h2 { font-family: Arial, Helvetica, sans-serif; font-size: 11px; font-weight: bold; color: ${AZUL}; text-transform: uppercase;
          letter-spacing: .6px; margin: 20px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #d6dbe4; page-break-after: avoid; }
        .contrato .clausula { page-break-inside: avoid; }
        .contrato table.cotizacion { width: 100%; border-collapse: collapse; margin: 6px 0 8px; font-family: Arial, Helvetica, sans-serif; font-size: 10px; line-height: 1.45; }
        .contrato table.cotizacion th { background: ${AZUL}; color: #fff; text-align: left; font-weight: bold; padding: 7px 8px; }
        .contrato table.cotizacion td { padding: 7px 8px; border-bottom: 1px solid #e3e7ee; vertical-align: top; color: #1f2937; }
        .contrato table.cotizacion tr { page-break-inside: avoid; }
        .contrato table.cotizacion .num { width: 32px; text-align: center; }
        .contrato table.cotizacion .c { text-align: center; width: 44px; }
        .contrato table.cotizacion .r { text-align: right; white-space: nowrap; }
        .contrato table.cotizacion .detalle { margin-top: 2px; color: #4b5563; }
        .contrato table.cotizacion tr.sub td { background: #f5f7fa; font-weight: bold; }
        .contrato table.cotizacion tr.total td { background: #e8edf5; color: ${AZUL}; font-weight: bold; font-size: 11px; border-bottom: 2px solid ${AZUL}; }
        .contrato p.nota { font-family: Arial, Helvetica, sans-serif; font-size: 9.5px; color: #4b5563; text-align: left; margin: 0 0 10px; }
        .contrato .firmas { display: flex; gap: 40px; margin-top: 54px; page-break-inside: avoid; }
        .contrato .firma { flex: 1; }
        .contrato .espacio { height: 58px; display: flex; align-items: flex-end; padding-bottom: 4px; }
        .contrato .linea { border-top: 1px solid #111827; padding-top: 6px; font-family: Arial, Helvetica, sans-serif; font-size: 10px; line-height: 1.55; color: #1f2937; }
      </style>
      <div class="membrete"><div>${logo}</div><div class="datos">${datosContratista}</div></div>
      <h1>${TITULO_DEL_CONTRATO}</h1>
      ${partes.intro.map(parrafo).join('')}
      ${iObjeto === -1 ? tabla : ''}
      ${clausulas}
      ${partes.cierre.map(parrafo).join('')}
      ${firmas}
    </div>`;
};
