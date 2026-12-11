
export enum UserStatus {
  Lead = 'Lead',
  Client = 'Cliente Activo',
  Completed = 'Finalizado',
  Archived = 'Archivado'
}

export enum ProjectStage {
  Inquiry = 'Consulta',
  Proposal = 'Propuesta',
  InProgress = 'En Progreso',
  Invoicing = 'Facturación',
  Done = 'Completado'
}

export type ContactRole = 'client' | 'supplier' | 'collaborator';

export interface UserProfileData {
  businessName: string;
  ownerName: string;
  phone: string;
  businessType: string;
  businessLogo?: string;
  profilePhoto?: string;
  username: string;
  password: string;
  email?: string;
  nit?: string;
  address?: string;
  /**
   * Dónde está el punto de venta, para quien escanea el QR y quiere ir.
   *
   * `local` es «Local 203» o «Módulo 14», y `centroComercial` el sitio que lo
   * contiene. Los dos opcionales y de texto libre: no hay forma canónica de
   * escribir un local, y hay negocios de calle y gente que trabaja desde casa.
   */
  local?: string;
  centroComercial?: string;
  /**
   * Las redes sociales del negocio, que salen como íconos en la vitrina pública.
   * Cada una es una dirección https ya limpia (ver utils/enlaces.ts).
   */
  redes?: import('./utils/enlaces').Redes;
  city?: string;
  country?: string;
  isPro?: boolean;
  /** En qué plan de pago está: 'inicial', 'pro' o 'empresa'. Sin plan de pago, no viene. */
  plan?: 'inicial' | 'pro' | 'empresa';
  trialEndsAt?: string | null;
  subscriptionEndsAt?: string | null;
  isAdmin?: boolean;
  /**
   * Las condiciones de negociación que salen por defecto en cada cotización.
   *
   * Se guardan en el perfil porque un carpintero manda las mismas siempre:
   * volver a escribir «la obra deberá garantizar la seguridad de los
   * materiales» en cada cotización es trabajo que nadie hace dos veces.
   * Se pueden retocar en una cotización concreta sin tocar esta plantilla.
   */
  condicionesCotizacion?: CondicionesCotizacion;
  /** El anticipo que se pide de costumbre, en porcentaje. */
  anticipoPorcentaje?: number;
}

export interface PaymentAccount {
  id: string;
  /**
   * Texto libre a propósito: la lista de bancos del país cambia, y encerrarla
   * en un tipo obligaba a tocar el código cada vez que aparece uno nuevo.
   * Las opciones que se ofrecen están en BANCOS_Y_PLATAFORMAS (WalletModal).
   */
  bankName: string;
  accountType: 'Ahorros' | 'Corriente' | 'Celular' | 'Llave Bre-B';
  accountNumber: string;
  holderName: string;
  color: string;
  iconClass: string;
  /**
   * QR de cobro de la cuenta, ya subido a Storage. Es la imagen que el banco
   * o la plataforma genera; Worky no la inventa. Sin ella, la cuenta de cobro
   * no enseña ningún QR.
   */
  qrImage?: string;
}

export interface ThirdPartyAccount {
  id: string;
  alias: string;
  bankName: string;
  accountNumber: string;
  accountType: string;
  holderName: string;
  documentId?: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  image: string;
  images?: string[]; // Multiple images for product
  description: string;
  stock?: number;
  categoryId?: string;
  /**
   * Un video del producto en otra plataforma (YouTube, Instagram, TikTok…).
   * Es un enlace: el video no se sube a Worky, así que no gasta espacio.
   */
  videoUrl?: string;
}

export interface ProductCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  coverImage?: string; // Imagen de portada para la carpeta
  /** De qué carpeta cuelga, si es una subcarpeta. Un solo nivel. Ver utils/carpetas.ts. */
  parentId?: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  date: Date;
  category: 'material' | 'labor' | 'other';
  projectId?: string; // Link to specific project
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  price: number;
}

