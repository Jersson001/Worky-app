/**
 * Página pública del catálogo: lo que ve quien escanea el QR.
 *
 * No es React a propósito: se pinta antes de montar la app, porque quien llega
 * aquí no tiene sesión y no debe toparse con el login.
 *
 * **La pinta la app, no un iframe.** La instantánea de Storage se sigue bajando
 * igual, pero aquí se lee y se dibuja a mano. Antes se metía tal cual en un
 * iframe con `sandbox` y sin `allow-scripts`, y eso la dejaba muerta: ahí dentro
 * no corre una línea de JavaScript, así que no podía haber un «me gusta» encima
 * de cada foto ni forma de que la app se enterara de nada. Se intentó con trucos
 * de CSS —`details`, `:target`— y da para navegar, no para elegir.
 *
 * Al pintarla nosotros no hace falta abrirle permisos a HTML publicado por un
 * usuario: ese HTML nunca se ejecuta, solo se lee. Y sigue funcionando con los
 * catálogos publicados antes de todo esto, porque lo que se lee es su estructura.
 */
import { fetchCatalogHtml, guardarPedidoPendiente, registrarVisita } from '../services/catalogShareService';
import { seguirEnServidor, dejarDeSeguirEnServidor } from '../services/avisosService';
import {
  calificarTienda, miCalificacion, opinionesDe, puedeCalificar, quitarMiCalificacion, resumenDeCalificaciones,
} from '../services/calificacionesService';
import {
  estrellasEnTexto, promedioEnTexto, repartoEnPorcentajes, textoDeLaCabecera, textoDeOpiniones,
} from '../utils/calificaciones';
import { haceCuanto } from '../utils/avisos';
import { supabase } from '../services/supabaseConfig';
import { guardarTienda, leerTiendas, quitarTienda } from '../utils/tiendasGuardadas';
import { analizarVideo, esHttps, NOMBRE_DE_PLATAFORMA } from '../utils/enlaces';

interface ProductoDelCatalogo {
  nombre: string;
  /** El comentario que se escribió al crear el producto. */
  descripcion?: string;
  precio: string;
  /** Stock reportado en la instantánea, si existe. */
  stock?: number;
  /** Todas sus fotos. La primera es la principal. */
  fotos: string[];
  /** El enlace a su video, ya comprobado, y cómo se llama la plataforma. */
  video?: { url: string; plataforma: string };
}

interface CarpetaDelCatalogo {
  nombre: string;
  portada?: string;
  /** Los productos que cuelgan directamente de ella, sin los de sus subcarpetas. */
  productos: ProductoDelCatalogo[];
  /** Un nivel: las subcarpetas no tienen otras dentro. */
  subcarpetas?: CarpetaDelCatalogo[];
}

interface Catalogo {
  negocio: string;
  /** Local, centro comercial y dirección, ya juntos. Para quien quiere ir. */
  ubicacion?: string;
  ciudad?: string;
  logo?: string;
  /** Las redes del negocio, solo con direcciones https. */
  redes?: Array<{ nombre: string; url: string }>;
  carpetas: CarpetaDelCatalogo[];
  /** Lo que no está en ninguna carpeta, o los catálogos planos enteros. */
  sueltos: ProductoDelCatalogo[];
}

/** Una foto marcada con «me gusta», que es lo que acaba viajando al vendedor. */
interface FotoElegida {
  imagen: string;
  /** Cómo se llama en el mensaje: «cocina m1» o «cocina m1 (foto 2)». */
  etiqueta: string;
}

const FUENTE = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

/**
 * Cuántas fotos se dejan mandar de una vez.
 *
 * El tope es del almacenamiento del navegador, no del gusto: las fotos viajan
 * como data URL en localStorage hasta que el cliente se registra, y si no caben
 * el pedido se guarda sin ellas.
 */
const MAX_ELEGIDAS = 6;

const aviso = (texto: string) => {
  document.body.innerHTML =
    `<p style="font-family:${FUENTE};color:#64748b;text-align:center;padding:48px 24px">${escaparHtml(texto)}</p>`;
};

const boton = (texto: string, fondo: string, alPulsar: () => void, colorTexto = '#fff'): HTMLButtonElement => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  b.style.cssText =
    'border:0;cursor:pointer;padding:10px 16px;min-height:44px;border-radius:12px;font-weight:600;' +
    `font-size:.875rem;background:${fondo};color:${colorTexto};font-family:${FUENTE};` +
    'display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background .15s,opacity .15s';
  b.onclick = alPulsar;
  return b;
};

const inicialesDe = (nombre: string): string =>
  nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() || '')
    .join('') || 'W';

const inyectarEstilosVitrina = () => {
  if (document.getElementById('worky-vitrina-styles')) return;
  const style = document.createElement('style');
  style.id = 'worky-vitrina-styles';
  style.textContent = `
    *, *::before, *::after { box-sizing: border-box; }
    .wk-container {
      max-width: 1152px;
      margin: 0 auto;
    }
    .wk-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    @media (min-width: 768px) {
      .wk-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
      }
    }
    @media (min-width: 1024px) {
      .wk-grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 16px;
      }
    }
    .wk-chips {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      -ms-overflow-style: none;
      scrollbar-width: none;
      padding: 2px 0;
    }
    .wk-chips::-webkit-scrollbar {
      display: none;
    }
    .wk-clamp-2 {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .wk-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: border-color .15s, box-shadow .15s;
    }
    .wk-card:hover {
      border-color: #cbd5e1;
      box-shadow: 0 4px 12px rgba(15, 23, 42, .05);
    }
    .wk-btn-primary:hover { background: #1d4ed8 !important; }
    .wk-btn-neutral:hover { background: #e2e8f0 !important; }
    .wk-icon-btn:hover { background: #f8fafc !important; border-color: #cbd5e1 !important; }
  `;
  document.head.appendChild(style);
};

const youtubeEmbedUrl = (url: string): string | null => {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v') || '';
        return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null;
      }
      const m = u.pathname.match(/^\/(?:shorts|embed)\/([a-zA-Z0-9_-]{6,20})/);
      return m ? `https://www.youtube.com/embed/${m[1]}` : null;
    }
  } catch { /* url no válida */ }
  return null;
};

/** Para comparar nombres sin que importen mayúsculas, tildes ni espacios de más. */
const sinAdornos = (texto: string): string =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** El texto de un vendedor, listo para ir dentro de un atributo o de un `innerHTML`. */
const escaparHtml = (texto: string): string =>
  texto.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/**
 * El precio de una tarjeta, o vacío si no lo tiene.
 *
 * El HTML publicado escribe «Consultar precio» cuando no hay precio, y eso
 * salía pintado como si fuera uno: la gente preguntaba por qué no se podía
 * tocar. Es un letrero, no un dato, así que aquí se lee como «no hay precio» y
 * la tarjeta ofrece preguntarlo. Se reconoce por la clase, y por el texto para
 * los catálogos publicados antes de que la llevara.
 */
const precioDe = (card: Element): string => {
  const p = card.querySelector('.precio');
  if (!p || p.classList.contains('sin-precio')) return '';
  const texto = p.textContent?.trim() || '';
  return /^consultar precio$/i.test(texto) ? '' : texto;
};

/**
 * La portada de una carpeta que no tiene foto.
 *
 * Antes era un cuadro de color con la inicial, que no dice nada: dos carpetas
 * que empiezan igual se ven iguales. Ahora se pinta el nombre entero como una
 * portada de verdad, con una serif —la que trae el teléfono, sin pedirle nada a
 * ningún servidor— sobre un fondo oscuro con una raya fina encima.
 *
 * El nombre se corta a tres renglones: en 150 px de ancho, más que eso ya no se
 * lee, y el nombre completo está justo debajo, en el pie de la ficha.
 */
const SERIF = "Georgia,'Noto Serif','Times New Roman',serif";

const portadaDeNombre = (nombre: string, alto = 110): string =>
  `<span style="height:${alto}px;display:flex;flex-direction:column;align-items:center;` +
  `justify-content:center;gap:7px;padding:10px 12px;box-sizing:border-box;` +
  `background:linear-gradient(135deg,#1e293b,#334155);color:#fff;text-align:center">` +
  '<span style="width:26px;height:2px;background:rgba(255,255,255,.55);flex:none"></span>' +
  `<span style="font-family:${SERIF};font-size:.98rem;font-weight:600;line-height:1.25;` +
  `letter-spacing:.01em;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;` +
  `overflow:hidden">${escaparHtml(nombre)}</span></span>`;

/** Etiqueta de una foto dentro de su producto: la 1ª lleva el nombre a secas. */
const etiquetaDe = (producto: string, i: number): string =>
  i === 0 ? producto : `${producto} (foto ${i + 1})`;

/**
 * Saca la estructura del catálogo de la instantánea publicada.
 *
 * Se lee del HTML y no de la base porque el visitante no tiene sesión y los
 * productos de otro no son suyos para consultarlos. Además así funciona con los
 * catálogos publicados antes, sin republicarlos: de esos sale una sola foto por
 * producto y ninguna carpeta, que es justo lo que tenían.
 */
