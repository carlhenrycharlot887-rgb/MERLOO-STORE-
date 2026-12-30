import { OrderStatus, PaymentMethod, PaymentStatus, StoreSettings } from '../types';

export const SUPER_ADMIN_EMAILS = [
  'carlhenrycharlot801@gmail.com',
  'carlhenrycharlot887@gmail.com',
] as const;
export const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'carlhenrycharlot801@gmail.com';
export const OFFICIAL_MS_LOGO_PATH =
  '/assets/aistudio/0129831a684c4ae752767a84e24b07c0_4ae2640c.jpg';
export const MERLOO_WHATSAPP_NUMBER = '+50942583603';
export const MERLOO_WHATSAPP_DIGITS = '50942583603';
export const MERLOO_WHATSAPP_MESSAGE =
  "Bonjour Merloo, je vous contacte depuis MERLOO STORE. J'aimerais avoir des informations sur vos produits.";

export function buildMerlooWhatsAppUrl(): string {
  return `https://wa.me/${MERLOO_WHATSAPP_DIGITS}?text=${encodeURIComponent(MERLOO_WHATSAPP_MESSAGE)}`;
}

export const GENERATED_ASSETS = {
  hero: '/src/assets/images/hero_merloo_editorial_1798613565166.jpg',
  promoAccessories: '/src/assets/images/promo_banner_accessoires_1798613568413.jpg',
  sacNoir: '/src/assets/images/product_sac_noir_1798613565657.jpg',
  montreMauve: '/src/assets/images/product_montre_mauve_1798613565833.jpg',
  parfumVelours: '/src/assets/images/product_parfum_velours_1798613565712.jpg',
  lunettesAtelier: '/src/assets/images/product_lunettes_atelier_1798613566656.jpg',
} as const;

/**
 * Default public storefront settings.
 * IMPORTANT: MonCash & NatCash receiving numbers and account names intentionally
 * start EMPTY so that no unverified or fabricated payment account info is ever shown.
 */
export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'MERLOO STORE',
  logoUrl: OFFICIAL_MS_LOGO_PATH,
  currency: 'HTG',
  deliveryFee: 350,
  freeDeliveryThreshold: 15000,
  moncashNumber: '',
  moncashAccountName: '',
  moncashInstructions:
    'Effectuez le transfert MonCash vers le numéro officiel affiché ci-dessus, puis saisissez votre référence de transaction exacte pour vérification par notre équipe.',
  natcashNumber: '',
  natcashAccountName: '',
  natcashInstructions:
    'Effectuez le transfert NatCash vers le numéro officiel affiché ci-dessus, puis saisissez votre référence de transaction exacte pour vérification par notre équipe.',
  heroTitle: "L'élégance essentielle, sélectionnée avec exigence.",
  heroSubtitle:
    'Découvrez nos collections exclusives de maroquinerie, parfums, montres et accessoires livrés avec soin.',
  promoTitle: 'Accessoires Signature & Éditions Choisies',
  promoSubtitle:
    'Chaque pièce est sélectionnée et préparée par MERLOO STORE avant expédition.',
  updatedBy: '',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  preparing: 'En préparation',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
};

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  moncash: 'MonCash',
  natcash: 'NatCash',
  cod: 'Paiement à la livraison',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'En attente de paiement',
  submitted: 'En cours de vérification',
  approved: 'Paiement approuvé',
  rejected: 'Paiement refusé',
  cod_pending: 'À régler à la livraison',
};

export const DEFAULT_STARTER_CATEGORIES = [
  { id: 'cat-maroquinerie', name: 'Maroquinerie', slug: 'maroquinerie', description: 'Sacs structurés et petite maroquinerie', sortOrder: 1 },
  { id: 'cat-horlogerie', name: 'Horlogerie', slug: 'horlogerie', description: 'Montres minimalistes et intemporelles', sortOrder: 2 },
  { id: 'cat-parfums', name: 'Parfums', slug: 'parfums', description: 'Eaux de parfum et fragrances de caractère', sortOrder: 3 },
  { id: 'cat-lunettes', name: 'Lunettes', slug: 'lunettes', description: 'Montures en acétate et verres teintés', sortOrder: 4 },
  { id: 'cat-accessoires', name: 'Accessoires', slug: 'accessoires', description: 'Foulards en soie, bijoux et coffrets', sortOrder: 5 },
];

