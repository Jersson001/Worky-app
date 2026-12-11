# Estado de funcionalidades — Worky

Última revisión: 3 de diciembre de 2026.

> Este documento describía el proyecto cuando corría sobre Firebase y decía que
> los clientes no podían tener cuenta, que Storage no estaba implementado y que
> los archivos viajaban en base64. Nada de eso sigue siendo cierto. Se reescribió
> entero comprobando cada punto contra la base de datos y la app en marcha.

---

## Cómo entra la gente

### El vendedor

Correo y contraseña. Formulario de seis campos: nombre, apellidos, correo,
país, celular y contraseña.

`Confirm email` está **desactivado** en Supabase, así que al registrarse entra
de una, sin pasar por su bandeja de correo.

**Acepta las políticas antes de crear la cuenta.** Una casilla con la Política
de Tratamiento de Datos y los Términos enlazados al lado, para que se pueda
leer lo que se acepta sin salir de la pantalla. Nace desmarcada: la Ley 1581
pide autorización previa, expresa e informada, y una casilla premarcada no es
un acto de quien se registra.

De la aceptación queda constancia —la fecha y qué versión— en la metadata del
alta, así que sobrevive aunque no llegue a confirmar el correo. Sin la versión
la prueba solo diría «aceptó algo, algún día», y el titular puede pedirla.
La versión vive en `utils/legal.ts`: al cambiar los documentos se sube esa
fecha, y a quien aceptó una anterior habrá que volver a pedírsela.

Los dos documentos están en `public/`, así que Vite los copia al build y
Capacitor los empaqueta: los enlaces funcionan dentro de la app y sin conexión.
El perfil tiene además un apartado **Legal** con los documentos, quién responde
por la aplicación —Worky App S.A.S., con su NIT y su correo—, el aviso de
derechos y la solicitud de eliminación de cuenta, que Play exige a toda
aplicación con cuentas.

### Si pierde la contraseña

Hay «¿Olvidaste tu contraseña?» debajo del campo, que es donde se busca: en el
momento en que la contraseña no entra, mirando ese campo. Llega un correo, y al
volver del enlace sale una pantalla para escribir la nueva.

Hasta el 7 de septiembre de 2026 **no existía**: `resetPasswordForEmail` no se
llamaba desde ninguna parte, así que perder la contraseña era perder la cuenta,
con los contactos, los proyectos y los documentos dentro.

Lo que obliga a que la segunda pantalla exista, y a que vaya **por delante de
todo lo demás en el render**, es que el enlace de Supabase trae la sesión
puesta: sin interceptarlo, la persona entraba directa a la aplicación con la
contraseña vieja sin cambiar —justo la que no recordaba— y no volvía a ver la
pantalla. Se reconoce por el evento `PASSWORD_RECOVERY` y, para el primer
pintado, por la URL.

El destino del enlace es la app publicada y no el origen actual: desde el APK el
origen es el propio teléfono y el enlace no llevaría a ninguna parte.

**Falta configurar un SMTP propio en Supabase.** Con el servicio interno los
correos van limitados a unos pocos por hora, se retrasan o caen en no deseado, y
Supabase mismo dice que no es para producción. Sin eso, esto funciona en el
código y no en la práctica.

### Entrar con Google

Hay «Inicia sesión con Google» en la pantalla de acceso y en la del alias, con la
«G» a cuatro colores dibujada en el código —sus normas de marca exigen esos
colores exactos, y el `fa-google` empaquetado es de un solo tono—.

Quien entra así queda con **cuenta recuperable y con su correo desde el primer
momento**, sin escribir una contraseña. Para el invitado del QR es el mejor
camino: resuelve de una vez lo que la cinta de «completa el registro» lleva
meses sin conseguir.

Vive detrás de `GOOGLE_LISTO` en `LoginScreen.tsx`. No es prudencia de más:
`signInWithOAuth` no falla en el navegador, sino que se lleva a la persona a
Supabase, y con el proveedor apagado revienta allí con un JSON crudo y sin
forma de volver. O sea que el botón mal configurado no da un error feo: echa al
cliente fuera de la aplicación.

**En el APK todavía no funciona.** Capacitor carga la app desde el propio
teléfono, así que el regreso de Google no tiene a dónde volver; hace falta
configurar deep links en Android.

Un usuario puede tener los dos accesos a la vez —`email` y `google` sobre la
misma cuenta— y entra con cualquiera de los dos.

#### Lo que costó ponerlo en marcha

Tres fallos seguidos, y ninguno estaba en el código:

1. **`Site URL` seguía en `http://localhost:3000`**, el valor por defecto de
   Supabase. Google autenticaba bien y el regreso mandaba el teléfono a una
   dirección que no existe: «Safari no puede conectarse al servidor». **Esto
   rompía también el correo de recuperar contraseña**, que lleva al mismo
   sitio: dos fallos con una sola causa.
2. **`invalid_client`**: lo pegado en Supabase no coincidía con ningún secreto
   de Google. Se ve en los registros de auth, no en el navegador.
3. **La prueba era inválida**: se escaneó el QR propio con la cuenta propia, y
   la app hace bien en no abrir un chat de alguien consigo mismo.

De los tres, ninguno se puede diagnosticar desde el navegador. Los dos primeros
salen preguntándole al servidor:

```bash
# ¿A dónde devuelve? Debe ser worky-app-khaki, no localhost
curl -s -o /dev/null -w "%{redirect_url}" \
  "https://<ref>.supabase.co/auth/v1/callback?error=x&error_description=x"
```

Y los errores del intercambio, en los registros de `auth_logs` del proyecto.

### El cliente que escanea un QR — sin correo ni celular

Escribe su nombre, el servidor le ofrece **tres aliases libres**, elige uno y
aterriza directamente en el chat con el vendedor. Nada más.

```
"Lucía Torres"  →  @lucia_torres · @luciatorres · @l_torres  →  chat
```

Debajo hay una **sesión anónima de Supabase**, que es una cuenta de verdad.
Lo que no tiene es forma de recuperarse: si cambia de teléfono o borra los datos
de la app, pierde la conversación. Por eso ve un aviso —que no bloquea nada—
invitándole a completar el registro.

**Se le piden el correo y el celular ahí mismo, opcionales**, con la razón
dicha. No para dejarle entrar —eso convertiría el atajo en el formulario que se
quiso evitar— sino porque sin ellos quien vende se queda con un nombre y una
conversación y nada más. Al 9/09/2026 había **catorce conversaciones así**, doce
de ellas con mensajes de verdad, y en las catorce el teléfono, el correo y el
alias de la ficha estaban vacíos. Van en la metadata de la cuenta y no en
`email`/`phone` de auth, que exigen verificación y dejarían la cuenta anónima a
medias.

En la cinta de completar el registro sí son **obligatorios** los dos: eso ya no
es entrar, es dejar la cuenta recuperable, y sin forma de encontrar a la persona
no sirve de nada.

**Guardar el espacio (27/10/2026).** El aviso del chat dice «Guarda tu espacio» y
ofrece **Continuar con Google** y **Usar mi correo**
([`AvisoGuardarEspacio`](components/AvisoGuardarEspacio.tsx)). Lo que se guarda es
la *misma* cuenta, no una nueva:

- **Google** usa `linkIdentity`: le añade Google a la cuenta anónima y el id de
  usuario no cambia, así que sus mensajes y sus tiendas siguen siendo suyos.
  «Entrar con Google» desde la pantalla de acceso hace lo contrario —abre una
  cuenta nueva y deja atrás lo anterior—, y por eso no es este botón. Pide
  **Allow manual linking** activo en Supabase (Authentication → Sign In /
  Providers); apagado devuelve `manual_linking_disabled`. Si ese Google ya tiene
  otra cuenta, `identity_already_exists`: se le dice que pruebe con otro o con el
  correo.
- **El correo** (`completarRegistro`, con `updateUser`) ya convertía la cuenta de
  verdad. Lo confirman tres cuentas que estuvieron de 16 a 28 días como anónimas
  y conservaron sus mensajes. Antes pedía correo, contraseña y celular, los tres
  obligatorios; ahora el celular es opcional.
- **El vigilante de sesión** salía temprano cuando el id no cambiaba, y al volver
  de Google en la app de Android —donde la página no se recarga— el aviso se
  quedaba puesto con la cuenta ya guardada. Ahora actualiza `esAnonimo` y la marca
  de cliente también en ese caso.
- **Si ese Google ya tiene cuenta en Worky**, Supabase responde «400: A user with
  this email address has already been registered» y no se puede unir a una segunda:
  es el caso normal, y la cuenta anónima sigue intacta. La probaron así el
  27/10/2026, dos veces, con el mismo Google. Para ver el vínculo funcionar hace
  falta un Google que nunca haya entrado a Worky; con correo sirve una variante
  `+alias` de Gmail.
- **La vuelta de Google** ([`utils/retornoDeGoogle.ts`](utils/retornoDeGoogle.ts)).
  En la web la página entera sale a Google y vuelve de cero en el Inicio, y la
  librería de sesión lee el error de la dirección y lo descarta sin que la app se
  entere. Ahora se anota antes de irse en qué chat estaba y que se intentó
  guardar —también desde el Inicio, sin chat—; `utils/capturarRetorno.ts`, el primer
  import de `index.tsx`, lee el error antes de que arranque la sesión, y al volver
  se regresa al chat y se le cuenta lo que pasó. Intento y error caducan a los 15
  minutos. Guardar con Google en la app de Android abre un navegador aparte y vuelve
  por `worky://auth-callback`: sin probar todavía en un teléfono.

**Ninguna de esas catorce se ha registrado nunca**, lo que dice que la cinta
sola no basta. De ahí que entrar con Google sea el mejor camino para el
invitado: le deja cuenta recuperable y correo sin escribir una contraseña.

Quien prefiera el registro clásico tiene el enlace a mano, y si se arrepiente
puede volver al atajo sin recargar.

Piezas: `sugerir_alias()` y `reservar_alias()` en
[supabase_alias.sql](supabase_alias.sql), con sus pruebas en
[supabase_alias.test.mjs](supabase_alias.test.mjs).

### El cliente que llega por un enlace, con correo

Formulario corto: nombre, correo, celular y contraseña. Sin apellidos ni
selector de país. El vendedor que se registra por su cuenta sigue viendo el
formulario largo.

---

## El Inicio

