import React, { useEffect, useRef, useState } from 'react';
import { FAMILIAS, TIPOS_DE_NEGOCIO, tiposDe, TipoDeNegocio } from '../utils/tiposDeNegocio';

interface SelectorDeOficioProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * Tipo de negocio, con los grupos (Obra y construcción, Comercio…) que se
 * pueden contraer con su flechita. Sustituye al <select> nativo, que no puede
 * plegar sus grupos.
 *
 * Por defecto se ve abierto solo el grupo del oficio elegido; si no hay ninguno
 * elegido, se ven todos.
 */
export const SelectorDeOficio: React.FC<SelectorDeOficioProps> = ({ value, onChange, className = '', disabled = false }) => {
  const [abierto, setAbierto] = useState(false);
  // Solo guarda lo que el usuario cambió; lo demás sale de la regla de arriba.
  const [plegadas, setPlegadas] = useState<Record<string, boolean>>({});
  const raiz = useRef<HTMLDivElement>(null);
  const actual = TIPOS_DE_NEGOCIO.find(t => t.value === value);

  useEffect(() => {
    if (!abierto) return;
    const cerrarSiFuera = (e: MouseEvent | TouchEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', cerrarSiFuera);
    document.addEventListener('touchstart', cerrarSiFuera);
    return () => {
      document.removeEventListener('mousedown', cerrarSiFuera);
      document.removeEventListener('touchstart', cerrarSiFuera);
    };
  }, [abierto]);

  const estaPlegada = (familia: string): boolean =>
    plegadas[familia] ?? (actual ? actual.familia !== familia : false);

  const alternar = (familia: string) =>
    setPlegadas(p => ({ ...p, [familia]: !estaPlegada(familia) }));

  const elegir = (t: TipoDeNegocio) => {
    onChange(t.value);
    setAbierto(false);
  };

  const opcion = (t: TipoDeNegocio) => (
    <button
      key={t.value}
      type="button"
      role="option"
      aria-selected={t.value === value}
      onClick={() => elegir(t)}
      className={`w-full text-left px-4 py-2.5 text-sm transition ${
        t.value === value ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'
      }`}
    >
      {t.emoji} {t.label}
    </button>
  );

  return (
    <div ref={raiz} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAbierto(a => !a)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={`w-full flex items-center justify-between gap-2 text-left ${className}`}
      >
        <span className={actual ? '' : 'text-slate-400'}>
          {actual ? `${actual.emoji} ${actual.label}` : 'Selecciona una opción'}
        </span>
        <i className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>

      {abierto && (
        <div
          role="listbox"
          className="absolute z-50 mt-1 w-full max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl py-1"
        >
          {FAMILIAS.map(f => {
            const tipos = tiposDe(f.key);
            if (!tipos.length) return null;
            // «Otro» no tiene encabezado: va suelto al final.
            if (!f.label) return <React.Fragment key={f.key}>{tipos.map(opcion)}</React.Fragment>;

            const plegada = estaPlegada(f.key);
            return (
              <div key={f.key}>
                <button
                  type="button"
                  onClick={() => alternar(f.key)}
                  aria-expanded={!plegada}
                  className="w-full flex items-center justify-between px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-500 hover:bg-slate-50 transition"
                >
                  <span>{f.label}</span>
                  <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${plegada ? '-rotate-90' : ''}`} />
                </button>
                {!plegada && tipos.map(opcion)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