export interface InvoiceData {
  id: string;
  number: string;
  clientName: string;
  /** Cédula, NIT o RUT del cliente, si el contacto lo tiene. */
  clientDocumento?: string;
  items: InvoiceItem[];
  total: number;
  date: Date;
  status: 'Pending' | 'Paid';
}

export interface ReceiptData {
  id: string;
  number: string;
  amount: number;
  concept: string;
  date: Date;
  paymentMethod: string;
  /** QR de cobro de la cuenta usada, copiado al enviar. Ver PaymentAccount. */
  qrImage?: string;
  /** De quién se recibió el pago, y su documento si el contacto lo tiene. */
  clientName?: string;
  clientDocumento?: string;
  /** El pago es a un proveedor: ahí «Recibí de» no es el contacto. */
  fromSupplier?: boolean;
}

export interface QuoteItem {
  description: string;
  quantity: number;
  price: number;
  image?: string; // Mantener para compatibilidad hacia atrás
  images?: string[]; // Nuevo: array de imágenes
  /**
   * Notas de la línea: acabados, medidas, condiciones. La cotización
   * personalizada ya los tenía y la básica no, así que todo eso acababa metido a
   * la fuerza dentro del nombre del producto.
   */
  comments?: string;
  /**
   * El desglose por tallas, cuando la línea es una prenda.
   *
   * Con él, `quantity` deja de escribirse y sale de sumar las tallas: en
   * confección un pedido no son «20 camisas», son 3 S, 8 M, 6 L y 3 XL.
   */
  tallas?: CuadroDeTallas;
}

/** Qué rejilla de tallas usa una prenda. */
export type TipoDeTalla =
  // Confección en general
  | 'letra' | 'pantalon' | 'calzado' | 'infantil'
  // Ropa deportiva. Son prendas, no rejillas de medida: un equipo compra o solo
  // camisetas, o solo pantalonetas, o el uniforme completo, y esa es la
  // pregunta que hay que hacerle. Las tallas son las mismas para todas.
  | 'camiseta' | 'pantaloneta' | 'medias' | 'uniforme';

/** Una talla del pedido: cuántas y a cuánto. */
export interface LineaDeTalla {
  talla: string;
  cantidad: number;
  /**
   * Lo que cuesta esta talla, si se sale del costo de la línea.
   *
   * Vacío significa que usa el de arriba. Existe porque una XL lleva más tela que
   * una S: con un solo precio había que elegir entre perder la diferencia o
   * cobrársela a todas.
   */
  costo?: number;
  /**
   * El número y el nombre que van estampados en esta prenda.
   *
   * Campos separados y no un texto de corrido: así salen alineados en la
   * cotización, y el cliente revisa de un vistazo que su lista está completa y
   * bien escrita. Un nombre mal impreso es una prenda perdida.
   *
   * Con nombre o número la fila es de una persona, así que la cantidad se pone
   * en 1. Se deja editable porque hay quien pide dos camisetas iguales para el
   * mismo jugador.
   */
  numero?: string;
  nombre?: string;
}

export interface CuadroDeTallas {
  activo: boolean;
  tipo: TipoDeTalla;
  /** Solo las tallas que van en el pedido, en el orden en que se añadieron. */
  lineas?: LineaDeTalla[];
  /**
   * Formato viejo, de antes de que cada talla tuviera su costo. No se escribe:
   * se lee para que las cotizaciones ya enviadas se sigan viendo igual.
   * @deprecated
   */
  cantidades?: Record<string, number>;
}

export interface QuoteData {
  id: string;
  number: string;
  clientName: string;
  clientAddress?: string;
  clientPhone?: string;
  /** Cédula, NIT o RUT del cliente, si el contacto lo tiene. */
  clientDocumento?: string;
  items: QuoteItem[];
  total: number;
  subtotal?: number;
  taxType?: 'none' | 'percentage' | 'aiu';
  taxPercentage?: number;
  taxAmount?: number;
  aiuAdmin?: number;
  aiuImprevistos?: number;
  aiuUtilidad?: number;
  aiuIva?: number;
  validUntil: Date;
  mode?: QuoteMode;
  sections?: CarpentrySection[];
  /** Cómo y dónde se paga. Va en todos los oficios. */
  formaPago?: FormaDePago;
  /** El pie de condiciones. Solo carpintería y obra. */
  condiciones?: CondicionesCotizacion;
}

