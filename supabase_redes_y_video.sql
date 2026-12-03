-- ============================================================
-- WORKY - REDES SOCIALES DEL NEGOCIO Y VIDEO DE UN PRODUCTO
-- Ejecutar en SQL Editor de Supabase. Idempotente.
-- ============================================================
--
--   user_profiles.redes     {"instagram": "https://…", "facebook": "…", …}
--                           Las redes del negocio, para la vitrina pública.
--   products.video_url      El enlace de un video del producto (YouTube,
--                           Instagram, TikTok…). El video NO se sube a Worky:
--                           vive en su plataforma, así que no gasta espacio.
--
-- La app limpia y valida cada enlace antes de guardarlo (utils/enlaces.ts). Estas
-- reglas son la segunda barrera: lo que llegue a la base sin pasar por la app
-- tampoco puede ser otra cosa que una dirección https de tamaño razonable, porque
-- acaba como un `href` en un catálogo que ve cualquiera.
-- ============================================================

ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS redes jsonb;
ALTER TABLE public.products      ADD COLUMN IF NOT EXISTS video_url text;

COMMENT ON COLUMN public.user_profiles.redes IS
  'Redes sociales del negocio: objeto con las claves instagram, facebook, tiktok, youtube y web; cada valor, una dirección https.';
COMMENT ON COLUMN public.products.video_url IS
  'Enlace https al video de un producto, alojado en otra plataforma. Opcional.';

-- Un objeto pequeño, solo con las cinco redes conocidas, cada una con una
-- dirección https. Es una función porque un CHECK no admite subconsultas.
CREATE OR REPLACE FUNCTION public.redes_validas(p_redes jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT p_redes IS NULL OR (
    jsonb_typeof(p_redes) = 'object'
    AND octet_length(p_redes::text) <= 1500
    AND p_redes - ARRAY['instagram', 'facebook', 'tiktok', 'youtube', 'web'] = '{}'::jsonb
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(p_redes) AS r(clave, valor)
      WHERE jsonb_typeof(valor) <> 'string'
         OR (valor #>> '{}') !~ '^https://[^\s]+$'
         OR char_length(valor #>> '{}') > 200
    )
  );
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_video_url_https') THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_video_url_https
      CHECK (video_url IS NULL OR (video_url ~ '^https://[^\s]+$' AND char_length(video_url) <= 300));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_redes_validas') THEN
    ALTER TABLE public.user_profiles
      ADD CONSTRAINT user_profiles_redes_validas CHECK (public.redes_validas(redes));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

SELECT table_name, column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public'
  AND ((table_name = 'user_profiles' AND column_name = 'redes')
    OR (table_name = 'products' AND column_name = 'video_url'));