export const leerCatalogo = (html: string): Catalogo => {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  /**
   * El video de una tarjeta. El HTML lo publica el vendedor, así que NO se
   * confía en el enlace tal cual: se vuelve a analizar y solo pasa si es un video
   * de una plataforma conocida, y lo que se pinta es la forma limpia que sale de
   * ahí, no lo que traía la página.
   */
  const videoDe = (card: Element): ProductoDelCatalogo['video'] => {
    const v = analizarVideo(card.querySelector('.video a')?.getAttribute('href') || '');
    return v ? { url: v.url, plataforma: NOMBRE_DE_PLATAFORMA[v.plataforma] } : undefined;
  };

  const leerProducto = (card: Element): ProductoDelCatalogo => {
    const rawStock = card.getAttribute('data-stock');
    const stockNum = rawStock !== null && rawStock !== '' && !Number.isNaN(Number(rawStock)) ? Number(rawStock) : undefined;
    const rawDesc = card.querySelector('.desc')?.textContent?.trim();
    const descripcion = rawDesc && !/^error al analizar la imagen\.?$/i.test(rawDesc) ? rawDesc : undefined;
    return {
      nombre: card.querySelector('h3')?.textContent?.trim() || 'Producto',
      // El HTML publicado ya la lleva en `.desc`; el visor no la leía.
      descripcion,
      precio: precioDe(card),
      stock: stockNum,
      // Todas las <img> de la tarjeta: en el catálogo nuevo son la principal y sus
      // miniaturas; en los publicados antes, la única que había.
      fotos: [...card.querySelectorAll('img')].map(i => i.getAttribute('src') || '').filter(Boolean),
      video: videoDe(card),
    };
  };

  // Nombre y portada se buscan en la cabecera de la propia carpeta: con
  // subcarpetas dentro, buscar en todo el elemento le daría a una carpeta sin
  // foto la de su primera subcarpeta. Los catálogos publicados antes no traen
  // cabecera y se leen entero, como siempre.
  const leerCarpeta = (c: Element): CarpetaDelCatalogo => {
    const cabecera = c.querySelector(':scope > summary') ?? c;
    const esSub = c.classList.contains('subcarpeta');
    return {
      nombre: cabecera.querySelector('.pie .nombre')?.textContent?.trim() || 'Carpeta',
      portada: cabecera.querySelector('img.portada')?.getAttribute('src') || undefined,
      // Los productos de la carpeta, sin los que están dentro de una subcarpeta
      // suya; en una subcarpeta, los que cuelgan de ella misma.
      productos: [...c.querySelectorAll('.card')]
        .filter(card => card.closest('.subcarpeta') === (esSub ? c : null))
        .map(leerProducto),
      subcarpetas: esSub ? [] : [...c.querySelectorAll('.subcarpeta')].map(leerCarpeta),
    };
  };

  const carpetas: CarpetaDelCatalogo[] = [...doc.querySelectorAll('.carpeta')].map(leerCarpeta);

  // Las tarjetas que no cuelgan de ninguna carpeta. En un catálogo plano son
  // todas; en uno con carpetas, normalmente ninguna.
  const sueltos = [...doc.querySelectorAll('.card')]
    .filter(card => !card.closest('.carpeta'))
    .map(leerProducto);

  const header = doc.querySelector('header');
  // Los catálogos publicados antes de la ubicación traen un solo `<p>`, el de la
  // ciudad, y sin clase: por eso el respaldo es el primero que haya.
  const texto = (sel: string) => header?.querySelector(sel)?.textContent?.trim() || undefined;
  return {
    negocio: header?.querySelector('h1')?.textContent?.trim() || 'el vendedor',
    ubicacion: texto('p.ubicacion'),
    ciudad: texto('p.ciudad') ?? texto('p:not(.ubicacion):not(.redes)'),
    logo: header?.querySelector('img')?.getAttribute('src') || undefined,
    redes: [...(header?.querySelectorAll('.redes a') ?? [])]
      .map(a => ({ nombre: a.textContent?.trim() || '', url: a.getAttribute('href') || '' }))
      .filter(r => r.nombre && esHttps(r.url))
      .slice(0, 8),
    carpetas,
    sueltos,
  };
};

/**
 * Pinta el catálogo de un usuario.
 *
 * La instantánea vive en Storage, pero Supabase sirve el HTML público como
 * text/plain con nosniff, de modo que abrir el objeto directamente enseñaba el
 * código fuente en vez de la página —que es lo que veía quien escaneaba el QR—.
 * Así que la bajamos y la pintamos aquí.
 */
