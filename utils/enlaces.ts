/**
 * Enlaces que escribe el vendedor: sus redes sociales y el video de un producto.
 *
 * Todo lo que sale de aquí acaba como un `href` en el catálogo público, que lo
 * ve cualquiera. Por eso nada se acepta tal cual:
 *
 *   - solo `https`: un `javascript:` o un `data:` pegado en el campo no pasa;
 *   - cada red solo acepta SU dominio: en el campo de Instagram no cabe un enlace
 *     a otro sitio que se haga pasar por Instagram;
 *   - se guarda la forma limpia (sin `?igsh=…` ni rastreadores) y no la pegada.
 *
 * Quien escribe lo hace como puede: `@mitienda`, `mitienda`, `instagram.com/mitienda`
 * o la dirección completa copiada del navegador. Las cuatro se entienden.
 */

export type RedSocial = 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'web';
export type Redes = Partial<Record<RedSocial, string>>;

export interface DatosDeRed {
  id: RedSocial;
  nombre: string;
  /** Clase de Font Awesome para el icono. */
  icono: string;
  /** Lo que se ve de guía en el campo vacío. */
  ejemplo: string;
}

export const REDES: DatosDeRed[] = [
  { id: 'instagram', nombre: 'Instagram', icono: 'fa-brands fa-instagram', ejemplo: '@mitienda' },
  { id: 'facebook', nombre: 'Facebook', icono: 'fa-brands fa-facebook', ejemplo: 'facebook.com/mitienda' },
  { id: 'tiktok', nombre: 'TikTok', icono: 'fa-brands fa-tiktok', ejemplo: '@mitienda' },
  { id: 'youtube', nombre: 'YouTube', icono: 'fa-brands fa-youtube', ejemplo: '@mitienda' },
  { id: 'web', nombre: 'Página web', icono: 'fa-solid fa-globe', ejemplo: 'www.mitienda.com' },
];

export const nombreDeRed = (id: RedSocial): string => REDES.find((r) => r.id === id)?.nombre ?? id;

/** Un enlace no necesita más que esto; evita guardar un libro dentro del perfil. */
const LARGO_MAXIMO = 200;

const DOMINIOS: Record<Exclude<RedSocial, 'web'>, string[]> = {
  instagram: ['instagram.com', 'instagr.am'],
  facebook: ['facebook.com', 'fb.com', 'fb.me'],
  tiktok: ['tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'],
};

/** Cómo se arma la dirección cuando solo escribieron el usuario. */
const DESDE_USUARIO: Record<Exclude<RedSocial, 'web'>, (u: string) => string> = {
  instagram: (u) => `https://www.instagram.com/${u}`,
  facebook: (u) => `https://www.facebook.com/${u}`,
  tiktok: (u) => `https://www.tiktok.com/@${u}`,
  youtube: (u) => `https://www.youtube.com/@${u}`,
};

const USUARIO = /^[A-Za-z0-9._-]{1,60}$/;

const esDeDominio = (host: string, dominios: string[]): boolean =>
  dominios.some((d) => host === d || host.endsWith(`.${d}`));

/** Quita el «www.» y deja el host en minúsculas. */
const hostLimpio = (host: string): string => host.toLowerCase().replace(/^www\./, '');

/** Una dirección escrita a medias («instagram.com/x») entendida como `https://…`. */
const comoUrl = (texto: string): URL | null => {
  try {
    // Con otro esquema que no sea http(s) se rechaza: se mira ANTES de agregar https.
    const conEsquema = /^[a-z][a-z0-9+.-]*:/i.test(texto) && !/^[a-z0-9.-]+:\d+/i.test(texto) ? texto : `https://${texto}`;
    const u = new URL(conEsquema);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    return u;
  } catch {
    return null;
  }
};

export type ResultadoDeRed = { ok: true; url: string } | { ok: false; motivo: string };

/**
 * Entiende lo que escribieron para una red. Vacío es válido y da `url: ''`
 * (la red simplemente no se muestra).
 */
