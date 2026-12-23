/**
 * QuoteModal — create and send a quote with tax options, images, and product picker.
 * Soporta dos modos: "Básica" (lista plana de ítems) y "Personalizada" (secciones
 * de carpintería con grupos/plantillas y cálculo automático, función Pro).
 */
import React, { useState } from 'react';
import { ModalWrapper } from './ModalWrapper';
import { CalculadoraInput, UnidadBotones } from './CalculadoraInput';
import { CurrencyInput } from './CurrencyInput';
import ProFeatureGuard from '../../ProFeatureGuard';
import { CatalogPickerOverlay } from './CatalogPicker';
import { FormaDePagoCampos, CondicionesEditor } from './CondicionesCotizacion';
import { CuadroDeTallasCampos } from './CuadroDeTallasCampos';
import { ComentariosConVinetas } from './ComentariosConVinetas';
import { REJILLAS, TIPOS_DE_TALLA, TIPOS_DEPORTIVA, tipoPorNombre, esNombreDePrenda, cuadroEnBlanco } from '../../../utils/tallas';
import { QuoteItem, Product, ProductCategory, ContactRole, QuoteMode, CarpentrySection, CarpentryCategoryKey, CarpentryLineItem, CarpentryMaterial, CarpentryUnit, MaterialUnit, PaymentAccount, CondicionesCotizacion, BloqueCondiciones } from '../../../types';
import { formatCurrency } from '../../../utils/currency';
import { totalDeTallas, subtotalDeItem } from '../../../utils/tallas';
import { leerImagenReducida } from '../../../utils/imagen';
import { calculateTax } from '../../../utils/taxCalculations';
import { CARPENTRY_CATEGORIES, GREMIOS, CarpentryCategoryConfig, computeGrandTotal, computeSectionSubtotal, computeGroupSubtotal, computeLineSubtotal, computeMaterialSubtotal, materialSugerido, cantidadSugerida, usaMedida, gremiosVisibles, cotizaPorTallas } from '../../../utils/carpentryCalculations';

interface QuoteModalProps {
  show: boolean;
  onClose: () => void;
  contactRole: ContactRole;
  items: QuoteItem[];
  validDays: string;
  taxType: 'none' | 'percentage' | 'aiu';
  taxPercentage: string;
  aiuAdmin: string;
  aiuImprevistos: string;
  aiuUtilidad: string;
  aiuIva: string;
  clientAddress: string;
  clientPhone: string;
  clientDocumento: string;
  showProductPicker: boolean;
  products: Product[];
  /** Carpetas del catálogo: el buscador de productos entra por ellas. */
  categories: ProductCategory[];
  // Item actions
  onAddItem: () => void;
  onDeleteItem: (index: number) => void;
  onUpdateItem: (index: number, field: keyof QuoteItem, value: any) => void;
  onUpdateItemPrice: (index: number, value: string) => void;
  onAddProductToQuote: (product: Product) => void;
  onShowProductPicker: (show: boolean) => void;
  // Image actions
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>, idx: number) => void;
  onRemoveImage: (itemIndex: number, imageIndex: number) => void;
  onUpdateItemImage: (index: number, url: string) => void;
  // Field setters
  onSetValidDays: (value: string) => void;
  onSetTaxType: (value: string) => void;
  onSetTaxPercentage: (value: string) => void;
  onSetAIUAdmin: (value: string) => void;
  onSetAIUImprevistos: (value: string) => void;
  onSetAIUUtilidad: (value: string) => void;
  onSetAIUIva: (value: string) => void;
  onSetClientAddress: (value: string) => void;
  onSetClientPhone: (value: string) => void;
  onSetClientDocumento: (value: string) => void;
  // Forma de pago y condiciones
  /** Las cuentas de la libreta, para adjuntar uno donde consignar. */
  paymentAccounts: PaymentAccount[];
  anticipoPorcentaje: string;
  cuentaCobroId: string;
  condiciones: CondicionesCotizacion;
  onSetAnticipo: (valor: string) => void;
  onSetCuentaCobro: (id: string) => void;
  onSetCondicion: (clave: keyof CondicionesCotizacion, campo: keyof BloqueCondiciones, valor: boolean | string) => void;
  /** Guarda las condiciones en el perfil, para las próximas cotizaciones. */
  onGuardarPlantilla?: () => void;
  guardandoPlantilla?: boolean;
  plantillaGuardada?: boolean;
  onSend: () => void;
  /** Enseña la cotización como quedaría, sin crearla todavía. */
  onPreview: () => void;
  /** Un aviso arriba del formulario, como el del borrador retomado. */
  aviso?: React.ReactNode;
  /** Subiendo las fotos antes de mandar: el botón lo dice y no deja repetir. */
  enviando?: boolean;
  /** Al editar o copiar una cotización ya enviada, el modal lo dice en su título y su botón. */
  titulo?: string;
  etiquetaEnviar?: string;
  // Personalizada (carpintería) — función Pro
  isPro?: boolean;
  esAdmin?: boolean;
  trialEndsAt?: string | null;
  subscriptionEndsAt?: string | null;
  /** El oficio del usuario. Decide qué capítulos de cotización ve. */
  businessType?: string;
  mode: QuoteMode;
  sections: CarpentrySection[];
  onSetMode: (mode: QuoteMode) => void;
  onAddSection: (category: CarpentryCategoryKey) => void;
  onRemoveSection: (sectionId: string) => void;
  onAddCarpentryItem: (sectionId: string, groupId: string) => void;
  onUpdateCarpentryItem: (sectionId: string, groupId: string, itemId: string, field: keyof CarpentryLineItem, value: any) => void;
  onRemoveCarpentryItem: (sectionId: string, groupId: string, itemId: string) => void;
  onUpdateGroupLabel: (sectionId: string, groupId: string, label: string) => void;
  onUpdateSectionName: (sectionId: string, name: string) => void;
}

/**
 * Titular de un grupo que se puede renombrar en el sitio.
 *
 * Vacío no vale: un titular sin nombre deja el documento con un hueco, así que
 * al salir del campo en blanco vuelve el nombre que tenía al entrar.
 */
const TitularEditable: React.FC<{
  value: string;
  onChange: (v: string) => void;
  className?: string;
  stopClick?: boolean;
}> = ({ value, onChange, className = '', stopClick }) => {
  const alEntrar = React.useRef(value);
  return (
    <input
      type="text"
      value={value}
      placeholder="Nombre del titular"
      onFocus={() => { alEntrar.current = value; }}
      onChange={e => onChange(e.target.value)}
      onBlur={() => { if (!value.trim()) onChange(alEntrar.current); }}
      onClick={stopClick ? (e => e.stopPropagation()) : undefined}
      className={`min-w-0 bg-transparent outline-none border-b border-transparent focus:border-current ${className}`}
    />
  );
};

/** En qué se compran los materiales. Del más común al más raro. */
const MATERIAL_UNITS: MaterialUnit[] = ['UND', 'GALON', 'CUÑETE', 'BULTO', 'CAJA', 'LAMINA', 'ROLLO', 'M2', 'ML', 'KG', 'LITRO'];

const UNIT_LABEL: Record<CarpentryUnit, string> = {
  ML: 'Metro lineal',
  M2: 'Metro cuadrado',
  M3: 'Metro cúbico',
  UND: 'Unidad',
  PUNTO: 'Punto',
  VIAJE: 'Viaje',
  GLOBAL: 'Global',
};

/**
 * El material de una línea de mano de obra.
 *
 * Nace apagado: muchos maestros cobran solo la mano de obra y el material lo
 * pone el cliente. Al encenderlo se propone la misma medida y cantidad que el
 * trabajo —los 80 m² de pintura son los mismos 80 m² de muro— y el costo se
 * deja en 0, que es el único dato que hay que buscar.
 *
 * Apagarlo conserva lo escrito por si vuelve a encenderse: solo deja de sumar.
 */