// ─── Condiciones de negociación ─────────────────────────────────────────────

/**
 * Cómo se paga lo cotizado.
 *
 * La cuenta se copia aquí entera, no por referencia: si mañana se borra de la
 * libreta de datos de pago, la cotización que ya se mandó tiene que seguir
 * diciendo a dónde consignar.
 */
export interface FormaDePago {
  /** Qué parte se cobra por adelantado. El saldo es el resto. */
  anticipoPorcentaje: number;
  cuenta?: {
    bankName: string;
    accountType: string;
    accountNumber: string;
    holderName: string;
    documentId?: string;
    qrImage?: string;
  };
}

/** Un apartado del pie: se enciende, se apaga y se edita. */
export interface BloqueCondiciones {
  activo: boolean;
  titulo: string;
  /** Una línea por renglón. */
  texto: string;
}

export interface CondicionesCotizacion {
  entrega: BloqueCondiciones;
  noIncluye: BloqueCondiciones;
  suministros: BloqueCondiciones;
  garantia: BloqueCondiciones;
  notas: BloqueCondiciones;
  /**
   * Cambios y devoluciones. Solo en confección, donde es el apartado que más
   * discusiones evita: hasta cuándo se cambia una talla y quién paga el cambio
   * cuando el listado lo dio el cliente.
   */
  cambios?: BloqueCondiciones;
}

// ─── Cotización personalizada (carpintería) ─────────────────────────────────

export type QuoteMode = 'basica' | 'personalizada';

/**
 * ML, M2 y M3 se multiplican por la medida; el resto vale 1.
 * No mirar esto a ojo: usar `usaMedida()` de utils/carpentryCalculations.
 *
 * PUNTO y VIAJE se comportan igual que UND, pero salen escritos así en el
 * documento del cliente: «12 PUNTOS» se entiende y «12 UND» no.
 */
export type CarpentryUnit = 'ML' | 'M2' | 'M3' | 'UND' | 'PUNTO' | 'VIAJE' | 'GLOBAL';

/** A qué oficio pertenece una categoría. Agrupa el selector de la cotización. */
export type GremioKey = 'carpinteria' | 'obra_civil' | 'confeccion';

export type CarpentryCategoryKey =
  // Carpintería
  | 'cocinas_integrales'
  | 'closets'
  | 'puertas'
  | 'gabinetes_bano'
  | 'centros_entretenimiento'
  | 'muebles_especiales'
  // Obra blanca y remodelación
  | 'pintura_estuco'
  | 'enchapes'
  | 'drywall'
  | 'puntos_instalaciones'
  | 'demoliciones'
  | 'impermeabilizacion'
  | 'aparatos_materiales'
  // Para quien presupuesta el trabajo completo por un valor, sin medir capítulo
  // por capítulo. Sus líneas van en GLOBAL: cada una lleva su valor.
  | 'presupuesto_general'
  // Confección y moda. No se cruzan con los de obra: quien hace uniformes no
  // tiene nada que ver con quien enchapa un baño, y verse capítulos ajenos en
  // el formulario es lo que hace dudar de si la aplicación es para uno.
  | 'uniformes_empresariales'
  | 'uniformes_escolares'
  | 'ropa_deportiva'
  | 'dotacion_epp'
  | 'prendas_a_medida'
  | 'personalizacion';

/**
 * El material que lleva una línea de mano de obra.
 *
 * Va dentro del ítem y no como línea aparte porque el material se cotiza
 * *contra* un trabajo: los 80 m² de pintura son los mismos 80 m² de muro que se
 * van a pintar. Colgarlo del ítem es lo que permite sugerir la medida y ver de
 * un vistazo qué material lleva cada trabajo.
 *
 * Nace apagado: muchos maestros cobran solo la mano de obra y el material lo
 * pone el cliente.
 */
