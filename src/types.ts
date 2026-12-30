export type CurrencyCode = 'HTG' | 'USD';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'moncash' | 'natcash' | 'cod';

export type PaymentStatus =
  | 'pending'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'cod_pending';

export type AdminRoleType = 'super_admin' | 'admin';

export interface UserPublic {
  uid: string;
  displayName: string;
  photoURL: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  deliveryAddress: string;
  city: string;
  notes: string;
  updatedAt?: unknown;
}

export interface AdminRole {
  uid: string;
  name: string;
  email: string;
  role: AdminRoleType;
  invitedBy: string;
  createdAt?: unknown;
}

export interface AdminInvitation {
  id: string;
  name: string;
  email: string;
  role: 'admin';
  status: 'pending' | 'accepted' | 'revoked';
  createdBy: string;
  acceptedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  price: number;
  compareAtPrice: number;
  currency: CurrencyCode;
  description: string;
  primaryPhotoUrl: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  isPopular: boolean;
  isActive: boolean;
  stock: number;
  lowStockThreshold: number;
  sizes: string[];
  colors: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductPhoto {
  id: string;
  productId: string;
  url: string;
  alt: string;
  sortOrder: number;
  isPrimary: boolean;
  uploadedBy: string;
  createdAt?: unknown;
}

export interface ProductVariation {
  id: string;
  productId: string;
  size: string;
  color: string;
  colorHex: string;
  sku: string;
  priceOverride: number;
  stock: number;
  updatedAt?: unknown;
}

export interface InventoryRecord {
  productId: string;
  stock: number;
  reserved: number;
  lowStockThreshold: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface Favorite {
  id: string;
  userId: string;
  productId: string;
  createdAt?: unknown;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  productPhotoUrl: string;
  unitPrice: number;
  currency: CurrencyCode;
  quantity: number;
  selectedSize: string;
  selectedColor: string;
  updatedAt?: unknown;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryNotes: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  itemCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  productPhotoUrl: string;
  unitPrice: number;
  quantity: number;
  selectedSize: string;
  selectedColor: string;
  lineTotal: number;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  method: PaymentMethod;
  amount: number;
  currency: CurrencyCode;
  transactionRef: string;
  senderPhone: string;
  senderName: string;
  status: 'pending' | 'submitted' | 'approved' | 'rejected';
  reviewedBy: string;
  reviewedByName: string;
  reviewNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliveryInfo {
  orderId: string;
  userId: string;
  recipientName: string;
  phone: string;
  address: string;
  city: string;
  instructions: string;
  status: OrderStatus;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeName: string;
  logoUrl: string;
  currency: CurrencyCode;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  moncashNumber: string;
  moncashAccountName: string;
  moncashInstructions: string;
  natcashNumber: string;
  natcashAccountName: string;
  natcashInstructions: string;
  heroTitle: string;
  heroSubtitle: string;
  promoTitle: string;
  promoSubtitle: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface CustomerDirectoryItem {
  publicProfile: UserPublic;
  privateInfo: UserPrivate | null;
  orderCount: number;
  totalSpent: number;
}

export type AppView =
  | 'home'
  | 'catalog'
  | 'product'
  | 'checkout'
  | 'profile'
  | 'admin';
