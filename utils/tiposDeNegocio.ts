/**
 * A qué se dedica quien usa Worky.
 *
 * Estaba escrito dos veces, en el registro y en el editor de perfil, y encima
 * la tabla que decide qué capítulos de cotización ve cada oficio vivía en un
 * tercer sitio. Añadir un oficio pedía acordarse de los tres, y olvidarse del
 * tercero no daba error: `gremiosVisibles` le enseña TODOS los capítulos a
 * quien no reconoce, así que una tienda de ropa habría visto «Cocinas
 * Integrales» y «Enchapes y Pisos» en su cotización.
 */
import { GremioKey } from '../types';

export interface TipoDeNegocio {
  /** Lo que se guarda en el perfil. No se cambia: hay cuentas con este valor. */
  value: string;
  label: string;
  emoji: string;
  /**
   * Qué capítulos de cotización le tocan. Vacío = solo cotización básica, que
   * es lo que necesita quien vende cosas hechas en vez de hacerlas por encargo.
   */
  gremios: GremioKey[];
  /** Para agrupar el selector. */
  familia: 'obra' | 'comercio' | 'otro';
  /**
   * Sale del selector, pero sigue en la tabla: hay cuentas guardadas con este
   * valor y deben seguir teniendo sus capítulos y su familia.
   */
  oculto?: boolean;
}

export const TIPOS_DE_NEGOCIO: TipoDeNegocio[] = [
  // ── Obra y construcción ──
  // Quien remodela hace carpintería y obra a la vez. Ve los capítulos de los dos.
  { value: 'remodelacion', label: 'Remodelación', emoji: '🛠️', gremios: ['carpinteria', 'obra_civil'], familia: 'obra' },
  { value: 'carpinteria', label: 'Carpintería', emoji: '🪚', gremios: ['carpinteria'], familia: 'obra' },
  { value: 'muebles', label: 'Muebles', emoji: '🛋️', gremios: ['carpinteria'], familia: 'obra' },
  // Quien decora suele encargar tanto el mueble como la obra.
  { value: 'decoracion', label: 'Decoración', emoji: '🪴', gremios: ['carpinteria', 'obra_civil'], familia: 'obra' },
  { value: 'construccion', label: 'Construcción', emoji: '🏗️', gremios: ['obra_civil'], familia: 'obra' },
  // Reemplazada por Remodelación. Se deja oculta para las cuentas que ya la tienen.
  { value: 'reformas', label: 'Reformas', emoji: '🏠', gremios: ['obra_civil'], familia: 'obra', oculto: true },
  { value: 'pintura', label: 'Pintura', emoji: '🎨', gremios: ['obra_civil'], familia: 'obra' },
  { value: 'plomeria', label: 'Plomería', emoji: '🔧', gremios: ['obra_civil'], familia: 'obra' },
  { value: 'electricidad', label: 'Electricidad', emoji: '⚡', gremios: ['obra_civil'], familia: 'obra' },

  // ── Comercio ──
  // Moda y calzado tienen capítulos propios —los de confección— y no ven los de
  // obra: quien hace uniformes no tiene nada que ver con quien enchapa un baño.
  // Belleza y artículos varios se quedan con la cotización básica, que es lo
  // que necesita quien vende cosas hechas.
  { value: 'moda_textiles', label: 'Moda y textiles', emoji: '🧵', gremios: ['confeccion'], familia: 'comercio' },
  { value: 'calzado', label: 'Calzado', emoji: '👟', gremios: ['confeccion'], familia: 'comercio' },
  { value: 'belleza', label: 'Belleza', emoji: '💄', gremios: [], familia: 'comercio' },
  { value: 'articulos_varios', label: 'Artículos varios', emoji: '📦', gremios: [], familia: 'comercio' },

  { value: 'otro', label: 'Otro', emoji: '💼', gremios: [], familia: 'otro' },
];

export const FAMILIAS: { key: TipoDeNegocio['familia']; label: string }[] = [
  { key: 'obra', label: 'Obra y construcción' },
  { key: 'comercio', label: 'Comercio' },
  { key: 'otro', label: '' },
];

/** Los de una familia, en el orden en que se declararon. */
export const tiposDe = (familia: TipoDeNegocio['familia']): TipoDeNegocio[] =>
  TIPOS_DE_NEGOCIO.filter(t => t.familia === familia && !t.oculto);

/** La tabla que consulta `gremiosVisibles`. Se deriva, no se repite. */
export const GREMIOS_POR_OFICIO: Record<string, GremioKey[]> =
  Object.fromEntries(TIPOS_DE_NEGOCIO.map(t => [t.value, t.gremios]));
