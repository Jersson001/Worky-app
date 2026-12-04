// Vista previa de los catálogos para los robots de WhatsApp, Facebook, etc.
//
// Las reglas de vercel.json no sirven aquí: Vercel entrega primero el archivo
// index.html para "/" y nunca llega a la regla. Este middleware corre antes que
// los archivos estáticos.
//
// Solo actúa si la petición trae `?catalogo=` y la hace un robot. Cualquier otra
// petición sigue sin tocarse (devolver nada = seguir normal). Una persona nunca
// llega a la función de vista previa.

export const config = {
  matcher: ['/', '/:codigo([a-z0-9-]{3,30})'],
};

const ROBOTS = /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|Googlebot/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODIGO = /^[a-z0-9-]{3,30}$/;
const FUNCION = 'https://vdkjfogtumzoiprsvyub.supabase.co/functions/v1/vista-catalogo';
const SUPABASE = 'https://vdkjfogtumzoiprsvyub.supabase.co';

// Código corto (`/habitat`) → identificador de la cuenta. Es la misma función
// que usa la base (supabase_codigos_catalogo.sql), con la clave pública.
const resolverCodigo = async (codigo) => {
  const clave = process.env.VITE_SUPABASE_ANON_KEY ?? '';
  if (!clave) return null;
  const res = await fetch(`${SUPABASE}/rest/v1/rpc/resolver_codigo_catalogo`, {
    method: 'POST',
    headers: { apikey: clave, authorization: `Bearer ${clave}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_codigo: codigo }),
  });
  if (!res.ok) return null;
  const id = await res.json();
  return typeof id === 'string' ? id : null;
};

export default async function middleware(request) {
  const url = new URL(request.url);

  // `/habitat` → `/?catalogo=<id>`, con el resto de la consulta (por ejemplo `ref`).
  const ruta = url.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (ruta) {
    if (!CODIGO.test(ruta)) return;
    const id = await resolverCodigo(ruta).catch(() => null);
    if (!id) return;
    const destino = new URL('/', url.origin);
    url.searchParams.forEach((valor, clave) => destino.searchParams.set(clave, valor));
    destino.searchParams.set('catalogo', id);
    return Response.redirect(destino.toString(), 302);
  }

  const catalogo = url.searchParams.get('catalogo') ?? '';
  const agente = request.headers.get('user-agent') ?? '';

  if (!ROBOTS.test(agente) || !UUID.test(catalogo)) return;

  try {
    const res = await fetch(`${FUNCION}?catalogo=${encodeURIComponent(catalogo)}`);
    const html = await res.text();
    return new Response(html, {
      status: res.status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=600',
      },
    });
  } catch {
    // Si la función falla, el robot recibe la página normal de Worky.
    return;
  }
}