export const DEFAULT_STARTER_PRODUCTS = [
  {
    id: 'prod-sac-noir-atelier',
    name: 'Sac Structuré Noir Grainé',
    categoryId: 'cat-maroquinerie',
    categoryName: 'Maroquinerie',
    price: 12500,
    compareAtPrice: 14500,
    currency: 'HTG' as const,
    description:
      'Sac à main structuré en cuir grainé noir profond avec fermoir métal brossé canon de fusil. Doublure intérieure soignée, bandoulière amovible et silhouette intemporelle conçue pour le quotidien chic.',
    primaryPhotoUrl: GENERATED_ASSETS.sacNoir,
    extraPhotos: [GENERATED_ASSETS.hero],
    isFeatured: true,
    isNewArrival: true,
    isPopular: true,
    stock: 14,
    lowStockThreshold: 4,
    sizes: ['Petit', 'Moyen', 'Grand'],
    colors: ['Noir', 'Mauve Fumé'],
  },
  {
    id: 'prod-montre-mauve-eclipse',
    name: 'Montre Éclipse Acier Brossé',
    categoryId: 'cat-horlogerie',
    categoryName: 'Horlogerie',
    price: 18900,
    compareAtPrice: 21500,
    currency: 'HTG' as const,
    description:
      'Garde-temps minimaliste au cadran noir mat souligné de reflets mauve poudré sur verre saphir. Boîtier en acier brossé fin, bracelet intégré articulé et mouvement de précision.',
    primaryPhotoUrl: GENERATED_ASSETS.montreMauve,
    extraPhotos: [],
    isFeatured: true,
    isNewArrival: true,
    isPopular: true,
    stock: 8,
    lowStockThreshold: 3,
    sizes: ['36 mm', '40 mm'],
    colors: ['Acier Sombre', 'Noir Mat'],
  },
  {
    id: 'prod-parfum-velours-mauve',
    name: 'Eau de Parfum Velours Noir',
    categoryId: 'cat-parfums',
    categoryName: 'Parfums',
    price: 9400,
    compareAtPrice: 0,
    currency: 'HTG' as const,
    description:
      'Flacon en verre fumé lourd surmonté d’un capot noir mat. Un sillage élégant mêlant ambre velouté, fleurs poudrées et bois sombres pour une tenue longue durée.',
    primaryPhotoUrl: GENERATED_ASSETS.parfumVelours,
    extraPhotos: [GENERATED_ASSETS.hero],
    isFeatured: true,
    isNewArrival: false,
    isPopular: true,
    stock: 22,
    lowStockThreshold: 5,
    sizes: ['50 ml', '100 ml'],
    colors: ['Édition Originale'],
  },
  {
    id: 'prod-lunettes-atelier-nocturne',
    name: 'Lunettes Acétate Nocturne',
    categoryId: 'cat-lunettes',
    categoryName: 'Lunettes',
    price: 6800,
    compareAtPrice: 7900,
    currency: 'HTG' as const,
    description:
      'Monture sculptée en acétate noir brillant équipée de verres dégradés teinte mauve fumé avec protection UV400. Livrée dans son étui en cuir souple.',
    primaryPhotoUrl: GENERATED_ASSETS.lunettesAtelier,
    extraPhotos: [GENERATED_ASSETS.promoAccessories],
    isFeatured: false,
    isNewArrival: true,
    isPopular: true,
    stock: 16,
    lowStockThreshold: 4,
    sizes: ['Standard'],
    colors: ['Noir / Verres Mauve', 'Noir / Fumés'],
  },
  {
    id: 'prod-coffret-soie-accessoires',
    name: 'Coffret Soie & Porte-Cartes',
    categoryId: 'cat-accessoires',
    categoryName: 'Accessoires',
    price: 8200,
    compareAtPrice: 9800,
    currency: 'HTG' as const,
    description:
      'Ensemble coordonné comprenant un foulard fluide en soie mauve poudré, un porte-cartes en cuir grainé noir et un étui protecteur rigide. Idéal pour offrir ou compléter une tenue.',
    primaryPhotoUrl: GENERATED_ASSETS.promoAccessories,
    extraPhotos: [GENERATED_ASSETS.sacNoir],
    isFeatured: true,
    isNewArrival: true,
    isPopular: false,
    stock: 3,
    lowStockThreshold: 5,
    sizes: ['Taille Unique'],
    colors: ['Mauve & Noir'],
  },
];