export const leerRed = (red: RedSocial, entrada: string): ResultadoDeRed => {
  const texto = (entrada ?? '').trim();
  if (!texto) return { ok: true, url: '' };
  if (texto.length > LARGO_MAXIMO) return { ok: false, motivo: 'Ese enlace es demasiado largo.' };
  const nombre = nombreDeRed(red);

  if (red === 'web') {
    const u = comoUrl(texto);
    const host = u ? hostLimpio(u.hostname) : '';
    // Sin punto no es un sitio («mitienda»), y localhost o una IP no sirven de página pública.
    if (!u || !host.includes('.') || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.endsWith('.localhost')) {
      return { ok: false, motivo: 'Escribe la dirección de tu página, por ejemplo www.mitienda.com.' };
    }
    const ruta = u.pathname.replace(/\/+$/, '');
    return { ok: true, url: `https://${u.hostname.toLowerCase()}${ruta}${u.search}`.slice(0, LARGO_MAXIMO) };
  }

  // Solo el usuario: «@mitienda» o «mitienda».
  const sinArroba = texto.replace(/^@/, '');
  if (USUARIO.test(sinArroba) && !texto.includes('/')) {
    // «mitienda.com» también cumple USUARIO (tiene punto) pero es una dirección:
    // se deja pasar solo si no parece un dominio de otro sitio.
    const pareceDominio = /\.[a-z]{2,}$/i.test(sinArroba) && !texto.startsWith('@');
    if (!pareceDominio) return { ok: true, url: DESDE_USUARIO[red](sinArroba) };
  }

  const u = comoUrl(texto);
  if (!u) return { ok: false, motivo: `Escribe tu usuario de ${nombre} o pega el enlace.` };
  const host = hostLimpio(u.hostname);
  if (!esDeDominio(host, DOMINIOS[red])) {
    return { ok: false, motivo: `Ese enlace no es de ${nombre}.` };
  }
  const ruta = u.pathname.replace(/\/+$/, '');
  if (!ruta) return { ok: false, motivo: `Falta tu usuario al final del enlace de ${nombre}.` };

  // Se guarda sin el rastro de «compartir» (?igsh=…, ?utm_…). Solo se conserva
  // `id` en profile.php de Facebook, que es lo único que ahí identifica la cuenta.
  const conservar = host.endsWith('facebook.com') && ruta === '/profile.php' && u.searchParams.get('id')
    ? `?id=${encodeURIComponent(u.searchParams.get('id')!)}`
    : '';
  return { ok: true, url: `https://${u.hostname.toLowerCase()}${ruta}${conservar}`.slice(0, LARGO_MAXIMO) };
};

/** Lo que queda de un conjunto de redes tras limpiarlas: solo las que valen. */
export const limpiarRedes = (redes: Redes | null | undefined): Redes => {
  const limpias: Redes = {};
  for (const { id } of REDES) {
    const r = leerRed(id, redes?.[id] ?? '');
    if (r.ok && r.url) limpias[id] = r.url;
  }
  return limpias;
};

/**
 * Las redes que se pueden mostrar. A diferencia de `limpiarRedes`, esto NO
 * vuelve a entender lo escrito: es para lo que llega ya guardado (de la base o
 * de un catálogo publicado), donde solo se acepta una dirección `https` tal cual.
 */
export const redesParaMostrar = (redes: Redes | null | undefined): Array<{ red: DatosDeRed; url: string }> =>
  REDES.flatMap((red) => {
    const url = redes?.[red.id];
    return typeof url === 'string' && esHttps(url) ? [{ red, url }] : [];
  });

/** ¿Es una dirección `https` bien formada y de un tamaño razonable? */
export const esHttps = (url: string): boolean => {
  if (typeof url !== 'string' || url.length > 300) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.');
  } catch {
    return false;
  }
};

// ── Videos ───────────────────────────────────────────────────────────────────

export type PlataformaDeVideo = 'youtube' | 'instagram' | 'tiktok' | 'facebook' | 'vimeo' | 'drive';

export const NOMBRE_DE_PLATAFORMA: Record<PlataformaDeVideo, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  vimeo: 'Vimeo',
  drive: 'Google Drive',
};

export interface VideoEnlazado {
  url: string;
  plataforma: PlataformaDeVideo;
}

const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
const CODIGO = /^[A-Za-z0-9_-]{5,40}$/;
const NUMERO = /^\d{5,25}$/;

export const MENSAJE_DE_VIDEO =
  'Pega el enlace de un video de YouTube, Instagram, TikTok, Facebook, Vimeo o Google Drive.';