/**
 * Cómo se compra un material. No es la unidad del trabajo: la pintura se cobra
 * por m² de muro pero se compra por galones, y el cemento por bultos.
 */
export type MaterialUnit =
  | 'UND' | 'GALON' | 'CUÑETE' | 'BULTO' | 'CAJA' | 'LAMINA' | 'ROLLO'
  | 'M2' | 'ML' | 'KG' | 'LITRO';

export interface CarpentryMaterial {
  activo: boolean;
  /** Qué material es: «Vinilo Tipo 1», «Porcelanato 60x60». Opcional. */
  descripcion?: string;
  /** En qué se compra. Por defecto, la del catálogo de plantillas. */
  unit?: MaterialUnit;
  /**
   * Cuánto cubre una unidad, medido en la unidad del trabajo: un galón de
   * vinilo rinde unos 30 m² de muro. Es lo que convierte los metros del trabajo
   * en unidades de compra, y se deja editable porque cambia mucho según el
   * producto, las manos que se den y cómo esté la superficie.
   */
  rendimiento?: number;
  quantity?: number;
  unitCost?: number;
}

export interface CarpentryLineItem {
  id: string;
  description: string;
  unit: CarpentryUnit;
  material?: CarpentryMaterial;
  measure?: number; // ML o M2 (para M2 se deriva de width*height en la UI)
  width?: number;   // solo unit === 'M2'
  height?: number;  // solo unit === 'M2'
  unitCost: number;
  quantity: number;
  /** true = costo es valor de ejemplo/plantilla; el usuario aún no lo ha editado */
  isTemplate?: boolean;
  images?: string[];
  comments?: string;
  /**
   * El desglose por tallas, en los capítulos de confección.
   *
   * Cuando lo lleva, `quantity` sale de sumarlo: un pedido de uniformes no son
   * «20 camisas», son 3 S, 8 M, 6 L y 3 XL, y ese desglose es lo que se manda
   * a producción. En los capítulos de obra no aparece: un muro no tiene tallas.
   */
  tallas?: CuadroDeTallas;
}

export interface CarpentryItemGroup {
  id: string;
  label: string;
  items: CarpentryLineItem[];
}

export interface CarpentrySection {
  id: string;
  category: CarpentryCategoryKey;
  name: string;
  groups: CarpentryItemGroup[];
}

export interface CollectionAccountData {
  id: string;
  number: string;
  amount: number;
  concept: string;
  directedTo: string;
  nit?: string;
  /** Dirección del cliente al que se le cobra. */
  clientAddress?: string;
  /** Quien cobra: RUT, cédula y celular, que una cuenta de cobro pide al pie. */
  issuerRut?: string;
  issuerCedula?: string;
  issuerPhone?: string;
  bankName?: string;
  accountType?: string;
  accountNumber?: string;
  holderName?: string;
  /** QR de cobro de la cuenta elegida, copiado al enviar. Ver PaymentAccount. */
  qrImage?: string;
  date: Date;
}

export interface Message {
  id: string;
  text: string;
  sender: 'me' | 'other';
  timestamp: Date;
  type: 'text' | 'image' | 'file' | 'invoice' | 'product' | 'receipt' | 'quote' | 'collection_account' | 'payment_info' | 'expense' | 'expense_receipt';
  metadata?: any;
  isPaid?: boolean;
  paidDate?: Date;
  mediaUrl?: string;
  mediaType?: string;
  status?: 'sent' | 'delivered' | 'read'; // Estado del mensaje
}

export interface FileMetadata {
  url: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  downloadUrl?: string;
}

export interface Story {
  id: string;
  contactId: string; // 'me' or contact ID
  content: string; // Text, Image URL, or Video URL (base64)
  type: 'text' | 'image' | 'video';
  timestamp: Date;
  expiresAt: Date;
  color?: string; // Background color for text stories
  caption?: string;
}

