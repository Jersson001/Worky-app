/** El pago a mano por Nequi: queda como alternativa al pago con Wompi. */
export const NEQUI_KEY = '0091829443';
export const WHATSAPP_NUMBER = '573142036659';

/** Lo que cuesta el primer pago con el kit NFC, y el mes normal. En pesos. */
export const PRECIO_KIT_PRIMER_MES = 15000;
export const PRECIO_MES = 29900;
/** Precios de los planes (pesos al mes). Los reales los pone la base en `crear_pago`; estos solo se muestran. */
export const PRECIO_INICIAL = 19900;
export const PRECIO_EMPRESA = 44900;
export const PRECIO_ESPACIO_EXTRA = 9900;

export const enPesos = (n: number): string => `$${n.toLocaleString('es-CO')}`;
