import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Tip from './components/ui/Tip';
import { ChatList } from './components/ChatList';
import { ChatWindow } from './components/ChatWindow';
import { FinancialReport } from './components/FinancialReport';
import { TiendasGuardadas } from './components/TiendasGuardadas';
import { PublicarAvisoModal } from './components/PublicarAvisoModal';
import { OpinionesModal } from './components/OpinionesModal';
import { InicioPanel } from './components/InicioPanel';
import { rutaInternaDe, yaSeAbrioHace, recordarEnlaceAbierto } from './utils/enlacesDeLaApp';
import { carpetasPrincipales, carpetasEnOrden, esPrincipal, etiquetaDeCarpeta, idsDeCarpeta, subcarpetasDe, SIN_CARPETA, estaSinCarpeta, productosVisibles, carpetaParaProductoNuevo } from './utils/carpetas';
import { TarjetaCarpeta } from './components/catalogo/TarjetaCarpeta';
import { FormularioCarpeta } from './components/catalogo/FormularioCarpeta';
import ContractGenerator from './components/ContractGenerator';
import ProFeatureGuard, { tieneAcceso } from './components/ProFeatureGuard';
import { PlanesModal } from './components/PlanesModal';
import AdminPanel from './components/AdminPanel';
import CatalogShareModal from './components/CatalogShareModal';
import { getSharedDocument } from './services/whatsappService';
import { referidoPendiente, olvidarReferido } from './utils/referido';
import { sincronizarSeguidas } from './services/avisosService';
import { recordarVendedorDeLaUrl, destinoTrasEntrar, olvidarDestinoTrasEntrar, vendedorPendiente, olvidarVendedorPendiente, pedidoPendiente, olvidarPedidoPendiente, llegoInvitado, olvidarLlegadaInvitada, olvidarRegistroPedido, invitacionPendiente, olvidarInvitacion, reclamarInvitacion, recordarDocumentoDeLaUrl, documentoPendiente, olvidarDocumentoPendiente, WORKY_APP_URL } from './services/catalogShareService';
import { uploadFileForChat } from './services/storageService';
import { describeError } from './utils/errorMessage';
import { leerImagenReducida } from './utils/imagen';
import { uploadProductPhoto } from './services/storageService';
import { newId } from './utils/id';
import { StatusView } from './components/StatusView';
import { WalletModal } from './components/WalletModal';
import { SignaturePad } from './components/SignaturePad';
import { NotificationsPanel } from './components/NotificationsPanel';
import { UserSearchModal } from './components/UserSearchModal';
import { SharedDocumentViewer } from './components/SharedDocumentViewer';
import { PagoDeVuelta } from './components/PagoDeVuelta';
import { AvisoVerificarCorreo } from './components/AvisoVerificarCorreo';
import { ProfileEditor } from './components/ProfileEditor';
import { GanttChart } from './components/GanttChart';
import { GroupsManager } from './components/GroupsManager';
import { GroupChatWindow } from './components/GroupChatWindow';
// import { FirebaseConnectionTest } from './components/FirebaseConnectionTest';
import { Contact, Message, UserStatus, ProjectStage, Product, Expense, Story, PaymentAccount, ThirdPartyAccount, ContactRole, Project, ProductCategory, UserProfileData, ChatGroup, GroupMessage } from './types';
import { LoginScreen } from './components/LoginScreen';
import { avatarDeIniciales, fotoOIniciales } from './utils/avatar';
import { NuevaContrasena } from './components/NuevaContrasena';
import { engancharNotificaciones, soltarNotificaciones } from './services/pushService';
import { WelcomeOnboarding } from './components/WelcomeOnboarding';
import { sendMessage as sendMessageToFirebase, listenToMessages, listenToContacts, addContact, deleteContact, renameContact, setContactDocumento, saveUserProfile, getUserProfile, initializeUserId, setCurrentUserId, getCurrentUserId, searchUserByPhoneOrEmail, addContactFromSearch, deleteMessage, updateMessage, listenToGlobalIncomingMessages, markChatAsRead, markMessagesAsDelivered, markMessagesAsRead, getPublicInfoById } from './services/messagingService';
import { saveProduct, deleteProduct, listenToProducts, saveCategory, deleteCategory, listenToCategories, saveProject, deleteProject, updateProject, addExpenseToProject, updateContactWithProjects, listenToPaymentAccounts, savePaymentAccount, deletePaymentAccount, PaymentAccountData, listenToThirdPartyAccounts, saveThirdPartyAccount, deleteThirdPartyAccount, fetchProjectsForContact, listenToProjects } from './services/dataService';
import { supabase } from './services/supabaseConfig';
import { formatCurrency, parseAmount } from './utils/currency';
import { normalizarContactoWhatsApp } from './utils/contactoWhatsApp';
import { CurrencyInput } from './components/chat/modals/CurrencyInput';
import { analizarVideo, MENSAJE_DE_VIDEO, NOMBRE_DE_PLATAFORMA } from './utils/enlaces';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { convienePedirPermiso, detectarPlataforma } from './utils/notificaciones';
import { rutaDelContrato } from './utils/contratoPdf';
import { cotizacionDesdeMensaje } from './utils/cotizacionParaContrato';
import { AvisoGuardarEspacio } from './components/AvisoGuardarEspacio';
import { InicioCliente } from './components/InicioCliente';
import { DirectorioContactos } from './components/DirectorioContactos';
import { mensajeDeErrorDeGoogle, recordarChatParaVolver, tomarChatParaVolver, tomarErrorDeRetorno } from './utils/retornoDeGoogle';

// Mock Data (usado como fallback o inicial)
const MOCK_CONTACTS: Contact[] = [
  {
    id: '1',
    clientName: 'Juan Pérez',
    avatar: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=150&q=80',
    phone: '+57 300 123 4567',
    status: UserStatus.Client,
    role: 'client',
    projects: [
      {
        id: 'p1',
        name: 'Cocina Integral',
        value: 20000000,
        stage: ProjectStage.InProgress,
        startDate: new Date(),
        expenses: [
          { id: 'e1', description: 'Madera Cedro y Triplex', amount: 4500000, date: new Date(new Date().setMonth(new Date().getMonth() - 5)), category: 'material' },
          { id: 'e2', description: 'Adelanto Carpintero Juan', amount: 1200000, date: new Date(new Date().setMonth(new Date().getMonth() - 4)), category: 'labor' },
          { id: 'e3', description: 'Herrajes y Manijas', amount: 850000, date: new Date(new Date().setMonth(new Date().getMonth() - 2)), category: 'material' },
          { id: 'e4', description: 'Almuerzos equipo', amount: 45000, date: new Date(), category: 'other' }
        ]
      }
    ],
    lastMessage: '💸 Gasto registrado: Almuerzos equipo',
    lastMessageTime: new Date(),
    unreadCount: 0,
  },
  {
    id: '2',
    clientName: 'Marta Rodríguez',
    avatar: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=150&q=80',
    phone: '+57 310 987 6543',
    status: UserStatus.Lead,
    role: 'client',
    projects: [
      {
        id: 'p2',
        name: 'Mobiliario Restaurante La Sazón',
        value: 8500000,
        stage: ProjectStage.Proposal,
        startDate: new Date(),
        expenses: [
          { id: 'e1', description: 'Transporte visita técnica', amount: 50000, date: new Date(new Date().setMonth(new Date().getMonth() - 1)), category: 'other' }
        ]
      }
    ],
    lastMessage: 'Quedamos atentos a la cotización final.',
    lastMessageTime: new Date(Date.now() - 3600000),
    unreadCount: 1,
  },
  {
    id: '4',
    clientName: 'Maderas El Roble',
    avatar: avatarDeIniciales('Maderas El Roble'),
    phone: '+57 311 000 1111',
    status: UserStatus.Client,
    role: 'supplier',
    projects: [], // Suppliers might not have projects, or they act as "External"
    lastMessage: 'Pedido despachado.',
    lastMessageTime: new Date(Date.now() - 100000000),
    unreadCount: 0,
  }
];

const MOCK_MESSAGES: Record<string, Message[]> = {
  '1': [
    { id: 'm1', text: 'Buenas tardes, aquí le envío las medidas de la cocina.', sender: 'other', timestamp: new Date(Date.now() - 1000000), type: 'text' },
    { id: 'm2', text: 'Perfecto Juan, ya compramos la madera de cedro. El proyecto va en $20M como acordamos.', sender: 'me', timestamp: new Date(Date.now() - 800000), type: 'text' },
    { id: 'm3', text: 'Listo, ¿cuándo instalan?', sender: 'other', timestamp: new Date(Date.now() - 600000), type: 'text' },
    { id: 'sys1', text: 'Gasto registrado: Almuerzos equipo (-$45.000)', sender: 'me', timestamp: new Date(), type: 'text', metadata: { isSystem: true } },
  ],
  '2': [
    { id: 'm1', text: 'Hola, vi sus trabajos en Instagram.', sender: 'other', timestamp: new Date(Date.now() - 7200000), type: 'text' },
    { id: 'm2', text: 'Hola Marta, claro que sí. ¿Qué tipo de mobiliario necesitan?', sender: 'me', timestamp: new Date(Date.now() - 3600000), type: 'text' },
  ],
  '4': [
    { id: 'm1', text: 'Hola, necesito 10 láminas de RH.', sender: 'me', timestamp: new Date(Date.now() - 200000000), type: 'text' }
  ]
};

const MOCK_CATEGORIES: ProductCategory[] = [
  { id: 'cat1', name: 'Cocinas', icon: 'fa-kitchen-set', color: 'bg-orange-500' },
  { id: 'cat2', name: 'Closets', icon: 'fa-shirt', color: 'bg-blue-500' },
];

const MOCK_PRODUCTS: Product[] = [
  { id: 'p1', name: 'Metro Lineal Cocina', price: 1200000, image: 'https://placehold.co/100x100/1e293b/white?text=Cocina', description: 'Material RH Resistente Humedad', categoryId: 'cat1' },
  { id: 'p2', name: 'Closet Empotrado', price: 2500000, image: 'https://placehold.co/100x100/1e293b/white?text=Closet', description: 'Diseño moderno puertas corredizas', categoryId: 'cat2' },
];

const MOCK_STORIES: Story[] = [
  { id: 's1', contactId: '2', content: 'Oferta especial en maderas este fin de semana', type: 'text', timestamp: new Date(Date.now() - 3600000), expiresAt: new Date(Date.now() + 86400000), color: '#3b82f6' }
];