/**
 * Entiende el enlace de un video y devuelve su forma limpia, o null si no es de
 * una plataforma conocida o no se reconoce como un video.
 *
 * Solo se aceptan sitios de video conocidos: el enlace sale en el catálogo
 * público con la marca «Ver video», y un sitio cualquiera ahí sería una forma
 * fácil de mandar a los clientes a donde no deben.
 */
export const analizarVideo = (entrada: string): VideoEnlazado | null => {
  const texto = (entrada ?? '').trim();
  if (!texto || texto.length > 300) return null;
  const u = comoUrl(texto);
  if (!u) return null;
  const host = hostLimpio(u.hostname);
  const partes = u.pathname.split('/').filter(Boolean);

  // YouTube
  if (host === 'youtu.be') {
    return ID_YOUTUBE.test(partes[0] ?? '')
      ? { url: `https://www.youtube.com/watch?v=${partes[0]}`, plataforma: 'youtube' }
      : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    let id = '';
    if (partes[0] === 'watch') id = u.searchParams.get('v') ?? '';
    else if (['shorts', 'embed', 'live', 'v'].includes(partes[0] ?? '')) id = partes[1] ?? '';
    return ID_YOUTUBE.test(id) ? { url: `https://www.youtube.com/watch?v=${id}`, plataforma: 'youtube' } : null;
  }

  // Instagram: reel, publicación o IGTV
  if (host === 'instagram.com' || host === 'instagr.am') {
    const i = partes.findIndex((p) => ['reel', 'reels', 'p', 'tv'].includes(p));
    const codigo = i >= 0 ? partes[i + 1] ?? '' : '';
    return CODIGO.test(codigo)
      ? { url: `https://www.instagram.com/${partes[i] === 'reels' ? 'reel' : partes[i]}/${codigo}/`, plataforma: 'instagram' }
      : null;
  }

  // TikTok
  if (host === 'tiktok.com' || host === 'm.tiktok.com') {
    if (partes[0]?.startsWith('@') && partes[1] === 'video' && NUMERO.test(partes[2] ?? '')) {
      return { url: `https://www.tiktok.com/${partes[0]}/video/${partes[2]}`, plataforma: 'tiktok' };
    }
    if (partes[0] === 't' && CODIGO.test(partes[1] ?? '')) {
      return { url: `https://www.tiktok.com/t/${partes[1]}/`, plataforma: 'tiktok' };
    }
    return null;
  }
  if (host === 'vm.tiktok.com' || host === 'vt.tiktok.com') {
    return CODIGO.test(partes[0] ?? '') ? { url: `https://${host}/${partes[0]}/`, plataforma: 'tiktok' } : null;
  }

  // Facebook
  if (host === 'fb.watch') {
    return CODIGO.test(partes[0] ?? '') ? { url: `https://fb.watch/${partes[0]}/`, plataforma: 'facebook' } : null;
  }
  if (host === 'facebook.com' || host === 'm.facebook.com' || host === 'fb.com') {
    const v = u.searchParams.get('v');
    if (partes[0] === 'watch' && v && NUMERO.test(v)) {
      return { url: `https://www.facebook.com/watch/?v=${v}`, plataforma: 'facebook' };
    }
    const i = partes.findIndex((p) => p === 'videos' || p === 'reel');
    const id = i >= 0 ? partes[i + 1] ?? '' : '';
    if (NUMERO.test(id)) {
      return { url: `https://www.facebook.com/${partes.slice(0, i + 2).join('/')}`, plataforma: 'facebook' };
    }
    return null;
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = partes.find((p) => /^\d{5,15}$/.test(p));
    return id ? { url: `https://vimeo.com/${id}`, plataforma: 'vimeo' } : null;
  }

  // Google Drive: archivo compartido
  if (host === 'drive.google.com') {
    const i = partes.indexOf('d');
    const id = partes[0] === 'file' && i >= 0 ? partes[i + 1] ?? '' : '';
    return /^[A-Za-z0-9_-]{10,80}$/.test(id)
      ? { url: `https://drive.google.com/file/d/${id}/view`, plataforma: 'drive' }
      : null;
  }

  return null;
};

/** La plataforma de un enlace ya guardado, para ponerle nombre al botón. */
export const plataformaDe = (url: string | null | undefined): PlataformaDeVideo | null => {
  if (!url || !esHttps(url)) return null;
  return analizarVideo(url)?.plataforma ?? null;
};