Desde el 27/10/2026 la pantalla de inicio cambia según quién la mire. Antes eran
dos cuadrículas de baldosas iguales —seis «acciones rápidas» y once
«herramientas»—, cada una de su color y sin un solo dato: Chats pesaba lo mismo
que Cámara, y a un cliente que escaneaba un QR le salía la misma consola que a
quien vende. Quién ve cuál lo decide `esCliente` (ver [El Inicio del
cliente](#el-inicio-del-cliente)).

### El Inicio del vendedor

[`InicioPanel`](components/InicioPanel.tsx), en el orden en que se trabaja:

1. **Hoy:** tres cifras que se tocan y abren su detalle —chats sin leer, **por
   cobrar** y **cotizaciones**—.
2. **Tu vitrina:** el catálogo y su QR, en una tarjeta grande y arriba. Cuenta lo
   que se sabe —productos, carpetas y si ya está publicado— con **Ver QR**,
   **Subir producto** (abre el administrador con el formulario ya abierto) y
   **Ver catálogo**. Sin productos no enseña ceros: invita a subir el primero. Era
   una baldosa más entre once, y es lo que trae clientes nuevos. **No muestra
   escaneos ni «Live»: no se miden** (haría falta una tabla de visitas).
3. **Chats:** los que esperan respuesta, con su último mensaje y «Responder».
4. **Cotizar y cobrar:** cotización, cuenta de cobro, factura y contrato.
5. **Mi negocio:** Finanzas (con la caja del mes), Contactos, Registrar gasto,
   Datos de pago y, para quien cotiza obra, el Gantt.
6. **Más herramientas**, plegado: Historias, Cámara, Grupos, Siguiendo, el Gantt
   de quien no es de obra y el panel de administración.

**De dónde salen las cifras** ([`utils/inicio.ts`](utils/inicio.ts),
[`services/inicioService.ts`](services/inicioService.ts),
[`hooks/useResumenInicio.ts`](hooks/useResumenInicio.ts)):

- **Por cobrar:** facturas y cuentas de cobro que mandó el usuario y nadie ha
  marcado como pagadas, sin contar lo enviado a un proveedor. La más vieja,
  primero, que es la que más urge.
- **Cotizaciones:** las de los últimos 90 días que el cliente no ha aceptado ni
  rechazado. **La cifra grande cuenta solo las vigentes** y las vencidas se avisan
  aparte («0 · 8 vencidas»): contarlas todas inflaba la urgencia, y una cuenta
  real tenía 8 «sin respuesta» que estaban todas vencidas.
- **Caja del mes:** la misma cuenta que Estados Financieros
  (`cargarDatosFinancieros` + `resumir`), a propósito, para que no digan cifras
  distintas del mismo mes.
- **Si una lectura falla se ve «—», nunca «Al día»:** no saber no es no deber nada.
  Se guarda lo último 20 segundos, para que ir y volver de un chat no repita las
  consultas y, al mandar un documento, la cifra no se quede vieja.

**Iconos y color.** Solo el Inicio usa iconos de línea fina (`lucide-react`, trazo
de 1,75): los de Font Awesome gratis solo traen trazo grueso —el fino es de
pago— y varios no se entendían. Y un **azul rey** propio, la paleta `rey` de
`tailwind.config.js`, más hondo que el azul de Tailwind. El resto de la app
conserva sus iconos y su azul.

### El Inicio del cliente

[`InicioCliente`](components/InicioCliente.tsx): dos bloques y una acción por
tarjeta, sin jerga.

- **Tus conversaciones:** con quién ha hablado y, si le contestaron, «Responder».
- **Tiendas que sigues:** las que guardó al escanear, con «Ver catálogo» y
  «Escribir».
- **«Guarda tu espacio»**, si todavía no tiene cuenta.
- Lo que recibe —una cotización, una cuenta de cobro— sigue donde ya estaba, en el
  chat. No se inventó otra pantalla para eso.

**Cómo se sabe que alguien es cliente.** `esCliente = esAnonimo ||
((llegoDeUnCatalogo || rolCliente) && !businessType)`. La marca `vendedor` de la
cuenta se **borra al usarse**, y quien se guardaba pasaba a tratarse como tienda y
veía la consola de vendedor. Por eso el alias y el alta por un QR guardan además
`rol: 'cliente'` en `user_metadata`, que dura lo que la cuenta.

- **Se marcó lo ya existente el 27/10/2026**, directo en la base: las cuentas
  anónimas —no pueden publicar ni crear productos— y las permanentes sin ninguna
  señal de tienda (oficio, productos, carpetas, cuentas de pago, documentos
  enviados, proyectos como contratista) y con una conversación con una tienda. Fueron
  17 anónimas y 2 permanentes. Seis anónimas antiguas que se habían comportado
  como vendedores se quedaron **sin** marca, y las 16 permanentes sin actividad no
  se tocaron: no se sabe si son clientes o vendedores recién llegados.
- **La salida de quien quede mal marcado:** «¿Tienes un negocio? Configúralo aquí»
  lleva al editor de perfil; al escoger un tipo de negocio la cuenta pasa a ver la
  consola de vendedor. No se ofrece a las anónimas.
- Los clientes ya registrados que no entran en lo de arriba siguen viendo el Inicio
  de vendedor hasta que tengan la marca.

### El directorio de contactos

[`DirectorioContactos`](components/DirectorioContactos.tsx), con su lógica en
[`utils/directorio.ts`](utils/directorio.ts). La lista de Chats ordena por lo más
reciente y busca solo por nombre: sirve para contestar, no para encontrar a
alguien. El directorio va en orden alfabético con letras (la Ñ con la N; lo que
empieza con un número, en «#»), busca por nombre, teléfono, correo, documento y
usuario de WhatsApp —sin tildes y con las palabras en cualquier orden—, filtra
entre clientes, proveedores y colaboradores, y cada fila enseña cómo localizar a la
persona, con botones de **WhatsApp** y **llamar**.

Se abre desde la baldosa «Contactos» de Mi negocio y desde el icono de libreta de
la lista de Chats. **Los botones de WhatsApp le ponen el 57** al celular
colombiano de diez cifras que se guardó sin indicativo: sin él WhatsApp abre un
chat con un número que no existe. Quien tiene un usuario de WhatsApp (`@usuario`)
no muestra botones. El mismo problema sigue en los enlaces para compartir
documentos, que no se tocaron.

**No lee la agenda del teléfono.** Elegir un contacto de ella al crear uno nuevo
pide el selector del sistema y la app de Android; en la web solo existe en Chrome
de Android, no en iPhone.

### Enlace NFC por tienda

El Panel de Suscripciones trae, en cada tienda, un botón **«Enlace NFC»**: el
enlace del catálogo con `via=nfc`, su QR, copiar y probar, y un aviso si la tienda
no tiene catálogo publicado. Es para grabar la etiqueta del sticker o el hablador
de la vitrina. Va **siempre con el dominio publicado** y nunca con el origen
actual (`catalogNfcUrl`): se graba para siempre, y generado desde un preview de
Vercel quedaría una dirección temporal. Hay que **bloquear la etiqueta contra
escritura** al final, y no se deshace: sin eso cualquiera con un teléfono podría
reemplazar el enlace. En la ventana «Compartir catálogo» se probó una línea con
el mismo enlace y se retiró: era el del QR con otro nombre.

### Visitas al catálogo

Cada vez que alguien abre un catálogo público se anota **por dónde llegó**:
`via=qr` (el QR que se pinta o imprime desde «Compartir catálogo» y desde la
cotización), `via=nfc` (la etiqueta) o ninguna marca, que cuenta como **enlace**
(el que se manda por WhatsApp). Los QR ya impresos antes del 28/10/2026 no llevan
la marca y entran como «enlace».

- Se registra con la función `registrar_visita`, abierta a quien no tiene sesión;
  la tabla `visitas_catalogo` no se puede leer ni escribir por la API.
- Una misma persona (un texto al azar guardado en su navegador, sin cuenta ni
  datos) no suma dos veces por el mismo origen en 30 minutos, y la tienda mirando
  su propio catálogo no cuenta.
- La vitrina del Inicio muestra «N visitas en 30 días · QR · NFC · Enlace»; el
  bloque «Enlace NFC» del panel admin muestra lo mismo de cada tienda. Cada tienda
  lee solo lo suyo (`resumen_visitas`); el admin, lo de cualquiera.
- **La app instalada solo cuenta con un `.aab` que lleve este código**: la web va
  empaquetada dentro. Quien escanea con Worky instalado abre la app, no el navegador.

[supabase_visitas_catalogo.sql](supabase_visitas_catalogo.sql) ·
[pruebas](supabase_visitas_catalogo.test.mjs)

### Referidos y comisiones

Un código (`LEO`) identifica a quien trae gente. Se reparte como
`https://worky.ferryapp.co/?ref=LEO`. La app lo guarda al llegar (`utils/referido.ts`)
y lo **reclama** cuando la cuenta ya es permanente, también al guardar el espacio
con Google. La base decide si vale:

- el código existe;
- la cuenta no es anónima y se creó hace **menos de 7 días**;
- la cuenta aún no tenía referido: queda uno solo y no se cambia.

Los códigos los crea solo el admin, en **Panel de Suscripciones → «Referidos y
comisiones»**, donde también se copia el enlace y se ve, por código: registrados,
**con membresía pagada** (la fecha `subscription_ends_at` vigente que se pone al
confirmar el pago; la prueba gratuita no cuenta) y llegados en 30 días. La comisión
se calcula afuera con el porcentaje que se acuerde: la app no la calcula ni la paga.
Primer código: `LEO` (Leo contra el tiempo), creado el 28/10/2026.

[supabase_referidos.sql](supabase_referidos.sql) ·
[pruebas](supabase_referidos.test.mjs)

---

### Avisos de la tienda a sus seguidores

La tienda publica un **descuento, un producto nuevo u otro aviso** y les llega a quienes
la siguen: como notificación en el teléfono a quien tiene la app instalada, y en
«Novedades de tus tiendas» del Inicio de cualquiera que abra Worky.

- **Dónde:** Inicio de la tienda → «Mi negocio» → **Avisos** (con cuántos la siguen).
  Tres botones grandes para el tipo, título, detalles y fecha límite opcionales, **foto
  opcional**, vista previa y confirmación con el número de personas: un aviso enviado no se
  retira. Tope de **2 avisos cada 24 horas**. Va detrás del mismo acceso que Pro.
- **Seguir ahora llega al servidor.** «Seguir tienda» nació en el teléfono (`localStorage`) y
  la tienda no sabía quién la seguía. Al abrir Worky con sesión, lo que ya se seguía se copia
  a `seguidores` (`sincronizarSeguidas`), y cada seguir o dejar de seguir se refleja allá. La
  tienda ve **cuántos** la siguen, no quiénes.
- **El cliente** ve «Novedades de tus tiendas» con «Nuevo», la foto y «Ver su catálogo». Las
  ofertas con fecha límite desaparecen solas; todo sale a los 60 días.
- **La notificación solo llega a quien tiene la app instalada** (FCM, como los mensajes). Quien
  usa solo la web la ve en la bandeja, no le suena el teléfono. Tocarla abre el catálogo de la
  tienda (`worky://tienda?id=`).
- **La foto** se reduce a 800 px y se sube a `chat_media/<id de la tienda>/avisos/`. La base solo
  acepta imágenes de ese lugar y de esa misma tienda: una dirección ajena se rechaza.
- **La función `notificar-aviso`** recibe solo el id del aviso y lee el contenido de la base; cada
  aviso se envía una sola vez. Para que la foto salga dentro de la notificación hay que desplegar
  su versión más reciente (la desplegada al 08/11/2026 todavía no la lleva).

[supabase_avisos.sql](supabase_avisos.sql) · [pruebas](supabase_avisos.test.mjs)

### Calificaciones y opiniones

Quien escanea el QR ve en la cabecera del catálogo **«★ 4,6 · 12 opiniones»** (o «Sé el primero
en calificar»). Tocarlo abre el promedio, el reparto de 5 a 1 estrellas y los comentarios, con el
nombre recortado («Ana M.»), cuándo lo dijeron y la **respuesta de la tienda**. Se lee de la base
en vivo: los catálogos ya publicados lo estrenan sin republicar.

- **Quién puede calificar:** solo quien **le escribió a la tienda** por el chat, al menos un mensaje.
  Sin eso no se pueden inventar estrellas con cuentas nuevas. No es infalible, y deja fuera a quien
  compró en persona sin escribir nunca.
- **Una calificación por persona y tienda**, que se cambia o se quita. Nadie califica su tienda.
- **La tienda responde pero no borra ni edita:** Inicio → «Mi negocio» → **Opiniones**. Un abuso lo
  oculta el administrador con `admin_ocultar_calificacion` (sin pantalla todavía).
- Todo lo que escribe un tercero entra con `textContent`, nunca como HTML.

[supabase_calificaciones.sql](supabase_calificaciones.sql) · [pruebas](supabase_calificaciones.test.mjs)

### El kit NFC con el primer mes de Pro

Oferta: **$15.000 = la etiqueta NFC + el primer mes de Pro**; desde el segundo mes, $29.900.
Por ahora solo en Bogotá (entrega en mano) y cobrada a mano por Nequi.

- La venta suele ser de palabra: el administrador la registra en **Panel de Suscripciones →
  «Enlace NFC» de la tienda → «Vender el kit a esta tienda»**; con «Ya pagó» la tienda queda Pro
  un mes. También hay «Pedidos del kit NFC» para moverlos de estado (sin pagar → por enviar →
  enviado) y un formulario que la tienda puede llenar sola desde la pantalla de bloqueo, que **no
  ofrece el kit a quien ya lo tiene**.
- Una cuenta tiene a lo sumo un pedido vivo. El kit también se puede pagar con Wompi: ver
  [Cobro con Wompi](#cobro-con-wompi).

[supabase_pedidos_kit.sql](supabase_pedidos_kit.sql) · [pruebas](supabase_pedidos_kit.test.mjs)

### Carpetas del catálogo, más simples

El gestor del catálogo se rehízo pensando en quien no es de tecnología: **sin carpetas abre
directo en «Mis productos»**; con ellas, dos botones grandes con texto («Agregar producto», «Nueva
carpeta»), «Ver todos mis productos» y una tarjeta «Sin carpeta». Las tarjetas son solo foto,
nombre y cuántos productos; **editar y borrar viven dentro de la carpeta**, con su nombre escrito;
crear una carpeta pide solo el nombre; los productos van primero y las carpetas de adentro al
final. «Categoría» pasó a llamarse «carpeta» en todas partes.

### Entrar con la cuenta desde un catálogo («Ya tengo cuenta»)

El aviso «Ahora sigues a…» trae un tercer botón, **«Ya tengo cuenta»**: abre el acceso directo en
«Iniciar sesión» y, al entrar, **vuelve al catálogo de esa tienda** (no abre ningún chat), con lo
que seguía ya en su cuenta. El destino caduca a la media hora (`utils/destinoTrasEntrar.ts`).
Existe porque en el iPhone el navegador no siempre recuerda la sesión: el de la cámara no es el
mismo donde se inició, y Safari borra lo guardado de las páginas que no se abren en unos días.

### El chat en el teléfono

Con un chat abierto la barra de abajo se esconde por diseño. La cabecera del chat trae, arriba a
la derecha y solo en el teléfono, **← Volver** y **🏠 Inicio** (también «Ir al inicio» en el menú
de los tres puntos). La lupa de esa cabecera no tiene función y se esconde en el teléfono.

## Chat

Funciona en tiempo real sobre Supabase (Realtime). Texto, imágenes, archivos,
cotizaciones, facturas y productos.

**Contactos manuales.** Se puede crear la ficha de alguien que no usa Worky.
Sus mensajes van con `recipient_contact` en vez de `recipient_id`, porque esa
columna tiene clave foránea a `auth.users` y un contacto manual no existe ahí.

**Las dos fichas.** Al agregar a alguien se crean las fichas de los dos lados:
la tuya y la suya. Esto estuvo roto durante un tiempo —la versión desplegada de
`add_contact_mutual` con alias solo creaba la del que agrega, así que el otro no
se enteraba— y se corrigió en
[supabase_contactos_ficha_inversa.sql](supabase_contactos_ficha_inversa.sql).

**El orden de la lista** es el más reciente arriba. No lo era: la consulta no
llevaba `order` de ninguna clase y salía distinta en cada recarga. Y no se
ordena por `contacts.last_message_time`, que se escribe al crear el contacto y
nadie vuelve a tocar, sino por `user_chats`, que sí mantienen al día el envío y
el RPC `bump_unread`. Los contactos manuales no tienen fila ahí y se ordenan por
la fecha de su ficha: quedan abajo aunque se les escriba hoy.

**Cada uno ve sus herramientas.** El «+» del chat ofrece cosas distintas según
quién mire, porque el cliente guarda al vendedor como `supplier` y el vendedor
al cliente como `client`:

| Quién | Qué ve en el «+» |
|---|---|
| Cliente | Archivo, y nada más |
| Vendedor con su proveedor | Archivo · Recibo · Registrar gasto |
| Vendedor con su cliente | Cotización · Cuenta de Cobro · Factura · Recibo · Catálogo · Registrar gasto · Archivo |

Quién es cliente se decide con `esAnonimo || (llegó de un catálogo && no tiene
oficio)`. Mirar solo el oficio vacío **sería un error**: hay vendedores antiguos
sin oficio declarado —los mismos que ven todos los capítulos de cotización por
eso— y les quitaría sus herramientas. Ante la duda se le trata como vendedor.

**Mandar algo del catálogo.** El «+ → Catálogo» abre «Catálogo de Productos»:
carpetas, se entra en una, se toca el producto y **se elige qué foto enviar**.
Va una sola. Antes iba el producto entero y uno de doce fotos propias —los hay—
volcaba una grande, tres miniaturas y un «+8» en la conversación, que se lee
como si se hubiera mandado la carpeta entera. En el chat se manda una imagen
para enseñar algo, no un catálogo. Con una sola foto no hay nada que escoger y
va directa, sin el paso de en medio.

En la cotización es al revés y por eso el mismo selector lleva un interruptor
(`porFoto`): allí la línea sí quiere todas las fotos del producto.

Ese mensaje **no se veía**. El tipo `product` estaba excluido de la rama que
pinta el texto, junto a los demás que tienen tarjeta propia, pero la suya no
existía: salía una burbuja vacía con solo la hora. Se mandaba y no llegaba.
Corregido el 9/09/2026 con `ProductBubble`, que además pone el nombre del
producto como texto del mensaje —la burbuja no lo pinta, tiene el suyo— porque
es lo que se lee en la lista de chats, que con el texto vacío quedaba en blanco.

---

### Clientes que escriben desde un usuario de WhatsApp

WhatsApp deja escribir desde un nombre de usuario —`@andres.23`— sin enseñar el
número. Desde el 22/09/2026:

- **El contacto nuevo pide «Celular o usuario de WhatsApp»**, y el correo es
  opcional. `utils/contactoWhatsApp.ts` distingue un usuario de un número: de
  `@andres.23_MSG` ya no sale el número 23 ni se imprime «Tel: @andres» en una
  cotización.
- **Compartir por WhatsApp funciona sin número**: el enlace sale sin destinatario
  y WhatsApp deja elegir el chat. No hay enlace que abra el de un usuario.
- **Cuando ese cliente se registra, su ficha manual pasa a ser su cuenta**, con
  los mensajes y los proyectos, por una invitación que va en el enlace del
  documento. No se reconoce por el usuario de WhatsApp, que lo escribe
  cualquiera. Ver [COMO-FUNCIONA-EL-CHAT.md](COMO-FUNCIONA-EL-CHAT.md) y
  [SEGURIDAD.md](SEGURIDAD.md).

Y en la cabecera del chat, un icono de tienda lleva al catálogo del contacto si
lo tiene publicado: quien llegaba por un QR y se ponía a chatear no tenía cómo
volver a los productos.

---

### La ficha del contacto

Bajo el nombre salen **el correo y el celular con los que se registró**, que es
lo que se busca al abrir la ficha para escribirle por fuera de Worky.

No viajan con el contacto. La fila de `contacts` los tiene vacíos cuando se
agregó a alguien que ya tenía cuenta: sus datos son suyos y viven en su perfil,
no en la copia que guarda quien lo agrega. Pero `user_profiles` solo se lee de
uno mismo, y con razón —ahí están también el NIT, la dirección, si es
administrador y la suscripción—, así que abrirla para enseñar un correo
publicaría todo lo demás.

Van por `datos_de_contacto`, una función que lee por dentro con permisos de
dueño y devuelve **exactamente esos dos campos**, y solo si quien pregunta ya
tiene a esa persona agregada. No es «el correo de cualquiera»: es «el correo de
alguien con quien ya estoy hablando». Está en
[supabase_datos_de_contacto.sql](supabase_datos_de_contacto.sql), aplicada en
producción el 7/09/2026 y comprobada con las tres identidades: sin sesión no
devuelve nada, el dueño ve los dos datos, y un tercero que no lo tiene agregado
no ve nada.

Quien no está registrado no enseña nada, que es lo correcto: un contacto manual
no tiene cuenta y sus huecos no son datos.

### El avatar de quien no tiene foto

Sus iniciales sobre un color, dibujadas en el propio teléfono
([utils/avatar.ts](utils/avatar.ts)). El color sale del nombre, así que la misma
persona se ve igual en todas las pantallas sin guardar nada.

Antes se le pedían a `ui-avatars.com`, **con el nombre de la persona dentro de
la dirección**: el nombre de cada contacto viajando a un servicio ajeno cada vez
que se pintaba una lista, a cambio de una imagen que son cuatro líneas. En el
formulario de Seguridad de los datos de Play eso obligaba a declarar que Worky
comparte nombres con terceros.

Se quitó el 7 de septiembre de 2026, y no bastaba con el código: el trigger de
registro escribía esa dirección en `public_info`, y 47 filas ya la llevaban
guardada. Las dos cosas, limpiadas en la base. `fotoOIniciales` descarta además
las que queden, porque un documento compartido guarda su copia de los datos y
vive treinta días.

De propina, las iniciales salen al instante y **funcionan sin cobertura**, que
es donde antes quedaban huecos grises.

---

## Notificaciones

Dos cosas distintas que se llaman igual:

- **Con la app abierta**: el panel de notificaciones y los avisos que saltan
  mientras se está mirando. Existía desde antes.
- **Con la app cerrada**: que suene el teléfono cuando un cliente escribe.
  Montado el 11/09/2026, y solo en la app instalada.

**Solo en el teléfono.** En el navegador no se registra nada: las notificaciones
web son otra cosa, con otro permiso y otro camino, y llamar al plugin fuera de
la app instalada solo da un error de «no implementado».

### Cómo está armado

| pieza | qué hace |
|---|---|
| `services/pushService.ts` | pide el permiso, guarda el token, lo suelta al cerrar sesión |
| `push_tokens` | una fila por aparato, cerrada: cada quien solo ve los suyos |
| disparador `on_message_created` | llama a la función cuando entra un mensaje |
| `supabase/functions/notificar-mensaje` | busca los aparatos y manda el aviso por FCM |

**Una fila por aparato y no por persona**: quien usa Worky en el teléfono y en
la tablet quiere que le suenen los dos. El token se reescribe en cada arranque
porque FCM lo rota por su cuenta —al reinstalar, al limpiar los datos— y un
token viejo no falla al enviar, simplemente no llega.

**Se engancha al iniciar sesión, no al abrir la app.** Por dos razones: el token
se cuelga de una cuenta, y pedir el permiso antes de que la persona sepa qué es
Worky es la forma más segura de que lo niegue para siempre.

**El aviso sale del servidor y no de la app del que escribe.** Quien manda puede
cerrar Worky en el mismo segundo y el aviso no saldría nunca; y desde el cliente
cualquiera podría mandarle notificaciones a quien quisiera.

### Lo que protege al mensaje

Un mensaje que no llega es lo único que no se puede perder, así que hay tres
cosas puestas para que avisar no pueda costarlo:

1. `pg_net` llama **sin esperar respuesta**, así que un fallo de red al avisar no
   retrasa el guardado.
2. El disparador captura cualquier error y devuelve `NEW` igual.
3. La función responde 200 incluso cuando falla.

Sin `FIREBASE_SERVICE_ACCOUNT` configurado no hace nada y lo dice. Los tokens
que FCM da por muertos —app desinstalada, datos limpiados— se borran solos en
vez de reintentarlos en cada mensaje para siempre.

**El aviso no salió nunca de la base hasta el 20/09/2026.** El disparador
llamaba a `extensions.net.http_post`, y ahí no está: `pg_net` registra la
extensión en `extensions` pero crea sus funciones en un esquema propio, `net`.
Con tres nombres separados por puntos Postgres lee el primero como el de otra
base de datos, así que fallaba con «cross-database references are not
implemented». Como el disparador captura cualquier error para no arriesgar el
mensaje, eso salía solo como WARNING en los registros de Postgres y el mensaje
se guardaba como si nada.

Por eso la prueba del 11/09 lo daba por bueno: se llamó a la función con `curl`,
que es la mitad de abajo del camino. La mitad de arriba —el disparador que la
llama— no se había probado nunca. Arreglado en
[supabase_avisar_mensaje_esquema_net.sql](supabase_avisar_mensaje_esquema_net.sql),
aplicado, y comprobado insertando un mensaje de verdad: responde
`{ok:true, avisados:1, limpiados:0}`.

**Si no se concede el permiso, el registro se abandona en silencio.** No hay
aviso ni rastro en la app, así que desde el teléfono no hay forma de saber si
quedó enganchado. Es lo que dejó una cuenta de prueba sin un solo aparato
registrado el 20/09 sin que nada lo dijera.

### Lo que cambia para Play

**El token de FCM es un identificador de dispositivo.** En el formulario de
Seguridad de los datos se declaró que Worky no recoge ninguno, y eso deja de ser
cierto en cuanto esto se publique. Hay que actualizar esa declaración y
mencionarlo en la política antes de subir una versión con notificaciones.

---

## El dominio

Lo que se comparte va por **worky.ferryapp.co** desde el 11/09/2026. Es
subdominio de `ferryapp.co`, que ya era de Ferry App, así que no costó nada y
además dice quién publica Worky.

**El anterior, `worky-app-khaki.vercel.app`, sigue funcionando y no se debe
retirar**: los QR impresos y los enlaces ya repartidos apuntan ahí, y un QR en
papel no se puede corregir. Vercel mantiene los dos a la vez, y ambos están
dados de alta en Supabase y en Google.

En el código solo existe `APP_PUBLICADA`, que es el destino por defecto cuando
no hay un origen real del que tirar —el caso del APK—. Desde la web,
`origenCompartible` usa el origen actual, así que los enlaces salen con el
dominio por el que se entró.

**Salvo por el dominio viejo, que es la excepción.** Entrar por él —un marcador,
un enlace ya repartido— hacía que todo lo compartido saliera otra vez con él,
repartiendo la dirección que se quiso dejar atrás. Desde el 20/09/2026 se trata
como si no hubiera origen: los enlaces salen con `worky.ferryapp.co`. Los
previews siguen generando los suyos, que para eso son.

Cambiar de dominio toca cinco sitios, y tres están fuera del código: el Site
URL y las Redirect URLs de Supabase, los orígenes autorizados de Google, y
las URLs de política y eliminación de cuenta en Play. Si se olvidan los de
Supabase se rompen entrar con Google y recuperar la contraseña.

---

## Archivos

Todo vive en el bucket `chat_media` de Supabase Storage. **Ya no se usa base64
para los adjuntos del chat.**

| Qué | Dónde |
|---|---|
| Fotos del chat | `<uid>/<contacto>/<archivo>` |
| Fotos de producto | `<uid>/<carpeta>/<archivo>` |
| Catálogos publicados | `shared_catalogs/<uid>/<fecha>.html` |
| Documentos compartidos | `shared_docs/<id>.json` y `.html` |

Las fotos se reducen antes de subirlas. Sin eso, una foto de móvil son unos
10 MB y la escritura se pasaba del tiempo máximo (error 57014 de Postgres).

El bucket `files` **está cerrado**: ya no se escribe ahí. Lo que quedó subido se
sigue leyendo.

---

## Catálogo

El vendedor arma su catálogo por carpetas y lo publica. Se genera un **HTML
autónomo** que se sube a Storage, y se comparte por QR o enlace.

Detalle importante: Supabase sirve el HTML de Storage como `text/plain` con
`nosniff`, así que abrir el objeto directamente muestra el código fuente. **La
página la sirve la app**, que baja la instantánea y la pinta. Ver
[PENDIENTE-CATALOGO-STORAGE.md](PENDIENTE-CATALOGO-STORAGE.md).

Cada publicación estrena nombre de archivo en vez de sobrescribir. El QR impreso
sigue sirviendo porque apunta a la app (`?catalogo=<uid>`), no al objeto.

**La instantánea ya no se mete en un iframe: la lee la app y la pinta ella.**
Hasta el 1 de septiembre de 2026 se incrustaba tal cual, en un `sandbox` sin
`allow-scripts`, y eso la dejaba muerta: ahí dentro no corre una línea de
JavaScript, así que no cabía un «me gusta» encima de cada foto ni forma de que
la app se enterara de lo que el visitante marcaba. Se llegó hasta donde llega el
CSS —`details` para las carpetas, `:target` para ampliar— y da para navegar, no
para elegir.

No hace falta abrirle permisos a ese HTML porque **nunca se ejecuta**: solo se
interpreta su estructura. Y por eso mismo los catálogos publicados antes siguen
funcionando; de ellos salen una foto por producto y ninguna carpeta, que es lo
que tenían.

### Dónde queda el negocio, y guardar la tienda

Debajo del nombre salía solo la ciudad: «Hábitat Home · Bogotá». A quien escanea
el QR dentro de un centro comercial eso no le sirve para volver. Desde el
20/09/2026 salen también **local, centro comercial y dirección**, en una línea
con un alfiler. Los dos primeros son campos nuevos del registro y del perfil
(`local` y `centro_comercial` en `user_profiles`,
[supabase_local_y_centro_comercial.sql](supabase_local_y_centro_comercial.sql)),
opcionales y de texto libre: hay negocios de calle y gente que trabaja en su
casa. La dirección ya se pedía en el registro y no se usaba en ninguna parte.

En el HTML publicado van en su propio `<p class="ubicacion">` y la ciudad en
`<p class="ciudad">`. Los catálogos publicados antes traen un solo `<p>`
sin clase, y por eso el visor lo lee con un respaldo: `p.ciudad` y, si no,
el primer `<p>` que no sea la ubicación.

**Seguir la tienda.** Un botón en la barra de abajo («🤍 Seguir tienda») guarda
el catálogo en el teléfono de quien lo mira, y arriba aparece «Tiendas que sigo
(n)» con la lista, para abrirlas o dejar de seguirlas. Vive en `localStorage` y no sale de ese
teléfono: pedirle cuenta a quien acaba de escanear un QR es perderlo en la
puerta. Como eso se pierde al cambiar de teléfono, la primera vez que guarda se
le ofrece crear cuenta —con «Ahora no» al lado, porque la tienda ya quedó
guardada y esto no es un peaje—.

**Subcarpetas (12/10/2026).** Una carpeta grande, «Jean», se parte en «Jean
hombre» y «Jean mujer». Un solo nivel: una subcarpeta cuelga de una principal y
no tiene otras dentro; una carpeta con subcarpetas no puede meterse en otra. Se
guarda en `categories.parent_id` (`ON DELETE SET NULL`: al borrar la madre, las
hijas suben al primer nivel y los productos nunca se pierden). **Ya aplicado en
producción** ([supabase_categories_subcarpetas.sql](supabase_categories_subcarpetas.sql)):
comprobado el 12/10/2026 que existen la columna, la clave foránea y el índice. El helper está en `utils/carpetas.ts`; el catálogo publicado y el
visor las pintan, y las fichas ya no muestran cuántos productos hay.

**El visor del catálogo escapa todo lo que pinta (12/10/2026).** Ver
[SEGURIDAD.md](SEGURIDAD.md): un nombre malicioso en un catálogo publicado
ejecutaba código al abrirlo.

**«Crear mi cuenta» lleva al registro con correo, no al atajo del alias.** Lo
que se le prometió es una cuenta que no se pierda al cambiar de teléfono, y un
alias sin correo no se puede recuperar. El enlace lleva `registro=1`, que la
app se guarda —la URL se limpia enseguida— y la pantalla de acceso abre con el
formulario corto: nombre, correo, celular y contraseña. Sale una cuenta sin
oficio, o sea de cliente, y al terminar aterriza en el chat de esa tienda.

**Quien pulsa «Chatear» sigue entrando con el nombre y su alias**, que es el
camino corto de siempre. Y si antes había pulsado «Crear mi cuenta», la marca
se borra al llegar por ahí: si no, le habría salido el formulario de correo
cuando lo que pidió fue entrar a escribir. Manda la URL y no la marca guardada,
porque la marca se limpia en un efecto de la app que corre después de que la
pantalla de acceso ya decidió qué enseñar.

La marca se lee **después de montar** la pantalla y no solo al construirla: la
escribe la app al leer la URL, que es un efecto y corre después del primer
pintado. Leyéndola solo al principio, el visitante veía el atajo del alias.

**La agenda de tiendas.** En el inicio, dentro de Herramientas, el botón
«Tiendas» abre lo guardado: abrir su catálogo, escribirle o quitarla. Sin esto,
lo guardado solo se podía volver a ver desde el catálogo de esa misma tienda, o
sea desde donde ya estabas. Escribirle abre el chat si ya es un contacto; si no
—lo normal la primera vez— pasa por la invitación, que es la que lo crea. Se le
enseña a todo el mundo, porque quien vende también compra.

### Cómo lo recorre el cliente

Las **carpetas** salen como fichas con su portada, su nombre y cuántos productos
tienen. Pulsa una y entra: las demás se apartan y queda una cabecera «← Nombre»
para volver. Con una sola carpeta no se pinta ninguna, por el mismo criterio que
las pestañas de la cotización: una carpeta suelta solo esconde el catálogo.

**Sin foto de portada, la portada es el nombre.** Antes era un cuadro de color
con la inicial, que no distingue dos carpetas que empiecen igual. Ahora se pinta
el nombre entero sobre un fondo oscuro, con una serif del propio teléfono
—`Georgia, Noto Serif`—, para no depender de una fuente que haya que descargar.
Se corta a tres renglones, y entonces el pie de la ficha dice cuántos productos
hay en vez de repetir el nombre. Los catálogos ya publicados también lo ven, sin
republicar: la portada la decide el visor.

Cada producto enseña **hasta cuatro fotos**, la principal grande y el resto en
miniatura debajo, todas a la vista. Fueron un carrusel y no servía: nadie
descubre que hay que arrastrar, y quien entraba creía que el producto tenía una
sola foto.

Pulsa una foto y se amplía con un **«♡ Me gusta»**. Al darle, la foto se cierra
sola y abajo crece una **cinta** con lo marcado, que se mantiene al cambiar de
carpeta. Al confirmar se abre «Imágenes que me gustan» para escribir el mensaje
—«quiero algo así pero en otro color»— y mandarlo. Al vendedor le llegan
etiquetadas «cocina m1», «cocina m1 (foto 2)».

**El precio va encima de cada foto**, también en las miniaturas: en una carpeta
con varios modelos es lo que se compara de un vistazo, y tenerlo solo al pie de
la tarjeta obliga a entrar en cada una.

**Ampliada, la foto trae su precio y flechas** para pasar a la siguiente y a la
anterior sin volver a la rejilla, con el contador «3 de 4». Dan la vuelta en los
extremos, y responden también a las flechas del teclado y a Escape. Es como se
mira un producto con cuatro fotos —frente, espalda, detalle—; antes había que
cerrar y abrir cada una desde la tarjeta, y el precio no se veía desde ahí.

**Sin precio ya no hay letrero, hay un botón: «Pregunta el precio».** El HTML
publicado escribe «Consultar precio» cuando el producto no lo tiene, y el visor
lo pintaba como si fuera un precio: al usuario le preguntaban mucho por qué no
se podía tocar. Ahora se lee como «no hay precio» —por su clase `sin-precio`, y
por el texto en los catálogos publicados antes— y la tarjeta ofrece preguntarlo:
marca la foto del producto y abre «Imágenes que me gustan» con la pregunta ya
escrita. Preguntar un precio es justo para lo que está el chat con el vendedor,
y la foto va con la pregunta para que sepa de cuál de sus productos le hablan.

Tope de **seis fotos por envío**, que es del almacenamiento del navegador y no
del gusto: viajan como data URL en `localStorage` hasta que el cliente se
registra, y si no caben el pedido se guarda sin ellas.

**Ojo con el peso.** Las fotos van incrustadas y cada una suma unos 120 KB al
archivo que el visitante baja *antes de ver nada*: treinta modelos a tres fotos
son unos 10 MB. De ahí el tope de cuatro fotos por producto. El arreglo de fondo
—subirlas a Storage y referenciarlas por URL— cambia cómo se guardan los
productos y **no está hecho**.

**Las URL se adaptan al sitio.** Un enlace generado desde un preview de Vercel
apunta al preview; desde el APK o en local, a la app publicada — porque ahí el
origen es `localhost` y un QR con esa dirección no llevaría a ninguna parte.

---

## Documentos

Cotizaciones, facturas, recibos de caja, cuentas de cobro y comprobantes de
gasto. Se comparten por WhatsApp como HTML maquetado, con QR del catálogo al pie.

**El cliente ve el mismo documento que se imprime.** Hubo dos maquetas del mismo
documento —la que ve e imprime quien lo manda, y otra distinta para la página
del enlace—, y eso significa hacer cada mejora dos veces. Cuando se olvidaba
una, se notaba: las fotos llevaban meses en el documento de verdad y en el
enlace no salían, así que el cliente aprobaba un precio **sin ver lo que estaba
comprando**. Y en la cotización básica, que es la que usa casi todo el mundo, no
salían nunca; en la de capítulos sí.

Desde el 7 de septiembre de 2026 `SharedDocumentViewer` no maqueta nada: carga
el JSON guardado y se lo pasa a `DocumentViewer`. El JSON que ya se subía trae
exactamente lo que ese componente pide —tipo, datos, logo, firma y perfil—, así
que no hubo nada que adaptar.

Al componente se le añadió lo justo para distinguir a un cliente de su dueño:
`soloLectura` le quita mover la firma ajena y volver a compartir por WhatsApp,
`onClose` pasa a ser opcional porque ahí el documento **es** la página,
`acciones` y `pie` colocan lo de responder y el catálogo alrededor, y
`catalogoUrl` hace que el QR lleve al catálogo del vendedor y no al genérico
—sin sesión no había de dónde deducirlo, y llevaba a la app a secas—.

**Impresión.** La hoja se maqueta a 850 px y al imprimir se reduce entera con
zoom al 80 %, conservando la proporción. Ese `zoom` **necesita `!important`**:
la hoja lleva otro en línea desde React —el que la encoge para caber en
pantalla— y un estilo en línea gana a la hoja de estilos. Sin eso se imprime a
sus 850 px reales y se corta por la derecha. El 80 % tampoco es la cuenta
exacta: da 180 mm sobre los 190 útiles de un A4, y esa holgura es a propósito,
porque casi ninguna impresora llega al borde del papel. **Nunca subirlo al
86 %**, que es la cuenta justa: da 193 mm y se come la columna de la derecha.

Bajarlo tampoco: se probó al 74 % para meter una cotización larga en una hoja y
se volvió al 80 %. Encogerlo de fábrica le hace la letra más pequeña a todo el
mundo para resolverle el caso a unos pocos, y una cotización larga no cabe por
mucho que se reduzca. Quien lo necesite tiene la escala en el diálogo de
impresión.

**El documento se monta colgado del `body`, con un portal.** No es un detalle
de estilo: vive dentro del árbol de la aplicación, y para imprimirlo solo a él
se le sacaba del flujo con `position: absolute`. Lo posicionado en absoluto
**no se reparte en páginas** —el navegador lo pinta en la primera y corta—, así
que una cotización de dos hojas salía sin su final: sin firma y sin cierre.
Colgado del `body` se puede esconder la aplicación entera (`#root { display:
none }`, que activa la clase `imprimiendo-documento`) y dejar el documento en
flujo normal, que es lo único que sabe paginar. El `position: absolute` se
queda solo para el informe financiero, que lo sigue necesitando.

Lo que no debe partirse entre hojas lo dicen reglas propias: las filas, la
firma —el garabato en una hoja y su raya en la siguiente queda pésimo en un
documento que el cliente firma—, los totales y el bloque de foto y comentario.
El encabezado de la tabla se repite en cada página; sin él, la segunda son
cifras en columnas sin nombre.

Los espacios se aprietan **solo en papel**, con las clases `marco-doc`,
`cuerpo-doc`, `cabecera-doc` y `cierre-doc`: unos 82 mm entre el aire de la
cabecera, el del cierre y el hueco del pie, que en pantalla se agradecen y en
la hoja empujaban el final a una segunda página casi vacía.

El HTML que se comparte lleva sus propias reglas de A4 —`@page` con márgenes de
12 mm, `print-color-adjust: exact` para que los fondos azules no salgan en
blanco, y los mismos cortes de página—. El ancho nunca fue problema ahí: la
maquetación es fluida y cede ante un papel más estrecho.

El encabezado con la fecha y la URL que sale arriba al imprimir **lo pone
Chrome, no Worky**: se quita desmarcando «Encabezados y pies de página» en su
diálogo. No hay CSS que lo controle.

### Forma de pago y condiciones de negociación

Lo que en el formato de papel iba al pie. Sin ello el cliente aprueba una cifra
y luego se discute el plazo, el anticipo, qué incluye y qué cubre la garantía.

**La forma de pago la ven todos los oficios**, que cobrar se cobra en todos. Se
escribe solo el porcentaje del anticipo y el saldo sale por resta, para que los
dos números sumen el total sin céntimos perdidos; los montos van calculados. La
cuenta se elige de la libreta de datos de pago y **se copia entera en el
documento**, no por referencia: si mañana se borra de la libreta, la cotización
que ya se mandó tiene que seguir diciendo a dónde consignar. Mismo criterio que
el QR de los recibos.

**Las condiciones son de carpintería y obra**, los oficios con capítulos, donde
se pacta plazo, anticipo y garantía. Cinco apartados —entrega, qué no incluye,
qué pone la obra, garantía y notas—, cada uno con su interruptor y su texto
editable, un renglón por punto.

Se guardan **en el perfil**, no en cada cotización: un carpintero manda las
mismas siempre, y reescribir «la obra deberá garantizar la seguridad de los
materiales» cada vez es trabajo que nadie hace dos veces. Viven en
`user_profiles.condiciones_cotizacion` (jsonb) y `anticipo_porcentaje`
(smallint, 0–100). Se retocan en una cotización concreta sin tocar la
plantilla, y un botón las deja como las de siempre.

**La plantilla guardada solo se usa si es del oficio.** No dice de cuál es, y
el oficio se cambia después: el 16/09/2026 una carpintería cotizaba con «Lo que
pone el cliente» y «Cambios y tallas» porque tenía guardadas las de confección.
Como «Cambios y tallas» solo existe en la plantilla de confección, con eso se
distingue. Si no cuadra, salen las de fábrica del oficio
(`condicionesDelNegocio`). Y a quien no tiene oficio le tocan las de obra: antes
recibía las de confección, porque sin oficio se ven todos los gremios y
bastaba con que confección estuviera en la lista.

### Copiar y editar una cotización enviada

Desde el 14/10/2026 el detalle de una cotización que mandó el propio usuario
trae dos botones en la barra, junto a compartir e imprimir: **Copiar** y
**Editar**. Ninguno aparece al cliente ni en las cotizaciones recibidas.

- **Copiar** abre el formulario con todo lo de la original —ítems o capítulos,
  fotos, impuestos, anticipo, cuenta y condiciones— y al crearla sale como una
  cotización nueva, con su propio número. La original no se toca. Es para el
  cliente que pide «lo mismo con otra medida».
- **Editar** abre el mismo formulario, pero al guardar reescribe el mensaje que
  ya está en el chat: mismo número, mismo `id`, `editadaEl` con la fecha y el
  estado de nuevo en `pending`. El cliente la ve cambiar en vivo (el canal de
  tiempo real ya escucha los `UPDATE` de `messages`) y la burbuja lleva la
  marca «Editada». **No aparece si ya está aprobada**: aprobarla creó un
  proyecto con ese valor y cambiarle el precio dejaría los dos desacordes. Para
  eso queda Copiar.

La conversión del mensaje al formulario está en
[`utils/cotizacionAFormulario.ts`](utils/cotizacionAFormulario.ts). Hace copia
profunda para no tocar lo que ya vio el cliente, devuelve la vigencia a la más
cercana de 7, 15 o 30 días y busca la cuenta de cobro en la libreta por banco y
número; si ya no está, el formulario abre sin cuenta.

**Cada copia y cada edición tiene su borrador.** Antes solo lo tenía la
cotización hecha de cero, y recargar la página a mitad de una copia perdía todo.
Ahora hay un borrador por contacto para la de cero y uno más por cada
cotización que se copia o edita
(`worky_borrador_cotizacion:uid:contacto:tipo:mensaje`), porque son trabajos
distintos y empezar una copia no debe pisar otra. El chat muestra una franja por
cada uno —«Borrador de copia · COT-123»— con Continuar y Descartar. Abrir una
copia y cerrarla sin tocar nada no deja borrador: se compara con cómo quedó el
formulario al abrirse. Si la cotización de origen desapareció, o se aprobó y el
borrador era una edición, la franja no se ofrece. Las fotos que ya están subidas
son solo un enlace y ahora **sí** se guardan en el borrador; solo se descartan
las recién tomadas, que son base64.

### Fotos que se amplían

Las fotos de cada ítem salen como miniaturas de 80 a 96 px. Desde el 14/10/2026
un click las abre a pantalla completa
([`components/VisorDeFotos.tsx`](components/VisorDeFotos.tsx)), con flechas si
el ítem tiene varias; el «+N» también abre el visor, en la cuarta, para ver las
que quedaban escondidas. Vale para la cotización básica y la de capítulos, y
por tanto para todos los oficios y para el cliente que abre el enlace. El visor
se pinta en el `body`, fuera de la hoja —que se reduce con `zoom`— y lleva
`no-print`, así que el PDF no cambia. Una foto reducida al adjuntarla se ve más
grande pero no más nítida.

### Cuenta de cobro

Desde el 15/10/2026 sale como la de papel: lo que el cliente necesita para
pagarle a una persona natural, y no solo el valor.

**Qué pide el formulario**, en tres bloques:

- **Cliente:** nombre, NIT o cédula y **dirección**.
- **Tus datos (quien cobra):** **RUT**, **cédula** y **celular**. El RUT sale del
  NIT del perfil y el celular del teléfono del perfil. La **cédula no tiene
  columna** en `user_profiles`: se recuerda en el dispositivo
  (`worky_cedula_emisor`, en `localStorage`), así que al cambiar de teléfono se
  escribe otra vez. Guardarla en la cuenta pide una migración que no se hizo.
- **Cobro:** concepto, valor y cuenta de consignación.

**El concepto lleva viñetas.** Al tocar la caja aparece la primera (•), Enter abre
otra fila con la suya y Enter sobre una vacía la quita, que es como se sale de la
lista. Se guarda como texto con una viñeta por línea: los documentos lo pintan
una línea por renglón y la burbuja del chat lo recorta a cuatro. Un concepto de
solo viñetas cuenta como vacío.

**El documento** muestra la dirección del cliente, el RUT bajo «Debe a» y, al
pie de la firma, el nombre, la cédula y el celular de quien cobra. Ese pie traía
una cédula de relleno, **«C.C. 123.456.789»**, que salía en todas las cuentas de
cobro; ya no está, y sin cédula escrita no sale la línea. El HTML compartido por
WhatsApp lleva los mismos datos.

**Vista previa, copiar, editar y borradores**, igual que en la cotización:

- **Vista previa** abre la cuenta como la vería el cliente, antes de crearla,
  con el botón de crear o guardar a mano. Pide concepto y valor.
- **Copiar** abre el formulario con todo lo de la original y, al crearla, sale
  con número nuevo. La original no se toca.
- **Editar** reescribe la misma cuenta de cobro en el chat —mismo número, mismo
  `id`, `editadaEl`— y la burbuja lleva la marca «Editada». **No aparece si ya
  está pagada.**
- Los botones están en la barra del detalle y solo los ve quien la envió.
- **Cada copia y cada edición tiene su borrador**
  (`worky_borrador_cobro:uid:contacto:tipo:mensaje`, en
  [`utils/borradorCuentaCobro.ts`](utils/borradorCuentaCobro.ts)), aparte del de
  la cuenta de cero, con su franja en el chat. Abrir una copia y cerrarla sin
  tocar nada no deja borrador.
- La cuenta de pago se copió entera en el mensaje, así que al copiar o editar se
  busca de nuevo en la libreta por banco y número; el proyecto, por su nombre. Si
  ya no están, el formulario abre sin ellos.
- El formulario **no se pisa** con los cambios del contacto mientras está abierto:
  la sincronización con el contacto corría en cada mensaje nuevo y borraba el
  cliente de una copia a medias.

El mensaje de WhatsApp de la cuenta de cobro y del recibo lleva **un solo
enlace**, el del documento. Llevaba tres —documento, catálogo y Google Play—, y
los dos últimos son ahora botones dentro del documento, como en la cotización y
la factura. Ver [INTEGRACION-WHATSAPP.md](INTEGRACION-WHATSAPP.md).

### El número de cada documento

Cotización, cuenta de cobro, factura, recibo de caja y comprobante de gasto
llevan un **consecutivo con serie**, desde el 15/10/2026:

| Documento | Prefijo | Primero |
|---|---|---|
| Cotización | `COT` | `COT-A001` |
| Cuenta de cobro | `CC` | `CC-A001` |
| Factura | `FAC` | `FAC-A001` |
| Recibo de caja | `RC` | `RC-A001` |
| Comprobante de gasto | `RG` | `RG-A001` |

La letra es la **serie**: cada una lleva 999 documentos —`A001` a `A999`— y al
llenarse sigue la siguiente: `B001`, hasta `Z999`, que da paso a `AA001`. El
número queda siempre en tres cifras.

**Hasta ese día eran `Math.random() * 10000`**: sin orden, sin garantía de ser
únicos y sin forma de saber cuántos se habían mandado. Importaba: el número de la
cotización es también el **código del proyecto** que nace al aprobarla
(`metadata.quoteCode`), y con dos cotizaciones del mismo número el segundo
proyecto «ya existía» y no se creaba.

- **Cada tipo lleva su cuenta, por usuario.** Lo que se guarda es cuántos
  documentos van, no el texto; la serie y el número salen de esa cuenta
  ([`utils/consecutivos.ts`](utils/consecutivos.ts)).
- **Vive en la metadata de la cuenta** (`user_metadata.consecutivos`) y no solo en
  el teléfono: quien cotiza desde el celular y desde la web sigue una sola
  secuencia. No hizo falta tabla ni migración. Hay copia en el teléfono y el
  número nunca retrocede —se toma el mayor de los dos—
  ([`services/consecutivosService.ts`](services/consecutivosService.ts)).
- **Se reserva al enviar**, no al abrir el formulario. La vista previa y la
  edición de una ya enviada no gastan número: la edición conserva el suyo.
- **Salta lo que ya está en el chat.** Los códigos anteriores eran al azar y
  `COT-42` y `COT-042` son el mismo número para quien los lee, así que se
  comparan como números. Los sin letra se leen como esa cifra.
- Mientras se reserva, otro toque al botón no manda un segundo documento.
- **Lo ya enviado no se renumera**, y la primera cotización nueva de cada usuario
  es la `COT-A001` aunque haya mandado muchas con número al azar. Se reparten solo
  entre quien las manda: dos vendedores pueden tener su propia `CC-A001`.

Un documento nuevo con número entra por `reservarConsecutivo`, no con su propio
`Math.random()`.

### Comentarios por línea en la cotización básica

Desde el 13/09/2026 cada línea de la básica lleva su campo de comentarios, como
ya lo tenía la personalizada. Sin él, acabados, medidas y condiciones acababan
metidos a la fuerza en el nombre del producto. El documento lo imprime bajo la
descripción, en negro y a 14 px: es parte de lo que el cliente aprueba, no una
nota al pie. Vive en `QuoteItem.comments`.

### Cotizar por tallas

En confección la cantidad no se escribe, se cuenta: un pedido de uniformes no
son «20 camisas», son 3 S, 8 M, 6 L y 3 XL. Ese desglose es lo que el cliente
revisa y lo que se manda a producción, y antes acababa escrito a mano en el
campo de comentarios.

La línea lleva su cuadro de tallas, igual que las de obra llevan su material.
Las rejillas están en `utils/tallas.ts`: camisa por letra (XS–XXL), pantalón por
cintura (28–40), calzado por número (34–44) e infantil por edad (4–16). Al
encenderlo **la cantidad deja de escribirse** y sale de sumarlas; dejarla
editable permitía que la cantidad y el desglose dijeran cosas distintas en el
mismo documento.

Nace apagado —la mayoría de las líneas no son prendas— y cambiar de rejilla no
arrastra las cantidades: una M de camisa no es una 32 de pantalón.

**La cuenta sale de sumar las tallas, no de `quantity`.** Ese campo no se
escribe en una línea con tallas y se queda en el 1 de la plantilla, así que el
documento llegó a decir «1 und» encima de un desglose de cinco prendas.
Corregido el 9/09/2026 en `describeCantidad`, que es de donde lo lee el
documento.

Los rangos están sin validar con un taller de verdad. Si hace falta la 46 en
calzado, es un renglón en `REJILLAS`.

### Ropa deportiva

Tiene capítulo propio, y es el único de confección que nace con los grupos
puestos. Un uniforme deportivo no es una prenda suelta: son cinco prendas, más
el escudo del club y el del patrocinador, más la numeración y el nombre de cada
jugador. Lo que se olvida cobrar en un pedido de equipo no es la camiseta, es el
escudo del patrocinador y los veinte números, así que cada renglón visible es un
renglón que se cobra.

**Se pregunta por prenda, no por rejilla de medida.** Los botones son Camiseta,
Pantaloneta, Medias y Uniforme completo, porque un equipo compra una de esas
cuatro cosas; enseñarle «Calzado» no le dice nada. Las tallas van todas juntas,
que es como llega la lista de un equipo: 4 a 16, las de niño por letra, y XS a
XXL. La línea se renombra sola con la prenda elegida mientras el nombre siga
siendo uno de los automáticos —«Camiseta» se sustituye, «Camiseta local con
patrocinador» se respeta—, para que el documento no diga «Uniforme» encima de un
desglose de camisetas.

**Cada talla puede llevar su número y su nombre**, en dos campos separados y no
en un texto de corrido: así en la cotización salen alineados en columnas y el
cliente repasa su lista jugador por jugador antes de aprobar. Un nombre mal
impreso es una prenda perdida. Al añadirlos la cantidad de esa fila pasa a 1
—la fila es de una persona—, pero queda editable, que hay quien pide dos
camisetas iguales para el mismo jugador. Sin numeración el documento se queda
con el resumen de una línea, que ocupa mucho menos.

Pantaloneta, medias, sudaderas y chaquetas son grupos con interruptor: un pedido
de camisetas no lleva sudaderas, y tenerlas siempre a la vista obligaba a
borrarlas en cada cotización.

El **ponchado** va en GLOBAL y con su propia línea: digitalizar el logo para la
máquina se paga una vez por logo, no por prenda. Dentro del precio unitario se
multiplicaría por todo el pedido o se olvidaría cobrar.

Las tallas de niño y los rangos **están sin validar con un proveedor de
uniformes deportivos**. Es lo primero que hay que preguntar.

---

## Cotización por capítulos

El modo **Personalizada** arma la cotización por capítulos, cada uno con sus
grupos y sus líneas, con fotos y comentarios por línea. El documento sale
desglosado igual en los tres sitios donde se pinta: la app, el enlace compartido
y el HTML que se sube.

Toda línea calcula igual: `cantidad × costo × (medida || 1)`. Así m², ml, m³,
puntos, viajes y global comparten la misma fórmula sin casos especiales. Qué
unidades multiplican por la medida lo decide `usaMedida()`, en un solo sitio.

### A cada oficio, sus capítulos

Worky no es solo para gente de obra: sirve a cualquiera que le lleve cuentas
claras a sus clientes. A un abogado la cotización básica le basta, y enseñarle
un capítulo de «Drywall y Cielorrasos» solo le hace dudar de si la app es para
él.

| Tipo de negocio | Capítulos |
|---|---|
| `carpinteria`, `muebles` | Carpintería |
| `decoracion` | Las dos |
| `remodelacion` | Las dos (carpintería y obra blanca) |
| `construccion`, `pintura`, `plomeria`, `electricidad` | Obra blanca |
| `reformas` | Obra blanca. Oculta en el selector desde 2.16.2; la conservan las cuentas que ya la tenían |
| `moda_textiles`, `calzado`, `belleza`, `articulos_varios` | Ninguno: se vende de catálogo |
| `otro` | Ninguno: solo cotización básica |
| *(vacío o desconocido)* | Todos |

Sin oficio declarado se enseñan todos a propósito: eran 8 de 17 usuarios cuando
se hizo, gente que ya usaba los capítulos. Quien se registra ahora sí elige.

Los de comercio no ven capítulos porque ahí se vende de catálogo y se cotiza
por cantidad, no por metro lineal de mesón. La forma de pago y la cuenta sí las
ven, y los de confección tienen su cuadro de tallas.

Cuando no hay capítulos, las pestañas Básica/Personalizada desaparecen enteras
—una sola pestaña solo invita a buscar la otra— y el modo se fuerza a básica.

**Añadir una profesión es una línea**, en `utils/tiposDeNegocio.ts`. Estaba
escrita en tres sitios —el registro, el editor de perfil y la tabla de gremios—
y olvidar el tercero no daba error: `gremiosVisibles` le enseña *todos* los
capítulos a quien no reconoce, así que una tienda de ropa habría visto «Cocinas
Integrales» en su cotización. Ahora la lista es una y la tabla se deriva de
ella. El selector va agrupado en «Obra y construcción» y «Comercio», que con
trece opciones seguidas ya no se lee. Desde 2.16.2 cada grupo se pliega con su
flechita (`components/SelectorDeOficio.tsx`); por defecto se ve abierto solo el
grupo del oficio elegido.

### Los capítulos

**Carpintería:** Cocinas Integrales, Clósets, Puertas, Gabinetes de Baño,
Centros de Entretenimiento, Muebles Especiales.

**Obra blanca:** Pintura y Estuco, Enchapes y Pisos, Drywall y Cielorrasos,
Puntos e Instalaciones, Demolición y Aseo, Impermeabilización, Aparatos y
Materiales, y **Presupuesto General** (2.16.2). Este último es para quien cotiza
el trabajo completo por un valor total: sus líneas van en `GLOBAL`, sin medidas,
y arranca sin grupos para que el contratista los arme.

### Servicios agregados y confirmación al borrar

Al tocar «Listo» en un capítulo, el panel se cierra y los capítulos ya agregados
quedan en una barra fija al pie del formulario, apilada, con su subtotal. Cada
fila tiene un lápiz para editarlo y una caneca para borrarlo (con confirmación),
y la barra se pliega con su flechita. Esa barra la pone `ModalWrapper` mediante
su pie opcional. La misma lista no se repite dentro del formulario.

Al continuar una cotización ya no se abre el panel de la última categoría: solo
se abre cuando la agrega quien está editando.

Borrar una categoría con sus ítems, un ítem con datos o un recordatorio de Gantt
pide confirmación. Un ítem vacío se quita sin preguntar. Las fases, cuentas,
productos y documentos ya la pedían.

Las plantillas nacen con los nombres de lo que se suele cobrar y **todos los
costos en cero**: recuerdan qué va en cada capítulo, no sugieren precios.

### Material por línea

Cada línea de obra blanca lleva un interruptor de material, apagado por
defecto —muchos maestros cobran solo la mano de obra—.

El material **se compra por unidades de venta**, no en la unidad del trabajo: la
pintura se cobra por m² de muro pero se compra por galones. Su subtotal es
cantidad por precio, sin multiplicar por los metros.

Y hace la cuenta de la ferretería. Cada plantilla trae el **rendimiento** de su
material, así que 80 m² a 30 m² por galón proponen 3 galones, redondeando hacia
arriba porque medio galón no se compra. El rendimiento queda a la vista y
editable: cambia con el producto, las manos que se den y cómo esté la
superficie, y esconder el número que hace la cuenta sería opaco.

Rendimientos de partida: pintura 30 m²/galón · estuco 8 m²/bulto · masilla
12 m²/bulto · pega 5 m²/bulto · cerámica 1,5 m²/caja · drywall 2,9 m²/lámina ·
impermeabilizante 20 m²/cuñete · cemento 4 m²/bulto.

Cuando el trabajo no se mide en metros —puntos, viajes— no hay nada que dividir
y la cantidad la pone quien cotiza.

En el documento, el material va sangrado bajo su trabajo y abajo se separan
**Mano de obra** y **Materiales**. Ese desglose solo aparece si hay material: en
una cotización de pura mano de obra sobra y confunde.

`Aparatos y Materiales` —sanitarios, griferías, cerámica, iluminación— es para
lo que no cuelga de ningún trabajo. Va marcado `soloMaterial`: sus líneas cuentan
enteras del lado del material y no ofrecen el interruptor.

---

## Proyectos

**Un proyecto nace al aceptarse una cotización.** Se llama por el «Producto o
servicio» de esa cotización con su código detrás —`Cocina integral el U
(COT-7979)`—, porque dos cocinas cotizadas al mismo cliente darían dos proyectos
llamados igual y hay que distinguirlos para colgarles sus cuentas de cobro y sus
gastos.

También se pueden **añadir y borrar a mano** desde la ficha del contacto, para
el cliente que ya tenía obra en marcha. Los añadidos nacen sin `quote_code`, que
es lo que los distingue de los que vienen de una cotización.

Agregar un contacto **no** crea proyecto. Lo creaba, y de ahí salieron cinco
vacíos en «Consulta» con valor 0.

Tres cosas que costó encontrar, todas corregidas el 1 de septiembre de 2026 y
todas invisibles hasta que se miraron los datos de verdad:

- **Cada chat enseñaba todos tus proyectos.** `fetchProjectsForContact` incluía
  `client_id.eq.<yo>` y `contractor_id.eq.<yo>` sin atar nada al contacto. La
  doble vía es que un proyecto lo vean los dos lados de la *misma pareja*, no
  que cada uno vea todo lo suyo en cualquier conversación.
- **Aceptar una cotización no guardaba nada.** La app inventaba en memoria un
  proyecto por cada cotización aceptada del chat; al aprobar, ese inventado ya
  estaba puesto cuando el guardado comprobaba «¿ya existe uno con este código?»,
  daba que sí y se saltaba el `saveProject`. Los inventados desaparecían al
  recargar y no admitían ni un gasto.
- **El id era `Date.now().toString()`** para una columna `uuid`. Aunque no se
  hubiera saltado el guardado, Postgres lo habría rechazado con 22P02 — el mismo
  error que ya documenta [utils/id.ts](utils/id.ts).

### El balance y la utilidad

Por proyecto: cuánto vale, cuánto se ha cobrado y cuánto falta. Y debajo, cuando
hay gastos apuntados, cuánto se ha gastado y la **utilidad estimada**.

Los gastos **no se le enseñan al cliente**: son cuentas de la casa —lo que
cuesta hacer la obra— y de ellas sale lo que se le está ganando. El recibo de
caja sí los ve, porque es un avance suyo. Lo separa el `esCliente` del panel.

**Los gastos se guardaban y no se volvían a leer.** `fetchProjectsForContact`
devolvía `expenses: []` fijo y nunca consultaba la tabla, así que un gasto vivía
en pantalla lo que durase la sesión y al recargar el balance decía «sin gastos
registrados» con el recibo ahí al lado, en Documentos. Con ello caía también la
utilidad: el desglose ya estaba escrito, pero solo se pinta si hay gastos, y
siempre llegaban en cero. Corregido el 7 de septiembre de 2026, con una sola
consulta para todos los proyectos del contacto — uno con diez proyectos hacía
diez viajes.

---

## Estados Financieros

Tres cifras que antes se confundían en una sola, «ingresos»:

| | de dónde sale |
|---|---|
| **Vendido** | proyectos con valor, en la fecha en que nacen |
| **Cobrado** | recibos de caja, y facturas y cuentas de cobro marcadas como pagadas |
| **Gastos** | la tabla `expenses` de esos proyectos |

**Caja** es cobrado menos gastos. Es el mismo criterio que el balance del
proyecto en la ficha del contacto.

**Hasta el 16/09/2026 salía en $0.** Por dos motivos distintos:

1. **La pantalla no pedía nada.** Sumaba `contact.projects` de la lista en
   memoria, que se carga vacía: los proyectos solo se piden al abrir un chat, y
   al abrir el reporte se deselecciona el contacto. Ahora lee directo de la base
   en `services/finanzasService.ts`, y las cuentas son funciones puras en
   `utils/finanzas.ts`.
2. **La base le negaba las ventas al vendedor.** Cuando el cliente aprueba, el
   proyecto cuelga de la ficha del cliente, y las políticas solo dejan verlo al
   dueño de la ficha. Leyendo como el vendedor de la cocina de $54.548.848, no
   aparecía. Lo arregla
   [supabase_finanzas_del_vendedor.sql](supabase_finanzas_del_vendedor.sql),
   con sus pruebas. Aplicado el 16/09/2026 y comprobado leyendo como cada
   uno: los dos vendedores ven sus proyectos aprobados, el cliente sigue viendo
   el suyo y un tercero no ve nada.

Además contaba como ingreso el valor entero del proyecto el día en que nacía,
ordenaba los meses con `new Date('sept 2026 1')` —inválido en español—, leía las
fechas del rango en UTC —se comía un día— y el «Resumen Anual» sumaba todo el
histórico. Un recibo de caja a un **proveedor** no cuenta como cobro, y un cobro
viejo sin `projectId` se ata por nombre solo si no hay dos proyectos
llamados igual.

---

## Lo que NO hay

- **Avisos por correo o en el navegador.** Las push existen desde el
  11/09/2026, pero solo en la app instalada —ver [Notificaciones](#notificaciones)—
  y todavía sin probar en un teléfono de verdad.
- **Renovación sola.** Wompi cobra y activa cada pago, pero el cobro no se repite solo: cada mes la
  tienda tiene que volver a pagar. Tampoco hay todavía un botón de «Renovar» para quien sigue con Pro
  activo (el botón sale en la pantalla de bloqueo, cuando vence).
- **Pago ni liquidación de comisiones.** El reporte de referidos cuenta; cobrar
  y pagar sigue siendo manual (Nequi). Tampoco hay códigos que den descuento.
- **Verificación del teléfono.** El número se guarda como texto y sirve para
  buscar, pero nadie comprueba que sea suyo. El código de SMS se retiró: no lo
  llamaba nadie y hacía creer que agregar contactos por celular costaba una
  suscripción de SMS. No cuesta nada.
- **Descripciones de producto con IA.** Se retiró: cuando fallaba escribía
  «Error al analizar la imagen» dentro del campo Descripción.
- **Recuperación de las cuentas de alias.** Sin correo no hay forma. De ahí el
  aviso.
- **Capítulos para oficios que no son de obra ni confección.** Un abogado o un
  peluquero usan la cotización básica. Confección ya tiene los suyos —uniformes
  empresariales y escolares, dotación y EPP, prendas a medida, personalización—.
  Para añadir otros el mecanismo está: darle gremios a su entrada en
  `utils/tiposDeNegocio.ts` y escribir los capítulos.
- **Lo que cobra la confección aparte de la prenda.** El **ponchado**
  —digitalizar el logo, pago único que se olvida cobrar—, la personalización
  por unidad (bordado, estampado) y la muestra de aprobación. Por ahora el
  ponchado se pone como línea suelta sin tallas y funciona.
- **Presupuesto de materiales aparte.** Los materiales salen dentro de la
  cotización, no como lista de compra independiente para la ferretería.
- **Condiciones de negociación para los oficios sin gremio.** Belleza,
  artículos varios y «Otro» no las ven: no tienen capítulos, y los textos de
  fábrica son de obra o de confección, así que no les servirían. Carpintería,
  obra y confección sí tienen las suyas —esta última con su apartado propio de
  cambios y tallas, que en obra no hace falta—.

---

## Seguridad

Las políticas de la base se auditaron entera el 28 de agosto de 2026 y se
cerraron tres agujeros. Está todo en [SEGURIDAD.md](SEGURIDAD.md).

---

## Las dos pantallas de arranque

En el teléfono se ven dos antes que nada: la nativa que pinta Android, y la de
carga que va dentro del HTML mientras arrancan el JavaScript y los estilos.

Las dos llevaban restos de la plantilla hasta el 9/09/2026. **La nativa mostraba
el aspa azul de Capacitor** —el logo de la herramienta con la que está hecha la
app, no el de Worky—; se había quedado porque `@capacitor/assets` solo la genera
si existe `assets/splash.png`, y ahí solo estaban los archivos del icono. **La
de carga era azul marino con un emoji de teléfono** dentro de un cuadrado
morado.

Ahora las dos llevan el logo sobre blanco. Claras a propósito: la aplicación no
tiene modo oscuro —es blanca de principio a fin—, así que una pantalla de
arranque oscura solo produce un fogonazo al entrar, y sobre fondo oscuro al logo
se le ve un halo porque trae los bordes fundidos contra blanco. Por eso la
variante de modo oscuro de Android es igual de clara.

La de carga va con estilos escritos dentro del HTML, y eso no es descuido: es lo
único que se ve mientras la hoja de estilos todavía carga, así que no puede
depender de Tailwind. El logo está en `public/`, o sea empaquetado: se ve sin
conexión, que es cuando más importa que la app arranque bien.

---

## Publicación

Worky lo publica **Worky App S.A.S.**, NIT 902.112.520-1, con domicilio en
Bogotá. Sus datos están en `utils/legal.ts`, que es de donde los leen el
registro, el apartado Legal del perfil y los documentos.

**Las tres páginas públicas**, en `public/` y por tanto empaquetadas con la app:
la política, los términos y `eliminar-cuenta.html`. Esa última la exige Play a
toda aplicación con cuentas, y **tiene que ser una URL `https:`** a la que se
llegue sin tener la app instalada: el `mailto:` del perfil no vale para ese
campo del formulario, y además no le sirve a quien ya no puede entrar. Dice qué
se borra, qué se conserva y por qué —los documentos ya compartidos siguen en
poder de quien los recibió hasta que caducan— y en cuánto tiempo.

**El formulario «Seguridad de los datos»** se resolvió campo por campo el 7 de
septiembre de 2026, sacando cada respuesta del código y de la base: once tipos
de dato recopilados, ninguno compartido, y nada de ubicación, analítica, fallos
ni identificadores —comprobado en las dependencias y en el manifiesto, cuyos
permisos son solo cuatro: internet, estado de la red, cámara y vibración—.

**Historia de los `versionCode`.** No se reutilizan aunque la versión nunca
llegue a publicarse, así que cada intento fallido quema un número:

| | |
|---|---|
| 14 (2.1) | Rechazado: faltaban las credenciales de la cuenta de demostración |
| 15 | Enviado el 29/08/2026 |
| 16 | Rechazado por apuntar a API 35, y aun así se quedó con el número |
| 17 (2.2) | Catálogo en la cotización, «Cotizar» sobre una foto, datos de pago con QR, API 36 |
| 18 (2.3) | Políticas y apartado legal, forma de pago y condiciones, cotizar por tallas, oficios de comercio, impresión en A4 |
| 19 (2.4) | Los estilos empaquetados en vez de pedidos a un CDN, los cuatro fallos de la primera prueba con un cliente real, el botón de responder en el documento, y la cotización de confección |
| 20 (2.5) | Recuperar la contraseña, los gastos del proyecto en el balance, el correo y el celular en la ficha del contacto, el enlace compartido con el mismo documento que se imprime, y las iniciales dibujadas en el teléfono. |
| 21 | Enviado a Play |
| **26091001 (2.6.0)** | Capítulo de ropa deportiva —prendas, escudos, numeración y nombre de cada jugador—, el producto del catálogo que se mandaba al chat y no se veía, y las dos pantallas de arranque con el logo de Worky |
| 26091601 (2.7.0) | Notificaciones con la app cerrada, el dominio propio en los enlaces, los comentarios por línea en la cotización básica, Estados Financieros con datos de verdad, y las condiciones de negociación de cada oficio. Compilada y no enviada |
| 26092001 (2.8.0) | El local y el centro comercial en el catálogo, guardar tiendas con su agenda, el registro con correo al guardar una, «Pregunta el precio», el precio encima de cada foto y el visor con flechas. Y la dirección publicada, que era la casa del representante legal. Con esta se probaron las notificaciones en un teléfono: llegan |
| 26092002 (2.8.1) | El icono de las notificaciones, que salía como un cuadrado blanco. Probada en el teléfono |
| 26092003 (2.8.2) | Cerrar sesión suelta el teléfono de las notificaciones, y la política al 20/09 con el token |
| 26092004 (2.8.3) | El precio del producto con signo de pesos, y la carpeta sin foto presentada con su nombre |
| 26092201 (2.8.4) | **Subida a Play**, y su número gastado. Contactos por su usuario de WhatsApp y con el correo opcional, compartir sin número, el cliente manual que al registrarse entra a su propio chat, y el catálogo que ya no pierde la ubicación al compartir |
| 26092202 (2.8.5) | La 2.8.4 más el icono para volver al catálogo de la tienda desde el chat. Compilada, número gastado |
| 26092204 (2.8.6) | El registro acepta usuario de WhatsApp, los deep links de las notificaciones para abrir el chat directo, «Saltar paso» en el onboarding y «← Volver» en el catálogo público. Número gastado |
| 26092501 (2.8.6) | Arreglo del evento al tocar un push con la app cerrada y el botón «Mi perfil» en la esquina del inicio. Número gastado |
| 26092701 (2.8.7) | **Entrar con Google en el APK**: se abre en un navegador dentro de la app y vuelve por `worky://auth-callback`. Probado en el teléfono. Número gastado |
| 26092702 (2.8.8) | «Mi perfil» abre un menú con «Editar perfil» y «Cerrar sesión». **Subida a Play**, número gastado |
| 26100501 (2.9.0) | Cobro mensual, mejoras de la cotización por oficios (calculadora de medidas, titulares editables, viñetas), celular o usuario de WhatsApp en todos los formularios, y el logo, la firma y los documentos separados por cuenta. **Enviada a Play y devuelta por las credenciales de demostración**, número gastado |
| 26100601 (2.10.0) | El documento del contacto (cédula, NIT o RUT) al crearlo y en cotización, factura, cuenta de cobro y recibo; nombre del contacto editable y sin alias; vista previa de la cotización y borrador que se guarda solo; celular o usuario de WhatsApp en la cotización. **Subida a Play el 06/10/2026**, número gastado |
| 26100602 (2.10.1) | El ojito para ver la contraseña al iniciar sesión, al registrarse y al completar el registro. **Subida a Play**, número gastado |
| 26101201 (2.11.0) | Subcarpetas en el catálogo (un nivel), «Seguir tienda» con corazón en vez de «Guardar», el comentario del producto en el catálogo público, carpetas sin números, el arreglo de seguridad del visor del catálogo y los enlaces de aplicación: el QR de una tienda abre la app instalada. **Subida a Play**, número gastado |
| 26101401 (2.12.0) | Copiar y editar una cotización ya enviada desde su detalle, borradores para las copias y las ediciones, fotos de la cotización que se amplían con un click y calculadora en todos los campos de medida. Compilada y firmada el 14/10/2026. **Si se subió a Play, su número está gastado**; si no, sus cambios van dentro de la 2.13.0 |
| 26101501 (2.13.0) | La cuenta de cobro con RUT, cédula, celular y dirección, el concepto con viñetas, y vista previa, copiar, editar y borradores; los consecutivos con serie (`COT-A001`, `CC-A001`…) en vez de números al azar; y el mensaje de WhatsApp con un solo enlace. **En producción al 100 % desde el 15/10/2026**, número gastado |
| **26102701 (2.14.0)** | El Inicio rehecho con jerarquía y la vitrina del catálogo, un Inicio simple para el cliente, «Guarda tu espacio» con Google, el directorio de contactos, iconos de línea fina con el azul rey, el enlace NFC por tienda en el panel de administración y la corrección de `[object PointerEvent]` en el catálogo público. **Compilada y firmada el 27/10/2026 y subida a Play** (número gastado). No trae el contador de visitas ni los referidos: eso es web y va en la siguiente |
| **26102801 (2.14.1)** | El contador de visitas al catálogo (QR, NFC, enlace) y los códigos de referido con su reporte, que ya corrían en la web pero no dentro de la app. **Compilada y firmada el 28/10/2026 y subida a Play**, número gastado |
| **26110801 (2.15.0)** | Avisos de la tienda a sus seguidores (descuentos y productos nuevos, con foto opcional), su bandeja «Novedades» para el cliente, calificaciones de 5 estrellas con opiniones y respuesta de la tienda, las carpetas del catálogo más simples, el kit NFC con el primer mes de Pro (venta desde el panel de administración), el botón «Ya tengo cuenta» al seguir una tienda y el botón «Inicio» en el chat del teléfono. **Compilada y firmada el 08/11/2026; es la que va a Play** |

Play exige **API 36** desde el 1 de septiembre de 2026. El proyecto ya apunta a
36 (`android/variables.gradle`); el aviso de Play Console habla de la versión
que está en producción, que se subió antes y sigue en API 35. Se cierra
publicando en producción una versión nueva.

**La 2.13.0 (26101501) está en producción al 100 % desde el 15/10/2026**, y con
ella cumple el requisito de API 36: el aviso de Play seguía porque dos paquetes
viejos, la 1.1 y la 1.2, estaban activos en una **prueba cerrada**, con API 35. La
**26102701 (2.14.0)**, compilada y firmada el 27/10/2026, ya se subió a Play: su
número está gastado, y el siguiente es el 26102801 en adelante. La
26101401 (2.12.0) también se subió (14–15/10) y su número está gastado.
Del 14 al 21 son números gastados —enviados o rechazados—, y también todos hasta
el 26101201 (2.11.0). Las 2.6.0 a 2.8.7 están compiladas y nunca se enviaron por
separado: sus cambios entraron en la 2.8.8, la 2.9.0, la 2.10.x, la 2.11.0, la
2.12.0, la 2.13.0 y la 2.14.0.

**Enlaces de aplicación (12/10/2026).** Con la app instalada, escanear el QR de
una tienda abre la app y no la web. El manifiesto declara `worky.ferryapp.co` y
`worky-app-khaki.vercel.app` —solo la raíz `/`, así que la política y «eliminar
cuenta» siguen abriéndose en el navegador— con `autoVerify`, y cada dominio
sirve [`/.well-known/assetlinks.json`](public/.well-known/assetlinks.json) con
el paquete `com.worky.app.v2` y dos huellas SHA-256: la de la llave de subida
(los `.apk` que se instalan a mano) y la de firma de Play (la app instalada
desde la tienda). Android verifica al instalar, así que el archivo tiene que
estar publicado, sin redirecciones, antes de instalar la versión nueva. La app
no interpreta el enlace: al recibirlo por `appUrlOpen` recarga su WebView con
la misma ruta ([`utils/enlacesDeLaApp.ts`](utils/enlacesDeLaApp.ts)), y
catálogo, invitación, documento compartido y recuperar contraseña funcionan
como en la web; un seguro de 15 segundos evita el bucle de recarga. Se
comprueba en un teléfono con `adb shell pm get-app-links com.worky.app.v2`: los
dos dominios deben salir `verified`. Lo que no se controla: una app lectora de
QR que abra el enlace en su propio navegador, o quien tenga desactivado «Abrir
enlaces compatibles» para Worky.

**La 2.9.0 la devolvió Google por la cuenta de demostración**, no por el
paquete: «Las credenciales de inicio de sesión son incorrectas». El atajo por
alias no sirve para el revisor, porque solo aparece a quien llega desde un QR de
catálogo. Hace falta una cuenta con correo y contraseña, confirmada y con el
perfil completo, cargada en Play Console → Detalles de inicio de sesión. No se
guardan aquí: el repositorio es público.

**Contactos con documento (06/10/2026).** La tabla `contacts` tiene una columna
`documento` (texto libre, [supabase_contacts_documento.sql](supabase_contacts_documento.sql)),
visible solo para quien creó el contacto. Se escribe al crearlo o, desde la
cotización, se corrige y se guarda al enviar. Sale en cotización, factura,
cuenta de cobro —donde llena el campo «NIT / Cédula»— y recibo. El borrador de
la cotización se guarda en el teléfono, por contacto y por cuenta, sin las
fotos.

**Cobro mensual (05/10/2026).** La prueba gratuita dura 15 días desde el
registro (`trial_ends_at`). Pasada, las herramientas con `ProFeatureGuard` se
bloquean hasta que el usuario pague por Nequi y el administrador lo marque Pro.
Pro vale hasta `subscription_ends_at`: sin fecha no vence; con fecha, deja de
valer al pasar. «Marcar como Pro» en el Panel de Suscripciones fija el
vencimiento a un mes y «Renovar +1 mes» lo extiende desde la fecha vigente, o
desde hoy si ya venció. La regla vive en una sola función, `tieneAcceso`, que
usan el guardián y el panel. El 05/10/2026 se reinició el conteo de los 44
usuarios: la prueba de todos termina el 05/11/2026. El trigger
`trg_protect_subscription_fields` impide que un usuario normal toque esos
campos, así que cualquier cambio masivo hay que hacerlo desactivándolo un
instante y volviéndolo a activar.

**Un número entregado no se vuelve a usar, aunque cambie el contenido.** La 2.8.4
se compiló a las 9:14 y se subió; a las 9:21 se recompiló con el mismo número
para meterle un icono, y Play la rechazó: «Version code 26092201 has already
been used». Si hay que recompilar después de entregar un paquete, sube el número.
El `versionCode` va por fecha desde el 10/09/2026, que llevarlo a mano costó dos
rechazos de Play por repetido.

Probado en un teléfono, un Motorola G13: la 2.4 en modo avión —se ve con sus
estilos, que hasta el 18 se pedían a un CDN— y la 2.8.x con las notificaciones,
que llegan con la app cerrada y con la W en la barra de estado. Cómo se compila
y se prueba está en
[GENERAR-APK-ANDROID-STUDIO.md](GENERAR-APK-ANDROID-STUDIO.md) — con la
distinción entre el `.aab`, que solo se sube a Play, y el `.apk`, que es el que
se instala.

**Lo que queda antes de subir la próxima versión:**

1. **Rehacer «Seguridad de los datos»** en Play Console. Se resolvió el 7/09/2026
   declarando que Worky no recoge identificadores de dispositivo, y con las
   notificaciones el token de FCM lo es. El formulario **tiene que coincidir con
   la política**, así que hay que tocar las dos: declarar de menos es motivo de
   rechazo.
2. **Cambiar las URLs de la ficha** —política y eliminación de cuenta— a
   `worky.ferryapp.co`. Siguen apuntando a Vercel, que funciona, pero no dice
   quién publica.
3. **Rotar la clave de subida**, que quedó expuesta en el historial público de
   git.
4. **Configurar un SMTP propio en Supabase**, o recuperar la contraseña funciona
   en el código y no en la práctica.
5. Mirar si la cuenta de Play es personal o de organización. Si es personal
   piden el **D-U-N-S**, que tarda semanas.
6. Que un abogado lea una vez la política y los términos.

Ver [GUIA-GOOGLE-PLAY-STORE.md](GUIA-GOOGLE-PLAY-STORE.md).

## Cobro con Wompi

La tienda paga su mes de Pro ($29.900) o su kit NFC ($15.000) con tarjeta, PSE, Nequi o Bancolombia, y
el plan se activa solo cuando Wompi confirma. El pago por Nequi a mano sigue ahí como alternativa.

- **Cómo va:** el botón «Pagar con Wompi» (en la pantalla de bloqueo y en el pedido del kit) llama a la
  función `wompi-cobro`, que crea el pago en la base con el precio que pone **la base**, lo firma y lleva a
  la tienda al checkout. Al volver, una tarjeta («Confirmando tu pago…») pregunta cada 4 s hasta que Wompi
  avisa por `wompi-webhook`, que valida la firma del aviso y llama a `aplicar_pago`.
- **Lo que se cuida:** el aviso solo se acepta con la firma buena; el monto cobrado tiene que ser el
  pedido; un pago aprobado no se aplica dos veces (Wompi reintenta); un pago que no se pudo activar falla
  fuerte para que Wompi reintente, en vez de quedar «aprobado» sin dar nada; la tabla `pagos` no se ve por
  la API. Si el pedido del kit ya no estaba por pagar, el pago queda con la nota «revisar» y no regala el mes.
- **Qué hay que tener configurado:** secretos `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`,
  `WOMPI_EVENTS_SECRET` y `WOMPI_INTEGRITY_SECRET` en Supabase, y en Wompi la URL de eventos
  `https://vdkjfogtumzoiprsvyub.supabase.co/functions/v1/wompi-webhook`. Para pasar de pruebas a
  producción solo se cambian los 4 secretos y se repite la URL de eventos en el panel de producción.
- **Precio del mes:** está en `supabase_wompi.sql` (`crear_pago`) y en `utils/datosDeCobro.ts`, solo para
  mostrarlo. Si cambia, hay que cambiar los dos.
- **El blindaje de la suscripción** (`protect_subscription_fields`) ahora deja pasar al rol de servicio,
  porque el aviso de Wompi llega sin sesión de usuario.
- **Sin cobertura todavía:** reembolsos y contracargos (se resuelven a mano), facturas del pago.

[supabase_wompi.sql](supabase_wompi.sql) · [pruebas de la base](supabase_wompi.test.mjs) ·
[pruebas de las firmas](supabase/functions/_shared/wompi.test.mjs)

## Redes sociales y video en el catálogo

- **Perfil → Redes sociales**: Instagram, Facebook, TikTok, YouTube y sitio web. Se escribe el usuario (`@mitienda`) o se pega el enlace; `utils/enlaces.ts` lo convierte en un https del dominio de esa red y avisa si no se entiende. Salen como botones en la cabecera del catálogo.
- **Producto → Video**: un enlace (YouTube, Instagram, TikTok, Facebook, Vimeo o Google Drive). En el catálogo sale «▶ Ver video en …»; no se sube ningún archivo, así que no gasta espacio.
- **Seguridad**: solo https y dominios permitidos; se revalida al leer el catálogo publicado y la base lo exige también (`redes_validas`, `products_video_url_https`; `supabase_redes_y_video.sql`).
- El visor pinta lo que lee del HTML publicado: un catálogo viejo muestra redes y video solo cuando su dueño lo vuelve a publicar.

## Verificación de correo

Supabase tiene «Confirm email» apagado, así que su `email_confirmed_at` no prueba nada (cualquier correo, real o no, quedaba «confirmado»). La verificación es propia, como en Ferry: se entra de una vez y un aviso amarillo («Verifica tu correo electrónico», con «Reenviar») queda arriba hasta confirmar. No bloquea nada.

- `supabase_verificar_correo.sql`: `correo_verificaciones` (token en hash, 24 h) y `correos_verificados`; la app solo puede leer su propia fila.
- Funciones `correo-verificar` (con sesión; un correo por minuto; Resend, remitente `verificar@mail.ferryapp.co`) y `correo-confirmar` (sin JWT; el token es la prueba; vuelve a la app con `?correo=ok|error`).
- `components/AvisoVerificarCorreo.tsx`: una cuenta recién creada recibe el correo sola; las demás lo piden con el botón. Quien entra con Google cuenta como verificado.
- Necesita el secreto `RESEND_API_KEY` en Supabase.

## Planes, aviso de prueba y herramientas con candado

- **Prueba de 15 días** para cuentas nuevas (las 46 cuentas existentes no Pro terminan el 18/12/2026).
- **Aviso en el Inicio** (`InicioPanel`): «Prueba gratis: te quedan N días» con botón «Ver planes»; al vencer pasa a «Tu prueba gratis terminó». No sale para el administrador ni para quien ya paga Pro.
- **Ventana de planes** (`components/PlanesModal.tsx`): Gratis (marcado «Próximamente»), **Inicial $19.900** (1 GB), **Pro $29.900** (5 GB, recomendado) y **Empresa $44.900** (15 GB), cada uno con su botón de pago con Wompi; el Kit NFC ($15.000, con el primer mes de Pro, solo Bogotá), el espacio extra (+$9.900, «Próximamente») y la alternativa de Nequi con comprobante por WhatsApp. Lo que aún no existe (videos cortos, varios usuarios, historial ampliado, soporte prioritario, espacio extra) sale como «Próximamente».
- **Qué hay de verdad detrás** (`supabase_planes.sql`): `user_profiles.plan` ('inicial', 'pro' o 'empresa'), protegido por el mismo blindaje que `is_pro`; `crear_pago` con los tres precios; `aplicar_pago` que activa el plan pagado. **Todavía no hay diferencias de uso entre planes:** los límites de espacio, de ítems y de documentos del plan Gratis, la marca de agua, la medición de espacio por cuenta y el cambio automático a Gratis al día 15 se harán por etapas. Hoy, vencida la prueba y sin plan de pago, las herramientas siguen bloqueadas.
- **Herramientas bloqueadas** (`ProFeatureGuard`): ya no se esconden tras un bloque grande. Contrato, Cotización, Cuenta de cobro y Factura se ven igual con un candado, y al tocarlas se abren los planes. Dentro de formularios (capítulos de obra, avisos) queda el bloque con «Ver planes».
- **Precio**: el real vive en la base (`crear_pago`, `c_precio_mes`) y se repite en `utils/datosDeCobro.ts` solo para mostrarlo. Para probar Wompi en sandbox se baja a 1.500 (mínimo de Wompi) y se vuelve a subir; las llaves guardadas en Supabase deben ser de pruebas (`pub_test_…`).

## Firma y contraseñas

- **Firma digital** (`SignaturePad`): el lienzo dibuja a 600×300 pero se muestra al ancho de la caja; la posición del trazo se ajusta al tamaño real, con mouse y con dedo. Antes solo una zona de la caja reconocía la firma.
- **Contraseña nueva** (registro y cambio desde el correo): mínimo 6 caracteres, una mayúscula y un número (`utils/contrasena.ts`). Iniciar sesión no revisa la regla, para no dejar fuera cuentas anteriores. La regla vive solo en la app: Supabase no la exige por su lado.

## Responsable y correo de contacto

El responsable de las políticas es **WORKY APP S.A.S.**, NIT 902.112.520-1 (RUT del 29/10/2026), con correo de contacto `workyapp001@gmail.com`. Las plantillas de correo de Supabase Auth en español están en `supabase/plantillas/` y se pegan a mano en el panel; siguen pendientes de pegar, igual que el SMTP personalizado con Resend.