/**
 * Sube a Supabase las cuentas de terceros que quedaron en este teléfono.
 *
 * Hasta ahora vivían solo en el navegador. Se corre una vez al cargar la
 * libreta: lo que esté guardado aquí y no esté en la base se sube, y solo
 * entonces se borra del navegador. Si algo falla se deja tal cual para
 * reintentarlo en la siguiente entrada; perder una cuenta es peor que
 * migrarla dos veces.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let migracionHecha = false;

const migrarCuentasDelTelefono = async (enLaBase: ThirdPartyAccount[]) => {
  if (migracionHecha) return;
  const guardadas = localStorage.getItem('worky_saved_accounts');
  if (!guardadas) return;
  migracionHecha = true;

  try {
    const locales: ThirdPartyAccount[] = JSON.parse(guardadas);
    const yaEstan = new Set(enLaBase.map(a => a.accountNumber));

    for (const cuenta of locales) {
      if (yaEstan.has(cuenta.accountNumber)) continue;
      // Las viejas traían ids como 'tp1' o un Date.now(); la columna es uuid
      // y Postgres los rechaza con 22P02.
      const id = UUID.test(cuenta.id) ? cuenta.id : newId();
      await saveThirdPartyAccount({ ...cuenta, id });
    }

    localStorage.removeItem('worky_saved_accounts');
  } catch (err) {
    console.error('No se pudieron migrar las cuentas de terceros:', err);
    migracionHecha = false;
  }
};

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [registrationData, setRegistrationData] = useState<{ email: string, phone: string, fullName: string }>({ email: '', phone: '', fullName: '' });
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [mobileTab, setMobileTab] = useState<'home' | 'chats'>('home');
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [sharedDocumentId, setSharedDocumentId] = useState<string | null>(null);
  /**
   * Id de la sesión, puesto cuando ya se puede usar de verdad.
   *
   * No vale mirar `isAuthenticated`: se activa nada más entrar, para que la
   * pantalla responda al instante, y en ese momento `getCurrentUserId()`
   * todavía lanza porque el id se asigna después, en onAuthStateChange.
   */
  const [uidSesion, setUidSesion] = useState<string | null>(null);
  /**
   * Entró solo con un alias, sin correo ni teléfono.
   *
   * Su cuenta es de verdad, pero no se puede recuperar: si cambia de teléfono o
   * borra los datos de la app, pierde la conversación con el vendedor y el
   * vendedor se queda sin forma de contactarle. De ahí el aviso para que
   * complete el registro, que no bloquea nada.
   */
  const [esAnonimo, setEsAnonimo] = useState(false);
  /** Marcado como cliente en su cuenta; dura lo que la cuenta, a diferencia de `vendedor`. */
  const [rolCliente, setRolCliente] = useState(false);
  /** Lo que falló al volver de Google, para contárselo en el aviso. */
  const [errorGuardarEspacio, setErrorGuardarEspacio] = useState('');
  /**
   * Si la cuenta nació entrando al catálogo de alguien.
   *
   * El alta lo deja en la metadata de la cuenta, no en el navegador, así que
   * sobrevive a cambiar de dispositivo y a confirmar el correo desde otro sitio.
   */
  const [llegoDeUnCatalogo, setLlegoDeUnCatalogo] = useState(false);
  /** Alta exprés: quien llega invitado desde un catálogo se salta el perfil de negocio. */
  const [altaExpres, setAltaExpres] = useState(false);

  /** Quién le mandó el catálogo, si llegó por un QR. Solo para saludarle por su nombre. */
  const [invitadoPor, setInvitadoPor] = useState<{ name: string; avatar?: string } | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [activeToast, setActiveToast] = useState<{
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    avatar?: string;
  } | null>(null);

  /**
   * Se está recuperando la contraseña: viene de pulsar el enlace del correo.
   *
   * Se lee de la URL en el primer pintado, no en un efecto, porque Supabase
   * procesa el token del enlace y avisa con `PASSWORD_RECOVERY` en cuanto
   * arranca: si esperásemos, la sesión que trae el enlace ya habría metido a la
   * persona en la aplicación —con la contraseña vieja, la que no recuerda— y la
   * pantalla para cambiarla no llegaría a verse.
   */
  const [recuperandoContrasena, setRecuperandoContrasena] = useState(() => {
    try {
      const { search, hash } = window.location;
      return new URLSearchParams(search).get('recuperar') === '1'
        || hash.includes('type=recovery');
    } catch {
      return false;
    }
  });

  // Verificar si hay un documento compartido en la URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const viewParam = urlParams.get('view');
    if (viewParam) {
      setSharedDocumentId(viewParam);
    }
  }, []);

  // Abre el chat del contacto a partir de un deep link worky://chat?sender=<id>.
  // Se usa tanto desde appUrlOpen (links externos) como desde
  // pushNotificationActionPerformed (toque en notificación push).
  const abrirChatPorUrl = useCallback((url: string) => {
    try {
      const urlObj = new URL(url);
      // Tocó el aviso de una tienda: se abre su catálogo, que es donde están las
      // novedades. No hace falta sesión, el catálogo es público.
      if (urlObj.protocol === 'worky:' && urlObj.hostname === 'tienda') {
        const tiendaId = urlObj.searchParams.get('id');
        if (tiendaId && /^[0-9a-f-]{36}$/i.test(tiendaId)) {
          window.location.href = `/?catalogo=${encodeURIComponent(tiendaId)}`;
        }
        return;
      }
      if (urlObj.protocol === 'worky:' && urlObj.hostname === 'chat') {
        const contactId = urlObj.searchParams.get('sender');
        if (contactId && isAuthenticated) {
          setSelectedContactId(contactId);
          setMobileTab('home');
          setShowNotifications(false);
          setShowFinancials(false);
        }
      }
    } catch { /* URL inválida, se ignora */ }
  }, [isAuthenticated]);

  // Vuelta del login con Google: worky://auth-callback#access_token=...
  // (implícito) o ?code=... (PKCE) — se manejan los dos porque el flujo lo
  // decide la config de Supabase, no este código. Cierra el navegador in-app
  // que abrió LoginScreen y entrega la sesión; onAuthStateChange hace el
  // resto. Devuelve si la URL era esta, para no procesarla también como chat.
  const manejarCallbackGoogle = useCallback(async (url: string): Promise<boolean> => {
    const urlObj = new URL(url);
    if (urlObj.protocol !== 'worky:' || urlObj.hostname !== 'auth-callback') return false;

    void Browser.close().catch(() => { /* ya estaba cerrado */ });
    try {
      const hashParams = new URLSearchParams(urlObj.hash.replace(/^#/, ''));
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      const code = urlObj.searchParams.get('code');

      if (accessToken && refreshToken) {
        await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      } else if (code) {
        await supabase.auth.exchangeCodeForSession(code);
      }
    } catch (e) {
      console.error('Callback de Google:', e);
    }
    return true;
  }, []);

  // appUrlOpen: cubre el caso en que Android abre la app desde un intent worky://
  // (p.ej. la vuelta del login con Google) o desde un enlace verificado de
  // worky.ferryapp.co (el QR de una tienda). addListener
  // devuelve Promise, así que hay que esperarla antes de llamar .remove() en
  // el cleanup.
  useEffect(() => {
    if (typeof CapacitorApp === 'undefined') return;
    let handle: { remove: () => void } | undefined;
    CapacitorApp.addListener('appUrlOpen', (event: { url: string }) => {
      // Un enlace de worky.ferryapp.co (el QR de una tienda, un documento, una
      // invitación): se abre el mismo dentro de la app. Ver utils/enlacesDeLaApp.ts.
      const ruta = rutaInternaDe(event.url);
      if (ruta) {
        if (!yaSeAbrioHace(event.url)) {
          recordarEnlaceAbierto(event.url);
          window.location.assign(ruta);
        }
        return;
      }
      void (async () => {
        try {
          const fueCallbackGoogle = await manejarCallbackGoogle(event.url);
          if (!fueCallbackGoogle) abrirChatPorUrl(event.url);
        } catch { /* URL inválida, se ignora */ }
      })();
    }).then(h => { handle = h; });
    return () => { handle?.remove(); };
  }, [abrirChatPorUrl, manejarCallbackGoogle]);

  // Quien llega desde un catálogo trae consigo a quién se lo mandó. Se guarda
  // antes de nada, porque el registro puede pasar por confirmación de correo y
  // la URL no sobrevive a ese viaje.
  useEffect(() => {
    const vendedor = recordarVendedorDeLaUrl();
    // Se lee siempre, aunque no haya vendedor: la URL se limpia al leerla y
    // recargar no debe revivir un documento ya colocado.
    recordarDocumentoDeLaUrl();
    if (!vendedor) return;
    getPublicInfoById(vendedor).then(info => {
      if (info) setInvitadoPor({ name: info.name, avatar: info.avatar });
    });
  }, []);

  /**
   * Manda lo que el cliente marcó en el catálogo antes de tener cuenta.
   *
   * Va después de la vinculación porque hasta entonces no hay conversación a
   * la que mandarlo, ni sesión con la que subir las fotos. Primero la nota,
   * para que el vendedor lea qué le piden antes de ver las imágenes.
   */
  /**
   * Pone en el chat la cotización con la que llegó, si vino desde su botón.
   *
   * Quien toca «Responder por el chat» acaba de leer un documento; aterrizar en
   * una conversación en blanco es el enredo que el botón venía a quitar. El
   * documento ya está subido y es público, así que se recupera y se publica
   * como primer mensaje del hilo, de parte de quien lo mandó.
   *
   * El vendedor lo recibe en el mismo hilo, así que ve por dónde entró.
   */
  const colocarDocumentoPendiente = async (vendedor: string) => {
    const docId = documentoPendiente();
    if (!docId) return;
    // Se gasta al intentarlo: si algo falla, mejor un chat vacío que la misma
    // cotización repetida cada vez que abra la aplicación.
    olvidarDocumentoPendiente();

    try {
      const doc = await getSharedDocument(docId);
      if (!doc?.data || !doc?.type) return;

      const nombres: Record<string, string> = {
        quote: 'Cotización', invoice: 'Factura', receipt: 'Recibo de Caja',
        collection_account: 'Cuenta de Cobro', expense_receipt: 'Comprobante de Gasto',
      };
      const numero = doc.data.number ? ` ${doc.data.number}` : '';

      // Va como enviado por el vendedor, que es de quien es: en el hilo tiene
      // que verse a su lado, no al de quien acaba de entrar.
      await sendMessageToFirebase(vendedor, {
        text: `📋 ${nombres[doc.type] || 'Documento'}${numero}`,
        sender: 'other',
        timestamp: new Date(),
        type: doc.type,
        metadata: doc.data,
      } as any);
    } catch (e) {
      console.warn('No se pudo colocar el documento con el que llegó:', e);
    }
  };

  const enviarPedidoPendiente = async (vendedor: string) => {
    const pedido = pedidoPendiente();
    if (!pedido || pedido.vendedor !== vendedor) return;

    // Se olvida antes de mandar: si algo falla a mitad, es preferible que el
    // vendedor reciba el pedido incompleto a que le llegue repetido cada vez
    // que el cliente abra la app.
    olvidarPedidoPendiente();

    // El texto va dentro de la burbuja de la foto, como leyenda debajo de ella.
    // Con un solo producto la leyenda es la pregunta; con varios, cada foto
    // lleva su nombre y la nota del cliente cierra la última.
    const varios = pedido.productos.length > 1;
    const ultimo = pedido.productos.length - 1;
    const leyendaDe = (nombre: string, i: number): string => {
      if (!varios) return pedido.nota || `Hola, me interesa ${nombre}`;
      return i === ultimo && pedido.nota ? `${nombre}\n\n${pedido.nota}` : nombre;
    };

    // Lo que no pudo ir con foto sale como texto: el vendedor no se queda sin
    // saber qué le piden ni sin leer la nota.
    const sinFoto: string[] = [];
    let notaEntregada = false;

    try {
      for (const [i, producto] of pedido.productos.entries()) {
        if (!producto.imagen) {
          sinFoto.push(producto.nombre);
          continue;
        }
        try {
          // La foto viene como data URL dentro de la instantánea; para mandarla
          // por el chat hay que subirla como archivo, igual que cualquier otra.
          const blob = await (await fetch(producto.imagen)).blob();
          const archivo = new File([blob], `${producto.nombre}.jpg`, { type: blob.type || 'image/jpeg' });
          const subida = await uploadFileForChat(archivo, vendedor);

          await sendMessageToFirebase(vendedor, {
            text: leyendaDe(producto.nombre, i),
            sender: 'me',
            timestamp: new Date(),
            type: 'image',
            mediaUrl: subida.url,
            mediaType: subida.fileType,
            metadata: { leyenda: true },
          });
          if (!varios || i === ultimo) notaEntregada = true;
        } catch (e) {
          // Una foto que no sube no debe tumbar el resto del pedido.
          console.warn(`No se pudo mandar la foto de ${producto.nombre}:`, e);
          sinFoto.push(producto.nombre);
        }
      }

      if (sinFoto.length || (pedido.nota && !notaEntregada)) {
        const texto = [
          sinFoto.length ? ['Hola, me interesan estos productos:', ...sinFoto.map(n => `• ${n}`)].join('\n') : '',
          notaEntregada ? '' : pedido.nota,
        ]
          .filter(Boolean)
          .join('\n\n');
        await sendMessageToFirebase(vendedor, {
          text: texto,
          sender: 'me',
          timestamp: new Date(),
          type: 'text',
        });
      }
    } catch (e) {
      console.error('No se pudo mandar el pedido del catálogo:', e);
    }
  };

  /**
   * Cierra el recorrido del QR: al terminar de entrar, el cliente se encuentra
   * la conversación con quien le mandó el catálogo ya abierta.
   *
   * Se hace aquí y no al registrarse porque el mismo enlace lo puede abrir
   * alguien que ya tiene cuenta: así vale para los dos casos.
   */
  useEffect(() => {
    if (!uidSesion || needsOnboarding) return;

    let cancelado = false;

    (async () => {
      // El navegador es la primera fuente porque no cuesta nada mirarlo. Si no
      // sabe nada —caso típico de quien confirmó el correo desde la app de
      // correo, que abre su propio navegador y llega sin el localStorage de
      // antes— se recurre a la metadata de la cuenta, donde el registro dejó
      // copia justo para esto.
      let vendedor = vendedorPendiente();
      if (!vendedor) {
        const { data } = await supabase.auth.getUser();
        vendedor = (data?.user?.user_metadata?.vendedor as string) || null;
      }
      if (cancelado || !vendedor) return;

      // Su propio catálogo: no hay nada que vincular.
      if (vendedor === uidSesion) {
        olvidarVendedorPendiente();
        return;
      }

      // Si llegó con la invitación de un contacto manual, se reclama ANTES de
      // crear el contacto: así la ficha que el vendedor ya tenía —con su
      // nombre, sus mensajes y sus proyectos— pasa a ser la suya, en vez de
      // quedarle al vendedor una manual y otra nueva. Solo con correo: una
      // cuenta anónima la deja pendiente hasta que lo tenga.
      let reclamada = false;
      const { data: sesion } = await supabase.auth.getUser();
      const invitacion = invitacionPendiente()
        || (sesion?.user?.user_metadata?.invitacion as string) || null;
      if (invitacion && sesion?.user?.email && !sesion.user.is_anonymous) {
        try {
          reclamada = (await reclamarInvitacion(invitacion)) !== null;
          // Tanto si sirvió como si no —usada, vencida—, no se vuelve a intentar.
          olvidarInvitacion();
          void supabase.auth.updateUser({ data: { invitacion: null } });
        } catch (e) {
          // Un fallo de red la deja pendiente: se reintenta al volver a entrar.
          console.warn('No se pudo reclamar la invitación del contacto:', e);
        }
      }
      if (cancelado) return;

      try {
        const info = await getPublicInfoById(vendedor);
        const nombre = info?.name || 'Worky';
        const contacto: Contact = {
          id: vendedor,
          clientName: nombre,
          avatar: fotoOIniciales(info?.avatar, nombre),
          phone: '',
          status: UserStatus.Lead,
          // Desde el lado del cliente, quien le vende es un proveedor.
          role: 'supplier',
          projects: [],
          lastMessage: '',
          lastMessageTime: new Date(),
          unreadCount: 0,
        };

        // add_contact_mutual resuelve el conflicto si ya estaban en contacto,
        // así que no hace falta mirar antes si existe.
        await addContact(contacto);
        if (cancelado) return;

        setContacts(prev => prev.some(c => c.id === vendedor) ? prev : [contacto, ...prev]);
        setMessages(prev => ({ ...prev, [vendedor]: prev[vendedor] || [] }));
        setSelectedContactId(vendedor);
        olvidarVendedorPendiente();

        // La copia de la cuenta también se gasta al usarla. A diferencia del
        // localStorage, esta sobrevive a cerrar sesión: sin borrarla, cada vez
        // que el cliente volviera a entrar se le abriría de golpe el chat de
        // aquel vendedor, meses después.
        void supabase.auth.updateUser({ data: { vendedor: null } });

        await enviarPedidoPendiente(vendedor);
        // Con la invitación reclamada, el documento ya está en la conversación:
        // es uno de los mensajes que el vendedor le mandó cuando era manual.
        if (reclamada) olvidarDocumentoPendiente();
        else await colocarDocumentoPendiente(vendedor);
      } catch (e) {
        // Si falla se deja pendiente: lo volverá a intentar la próxima vez que
        // entre, en vez de perder la vinculación en silencio.
        console.warn('No se pudo vincular con quien compartió el catálogo:', e);
      }
    })();

    return () => { cancelado = true; };
  }, [uidSesion, needsOnboarding]);

  // ── Supabase Auth: onAuthStateChange ──
  // This is the single source of truth for authentication state.
  // Supabase persists the session automatically (localStorage).
  useEffect(() => {
    let unsubProfileRef: (() => void) | null = null;
    // onAuthStateChange dispara varias veces para la MISMA sesión
    // (INITIAL_SESSION, SIGNED_IN, TOKEN_REFRESHED, y SIGNED_IN de nuevo al
    // volver a la pestaña). Re-suscribir el canal realtime en cada disparo
    // lo pone en carrera consigo mismo. Solo actuar cuando cambia el usuario.
    let subscribedUserId: string | null = null;

    // Quien llegó con un código de referido lo reclama al tener cuenta
    // permanente (también al guardar su espacio con Google, que no cambia el
    // id). La base dice si vale; con cualquier respuesta se olvida el código
    // para no reintentarlo en cada arranque. Si falla la red, se conserva.
    const reclamarReferidoSiHay = (anonimo: boolean) => {
      const referido = referidoPendiente();
      if (!referido || anonimo) return;
      supabase.rpc('reclamar_referido', { p_codigo: referido }).then(({ error }) => {
        if (!error) olvidarReferido();
      });
    };

    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      // El enlace del correo trae sesión: sin esto entraría directo a la
      // aplicación y la contraseña se quedaría sin cambiar.
      if (_event === 'PASSWORD_RECOVERY') setRecuperandoContrasena(true);

      const user = session?.user;
      if (user) {
        if (subscribedUserId === user.id) {
          // Misma cuenta: no se vuelve a suscribir nada. Pero sí se mira si dejó de
          // ser anónima: al vincular Google el id no cambia, y en la app de Android
          // —donde la página no se recarga al volver— el aviso de «guarda tu espacio»
          // se quedaba puesto con la cuenta ya guardada.
          setEsAnonimo(user.is_anonymous === true);
          // La marca de cliente también: se puede poner en la cuenta con la sesión
          // ya abierta, y llega con el siguiente refresco del token.
          setRolCliente(user.user_metadata?.rol === 'cliente');
          reclamarReferidoSiHay(user.is_anonymous === true);
          return;
        }
        subscribedUserId = user.id;

        // User is signed in
        setIsLoadingProfile(true);
        setCurrentUserId(user.id, user.email || user.phone || (user.user_metadata?.alias as string) || '');
        await initializeUserId();
        setUidSesion(user.id);
        setEsAnonimo(user.is_anonymous === true);
        setLlegoDeUnCatalogo(!!user.user_metadata?.vendedor);
        setRolCliente(user.user_metadata?.rol === 'cliente');

        reclamarReferidoSiHay(user.is_anonymous === true);
        // Las tiendas que ya seguía en este teléfono pasan al servidor, para que
        // puedan avisarle.
        void sincronizarSeguidas().finally(() => {
          // «Ya tengo cuenta» en un catálogo: tras entrar, de vuelta a esa tienda, ya
          // reconocido y siguiéndola. Se espera a que lo seguido suba a la cuenta
          // antes de salir de la página.
          const destino = destinoTrasEntrar();
          if (destino && user.is_anonymous !== true) {
            olvidarDestinoTrasEntrar();
            window.location.replace(`/?catalogo=${encodeURIComponent(destino)}`);
          }
        });

        // El teléfono se engancha aquí y no al abrir la app: el token se cuelga
        // de una cuenta, y sin sesión no hay de quién. En el navegador no hace
        // nada. Si la persona niega el permiso, la app sigue igual, sin avisos.
        void engancharNotificaciones(undefined, abrirChatPorUrl);

        // Try to load profile from Supabase
        unsubProfileRef?.();
        unsubProfileRef = getUserProfile((profile) => {
          if (profile) {
            setUserProfile(profile);
            if (profile.businessLogo) {
              setBusinessLogo(profile.businessLogo);
            }
            setNeedsOnboarding(false);
            setIsAuthenticated(true);
          } else {
            // User exists in Auth but has no profile → needs onboarding
            setNeedsOnboarding(true);
            setIsAuthenticated(true);
          }
          setIsLoadingProfile(false);
        });
      } else {
        // User is signed out
        subscribedUserId = null;
        unsubProfileRef?.();
        unsubProfileRef = null;
        setUidSesion(null);
        setEsAnonimo(false);
        setIsAuthenticated(false);
        setUserProfile(null);
        setNeedsOnboarding(false);
        setIsLoadingProfile(false);
      }
    });

    return () => {
      unsubProfileRef?.();
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Recordar el chat abierto: sin esto, cualquier F5 saca al usuario
  // del chat porque selectedContactId es puramente estado de React.
  useEffect(() => {
    if (selectedContactId) {
      localStorage.setItem('worky_selectedContactId', selectedContactId);
    } else {
      localStorage.removeItem('worky_selectedContactId');
    }
  }, [selectedContactId]);



  // Estado para cuentas de pago
  // Arranca vacío a propósito. Antes venía con dos cuentas de ejemplo que no
  // existían en la base: al intentar editarlas o borrarlas no pasaba nada y
  // volvían a aparecer, que es lo que hacía parecer que no se dejaban tocar.
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccount[]>([]);

  // Cargar datos de Firebase cuando el usuario está autenticado
  useEffect(() => {
    if (!isAuthenticated || needsOnboarding) return;

    // Cargar contactos
    const unsubscribeContacts = listenToContacts((firebaseContacts) => {
      if (firebaseContacts && firebaseContacts.length > 0) {
        // Eliminar proyectos duplicados basados en quoteCode y nombre
        const cleanedContacts = firebaseContacts.map(contact => {
          if (!contact.projects || contact.projects.length === 0) {
            return contact;
          }

          // Primero, eliminar duplicados por quoteCode (para proyectos aprobados)
          const approvedProjects = contact.projects.filter((p: any) => p.metadata?.quoteCode);
          const uniqueByQuoteCode = approvedProjects.reduce((acc: Project[], project: Project) => {
            const quoteCode = (project as any).metadata?.quoteCode;
            if (quoteCode) {
              const exists = acc.some((p: any) => p.metadata?.quoteCode === quoteCode);
              if (!exists) {
                acc.push(project);
              }
            }
            return acc;
          }, []);

          // Mantener proyectos no aprobados (sin quoteCode)
          const nonApprovedProjects = contact.projects.filter((p: any) => !p.metadata?.quoteCode);

          // Combinar y luego eliminar duplicados por nombre (mantener el primero)
          const allProjects = [...uniqueByQuoteCode, ...nonApprovedProjects];
          const uniqueByName = allProjects.filter((project, index, self) =>
            index === self.findIndex(p => p.name === project.name)
          );

          return {
            ...contact,
            projects: uniqueByName
          };
        });

        setContacts(cleanedContacts);

        // Restaurar el chat abierto tras un refresh completo de la página
        // (selectedContactId es estado local, se pierde al recargar).
        // Solo si no hay ya uno seleccionado y el contacto sigue existiendo.
        setSelectedContactId(prev => {
          if (prev) return prev;
          const saved = localStorage.getItem('worky_selectedContactId');
          return saved && cleanedContacts.some(c => c.id === saved) ? saved : prev;
        });
      }
    });

    // Cargar productos
    const unsubscribeProducts = listenToProducts((firebaseProducts) => {
      // Siempre actualizar el estado, incluso si está vacío, para mantener sincronización
      setProducts(firebaseProducts || []);
    });

    // Cargar categorías
    const unsubscribeCategories = listenToCategories((firebaseCategories) => {
      if (firebaseCategories && firebaseCategories.length > 0) {
        setCategories(firebaseCategories);
      }
    });

    // Cargar cuentas de terceros (a quién le pago)
    const unsubscribeThirdParty = listenToThirdPartyAccounts((cuentas) => {
      setSavedAccounts(cuentas as ThirdPartyAccount[]);
      void migrarCuentasDelTelefono(cuentas as ThirdPartyAccount[]);
    });

    // Cargar cuentas de pago
    const unsubscribePaymentAccounts = listenToPaymentAccounts((firebaseAccounts) => {
      // Sin el `length > 0` de antes: borrar la última cuenta tiene que dejar
      // la lista vacía, no revivir la anterior.
      setPaymentAccounts((firebaseAccounts || []) as PaymentAccount[]);
    });

    // Cargar perfil desde Firebase
    const unsubscribeProfile = getUserProfile((profile) => {
      if (profile) {
        setUserProfile(profile);
        if (profile.businessLogo) {
          setBusinessLogo(profile.businessLogo);
        }
      }
    });

    return () => {
      unsubscribeContacts();
      unsubscribeProducts();
      unsubscribeCategories();
      unsubscribePaymentAccounts();
      unsubscribeThirdParty();
      unsubscribeProfile();
    };
  }, [isAuthenticated, needsOnboarding]);

  // Cargar mensajes cuando se selecciona un contacto
  useEffect(() => {
    if (!selectedContactId || !isAuthenticated) return;

    const unsubscribeMessages = listenToMessages(selectedContactId, (firebaseMessages) => {
      if (firebaseMessages) {
        setMessages(prev => {
          const uniqueMessages = firebaseMessages.filter((msg, index, self) =>
            index === self.findIndex((m) => m.id === msg.id)
          );
          return {
            ...prev,
            [selectedContactId]: uniqueMessages
          };
        });

        // Marcar mensajes como entregados cuando se carguen
        markMessagesAsDelivered(selectedContactId);

        // Marcar como leídos si la ventana está enfocada
        if (document.visibilityState === 'visible') {
          markMessagesAsRead(selectedContactId);
        }
      }
    });

    // Escuchar cambios de visibilidad para marcar como leídos cuando el usuario vuelve al chat
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        markMessagesAsRead(selectedContactId);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      unsubscribeMessages();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [selectedContactId, isAuthenticated]);





  // Manejar la finalización del onboarding
  const handleOnboardingComplete = async (userData: UserProfileData) => {
    try {
      // Inicializar userId y registrar usuario en índice
      await initializeUserId();
      const userId = getCurrentUserId();
      // Registrar con email o teléfono si está disponible
      const phoneOrEmail = userData.email || userData.phone || registrationData.email || registrationData.phone;
      if (phoneOrEmail) {
        setCurrentUserId(userId, phoneOrEmail);
      }

      // Guardar perfil en Supabase. ESTO DEBE COMPLETARSE exitosamente.
      // Si falla, la pantalla de onboarding seguirá visible.
      await saveUserProfile(userData);

      // Solo cuando todo está guardado, podemos continuar
      localStorage.setItem('userProfile', JSON.stringify(userData));
      setUserProfile(userData);
      if (userData.businessLogo) {
        setBusinessLogo(userData.businessLogo);
      }
      // Ahora sí permitir salir del onboarding
      setNeedsOnboarding(false);
    } catch (error) {
      // Si algo falla, mantener en onboarding para reintentar
      const errorMsg = error instanceof Error ? error.message : 'Error desconocido';
      console.error('Error completando onboarding:', errorMsg);
      throw new Error(`No se pudo guardar el perfil. Intenta de nuevo. (${errorMsg})`);
    }
  };

  /**
   * Alta exprés para quien llega desde un catálogo.
   *
   * Ese visitante no viene a montar un negocio: viene a escribirle a alguien.
   * Pedirle nombre del negocio, tipo, ciudad y logo antes de dejarle mandar un
   * mensaje es el paso donde se cae. Con lo que ya escribió al registrarse
   * —nombre, correo y celular— hay de sobra para crearle el perfil y llevarle
   * al chat; lo demás lo puede completar después si algún día vende.
   */
  useEffect(() => {
    if (!needsOnboarding || altaExpres) return;

    let cancelado = false;

    (async () => {
      let { email, phone, fullName } = registrationData;

      // La marca del navegador es la vía rápida —no el vendedor pendiente, que
      // se borra al crear el contacto y eso puede pasar antes de llegar aquí—,
      // pero no basta: quien confirma el correo desde su app de correo llega en
      // otro navegador, sin marca, y le salía el formulario largo de negocio,
      // justo lo que este atajo existe para evitarle. La metadata de la cuenta
      // lo delata igual.
      let invitado = llegoInvitado();

      // Si volvió después de confirmar el correo, los datos del registro ya no
      // están en memoria: se recuperan de la metadata que guardó el alta.
      if (!invitado || (!fullName && !email)) {
        const { data } = await supabase.auth.getUser();
        const usuario = data?.user;
        if (!usuario) return;
        // Quien entró solo con alias nunca quiere el formulario de negocio: no
        // tiene negocio, tiene una conversación pendiente.
        invitado = invitado || !!usuario.user_metadata?.vendedor || usuario.is_anonymous === true;
        if (!fullName && usuario.user_metadata?.alias) {
          fullName = usuario.user_metadata.alias as string;
        }
        if (!fullName && !email) {
          email = usuario.email || '';
          fullName = (usuario.user_metadata?.full_name as string) || '';
          phone = (usuario.user_metadata?.phone as string) || '';
        }
      }

      if (cancelado || !invitado || (!fullName && !email)) return;

      setAltaExpres(true);
      handleOnboardingComplete({
        businessName: fullName || email,
        ownerName: fullName || '',
        phone,
        businessType: '',
        businessLogo: '',
        username: '',
        password: '',
        email,
        nit: '',
        address: '',
        city: '',
        country: 'Colombia',
      }).then(() => {
        olvidarLlegadaInvitada();
        olvidarRegistroPedido();
      }).catch(e => {
        // Si no se puede guardar, se le enseña el formulario de siempre en vez
        // de dejarle atascado en una pantalla de espera.
        console.warn('No se pudo dar de alta sin formulario:', e);
        setAltaExpres(false);
      });
    })();

    return () => { cancelado = true; };
  }, [needsOnboarding, altaExpres, registrationData]);

  // Manejar el registro (mostrar onboarding)
  const handleRegister = (email: string, phone: string, fullName: string) => {
    console.log('handleRegister llamado con:', { email, phone, fullName });
    setRegistrationData({ email, phone, fullName });
    setIsAuthenticated(true); // Marcar como autenticado para pasar la primera verificación
    setNeedsOnboarding(true);
    console.log('Estados actualizados: isAuthenticated=true, needsOnboarding=true');
  };

  // Manejar el login — called by LoginScreen after successful signInWithEmailAndPassword
  // At this point Firebase Auth already has the user. onAuthStateChanged will fire and
  // handle profile loading + setIsAuthenticated. We just ensure the flag is set.
  const handleLogin = useCallback(() => {
    // onAuthStateChanged handles everything, but we set authenticated immediately
    // for instant UI feedback (the listener may have a brief delay).
    setIsAuthenticated(true);
  }, []);

  // Manejar cerrar sesión — sign out from Firebase Auth
  /**
   * Si quien usa la app es un cliente y no alguien que vende con Worky.
   *
   * Decide qué herramientas se le ofrecen en el chat: a un cliente, «Recibo» o
   * «Registrar gasto» le sobran igual que le sobraba «Cotizar».
   *
   * No basta con mirar el oficio vacío, que sería lo primero que uno probaría:
   * hay vendedores antiguos sin oficio declarado —los mismos que en la
   * cotización ven todos los capítulos por eso mismo— y les quitaría sus
   * herramientas. Hace falta además la marca de haber llegado por un catálogo.
   *
   * Ante la duda se le trata como vendedor: sobrarle un botón es molesto,
   * faltarle una herramienta que necesita es peor.
   */
  const esCliente = esAnonimo || ((llegoDeUnCatalogo || rolCliente) && !userProfile?.businessType);

  const handleLogout = useCallback(async () => {
    // Primero se suelta el teléfono, con la sesión todavía abierta: después de
    // cerrarla la base ya no deja borrar el token, y el aparato seguiría
    // recibiendo los avisos de esta cuenta.
    await soltarNotificaciones();
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error cerrando sesión:', error);
    }
    // onAuthStateChanged will fire and set isAuthenticated=false
    // Clean up localStorage remnants
    localStorage.removeItem('userProfile');
    localStorage.removeItem('tempCredentials');
    localStorage.removeItem('userRegistrationData');
    setIsAuthenticated(false);
    setUserProfile(null);
    setNeedsOnboarding(false);
    setRegistrationData({ email: '', phone: '', fullName: '' });
  }, []);

  // Manejar guardar perfil editado
  const handleSaveProfile = async (updatedProfile: UserProfileData) => {
    setUserProfile(updatedProfile);
    localStorage.setItem('userProfile', JSON.stringify(updatedProfile));

    // Actualizar logo si cambió
    if (updatedProfile.businessLogo) {
      setBusinessLogo(updatedProfile.businessLogo);
    }

    // Guardar en Firebase
    try {
      await saveUserProfile(updatedProfile);
    } catch (error) {
      console.error('Error guardando perfil en Firebase:', error);
    }

    setShowProfileEditor(false);
  };

  const [showFinancials, setShowFinancials] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [showTiendas, setShowTiendas] = useState(false);
  const [showAvisos, setShowAvisos] = useState(false);
  const [showOpiniones, setShowOpiniones] = useState(false);
  const [showContactos, setShowContactos] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [showMenuPerfil, setShowMenuPerfil] = useState(false);
  const [showGanttChart, setShowGanttChart] = useState(false);
  const [showGroupsManager, setShowGroupsManager] = useState(false);
  const [selectedGanttProjectId, setSelectedGanttProjectId] = useState<string | undefined>(undefined);

  // Groups state
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [groupMessages, setGroupMessages] = useState<Record<string, GroupMessage[]>>({});
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedSubGroupId, setSelectedSubGroupId] = useState<string | null>(null);

  const [chatAction, setChatAction] = useState<'invoice' | 'quote' | 'collection_account' | 'expense' | null>(null);
  const [pendingDocumentAction, setPendingDocumentAction] = useState<'invoice' | 'quote' | 'collection_account' | 'expense' | null>(null);
  const [showClientSelectionModal, setShowClientSelectionModal] = useState(false);
  const [showNewContactModal, setShowNewContactModal] = useState(false);
  const [showUserSearchModal, setShowUserSearchModal] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newContactDocumento, setNewContactDocumento] = useState('');
  const [newContactRole, setNewContactRole] = useState<ContactRole>('client');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [stories, setStories] = useState<Story[]>([]);
  const [savedAccounts, setSavedAccounts] = useState<ThirdPartyAccount[]>([]);

  // Cálculo de mensajes no leídos globales para la barra de navegación
  const hasUnreadMessages = useMemo(() => {
    return contacts.some(c => (c.unreadCount || 0) > 0);
  }, [contacts]);

  // Notificación flotante (Toast) para mensajes recibidos
  const [incomingToast, setIncomingToast] = useState<{ id: string; senderId: string; senderName: string; text: string; avatar?: string } | null>(null);

  // Estado para notificaciones leídas/no leídas de la campana
  const [notificationsRead, setNotificationsRead] = useState(false);

  // Conteo dinámico de notificaciones pendientes (cotizaciones sin responder + facturas/cuentas de cobro pendientes de pago)
  const unreadNotificationsCount = useMemo(() => {
    let count = 0;
    contacts.forEach(contact => {
      const contactMsgs = messages[contact.id] || [];
      contactMsgs.forEach(msg => {
        if (msg.type === 'quote' && (!msg.metadata?.status || msg.metadata?.status === 'pending')) {
          count++;
        }
        if ((msg.type === 'invoice' || msg.type === 'collection_account') && !msg.isPaid) {
          count++;
        }
      });
    });
    return count;
  }, [contacts, messages]);

  // Las cotizaciones hechas en Worky, para adjuntarlas a un contrato. Las aprobadas primero y, dentro
  // de cada grupo, las más nuevas arriba. Solo salen las de los chats que ya están cargados.
  const cotizacionesParaContrato = useMemo(() => {
    const todas: Array<ReturnType<typeof cotizacionDesdeMensaje> & { contactoId: string }> = [];
    contacts.forEach(contact => {
      (messages[contact.id] || []).forEach(msg => {
        const q = cotizacionDesdeMensaje(msg, contact.clientName);
        if (q && q.estado !== 'rechazada') todas.push({ ...q, contactoId: contact.id });
      });
    });
    return todas.reverse().sort((a, b) => Number(b!.estado === 'aceptada') - Number(a!.estado === 'aceptada')) as Array<NonNullable<ReturnType<typeof cotizacionDesdeMensaje>> & { contactoId: string }>;
  }, [contacts, messages]);

  const hasUnreadNotifications = !notificationsRead && unreadNotificationsCount > 0;

  // Función para abrir panel de notificaciones y marcar como leídas
  const handleOpenNotifications = useCallback(() => {
    console.warn('⚠️ [Notificaciones] Marcando notificaciones como leídas en estado de React (Aún no existe una tabla "notifications" física estructurada en Supabase).');
    setShowNotifications(true);
    setSelectedContactId(null);
    setSelectedGroupId(null);
    setShowFinancials(false);
    setShowStatus(false);
    setNotificationsRead(true);
  }, []);

  // Suscripción a Supabase Realtime para notificaciones y actualización en vivo de mensajes no leídos
  useEffect(() => {
    if (!isAuthenticated) return;

    const unsubscribeGlobalRealtime = listenToGlobalIncomingMessages((senderId, incomingMsg) => {
      // 1. Actualización en tiempo real del estado local de mensajes en React
      setMessages(prev => {
        const currentList = prev[senderId] || [];
        if (currentList.some(m => m.id === incomingMsg.id)) return prev;
        return {
          ...prev,
          [senderId]: [...currentList, incomingMsg]
        };
      });

      // 2. Verificar si el chat del remitente actual está ABIERTO/ACTIVO en pantalla
      const isChatActive = selectedContactId === senderId && document.visibilityState === 'visible';

      const isMedia = incomingMsg.type === 'image' || incomingMsg.type === 'file' || !!incomingMsg.mediaUrl;
      const previewText = isMedia ? '📎 Archivo o imagen adjunta' : (incomingMsg.text || 'Nuevo mensaje');

      // Resetear estado de notificaciones leídas si el mensaje entrante es una cotización o factura
      if (['quote', 'invoice', 'collection_account'].includes(incomingMsg.type)) {
        setNotificationsRead(false);
      }

      // 3. Actualizar la lista de contactos: incrementar unreadCount si NO está activo, y actualizar último mensaje
      setContacts(prev => prev.map(c => {
        if (c.id !== senderId) return c;
        return {
          ...c,
          unreadCount: isChatActive ? 0 : (c.unreadCount || 0) + 1,
          lastMessage: previewText,
          lastMessageTime: incomingMsg.timestamp || new Date(),
        };
      }));

      // 4. Si el chat NO está activo, mostrar Toast flotante y notificación nativa
      if (!isChatActive) {
        const contact = contacts.find(c => c.id === senderId);
        const senderName = contact ? contact.clientName : 'Contacto';
        const avatar = contact ? contact.avatar : undefined;

        const toastId = Math.random().toString();
        setIncomingToast({ id: toastId, senderId, senderName, text: previewText, avatar });

        setTimeout(() => {
          setIncomingToast(curr => (curr?.id === toastId ? null : curr));
        }, 5000);

        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification('Nuevo mensaje recibido', {
              body: `${senderName}: ${previewText}`,
              icon: avatar || '/worky-logo 2.png',
              tag: senderId,
            });
          } catch (err) {
            console.warn('Error en notificación nativa:', err);
          }
        }
      }
    });

    // 5. Limpieza (Cleanup) de la suscripción al desmontar
    return () => {
      unsubscribeGlobalRealtime();
    };
  }, [isAuthenticated, contacts, selectedContactId]);

  // Sincronizar proyectos de Supabase (Doble Vía) cuando se selecciona un contacto, al recibir mensajes o por evento Realtime
  useEffect(() => {
    if (!selectedContactId || !isAuthenticated) return;

    const syncProjects = async () => {
      try {
        // La base manda. Antes, además de los proyectos guardados, se inventaban
        // aquí unos «locales» a partir de las cotizaciones aceptadas del chat, y
        // eso hacía daño de dos formas: parecían proyectos pero no existían —al
        // recargar desaparecían, y no se les podía colgar una cuenta de cobro ni
        // un gasto—, y encima saboteaban el guardado de verdad, porque al
        // aprobar una cotización el inventado ya estaba en memoria y la
        // comprobación de «¿ya existe uno con este código?» daba que sí y se
        // saltaba el saveProject. Comprobado en la base: cero filas con
        // quote_code pese a haber cotizaciones aprobadas.
        const fetchedProjects = await fetchProjectsForContact(selectedContactId);

        setContacts(prev => prev.map(c => (
          c.id === selectedContactId ? { ...c, projects: fetchedProjects } : c
        )));
      } catch (err) {
        console.error('Error sincronizando proyectos:', err);
      }
    };

    void syncProjects();

    const unsubscribeProjects = listenToProjects(() => {
      void syncProjects();
    });

    return () => {
      unsubscribeProjects();
    };
  }, [selectedContactId, isAuthenticated, messages[selectedContactId]]);

  // Cargar datos persistentes de localStorage al montar
  useEffect(() => {
    const storedGroups = localStorage.getItem('worky_chat_groups');
    if (storedGroups) {
      try {
        setGroups(JSON.parse(storedGroups));
      } catch (err) {
        console.error('Error parsing chat groups from localStorage:', err);
      }
    }

    const storedGroupMsg = localStorage.getItem('worky_group_messages');
    if (storedGroupMsg) {
      try {
        const parsed = JSON.parse(storedGroupMsg);
        const formatted = Object.keys(parsed).reduce((acc, gId) => {
          acc[gId] = parsed[gId].map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          }));
          return acc;
        }, {} as Record<string, GroupMessage[]>);
        setGroupMessages(formatted);
      } catch (err) {
        console.error('Error parsing group messages from localStorage:', err);
      }
    }

    const storedStories = localStorage.getItem('worky_user_stories');
    if (storedStories) {
      try {
        const parsed = JSON.parse(storedStories);
        const formatted = parsed.map((story: any) => ({
          ...story,
          timestamp: new Date(story.timestamp),
          expiresAt: new Date(story.expiresAt)
        }));
        setStories(formatted);
      } catch (err) {
        console.error('Error parsing stories from localStorage:', err);
      }
    }
  }, []);

  // Guardar datos en localStorage ante cualquier cambio
  useEffect(() => {
    localStorage.setItem('worky_chat_groups', JSON.stringify(groups));
  }, [groups]);

  useEffect(() => {
    localStorage.setItem('worky_group_messages', JSON.stringify(groupMessages));
  }, [groupMessages]);

  useEffect(() => {
    localStorage.setItem('worky_user_stories', JSON.stringify(stories));
  }, [stories]);
  const [startCamera, setStartCamera] = useState(false);
  const [showCatalogManager, setShowCatalogManager] = useState(false);
  const [showCatalogShare, setShowCatalogShare] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newProductName, setNewProductName] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductStock, setNewProductStock] = useState('');
  const [newProductDescription, setNewProductDescription] = useState('');
  const [newProductImage, setNewProductImage] = useState('');
  const [newProductImages, setNewProductImages] = useState<string[]>([]);
  const [newProductCategory, setNewProductCategory] = useState('');
  const [newProductVideo, setNewProductVideo] = useState('');
  const [showPlanes, setShowPlanes] = useState(false);
  /** Cuántas fotos se están reduciendo ahora mismo, para no parecer colgado. */
  const [fotosProcesando, setFotosProcesando] = useState(0);
  /** Guardando el producto: subir las fotos tarda, y el botón debe decirlo. */
  const [guardandoProducto, setGuardandoProducto] = useState(false);
  const [aligerando, setAligerando] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('fa-box');
  const [newCategoryCoverImage, setNewCategoryCoverImage] = useState<string>('');
  /** De qué carpeta principal cuelga la que se está creando o editando. Vacío = es principal. */
  const [newCategoryParent, setNewCategoryParent] = useState('');
  /** Carpeta que se está editando. Sin esto, guardar siempre creaba una nueva. */
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);
  const [catalogView, setCatalogView] = useState<'folders' | 'products'>('folders');
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [viewingImageIndex, setViewingImageIndex] = useState<number>(0);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [showDocuments, setShowDocuments] = useState(false);
  const [documents, setDocuments] = useState<Array<{ id: string, name: string, type: string, file: string, uploadDate: Date, description?: string }>>([]);
  const [editingDocument, setEditingDocument] = useState<{ id: string, name: string, type: string, file: string, uploadDate: Date, description?: string } | null>(null);
  const [documentDescription, setDocumentDescription] = useState('');
  const [businessLogo, setBusinessLogo] = useState<string>('');
  const [digitalSignature, setDigitalSignature] = useState<string>('');
  const [showSignaturePad, setShowSignaturePad] = useState(false);

  // Documentos, logo y firma viven en el teléfono, y un teléfono lo usan varias
  // cuentas. Con una clave única, lo que una guardaba lo heredaba la siguiente
  // que entrara —el logo de un perfil aparecía en todos—. Cada cuenta tiene sus
  // propias claves.
  const claveLocal = (base: string, uid: string) => `${base}:${uid}`;
  const CLAVES_LOCALES = ['worky_saved_documents', 'worky_business_logo', 'worky_digital_signature'] as const;
  /** Cuenta de la que ya se cargó lo local; hasta entonces no se escribe nada. */
  const [localCargadoDe, setLocalCargadoDe] = useState<string | null>(null);

  useEffect(() => {
    if (!uidSesion) {
      setDocuments([]);
      setBusinessLogo('');
      setDigitalSignature('');
      setLocalCargadoDe(null);
      return;
    }

    // Lo guardado antes de separar por cuenta pasa a la primera que entre y la
    // clave vieja se borra: así no vuelve a heredarlo nadie más.
    for (const base of CLAVES_LOCALES) {
      const vieja = localStorage.getItem(base);
      if (vieja === null) continue;
      if (localStorage.getItem(claveLocal(base, uidSesion)) === null) {
        localStorage.setItem(claveLocal(base, uidSesion), vieja);
      }
      localStorage.removeItem(base);
    }

    let docs: any[] = [];
    try {
      docs = JSON.parse(localStorage.getItem(claveLocal('worky_saved_documents', uidSesion)) || '[]');
    } catch (err) {
      console.error('Error parsing documents from localStorage:', err);
    }
    setDocuments(docs.map((doc: any) => ({ ...doc, uploadDate: new Date(doc.uploadDate) })));
    setBusinessLogo(localStorage.getItem(claveLocal('worky_business_logo', uidSesion)) || '');
    setDigitalSignature(localStorage.getItem(claveLocal('worky_digital_signature', uidSesion)) || '');
    setLocalCargadoDe(uidSesion);
  }, [uidSesion]);

  useEffect(() => {
    if (!uidSesion || localCargadoDe !== uidSesion) return;
    localStorage.setItem(claveLocal('worky_saved_documents', uidSesion), JSON.stringify(documents));
  }, [documents, uidSesion, localCargadoDe]);

  useEffect(() => {
    if (!uidSesion || localCargadoDe !== uidSesion) return;
    const clave = claveLocal('worky_business_logo', uidSesion);
    if (businessLogo) {
      localStorage.setItem(clave, businessLogo);
    } else {
      localStorage.removeItem(clave);
    }
  }, [businessLogo, uidSesion, localCargadoDe]);

  useEffect(() => {
    if (!uidSesion || localCargadoDe !== uidSesion) return;
    const clave = claveLocal('worky_digital_signature', uidSesion);
    if (digitalSignature) {
      localStorage.setItem(clave, digitalSignature);
    } else {
      localStorage.removeItem(clave);
    }
  }, [digitalSignature, uidSesion, localCargadoDe]);

  // Solicitar permisos de notificación nativa.
  //
  // Solo donde sirve: en el navegador de escritorio, que enseña el aviso mientras
  // la página está abierta. En el celular no entrega nada —iPhone no tiene
  // `Notification` fuera de una web instalada, y Chrome de Android lanza un error—,
  // y pedirlo hacía creer que llegarían avisos con la página cerrada. La app de
  // Android usa FCM y no pasa por aquí. Ver utils/notificaciones.ts.
  const requestNotificationPermission = useCallback(async () => {
    const plataforma = detectarPlataforma(navigator.userAgent, navigator.maxTouchPoints);
    if (!convienePedirPermiso(plataforma, Capacitor.isNativePlatform(), typeof window !== 'undefined' && 'Notification' in window)) return;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          const permission = await Notification.requestPermission();
          console.log('Permiso de notificaciones obtenido:', permission);
        } catch (err) {
          console.error('Error solicitando permisos de notificación:', err);
        }
      }
    }
  }, []);

  // Solicitar permisos al hacer login o cargar la app autenticado
  useEffect(() => {
    if (isAuthenticated) {
      void requestNotificationPermission();
    }
  }, [isAuthenticated, requestNotificationPermission]);

  // Manejar notificaciones flotantes (Toasts)
  const showToast = useCallback((text: string, senderName: string, senderId: string, avatar?: string) => {
    const toastId = Math.random().toString();
    setActiveToast({ id: toastId, senderId, senderName, text, avatar });
    
    // Auto-ocultar después de 5 segundos
    setTimeout(() => {
      setActiveToast((current) => {
        if (current && current.id === toastId) {
          return null;
        }
        return current;
      });
    }, 5000);
  }, []);

  // Escuchar el evento de nuevo mensaje para disparar el Toast
  useEffect(() => {
    const handleNewMessage = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { text, senderId } = customEvent.detail;

      // Si el chat con el remitente está abierto y la ventana está visible, no mostrar Toast
      if (selectedContactId === senderId && document.visibilityState === 'visible') {
        return;
      }

      // Buscar el nombre y avatar del contacto
      const contact = contacts.find((c) => c.id === senderId);
      const senderName = contact ? contact.clientName : 'Usuario';
      const avatar = contact ? contact.avatar : undefined;

      showToast(text, senderName, senderId, avatar);
    };

    window.addEventListener('worky-new-message', handleNewMessage);
    return () => {
      window.removeEventListener('worky-new-message', handleNewMessage);
    };
  }, [selectedContactId, contacts, showToast]);

  const handleSendMessage = async (text: string, type: 'text' | 'image' | 'file' | 'invoice' | 'product' | 'receipt' | 'quote' | 'collection_account' | 'payment_info' | 'expense_receipt' = 'text', metadata?: any, mediaUrl?: string, mediaType?: string) => {
    if (!selectedContactId) return;

    const messageData: Omit<Message, 'id'> = {
      text,
      sender: 'me',
      timestamp: new Date(),
      type,
      metadata,
      mediaUrl,
      mediaType
    };

    try {
      // Enviar a Firebase
      await sendMessageToFirebase(selectedContactId, messageData);

      // Actualizar último mensaje según el tipo
      let lastMessageText = text;
      if (type === 'file' && metadata?.fileName) {
        lastMessageText = `📎 ${metadata.fileName}`;
      } else if (type === 'image') {
        lastMessageText = '📷 Imagen';
      } else if (!['text', 'image', 'file'].includes(type)) {
        lastMessageText = '📎 Documento adjunto';
      }

      setContacts(prev => prev.map(c => c.id === selectedContactId ? { ...c, lastMessage: lastMessageText, lastMessageTime: new Date() } : c));
    } catch (error) {
      // Antes se añadía a la pantalla como si se hubiera enviado. El mensaje
      // aguantaba hasta que recargabas y entonces desaparecía, porque nunca
      // llegó a guardarse: es lo que pasa con los contactos creados a mano,
      // que no existen como usuarios y la base rechaza la fila.
      console.error('Error enviando mensaje:', error);
      const esDocumento = type !== 'text' && type !== 'image' && type !== 'file';
      alert(
        `${esDocumento ? 'El documento' : 'El mensaje'} no se pudo enviar y no se ha guardado.

` +
        `${describeError(error)}

` +
        'Si es un contacto que creaste a mano, todavía no puede recibir mensajes por el chat: ' +
        'compártelo por WhatsApp desde el propio documento.'
      );
    }
  };

  /**
   * Convierte en permanente la cuenta de quien entró solo con un alias.
   *
   * Hasta ahora la cinta de «Completa el registro» llevaba al editor de perfil,
   * que guarda el correo en `user_profiles` y nada más: la cuenta seguía siendo
   * anónima, la cinta no se iba, y quien la rellenaba se quedaba pensando que
   * ya estaba registrado cuando su conversación seguía sin poder recuperarse.
   * Lo que la vuelve permanente es esto, `updateUser` sobre la cuenta de
   * autenticación.
   */
  const completarRegistro = async (email: string, password: string, celular: string) => {
    const correo = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.updateUser({ email: correo, password });
    if (error) throw error;

    /*
     * Se comprueba que la cuenta dejó de ser anónima de verdad, y no se da por
     * hecho porque no hubo error.
     *
     * `updateUser` devuelve éxito aunque el correo quede pendiente de confirmar:
     * en ese caso viaja en `new_email` y la cuenta sigue siendo anónima. Sin
     * mirarlo, la cinta desaparecía igual y la persona se quedaba creyendo que
     * ya estaba registrada mientras su conversación seguía sin poder
     * recuperarse. Y no se corrige solo: al convertirse, el id de usuario no
     * cambia, así que el vigilante de sesión sale antes de volver a mirarlo.
     */
    const u = data?.user;
    if (!u || u.is_anonymous === true || !u.email) {
      if (u?.new_email) {
        throw new Error(
          `Te mandamos un correo a ${u.new_email}. Ábrelo y confirma para terminar el registro.`,
        );
      }
      throw new Error('La cuenta no quedó registrada. Vuelve a intentarlo en un momento.');
    }

    setEsAnonimo(false);
    if (userProfile) {
      // El celular va al perfil, que es de donde lo lee la ficha del contacto
      // por `datos_de_contacto`. Sin él, quien vende tiene un nombre y nada más.
      await saveUserProfile({ ...userProfile, email: correo, phone: celular || userProfile.phone });
    }
  };

  // Al volver de Google —en la web la página arranca de cero—: al chat donde
  // estaba, y si falló se le cuenta. Se espera a tener contactos: antes no hay
  // chat que abrir.
  useEffect(() => {
    if (!isAuthenticated) return;
    // El error se cuenta ya, haya o no chat al que volver: quien tocó Google desde
    // el Inicio también merece saber por qué no pasó nada.
    const error = tomarErrorDeRetorno();
    if (error) setErrorGuardarEspacio(mensajeDeErrorDeGoogle(error));
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || contacts.length === 0) return;
    const volver = tomarChatParaVolver();
    if (volver && contacts.some(c => c.id === volver)) {
      setSelectedContactId(volver);
      setSelectedGroupId(null);
      setShowFinancials(false);
      setMobileTab('chats');
    }
  }, [isAuthenticated, contacts.length > 0]);

  /**
   * Guarda el espacio de quien entró sin cuenta vinculándole Google.
   *
   * `linkIdentity` le añade Google a la cuenta anónima actual: el id de usuario no
   * cambia, así que sus mensajes y sus tiendas siguen siendo suyos. Es lo que la
   * distingue de «Entrar con Google», que abre una cuenta nueva.
   *
   * Pide que «Allow manual linking» esté activo en Supabase (Authentication →
   * Sign In / Providers); apagado, devuelve `manual_linking_disabled`.
   *
   * Devuelve true si la página se va a Google —en la web— y false si se abrió un
   * navegador aparte, que es lo que pasa en la app de Android. La vuelta la
   * recibe `manejarCallbackGoogle`, la misma del login: en la web la propia página
   * lee la sesión al regresar.
   */
  const guardarEspacioConGoogle = async (): Promise<boolean> => {
    const esNativo = Capacitor.isNativePlatform();
    const { protocol, origin } = window.location;
    const destino = esNativo
      ? 'worky://auth-callback'
      : (protocol === 'http:' || protocol === 'https:') ? origin : WORKY_APP_URL;

    // En la web la página entera se va a Google y vuelve de cero en el Inicio:
    // se anota el chat para volver a él. Ver utils/retornoDeGoogle.ts.
    recordarChatParaVolver(selectedContactId);

    const { data, error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: { redirectTo: destino, skipBrowserRedirect: esNativo },
    });
    if (error) throw error;

    if (esNativo && data?.url) {
      await Browser.open({ url: data.url, presentationStyle: 'popover' });
      return false;
    }
    return true;
  };

  const handleUpdateMessageMetadata = async (messageId: string, updatedMessage: any) => {
    if (!selectedContactId) return;

    // 1. Update the message itself
    setMessages(prev => {
      const chatMessages = prev[selectedContactId] || [];
      return {
        ...prev,
        [selectedContactId]: chatMessages.map(msg =>
          msg.id === messageId ? { ...msg, ...updatedMessage } : msg
        )
      };
    });

    // Save to Supabase
    try {
      await updateMessage(messageId, updatedMessage);
    } catch (error) {
      console.error('Error actualizando mensaje en Supabase:', error);
    }

    // 2. Business Logic: If Quote Approved -> Create New Project
    if (updatedMessage.metadata?.status === 'accepted') {
      // Find the message to get total and details
      const currentMessages = messages[selectedContactId] || [];
      const targetMessage = currentMessages.find(m => m.id === messageId);

      if (targetMessage && targetMessage.metadata) {
        const quoteCode = targetMessage.metadata.number;

        // Check if project already exists for this quote code to avoid duplicates
        const existingContact = contacts.find(c => c.id === selectedContactId);
        const projectExists = existingContact?.projects.some(p =>
          (p as any).metadata?.quoteCode === quoteCode
        );

        if (projectExists) {
          console.log('Proyecto ya existe para esta cotización:', quoteCode);
          return; // Don't create duplicate project
        }

        // El nombre sale del «Producto o servicio» de la cotización, y lleva el
        // código detrás: con dos cocinas cotizadas al mismo cliente saldrían dos
        // proyectos llamados igual, y hay que poder distinguirlos para colgarles
        // sus cuentas de cobro y sus gastos.
        const servicio = targetMessage.metadata.items?.[0]?.description?.trim()
          || targetMessage.metadata.sections?.[0]?.name?.trim();
        const projectName = servicio ? `${servicio} (${quoteCode})` : `Proyecto ${quoteCode}`;

        const newProject: Project = {
          id: newId(),
          name: projectName,
          value: targetMessage.metadata.total,
          stage: ProjectStage.InProgress,
          expenses: [],
          startDate: new Date(),
          metadata: { quoteCode: quoteCode }
        };

        // Se guarda ANTES de pintarlo y de anunciarlo.
        //
        // Antes se hacía al revés: el proyecto se metía en el estado, se le
        // mandaba al cliente «Se ha creado el proyecto», y el guardado iba
        // después dentro de un try/catch que solo escribía en la consola. Si
        // fallaba —y fallaba siempre con un cliente de verdad, porque el
        // contact_id no era el que espera la clave foránea— el proyecto se veía
        // en pantalla hasta recargar y no existía en ninguna parte. El cliente
        // recibía el aviso igual.
        try {
          const currentUserId = getCurrentUserId();
          const contractorId = targetMessage.sender === 'me' ? currentUserId : selectedContactId;
          const clientId = targetMessage.sender === 'me' ? selectedContactId : currentUserId;
          await saveProject(selectedContactId, newProject, contractorId, clientId);
        } catch (error) {
          console.error('Error guardando proyecto en Supabase:', error);
          alert(
            'La cotización quedó aprobada, pero no se pudo crear el proyecto.\n\n' +
            describeError(error) +
            '\n\nPuedes crearlo a mano desde la ficha del contacto.',
          );
          return;
        }

        setContacts(prev => prev.map(c =>
          c.id === selectedContactId
            ? { ...c, projects: [newProject, ...c.projects] } // Add to top
            : c
        ));

        setTimeout(() => {
          handleSendMessage(`✅ Cotización Aprobada. Se ha creado el proyecto: "${newProject.name}"`, 'text', { isSystem: true });
        }, 500);
      }
    }

    // 3. Business Logic: If Payment Confirmed -> Send confirmation message to the chat
    if (updatedMessage.metadata?.paymentConfirmed === true && !updatedMessage.metadata?.confirmationSent) {
      const currentMessages = messages[selectedContactId] || [];
      const targetMessage = currentMessages.find(m => m.id === messageId);

      // Verify that it wasn't already confirmed in the current local state
      if (targetMessage && targetMessage.metadata && !targetMessage.metadata.paymentConfirmed) {
        const docType = updatedMessage.type === 'invoice' ? 'Factura' : 
                        updatedMessage.type === 'collection_account' ? 'Cuenta de Cobro' : 'Recibo';
        const docNum = updatedMessage.metadata.number || '';
        const docValue = updatedMessage.metadata.amount || updatedMessage.metadata.total || 0;
        const formattedVal = docValue ? ` por ${formatCurrency(docValue)}` : '';
        const text = `✅ Pago confirmado por el contratista para la ${docType} ${docNum}${formattedVal}.`;

        updatedMessage.metadata.confirmationSent = true;
        try {
          await updateMessage(messageId, { metadata: updatedMessage.metadata });
        } catch (err) {
          console.error('Error updating confirmationSent metadata:', err);
        }

        setTimeout(() => {
          handleSendMessage(text, 'text');
        }, 500);
      }
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      await deleteMessage(messageId);
      if (selectedContactId) {
        setMessages(prev => ({
          ...prev,
          [selectedContactId]: (prev[selectedContactId] || []).filter(m => m.id !== messageId)
        }));
      }
    } catch (error: any) {
      console.error('Error al eliminar el mensaje:', error);
      alert('No se pudo eliminar el mensaje: ' + (error.message || 'Error al conectar con Supabase.'));
    }
  };

  const handleUpdateStage = async (stage: ProjectStage, projectId: string) => {
    if (selectedContactId) {
      try {
        await updateProject(selectedContactId, projectId, { stage });
        setContacts(prev => prev.map(c => {
          if (c.id === selectedContactId) {
            return {
              ...c,
              projects: c.projects.map(p => p.id === projectId ? { ...p, stage } : p)
            };
          }
          return c;
        }));
      } catch (error) {
        console.error('Error actualizando etapa del proyecto:', error);
        // Fallback: actualizar estado local
        setContacts(prev => prev.map(c => {
          if (c.id === selectedContactId) {
            return {
              ...c,
              projects: c.projects.map(p => p.id === projectId ? { ...p, stage } : p)
            };
          }
          return c;
        }));
      }
    }
  };

  /**
   * Proyecto añadido a mano, para el cliente que ya tenía obra en marcha antes
   * de que hubiera una cotización que aceptar. Nace sin `quoteCode`: es lo que
   * lo distingue de los que salen de una cotización.
   */
  const handleAddProject = async (name: string) => {
    if (!selectedContactId) return;

    const proyecto: Project = {
      id: newId(),
      name,
      value: 0,
      stage: ProjectStage.InProgress,
      expenses: [],
      startDate: new Date(),
    };

    try {
      const currentUserId = getCurrentUserId();
      await saveProject(selectedContactId, proyecto, currentUserId, selectedContactId);
      setContacts(prev => prev.map(c => (
        c.id === selectedContactId ? { ...c, projects: [proyecto, ...c.projects] } : c
      )));
    } catch (error) {
      console.error('No se pudo crear el proyecto:', error);
      alert('No se pudo crear el proyecto. Inténtalo de nuevo.');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!selectedContactId) return;

    try {
      await deleteProject(projectId);
      setContacts(prev => prev.map(c => (
        c.id === selectedContactId ? { ...c, projects: c.projects.filter(p => p.id !== projectId) } : c
      )));
    } catch (error) {
      // No se quita de la pantalla si no se pudo borrar: un proyecto que
      // desaparece y reaparece al recargar es peor que un aviso.
      console.error('No se pudo borrar el proyecto:', error);
      alert('No se pudo borrar el proyecto.');
    }
  };

  const handleUpdateProjectInfo = async (value: number, name: string, projectId: string) => {
    if (selectedContactId) {
      try {
        await updateProject(selectedContactId, projectId, { value, name });
        setContacts(prev => prev.map(c => {
          if (c.id === selectedContactId) {
            return {
              ...c,
              projects: c.projects.map(p => p.id === projectId ? { ...p, value: value, name: name } : p)
            };
          }
          return c;
        }));
      } catch (error) {
        console.error('Error actualizando proyecto:', error);
        // Fallback: actualizar estado local
        setContacts(prev => prev.map(c => {
          if (c.id === selectedContactId) {
            return {
              ...c,
              projects: c.projects.map(p => p.id === projectId ? { ...p, value: value, name: name } : p)
            };
          }
          return c;
        }));
      }
    }
  };

  // Función para actualizar un proyecto completo (usado por el Gantt)
  const handleUpdateProjectWithPhases = async (contactId: string, updatedProject: Project) => {
    try {
      await updateProject(contactId, updatedProject.id, updatedProject);
      setContacts(prev => prev.map(c => {
        if (c.id === contactId) {
          return {
            ...c,
            projects: c.projects.map(p => p.id === updatedProject.id ? updatedProject : p)
          };
        }
        return c;
      }));
    } catch (error) {
      console.error('Error actualizando proyecto con fases:', error);
      // Fallback: actualizar estado local
      setContacts(prev => prev.map(c => {
        if (c.id === contactId) {
          return {
            ...c,
            projects: c.projects.map(p => p.id === updatedProject.id ? updatedProject : p)
          };
        }
        return c;
      }));
    }
  };

  const handleAddExpense = async (amount: number, description: string, targetProjectId?: string) => {
    if (!selectedContactId) return;

    const newExpense: Expense = { id: newId(), amount, description, date: new Date(), category: 'other', projectId: targetProjectId };

    try {
      // Determinar el projectId final
      const finalProjectId = targetProjectId || (contacts.find(c => c.id === selectedContactId)?.projects[0]?.id);

      if (finalProjectId) {
        await addExpenseToProject(selectedContactId, finalProjectId, { ...newExpense, projectId: finalProjectId });
      }

      // Actualizar estado local
      setContacts(prev => prev.map(c => {
        // If targetProjectId is provided, find the contact who has this project and add expense there
        if (targetProjectId) {
          const projectExists = c.projects.find(p => p.id === targetProjectId);
          if (projectExists) {
            return {
              ...c,
              projects: c.projects.map(p => p.id === targetProjectId ? { ...p, expenses: [...p.expenses, newExpense] } : p)
            };
          }
        }
        // If NO targetProjectId, default to selected contact (only if it's the one being iterated and has projects)
        else if (c.id === selectedContactId) {
          if (c.projects.length > 0) {
            // Add to first project by default
            return {
              ...c,
              projects: c.projects.map((p, idx) => idx === 0 ? { ...p, expenses: [...p.expenses, { ...newExpense, projectId: p.id }] } : p)
            };
          }
        }
        return c;
      }));
    } catch (error) {
      console.error('Error agregando gasto:', error);
      // Fallback: actualizar solo estado local
      setContacts(prev => prev.map(c => {
        if (targetProjectId) {
          const projectExists = c.projects.find(p => p.id === targetProjectId);
          if (projectExists) {
            return {
              ...c,
              projects: c.projects.map(p => p.id === targetProjectId ? { ...p, expenses: [...p.expenses, newExpense] } : p)
            };
          }
        } else if (c.id === selectedContactId) {
          if (c.projects.length > 0) {
            return {
              ...c,
              projects: c.projects.map((p, idx) => idx === 0 ? { ...p, expenses: [...p.expenses, { ...newExpense, projectId: p.id }] } : p)
            };
          }
        }
        return c;
      }));
    }

    // Ya no creamos mensaje aquí, se crea el recibo en ChatWindow.handleSaveExpense
  };

  const handleAddStory = (content: string, type: 'text' | 'image', durationHours: number, color?: string) => setStories(prev => [{ id: Date.now().toString(), contactId: 'me', content, type, timestamp: new Date(), expiresAt: new Date(Date.now() + (durationHours * 3600000)), color }, ...prev]);
  const handleSendWalletDetails = (account: PaymentAccount) => selectedContactId && handleSendMessage(`💳 *Datos de Pago:*\n${account.bankName} - ${account.accountNumber}`, 'text');
  const handleSavePaymentAccount = async (account: PaymentAccount) => {
    try {
      await savePaymentAccount(account);
    } catch (err) {
      console.error('Error guardando cuenta de pago:', err);
    }
  };

  const handleDeletePaymentAccount = async (accountId: string) => {
    try {
      await deletePaymentAccount(accountId);
    } catch (err) {
      console.error('Error eliminando cuenta de pago:', err);
    }
  };

  const handleSaveThirdPartyAccount = async (account: ThirdPartyAccount) => {
    // Se pinta de una vez y luego se guarda: la suscripción traerá la versión
    // de la base y dejará todo igual. Si falla, se revierte y se avisa.
    const anterior = savedAccounts;
    setSavedAccounts(prev => prev.some(a => a.id === account.id)
      ? prev.map(a => (a.id === account.id ? account : a))
      : [...prev, account]);
    try {
      await saveThirdPartyAccount(account);
    } catch (err) {
      console.error('Error guardando cuenta de tercero:', err);
      setSavedAccounts(anterior);
      alert('No se pudo guardar la cuenta. Revisa tu conexión e inténtalo otra vez.');
    }
  };

  const handleDeleteThirdPartyAccount = async (accountId: string) => {
    const anterior = savedAccounts;
    setSavedAccounts(prev => prev.filter(acc => acc.id !== accountId));
    try {
      await deleteThirdPartyAccount(accountId);
    } catch (err) {
      console.error('Error eliminando cuenta de tercero:', err);
      setSavedAccounts(anterior);
      alert('No se pudo eliminar la cuenta. Inténtalo otra vez.');
    }
  };

  const handleUploadContractPdf = async (pdfBlob: Blob, filename: string): Promise<string> => {
    try {
      const file = new File([pdfBlob], filename, { type: 'application/pdf' });
      // Dentro de la carpeta del usuario: desde el 22/09/2026 el almacenamiento no
      // deja escribir en ningún otro sitio, y `contracts/…` dejó de funcionar.
      const filePath = rutaDelContrato(getCurrentUserId(), filename);
      
      const { data, error } = await supabase.storage
        .from('chat_media')
        .upload(filePath, file);
        
      if (error) throw error;
      
      const { data: { publicUrl } } = supabase.storage
        .from('chat_media')
        .getPublicUrl(filePath);
        
      return publicUrl;
    } catch (err) {
      console.error('Error uploading contract PDF:', err);
      throw err;
    }
  };

  const handleShareContractPdf = async (contactId: string, pdfBlob: Blob, filename: string) => {
    try {
      // 1. Subir PDF a Supabase Storage
      const publicUrl = await handleUploadContractPdf(pdfBlob, filename);
      
      // 2. Enviar mensaje de tipo 'file'
      const messageData = {
        text: filename,
        sender: 'me',
        timestamp: new Date(),
        type: 'file' as const,
        mediaUrl: publicUrl,
        mediaType: 'application/pdf'
      };
      
      await sendMessageToFirebase(contactId, messageData);
      
      // Actualizar último mensaje localmente para el contacto
      setContacts(prev => prev.map(c => c.id === contactId ? { ...c, lastMessage: `📎 ${filename}`, lastMessageTime: new Date() } : c));
      
      // Actualizar el historial de mensajes local si ya está en memoria
      setMessages(prev => {
        if (prev[contactId]) {
          return {
            ...prev,
            [contactId]: [...prev[contactId], { id: Date.now().toString(), ...messageData }]
          };
        }
        return prev;
      });
    } catch (err) {
      console.error('Error sharing contract PDF:', err);
      throw err;
    }
  };

  // Group handlers
  const handleCreateGroup = (group: ChatGroup) => {
    setGroups(prev => [...prev, group]);
    setGroupMessages(prev => ({ ...prev, [group.id]: [] }));
  };

  const handleUpdateGroup = (updatedGroup: ChatGroup) => {
    setGroups(prev => prev.map(g => g.id === updatedGroup.id ? updatedGroup : g));
  };

  const handleDeleteGroup = (groupId: string) => {
    setGroups(prev => prev.filter(g => g.id !== groupId));
    setGroupMessages(prev => {
      const newMessages = { ...prev };
      delete newMessages[groupId];
      return newMessages;
    });
    if (selectedGroupId === groupId) {
      setSelectedGroupId(null);
      setSelectedSubGroupId(null);
    }
  };

  const handleSelectGroup = (groupId: string, subGroupId?: string) => {
    setSelectedGroupId(groupId);
    setSelectedSubGroupId(subGroupId || null);
    setSelectedContactId(null); // Deselect contact when selecting group
    setMobileTab('chats');
  };

  const handleSendGroupMessage = (message: Omit<GroupMessage, 'id' | 'timestamp'>) => {
    const newMessage: GroupMessage = {
      ...message,
      id: `gmsg-${Date.now()}`,
      timestamp: new Date(),
    };

    setGroupMessages(prev => ({
      ...prev,
      [message.groupId]: [...(prev[message.groupId] || []), newMessage]
    }));

    // Update last message in group
    setGroups(prev => prev.map(g =>
      g.id === message.groupId
        ? { ...g, lastMessage: { text: message.text, senderId: message.senderId, timestamp: newMessage.timestamp } }
        : g
    ));
  };

  /** Precio para mostrar. Sin precio no se enseña "$ 0", que confunde. */
  const mostrarPrecio = (price: number): string =>
    price
      ? new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(price)
      : 'Consultar precio';

  const handleSaveProduct = async () => {
    // Antes se salía en silencio: el botón parecía no responder y no había
    // forma de saber qué faltaba.
    // El precio es opcional: hay quien cotiza a medida y no publica tarifa.
    // Sin precio se guarda 0, y donde se muestra sale "Consultar precio".
    const faltan = [
      !newProductName && 'el nombre',
    ].filter(Boolean);
    if (faltan.length) {
      alert(`Para guardar el producto falta ${faltan.join(' y ')}.`);
      return;
    }

    // El video es opcional, pero si se escribe algo tiene que ser un enlace que
    // se entienda: no se guarda a medias ni se descarta en silencio.
    const videoEscrito = newProductVideo.trim();
    const videoEntendido = videoEscrito ? analizarVideo(videoEscrito) : null;
    if (videoEscrito && !videoEntendido) {
      alert(MENSAJE_DE_VIDEO);
      return;
    }

    // Las fotos van a Storage y en el producto queda solo su dirección. Antes
    // se guardaban aquí mismo en base64: seis productos eran 7,5 MB que la app
    // se bajaba enteros antes de pintar el catálogo.
    //
    // Las que ya son un enlace se dejan como están: al editar un producto no
    // hay que volver a subir lo que ya estaba subido.
    let productImages = newProductImages.length > 0 ? newProductImages : undefined;

    if (productImages) {
      setGuardandoProducto(true);
      try {
        productImages = await Promise.all(
          productImages.map(foto => (foto.startsWith('data:') ? uploadProductPhoto(foto) : foto)),
        );
      } catch (error) {
        setGuardandoProducto(false);
        console.error('Error subiendo las fotos del producto:', error);
        alert(
          `No se pudieron subir las fotos, así que el producto no se guardó.

${describeError(error)}

` +
          'Revisa la conexión y vuelve a intentarlo.',
        );
        return;
      }
    }

    const mainImage = productImages?.[0] || 'https://placehold.co/100x100/e2e8f0/64748b?text=' + newProductName.substring(0, 1);

    let productToSave: Product;

    // Parsear el precio removiendo el formato
    // El campo entrega el monto canónico; aquí solo se pasa a número.
    const priceValue = parseAmount(newProductPrice);

    if (editingProduct) {
      productToSave = {
        ...editingProduct,
        name: newProductName,
        price: priceValue,
        stock: Number(newProductStock) || 0,
        description: newProductDescription,
        image: mainImage,
        images: productImages,
        categoryId: newProductCategory || undefined,
        // '' (y no undefined) para que al borrar el enlace se borre también en la base.
        videoUrl: videoEntendido?.url ?? ''
      };
    } else {
      productToSave = {
        id: newId(),
        name: newProductName,
        price: priceValue,
        stock: Number(newProductStock) || 0,
        description: newProductDescription,
        image: mainImage,
        images: productImages,
        categoryId: newProductCategory || undefined,
        videoUrl: videoEntendido?.url ?? ''
      };
    }

    try {
      await saveProduct(productToSave);
      setGuardandoProducto(false);
      // El listener de Firebase actualizará el estado automáticamente
      if (editingProduct) {
        setProducts(prev => prev.map(p => p.id === editingProduct.id ? productToSave : p));
      } else {
        setProducts(prev => [...prev, productToSave]);
      }
    } catch (error) {
      setGuardandoProducto(false);
      console.error('Error guardando producto:', error);
      // Se muestra en pantalla igual para no perder lo escrito, pero hay que
      // avisar: antes se actualizaba en silencio y el producto parecía
      // guardado hasta que recargabas y ya no estaba.
      if (editingProduct) {
        setProducts(prev => prev.map(p => p.id === editingProduct.id ? productToSave : p));
      } else {
        setProducts(prev => [...prev, productToSave]);
      }
      const detalle = describeError(error);
      alert(`El producto no se pudo guardar en el servidor y se perderá al recargar.\n\nDetalle: ${detalle}`);
    }

    setNewProductName('');
    setNewProductPrice('');
    setNewProductStock('');
    setNewProductDescription('');
    setNewProductImage('');
    setNewProductImages([]);
    setNewProductCategory('');
    setNewProductVideo('');
    setEditingProduct(null);
    setShowProductForm(false);
  };

  const handleDeleteProduct = async (id: string) => {
    if (confirm('¿Eliminar este producto?')) {
      // Se quita de la pantalla en el acto. Antes se esperaba al aviso del
      // servidor, que llega cuando termina de recargar la lista entera: el
      // producto seguía a la vista un buen rato después de borrarlo.
      const antes = products;
      setProducts(prev => prev.filter(p => p.id !== id));

      try {
        await deleteProduct(id);
      } catch (error) {
        // Si no se pudo borrar, vuelve a su sitio: peor es que parezca
        // borrado y reaparezca al recargar.
        setProducts(antes);
        console.error('Error eliminando producto:', error);
        alert(`No se pudo eliminar el producto: ${describeError(error)}`);
      }
    }
  };

  /**
   * Productos que todavía llevan las fotos dentro del dato, en base64.
   *
   * Son los que hacen lenta la carga del catálogo: la app se baja la fila
   * entera de cada uno antes de pintar nada. Los nuevos ya guardan solo el
   * enlace, así que esto se vacía a medida que se aligeran.
   */
  const productosPesados = products.filter(
    p => p.image?.startsWith('data:') || p.images?.some(i => i.startsWith('data:')),
  );

  /** Sube a Storage las fotos de los productos antiguos y deja solo el enlace. */
  const handleAligerarFotos = async () => {
    setAligerando(true);
    let hechos = 0;

    try {
      for (const producto of productosPesados) {
        const images = producto.images
          ? await Promise.all(
              producto.images.map(f => (f.startsWith('data:') ? uploadProductPhoto(f) : f)),
            )
          : undefined;

        const image = images?.[0]
          ?? (producto.image?.startsWith('data:') ? await uploadProductPhoto(producto.image) : producto.image);

        const aligerado = { ...producto, image, images };
        await saveProduct(aligerado);
        setProducts(prev => prev.map(p => (p.id === producto.id ? aligerado : p)));
        hechos++;
      }

      alert(`Listo. Se aligeraron ${hechos} ${hechos === 1 ? 'producto' : 'productos'}.`);
    } catch (error) {
      console.error('Error aligerando las fotos:', error);
      alert(
        `Se aligeraron ${hechos} y falló el siguiente.

${describeError(error)}

` +
        'Los que ya se aligeraron se quedan así; puedes volver a intentarlo con el resto.',
      );
    } finally {
      setAligerando(false);
    }
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setNewProductName(product.name);
    setNewProductPrice(product.price ? String(product.price) : '');
    setNewProductStock(product.stock?.toString() || '');
    setNewProductDescription(product.description);
    setNewProductImage(product.image);
    setNewProductImages(product.images || []);
    setNewProductCategory(product.categoryId || '');
    setNewProductVideo(product.videoUrl || '');
    setCatalogView('products');
  };

  const handleSaveCategory = async () => {
    if (!newCategoryName) {
      alert('Para crear la carpeta falta el nombre.');
      return;
    }

    // Hexadecimal, no clases de Tailwind: la columna es varchar(7) y la UI ya
    // lo usa como color directo (`category.color + '15'` para la
    // transparencia). Con 'bg-red-500' salía 'bg-red-50015', que no es un
    // color válido, y además Postgres rechazaba el guardado por longitud.
    const colors = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#ec4899', '#6366f1', '#14b8a6'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    // Un solo nivel: una carpeta que ya tiene subcarpetas no puede meterse
    // dentro de otra, o sus subcarpetas quedarían a dos niveles.
    if (newCategoryParent && editingCategory && subcarpetasDe(categories, editingCategory.id).length > 0) {
      alert('Esta carpeta tiene subcarpetas, así que no puede meterse dentro de otra. Muévelas o quítalas primero.');
      return;
    }

    // Al editar se conservan id y color: son los que ya usa la carpeta en la
    // pantalla y en los productos que cuelgan de ella.
    const newCategory: ProductCategory = {
      id: editingCategory?.id ?? newId(),
      name: newCategoryName,
      icon: newCategoryIcon,
      color: editingCategory?.color ?? randomColor,
      coverImage: newCategoryCoverImage || undefined,
      parentId: newCategoryParent || undefined,
    };

    const guardarEnPantalla = () =>
      setCategories(prev =>
        editingCategory
          ? prev.map(c => (c.id === newCategory.id ? newCategory : c))
          : [...prev, newCategory],
      );

    try {
      await saveCategory(newCategory);
      guardarEnPantalla();
    } catch (error) {
      console.error('Error guardando categoría:', error);
      guardarEnPantalla();
      const detalle = describeError(error);
      alert(`La carpeta no se pudo guardar en el servidor y se perderá al recargar.\n\nDetalle: ${detalle}`);
    }

    setNewCategoryName('');
    setNewCategoryIcon('fa-box');
    setNewCategoryCoverImage('');
    setNewCategoryParent('');
    setEditingCategory(null);
    setShowCategoryForm(false);
  };

  /** Abre el formulario con los datos de la carpeta, para cambiarla. */
  const handleEditCategory = (category: ProductCategory) => {
    setEditingCategory(category);
    setNewCategoryName(category.name);
    setNewCategoryIcon(category.icon || 'fa-box');
    setNewCategoryCoverImage(category.coverImage || '');
    setNewCategoryParent(category.parentId || '');
    setShowCategoryForm(true);
  };

  /** Abre el formulario en blanco. Con `madreId`, la carpeta nueva nace como su subcarpeta. */
  const abrirFormularioNuevaCarpeta = (madreId = '') => {
    setEditingCategory(null);
    setNewCategoryName('');
    setNewCategoryIcon('fa-box');
    setNewCategoryCoverImage('');
    setNewCategoryParent(madreId);
    setShowCategoryForm(true);
  };

  const handleCategoryCoverImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFotosProcesando(n => n + 1);
      void leerImagenReducida(file).then(reducida => {
        setFotosProcesando(n => Math.max(0, n - 1));
        if (reducida) setNewCategoryCoverImage(reducida);
      });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const tieneSubcarpetas = subcarpetasDe(categories, id).length > 0;
    if (confirm(`¿Eliminar esta carpeta? Los productos no se eliminarán.${tieneSubcarpetas ? ' Sus subcarpetas pasarán a ser carpetas principales.' : ''}`)) {
      // Al borrar una subcarpeta desde dentro de ella, se vuelve a su carpeta.
      const madreDeLaBorrada = categories.find(c => c.id === id)?.parentId ?? null;
      // La base ya sube las subcarpetas al primer nivel (ON DELETE SET NULL);
      // aquí se hace lo mismo en pantalla.
      const quitarEnPantalla = () => {
        setCategories(prev => prev.filter(c => c.id !== id).map(c => (c.parentId === id ? { ...c, parentId: undefined } : c)));
        setProducts(prev => prev.map(p => p.categoryId === id ? { ...p, categoryId: undefined } : p));
        if (selectedCategory === id) {
          setSelectedCategory(madreDeLaBorrada);
          if (!madreDeLaBorrada) setCatalogView('folders');
        }
      };
      try {
        await deleteCategory(id);
        quitarEnPantalla();
      } catch (error) {
        console.error('Error eliminando categoría:', error);
        // Fallback: eliminar del estado local
        quitarEnPantalla();
      }
    }
  };

  // ── Carpetas y subcarpetas en el gestor del catálogo ──
  const catSeleccionada = selectedCategory ? categories.find(c => c.id === selectedCategory) : undefined;
  const volverASuMadre = !!catSeleccionada && !esPrincipal(catSeleccionada, categories);
  const madreSeleccionada = volverASuMadre ? categories.find(c => c.id === catSeleccionada!.parentId) : undefined;

  // Sin carpetas no hay nada que elegir: el gestor se abre directo en los productos.
  const hayCarpetas = categories.length > 0;
  const vistaDelCatalogo: 'folders' | 'products' = catalogView === 'folders' && !hayCarpetas ? 'products' : catalogView;
  const productosSinCarpeta = products.filter(p => estaSinCarpeta(p, categories));
  const productosAbiertos: Product[] = productosVisibles<Product>(products, selectedCategory, categories);
  const nombreAbierto = selectedCategory === SIN_CARPETA
    ? 'Sin carpeta'
    : catSeleccionada ? etiquetaDeCarpeta(catSeleccionada, categories) : 'Todos mis productos';

  /** Cierra el formulario de carpeta y lo deja en blanco. */
  const cerrarFormularioCarpeta = () => {
    setShowCategoryForm(false);
    setEditingCategory(null);
    setNewCategoryName('');
    setNewCategoryIcon('fa-box');
    setNewCategoryCoverImage('');
    setNewCategoryParent('');
  };

  /** El formulario de carpeta: el nombre y, si se quiere, una foto. */
  const renderFormularioCarpeta = () => {
    const conSubcarpetas = !!editingCategory && subcarpetasDe(categories, editingCategory.id).length > 0;
    const madre = newCategoryParent ? categories.find(c => c.id === newCategoryParent) : undefined;
    return (
      <FormularioCarpeta
        titulo={editingCategory ? 'Cambiar nombre o foto' : madre ? `Nueva carpeta dentro de «${madre.name}»` : 'Nueva carpeta'}
        nombre={newCategoryName}
        onNombre={setNewCategoryName}
        onGuardar={handleSaveCategory}
        onCancelar={cerrarFormularioCarpeta}
        textoGuardar={editingCategory ? 'Guardar' : 'Crear'}
        portada={newCategoryCoverImage}
        onPortada={handleCategoryCoverImageUpload}
        onQuitarPortada={() => setNewCategoryCoverImage('')}
        // Un solo nivel: una carpeta con subcarpetas se queda como principal.
        mover={editingCategory && !conSubcarpetas ? {
          valor: newCategoryParent,
          onCambiar: setNewCategoryParent,
          opciones: carpetasPrincipales(categories)
            .filter(c => c.id !== editingCategory.id)
            .map(c => ({ id: c.id, nombre: c.name })),
        } : undefined}
      />
    );
  };

  /** Entra a una carpeta: sus productos y, si es principal, las carpetas de adentro. */
  const abrirCarpeta = (id: string) => {
    setSelectedCategory(id);
    setNewProductCategory(id);
    setCatalogView('products');
    cerrarFormularioCarpeta();
  };

  /** Abre el formulario de producto sin carpeta elegida; se escoge en el propio formulario. */
  const agregarProductoSinCarpeta = () => {
    setCatalogView('products');
    setSelectedCategory(null);
    setNewProductCategory('');
    cerrarFormularioCarpeta();
    setShowProductForm(true);
  };

  /** La tarjeta de una carpeta o subcarpeta. Una principal cuenta también lo de sus subcarpetas. */
  const renderTarjetaCarpeta = (category: ProductCategory) => {
    const esMadre = esPrincipal(category, categories);
    const idsDentro = esMadre ? idsDeCarpeta(categories, category.id) : [category.id];
    const categoryProducts = products.filter(p => !!p.categoryId && idsDentro.includes(p.categoryId));
    return (
      <TarjetaCarpeta
        key={category.id}
        nombre={category.name}
        portada={category.coverImage}
        fotos={categoryProducts.slice(0, 4).map(p => p.image)}
        icono={category.icon}
        color={category.color}
        productos={categoryProducts.length}
        dentro={esMadre ? subcarpetasDe(categories, category.id).length : 0}
        onAbrir={() => abrirCarpeta(category.id)}
      />
    );
  };

  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setNewProductImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  /**
   * Fotos del producto.
   *
   * Se reducen antes de guardarlas: una foto de móvil son unos 10 MB en base64
   * y van dentro de la fila del producto, así que con dos o tres la escritura
   * se pasaba del tiempo máximo y Supabase la abortaba —el error 57014, "no se
   * pudo guardar y se perderá al recargar"—.
   *
   * Mientras se procesan se avisa en pantalla: sin eso, el formulario parece
   * colgado y da la sensación de que el botón no responde.
   */
  const handleProductMultipleImagesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      // El tipo se anota a mano: sin DOM.Iterable en tsconfig, Array.from sobre
      // un FileList devuelve unknown[].
      const fileArray: File[] = Array.from(files);
      setFotosProcesando(n => n + fileArray.length);

      fileArray.forEach(file => {
        void leerImagenReducida(file).then(result => {
          setFotosProcesando(n => Math.max(0, n - 1));
          if (!result) {
            // Solo llega aquí si ni siquiera se pudo leer el archivo. Se avisa:
            // descartarla en silencio hacía que la foto "desapareciera".
            alert(`No se pudo leer la foto "${file.name}". Prueba con otra.`);
            return;
          }
          setNewProductImages(prev => [...prev, result]);
        });
      });
    }
  };

  const handleRemoveProductImage = (index: number) => {
    setNewProductImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleDocumentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const isPdf = file.type === 'application/pdf';
      const isImage = file.type.startsWith('image/');
      if (isPdf || isImage) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const newDoc = {
            id: Date.now().toString(),
            name: file.name,
            type: file.name.toLowerCase().includes('rut') ? 'RUT' :
              file.name.toLowerCase().includes('camara') || file.name.toLowerCase().includes('comercio') ? 'Cámara de Comercio' :
                file.name.toLowerCase().includes('cedula') || file.name.toLowerCase().includes('cédula') ? 'Cédula' :
                  file.name.toLowerCase().includes('logo') ? 'Logo' :
                    file.name.toLowerCase().includes('firma') ? 'Firma' : 'Otro',
            file: event.target?.result as string,
            uploadDate: new Date()
          };
          setDocuments(prev => [...prev, newDoc]);
        };
        reader.readAsDataURL(file);
      } else {
        alert('Por favor selecciona un archivo PDF o una imagen (PNG, JPG, etc.)');
      }
    }
  };

  const handleDeleteDocument = (id: string) => {
    if (confirm('¿Eliminar este documento?')) {
      setDocuments(prev => prev.filter(d => d.id !== id));
    }
  };

  const handleSaveDocumentDescription = () => {
    if (editingDocument) {
      setDocuments(prev => prev.map(d =>
        d.id === editingDocument.id
          ? { ...d, description: documentDescription }
          : d
      ));
      setEditingDocument(null);
      setDocumentDescription('');
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setBusinessLogo(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      alert('Por favor selecciona una imagen (PNG, JPG, etc.)');
    }
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setDigitalSignature(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      alert('Por favor selecciona una imagen PNG');
    }
  };

  const handleSaveSignature = (signature: string) => {
    setDigitalSignature(signature);
    setShowSignaturePad(false);
  };

  // Handler para buscar usuarios
  const handleSearchUser = async (phoneOrEmail: string) => {
    try {
      const result = await searchUserByPhoneOrEmail(phoneOrEmail);
      return result;
    } catch (error: any) {
      console.error('Error buscando usuario:', error);
      throw new Error(error.message || 'Error al buscar usuario');
    }
  };

  // Handler para agregar contacto desde búsqueda
  const handleAddContactFromSearch = async (user: { userId: string; name?: string; avatar?: string; phone?: string }) => {
    try {
      const newContact = await addContactFromSearch(user);

      // Actualizar estado local
      const contact: Contact = {
        id: user.userId,
        clientName: user.name || 'Usuario',
        avatar: fotoOIniciales(user.avatar, user.name),
        phone: user.phone || '',
        status: UserStatus.Lead,
        role: 'client',
        projects: [],
        lastMessage: 'Nuevo contacto',
        lastMessageTime: new Date(),
        unreadCount: 0
      };

      setContacts(prev => [contact, ...prev]);
      setMessages(prev => ({ ...prev, [contact.id]: [] }));
      setSelectedContactId(contact.id);
    } catch (error: any) {
      console.error('Error agregando contacto:', error);
      throw new Error(error.message || 'Error al agregar contacto');
    }
  };

  const handleRenameContact = async (contactId: string, nombre: string) => {
    const actual = contacts.find(c => c.id === contactId);
    const { avatar } = await renameContact(contactId, nombre, actual?.avatar);
    setContacts(prev => prev.map(c =>
      c.id === contactId
        ? { ...c, clientName: nombre.trim(), alias: undefined, ...(avatar ? { avatar } : {}) }
        : c
    ));
  };

  const handleSetContactDocumento = async (contactId: string, documento: string) => {
    await setContactDocumento(contactId, documento);
    setContacts(prev => prev.map(c => (c.id === contactId ? { ...c, documento: documento.trim() || undefined } : c)));
  };

  const handleDeleteContact = async (contactId: string) => {
    try {
      await deleteContact(contactId);

      // Actualizar inmediatamente la UI local (React state)
      setContacts(prev => prev.filter(c => c.id !== contactId));

      // Si el contacto eliminado estaba seleccionado, deseleccionarlo
      if (selectedContactId === contactId) {
        setSelectedContactId(null);
      }

      // Eliminar mensajes del estado local
      setMessages(prev => {
        const newMessages = { ...prev };
        delete newMessages[contactId];
        return newMessages;
      });
    } catch (error: any) {
      console.error('Error eliminando contacto:', error);
      alert('No se pudo eliminar el contacto: ' + (error.message || 'Error de conexión con la base de datos.'));
    }
  };

  const handleCreateContact = async () => {
    if (!newContactName.trim()) {
      alert('El nombre del contacto es obligatorio.');
      return;
    }

    // El número o el usuario de WhatsApp: hay clientes que escriben desde un
    // nombre de usuario —«@andres.23»— sin enseñar su número, y exigir un número
    // dejaba fuera justo a esos.
    if (!newContactPhone.trim()) {
      alert('Escribe el celular o el usuario de WhatsApp: es por donde le escribes.');
      return;
    }

    // El correo es opcional desde el 22/09/2026. Era obligatorio porque es lo que
    // reconoce a alguien que ya tiene cuenta, pero dejaba fuera al cliente que
    // escribe desde un usuario de WhatsApp: de ese no se tiene ni el número, y
    // menos el correo. Sin correo queda como contacto manual; si se registra
    // después, se le puede agregar por su cuenta.
    const email = newContactEmail.trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert('Ese correo no está bien escrito. Corrígelo o déjalo vacío: es opcional.');
      return;
    }

    // Si ese correo ya es de un usuario de Worky, el contacto nace vinculado en
    // vez de quedarse como ficha suelta: el id pasa a ser el suyo y addContact
    // toma el camino de add_contact_mutual, que crea la conversación por ambos
    // lados. Antes esto solo pasaba desde el buscador, nunca al crear a mano.
    let registrado: Awaited<ReturnType<typeof searchUserByPhoneOrEmail>> = null;
    if (email) {
      try {
        registrado = await searchUserByPhoneOrEmail(email);
      } catch (e) {
        // Que no se pueda comprobar no debe impedir guardar el contacto.
        console.warn('No se pudo comprobar si el correo ya es de un usuario:', e);
      }
    }

    const newContact: Contact = {
      id: registrado ? registrado.userId : `lead_${crypto.randomUUID()}`,
      clientName: newContactName.trim(),
      // Si ya tiene cuenta, su foto real; el nombre se respeta el que escribió
      // quien lo agrega, que es como lo tiene guardado.
      avatar: registrado?.avatar
        || avatarDeIniciales(newContactName.trim()),
      phone: normalizarContactoWhatsApp(newContactPhone),
      email: email || undefined,
      documento: newContactDocumento.trim() || undefined,
      status: UserStatus.Lead,
      role: newContactRole,
      // Agregar a alguien no crea proyecto: un proyecto nace al aceptar una
      // cotización, o se añade a mano desde la ficha. Antes salía uno vacío
      // —«Consulta», valor 0— por cada contacto, y eran los que ensuciaban la
      // cuenta de proyectos de todos los chats.
      projects: [],
      lastMessage: 'Nuevo contacto',
      lastMessageTime: new Date(),
      unreadCount: 0
    };

    try {
      // Guardar contacto en Supabase (obligatorio)
      const savedContact = await addContact(newContact);
      const finalContact = savedContact || newContact;

      // SOLO actualizar la UI local si Supabase guardó con éxito el contacto
      setContacts(prev => [finalContact, ...prev.filter(c => c.id !== finalContact.id && c.id !== newContact.id)]);
      setMessages(prev => ({ ...prev, [finalContact.id]: prev[finalContact.id] || [] }));
      setSelectedContactId(finalContact.id);
      setShowNewContactModal(false);
      if (pendingDocumentAction) { setChatAction(pendingDocumentAction); setPendingDocumentAction(null); }

      // Limpiar campos del formulario
      setNewContactName('');
      setNewContactPhone('');
      setNewContactEmail('');
      setNewContactDocumento('');
      setNewContactRole('client');
    } catch (error: any) {
      console.error('Error creando contacto en Supabase:', error);
      alert('Error al guardar el contacto en la base de datos: ' + (error.message || 'No se pudo conectar con Supabase.'));
      // NO se actualiza la UI local si la base de datos rechazó el guardado.
    }
  };

  const handleDocumentClick = (type: any) => { setPendingDocumentAction(type); setShowClientSelectionModal(true); };
  /** Abre el chat de un contacto y lo marca leído. Lo usan la lista lateral y el Inicio. */
  const seleccionarContacto = (id: string) => {
    setSelectedContactId(id);
    setSelectedGroupId(null);
    setShowFinancials(false);
    setShowStatus(false);
    setShowNotifications(false);
    setContacts(prev => prev.map(c => c.id === id ? { ...c, unreadCount: 0 } : c));
    void markChatAsRead(id);
  };
  const handleSelectContactForDocument = (contactId: string) => { setSelectedContactId(contactId); if (pendingDocumentAction) { setChatAction(pendingDocumentAction); setPendingDocumentAction(null); } setShowClientSelectionModal(false); };

  // Mostrar visor de documento compartido si hay un documentId en la URL
  if (sharedDocumentId) {
    return (
      <SharedDocumentViewer
        documentId={sharedDocumentId}
        onClose={() => {
          setSharedDocumentId(null);
          // Limpiar la URL
          window.history.replaceState({}, document.title, window.location.pathname);
        }}
      />
    );
  }

  /**
   * Poner la contraseña nueva, al volver del enlace del correo.
   *
   * Va por delante del resto —incluido el «si no está autenticado»— porque el
   * enlace SÍ trae sesión: sin esto la persona entraría a la aplicación con la
   * contraseña vieja sin cambiar y no volvería a ver esta pantalla.
   */
  if (recuperandoContrasena) {
    const limpiarLaUrl = () =>
      window.history.replaceState({}, document.title, window.location.pathname);

    return (
      <NuevaContrasena
        correo={userProfile?.email ?? null}
        onListo={() => {
          limpiarLaUrl();
          setRecuperandoContrasena(false);
        }}
        onCancelar={async () => {
          // Se cierra la sesión que trajo el enlace. Dejarla abierta metería en
          // la cuenta a quien pulsó «Cancelar» justamente por no ser su cuenta.
          limpiarLaUrl();
          setRecuperandoContrasena(false);
          await supabase.auth.signOut();
        }}
      />
    );
  }

  // Mostrar pantalla de login si no está autenticado
  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} onRegister={handleRegister} invitadoPor={invitadoPor} />;
  }

  // Mostrar spinner mientras carga el perfil (evita pantalla negra)
  if (isLoadingProfile) {
    return (
      <div className="flex h-screen w-screen items-center justify-center" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #020617 100%)' }}>
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-600 border-t-blue-500"></div>
          <p className="text-slate-400">Cargando perfil...</p>
        </div>
      </div>
    );
  }

  // Mostrar onboarding si es usuario nuevo
  if (needsOnboarding && altaExpres) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 text-slate-500 font-sans">
        <div className="text-center">
          <i className="fa-solid fa-circle-notch fa-spin text-2xl text-blue-500 mb-3 block"></i>
          <p className="text-sm font-semibold">Preparando tu cuenta…</p>
        </div>
      </div>
    );
  }

  if (needsOnboarding) {
    return (
      <WelcomeOnboarding
        onComplete={handleOnboardingComplete}
        initialEmail={registrationData.email}
        initialPhone={registrationData.phone}
        initialName={registrationData.fullName}
        onBack={handleLogout}
      />
    );
  }

  const isChatOpen = !!selectedContactId || showFinancials || showStatus || showNotifications;
  const totalSinLeer = contacts.reduce((suma, c) => suma + (c.unreadCount || 0), 0);
  const showLeftCol = isChatOpen ? 'hidden md:flex' : (mobileTab === 'chats' ? 'flex' : 'hidden md:flex');
  const showRightCol = isChatOpen ? 'flex' : (mobileTab === 'home' ? 'flex' : 'hidden md:flex');

  return (
    <div className="flex h-screen w-screen overflow-hidden relative font-sans text-slate-900 bg-slate-50">

      {/* Alerta Visual (Toast) para Mensajes Recibidos en Tiempo Real */}
      {incomingToast && (
        <div 
          onClick={() => {
            if (incomingToast.senderId) {
              const targetId = incomingToast.senderId;
              setSelectedContactId(targetId);
              setContacts(prev => prev.map(c => c.id === targetId ? { ...c, unreadCount: 0 } : c));
              void markChatAsRead(targetId);
              setIncomingToast(null);
            }
          }}
          className="fixed top-5 right-5 z-50 flex items-center gap-3.5 bg-white text-slate-900 px-4 py-3 rounded-2xl shadow-xl border border-slate-200 cursor-pointer transition hover:scale-[1.02] max-w-sm animate-bounce-short"
        >
          {incomingToast.avatar ? (
            <img src={incomingToast.avatar} alt="Avatar" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold flex-shrink-0">
              💬
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <h4 className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">Nuevo mensaje recibido</h4>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            </div>
            <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">{incomingToast.senderName}</p>
            <p className="text-xs font-normal text-slate-500 truncate">{incomingToast.text}</p>
          </div>
          <button
            onClick={(e) => { e.stopPropagation(); setIncomingToast(null); }}
            className="text-slate-400 hover:text-slate-900 p-1 ml-1"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>
      )}

      {/* Left Column: Chat List */}
      <div className={`w-full md:w-[30%] md:max-w-[400px] md:min-w-[300px] flex-col border-r border-slate-200 bg-white ${showLeftCol}`}>
        <ChatList
          contacts={contacts}
          selectedContactId={selectedContactId}
          onSelectContact={seleccionarContacto}
          onOpenContactos={() => setShowContactos(true)}
          onOpenFinancials={() => { setShowFinancials(true); setSelectedContactId(null); setSelectedGroupId(null); setShowStatus(false); setShowNotifications(false); }}
          onOpenStatus={() => { setShowStatus(true); setSelectedContactId(null); setSelectedGroupId(null); setShowFinancials(false); setShowNotifications(false); }}
          onOpenWallet={() => setShowWallet(true)}
          onOpenNotifications={handleOpenNotifications}
          hasUnreadNotifications={hasUnreadNotifications}
          onOpenHome={() => { setSelectedContactId(null); setSelectedGroupId(null); setShowFinancials(false); setShowStatus(false); setShowNotifications(false); setMobileTab('home'); }}
          onDeleteContact={handleDeleteContact}
          onLogout={handleLogout}
          onSearchUsers={() => setShowUserSearchModal(true)}
          onEditProfile={() => setShowProfileEditor(true)}
          groups={groups}
          selectedGroupId={selectedGroupId}
          onSelectGroup={handleSelectGroup}
          onOpenGroupsManager={() => setShowGroupsManager(true)}
        />
      </div>

      {/* Right Column: Main Content */}
      <div className={`flex-1 flex flex-col h-full bg-slate-50 ${showRightCol}`}>
        {showStatus ? (
          <StatusView contacts={contacts} myStories={stories.filter(s => s.contactId === 'me')} contactStories={stories.filter(s => s.contactId !== 'me')} onClose={() => setShowStatus(false)} onAddStory={handleAddStory} startInCamera={startCamera} />
        ) : showNotifications ? (
          <NotificationsPanel contacts={contacts} messages={messages} onClose={() => setShowNotifications(false)} onSelectContact={(id) => { setSelectedContactId(id); setShowNotifications(false); }} />
        ) : showFinancials ? (
          <FinancialReport contacts={contacts} onClose={() => setShowFinancials(false)} />
        ) : selectedContactId ? (
          <ChatWindow
            /* Quien entró solo con un alias no puede recuperar su cuenta: si
               cambia de teléfono o borra los datos, pierde la conversación. El
               aviso se queda hasta que complete el registro —no se puede
               cerrar— pero va encima del campo de escribir y no flotando, para
               no taparle el sitio donde escribe ni el botón de enviar. */
            avisoSobreElInput={esAnonimo ? (
              <AvisoGuardarEspacio
                onGoogle={guardarEspacioConGoogle}
                onCorreo={() => setShowProfileEditor(true)}
                errorInicial={errorGuardarEspacio}
              />
            ) : null}
            esCliente={esCliente}
            contact={contacts.find(c => c.id === selectedContactId) as Contact}
            allContacts={contacts}
            messages={messages[selectedContactId] || []}
            onSendMessage={handleSendMessage}
            onUpdateStage={handleUpdateStage}
            onUpdateProjectInfo={handleUpdateProjectInfo}
            onAddProject={handleAddProject}
            onDeleteProject={handleDeleteProject}
            onRenameContact={handleRenameContact}
            onSetContactDocumento={handleSetContactDocumento}
            products={products}
            categories={categories}
            paymentAccounts={paymentAccounts}
            onAddExpense={handleAddExpense}
            onBack={() => setSelectedContactId(null)}
            onGoHome={() => { setSelectedContactId(null); setSelectedGroupId(null); setShowFinancials(false); setShowStatus(false); setShowNotifications(false); setMobileTab('home'); }}
            activeAction={chatAction}
            onClearAction={() => setChatAction(null)}
            onUpdateMessage={handleUpdateMessageMetadata}
            onDeleteMessage={handleDeleteMessage}
            businessLogo={businessLogo}
            digitalSignature={digitalSignature}
            userProfile={userProfile}
            onOpenGantt={(projectId) => {
              setSelectedGanttProjectId(projectId);
              setShowGanttChart(true);
            }}
          />
        ) : (
          /* DASHBOARD (Modern Minimal) */
          <div className="flex-1 flex flex-col items-center p-4 pb-24 md:pb-4 relative overflow-y-auto">
            <div className="w-full max-w-5xl flex flex-col z-10 pt-2">
              {/* Header */}
              <div className="mb-6 flex items-center gap-3">
                <img src="/worky-logo 2.png" alt="Worky" className="w-11 h-11 object-contain" />
                <div className="flex-1">
                  <div className="text-xl font-bold text-slate-900">Inicio</div>
                  <div className="text-[12.5px] text-slate-500">{userProfile?.businessName || 'Tu negocio'}</div>
                </div>
                <div className="relative">
                  <button
                    onClick={() => setShowMenuPerfil(v => !v)}
                    className="flex items-center gap-2 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-sm hover:shadow-md transition"
                  >
                    {businessLogo
                      ? <img src={businessLogo} alt="" className="w-6 h-6 rounded-full object-cover" />
                      : <div className="w-6 h-6 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center">
                          <i className="fa-solid fa-user text-white text-[10px]"></i>
                        </div>
                    }
                    <span className="text-[12px] font-semibold text-slate-700">Mi perfil</span>
                    <i className={`fa-solid fa-chevron-down text-[9px] text-slate-400 transition-transform ${showMenuPerfil ? 'rotate-180' : ''}`}></i>
                  </button>

                  {showMenuPerfil && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowMenuPerfil(false)} />
                      <div className="absolute right-0 top-10 bg-white shadow-lg py-2 w-48 rounded-xl z-50 border border-slate-200 animate-scale-in origin-top-right">
                        <button
                          onClick={() => { setShowProfileEditor(true); setShowMenuPerfil(false); }}
                          className="w-full text-left px-4 py-2 text-slate-700 hover:bg-slate-50 text-sm transition flex items-center gap-2"
                        >
                          <i className="fa-solid fa-user-pen text-cyan-600 w-4"></i> Editar perfil
                        </button>
                        <button
                          onClick={() => { setShowMenuPerfil(false); void handleLogout(); }}
                          className="w-full text-left px-4 py-2 text-rose-600 hover:bg-rose-50 text-sm font-medium transition flex items-center gap-2"
                        >
                          <i className="fa-solid fa-right-from-bracket w-4"></i> Cerrar sesión
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* El cuerpo del Inicio vive en InicioPanel: lo que se hace a diario, en
                  el orden en que se hace. Antes eran dos cuadrículas de baldosas
                  iguales; ver el comentario de ese componente. */}
              {/* Quien compra ve dos bloques; quien vende, su consola. */}
              {esCliente ? (
              <InicioCliente
                contacts={contacts}
                nombre={userProfile?.ownerName || userProfile?.businessName || 'bienvenido'}
                esAnonimo={esAnonimo}
                onOpenChat={seleccionarContacto}
                onAbrirChatTienda={(idTienda) => {
                  // Solo si ya es un contacto suyo. Si no, se pasa por la
                  // invitación, que es lo que crea el contacto y abre el chat.
                  if (!contacts.some(c => c.id === idTienda)) return false;
                  seleccionarContacto(idTienda);
                  setMobileTab('chats');
                  return true;
                }}
                onGoogle={guardarEspacioConGoogle}
                onCorreo={() => setShowProfileEditor(true)}
                errorInicial={errorGuardarEspacio}
                onTengoUnNegocio={() => setShowProfileEditor(true)}
              />
              ) : (
                <InicioPanel
                  bloqueado={!tieneAcceso(userProfile?.isPro, userProfile?.trialEndsAt, userProfile?.subscriptionEndsAt, userProfile?.isAdmin)}
                  onVerPlanes={() => setShowPlanes(true)}
                  contacts={contacts}
                  totalSinLeer={totalSinLeer}
                  userProfile={userProfile}
                  productCount={products.length}
                  folderCount={carpetasPrincipales(categories).length}
                  onOpenChats={() => { setSelectedContactId(null); setMobileTab('chats'); }}
                  onOpenChat={seleccionarContacto}
                  onCrearDocumento={handleDocumentClick}
                  onOpenFinancials={() => setShowFinancials(true)}
                  onOpenCatalog={() => setShowCatalogManager(true)}
                  onAddProduct={() => {
                    // Entra a «todos los productos» con el formulario abierto: sin
                    // carpeta elegida, que se escoge en el propio formulario.
                    setCatalogView('products');
                    setSelectedCategory(null);
                    setNewProductCategory('');
                    setShowProductForm(true);
                    setShowCatalogManager(true);
                  }}
                  onShareQr={() => setShowCatalogShare(true)}
                  onOpenWallet={() => setShowWallet(true)}
                  onOpenGantt={() => setShowGanttChart(true)}
                  onOpenStatus={(conCamara) => { setShowStatus(true); setStartCamera(conCamara); }}
                  onOpenGroups={() => setShowGroupsManager(true)}
                  onOpenTiendas={() => setShowTiendas(true)}
                  onOpenAvisos={() => setShowAvisos(true)}
                  onOpenOpiniones={() => setShowOpiniones(true)}
                  onNewContact={() => {
                    setNewContactName('');
                    setNewContactPhone('');
                    setNewContactRole('client');
                    setShowNewContactModal(true);
                  }}
                  onOpenContactos={() => setShowContactos(true)}
                  onOpenAdmin={() => setShowAdminPanel(true)}
                  contratoSlot={
                    <ProFeatureGuard variante="ficha" isPro={userProfile?.isPro} trialEndsAt={userProfile?.trialEndsAt} subscriptionEndsAt={userProfile?.subscriptionEndsAt} esAdmin={userProfile?.isAdmin}>
                      <ContractGenerator
                        defaultContractorName={userProfile?.ownerName || userProfile?.businessName || ''}
                        defaultContractorId={userProfile?.nit || ''}
                        defaultLogo={businessLogo}
                        digitalSignature={digitalSignature}
                        documents={documents}
                        contacts={contacts}
                        onShareContractPdf={handleShareContractPdf}
                        onUploadContractPdf={handleUploadContractPdf}
                        cotizaciones={cotizacionesParaContrato}
                      />
                    </ProFeatureGuard>
                  }
                />
              )}

              <div className="mt-8 mb-2 text-slate-400 text-xs flex items-center gap-2">
                <i className="fa-solid fa-lock text-[10px]"></i> Conexión segura cifrada.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE NAV (Modern Minimal) */}
      {!isChatOpen && (
        <div className="md:hidden fixed bottom-0 left-0 w-full h-16 border-t border-slate-200 flex justify-around items-center z-50 bg-white">
          <button onClick={() => setMobileTab('home')} className={`flex flex-col items-center gap-1 ${mobileTab === 'home' ? 'text-blue-600' : 'text-slate-400'}`}>
            <i className="fa-solid fa-house text-lg"></i>
            <span className="text-[10px] font-semibold">Inicio</span>
          </button>
          <button onClick={() => setShowDocuments(true)} className="flex flex-col items-center gap-1 text-slate-400 hover:text-slate-600 transition">
            <i className="fa-solid fa-folder-open text-lg"></i>
            <span className="text-[10px] font-semibold">Documentos</span>
          </button>
          <button onClick={handleOpenNotifications} className="flex flex-col items-center gap-1 text-slate-400 relative hover:text-slate-600 transition">
            <i className="fa-solid fa-bell text-lg"></i>
            {hasUnreadNotifications && (
              <span className="absolute top-0 right-3 w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
            )}
            <span className="text-[10px] font-semibold">Alertas</span>
          </button>
          <button onClick={() => setMobileTab('chats')} className={`flex flex-col items-center gap-1 relative ${mobileTab === 'chats' ? 'text-blue-600' : 'text-slate-400'}`}>
            <div className="relative">
              <i className="fa-solid fa-comment-dots text-lg"></i>
              {hasUnreadMessages && (
                <span className="absolute -top-0.5 -right-2 w-2 h-2 bg-blue-600 rounded-full border border-white"></span>
              )}
            </div>
            <span className="text-[10px] font-semibold">Chats</span>
          </button>
        </div>
      )}

      {/* MODALS (Client Selection, New Contact, etc) - Modern Light */}
      {showClientSelectionModal && (
        <div className="absolute inset-0 bg-slate-900/50 z-[100] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden border border-slate-100">
            <div className="p-5 pb-3 border-b border-slate-100 flex justify-between items-center bg-white">
              <h3 className="text-slate-900 font-bold text-lg flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <i className="fa-solid fa-users text-sm"></i>
                </div>
                <span>Seleccionar Contacto</span>
              </h3>
              <button
                onClick={() => { setShowClientSelectionModal(false); }}
                className="text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 w-8 h-8 rounded-full flex items-center justify-center transition"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>
            <div className="p-5">
              <button
                onClick={() => {
                  setShowClientSelectionModal(false);
                  setNewContactName('');
                  setNewContactPhone('');
                  setNewContactRole('client');
                  setShowNewContactModal(true);
                }}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 rounded-xl font-bold mb-4 hover:shadow-lg transition shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 active:scale-[0.99]"
              >
                <i className="fa-solid fa-user-plus"></i> Nuevo Contacto
              </button>
              <div className="text-xs text-slate-700 font-bold uppercase mb-2 tracking-wide">Recientes</div>
              <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-1.5">
                {contacts.map(c => (
                  <div
                    key={c.id}
                    onClick={() => handleSelectContactForDocument(c.id)}
                    className="p-2.5 hover:bg-slate-50 rounded-xl cursor-pointer flex items-center gap-3 transition border border-slate-100 hover:border-blue-200 group"
                  >
                    <img src={c.avatar} className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-slate-800 truncate group-hover:text-blue-600 transition">{c.clientName}</div>
                      <div className="text-[10px] text-slate-400 capitalize">{c.role === 'client' ? 'Cliente' : c.role === 'supplier' ? 'Proveedor' : 'Colaborador'}</div>
                    </div>
                    <i className="fa-solid fa-chevron-right text-xs text-slate-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition"></i>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showNewContactModal && (
        <div className="absolute inset-0 bg-slate-900/50 z-[110] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 relative border border-slate-100">
            <button
              onClick={() => {
                setShowNewContactModal(false);
                setNewContactName('');
                setNewContactPhone('');
                setNewContactRole('client');
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 w-8 h-8 rounded-full flex items-center justify-center transition"
            >
              <i className="fa-solid fa-xmark text-sm"></i>
            </button>
            <h3 className="text-slate-900 font-bold text-lg mb-4 flex items-center gap-2.5 pr-8">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                <i className="fa-solid fa-user-plus text-sm"></i>
              </div>
              <span>Nuevo Contacto</span>
            </h3>
            <div className="space-y-3">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                {['client', 'supplier', 'collaborator'].map(role => (
                  <button
                    key={role}
                    onClick={() => setNewContactRole(role as any)}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg capitalize transition ${
                      newContactRole === role
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {role === 'client' ? 'Cliente' : role === 'supplier' ? 'Proveedor' : 'Colaborador'}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-xs text-slate-700 font-bold uppercase mb-1 block tracking-wide">Nombre Completo *</label>
                <input
                  type="text"
                  placeholder="Ej. Juan Pérez"
                  value={newContactName}
                  onChange={e => setNewContactName(e.target.value)}
                  className="w-full bg-slate-50 text-slate-900 font-semibold p-3 rounded-xl outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition text-sm placeholder-slate-400"
                />
              </div>
              <div>
                <label className="text-xs text-slate-700 font-bold uppercase mb-1 block tracking-wide">Celular o usuario de WhatsApp *</label>
                {/* Texto y no `tel`: el teclado de números no tiene @, y un
                    usuario de WhatsApp lo lleva. */}
                <input
                  type="text"
                  placeholder="Ej. 3001234567 o @usuario"
                  value={newContactPhone}
                  onChange={e => setNewContactPhone(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="w-full bg-slate-50 text-slate-900 font-semibold p-3 rounded-xl outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition text-sm placeholder-slate-400"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Si te escribe desde un usuario de WhatsApp y no ves su número, pon el usuario: al compartirle algo, WhatsApp te deja elegir su chat.
                </p>
              </div>
              <div>
                <label className="text-xs text-slate-700 font-bold uppercase mb-1 block tracking-wide">Correo (opcional)</label>
                <input
                  type="email"
                  placeholder="Ej. juan@correo.com"
                  value={newContactEmail}
                  onChange={e => setNewContactEmail(e.target.value)}
                  className="w-full bg-slate-50 text-slate-900 font-semibold p-3 rounded-xl outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition text-sm placeholder-slate-400"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Si ya tiene cuenta en Worky, con su correo queda vinculado al guardarlo. Si no lo tienes, déjalo vacío.
                </p>
              </div>
              <div>
                <label className="text-xs text-slate-700 font-bold uppercase mb-1 block tracking-wide">Documento (opcional)</label>
                {/* Texto libre: un NIT lleva guion y dígito de verificación. */}
                <input
                  type="text"
                  placeholder="Cédula, NIT o RUT"
                  value={newContactDocumento}
                  onChange={e => setNewContactDocumento(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="w-full bg-slate-50 text-slate-900 font-semibold p-3 rounded-xl outline-none border border-slate-200 focus:border-blue-500 focus:bg-white transition text-sm placeholder-slate-400"
                />
              </div>
              <button
                onClick={handleCreateContact}
                disabled={!newContactName.trim() || !newContactPhone.trim()}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 rounded-xl font-bold mt-2 hover:shadow-lg transition shadow-md shadow-blue-500/25 disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed active:scale-[0.99]"
              >
                Guardar Contacto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Search Modal */}
      <UserSearchModal
        isOpen={showUserSearchModal}
        onClose={() => setShowUserSearchModal(false)}
        onSearch={handleSearchUser}
        onAddContact={handleAddContactFromSearch}
      />

      {showContactos && (
        <DirectorioContactos
          contacts={contacts}
          onClose={() => setShowContactos(false)}
          onOpenChat={(id) => { setShowContactos(false); seleccionarContacto(id); setMobileTab('chats'); }}
          onNewContact={() => {
            setShowContactos(false);
            setNewContactName('');
            setNewContactPhone('');
            setNewContactRole('client');
            setShowNewContactModal(true);
          }}
        />
      )}

      {showOpiniones && (
        <OpinionesModal
          onClose={() => setShowOpiniones(false)}
          onCompartirQr={() => { setShowOpiniones(false); setShowCatalogShare(true); }}
        />
      )}

      {showAvisos && (
        <PublicarAvisoModal
          onClose={() => setShowAvisos(false)}
          esAdmin={userProfile?.isAdmin}
          isPro={userProfile?.isPro}
          trialEndsAt={userProfile?.trialEndsAt}
          subscriptionEndsAt={userProfile?.subscriptionEndsAt}
          onCompartirQr={() => { setShowAvisos(false); setShowCatalogShare(true); }}
        />
      )}

      {showTiendas && (
        <TiendasGuardadas
          onClose={() => setShowTiendas(false)}
          onAbrirChat={(idTienda) => {
            // Solo si ya es un contacto suyo. Si no, el modal manda a la
            // invitación, que es lo que crea el contacto y abre el chat.
            const contacto = contacts.find(c => c.id === idTienda);
            if (!contacto) return false;
            setSelectedContactId(idTienda);
            setShowFinancials(false);
            setMobileTab('chats');
            return true;
          }}
        />
      )}

      {showWallet && (
        <WalletModal
          accounts={paymentAccounts}
          savedAccounts={savedAccounts}
          onClose={() => setShowWallet(false)}
          onSendDetails={selectedContactId ? handleSendWalletDetails : undefined}
          onSavePaymentAccount={handleSavePaymentAccount}
          onDeletePaymentAccount={handleDeletePaymentAccount}
          onSaveThirdPartyAccount={handleSaveThirdPartyAccount}
          onDeleteThirdPartyAccount={handleDeleteThirdPartyAccount}
        />
      )}

      {showAdminPanel && userProfile?.isAdmin && (
        <AdminPanel onClose={() => setShowAdminPanel(false)} />
      )}

      {/* «Confirmando tu pago…» al volver de Wompi (o mientras se paga dentro de la app) */}
      <PagoDeVuelta />
      <AvisoVerificarCorreo />
      {showPlanes && (() => {
        const fin = userProfile?.trialEndsAt ? new Date(userProfile.trialEndsAt).getTime() : null;
        const dias = fin && fin > Date.now() ? Math.ceil((fin - Date.now()) / 86_400_000) : null;
        return <PlanesModal onClose={() => setShowPlanes(false)} diasDePrueba={dias} />;
      })()}

      {showProfileEditor && userProfile && (
        <ProfileEditor
          userProfile={userProfile}
          onSave={handleSaveProfile}
          onClose={() => setShowProfileEditor(false)}
          esAnonimo={esAnonimo}
          onCompletarRegistro={completarRegistro}
        />
      )}

      {showSignaturePad && (
        <SignaturePad
          onSave={handleSaveSignature}
          onClose={() => setShowSignaturePad(false)}
          currentSignature={digitalSignature}
        />
      )}

      {/* Gantt Chart Modal */}
      {showGanttChart && (
        <GanttChart
          contacts={contacts}
          onClose={() => {
            setShowGanttChart(false);
            setSelectedGanttProjectId(undefined);
          }}
          selectedProjectId={selectedGanttProjectId}
          onUpdateProject={handleUpdateProjectWithPhases}
        />
      )}

      {/* Groups Manager Modal */}
      {showGroupsManager && (
        <GroupsManager
          groups={groups}
          contacts={contacts}
          onClose={() => setShowGroupsManager(false)}
          onCreateGroup={handleCreateGroup}
          onUpdateGroup={handleUpdateGroup}
          onDeleteGroup={handleDeleteGroup}
          onSelectGroup={handleSelectGroup}
        />
      )}

      {/* Group Chat Window */}
      {selectedGroupId && !showGroupsManager && (() => {
        const selectedGroup = groups.find(g => g.id === selectedGroupId);
        if (!selectedGroup) return null;
        return (
          <div className="fixed inset-0 z-[90] bg-slate-900">
            <GroupChatWindow
              group={selectedGroup}
              messages={groupMessages[selectedGroupId] || []}
              contacts={contacts}
              activeSubGroupId={selectedSubGroupId || undefined}
              onSendMessage={handleSendGroupMessage}
              onBack={() => {
                setSelectedGroupId(null);
                setSelectedSubGroupId(null);
              }}
              onOpenGroupSettings={() => setShowGroupsManager(true)}
              onSelectSubGroup={(subGroupId) => setSelectedSubGroupId(subGroupId)}
            />
          </div>
        );
      })()}

      {/* Catalog Manager Modal */}
      {showCatalogManager && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl max-h-[90vh] overflow-hidden flex flex-col animate-scale-in">
            <div className="bg-gradient-to-r from-purple-500 to-purple-600 p-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <i className="fa-solid fa-box-open text-white text-xl"></i>
                </div>
                <h2 className="text-white text-xl font-bold">Catálogo de Productos</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowCatalogShare(true)}
                  title="Compartir catálogo con QR"
                  className="bg-white/20 hover:bg-white/30 text-white px-3 py-2 rounded-xl font-bold text-sm transition flex items-center gap-2"
                >
                  <i className="fa-solid fa-qrcode"></i>
                  <span className="hidden sm:inline">Compartir</span>
                </button>
              <button onClick={() => { setShowCatalogManager(false); setCatalogView('folders'); setSelectedCategory(null); setEditingProduct(null); setNewProductName(''); setNewProductPrice(''); setNewProductStock(''); setNewProductDescription(''); setNewProductImage(''); setNewProductImages([]); setNewProductCategory(''); setNewProductVideo(''); setNewCategoryName(''); setNewCategoryIcon('fa-box'); setNewCategoryCoverImage(''); setShowCategoryForm(false); }} className="text-white/80 hover:text-white text-2xl">
                <i className="fa-solid fa-times"></i>
              </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">

              {/* Productos que aún llevan las fotos dentro del dato: son los
                  que hacen que el catálogo tarde en abrir. Se ofrece pasarlas
                  a Storage, que es lo que ya hacen los nuevos. */}
              {productosPesados.length > 0 && (
                <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 flex-wrap">
                  <i className="fa-solid fa-gauge-high text-amber-500 text-lg"></i>
                  <div className="flex-1 min-w-[180px]">
                    <p className="text-sm font-semibold text-amber-900">
                      {productosPesados.length} {productosPesados.length === 1 ? 'producto guarda sus fotos' : 'productos guardan sus fotos'} dentro del dato
                    </p>
                    <p className="text-xs text-amber-700">
                      Por eso el catálogo tarda en abrir. Aligerarlos las mueve a la nube y no cambia nada de lo que ves.
                    </p>
                  </div>
                  <button
                    onClick={handleAligerarFotos}
                    disabled={aligerando}
                    className="bg-amber-500 text-white px-4 py-2 rounded-lg font-bold text-sm hover:bg-amber-600 transition disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {aligerando ? (
                      <><i className="fa-solid fa-circle-notch fa-spin mr-2"></i>Aligerando…</>
                    ) : 'Aligerar'}
                  </button>
                </div>
              )}

              {/* Volver: solo si hay carpetas a las que volver. */}
              {vistaDelCatalogo === 'products' && hayCarpetas && (
                <button
                  onClick={() => {
                    // Desde una subcarpeta se vuelve a su carpeta, no al principio.
                    if (volverASuMadre && catSeleccionada?.parentId) {
                      setSelectedCategory(catSeleccionada.parentId);
                      setNewProductCategory(catSeleccionada.parentId);
                    } else {
                      setCatalogView('folders');
                      setSelectedCategory(null);
                    }
                    cerrarFormularioCarpeta();
                    setShowProductForm(false); setEditingProduct(null); setNewProductName(''); setNewProductPrice(''); setNewProductStock(''); setNewProductDescription(''); setNewProductImage(''); setNewProductImages([]); setNewProductVideo('');
                  }}
                  className="mb-4 text-purple-700 hover:text-purple-800 font-bold text-base flex items-center gap-2 py-2"
                >
                  <i className="fa-solid fa-arrow-left"></i>
                  {madreSeleccionada ? `Volver a «${madreSeleccionada.name}»` : 'Volver a mis carpetas'}
                </button>
              )}

              {vistaDelCatalogo === 'folders' ? (
                <>
                  <div className="mb-6">
                    <h3 className="font-bold text-slate-900 text-2xl mb-4">Mis productos</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                      <button
                        onClick={agregarProductoSinCarpeta}
                        className="bg-purple-600 text-white py-4 rounded-xl text-lg font-bold hover:bg-purple-700 transition shadow-md flex items-center justify-center gap-2"
                      >
                        <i className="fa-solid fa-plus"></i> Agregar producto
                      </button>
                      <button
                        onClick={() => (showCategoryForm ? cerrarFormularioCarpeta() : abrirFormularioNuevaCarpeta())}
                        className="bg-white text-purple-700 border-2 border-purple-300 py-4 rounded-xl text-lg font-bold hover:bg-purple-50 transition flex items-center justify-center gap-2"
                      >
                        <i className="fa-solid fa-folder-plus"></i> Nueva carpeta
                      </button>
                    </div>

                    {showCategoryForm && renderFormularioCarpeta()}

                    <button
                      onClick={() => { setSelectedCategory(null); setNewProductCategory(''); setCatalogView('products'); }}
                      className="mb-4 text-base font-semibold text-purple-700 underline underline-offset-4"
                    >
                      Ver todos mis productos ({products.length})
                    </button>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {productosSinCarpeta.length > 0 && (
                        <TarjetaCarpeta
                          nombre="Sin carpeta"
                          fotos={productosSinCarpeta.slice(0, 4).map(p => p.image)}
                          icono="fa-box-open"
                          productos={productosSinCarpeta.length}
                          onAbrir={() => { setSelectedCategory(SIN_CARPETA); setNewProductCategory(''); setCatalogView('products'); cerrarFormularioCarpeta(); }}
                        />
                      )}
                      {carpetasPrincipales(categories).map(renderTarjetaCarpeta)}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Qué está abierto: el nombre, cuántos productos hay y, si es una
                      carpeta, lo que se puede hacer con ella, con las palabras escritas. */}
                  <div className="mb-5">
                    <h3 className="font-bold text-slate-900 text-2xl leading-tight">{nombreAbierto}</h3>
                    <p className="text-base text-slate-600 mt-1">
                      {productosAbiertos.length === 0
                        ? 'Aún no hay productos aquí'
                        : `${productosAbiertos.length} ${productosAbiertos.length === 1 ? 'producto' : 'productos'}`}
                    </p>
                    {catSeleccionada && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => handleEditCategory(catSeleccionada)}
                          className="px-4 py-2.5 rounded-lg text-base font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                        >
                          <i className="fa-solid fa-pen mr-2 text-slate-500"></i>Cambiar nombre o foto
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(catSeleccionada.id)}
                          className="px-4 py-2.5 rounded-lg text-base font-semibold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50"
                        >
                          <i className="fa-solid fa-trash mr-2"></i>Borrar carpeta
                        </button>
                      </div>
                    )}
                    {showCategoryForm && editingCategory && <div className="mt-3">{renderFormularioCarpeta()}</div>}
                    {!hayCarpetas && !showCategoryForm && (
                      <button
                        onClick={() => abrirFormularioNuevaCarpeta()}
                        className="mt-3 text-base font-semibold text-purple-700 underline underline-offset-4"
                      >
                        Ordenar mis productos en carpetas
                      </button>
                    )}
                    {!hayCarpetas && showCategoryForm && !editingCategory && <div className="mt-3">{renderFormularioCarpeta()}</div>}
                  </div>

                  {/* Add/Edit Product Form */}
                  {showProductForm && (
                    <div className="bg-slate-50 rounded-xl p-6 mb-6 border border-slate-200">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                          <i className="fa-solid fa-plus-circle text-purple-500"></i>
                          {editingProduct ? 'Editar Producto' : 'Agregar Producto'}
                        </h3>
                        <button
                          onClick={() => {
                            setShowProductForm(false);
                            setEditingProduct(null);
                            setNewProductName('');
                            setNewProductPrice('');
                            setNewProductStock('');
                            setNewProductDescription('');
                            setNewProductImage('');
                            setNewProductImages([]);
                            setNewProductVideo('');
                          }}
                          className="text-slate-400 hover:text-slate-600 text-xl"
                        >
                          <i className="fa-solid fa-times"></i>
                        </button>
                      </div>

                      <div className="grid md:grid-cols-2 gap-4 mb-4">
                        <input
                          type="text"
                          placeholder="Nombre del producto"
                          value={newProductName}
                          onChange={e => setNewProductName(e.target.value)}
                          className="bg-white p-3 rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 outline-none"
                        />
                        {/* El mismo campo de dinero de las cotizaciones: con el
                            signo de pesos y los miles puestos al teclear. Antes
                            era un input a secas, y el precio se escribía sin
                            ninguna señal de que fueran pesos. */}
                        <CurrencyInput
                          value={newProductPrice}
                          onCommit={setNewProductPrice}
                          placeholder="Precio (opcional)"
                          symbol
                          className="bg-white p-3 rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 outline-none w-full"
                        />
                      </div>

                      <div className="grid md:grid-cols-2 gap-4 mb-4">
                        <input
                          type="number"
                          placeholder="Stock disponible"
                          value={newProductStock}
                          onChange={e => setNewProductStock(e.target.value)}
                          className="bg-white p-3 rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 outline-none"
                        />
                        <div className="relative">
                          <select
                            value={newProductCategory}
                            onChange={e => setNewProductCategory(e.target.value)}
                            // appearance-none: iOS pintaba su propio indicador
                            // encima del nuestro y quedaban dos superpuestos.
                            // La flecha se dibuja aquí abajo.
                            className="bg-white p-3 pr-10 rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 outline-none w-full appearance-none"
                            style={newProductCategory ? {
                              backgroundColor: categories.find(c => c.id === newProductCategory)?.color + '20',
                              borderColor: categories.find(c => c.id === newProductCategory)?.color,
                              fontWeight: '600'
                            } : {}}
                          >
                            <option value="">Sin carpeta</option>
                            {carpetasEnOrden(categories).map(cat => (
                              <option key={cat.id} value={cat.id}>{etiquetaDeCarpeta(cat, categories)}</option>
                            ))}
                          </select>
                          {/* Solo la flecha. El icono de la carpeta se pintaba
                              también aquí, pero es una fuente de iconos que el
                              teléfono no siempre trae: en iOS salían unas rayas
                              y en Android un cuadrado vacío al lado de la
                              flecha. El nombre de la carpeta ya se lee dentro
                              del propio campo. */}
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                            <i className="fa-solid fa-chevron-down text-slate-400 text-xs"></i>
                          </div>
                        </div>
                      </div>

                      <div className="mb-4">
                        <textarea
                          placeholder="Descripción"
                          value={newProductDescription}
                          onChange={e => setNewProductDescription(e.target.value)}
                          className="w-full bg-white p-3 rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 outline-none resize-none"
                          rows={2}
                        />
                      </div>

                      <div className="mb-4">
                        <label className="block text-sm font-semibold text-slate-600 mb-2">
                          Video del producto
                          <span className="text-xs text-slate-400 ml-2">(opcional, pega un enlace)</span>
                        </label>
                        <input
                          type="url"
                          inputMode="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          placeholder="https://www.youtube.com/watch?v=…"
                          value={newProductVideo}
                          onChange={e => setNewProductVideo(e.target.value)}
                          className="w-full bg-white p-3 rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 outline-none"
                        />
                        {newProductVideo.trim() && (() => {
                          const v = analizarVideo(newProductVideo.trim());
                          return v
                            ? <p className="text-xs text-emerald-600 mt-1">Video de {NOMBRE_DE_PLATAFORMA[v.plataforma]} reconocido. Tus clientes lo verán como «Ver video» en el catálogo.</p>
                            : <p className="text-xs text-rose-600 mt-1">{MENSAJE_DE_VIDEO}</p>;
                        })()}
                      </div>

                      <div className="mb-4">
                        <label className="block text-sm font-semibold text-slate-600 mb-2">
                          Imágenes del Producto
                          <span className="text-xs text-slate-400 ml-2">(Puedes subir múltiples fotos)</span>
                          {newProductImages.length > 0 && (
                            <span className="ml-2 text-xs font-bold text-purple-600">
                              {newProductImages.length} {newProductImages.length === 1 ? 'imagen' : 'imágenes'} cargada{newProductImages.length !== 1 ? 's' : ''}
                            </span>
                          )}
                        </label>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.accept = 'image/*';
                              input.capture = 'environment' as any;
                              input.multiple = true;
                              input.onchange = handleProductMultipleImagesUpload as any;
                              input.click();
                            }}
                            className="flex-1 bg-purple-50 text-purple-600 py-2 px-4 rounded-lg border border-purple-200 font-semibold hover:bg-purple-100 transition"
                          >
                            <i className="fa-solid fa-camera mr-2"></i> Cámara
                          </button>
                          <button
                            onClick={() => {
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.accept = 'image/*';
                              input.multiple = true;
                              input.onchange = handleProductMultipleImagesUpload as any;
                              input.click();
                            }}
                            className="flex-1 bg-pink-50 text-pink-600 py-2 px-4 rounded-lg border border-pink-200 font-semibold hover:bg-pink-100 transition"
                          >
                            <i className="fa-solid fa-image mr-2"></i> Galería
                          </button>
                        </div>

                        {/* Preview de imágenes */}
                        <div className="mt-3">
                          {newProductImages.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {newProductImages.map((img, idx) => (
                                <div key={idx} className="relative inline-block group">
                                  <img
                                    src={img}
                                    alt={`Preview ${idx + 1}`}
                                    onClick={() => { setViewingImage(img); setViewingImageIndex(idx); }}
                                    className="w-24 h-24 rounded-lg object-cover border-2 border-slate-200 cursor-pointer hover:border-purple-500 transition"
                                  />
                                  <div
                                    onClick={() => { setViewingImage(img); setViewingImageIndex(idx); }}
                                    className="absolute inset-0 bg-black/0 hover:bg-black/20 rounded-lg transition cursor-pointer flex items-center justify-center"
                                  >
                                    <i className="fa-solid fa-search-plus text-white text-2xl opacity-0 group-hover:opacity-100 transition"></i>
                                  </div>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleRemoveProductImage(idx); }}
                                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600 z-10"
                                  >
                                    <i className="fa-solid fa-times"></i>
                                  </button>
                                  {idx === 0 && (
                                    <div className="absolute bottom-1 left-1 bg-purple-600 text-white text-xs px-2 py-0.5 rounded font-semibold">
                                      Principal
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-4 bg-slate-50 rounded-lg border-2 border-dashed border-slate-200">
                              <i className="fa-solid fa-images text-slate-300 text-3xl mb-2"></i>
                              <p className="text-xs text-slate-400">No hay imágenes cargadas</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Reducción de las fotos: es lo primero que ocurre al
                          elegirlas, y sin avisar parecía que no pasaba nada. */}
                      {fotosProcesando > 0 && (
                        <div className="mb-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                          <div className="flex items-center gap-3">
                            <i className="fa-solid fa-circle-notch fa-spin text-slate-500"></i>
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-slate-700">
                                Preparando {fotosProcesando} {fotosProcesando === 1 ? 'foto' : 'fotos'}…
                              </p>
                              <p className="text-xs text-slate-500">Se aligeran para que el producto se guarde rápido</p>
                            </div>
                          </div>
                        </div>
                      )}

                      <button
                        onClick={handleSaveProduct}
                        disabled={guardandoProducto || fotosProcesando > 0}
                        className="w-full bg-purple-600 text-white py-3 rounded-lg font-bold hover:bg-purple-700 transition shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {guardandoProducto ? (
                          <><i className="fa-solid fa-circle-notch fa-spin mr-2"></i>Guardando las fotos…</>
                        ) : (
                          <><i className="fa-solid fa-save mr-2"></i>{editingProduct ? 'Actualizar Producto' : 'Guardar Producto'}</>
                        )}
                      </button>

                      {editingProduct && (
                        <button
                          onClick={() => { setEditingProduct(null); setNewProductName(''); setNewProductPrice(''); setNewProductStock(''); setNewProductDescription(''); setNewProductImage(''); setNewProductImages([]);setShowProductForm(false); }}
                          className="w-full bg-slate-200 text-slate-600 py-2 rounded-lg font-semibold hover:bg-slate-300 transition mt-2"
                        >
                          Cancelar Edición
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {/* Add Product Button.
                        La carpeta abierta entra ya elegida en el formulario. Sin
                        eso el producto se guardaba sin categoría —el campo se
                        vacía después de cada guardado— y desaparecía de la
                        carpeta donde se acababa de subir, para reaparecer en el
                        listado general. */}
                    <button
                      onClick={() => { setNewProductCategory(carpetaParaProductoNuevo(selectedCategory)); setShowProductForm(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="aspect-square bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border-2 border-dashed border-purple-300 hover:border-purple-500 hover:from-purple-100 hover:to-pink-100 transition flex flex-col items-center justify-center gap-2 group"
                    >
                      <div className="w-16 h-16 rounded-full bg-purple-500 group-hover:bg-purple-600 transition flex items-center justify-center">
                        <i className="fa-solid fa-plus text-white text-2xl"></i>
                      </div>
                      <span className="text-sm font-semibold text-purple-600 group-hover:text-purple-700">Nuevo Producto</span>
                    </button>

                    {/* Products */}
                    {productosAbiertos
                      .map(product => (
                        <div
                          key={product.id}
                          className="aspect-square bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-lg transition group relative cursor-pointer"
                          onClick={() => {
                            setViewingProduct(product);
                            if (product.images && product.images.length > 0) {
                              setViewingImage(product.images[0]);
                              setViewingImageIndex(0);
                            } else {
                              setViewingImage(product.image);
                              setViewingImageIndex(0);
                            }
                          }}
                        >
                          {/* loading="lazy": las miniaturas se piden solo cuando entran en
                              pantalla, en vez de todas de golpe. El fondo gris hace de hueco
                              mientras llega, para que no parezca que la foto se perdió. */}
                          <img
                            src={product.image}
                            alt={product.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover bg-slate-100"
                          />

                          {/* Hover Overlay */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition flex flex-col justify-end p-3">
                            <h4 className="font-bold text-white text-sm mb-1 truncate">{product.name}</h4>
                            <div className="text-white font-bold text-xs">
                              {mostrarPrecio(product.price)}
                            </div>
                            {product.stock !== undefined && (
                              <div className="text-white/80 text-xs mt-1">Stock: {product.stock}</div>
                            )}
                            {product.images && product.images.length > 1 && (
                              <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-full">
                                <i className="fa-solid fa-images mr-1"></i>
                                {product.images.length}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons — visibles siempre en móvil: aparecían solo al
                              pasar el ratón, y en un teléfono no hay ratón, así que editar y
                              borrar un producto era imposible desde el móvil. */}
                          <div className="absolute top-2 left-2 flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleEditProduct(product); setShowProductForm(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                              className="w-8 h-8 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition flex items-center justify-center shadow-lg"
                            >
                              <i className="fa-solid fa-edit text-xs"></i>
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDeleteProduct(product.id); }}
                              className="w-8 h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition flex items-center justify-center shadow-lg"
                            >
                              <i className="fa-solid fa-trash text-xs"></i>
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>

                  {productosAbiertos.length === 0 && (
                    <div className="text-center py-10 text-slate-500">
                      <i className="fa-solid fa-box-open text-5xl mb-3 opacity-30"></i>
                      <p className="font-semibold text-base">Aún no hay productos aquí</p>
                      <p className="text-sm">Toca «Nuevo Producto» para agregar el primero</p>
                    </div>
                  )}

                  {/* Las carpetas de adentro van al final: lo que se viene a hacer
                      aquí son los productos. Solo dentro de una carpeta principal. */}
                  {catSeleccionada && !volverASuMadre && (
                    <div className="mt-8 pt-5 border-t border-slate-200">
                      {subcarpetasDe(categories, catSeleccionada.id).length > 0 && (
                        <>
                          <h3 className="font-bold text-slate-800 text-lg mb-3">
                            Carpetas dentro de «{catSeleccionada.name}»
                          </h3>
                          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {subcarpetasDe(categories, catSeleccionada.id).map(renderTarjetaCarpeta)}
                          </div>
                        </>
                      )}
                      {showCategoryForm && !editingCategory && newCategoryParent === catSeleccionada.id ? (
                        <div className="mt-4">{renderFormularioCarpeta()}</div>
                      ) : (
                        <button
                          onClick={() => abrirFormularioNuevaCarpeta(catSeleccionada.id)}
                          className="mt-4 text-base font-semibold text-purple-700 underline underline-offset-4"
                        >
                          <i className="fa-solid fa-plus mr-2 no-underline"></i>
                          Crear una carpeta dentro de «{catSeleccionada.name}»
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <CatalogShareModal
            show={showCatalogShare}
            onClose={() => setShowCatalogShare(false)}
            profile={userProfile}
            products={products}
            categories={categories}
          />
        </div>
      )}

      {/* El QR también se abre desde el Inicio, sin pasar por el administrador del
          catálogo. Con el administrador abierto sale el de arriba, que ya vive
          dentro de él; nunca hay dos a la vez. */}
      {!showCatalogManager && showCatalogShare && (
        <div className="fixed inset-0 z-50">
          <CatalogShareModal
            show={showCatalogShare}
            onClose={() => setShowCatalogShare(false)}
            profile={userProfile}
            products={products}
            categories={categories}
          />
        </div>
      )}

      {/* Image Viewer Modal */}
      {viewingImage && (
        <div
          className="fixed inset-0 bg-black/90 z-[60] flex items-center justify-center p-4 animate-fade-in"
          onClick={() => { setViewingImage(null); setViewingProduct(null); }}
        >
          <button
            onClick={() => { setViewingImage(null); setViewingProduct(null); }}
            className="absolute top-4 right-4 w-12 h-12 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center text-xl transition z-10"
          >
            <i className="fa-solid fa-times"></i>
          </button>

          {/* Navigation for product images or form images */}
          {((viewingProduct?.images && viewingProduct.images.length > 1) || newProductImages.length > 1) && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const images = viewingProduct?.images || newProductImages;
                  const newIndex = viewingImageIndex > 0 ? viewingImageIndex - 1 : images.length - 1;
                  setViewingImageIndex(newIndex);
                  setViewingImage(images[newIndex]);
                }}
                className="absolute left-4 w-12 h-12 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center text-xl transition z-10"
              >
                <i className="fa-solid fa-chevron-left"></i>
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const images = viewingProduct?.images || newProductImages;
                  const newIndex = viewingImageIndex < images.length - 1 ? viewingImageIndex + 1 : 0;
                  setViewingImageIndex(newIndex);
                  setViewingImage(images[newIndex]);
                }}
                className="absolute right-4 w-12 h-12 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center text-xl transition z-10"
              >
                <i className="fa-solid fa-chevron-right"></i>
              </button>
            </>
          )}

          <div className="max-w-5xl max-h-[90vh] relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={viewingImage}
              alt="Vista completa"
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
            />

            {/* Image counter and product info */}
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex flex-col items-center gap-2">
              {((viewingProduct?.images && viewingProduct.images.length > 1) || newProductImages.length > 1) && (
                <div className="bg-black/50 text-white px-4 py-2 rounded-full text-sm">
                  {viewingImageIndex + 1} / {(viewingProduct?.images || newProductImages).length}
                </div>
              )}
              {viewingProduct && (
                <div className="bg-black/70 text-white px-4 py-2 rounded-lg text-center">
                  <div className="font-bold">{viewingProduct.name}</div>
                  <div className="text-sm text-purple-300">
                    {mostrarPrecio(viewingProduct.price)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Documents Manager Modal */}
      {showDocuments && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white w-full max-w-3xl rounded-2xl shadow-xl max-h-[90vh] overflow-hidden flex flex-col animate-scale-in">
            <div className="p-6 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center text-white shadow-md shadow-blue-500/30">
                  <i className="fa-solid fa-folder-open"></i>
                </div>
                <h2 className="text-slate-900 text-xl font-bold">Mis Documentos</h2>
              </div>
              <button onClick={() => setShowDocuments(false)} className="text-slate-400 hover:text-slate-700 transition bg-slate-100 hover:bg-slate-200 w-9 h-9 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {/* Logo Upload Section */}
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-6 mb-6 border border-purple-200">
                <div className="flex items-center gap-4">
                  <div className="flex-shrink-0">
                    {businessLogo ? (
                      <div className="w-24 h-24 rounded-lg border-2 border-purple-300 bg-white p-2 flex items-center justify-center overflow-hidden">
                        <img src={businessLogo} alt="Logo" className="max-w-full max-h-full object-contain" />
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-lg border-2 border-dashed border-purple-300 bg-white flex items-center justify-center">
                        <i className="fa-solid fa-image text-purple-300 text-3xl"></i>
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-slate-800 mb-1">Logo de tu Negocio</h3>
                    <p className="text-sm text-slate-600 mb-3">Este logo aparecerá en tus cotizaciones, facturas y cuentas de cobro</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.onchange = handleLogoUpload as any;
                          input.click();
                        }}
                        className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
                      >
                        <i className="fa-solid fa-upload"></i>
                        {businessLogo ? 'Cambiar Logo' : 'Subir Logo'}
                      </button>
                      {businessLogo && (
                        <button
                          onClick={() => setBusinessLogo('')}
                          className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
                        >
                          <i className="fa-solid fa-trash"></i>
                          Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Signature Section */}
              <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-6 mb-6 border border-indigo-200">
                <div className="flex items-center gap-4">
                  <div className="flex-shrink-0">
                    {digitalSignature ? (
                      <div className="w-32 h-20 rounded-lg border-2 border-indigo-300 bg-white p-2 flex items-center justify-center overflow-hidden">
                        <img src={digitalSignature} alt="Firma" className="max-w-full max-h-full object-contain" />
                      </div>
                    ) : (
                      <div className="w-32 h-20 rounded-lg border-2 border-dashed border-indigo-300 bg-white flex items-center justify-center">
                        <i className="fa-solid fa-signature text-indigo-300 text-2xl"></i>
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-slate-800 mb-1">Firma Digital</h3>
                    <p className="text-sm text-slate-600 mb-3">Tu firma aparecerá en facturas, cuentas de cobro y cotizaciones</p>
                    <div className="flex gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowSignaturePad(true);
                        }}
                        className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
                      >
                        <i className="fa-solid fa-pen"></i>
                        {digitalSignature ? 'Dibujar Nueva' : 'Dibujar Firma'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/png,image/jpeg';
                          input.onchange = handleSignatureUpload as any;
                          input.click();
                        }}
                        className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
                      >
                        <i className="fa-solid fa-upload"></i>
                        {digitalSignature ? 'Subir Otra' : 'Subir Firma'}
                      </button>
                      {digitalSignature && (
                        <button
                          onClick={() => setDigitalSignature('')}
                          className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2"
                        >
                          <i className="fa-solid fa-trash"></i>
                          Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Upload Button */}
              <button
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'application/pdf,image/*';
                  input.onchange = handleDocumentUpload as any;
                  input.click();
                }}
                className="w-full bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-dashed border-blue-300 rounded-xl p-8 hover:border-blue-500 hover:from-blue-100 hover:to-indigo-100 transition mb-6 group"
              >
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 rounded-full bg-blue-500 group-hover:bg-blue-600 transition flex items-center justify-center">
                    <i className="fa-solid fa-upload text-white text-2xl"></i>
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-slate-800 text-lg">Subir Documento o Imagen</p>
                    <p className="text-sm text-slate-500 mt-1">PDF (RUT, Cámara de Comercio, Cédula) o Imagen (Logo, Firma, etc.)</p>
                  </div>
                </div>
              </button>

              {/* Documents List */}
              <div className="space-y-3">
                {documents.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <i className="fa-solid fa-file-pdf text-6xl mb-4 opacity-20"></i>
                    <p className="font-semibold">No hay documentos guardados</p>
                    <p className="text-sm mt-1">Sube tu primer documento PDF</p>
                  </div>
                ) : (
                  documents.map(doc => (
                    <div key={doc.id} className="bg-slate-50 rounded-xl p-4 border border-slate-200 hover:shadow-md transition">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-lg bg-red-500 flex items-center justify-center flex-shrink-0">
                          <i className="fa-solid fa-file-pdf text-white text-xl"></i>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-slate-800 truncate">{doc.name}</h4>
                          <div className="flex items-center gap-3 mt-1 mb-2">
                            <span className="text-xs font-semibold text-blue-600 bg-blue-100 px-2 py-0.5 rounded">{doc.type}</span>
                            <span className="text-xs text-slate-500">
                              {doc.uploadDate.toLocaleDateString('es-ES')}
                            </span>
                          </div>

                          {/* Description */}
                          {editingDocument?.id === doc.id ? (
                            <div className="mt-2">
                              <textarea
                                value={documentDescription}
                                onChange={e => setDocumentDescription(e.target.value)}
                                placeholder="Agrega una descripción..."
                                className="w-full bg-white p-2 rounded-lg border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-sm resize-none"
                                rows={2}
                              />
                              <div className="flex gap-2 mt-2">
                                <button
                                  onClick={handleSaveDocumentDescription}
                                  className="flex-1 bg-blue-500 text-white py-1.5 rounded-lg text-xs font-semibold hover:bg-blue-600 transition"
                                >
                                  <i className="fa-solid fa-check mr-1"></i>
                                  Guardar
                                </button>
                                <button
                                  onClick={() => { setEditingDocument(null); setDocumentDescription(''); }}
                                  className="flex-1 bg-slate-300 text-slate-700 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-400 transition"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {doc.description ? (
                                <p className="text-sm text-slate-600 mt-2 bg-white p-2 rounded border border-slate-200">
                                  {doc.description}
                                </p>
                              ) : (
                                <p className="text-xs text-slate-400 italic mt-1">Sin descripción</p>
                              )}
                            </>
                          )}
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => {
                              setEditingDocument(doc);
                              setDocumentDescription(doc.description || '');
                            }}
                            className="w-10 h-10 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition flex items-center justify-center"
                            title="Editar descripción"
                          >
                            <i className="fa-solid fa-pen"></i>
                          </button>
                          <button
                            onClick={() => {
                              const newWindow = window.open();
                              if (newWindow) {
                                newWindow.document.write(`
                                  <html>
                                    <head>
                                      <title>${doc.name}</title>
                                      <style>
                                        body { margin: 0; padding: 0; }
                                        iframe { width: 100vw; height: 100vh; border: none; }
                                      </style>
                                    </head>
                                    <body>
                                      <iframe src="${doc.file}" type="application/pdf"></iframe>
                                    </body>
                                  </html>
                                `);
                                newWindow.document.close();
                              }
                            }}
                            className="w-10 h-10 bg-green-500 text-white rounded-lg hover:bg-green-600 transition flex items-center justify-center"
                            title="Ver documento"
                          >
                            <i className="fa-solid fa-eye"></i>
                          </button>
                          <a
                            href={doc.file}
                            download={doc.name}
                            className="w-10 h-10 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition flex items-center justify-center"
                            onClick={(e) => e.stopPropagation()}
                            title="Descargar"
                          >
                            <i className="fa-solid fa-download"></i>
                          </a>
                          <button
                            onClick={() => handleDeleteDocument(doc.id)}
                            className="w-10 h-10 bg-red-500 text-white rounded-lg hover:bg-red-600 transition flex items-center justify-center"
                            title="Eliminar"
                          >
                            <i className="fa-solid fa-trash"></i>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Firebase Connection Status */}
      {/* <FirebaseConnectionTest /> */}

      {/* Toast Notification Container */}
      {activeToast && (
        <div 
          onClick={() => {
            setSelectedContactId(activeToast.senderId);
            setActiveToast(null);
          }}
          className="fixed top-4 right-4 z-[999] max-w-sm w-full bg-slate-800/95 border border-slate-700/50 rounded-2xl shadow-2xl p-4 cursor-pointer backdrop-blur-md transition-all duration-300 hover:scale-[1.02] hover:border-blue-500/50 flex gap-3 animate-slide-in-right"
        >
          <div className="flex-shrink-0">
            {activeToast.avatar ? (
              <img src={activeToast.avatar} alt={activeToast.senderName} className="w-12 h-12 rounded-full object-cover border-2 border-blue-500/20" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 font-bold text-lg">
                {activeToast.senderName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="flex-grow">
            <h4 className="font-bold text-white text-sm">{activeToast.senderName}</h4>
            <p className="text-slate-300 text-xs mt-0.5 line-clamp-2">{activeToast.text}</p>
          </div>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setActiveToast(null);
            }} 
            className="flex-shrink-0 text-slate-400 hover:text-white transition w-6 h-6 rounded-full flex items-center justify-center bg-slate-700/30 self-start"
          >
            <i className="fa-solid fa-xmark text-xs"></i>
          </button>
        </div>
      )}
    </div>
  );
};

export default App;