export const mostrarCatalogo = async (userId: string): Promise<void> => {
  // El body de la app es oscuro con letra clara (ver index.html), pensado para
  // las pantallas de dentro. Esta página es de un visitante y es clara: sin
  // esto, los avisos salen en gris sobre casi negro.
  document.body.style.background = '#f8fafc';
  document.body.style.color = '#0f172a';

  aviso('Cargando catálogo…');
  const html = await fetchCatalogHtml(userId);

  if (!html) {
    aviso('No encontramos este catálogo. Puede que su dueño aún no lo haya publicado.');
    return;
  }

  void registrarVisita(userId);

  const cat = leerCatalogo(html);
  const enlace = window.location.href;

  // Quien ya entró a Worky con correo o celular no necesita que le ofrezcan
  // cuenta. La sesión está en el navegador aunque esta página no sea la app.
  // Una cuenta anónima (solo alias) sí: ahí la invitación a registrarse vale.
  let conCuenta = false;
  try {
    const { data } = await supabase.auth.getSession();
    conCuenta = !!data.session && data.session.user.is_anonymous !== true;
  } catch { /* sin sesión legible se trata como visitante */ }

  // ── Estado ────────────────────────────────────────────────────────────────
  const meGustan: FotoElegida[] = [];
  let busqueda = '';
  let carpetaFiltro: string | null = null;
  let subcarpetaFiltro: string | null = null;

  /** Todos los productos del catálogo para detectar si el negocio usa stock > 0. */
  const todosLosProductos: ProductoDelCatalogo[] = [
    ...cat.carpetas.flatMap(c => [...c.productos, ...(c.subcarpetas ?? []).flatMap(s => s.productos)]),
    ...cat.sueltos,
  ];
  const usaStock = todosLosProductos.some(p => (p.stock ?? 0) > 0);

  const gusta = (src: string) => !!src && meGustan.some(f => f.imagen === src);
  const productoSeleccionado = (p: ProductoDelCatalogo): boolean =>
    p.fotos.length > 0
      ? p.fotos.some(src => meGustan.some(f => f.imagen === src))
      : meGustan.some(f => f.etiqueta === p.nombre && !f.imagen);

  const toggleProductoRapido = (p: ProductoDelCatalogo) => {
    if (productoSeleccionado(p)) {
      for (let idx = meGustan.length - 1; idx >= 0; idx--) {
        const item = meGustan[idx];
        const coincide = p.fotos.length > 0
          ? p.fotos.includes(item.imagen)
          : (item.etiqueta === p.nombre && !item.imagen);
        if (coincide) meGustan.splice(idx, 1);
      }
      pintarCinta();
      pintarContenido();
      return;
    }
    if (meGustan.length >= MAX_ELEGIDAS) {
      alert(`Puedes seleccionar hasta ${MAX_ELEGIDAS} productos por consulta.`);
      return;
    }
    meGustan.push({ imagen: p.fotos[0] || '', etiqueta: etiquetaDe(p.nombre, 0) });
    pintarCinta();
    pintarContenido();
  };

  inyectarEstilosVitrina();
  document.body.innerHTML = '';
  document.body.style.fontFamily = FUENTE;
  document.body.style.margin = '0';
  document.body.style.background = '#f8fafc';
  document.body.style.color = '#0f172a';
  document.body.style.paddingBottom = '104px';

  // ── Header de Tienda estilo Marca Moderna ─────────────────────────────────
  const estaGuardada = () => leerTiendas().some(t => t.id === userId);
  const vieneDeWorky = (() => {
    try {
      return !!document.referrer && new URL(document.referrer).origin === window.location.origin;
    } catch {
      return false;
    }
  })();

  const cabecera = document.createElement('header');
  cabecera.style.cssText =
    'position:sticky;top:0;z-index:15;background:rgba(255,255,255,.97);backdrop-filter:blur(10px);' +
    'border-bottom:1px solid #e2e8f0';

  const cabeceraInner = document.createElement('div');
  cabeceraInner.className = 'wk-container';
  cabeceraInner.style.cssText = 'padding:12px 16px;display:flex;flex-direction:column;gap:8px';

  const filaSuperior = document.createElement('div');
  filaSuperior.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px';

  const bloqueTienda = document.createElement('div');
  bloqueTienda.style.cssText = 'display:flex;align-items:center;gap:10px;min-width:0;flex:1';

  if (vieneDeWorky && window.history.length > 1) {
    const volverAtras = document.createElement('button');
    volverAtras.type = 'button';
    volverAtras.textContent = '←';
    volverAtras.setAttribute('aria-label', 'Volver');
    volverAtras.title = 'Volver';
    volverAtras.className = 'wk-icon-btn';
    volverAtras.style.cssText =
      'border:1px solid #e2e8f0;cursor:pointer;width:40px;height:40px;border-radius:10px;font-weight:700;' +
      `font-size:1rem;background:#fff;color:#334155;font-family:${FUENTE};flex:none;display:inline-flex;align-items:center;justify-content:center`;
    volverAtras.onclick = () => history.back();
    bloqueTienda.appendChild(volverAtras);
  }

  const avatarEl = document.createElement('div');
  avatarEl.style.cssText =
    'width:44px;height:44px;border-radius:9999px;overflow:hidden;flex:none;border:1px solid #e2e8f0;' +
    'background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:.92rem';
  if (cat.logo) {
    avatarEl.innerHTML = `<img src="${escaparHtml(cat.logo)}" alt="${escaparHtml(cat.negocio)}" style="width:100%;height:100%;object-fit:cover;display:block">`;
  } else {
    avatarEl.textContent = inicialesDe(cat.negocio);
  }

  const infoTienda = document.createElement('div');
  infoTienda.style.cssText = 'min-width:0;flex:1';

  const nombreYRating = document.createElement('div');
  nombreYRating.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0';

  const tituloTienda = document.createElement('h1');
  tituloTienda.textContent = cat.negocio;
  tituloTienda.style.cssText =
    'font-size:1.05rem;font-weight:700;letter-spacing:-0.02em;color:#0f172a;margin:0;' +
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%';

  const chipOpiniones = document.createElement('button');
  chipOpiniones.type = 'button';
  chipOpiniones.style.cssText =
    'border:1px solid #e2e8f0;cursor:pointer;padding:2px 8px;border-radius:999px;font-weight:600;' +
    `font-size:.74rem;background:#f8fafc;color:#475569;font-family:${FUENTE};display:none;line-height:1.4;white-space:nowrap`;
  chipOpiniones.onclick = () => abrirOpiniones();

  nombreYRating.append(tituloTienda, chipOpiniones);
  infoTienda.appendChild(nombreYRating);

  const lugarTexto = [cat.ubicacion, cat.ciudad].filter(Boolean).join(' · ');
  if (lugarTexto || cat.redes?.length) {
    const subMeta = document.createElement('div');
    subMeta.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:2px';
    if (lugarTexto) {
      const loc = document.createElement('span');
      loc.textContent = lugarTexto;
      loc.style.cssText =
        'font-size:.75rem;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px';
      subMeta.appendChild(loc);
    }
    if (cat.redes?.length) {
      cat.redes.slice(0, 3).forEach(r => {
        const a = document.createElement('a');
        a.href = r.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = r.nombre;
        a.style.cssText =
          'color:#2563eb;text-decoration:none;font-size:.72rem;font-weight:600';
        subMeta.appendChild(a);
      });
    }
    infoTienda.appendChild(subMeta);
  }

  bloqueTienda.append(avatarEl, infoTienda);

  const accionesDerecha = document.createElement('div');
  accionesDerecha.style.cssText = 'display:flex;align-items:center;gap:6px;flex:none';

  const irAlChat = document.createElement('button');
  irAlChat.type = 'button';
  irAlChat.className = 'wk-icon-btn';
  irAlChat.style.cssText =
    `height:40px;padding:0 12px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;` +
    `font-family:${FUENTE};font-size:.82rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap`;
  irAlChat.innerHTML =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
    '<span>Chatear</span>';
  irAlChat.onclick = () => {
    window.location.href = `/?vendedor=${encodeURIComponent(userId)}`;
  };

  const estiloIconoOutline =
    `width:40px;height:40px;border-radius:10px;border:1px solid #e2e8f0;background:#fff;color:#334155;` +
    `font-family:${FUENTE};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:none;transition:background .15s,border-color .15s,color .15s`;

  const compartirBtn = document.createElement('button');
  compartirBtn.type = 'button';
  compartirBtn.className = 'wk-icon-btn';
  compartirBtn.setAttribute('aria-label', 'Compartir tienda');
  compartirBtn.title = 'Compartir tienda';
  compartirBtn.style.cssText = estiloIconoOutline;
  compartirBtn.innerHTML =
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>' +
    '<line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  compartirBtn.onclick = async () => {
    const texto = `Mira este catálogo:\n${enlace}`;
    if (navigator.share) {
      try {
        await navigator.share({ text: texto, url: enlace });
        return;
      } catch { /* fallback a WhatsApp */ }
    }
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(texto)}`, '_blank');
  };

  const copiarBtn = document.createElement('button');
  copiarBtn.type = 'button';
  copiarBtn.className = 'wk-icon-btn';
  copiarBtn.setAttribute('aria-label', 'Copiar enlace');
  copiarBtn.title = 'Copiar enlace';
  copiarBtn.style.cssText = estiloIconoOutline;
  const svgCopiar =
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const svgCopiado =
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="20 6 9 17 4 12"/></svg>';
  copiarBtn.innerHTML = svgCopiar;
  copiarBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      copiarBtn.innerHTML = svgCopiado;
      copiarBtn.style.color = '#0d9488';
      copiarBtn.style.borderColor = '#a7f3d0';
      copiarBtn.style.background = '#ecfdf5';
      copiarBtn.title = '¡Enlace copiado!';
      setTimeout(() => {
        copiarBtn.innerHTML = svgCopiar;
        copiarBtn.style.color = '#334155';
        copiarBtn.style.borderColor = '#e2e8f0';
        copiarBtn.style.background = '#fff';
        copiarBtn.title = 'Copiar enlace';
      }, 2000);
    } catch { /* sin portapapeles */ }
  };

  const guardar = document.createElement('button');
  guardar.type = 'button';
  guardar.className = 'wk-icon-btn';
  guardar.style.cssText = estiloIconoOutline;

  const pintarGuardar = () => {
    const g = estaGuardada();
    guardar.setAttribute('aria-label', g ? 'Siguiendo tienda' : 'Seguir tienda');
    guardar.title = g ? 'Siguiendo — toca para dejar de seguir' : 'Seguir tienda';
    guardar.style.background = g ? '#ecfdf5' : '#fff';
    guardar.style.color = g ? '#0d9488' : '#334155';
    guardar.style.borderColor = g ? '#a7f3d0' : '#e2e8f0';
    guardar.innerHTML = g
      ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>'
      : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  };

  const chipTiendas = document.createElement('button');
  chipTiendas.type = 'button';
  chipTiendas.className = 'wk-btn-neutral';
  chipTiendas.style.cssText =
    'border:1px solid #e2e8f0;background:#f8fafc;cursor:pointer;padding:0 10px;height:34px;border-radius:999px;' +
    `color:#475569;font-size:.75rem;font-weight:600;font-family:${FUENTE};white-space:nowrap;align-self:flex-start`;
  chipTiendas.onclick = () => abrirTiendasGuardadas();

  const pintarChip = () => {
    const n = leerTiendas().length;
    chipTiendas.style.display = n ? 'inline-flex' : 'none';
    chipTiendas.style.alignItems = 'center';
    chipTiendas.textContent = `Tiendas que sigo (${n})`;
  };

  guardar.onclick = () => {
    const ya = estaGuardada();
    const hecho = ya
      ? quitarTienda(userId)
      : guardarTienda({
          id: userId,
          negocio: cat.negocio,
          ubicacion: cat.ubicacion,
          ciudad: cat.ciudad,
          logo: cat.logo,
          enlace,
          guardadaEn: new Date().toISOString(),
        });

    if (!hecho) {
      alert('Tu navegador no deja seguir tiendas en este teléfono. Prueba fuera del modo incógnito.');
      return;
    }
    if (ya) void dejarDeSeguirEnServidor(userId);
    else void seguirEnServidor(userId);
    pintarGuardar();
    pintarChip();
    if (!ya) invitarARegistrarse();
  };

  accionesDerecha.append(irAlChat, compartirBtn, copiarBtn, guardar);
  filaSuperior.append(bloqueTienda, accionesDerecha);
  cabeceraInner.append(filaSuperior, chipTiendas);
  cabecera.appendChild(cabeceraInner);

  // ── Buscador Instantáneo y Píldoras de Carpetas ───────────────────────────
  const zonaFiltros = document.createElement('div');
  zonaFiltros.className = 'wk-container';
  zonaFiltros.style.cssText = 'padding:14px 16px 4px;display:flex;flex-direction:column;gap:10px';

  const buscadorWrap = document.createElement('div');
  buscadorWrap.style.cssText = 'position:relative;display:flex;align-items:center';
  const iconoLupa = document.createElement('span');
  iconoLupa.style.cssText =
    'position:absolute;left:14px;color:#94a3b8;pointer-events:none;display:flex;align-items:center';
  iconoLupa.innerHTML =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';

  const inputBuscar = document.createElement('input');
  inputBuscar.type = 'search';
  inputBuscar.placeholder = 'Buscar en esta tienda...';
  inputBuscar.setAttribute('aria-label', 'Buscar en esta tienda');
  inputBuscar.style.cssText =
    `width:100%;min-height:44px;padding:10px 40px 10px 40px;border-radius:12px;border:1px solid #e2e8f0;` +
    `background:#fff;color:#0f172a;font-size:.9rem;font-family:${FUENTE};outline:none`;
  inputBuscar.onfocus = () => { inputBuscar.style.borderColor = '#2563eb'; };
  inputBuscar.onblur = () => { inputBuscar.style.borderColor = '#e2e8f0'; };

  const limpiarBusqueda = document.createElement('button');
  limpiarBusqueda.type = 'button';
  limpiarBusqueda.textContent = '×';
  limpiarBusqueda.setAttribute('aria-label', 'Limpiar búsqueda');
  limpiarBusqueda.style.cssText =
    'position:absolute;right:8px;width:28px;height:28px;border:0;border-radius:999px;background:#f1f5f9;' +
    'color:#64748b;font-size:1rem;cursor:pointer;display:none;align-items:center;justify-content:center';

  inputBuscar.oninput = () => {
    busqueda = inputBuscar.value;
    limpiarBusqueda.style.display = busqueda.trim() ? 'inline-flex' : 'none';
    pintarContenido();
  };
  limpiarBusqueda.onclick = () => {
    inputBuscar.value = '';
    busqueda = '';
    limpiarBusqueda.style.display = 'none';
    pintarContenido();
    inputBuscar.focus();
  };

  buscadorWrap.append(iconoLupa, inputBuscar, limpiarBusqueda);
  zonaFiltros.appendChild(buscadorWrap);

  const filaChips = document.createElement('div');
  filaChips.className = 'wk-chips';
  const filaSubChips = document.createElement('div');
  filaSubChips.className = 'wk-chips';
  zonaFiltros.append(filaChips, filaSubChips);

  const contenido = document.createElement('div');
  contenido.className = 'wk-container';
  contenido.style.cssText = 'padding:12px 16px 16px';

  const cinta = document.createElement('div');

  document.body.append(cabecera, zonaFiltros, contenido, cinta);
  pintarGuardar();
  pintarChip();

  // ── Opiniones: la calificación de la tienda, a la vista ──────────────────────
  const pintarChipOpiniones = async () => {
    const r = await resumenDeCalificaciones(userId);
    if (!r) return;
    chipOpiniones.textContent = textoDeLaCabecera(r.total, r.promedio);
    chipOpiniones.style.display = 'inline-block';
  };
  void pintarChipOpiniones();

  // ── Detalle completo de producto (galería, descripción, YouTube y consulta) ─
  const abrirFoto = (producto: ProductoDelCatalogo, desde: number) => {
    let i = Math.max(0, Math.min(desde, Math.max(0, producto.fotos.length - 1)));

    const fondo = document.createElement('div');
    fondo.style.cssText =
      'position:fixed;inset:0;z-index:35;background:rgba(15,23,42,.68);display:flex;' +
      `align-items:flex-end;justify-content:center;padding:0;font-family:${FUENTE}`;

    const modal = document.createElement('div');
    modal.style.cssText =
      'background:#fff;color:#0f172a;width:100%;max-width:680px;max-height:92vh;' +
      'border-radius:18px 18px 0 0;overflow:hidden;display:flex;flex-direction:column;position:relative';

    if (window.innerWidth >= 640) {
      fondo.style.alignItems = 'center';
      fondo.style.padding = '16px';
      modal.style.borderRadius = '18px';
    }

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.textContent = '×';
    cerrar.setAttribute('aria-label', 'Cerrar');
    cerrar.style.cssText =
      'position:absolute;top:12px;right:12px;z-index:5;width:40px;height:40px;background:rgba(255,255,255,.92);' +
      'border:1px solid #e2e8f0;border-radius:999px;color:#0f172a;font-size:1.5rem;line-height:1;cursor:pointer;' +
      'display:flex;align-items:center;justify-content:center';

    const scrollBody = document.createElement('div');
    scrollBody.style.cssText = 'overflow-y:auto;flex:1';

    const galeriaWrap = document.createElement('div');
    galeriaWrap.style.cssText = 'position:relative;background:#f1f5f9';

    const foto = document.createElement('img');
    foto.style.cssText = 'width:100%;max-height:52vh;object-fit:contain;display:block;background:#f8fafc';

    const flecha = (texto: string, lado: 'left' | 'right', alPulsar: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      b.setAttribute('aria-label', lado === 'left' ? 'Foto anterior' : 'Foto siguiente');
      b.style.cssText =
        `position:absolute;${lado}:10px;top:50%;transform:translateY(-50%);width:40px;height:40px;` +
        'border:1px solid #e2e8f0;border-radius:999px;background:rgba(255,255,255,.9);color:#0f172a;font-size:1.4rem;' +
        'line-height:38px;cursor:pointer;padding:0';
      b.onclick = alPulsar;
      return b;
    };

    const minis = document.createElement('div');
    minis.style.cssText = 'display:flex;gap:8px;overflow-x:auto;padding:10px 16px;background:#fff;border-bottom:1px solid #f1f5f9';

    const cuerpo = document.createElement('div');
    cuerpo.style.cssText = 'padding:16px 20px 20px;display:flex;flex-direction:column;gap:10px';

    const titulo = document.createElement('h2');
    titulo.textContent = producto.nombre;
    titulo.style.cssText = 'font-size:1.15rem;font-weight:700;letter-spacing:-0.02em;color:#0f172a;margin:0';

    const precio = document.createElement('p');
    precio.textContent = producto.precio || 'Precio a consultar';
    precio.style.cssText = producto.precio
      ? 'font-size:1.25rem;font-weight:700;color:#0f172a;margin:0'
      : 'font-size:.95rem;font-weight:600;color:#2563eb;margin:0';

    cuerpo.append(titulo, precio);

    // Sin existencias no se dice nada; con existencias, la cantidad.
    if (usaStock && (producto.stock ?? 0) > 0) {
      const disponibles = document.createElement('span');
      disponibles.textContent = `Disponibles: ${producto.stock}`;
      disponibles.style.cssText =
        'align-self:flex-start;font-size:.75rem;font-weight:600;color:#047857;background:#ecfdf5;' +
        'border:1px solid #a7f3d0;padding:3px 9px;border-radius:999px';
      cuerpo.appendChild(disponibles);
    }

    if (producto.descripcion) {
      const desc = document.createElement('p');
      desc.textContent = producto.descripcion;
      desc.style.cssText = 'font-size:.9rem;color:#475569;line-height:1.5;margin:0;white-space:pre-line';
      cuerpo.appendChild(desc);
    }

    if (producto.video) {
      const embed = youtubeEmbedUrl(producto.video.url);
      if (embed) {
        const videoBox = document.createElement('div');
        videoBox.style.cssText =
          'position:relative;width:100%;padding-top:56.25%;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;background:#0f172a;margin-top:4px';
        const iframe = document.createElement('iframe');
        iframe.src = embed;
        iframe.title = `Video de ${producto.nombre}`;
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        iframe.allowFullscreen = true;
        iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
        videoBox.appendChild(iframe);
        cuerpo.appendChild(videoBox);
      }
      const enlace = document.createElement('a');
      enlace.href = producto.video.url;
      enlace.target = '_blank';
      enlace.rel = 'noopener noreferrer';
      enlace.textContent = `▶ Ver video en ${producto.video.plataforma}`;
      enlace.style.cssText = 'font-size:.85rem;font-weight:600;color:#2563eb;text-decoration:none';
      cuerpo.appendChild(enlace);
    }

    const footer = document.createElement('div');
    footer.style.cssText = 'padding:12px 20px 16px;border-top:1px solid #e2e8f0;background:#fff;display:flex;gap:8px';

    const gustar = document.createElement('button');
    gustar.type = 'button';
    gustar.style.cssText =
      'flex:1;border:0;cursor:pointer;padding:12px 20px;min-height:44px;border-radius:12px;font-weight:600;' +
      `font-size:.95rem;color:#fff;font-family:${FUENTE}`;

    const mostrar = (n: number) => {
      if (producto.fotos.length > 0) {
        i = (n + producto.fotos.length) % producto.fotos.length;
        const src = producto.fotos[i];
        foto.src = src;
        foto.alt = etiquetaDe(producto.nombre, i);
        minis.innerHTML = '';
        if (producto.fotos.length > 1) {
          minis.style.display = 'flex';
          producto.fotos.forEach((fSrc, idx) => {
            const thumb = document.createElement('button');
            thumb.type = 'button';
            thumb.style.cssText =
              `width:52px;height:52px;padding:0;border-radius:10px;overflow:hidden;cursor:pointer;flex:none;` +
              `border:2px solid ${idx === i ? '#2563eb' : '#e2e8f0'};background:#f1f5f9`;
            thumb.innerHTML = `<img src="${escaparHtml(fSrc)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">`;
            thumb.onclick = () => mostrar(idx);
            minis.appendChild(thumb);
          });
        } else {
          minis.style.display = 'none';
        }
      }
      const srcActual = producto.fotos[i] || '';
      const puesto = producto.fotos.length > 0 ? gusta(srcActual) : productoSeleccionado(producto);
      gustar.textContent = puesto ? '✓ En tu consulta — quitar' : 'Me interesa / Consultar';
      gustar.style.background = puesto ? '#0d9488' : '#2563eb';
    };

    function cerrarVisor() {
      document.removeEventListener('keydown', porTeclado);
      fondo.remove();
    }

    const porTeclado = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && producto.fotos.length > 1) mostrar(i + 1);
      else if (e.key === 'ArrowLeft' && producto.fotos.length > 1) mostrar(i - 1);
      else if (e.key === 'Escape') cerrarVisor();
    };

    gustar.onclick = () => {
      const src = producto.fotos[i] || '';
      if (producto.fotos.length > 0 ? gusta(src) : productoSeleccionado(producto)) {
        const idx = producto.fotos.length > 0
          ? meGustan.findIndex(x => x.imagen === src)
          : meGustan.findIndex(x => x.etiqueta === producto.nombre && !x.imagen);
        if (idx >= 0) meGustan.splice(idx, 1);
        mostrar(i);
        pintarCinta();
        pintarContenido();
        return;
      }
      if (meGustan.length >= MAX_ELEGIDAS) {
        alert(`Puedes seleccionar hasta ${MAX_ELEGIDAS} productos por consulta.`);
        return;
      }
      meGustan.push({ imagen: src, etiqueta: etiquetaDe(producto.nombre, i) });
      pintarCinta();
      pintarContenido();
      cerrarVisor();
    };

    if (producto.fotos.length > 0) {
      galeriaWrap.appendChild(foto);
      if (producto.fotos.length > 1) {
        galeriaWrap.append(
          flecha('‹', 'left', () => mostrar(i - 1)),
          flecha('›', 'right', () => mostrar(i + 1)),
        );
      }
      scrollBody.append(galeriaWrap, minis);
    }
    scrollBody.appendChild(cuerpo);
    footer.appendChild(gustar);
    modal.append(cerrar, scrollBody, footer);
    fondo.appendChild(modal);
    mostrar(i);
    cerrar.onclick = cerrarVisor;
    fondo.onclick = e => { if (e.target === fondo) cerrarVisor(); };
    document.addEventListener('keydown', porTeclado);
    document.body.appendChild(fondo);
  };

  function preguntarPrecio(p: ProductoDelCatalogo) {
    if (!productoSeleccionado(p)) {
      if (meGustan.length >= MAX_ELEGIDAS) {
        alert(`Puedes seleccionar hasta ${MAX_ELEGIDAS} productos por consulta.`);
      } else {
        meGustan.push({ imagen: p.fotos[0] || '', etiqueta: etiquetaDe(p.nombre, 0) });
        pintarCinta();
        pintarContenido();
      }
    }
    abrirMensaje(`Hola, ¿cuánto vale ${p.nombre}?`);
  }

  // ── Tarjeta de producto nivel e-commerce + selección en 1 toque ───────────
  const tarjeta = (p: ProductoDelCatalogo, nombreCarpeta?: string): HTMLElement => {
    const art = document.createElement('article');
    art.className = 'wk-card';
    art.style.cursor = 'pointer';

    const media = document.createElement('div');
    media.style.cssText =
      'position:relative;width:100%;aspect-ratio:4/5;background:#f1f5f9;overflow:hidden;border-radius:12px 12px 0 0';

    if (p.fotos.length > 0) {
      media.innerHTML =
        `<img src="${escaparHtml(p.fotos[0])}" alt="${escaparHtml(p.nombre)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block">`;
    } else {
      const sin = document.createElement('div');
      sin.textContent = 'Sin foto';
      sin.style.cssText =
        'width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:.82rem';
      media.appendChild(sin);
    }

    // Badges minimalistas en esquina superior si hay múltiples fotos o video
    if (p.fotos.length > 1 || p.video) {
      const topBadges = document.createElement('div');
      topBadges.style.cssText = 'position:absolute;top:8px;left:8px;display:flex;gap:4px;flex-wrap:wrap;pointer-events:none';
      if (p.fotos.length > 1) {
        const bFotos = document.createElement('span');
        bFotos.textContent = `1/${p.fotos.length}`;
        bFotos.style.cssText =
          'background:rgba(15,23,42,.68);backdrop-filter:blur(4px);color:#fff;font-size:11px;' +
          'font-weight:600;padding:3px 7px;border-radius:999px;line-height:1.2';
        topBadges.appendChild(bFotos);
      }
      if (p.video) {
        const bVideo = document.createElement('span');
        bVideo.textContent = '▶ Video';
        bVideo.style.cssText =
          'background:rgba(15,23,42,.68);backdrop-filter:blur(4px);color:#fff;font-size:11px;' +
          'font-weight:600;padding:3px 7px;border-radius:999px;line-height:1.2';
        topBadges.appendChild(bVideo);
      }
      media.appendChild(topBadges);
    }

    // Botón rápido + / ✓ en esquina inferior derecha para seleccionar en 1 toque
    const seleccionado = productoSeleccionado(p);
    const btnQuick = document.createElement('button');
    btnQuick.type = 'button';
    btnQuick.setAttribute('aria-label', seleccionado ? `Quitar ${p.nombre} de la consulta` : `Agregar ${p.nombre} a la consulta`);
    btnQuick.title = seleccionado ? 'Quitar de la consulta' : 'Agregar a la consulta';
    btnQuick.textContent = seleccionado ? '✓' : '+';
    btnQuick.style.cssText =
      'position:absolute;bottom:8px;right:8px;width:40px;height:40px;border-radius:9999px;cursor:pointer;' +
      'font-size:1.15rem;font-weight:700;display:flex;align-items:center;justify-content:center;' +
      `font-family:${FUENTE};transition:transform .12s,background .15s;` +
      (seleccionado
        ? 'background:#2563eb;color:#fff;border:1px solid #2563eb;box-shadow:0 4px 12px rgba(37,99,235,.35)'
        : 'background:rgba(255,255,255,.95);color:#0f172a;border:1px solid #e2e8f0;box-shadow:0 2px 8px rgba(15,23,42,.15)');
    btnQuick.onclick = (e) => {
      e.stopPropagation();
      toggleProductoRapido(p);
    };
    media.appendChild(btnQuick);

    art.appendChild(media);

    const cuerpo = document.createElement('div');
    cuerpo.style.cssText = 'padding:10px 12px 12px;display:flex;flex-direction:column;gap:4px;flex:1';

    const repiteCarpeta =
      !!nombreCarpeta && !!p.descripcion && sinAdornos(p.nombre) === sinAdornos(nombreCarpeta);

    const tituloTexto = repiteCarpeta && p.descripcion ? p.descripcion : p.nombre;
    const titulo = document.createElement('h3');
    titulo.className = 'wk-clamp-2';
    titulo.textContent = tituloTexto;
    titulo.style.cssText =
      'font-size:.875rem;font-weight:500;color:#334155;margin:0;line-height:1.35';
    cuerpo.appendChild(titulo);

    if (p.precio) {
      const precio = document.createElement('p');
      precio.textContent = p.precio;
      precio.style.cssText = 'font-size:1rem;font-weight:700;color:#0f172a;margin:auto 0 0;padding-top:4px';
      cuerpo.appendChild(precio);
    } else {
      const preguntar = document.createElement('button');
      preguntar.type = 'button';
      preguntar.textContent = 'Consultar precio';
      preguntar.style.cssText =
        `margin-top:auto;padding:6px 0 0;border:0;background:none;text-align:left;cursor:pointer;` +
        `font-size:.84rem;font-weight:600;color:#2563eb;font-family:${FUENTE}`;
      preguntar.onclick = (e) => {
        e.stopPropagation();
        preguntarPrecio(p);
      };
      cuerpo.appendChild(preguntar);
    }

    if (usaStock && (p.stock ?? 0) > 0) {
      const disponibles = document.createElement('span');
      disponibles.textContent = `Disponibles: ${p.stock}`;
      disponibles.style.cssText =
        'align-self:flex-start;margin-top:4px;font-size:.7rem;font-weight:600;color:#047857;' +
        'background:#ecfdf5;border:1px solid #a7f3d0;padding:2px 7px;border-radius:6px';
      cuerpo.appendChild(disponibles);
    }

    art.appendChild(cuerpo);
    art.onclick = () => abrirFoto(p, 0);
    return art;
  };

  // ── Renderizado de píldoras de carpetas y grid filtrado ───────────────────
  const productosDeCarpeta = (c: CarpetaDelCatalogo): ProductoDelCatalogo[] => [
    ...c.productos,
    ...(c.subcarpetas ?? []).flatMap(s => s.productos),
  ];

  const carpetasConItems = cat.carpetas.filter(c => productosDeCarpeta(c).length > 0);
  const mostrarChipsCarpetas = carpetasConItems.length > 0;

  function pintarChips() {
    filaChips.innerHTML = '';
    filaSubChips.innerHTML = '';
    if (!mostrarChipsCarpetas) {
      filaChips.style.display = 'none';
      filaSubChips.style.display = 'none';
      return;
    }
    filaChips.style.display = 'flex';

    const crearChip = (texto: string, activo: boolean, alPulsar: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      b.style.cssText =
        `flex:none;height:36px;padding:0 14px;border-radius:9999px;font-family:${FUENTE};` +
        'font-size:.82rem;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s,border-color .15s;' +
        (activo
          ? 'background:#0f172a;color:#fff;border:1px solid #0f172a'
          : 'background:#fff;color:#475569;border:1px solid #e2e8f0');
      b.onclick = alPulsar;
      return b;
    };

    filaChips.appendChild(
      crearChip('Todos', carpetaFiltro === null, () => {
        carpetaFiltro = null;
        subcarpetaFiltro = null;
        pintarContenido();
      }),
    );

    const nombresVistos = new Set<string>();
    carpetasConItems.forEach(c => {
      if (nombresVistos.has(c.nombre)) return;
      nombresVistos.add(c.nombre);
      filaChips.appendChild(
        crearChip(c.nombre, carpetaFiltro === c.nombre, () => {
          carpetaFiltro = c.nombre;
          subcarpetaFiltro = null;
          pintarContenido();
        }),
      );
    });

    if (cat.sueltos.length > 0) {
      filaChips.appendChild(
        crearChip('Otros', carpetaFiltro === '__sueltos__', () => {
          carpetaFiltro = '__sueltos__';
          subcarpetaFiltro = null;
          pintarContenido();
        }),
      );
    }

    const carpetaActiva = carpetaFiltro && carpetaFiltro !== '__sueltos__'
      ? carpetasConItems.find(c => c.nombre === carpetaFiltro)
      : null;
    const subs = (carpetaActiva?.subcarpetas ?? []).filter(s => s.productos.length > 0);
    if (subs.length > 0) {
      filaSubChips.style.display = 'flex';
      filaSubChips.appendChild(
        crearChip(`Todo en ${carpetaActiva!.nombre}`, subcarpetaFiltro === null, () => {
          subcarpetaFiltro = null;
          pintarContenido();
        }),
      );
      subs.forEach(s => {
        filaSubChips.appendChild(
          crearChip(s.nombre, subcarpetaFiltro === s.nombre, () => {
            subcarpetaFiltro = s.nombre;
            pintarContenido();
          }),
        );
      });
    } else {
      filaSubChips.style.display = 'none';
    }
  }

  function pintarContenido() {
    pintarChips();
    contenido.innerHTML = '';

    let items: Array<{ p: ProductoDelCatalogo; carpeta?: string }> = [];
    if (carpetaFiltro === null) {
      items = [
        ...carpetasConItems.flatMap(c => [
          ...c.productos.map(p => ({ p, carpeta: c.nombre })),
          ...(c.subcarpetas ?? []).flatMap(s => s.productos.map(p => ({ p, carpeta: s.nombre }))),
        ]),
        ...cat.sueltos.map(p => ({ p })),
      ];
    } else if (carpetaFiltro === '__sueltos__') {
      items = cat.sueltos.map(p => ({ p }));
    } else {
      const c = carpetasConItems.find(x => x.nombre === carpetaFiltro);
      if (c) {
        if (subcarpetaFiltro) {
          const s = (c.subcarpetas ?? []).find(x => x.nombre === subcarpetaFiltro);
          if (s) items = s.productos.map(p => ({ p, carpeta: s.nombre }));
        } else {
          items = [
            ...c.productos.map(p => ({ p, carpeta: c.nombre })),
            ...(c.subcarpetas ?? []).flatMap(s => s.productos.map(p => ({ p, carpeta: s.nombre }))),
          ];
        }
      }
    }

    const q = sinAdornos(busqueda);
    if (q) {
      items = items.filter(({ p }) =>
        sinAdornos(p.nombre).includes(q) || (p.descripcion ? sinAdornos(p.descripcion).includes(q) : false),
      );
    }

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.textContent = q
        ? `No encontramos productos para "${busqueda.trim()}".`
        : 'Este catálogo aún no tiene productos.';
      vacio.style.cssText = 'text-align:center;color:#64748b;padding:48px 16px;font-size:.9rem';
      contenido.appendChild(vacio);
      return;
    }

    const g = document.createElement('div');
    g.className = 'wk-grid';
    items.forEach(({ p, carpeta }) => g.appendChild(tarjeta(p, carpeta)));
    contenido.appendChild(g);
  }

  // ── Barra Flotante de Consulta estilo App de Delivery ──────────────────────
  function pintarCinta() {
    cinta.innerHTML = '';
    if (!meGustan.length) {
      cinta.style.display = 'none';
      return;
    }
    cinta.style.display = 'flex';
    cinta.style.cssText =
      'position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:25;' +
      'width:calc(100% - 24px);max-width:512px;display:flex;align-items:center;gap:12px;' +
      'background:#0f172a;color:#fff;border-radius:16px;padding:10px 12px;' +
      `box-shadow:0 20px 25px -5px rgba(15,23,42,.32),0 8px 10px -6px rgba(15,23,42,.2);font-family:${FUENTE}`;

    const pila = document.createElement('div');
    pila.style.cssText = 'display:flex;align-items:center;cursor:pointer;flex:1;min-width:0;gap:10px';
    pila.onclick = () => abrirMensaje();

    const thumbs = document.createElement('div');
    thumbs.style.cssText = 'display:flex;align-items:center;flex:none';
    meGustan.slice(0, 3).forEach((f, idx) => {
      const box = document.createElement('div');
      box.style.cssText =
        `width:38px;height:38px;border-radius:10px;overflow:hidden;border:2px solid #0f172a;` +
        `background:#334155;flex:none;margin-left:${idx === 0 ? '0' : '-10px'};position:relative;z-index:${3 - idx}`;
      box.innerHTML = f.imagen
        ? `<img src="${escaparHtml(f.imagen)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">`
        : '<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;font-size:.7rem;color:#cbd5e1">★</span>';
      thumbs.appendChild(box);
    });
    if (meGustan.length > 3) {
      const extra = document.createElement('div');
      extra.textContent = `+${meGustan.length - 3}`;
      extra.style.cssText =
        'width:34px;height:34px;border-radius:10px;border:2px solid #0f172a;background:#1e293b;' +
        'color:#fff;font-size:.72rem;font-weight:700;display:flex;align-items:center;justify-content:center;margin-left:-8px';
      thumbs.appendChild(extra);
    }

    const info = document.createElement('div');
    info.style.cssText = 'min-width:0';
    info.innerHTML =
      `<div style="font-size:.82rem;font-weight:700;color:#fff;line-height:1.2">${meGustan.length} ${meGustan.length === 1 ? 'producto' : 'productos'}</div>` +
      '<div style="font-size:.72rem;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Toca para revisar o quitar</div>';

    pila.append(thumbs, info);

    const confirmar = boton(`Consultar seleccionados (${meGustan.length}) →`, '#2563eb', () => abrirMensaje());
    confirmar.className = 'wk-btn-primary';
    confirmar.style.cssText += ';flex:none;padding:10px 14px;font-size:.82rem;white-space:nowrap';
    cinta.append(pila, confirmar);
  }

  // ── Ventana de confirmación de consulta ───────────────────────────────────
  function abrirMensaje(textoInicial = '') {
    const fondo = document.createElement('div');
    fondo.style.cssText =
      'position:fixed;inset:0;z-index:30;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;' +
      `justify-content:center;font-family:${FUENTE}`;

    const panel = document.createElement('div');
    panel.style.cssText =
      'background:#fff;color:#0f172a;width:100%;max-width:600px;max-height:88vh;' +
      'border-radius:16px 16px 0 0;border:1px solid #e2e8f0;color-scheme:light;display:flex;flex-direction:column';

    const cab = document.createElement('div');
    cab.style.cssText = 'padding:20px 20px 8px;border-bottom:1px solid #f1f5f9';
    cab.innerHTML =
      `<h2 style="font-size:1.1rem;font-weight:700;letter-spacing:-0.02em;margin:0 0 4px">Tu consulta para ${escaparHtml(cat.negocio)}</h2>` +
      '<p style="font-size:.85rem;color:#64748b;margin:0">Agrega un comentario si necesitas tallas, colores o disponibilidad.</p>';

    const lista = document.createElement('div');
    lista.style.cssText = 'flex:1;overflow-y:auto;padding:12px 20px';

    const nota = document.createElement('textarea');
    nota.placeholder = 'Ej. ¿Tienes disponibilidad o en otro color?';
    nota.value = textoInicial;
    nota.rows = 3;
    nota.style.cssText =
      'width:100%;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;font-size:.9rem;' +
      `color:#0f172a;background:#f8fafc;font-family:${FUENTE};resize:vertical;margin-bottom:10px;outline:none`;

    const enviar = boton(`Enviar consulta (${meGustan.length})`, '#2563eb', () => {
      guardarPedidoPendiente({
        vendedor: userId,
        nota: nota.value.trim(),
        productos: meGustan.map(f => ({ nombre: f.etiqueta, ...(f.imagen ? { imagen: f.imagen } : {}) })),
      });
      window.location.href = `/?vendedor=${encodeURIComponent(userId)}`;
    });
    enviar.className = 'wk-btn-primary';

    const pintarLista = () => {
      lista.innerHTML = '';
      if (!meGustan.length) {
        lista.innerHTML =
          '<p style="color:#64748b;font-size:.85rem;text-align:center;padding:20px 0">No hay productos seleccionados. Cierra y toca + en algún producto.</p>';
        enviar.disabled = true;
        enviar.style.opacity = '.5';
        return;
      }
      enviar.disabled = false;
      enviar.style.opacity = '1';
      enviar.textContent = `Enviar consulta (${meGustan.length})`;

      const g = document.createElement('div');
      g.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:8px';
      meGustan.forEach((f, idx) => {
        const c = document.createElement('div');
        c.style.cssText = 'position:relative;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;background:#f8fafc';
        c.innerHTML =
          (f.imagen
            ? `<img src="${escaparHtml(f.imagen)}" alt="" style="width:100%;height:88px;object-fit:cover;display:block">`
            : '<div style="width:100%;height:88px;background:#e2e8f0;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:.75rem">Sin foto</div>') +
          `<span style="display:block;padding:6px 8px;font-size:.72rem;font-weight:600;color:#0f172a;line-height:1.25">${escaparHtml(f.etiqueta)}</span>`;
        const quitar = document.createElement('button');
        quitar.type = 'button';
        quitar.textContent = '×';
        quitar.title = `Quitar ${f.etiqueta}`;
        quitar.style.cssText =
          'position:absolute;top:4px;right:4px;width:24px;height:24px;border:0;border-radius:999px;' +
          'background:rgba(15,23,42,.75);color:#fff;font-size:14px;line-height:24px;cursor:pointer;padding:0';
        quitar.onclick = () => {
          meGustan.splice(idx, 1);
          pintarLista();
          pintarCinta();
          pintarContenido();
        };
        c.appendChild(quitar);
        g.appendChild(c);
      });
      lista.appendChild(g);
    };

    const pie = document.createElement('div');
    pie.style.cssText = 'border-top:1px solid #e2e8f0;padding:12px 20px 18px';
    const botones = document.createElement('div');
    botones.style.cssText = 'display:flex;gap:8px;justify-content:flex-end';
    const btnSeguir = boton('Seguir mirando', '#f1f5f9', () => fondo.remove(), '#334155');
    btnSeguir.className = 'wk-btn-neutral';
    botones.append(btnSeguir, enviar);

    const avisoCuenta = document.createElement('p');
    avisoCuenta.textContent = conCuenta
      ? 'Se enviará por el chat para que continúes la conversación allí.'
      : 'Solo te pediremos tu nombre para abrir el chat con la tienda.';
    avisoCuenta.style.cssText = 'font-size:.75rem;color:#64748b;margin:10px 0 0;text-align:right';

    pie.append(nota, botones, avisoCuenta);
    pintarLista();
    panel.append(cab, lista, pie);
    fondo.appendChild(panel);
    fondo.onclick = e => { if (e.target === fondo) fondo.remove(); };
    document.body.appendChild(fondo);
  }

  /** Capa oscura con una tarjeta blanca, como el panel de consulta. */
  function capaConPanel(): { fondo: HTMLDivElement; panel: HTMLDivElement } {
    const fondo = document.createElement('div');
    fondo.style.cssText =
      'position:fixed;inset:0;z-index:40;background:rgba(15,23,42,.55);display:flex;' +
      'align-items:flex-end;justify-content:center;padding:0';
    const panel = document.createElement('div');
    panel.style.cssText =
      `background:#fff;width:100%;max-width:520px;border-radius:16px 16px 0 0;border:1px solid #e2e8f0;padding:20px 18px 24px;` +
      `font-family:${FUENTE};max-height:80vh;overflow-y:auto`;
    fondo.appendChild(panel);
    fondo.onclick = e => { if (e.target === fondo) fondo.remove(); };
    document.body.appendChild(fondo);
    return { fondo, panel };
  }

  /**
   * Al seguir una tienda por primera vez, ofrecerle cuenta.
   */
  function invitarARegistrarse(): void {
    if (conCuenta) return;
    const { fondo, panel } = capaConPanel();
    panel.innerHTML =
      `<p style="font-weight:700;font-size:1.05rem;color:#0f172a;margin:0 0 6px">Ahora sigues a ${escaparHtml(cat.negocio)}</p>` +
      '<p style="color:#475569;font-size:.88rem;margin:0 0 4px">La sigues <b>solo en este teléfono</b>.' +
      ' Si lo cambias o borras los datos del navegador, dejas de verla.</p>' +
      '<p style="color:#475569;font-size:.88rem;margin:0 0 16px">Con una cuenta de Worky la tienes' +
      ' siempre a mano y puedes escribirle por el chat. ¿Ya tienes una? Entra con ella y esta tienda' +
      ' pasa a tu cuenta.</p>';

    const acciones = document.createElement('div');
    acciones.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap';
    const ahoraNo = boton('Ahora no', '#f1f5f9', () => fondo.remove(), '#334155');
    ahoraNo.className = 'wk-btn-neutral';
    const crearCuenta = boton('Crear mi cuenta', '#2563eb', () => {
      window.location.href = `/?vendedor=${encodeURIComponent(userId)}&registro=1`;
    });
    crearCuenta.className = 'wk-btn-primary';
    const yaTengoCuenta = boton('Ya tengo cuenta', '#f1f5f9', () => {
      window.location.href = `/?vendedor=${encodeURIComponent(userId)}&entrar=1`;
    }, '#0f172a');
    yaTengoCuenta.className = 'wk-btn-neutral';
    acciones.append(ahoraNo, yaTengoCuenta, crearCuenta);
    panel.appendChild(acciones);
  }

  /** La lista de lo guardado: para volver a una tienda que se vio hace días. */
  function abrirTiendasGuardadas(): void {
    const { fondo, panel } = capaConPanel();
    const cab = document.createElement('p');
    cab.textContent = 'Tiendas que sigo';
    cab.style.cssText = 'font-weight:700;font-size:1.05rem;color:#0f172a;margin:0 0 4px';
    const nota = document.createElement('p');
    nota.textContent = 'Las sigues desde este teléfono.';
    nota.style.cssText = 'color:#64748b;font-size:.78rem;margin:0 0 14px';
    const lista = document.createElement('div');
    lista.style.cssText = 'display:flex;flex-direction:column;gap:8px';

    const pintar = () => {
      const tiendas = leerTiendas();
      lista.innerHTML = '';
      if (!tiendas.length) {
        lista.innerHTML = '<p style="color:#64748b;font-style:italic;text-align:center;padding:20px 0">' +
          'Todavía no sigues ninguna tienda.</p>';
        return;
      }
      for (const t of tiendas) {
        const fila = document.createElement('div');
        fila.style.cssText =
          'display:flex;align-items:center;gap:10px;border:1px solid #e2e8f0;border-radius:12px;padding:10px';
        fila.innerHTML =
          (t.logo
            ? `<img src="${escaparHtml(t.logo)}" alt="" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex:0 0 auto">`
            : '<div style="width:40px;height:40px;border-radius:10px;background:#f1f5f9;flex:0 0 auto"></div>') +
          `<div style="flex:1;min-width:0">
             <div style="font-weight:600;font-size:.9rem;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escaparHtml(t.negocio)}</div>
             <div style="color:#64748b;font-size:.75rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escaparHtml([t.ubicacion, t.ciudad].filter(Boolean).join(' · '))}</div>
           </div>`;
        const abrir = boton('Abrir', '#2563eb', () => { window.location.href = t.enlace; });
        abrir.className = 'wk-btn-primary';
        const quitar = boton('Dejar de seguir', '#f1f5f9', () => {
          quitarTienda(t.id);
          pintar();
          pintarGuardar();
          pintarChip();
        }, '#475569');
        quitar.className = 'wk-btn-neutral';
        fila.append(abrir, quitar);
        lista.appendChild(fila);
      }
    };

    pintar();
    panel.append(cab, nota, lista);
  }

  /**
   * El panel de opiniones: el promedio, el reparto, lo que dice la gente y, si le
   * toca, el lugar para dejar la suya.
   *
   * Todo lo que escribe un cliente o una tienda entra con `textContent`, nunca
   * como HTML: son textos de terceros que ve cualquiera que abra el catálogo.
   */
  async function abrirOpiniones(): Promise<void> {
    const { fondo, panel } = capaConPanel();
    panel.style.maxHeight = '88vh';

    const cargando = document.createElement('p');
    cargando.textContent = 'Cargando opiniones…';
    cargando.style.cssText = 'color:#64748b;text-align:center;padding:24px 0';
    panel.appendChild(cargando);

    const [resumen, opiniones, puede, mia] = await Promise.all([
      resumenDeCalificaciones(userId),
      opinionesDe(userId, 20),
      puedeCalificar(userId),
      miCalificacion(userId),
    ]);
    panel.innerHTML = '';

    const titulo = document.createElement('p');
    titulo.textContent = `Opiniones de ${cat.negocio}`;
    titulo.style.cssText = 'font-weight:800;font-size:1.1rem;margin:0 0 12px';
    panel.appendChild(titulo);

    // — Promedio y reparto —
    const total = resumen?.total ?? 0;
    const promedio = resumen?.promedio ?? 0;
    const resumenCaja = document.createElement('div');
    resumenCaja.style.cssText = 'display:flex;gap:16px;align-items:center;margin-bottom:16px';
    const grande = document.createElement('div');
    grande.style.cssText = 'text-align:center;flex:0 0 auto;min-width:92px';
    grande.innerHTML =
      `<div style="font-size:2.4rem;font-weight:800;line-height:1">${total ? promedioEnTexto(promedio) : '–'}</div>` +
      `<div style="color:#f59e0b;font-size:1.05rem;letter-spacing:1px;margin-top:4px">${estrellasEnTexto(total ? promedio : 0)}</div>` +
      `<div style="color:#64748b;font-size:.78rem;margin-top:2px">${textoDeOpiniones(total)}</div>`;
    const barras = document.createElement('div');
    barras.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:5px';
    const reparto = resumen ? repartoEnPorcentajes(resumen.porEstrella) : [0, 0, 0, 0, 0];
    [5, 4, 3, 2, 1].forEach((n, i) => {
      const fila = document.createElement('div');
      fila.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:.78rem;color:#475569';
      fila.innerHTML =
        `<span style="width:10px;text-align:right">${n}</span><span style="color:#f59e0b">★</span>` +
        `<span style="flex:1;height:8px;background:#e2e8f0;border-radius:99px;overflow:hidden">` +
        `<span style="display:block;height:100%;width:${reparto[i]}%;background:#f59e0b"></span></span>`;
      barras.appendChild(fila);
    });
    resumenCaja.append(grande, barras);
    panel.appendChild(resumenCaja);

    // — Dejar la propia —
    const caja = document.createElement('div');
    caja.style.cssText = 'border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-bottom:16px;background:#f8fafc';
    panel.appendChild(caja);

    if (!puede) {
      const nota = document.createElement('p');
      nota.textContent = `Para calificar a ${cat.negocio}, primero escríbele por el chat. Así las opiniones son de gente que de verdad habló con la tienda.`;
      nota.style.cssText = 'margin:0 0 10px;color:#475569;font-size:.88rem;line-height:1.4';
      const escribir = boton('💬 Escribirle a la tienda', '#2563eb', () => {
        window.location.href = `/?vendedor=${encodeURIComponent(userId)}`;
      });
      caja.append(nota, escribir);
    } else {
      let elegidas = mia?.estrellas ?? 0;
      const rotulo = document.createElement('p');
      rotulo.textContent = mia ? 'Tu calificación (puedes cambiarla)' : '¿Cómo te fue con esta tienda?';
      rotulo.style.cssText = 'margin:0 0 8px;font-weight:700;font-size:.92rem';
      const filaEstrellas = document.createElement('div');
      filaEstrellas.style.cssText = 'display:flex;gap:4px;margin-bottom:10px';
      const botonesEstrella: HTMLButtonElement[] = [];
      const pintarEstrellasElegidas = () => {
        botonesEstrella.forEach((b, i) => {
          b.style.color = i < elegidas ? '#f59e0b' : '#cbd5e1';
          b.setAttribute('aria-pressed', String(i + 1 === elegidas));
        });
      };
      for (let i = 1; i <= 5; i++) {
        const b = document.createElement('button');
        b.textContent = '★';
        b.setAttribute('aria-label', `${i} ${i === 1 ? 'estrella' : 'estrellas'}`);
        b.style.cssText = 'border:0;background:none;cursor:pointer;font-size:2.4rem;line-height:1;padding:2px 4px';
        b.onclick = () => { elegidas = i; pintarEstrellasElegidas(); };
        botonesEstrella.push(b);
        filaEstrellas.appendChild(b);
      }
      pintarEstrellasElegidas();

      const comentario = document.createElement('textarea');
      comentario.rows = 3;
      comentario.maxLength = 300;
      comentario.placeholder = 'Cuenta cómo fue tu experiencia (opcional)';
      comentario.value = mia?.comentario ?? '';
      comentario.style.cssText =
        `width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:10px;font-size:1rem;` +
        `font-family:${FUENTE};resize:none`;

      const mensaje = document.createElement('p');
      mensaje.style.cssText = 'margin:8px 0 0;font-size:.85rem;min-height:1em';

      const publicar = boton(mia ? 'Guardar mi calificación' : 'Publicar mi calificación', '#2563eb', async () => {
        if (elegidas < 1) {
          mensaje.textContent = 'Toca las estrellas para elegir de 1 a 5.';
          mensaje.style.color = '#b91c1c';
          return;
        }
        publicar.disabled = true;
        try {
          await calificarTienda(userId, elegidas, comentario.value);
          fondo.remove();
          void pintarChipOpiniones();
          void abrirOpiniones();
        } catch (e) {
          publicar.disabled = false;
          mensaje.textContent = (e as Error).message;
          mensaje.style.color = '#b91c1c';
        }
      });
      publicar.style.cssText += ';width:100%;padding:13px 18px;font-size:1rem;margin-top:10px';
      caja.append(rotulo, filaEstrellas, comentario, publicar);

      if (mia) {
        const quitar = document.createElement('button');
        quitar.textContent = 'Quitar mi calificación';
        quitar.style.cssText =
          `border:0;background:none;cursor:pointer;color:#b91c1c;font-weight:700;font-size:.85rem;margin-top:8px;font-family:${FUENTE};padding:6px 0`;
        quitar.onclick = async () => {
          try {
            await quitarMiCalificacion(userId);
            fondo.remove();
            void pintarChipOpiniones();
            void abrirOpiniones();
          } catch (e) {
            mensaje.textContent = (e as Error).message;
            mensaje.style.color = '#b91c1c';
          }
        };
        caja.appendChild(quitar);
      }
      caja.appendChild(mensaje);
    }

    // — Lo que dice la gente —
    if (opiniones.length > 0) {
      const sub = document.createElement('p');
      sub.textContent = 'Comentarios';
      sub.style.cssText = 'font-weight:800;font-size:.95rem;margin:0 0 8px';
      panel.appendChild(sub);
      for (const o of opiniones) {
        const tarjeta = document.createElement('div');
        tarjeta.style.cssText = 'border-bottom:1px solid #e2e8f0;padding:12px 0';
        const cab = document.createElement('div');
        cab.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;gap:8px';
        const quien = document.createElement('span');
        quien.textContent = o.nombre;
        quien.style.cssText = 'font-weight:700;font-size:.9rem';
        const cuando = document.createElement('span');
        cuando.textContent = haceCuanto(o.creado);
        cuando.style.cssText = 'color:#94a3b8;font-size:.76rem;flex:0 0 auto';
        cab.append(quien, cuando);
        const est = document.createElement('div');
        est.textContent = estrellasEnTexto(o.estrellas);
        est.style.cssText = 'color:#f59e0b;font-size:.95rem;letter-spacing:1px;margin:2px 0 4px';
        const texto = document.createElement('p');
        texto.textContent = o.comentario;
        texto.style.cssText = 'margin:0;font-size:.92rem;line-height:1.4;color:#1e293b;white-space:pre-wrap;overflow-wrap:anywhere';
        tarjeta.append(cab, est, texto);
        if (o.respuesta) {
          const resp = document.createElement('div');
          resp.style.cssText = 'margin-top:8px;padding:8px 10px;background:#eff6ff;border-radius:10px;font-size:.86rem;color:#1e3a8a';
          const quienResp = document.createElement('b');
          quienResp.textContent = `Respuesta de ${cat.negocio}: `;
          const textoResp = document.createElement('span');
          textoResp.textContent = o.respuesta;
          textoResp.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere';
          resp.append(quienResp, textoResp);
          tarjeta.appendChild(resp);
        }
        panel.appendChild(tarjeta);
      }
    } else if (total > 0) {
      const solo = document.createElement('p');
      solo.textContent = 'Por ahora solo hay estrellas, sin comentarios.';
      solo.style.cssText = 'color:#94a3b8;font-style:italic;text-align:center;padding:8px 0';
      panel.appendChild(solo);
    }

    const cerrar = boton('Cerrar', '#f1f5f9', () => fondo.remove(), '#334155');
    cerrar.className = 'wk-btn-neutral';
    cerrar.style.cssText += ';display:block;margin:16px auto 0';
    panel.appendChild(cerrar);
  }

  pintarContenido();
  pintarCinta();
};