// Fases del proyecto para el diagrama de Gantt
export enum ProjectPhaseType {
  Planning = 'Planificación',
  Design = 'Diseño',
  MaterialPurchase = 'Compra de Materiales',
  Manufacturing = 'Manufactura',
  QualityControl = 'Control de Calidad',
  Delivery = 'Entrega',
  Installation = 'Instalación',
  FinalReview = 'Revisión Final',
  Warranty = 'Garantía'
}

export interface PhaseReminder {
  id: string;
  enabled: boolean;
  type: 'before-end' | 'before-start'; // Antes del fin o antes del inicio de la fase
  amount: number; // Cantidad de tiempo
  unit: 'hours' | 'days'; // Unidad de tiempo
  notified?: boolean; // Si ya se notificó
  notifiedAt?: Date; // Cuándo se notificó
}

export interface ProjectPhase {
  id: string;
  type: ProjectPhaseType;
  name: string; // Nombre personalizado opcional
  startDate: Date;
  endDate: Date;
  progress: number; // 0-100
  status: 'pending' | 'in-progress' | 'completed' | 'delayed';
  notes?: string;
  responsible?: string;
  dependencies?: string[]; // IDs de fases que deben completarse antes
  color?: string;
  reminders?: PhaseReminder[]; // Recordatorios configurables
}

export interface Project {
  id: string;
  name: string;
  value: number;
  stage: ProjectStage;
  expenses: Expense[];
  startDate: Date;
  endDate?: Date; // Fecha estimada de finalización
  phases?: ProjectPhase[]; // Fases para el Gantt
  description?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
}

export interface Contact {
  id: string;
  clientName: string;
  alias?: string;
  avatar: string;
  phone: string;
  /**
   * Correo del cliente. Es lo que identifica a un usuario en Worky: el registro
   * es por correo y `public_info` guarda eso, así que es lo único con lo que se
   * puede reconocer a un contacto manual cuando resulta que ya tiene cuenta.
   */
  email?: string;
  /** Cédula, NIT o RUT del cliente, tal como lo escribió quien lo agregó. */
  documento?: string;
  status: UserStatus;
  role: ContactRole;
  projects: Project[]; // Array of projects per client
  lastMessage: string;
  lastMessageTime: Date;
  unreadCount: number;
  notes?: string;
}

// Tipos de grupo
export type GroupType = 'general' | 'project' | 'subgroup';

// Roles dentro de un grupo
export type GroupMemberRole = 'admin' | 'member' | 'viewer';

// Miembro de un grupo
export interface GroupMember {
  id: string;
  contactId: string;
  role: GroupMemberRole;
  joinedAt: Date;
  addedBy?: string;
}

// Subgrupo (ej: carpinteros, plomeros, etc.)
export interface SubGroup {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color: string;
  members: GroupMember[];
  createdAt: Date;
  parentGroupId: string; // ID del grupo padre
}

// Grupo principal
export interface ChatGroup {
  id: string;
  name: string;
  description?: string;
  avatar?: string;
  type: GroupType;
  projectId?: string; // Si es un grupo de proyecto
  members: GroupMember[];
  subGroups?: SubGroup[];
  createdAt: Date;
  createdBy: string;
  lastMessage?: string;
  lastMessageTime?: Date;
  unreadCount: number;
  settings?: {
    onlyAdminsCanPost?: boolean;
    onlyAdminsCanAddMembers?: boolean;
    muteNotifications?: boolean;
  };
}

// Mensaje de grupo (extiende Message)
export interface GroupMessage {
  id: string;
  groupId: string;
  subGroupId?: string; // Si el mensaje es en un subgrupo
  text: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  timestamp: Date;
  type: 'text' | 'image' | 'file' | 'system';
  metadata?: any;
  readBy?: string[]; // IDs de miembros que lo han leído
  replyTo?: string; // ID del mensaje al que responde
}

export enum AppView {
  Chat = 'Chat',
  Projects = 'Projects',
  Invoices = 'Invoices',
  Settings = 'Settings'
}
