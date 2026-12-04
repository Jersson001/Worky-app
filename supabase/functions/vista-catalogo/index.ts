// Vista previa de un catálogo para quien pega el enlace en WhatsApp, Facebook,
// etc. Esos robots no ejecutan la app: leen las etiquetas <meta> del HTML. Por
// eso el enlace `?catalogo=ID` pasa por aquí solo cuando lo pide un robot (ver
// vercel.json). Una persona nunca llega a esta función.
//
// Lee la última instantánea publicada del catálogo (la misma que muestra la app)
// y saca de ella el nombre del negocio, el logo o la primera foto y cuántos
// productos hay. No guarda nada.
//
// verify_jwt: false (lo llaman robots sin sesión).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0";

const BUCKET = "chat_media";
const CATALOG_DIR = "shared_catalogs";
const APP = "https://worky.ferryapp.co";
const IMAGEN_PREDETERMINADA = `${APP}/worky-logo.png`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const respuesta = (html: string, status = 200) =>
  new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });

// El HTML publicado ya escapa el texto (lo escribe el usuario), así que lo que
// se lee de él se vuelve a meter en atributos tal cual.
// WhatsApp no acepta imágenes en línea (data:), y las fotos pueden venir así
// dentro del HTML: por eso solo se usan las de una dirección https. Primero la
// foto de un producto (es lo que se quiere mostrar), luego el logo.
const leer = (html: string) => {
  const nombre = html.match(/<h1>([\s\S]*?)<\/h1>/)?.[1]?.trim() ?? "";
  const logo = html.match(/<header>\s*<img src="(https:\/\/[^"]+)"/)?.[1] ?? "";
  const fotoDeProducto = html.match(/<article class="card"[\s\S]*?<img src="(https:\/\/[^"]+)"/)?.[1] ?? "";
  const productos = (html.match(/<article class="card"/g) ?? []).length;
  return { nombre, imagen: fotoDeProducto || logo || IMAGEN_PREDETERMINADA, productos };
};

const paginaDePrevia = (id: string, datos: ReturnType<typeof leer> | null) => {
  const negocio = datos?.nombre || "Catálogo";
  const titulo = `${negocio} · Catálogo`;
  const descripcion = datos && datos.productos > 0
    ? `${negocio}: ${datos.productos} productos con fotos y precios en Worky. Pregunta por lo que te guste sin descargar PDFs.`
    : "Mira el catálogo con fotos y precios. Pregunta por lo que te guste sin descargar PDFs.";
  const imagen = datos?.imagen ?? IMAGEN_PREDETERMINADA;
  const destino = `${APP}/?catalogo=${encodeURIComponent(id)}`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo}</title>
<meta name="description" content="${descripcion}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Worky">
<meta property="og:title" content="${titulo}">
<meta property="og:description" content="${descripcion}">
<meta property="og:url" content="${destino}">
<meta property="og:image" content="${imagen}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${destino}">
<link rel="canonical" href="${destino}">
</head>
<body>
<p><a href="${destino}">Abrir el catálogo</a></p>
</body>
</html>`;
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  // `id` lo pone la regla de vercel.json; `catalogo` es la clave que usa la app.
  const id = url.searchParams.get("id") ?? url.searchParams.get("catalogo") ?? "";

  if (!UUID.test(id)) {
    return respuesta(paginaDePrevia("", null), 404);
  }

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: archivos } = await admin.storage
      .from(BUCKET)
      .list(`${CATALOG_DIR}/${id}`, { limit: 100, sortBy: { column: "name", order: "desc" } });
    const ultimo = archivos?.find((o) => o.name.endsWith(".html"));

    let datos: ReturnType<typeof leer> | null = null;
    if (ultimo) {
      const { data: archivo } = await admin.storage
        .from(BUCKET)
        .download(`${CATALOG_DIR}/${id}/${ultimo.name}`);
      if (archivo) datos = leer(await archivo.text());
    } else {
      // Catálogos publicados antes de las instantáneas: nombre fijo.
      const { data: viejo } = await admin.storage.from(BUCKET).download(`${CATALOG_DIR}/${id}.html`);
      if (viejo) datos = leer(await viejo.text());
    }

    return respuesta(paginaDePrevia(id, datos));
  } catch {
    return respuesta(paginaDePrevia(id, null));
  }
});