const MaterialDeLaLinea: React.FC<{
  item: CarpentryLineItem;
  onChange: (material: CarpentryMaterial) => void;
}> = ({ item, onChange }) => {
  const m = item.material;
  const activo = !!m?.activo;
  const subtotal = computeMaterialSubtotal(item);
  const sugerida = cantidadSugerida(item);
  const set = (campo: keyof CarpentryMaterial, valor: unknown) =>
    onChange({ ...(m || { activo: true }), [campo]: valor } as CarpentryMaterial);

  return (
    <div className={`mt-2.5 rounded-lg border transition ${activo ? 'border-emerald-300 bg-emerald-50/60' : 'border-slate-200 bg-slate-50'}`}>
      <button
        type="button"
        onClick={() => onChange(activo ? { ...(m as CarpentryMaterial), activo: false } : materialSugerido(item))}
        className="w-full flex items-center gap-2 p-2"
      >
        <span className={`w-8 h-[18px] rounded-full flex items-center px-0.5 transition ${activo ? 'bg-emerald-500 justify-end' : 'bg-slate-300 justify-start'}`}>
          <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
        </span>
        <span className={`text-[10px] font-bold uppercase tracking-wide ${activo ? 'text-emerald-700' : 'text-slate-500'}`}>
          Material
        </span>
        {activo && subtotal > 0 && (
          <span className="ml-auto text-[11px] font-bold text-emerald-700">{formatCurrency(subtotal)}</span>
        )}
      </button>

      {activo && (
        <div className="px-2 pb-2.5">
          <div className="flex gap-1.5 mb-1.5">
            <input
              type="text"
              value={m?.descripcion || ''}
              onChange={e => set('descripcion', e.target.value)}
              placeholder="Qué material (ej. Vinilo Tipo 1)"
              className="flex-1 min-w-0 bg-white p-1.5 rounded-lg text-[11px] text-slate-900 placeholder-slate-400 outline-none border border-emerald-200 focus:border-emerald-500 transition"
            />
            <select
              value={m?.unit || 'UND'}
              onChange={e => set('unit', e.target.value as MaterialUnit)}
              className="w-24 bg-white p-1.5 rounded-lg text-[11px] font-semibold text-slate-900 outline-none border border-emerald-200 focus:border-emerald-500 transition"
            >
              {MATERIAL_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5 items-end">
            {/* El rendimiento va a la vista, no escondido: es lo que hace la
                cuenta, y cambia con el producto y las manos que se den. Al
                cambiarlo se vuelve a sugerir la cantidad. */}
            {usaMedida(item.unit) && (
              <div className="w-[72px]">
                <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5" title={`Cuántos ${item.unit} cubre cada ${m?.unit || 'UND'}`}>
                  Rinde {item.unit}
                </label>
                <CalculadoraInput
                  value={m?.rendimiento}
                  onCommit={value => {
                    const sugerida = cantidadSugerida(item, value);
                    onChange({ ...(m as CarpentryMaterial), rendimiento: value, ...(sugerida ? { quantity: sugerida } : {}) });
                  }}
                  className="w-full bg-white p-1.5 rounded-lg text-[11px] text-slate-900 outline-none border border-emerald-200 focus:border-emerald-500 transition"
                />
              </div>
            )}
            <div className="w-16">
              <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Cant.</label>
              <CalculadoraInput
                value={(m?.quantity ?? 1) || undefined}
                placeholder="0"
                onCommit={v => set('quantity', v ?? 0)}
                className="w-full bg-white p-1.5 rounded-lg text-[11px] text-slate-900 text-center font-bold outline-none border border-emerald-200 focus:border-emerald-500 transition"
              />
            </div>
            <div className="flex-1 min-w-[100px]">
              <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Costo por {m?.unit || 'UND'}</label>
              <CurrencyInput
                value={m?.unitCost || 0}
                onCommit={value => set('unitCost', value)}
                className="w-full bg-white p-1.5 rounded-lg text-[11px] text-slate-900 outline-none border border-emerald-200 focus:border-emerald-500 transition"
              />
            </div>
          </div>

          {sugerida !== null && (
            <p className="text-[9px] text-emerald-700/80 mt-1.5 leading-snug">
              {sugerida === (m?.quantity ?? 0)
                ? `Sugerido: ${sugerida} ${m?.unit || 'UND'} para ${(item.measure || 0) * (item.quantity || 0)} ${item.unit}. Ajústalo si compras de más.`
                : `Para ${(item.measure || 0) * (item.quantity || 0)} ${item.unit} harían falta ${sugerida} ${m?.unit || 'UND'}.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

const CarpentryItemRow: React.FC<{
  item: CarpentryLineItem;
  onUpdate: (field: keyof CarpentryLineItem, value: any) => void;
  onRemove: () => void;
  allowUnitChange?: boolean;
  /** En confección la cantidad se cuenta por tallas, no se escribe. */
  esConfeccion?: boolean;
  /** Abre el catálogo para traerse la foto de un producto a esta línea. */
  onPedirCatalogo?: () => void;
}> = ({ item, onUpdate, onRemove, allowUnitChange = true, esConfeccion = false, onPedirCatalogo }) => {
  const subtotal = computeLineSubtotal(item);

  return (
    <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-200/80 relative group">
      <button
        onClick={() => {
          // Un ítem vacío se quita sin preguntar; uno con datos, no.
          if ((item.description.trim() || subtotal > 0) && !window.confirm('¿Borrar este ítem?')) return;
          onRemove();
        }}
        className="absolute top-2.5 right-2.5 text-slate-300 hover:text-red-500 transition p-1"
      >
        <i className="fa-solid fa-trash text-xs"></i>
      </button>
      <input
        type="text"
        placeholder="Descripción del ítem..."
        value={item.description}
        onChange={e => onUpdate('description', e.target.value)}
        className="w-full bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 outline-none border-b border-transparent focus:border-slate-300 transition mb-2 pr-7"
      />
      {/* Qué prenda es. Una línea es UNA prenda: al elegir, las otras dos se
          van. Se podía cambiar de botón conservando lo escrito, y eso hacía
          creer que camisas y pantalones se podían pedir en el mismo ítem —solo
          contaba la prenda activa, así que el capital salía corto—. Para pedir
          otra prenda se agrega otro ítem, que es lo que suma.

          Elegida, queda sola y con una equis para corregirse: quien se
          equivoca de botón tiene que poder volver. */}
      {esConfeccion && (
        <div className="flex gap-1 mb-2">
          {item.tallas?.activo ? (
            <div className="flex-1 flex items-center gap-2 bg-indigo-600 text-white rounded-lg py-1.5 px-2.5">
              <i className={`${REJILLAS[item.tallas.tipo].icono} text-[10px]`}></i>
              <span className="text-[11px] font-bold flex-1">{REJILLAS[item.tallas.tipo].label}</span>
              <button
                type="button"
                onClick={() => onUpdate('tallas', undefined)}
                className="text-white/70 hover:text-white transition"
                aria-label="Cambiar de prenda"
              >
                <i className="fa-solid fa-xmark text-[11px]"></i>
              </button>
            </div>
          ) : (
            TIPOS_DE_TALLA.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => onUpdate('tallas', cuadroEnBlanco(t))}
                className="flex-1 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 bg-white text-slate-600 border border-slate-200 hover:border-indigo-300"
              >
                <i className={`${REJILLAS[t].icono} text-[9px]`}></i>
                {REJILLAS[t].label}
              </button>
            ))
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 items-end">
        {allowUnitChange && !esConfeccion && (
          <div className="w-20">
            <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Unidad</label>
            <select
              value={item.unit}
              onChange={e => onUpdate('unit', e.target.value as CarpentryUnit)}
              className="w-full bg-slate-50 p-1.5 rounded-lg text-[11px] font-semibold text-slate-900 outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition"
            >
              {(Object.keys(UNIT_LABEL) as CarpentryUnit[]).map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
        )}
        {item.unit === 'M2' && (
          <>
            <div className="w-16">
              <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Ancho</label>
              <CalculadoraInput
                value={item.width}
                onCommit={value => onUpdate('width', value)}
                className="w-full bg-slate-50 p-1.5 rounded-lg text-[11px] text-slate-900 outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition"
              />
            </div>
            <div className="w-16">
              <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Alto</label>
              <CalculadoraInput
                value={item.height}
                onCommit={value => onUpdate('height', value)}
                className="w-full bg-slate-50 p-1.5 rounded-lg text-[11px] text-slate-900 outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition"
              />
            </div>
            {/* El área se calcula de ancho × alto, pero también se puede
                escribir directa: en obra el maestro suele llegar con «son 45
                m² de pintura» y obligarle a inventarse dos lados para que
                salga esa cifra es trabajo de más. */}
            <div className={esConfeccion ? 'w-16' : 'w-24'}>
              {esConfeccion ? (
                <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">M²</label>
              ) : (
                <UnidadBotones unit={item.unit} onChange={u => onUpdate('unit', u)} />
              )}
              <CalculadoraInput
                value={item.measure}
                onCommit={value => onUpdate('measure', value)}
                className="w-full bg-slate-50 p-1.5 rounded-lg text-[11px] text-slate-900 font-bold text-center outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition"
              />
            </div>
          </>
        )}
        {(item.unit === 'ML' || item.unit === 'M3') && (
          <div className={esConfeccion ? 'w-16' : 'w-24'}>
            {!esConfeccion && item.unit === 'ML' ? (
              <UnidadBotones unit={item.unit} onChange={u => onUpdate('unit', u)} />
            ) : (
              <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">{item.unit}</label>
            )}
            <CalculadoraInput
              value={item.measure}
              onCommit={value => onUpdate('measure', value)}
              className="w-full bg-slate-50 p-1.5 rounded-lg text-[11px] text-slate-900 outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition"
            />
          </div>
        )}
        {/* Con tallas no hay casilla de cantidad: el mismo número se estaría
            escribiendo dos veces, en la casilla y en la rejilla. El total va en
            la cabecera de las tallas, que es donde se cuenta. */}
        {!item.tallas?.activo && !esConfeccion && (
          <div className="w-14">
            <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Cant.</label>
            <CalculadoraInput
              value={item.quantity || undefined}
              placeholder="0"
              onCommit={v => onUpdate('quantity', v ?? 0)}
              className="w-full bg-slate-50 p-1.5 rounded-lg text-[11px] text-slate-900 text-center outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition"
            />
          </div>
        )}
        {/* En confección no hay costo de línea: el precio va en cada talla,
            porque una XL no cuesta lo mismo que una S. Dejarlo aquí obligaba a
            escribir un precio que luego no se usaba. */}
        {!esConfeccion && (
          <div className="flex-1 min-w-[90px]">
            <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Costo unitario</label>
            <CurrencyInput
              symbol
              value={item.unitCost}
              onCommit={raw => onUpdate('unitCost', raw === '' ? 0 : Number(raw))}
              placeholder="$0"
              className="w-full bg-slate-50 p-1.5 rounded-lg text-[11px] text-slate-900 outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition"
            />
          </div>
        )}
        {/* En confección el subtotal se lee dentro del cuadro de tallas, al pie
            de las filas que lo forman. Aquí arriba era el mismo número dos
            veces, como pasaba con la cantidad. */}
        {!esConfeccion && (
        <div className="w-24 text-right">
          <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Subtotal</label>
          <div className={`text-xs font-bold py-1.5 ${subtotal > 0 ? 'text-slate-900' : 'text-slate-400'}`}>
            {formatCurrency(subtotal)}
          </div>
        </div>
        )}
      </div>
      {/* Image upload buttons */}
      <div className="mt-2.5">
        <div className="flex items-center gap-2 mb-2">
          <button
            type="button"
            onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.capture = 'environment' as any; input.onchange = (e) => {
              const files = (e.target as HTMLInputElement).files;
              if (files) {
                // Se reducen al adjuntarlas: a tamaño original, tres fotos son unos
                // 20 MB dentro del mensaje, que luego se cargan en cada apertura del
                // chat y viajan en cada envío.
                void Promise.all(Array.from(files).map(leerImagenReducida)).then(reducidas => {
                  onUpdate('images', [...(item.images || []), ...reducidas.filter(Boolean)]);
                });
              }
            }; input.click(); }}
            className="flex-1 bg-purple-50 text-purple-700 py-2 rounded-lg border border-purple-200 text-xs font-bold hover:bg-purple-100 transition flex items-center justify-center gap-1.5"
          >
            <i className="fa-solid fa-camera"></i> Cámara
          </button>
          <button
            type="button"
            onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.onchange = (e) => {
              const files = (e.target as HTMLInputElement).files;
              if (files) {
                // Se reducen al adjuntarlas: a tamaño original, tres fotos son unos
                // 20 MB dentro del mensaje, que luego se cargan en cada apertura del
                // chat y viajan en cada envío.
                void Promise.all(Array.from(files).map(leerImagenReducida)).then(reducidas => {
                  onUpdate('images', [...(item.images || []), ...reducidas.filter(Boolean)]);
                });
              }
            }; input.click(); }}
            className="flex-1 bg-pink-50 text-pink-700 py-2 rounded-lg border border-pink-200 text-xs font-bold hover:bg-pink-100 transition flex items-center justify-center gap-1.5"
          >
            <i className="fa-solid fa-image"></i> Galería
          </button>
          {onPedirCatalogo && (
            <button
              type="button"
              onClick={onPedirCatalogo}
              className="flex-1 bg-blue-50 text-blue-700 py-2 rounded-lg border border-blue-200 text-xs font-bold hover:bg-blue-100 transition flex items-center justify-center gap-1.5"
            >
              <i className="fa-solid fa-box"></i> Catálogo
            </button>
          )}
        </div>
        {item.images && item.images.length > 0 && (
          <div className="grid grid-cols-3 gap-2 mt-2">
            {item.images.map((imageUrl, imgIdx) => (
              <div key={imgIdx} className="relative rounded-lg overflow-hidden border border-slate-200">
                <img src={imageUrl} className="w-full h-20 object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    const newImages = item.images!.filter((_, i) => i !== imgIdx);
                    onUpdate('images', newImages);
                  }}
                  className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] hover:bg-red-600 shadow"
                >
                  <i className="fa-solid fa-times"></i>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* El cuadro de tallas: talla, cantidad y costo por fila. Va pegado al
          costo unitario porque es de donde arranca el precio de cada talla.
          Los botones de prenda ya están arriba, en el sitio de la unidad. */}
      {esConfeccion && (
        <CuadroDeTallasCampos
          tallas={item.tallas}
          costoBase={item.unitCost || 0}
          onChange={t => onUpdate('tallas', t)}
          ocultarTipos
        />
      )}

      <div className="mt-2.5">
        <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-1">Comentarios (Opcional)</label>
        <ComentariosConVinetas
          value={item.comments || ''}
          onChange={v => onUpdate('comments', v)}
          placeholder="Notas o especificaciones adicionales..."
          className="w-full bg-slate-50 p-2 rounded-lg text-xs text-slate-900 placeholder-slate-400 outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition resize-none"
          rows={3}
        />
      </div>
    </div>
  );
};

export const QuoteModal: React.FC<QuoteModalProps> = React.memo(({
  show, onClose, contactRole,
  items, validDays, taxType, taxPercentage,
  aiuAdmin, aiuImprevistos, aiuUtilidad, aiuIva,
  clientAddress, clientPhone, clientDocumento, showProductPicker, products, categories,
  onAddItem, onDeleteItem, onUpdateItem, onUpdateItemPrice,
  onAddProductToQuote, onShowProductPicker,
  onImageUpload, onRemoveImage, onUpdateItemImage,
  onSetValidDays, onSetTaxType, onSetTaxPercentage,
  onSetAIUAdmin, onSetAIUImprevistos, onSetAIUUtilidad, onSetAIUIva,
  onSetClientAddress, onSetClientPhone, onSetClientDocumento, onSend, onPreview, aviso, enviando, titulo, etiquetaEnviar,
  paymentAccounts, anticipoPorcentaje, cuentaCobroId, condiciones,
  onSetAnticipo, onSetCuentaCobro, onSetCondicion,
  onGuardarPlantilla, guardandoPlantilla, plantillaGuardada,
  isPro, esAdmin, trialEndsAt, subscriptionEndsAt, businessType, mode, sections, onSetMode, onAddSection, onRemoveSection,
  onAddCarpentryItem, onUpdateCarpentryItem, onRemoveCarpentryItem, onUpdateGroupLabel, onUpdateSectionName,
}) => {
  /**
   * Qué línea del modo personalizado pidió el catálogo.
   *
   * El mismo selector sirve a los dos modos, pero hacen cosas distintas: en la
   * cotización básica el producto entra como ítem nuevo, y aquí se trae a la
   * línea que se está llenando —su foto y su nombre— sin crear nada.
   */
  const [lineaQuePideCatalogo, setLineaQuePideCatalogo] =
    useState<{ sectionId: string; groupId: string; itemId: string } | null>(null);
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);
  // grupos activos (toggle ON) dentro de secciones fixedGroups (Cocinas Integrales)
  const [activeGroups, setActiveGroups] = useState<Record<string, boolean>>({});
  // grupos expandidos (muestran ítems) — solo para grupos activos
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  // La barra de servicios agregados puede plegarse para ganar espacio.
  const [barraPlegada, setBarraPlegada] = useState(false);

  // Al elegir una categoría, abrir su panel de una vez: es lo que el usuario
  // va a editar. onAddSection no devuelve el id, así que se detecta la que entró.
  // Solo cuando lo agrega quien está editando: al continuar una cotización las
  // secciones llegan de golpe y no debe abrirse ninguna, se ven las categorías.
  const sectionCount = React.useRef(sections.length);
  const agregandoSeccion = React.useRef(false);
  React.useEffect(() => {
    if (agregandoSeccion.current && sections.length > sectionCount.current) {
      setExpandedSectionId(sections[sections.length - 1].id);
      agregandoSeccion.current = false;
    }
    sectionCount.current = sections.length;
  }, [sections]);

  const editingSection = sections.find(s => s.id === expandedSectionId) ?? null;

  const toggleGroupActive = (groupId: string) => {
    setActiveGroups(prev => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      // si se desactiva, también colapsar
      if (!next[groupId]) setExpandedGroups(eg => ({ ...eg, [groupId]: false }));
      else setExpandedGroups(eg => ({ ...eg, [groupId]: true })); // activar = expandir
      return next;
    });
  };

  const basicaSubtotal = items.reduce((acc, i) => acc + subtotalDeItem(i), 0);
  // Qué capítulos le tocan a este usuario según su oficio. Vacío = ninguno, y
  // entonces solo se le ofrece la cotización básica.
  const gremios = gremiosVisibles(businessType);
  /**
   * Sin capítulos que enseñar, siempre básica.
   *
   * No basta con esconder las pestañas: el modo se guarda en el formulario y
   * alguien pudo dejarlo en «personalizada» antes de que su oficio cambiara.
   * Sin esto se quedaría mirando un selector de capítulos vacío y sin pestaña
   * para volver.
   */
  const modo: QuoteMode = gremios.length ? mode : 'basica';
  const personalizadaSubtotal = computeGrandTotal(sections);
  const subtotal = modo === 'personalizada' ? personalizadaSubtotal : basicaSubtotal;

  const result = calculateTax(subtotal, taxType, {
    percentage: parseFloat(taxPercentage) || 19,
    aiu: {
      adminPercent: parseFloat(aiuAdmin) || 5,
      imprevistosPercent: parseFloat(aiuImprevistos) || 5,
      utilidadPercent: parseFloat(aiuUtilidad) || 5,
      ivaPercent: parseFloat(aiuIva) || 19,
    },
  });

  const title = titulo ?? (contactRole === 'supplier' ? 'Enviar Cotización' : 'Nueva Cotización');
  const canSend = modo === 'personalizada' ? personalizadaSubtotal > 0 : items.some(i => i.description && i.price > 0);

  /**
   * Cuerpo editable de una sección. Se renderiza en el panel flotante, no
   * en la lista, para no editar dentro de un carril estrecho que además
   * comparte scroll con el resto del formulario.
   */
  const renderSectionBody = (section: CarpentrySection, config: CarpentryCategoryConfig) => (
                        <div className="px-3 pb-3 pt-2 space-y-2 bg-slate-100">
                          {section.groups.map(group => {
                            const groupSubtotal = computeGroupSubtotal(group);
                            const isFixed = config.fixedGroups;
                            const isActive = isFixed ? !!activeGroups[group.id] : true;
                            const isGroupExpanded = isFixed ? !!expandedGroups[group.id] : true;

                            if (isFixed) {
                              // ── Toggle button mode (Cocinas Integrales) ──
                              return (
                                <div key={group.id} className="rounded-xl overflow-hidden border border-slate-200">
                                  {/* Toggle header */}
                                  <div
                                    className={`flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-colors ${
                                      isActive
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-white text-slate-500 hover:bg-slate-50'
                                    }`}
                                    onClick={() => toggleGroupActive(group.id)}
                                  >
                                    {/* Toggle pill */}
                                    <div className={`w-9 h-5 rounded-full flex-shrink-0 flex items-center px-0.5 transition-colors ${
                                      isActive ? 'bg-white/30' : 'bg-slate-200'
                                    }`}>
                                      <div className={`w-4 h-4 rounded-full shadow transition-all ${
                                        isActive ? 'translate-x-4 bg-white' : 'translate-x-0 bg-white'
                                      }`} />
                                    </div>
                                    <TitularEditable
                                      value={group.label}
                                      onChange={v => onUpdateGroupLabel(section.id, group.id, v)}
                                      stopClick
                                      className={`flex-1 text-xs font-bold uppercase tracking-wide ${
                                        isActive ? 'text-white placeholder-white/60' : 'text-slate-600'
                                      }`}
                                    />
                                    {isActive && groupSubtotal > 0 && (
                                      <span className="text-[10px] font-semibold text-white/80">{formatCurrency(groupSubtotal)}</span>
                                    )}
                                    {isActive && (
                                      <button
                                        onClick={e => { e.stopPropagation(); setExpandedGroups(eg => ({ ...eg, [group.id]: !eg[group.id] })); }}
                                        className="ml-1 text-white/70 hover:text-white transition"
                                      >
                                        <i className={`fa-solid fa-chevron-down text-xs transition-transform ${isGroupExpanded ? 'rotate-180' : ''}`} />
                                      </button>
                                    )}
                                  </div>

                                  {/* Items — solo si activo y expandido */}
                                  {isActive && isGroupExpanded && (
                                    <div className="bg-slate-50 p-2.5 space-y-2">
                                      {group.items.map(item => {
                                        const subtotal = computeLineSubtotal(item);
                                        const isTemplate = !!item.isTemplate;
                                        return (
                                          <div key={item.id} className="bg-white p-2.5 rounded-lg shadow-sm relative">
                                            <button
                                              onClick={() => {
                                                // Un ítem vacío se quita sin preguntar; uno con datos, no.
                                                if ((item.description.trim() || subtotal > 0) && !window.confirm('¿Borrar este ítem?')) return;
                                                onRemoveCarpentryItem(section.id, group.id, item.id);
                                              }}
                                              className="absolute top-2 right-2 text-slate-300 hover:text-red-500 transition"
                                            >
                                              <i className="fa-solid fa-trash text-xs" />
                                            </button>
                                            {/* Description */}
                                            <input
                                              type="text"
                                              value={item.description}
                                              placeholder="Nombre del ítem..."
                                              onChange={e => {
                                                if (isTemplate) onUpdateCarpentryItem(section.id, group.id, item.id, 'isTemplate', false);
                                                onUpdateCarpentryItem(section.id, group.id, item.id, 'description', e.target.value);
                                              }}
                                              className={`w-full bg-transparent text-xs font-semibold mb-1.5 pr-6 outline-none border-b border-transparent focus:border-slate-300 transition ${
                                                isTemplate ? 'text-slate-900 placeholder-slate-900' : 'text-slate-700 placeholder-slate-400'
                                              }`}
                                            />
                                            <div className="flex flex-wrap gap-1.5 items-end">
                                              {/* Cualquier unidad que multiplique, no solo ML: los grupos
                                                  con plantilla eran solo los de cocina —ML y UND— y por eso
                                                  bastaba. Obra civil es casi toda m², y sin este campo no
                                                  había dónde escribir el área. */}
                                              {usaMedida(item.unit) && (
                                                <div className={config.gremio === 'confeccion' ? 'w-16' : 'w-24'}>
                                                  {config.gremio !== 'confeccion' && (item.unit === 'ML' || item.unit === 'M2') ? (
                                                    <UnidadBotones
                                                      unit={item.unit}
                                                      onChange={u => {
                                                        onUpdateCarpentryItem(section.id, group.id, item.id, 'isTemplate', false);
                                                        onUpdateCarpentryItem(section.id, group.id, item.id, 'unit', u);
                                                      }}
                                                    />
                                                  ) : (
                                                    <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">{item.unit}</label>
                                                  )}
                                                  <CalculadoraInput
                                                    value={isTemplate ? undefined : item.measure}
                                                    placeholder={isTemplate ? String(item.measure ?? '') : undefined}
                                                    onCommit={value => {
                                                      onUpdateCarpentryItem(section.id, group.id, item.id, 'isTemplate', false);
                                                      onUpdateCarpentryItem(section.id, group.id, item.id, 'measure', value);
                                                    }}
                                                    className={`w-full bg-slate-50 p-1.5 rounded-lg text-[11px] outline-none border border-slate-200 ${
                                                      isTemplate ? 'text-slate-300 placeholder-slate-300' : 'text-slate-900'
                                                    }`}
                                                  />
                                                </div>
                                              )}
                                              {/* Con tallas encendidas la cantidad se cuenta, no se
                                                  escribe: dejarla editable permitía que el número y
                                                  el desglose dijeran cosas distintas en el mismo
                                                  documento. */}
                                              <div className={`w-14 ${item.tallas?.activo ? 'hidden' : ''}`}>
                                                <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Cant.</label>
                                                <CalculadoraInput
                                                  value={isTemplate ? undefined : (item.quantity || undefined)}
                                                  placeholder={isTemplate ? String(item.quantity) : '0'}
                                                  onCommit={v => {
                                                    onUpdateCarpentryItem(section.id, group.id, item.id, 'isTemplate', false);
                                                    onUpdateCarpentryItem(section.id, group.id, item.id, 'quantity', v ?? 0);
                                                  }}
                                                  className={`w-full bg-slate-50 p-1.5 rounded-lg text-[11px] text-center outline-none border border-slate-200 ${
                                                    isTemplate ? 'text-slate-300 placeholder-slate-300' : 'text-slate-900'
                                                  }`}
                                                />
                                              </div>
                                              <div className="flex-1 min-w-[90px]">
                                                <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Costo unitario</label>
                                                <CurrencyInput
                                                  symbol
                                                  value={isTemplate ? undefined : item.unitCost}
                                                  onCommit={raw => {
                                                    // Al editar, quitar flag de plantilla
                                                    onUpdateCarpentryItem(section.id, group.id, item.id, 'isTemplate', false);
                                                    onUpdateCarpentryItem(section.id, group.id, item.id, 'unitCost', raw === '' ? 0 : Number(raw));
                                                  }}
                                                  placeholder="$0"
                                                  className={`w-full bg-slate-50 p-1.5 rounded-lg text-[11px] outline-none border border-slate-200 ${
                                                    isTemplate || !item.unitCost ? 'text-slate-400 placeholder-slate-400' : 'text-slate-900'
                                                  }`}
                                                />
                                              </div>
                                              <div className="w-24 text-right">
                                                <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-0.5">Subtotal</label>
                                                <div className={`text-xs font-bold py-1.5 ${
                                                  subtotal > 0 ? 'text-slate-900' : 'text-slate-400'
                                                }`}>
                                                  {formatCurrency(subtotal)}
                                                </div>
                                              </div>
                                            </div>
                                            {/* Image upload buttons */}
                                            <div className="mt-2.5">
                                              <div className="flex items-center gap-2 mb-2">
                                                <button
                                                  type="button"
                                                  onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.capture = 'environment' as any; input.onchange = (e) => {
                                                    const files = (e.target as HTMLInputElement).files;
                                                    if (files) {
                                                      // Reducidas al adjuntar: ver utils/imagen.
                                                      void Promise.all(Array.from(files).map(leerImagenReducida)).then(reducidas => {
                                                        onUpdateCarpentryItem(section.id, group.id, item.id, 'images',
                                                          [...(item.images || []), ...reducidas.filter(Boolean)]);
                                                      });
                                                    }
                                                  }; input.click(); }}
                                                  className="flex-1 bg-purple-50 text-purple-700 py-2 rounded-lg border border-purple-200 text-xs font-bold hover:bg-purple-100 transition flex items-center justify-center gap-1.5"
                                                >
                                                  <i className="fa-solid fa-camera"></i> Cámara
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.onchange = (e) => {
                                                    const files = (e.target as HTMLInputElement).files;
                                                    if (files) {
                                                      // Reducidas al adjuntar: ver utils/imagen.
                                                      void Promise.all(Array.from(files).map(leerImagenReducida)).then(reducidas => {
                                                        onUpdateCarpentryItem(section.id, group.id, item.id, 'images',
                                                          [...(item.images || []), ...reducidas.filter(Boolean)]);
                                                      });
                                                    }
                                                  }; input.click(); }}
                                                  className="flex-1 bg-pink-50 text-pink-700 py-2 rounded-lg border border-pink-200 text-xs font-bold hover:bg-pink-100 transition flex items-center justify-center gap-1.5"
                                                >
                                                  <i className="fa-solid fa-image"></i> Galería
                                                </button>
                                                {/* Las fotos de un producto del catálogo, a este ítem. Igual
                                                    que en las demás categorías: trae la foto y, si el ítem aún
                                                    no tiene nombre, el del producto. */}
                                                <button
                                                  type="button"
                                                  onClick={() => setLineaQuePideCatalogo({ sectionId: section.id, groupId: group.id, itemId: item.id })}
                                                  className="flex-1 bg-blue-50 text-blue-700 py-2 rounded-lg border border-blue-200 text-xs font-bold hover:bg-blue-100 transition flex items-center justify-center gap-1.5"
                                                >
                                                  <i className="fa-solid fa-box"></i> Catálogo
                                                </button>
                                              </div>
                                              {item.images && item.images.length > 0 && (
                                                <div className="grid grid-cols-3 gap-2 mt-2">
                                                  {item.images.map((imageUrl, imgIdx) => (
                                                    <div key={imgIdx} className="relative rounded-lg overflow-hidden border border-slate-200">
                                                      <img src={imageUrl} className="w-full h-20 object-cover" />
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          const newImages = item.images!.filter((_, i) => i !== imgIdx);
                                                          onUpdateCarpentryItem(section.id, group.id, item.id, 'images', newImages);
                                                        }}
                                                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] hover:bg-red-600 shadow"
                                                      >
                                                        <i className="fa-solid fa-times"></i>
                                                      </button>
                                                    </div>
                                                  ))}
                                                </div>
                                              )}
                                              {/* El desglose por tallas. En un pedido de equipo es
                                                  lo que se manda a producción: no son «20
                                                  camisetas», son 3 S, 8 M, 6 L y 3 XL. Solo en
                                                  confección; en obra una línea no tiene tallas. */}
                                              {config.gremio === 'confeccion' && (
                                                <CuadroDeTallasCampos
                                                  tallas={item.tallas}
                                                  costoBase={item.unitCost || 0}
                                                  tipos={config.key === 'ropa_deportiva' ? TIPOS_DEPORTIVA : undefined}
                                                  tipoInicial={config.key === 'ropa_deportiva' ? tipoPorNombre(item.description) : undefined}
                                                  onChange={t => {
                                                    // La línea toma el nombre de la prenda elegida
                                                    // mientras nadie la haya escrito a mano: si no,
                                                    // el documento diría «Uniforme» encima de un
                                                    // desglose de camisetas.
                                                    //
                                                    // No vale mirar `isTemplate`: encender las
                                                    // tallas ya lo apaga, y entonces cambiar de
                                                    // prenda después dejaba el nombre viejo.
                                                    if (config.key === 'ropa_deportiva' && t?.tipo && esNombreDePrenda(item.description)) {
                                                      onUpdateCarpentryItem(section.id, group.id, item.id, 'description', REJILLAS[t.tipo].label);
                                                    }
                                                    onUpdateCarpentryItem(section.id, group.id, item.id, 'isTemplate', false);
                                                    onUpdateCarpentryItem(section.id, group.id, item.id, 'tallas', t);
                                                  }}
                                                />
                                              )}

                                              <div className="mt-2.5">
                                                <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-1">Comentarios</label>
                                                <ComentariosConVinetas
                                                  value={item.comments || ''}
                                                  onChange={v => onUpdateCarpentryItem(section.id, group.id, item.id, 'comments', v)}
                                                  placeholder="Notas o especificaciones..."
                                                  className="w-full bg-slate-50 p-2 rounded-lg text-xs text-slate-900 placeholder-slate-400 outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition resize-none"
                                                  rows={2}
                                                />
                                              </div>

                                              {/* El material de este trabajo. Solo en obra blanca, y no en
                                                  el capítulo que ya es todo material. */}
                                              {config.gremio === 'obra_civil' && !config.soloMaterial && (
                                                <MaterialDeLaLinea
                                                  item={item}
                                                  onChange={material => onUpdateCarpentryItem(section.id, group.id, item.id, 'material', material)}
                                                />
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })}
                                      <button
                                        type="button"
                                        onClick={() => onAddCarpentryItem(section.id, group.id)}
                                        className="w-full py-2 bg-white text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 border border-dashed border-slate-300 transition flex items-center justify-center gap-1.5"
                                      >
                                        <i className="fa-solid fa-plus text-xs" /> Agregar Ítem
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            }

                            // ── Modo normal (otras categorías) ──
                            return (
                              <div key={group.id}>
                                <div className="flex items-center justify-between mb-1.5">
                                  <TitularEditable
                                    value={group.label}
                                    onChange={v => onUpdateGroupLabel(section.id, group.id, v)}
                                    className="flex-1 text-[10px] font-bold text-slate-500 uppercase tracking-wide"
                                  />
                                  <span className="text-[10px] font-semibold text-slate-600">{formatCurrency(groupSubtotal)}</span>
                                </div>
                                <div className="space-y-1.5">
                                  {group.items.map(item => (
                                    <CarpentryItemRow
                                      key={item.id}
                                      item={item}
                                      esConfeccion={config.gremio === 'confeccion'}
                                      onPedirCatalogo={() => setLineaQuePideCatalogo({ sectionId: section.id, groupId: group.id, itemId: item.id })}
                                      allowUnitChange={!config.fixedGroups}
                                      onUpdate={(field, value) => onUpdateCarpentryItem(section.id, group.id, item.id, field, value)}
                                      onRemove={() => onRemoveCarpentryItem(section.id, group.id, item.id)}
                                    />
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onAddCarpentryItem(section.id, group.id)}
                                  className="mt-2 w-full py-2 bg-white text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 border border-dashed border-slate-300 transition flex items-center justify-center gap-1.5"
                                >
                                  <i className="fa-solid fa-plus text-xs"></i> Agregar Ítem
                                </button>
                              </div>
                            );
                          })}
                        </div>
  );

  /** Panel flotante de edición: ocupa todo el modal mientras se arma la sección. */
  const sectionEditor = editingSection && (() => {
    const config = CARPENTRY_CATEGORIES.find(c => c.key === editingSection.category)!;
    return (
      <div className="absolute inset-0 z-10 flex flex-col bg-slate-100 rounded-2xl overflow-hidden animate-fade-in">
        <div className={`flex items-center gap-2.5 p-3.5 flex-shrink-0 bg-gradient-to-r ${config.colorFrom} ${config.colorTo}`}>
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
            <i className={`${config.icon} text-xs text-white`}></i>
          </div>
          <div className="flex-1 min-w-0">
            <TitularEditable
              value={editingSection.name}
              onChange={v => onUpdateSectionName(editingSection.id, v)}
              className="w-full text-xs font-bold text-white placeholder-white/60"
            />
            <div className="text-[10px] font-semibold text-white/70">{formatCurrency(computeSectionSubtotal(editingSection))}</div>
          </div>
          <button
            type="button"
            onClick={() => setExpandedSectionId(null)}
            className="text-white/70 hover:text-white transition p-1"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {renderSectionBody(editingSection, config)}
        </div>

        <div className="p-3 flex-shrink-0 bg-white border-t border-slate-200">
          <button
            type="button"
            onClick={() => setExpandedSectionId(null)}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-2.5 rounded-xl font-bold text-sm shadow-lg shadow-blue-500/25 hover:shadow-xl transition active:scale-[0.99] flex items-center justify-center gap-2"
          >
            <i className="fa-solid fa-check"></i> Listo
          </button>
        </div>
      </div>
    );
  })();

  /**
   * El catálogo entra como panel flotante, no como lista dentro del
   * formulario: con muchos productos la lista no se podía recorrer, y el
   * panel deja buscar por carpetas sin perder lo ya escrito.
   */
  /**
   * El producto elegido va a la línea que lo pidió, o al listado básico.
   *
   * A la línea se le lleva la foto y, si aún no tiene nombre, el del producto:
   * pisarle una descripción ya escrita sería perderle el trabajo a quien la
   * escribió. El precio no se toca, que en confección vive en cada talla.
   */
  const tomarDelCatalogo = (product: Product) => {
    if (!lineaQuePideCatalogo) {
      onAddProductToQuote(product);
      return;
    }
    const { sectionId, groupId, itemId } = lineaQuePideCatalogo;
    const fotos = product.images?.length ? product.images : (product.image ? [product.image] : []);
    const actual = sections
      .find(sec => sec.id === sectionId)?.groups
      .find(g => g.id === groupId)?.items
      .find(i => i.id === itemId);

    if (fotos.length) {
      onUpdateCarpentryItem(sectionId, groupId, itemId, 'images', [...(actual?.images ?? []), ...fotos]);
    }
    if (!actual?.description?.trim()) {
      onUpdateCarpentryItem(sectionId, groupId, itemId, 'description', product.name);
    }
    setLineaQuePideCatalogo(null);
  };

  const catalogPicker = (showProductPicker || lineaQuePideCatalogo) && (
    <CatalogPickerOverlay
      products={products}
      categories={categories}
      onSelectProduct={tomarDelCatalogo}
      onClose={() => { setLineaQuePideCatalogo(null); onShowProductPicker(false); }}
    />
  );

  // Barra fija con cada servicio agregado. Se pliega con su flechita, y cada fila
  // trae editar y borrar: no hace falta bajar a una lista dentro del formulario.
  const barraDeServicios = modo === 'personalizada' && sections.length > 0 ? (
    <div>
      <button
        type="button"
        onClick={() => setBarraPlegada(p => !p)}
        aria-expanded={!barraPlegada}
        className="w-full flex items-center justify-between mb-1.5"
      >
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
          Servicios agregados · {sections.length}
        </span>
        <i className={`fa-solid fa-chevron-down text-xs text-slate-500 transition-transform ${barraPlegada ? '-rotate-90' : ''}`}></i>
      </button>
      {!barraPlegada && (
        <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-0.5">
          {sections.map(section => {
            const cfg = CARPENTRY_CATEGORIES.find(c => c.key === section.category);
            const itemCount = section.groups.reduce((n, g) => n + g.items.filter(i => !i.isTemplate).length, 0);
            const ya = itemCount > 0 ? ` con sus ${itemCount} ítem${itemCount === 1 ? '' : 's'}` : '';
            return (
              <div key={section.id} className="w-full flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-2.5 py-2 shadow-sm">
                {cfg && (
                  <span className={`w-6 h-6 rounded-md bg-gradient-to-br ${cfg.colorFrom} ${cfg.colorTo} flex items-center justify-center text-white flex-shrink-0`}>
                    <i className={`${cfg.icon} text-[10px]`}></i>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setExpandedSectionId(section.id)}
                  className="flex-1 min-w-0 text-left"
                >
                  <span className="block text-[11px] font-bold text-slate-800 leading-tight truncate">{section.name}</span>
                  <span className="block text-[10px] font-semibold text-slate-500">{formatCurrency(computeSectionSubtotal(section))}</span>
                </button>
                <button
                  type="button"
                  aria-label="Editar servicio"
                  onClick={() => setExpandedSectionId(section.id)}
                  className="p-1.5 text-slate-400 hover:text-blue-600 transition"
                >
                  <i className="fa-solid fa-pen-to-square text-xs"></i>
                </button>
                <button
                  type="button"
                  aria-label="Borrar servicio"
                  onClick={() => { if (window.confirm(`¿Borrar «${section.name}»${ya}?`)) onRemoveSection(section.id); }}
                  className="p-1.5 text-slate-400 hover:text-red-500 transition"
                >
                  <i className="fa-solid fa-trash text-xs"></i>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  ) : undefined;

  return (
    <ModalWrapper
      show={show}
      onClose={onClose}
      title={title}
      icon="fa-file-invoice-dollar"
      iconColor="text-blue-600"
      // Los dos a la vez: el catálogo (z-20) se abre encima del panel del
      // servicio (z-10) cuando lo pide un ítem, y al cerrarlo se vuelve al ítem.
      overlay={<>{sectionEditor}{catalogPicker}</>}
      pie={barraDeServicios}
    >
      {aviso}
      {/* Las pestañas solo tienen sentido si hay capítulos que enseñar. Para un
          abogado o un sastre, la cotización básica es toda la cotización. */}
      {gremios.length > 0 && (
      <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
        <button
          type="button"
          onClick={() => onSetMode('basica')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${mode === 'basica' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Básica
        </button>
        <button
          type="button"
          onClick={() => onSetMode('personalizada')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 ${mode === 'personalizada' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Personalizada
          {!isPro && <i className="fa-solid fa-crown text-amber-500 text-[10px]"></i>}
        </button>
      </div>
      )}

      <div className="space-y-4">
        {/* Validity */}
        <div>
          <label className="text-xs text-slate-700 font-bold uppercase mb-1.5 block tracking-wide">Vigencia (Días)</label>
          <select
            value={validDays}
            onChange={e => onSetValidDays(e.target.value)}
            className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition"
          >
            <option value="7" className="text-slate-900 bg-white">7 Días</option>
            <option value="15" className="text-slate-900 bg-white">15 Días</option>
            <option value="30" className="text-slate-900 bg-white">30 Días</option>
          </select>
        </div>

        {/* Client data */}
        <div>
          <label className="text-xs text-slate-700 font-bold uppercase mb-1.5 block tracking-wide">Datos del Cliente (Opcional)</label>
          <input
            type="text"
            value={clientAddress}
            onChange={(e) => onSetClientAddress(e.target.value)}
            placeholder="Dirección del cliente"
            className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 placeholder-slate-400 mb-2 outline-none focus:border-blue-500 focus:bg-white transition"
          />
          <input
            type="text"
            value={clientPhone}
            onChange={(e) => onSetClientPhone(e.target.value)}
            placeholder="Celular o usuario de WhatsApp del cliente"
            className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition mb-2"
          />
          {/* Si el contacto ya tiene documento, viene puesto; lo que se cambie
              aquí vale para esta cotización y se guarda en su ficha al enviar. */}
          <input
            type="text"
            value={clientDocumento}
            onChange={(e) => onSetClientDocumento(e.target.value)}
            placeholder="Documento del cliente (cédula, NIT o RUT)"
            autoCapitalize="none"
            autoCorrect="off"
            className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white transition"
          />
        </div>

        {modo === 'basica' ? (
          <>
            {/* Items */}
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div key={idx} className="bg-slate-50 p-3 rounded-xl border border-slate-200 relative group">
                  <button
                    onClick={() => {
                      // Un ítem vacío se quita sin preguntar; uno con datos, no.
                      if (!item.description.trim() && !(item.price > 0) || window.confirm('¿Borrar este ítem?')) onDeleteItem(idx);
                    }}
                    className="absolute top-2 right-2 text-slate-400 hover:text-red-500 transition p-1"
                  >
                    <i className="fa-solid fa-trash text-xs"></i>
                  </button>
                  <input
                    type="text"
                    placeholder="Producto o servicio..."
                    value={item.description}
                    onChange={e => onUpdateItem(idx, 'description', e.target.value)}
                    className="w-full bg-white p-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 font-semibold placeholder-slate-400 mb-2 pr-8 outline-none focus:border-blue-500 transition"
                  />
                  <div className="flex gap-2">
                    <div className="w-20">
                      {/* Con tallas la cantidad no se escribe: sale de sumarlas,
                          y dejarla editable permitía que dijeran cosas
                          distintas en el mismo documento. */}
                      {item.tallas?.activo ? (
                        <input
                          type="number"
                          value={totalDeTallas(item.tallas)}
                          readOnly
                          className="w-full p-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-center outline-none bg-indigo-50 text-indigo-700 cursor-default"
                        />
                      ) : (
                        <CalculadoraInput
                          placeholder="Cant."
                          value={item.quantity || undefined}
                          onCommit={v => onUpdateItem(idx, 'quantity', v ?? 0)}
                          className="w-full p-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-center placeholder-slate-400 outline-none focus:border-blue-500 transition bg-white text-slate-900"
                        />
                      )}
                    </div>
                    <div className="flex-1 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">$</span>
                      <CurrencyInput
                        placeholder="Precio Unit."
                        value={item.price}
                        onCommit={raw => onUpdateItemPrice(idx, raw)}
                        className="w-full bg-white p-2.5 pl-7 rounded-xl border border-slate-200 text-sm text-slate-900 font-semibold placeholder-slate-400 outline-none focus:border-blue-500 transition"
                      />
                    </div>
                  </div>
                  {/* Image upload buttons */}
                  <div className="mt-2.5">
                    <div className="flex items-center gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.capture = 'environment' as any; input.onchange = (e) => onImageUpload(e as any, idx); input.click(); }}
                        className="flex-1 bg-purple-50 text-purple-700 py-2 rounded-lg border border-purple-200 text-xs font-bold hover:bg-purple-100 transition flex items-center justify-center gap-1.5"
                      >
                        <i className="fa-solid fa-camera"></i> Cámara
                      </button>
                      <button
                        type="button"
                        onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.onchange = (e) => onImageUpload(e as any, idx); input.click(); }}
                        className="flex-1 bg-pink-50 text-pink-700 py-2 rounded-lg border border-pink-200 text-xs font-bold hover:bg-pink-100 transition flex items-center justify-center gap-1.5"
                      >
                        <i className="fa-solid fa-image"></i> Galería
                      </button>
                    </div>
                    {item.images && item.images.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 mt-2">
                        {item.images.map((imageUrl, imgIdx) => (
                          <div key={imgIdx} className="relative rounded-lg overflow-hidden border border-slate-200">
                            <img src={imageUrl} className="w-full h-20 object-cover" />
                            <button
                              type="button"
                              onClick={() => onRemoveImage(idx, imgIdx)}
                              className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] hover:bg-red-600 shadow"
                            >
                              <i className="fa-solid fa-times"></i>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* Las tallas son de confección. A un carpintero ofrecerle
                        «Cotizar por tallas» debajo de una puerta no le dice
                        nada, y le hace dudar de si la aplicación es para él. */}
                    {cotizaPorTallas(businessType) && (
                      <CuadroDeTallasCampos
                        tallas={item.tallas}
                        costoBase={item.price || 0}
                        onChange={t => onUpdateItem(idx, 'tallas', t)}
                      />
                    )}
                    {(!item.images || item.images.length === 0) && item.image && (
                      <div className="relative inline-block mt-2 rounded-lg overflow-hidden border border-slate-200">
                        <img src={item.image} className="w-full h-20 object-cover" />
                        <button
                          type="button"
                          onClick={() => onUpdateItemImage(idx, '')}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] hover:bg-red-600 shadow"
                        >
                          <i className="fa-solid fa-times"></i>
                        </button>
                      </div>
                    )}
                    <div className="mt-2.5">
                      <label className="text-[9px] text-slate-400 font-semibold uppercase block mb-1">Comentarios (Opcional)</label>
                      <ComentariosConVinetas
                        value={item.comments || ''}
                        onChange={v => onUpdateItem(idx, 'comments', v)}
                        placeholder="Notas o especificaciones..."
                        className="w-full bg-white p-2 rounded-lg text-xs text-slate-900 placeholder-slate-400 outline-none border border-slate-200 focus:border-blue-500 transition resize-none"
                        rows={2}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add item buttons */}
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={onAddItem}
                className="flex-1 py-2.5 bg-white text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 border border-dashed border-slate-300 transition flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-plus text-xs"></i> Ítem Vacío
              </button>
              <button
                type="button"
                onClick={() => onShowProductPicker(true)}
                className="flex-1 py-2.5 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold hover:bg-blue-100 border border-blue-200 transition flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-box text-xs"></i> Catálogo
              </button>
            </div>

          </>
        ) : (
          <ProFeatureGuard isPro={isPro} trialEndsAt={trialEndsAt} subscriptionEndsAt={subscriptionEndsAt} esAdmin={esAdmin}>
            <div className="mb-4">
              {/* Selector de capítulos, agrupado por oficio.
                  Van los dos juntos y no en pantallas separadas porque una
                  remodelación normal mezcla las dos cosas: se tumba un muro,
                  se pinta, y de paso se monta la cocina. */}
              {GREMIOS.filter(g => gremios.includes(g.key)).map(gremio => {
                const categorias = CARPENTRY_CATEGORIES.filter(c => c.gremio === gremio.key);
                if (!categorias.length) return null;
                return (
                  <div key={gremio.key} className="mb-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5 px-0.5">
                      {gremio.label}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {categorias.map(cat => (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => { agregandoSeccion.current = true; onAddSection(cat.key); }}
                          className="bg-white p-2.5 rounded-xl shadow-sm hover:shadow-md transition flex flex-col items-center gap-1.5"
                        >
                          <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${cat.colorFrom} ${cat.colorTo} flex items-center justify-center text-white shadow-sm ${cat.shadowColor}`}>
                            <i className={`${cat.icon} text-sm`}></i>
                          </div>
                          <span className="text-[10px] font-semibold text-slate-700 text-center leading-tight">{cat.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              {sections.length === 0 && (
                <div className="text-center py-6 text-slate-400 text-xs italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Elige una categoría arriba para empezar a armar la cotización.
                </div>
              )}
            </div>
          </ProFeatureGuard>
        )}

        {/* Tax Options */}
        <div className="mb-4">
          <label className="text-xs text-slate-700 font-bold uppercase mb-2 block tracking-wide">Impuestos</label>
          <div className="flex bg-slate-100 p-1 rounded-xl mb-3">
            {(['none', 'percentage', 'aiu'] as const).map(type => (
              <button key={type} type="button" onClick={() => onSetTaxType(type)}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${taxType === type ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {type === 'none' ? 'No aplica' : type === 'percentage' ? 'Porcentaje' : 'AIU'}
              </button>
            ))}
          </div>
          {taxType === 'percentage' && (
            <div className="flex items-center gap-2">
              <input type="number" value={taxPercentage} onChange={(e) => onSetTaxPercentage(e.target.value)} placeholder="19" className="w-24 bg-white p-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500" />
              <span className="text-sm font-bold text-slate-600">%</span>
            </div>
          )}
          {taxType === 'aiu' && (
            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-2">
              <p className="font-bold mb-2 text-xs text-blue-800">AIU (Administración, Imprevistos, Utilidad)</p>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="text-[10px] text-blue-700 font-semibold block mb-1">Administración (%)</label><input type="number" value={aiuAdmin} onChange={(e) => onSetAIUAdmin(e.target.value)} className="w-full bg-white p-2 rounded-lg border border-blue-200 text-xs font-semibold text-slate-900" step="0.1" min="0" /></div>
                <div><label className="text-[10px] text-blue-700 font-semibold block mb-1">Imprevistos (%)</label><input type="number" value={aiuImprevistos} onChange={(e) => onSetAIUImprevistos(e.target.value)} className="w-full bg-white p-2 rounded-lg border border-blue-200 text-xs font-semibold text-slate-900" step="0.1" min="0" /></div>
                <div><label className="text-[10px] text-blue-700 font-semibold block mb-1">Utilidad (%)</label><input type="number" value={aiuUtilidad} onChange={(e) => onSetAIUUtilidad(e.target.value)} className="w-full bg-white p-2 rounded-lg border border-blue-200 text-xs font-semibold text-slate-900" step="0.1" min="0" /></div>
                <div><label className="text-[10px] text-blue-700 font-semibold block mb-1">IVA sobre Utilidad (%)</label><input type="number" value={aiuIva} onChange={(e) => onSetAIUIva(e.target.value)} className="w-full bg-white p-2 rounded-lg border border-blue-200 text-xs font-semibold text-slate-900" step="0.1" min="0" /></div>
              </div>
            </div>
          )}
        </div>

        {/* Total Summary */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 mb-4 space-y-2">
          <div className="flex justify-between text-xs text-slate-600 font-semibold"><span>Subtotal:</span><span>{formatCurrency(subtotal)}</span></div>
          {taxType !== 'none' && result.taxAmount > 0 && (
            <>
              {taxType === 'aiu' && result.breakdown && (
                <>
                  <div className="flex justify-between text-[11px] text-slate-500"><span>Administración ({aiuAdmin}%):</span><span>{formatCurrency(result.breakdown.administracion)}</span></div>
                  <div className="flex justify-between text-[11px] text-slate-500"><span>Imprevistos ({aiuImprevistos}%):</span><span>{formatCurrency(result.breakdown.imprevistos)}</span></div>
                  <div className="flex justify-between text-[11px] text-slate-500"><span>Utilidad ({aiuUtilidad}%):</span><span>{formatCurrency(result.breakdown.utilidad)}</span></div>
                  <div className="flex justify-between text-[11px] text-slate-500"><span>IVA sobre Utilidad ({aiuIva}%):</span><span>{formatCurrency(result.breakdown.ivaUtilidad)}</span></div>
                  <div className="flex justify-between text-xs font-bold text-blue-700 border-t border-slate-200 pt-1 mt-1"><span>Total AIU:</span><span>{formatCurrency(result.taxAmount)}</span></div>
                </>
              )}
              {taxType === 'percentage' && (
                <div className="flex justify-between text-xs text-slate-600 font-semibold"><span>Impuesto ({taxPercentage}%):</span><span>{formatCurrency(result.taxAmount)}</span></div>
              )}
            </>
          )}
          <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-200 pt-2"><span>Total:</span><span className="text-blue-600">{formatCurrency(result.total)}</span></div>
        </div>

        {/* Cómo se paga: en todos los oficios. Se cobra un anticipo lo mismo
            cotizando una cocina que un domicilio. */}
        <FormaDePagoCampos
          total={result.total}
          anticipoPorcentaje={anticipoPorcentaje}
          cuentaCobroId={cuentaCobroId}
          cuentas={paymentAccounts}
          onSetAnticipo={onSetAnticipo}
          onSetCuenta={onSetCuentaCobro}
        />

        {/* Y bajo qué condiciones: solo en los oficios que tienen capítulos,
            que son carpintería y obra. Donde se cotiza y se entrega el mismo
            día, un pliego de garantías y suministros no viene a cuento. */}
        {gremios.length > 0 && (
          <CondicionesEditor
            condiciones={condiciones}
            onSetCondicion={onSetCondicion}
            onGuardarPlantilla={onGuardarPlantilla}
            guardandoPlantilla={guardandoPlantilla}
            plantillaGuardada={plantillaGuardada}
          />
        )}

        <button
          type="button"
          onClick={onPreview}
          disabled={!canSend || enviando}
          className="w-full bg-white text-blue-700 py-3 rounded-xl font-bold border border-blue-200 hover:bg-blue-50 transition active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <i className="fa-solid fa-eye"></i> Vista previa
        </button>

        <button
          onClick={onSend}
          disabled={!canSend || enviando}
          className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 rounded-xl font-bold shadow-lg shadow-blue-500/25 hover:shadow-xl transition active:scale-[0.99] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {enviando ? (
            <><i className="fa-solid fa-circle-notch fa-spin"></i> Subiendo las fotos…</>
          ) : (
            <><i className="fa-solid fa-paper-plane"></i> {etiquetaEnviar ?? (contactRole === 'supplier' ? 'Enviar Cotización' : 'Crear Cotización')}</>
          )}
        </button>
      </div>
    </ModalWrapper>
  );
});

QuoteModal.displayName = 'QuoteModal';
