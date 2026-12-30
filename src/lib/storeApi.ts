import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminInvitation,
  AdminRole,
  CartItem,
  Category,
  CurrencyCode,
  CustomerDirectoryItem,
  DeliveryInfo,
  Favorite,
  InventoryRecord,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  Product,
  ProductPhoto,
  ProductVariation,
  StoreSettings,
  UserPrivate,
  UserPublic,
} from '../types';
import {
  DEFAULT_STARTER_CATEGORIES,
  DEFAULT_STARTER_PRODUCTS,
  DEFAULT_STORE_SETTINGS,
  OFFICIAL_MS_LOGO_PATH,
  SUPER_ADMIN_EMAILS,
} from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateOrderNumber, makeSafeId, slugify, truncate } from './utils';

// -----------------------------------------------------------------------------
// Storefront Settings
// -----------------------------------------------------------------------------
export async function fetchStoreSettings(): Promise<StoreSettings> {
  const path = 'settings/public';
  try {
    const snap = await getDoc(doc(db, 'settings', 'public'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    const data = snap.data() as Partial<StoreSettings>;
    return {
      ...DEFAULT_STORE_SETTINGS,
      ...data,
      logoUrl: data.logoUrl && data.logoUrl.trim().length > 0 ? data.logoUrl : OFFICIAL_MS_LOGO_PATH,
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function saveStoreSettings(settings: Omit<StoreSettings, 'updatedAt' | 'updatedBy'>, actorUid: string): Promise<void> {
  const path = 'settings/public';
  const payload = {
    storeName: truncate(settings.storeName.trim() || 'MERLOO STORE', 80),
    logoUrl: truncate(settings.logoUrl || '', 350000),
    currency: settings.currency,
    deliveryFee: Math.max(0, Number(settings.deliveryFee) || 0),
    freeDeliveryThreshold: Math.max(0, Number(settings.freeDeliveryThreshold) || 0),
    moncashNumber: truncate(settings.moncashNumber.trim(), 40),
    moncashAccountName: truncate(settings.moncashAccountName.trim(), 120),
    moncashInstructions: truncate(settings.moncashInstructions.trim(), 500),
    natcashNumber: truncate(settings.natcashNumber.trim(), 40),
    natcashAccountName: truncate(settings.natcashAccountName.trim(), 120),
    natcashInstructions: truncate(settings.natcashInstructions.trim(), 500),
    heroTitle: truncate(settings.heroTitle.trim(), 140),
    heroSubtitle: truncate(settings.heroSubtitle.trim(), 280),
    promoTitle: truncate(settings.promoTitle.trim(), 140),
    promoSubtitle: truncate(settings.promoSubtitle.trim(), 280),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'public'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// User Profiles (Split Collection PII Isolation)
// -----------------------------------------------------------------------------
export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}): Promise<{ publicProfile: UserPublic; privateInfo: UserPrivate; adminRole: AdminRole | null }> {
  const pubRef = doc(db, 'users', user.uid);
  const privRef = doc(db, 'users', user.uid, 'private', 'info');

  let publicProfile: UserPublic;
  let privateInfo: UserPrivate;

  try {
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) {
      const displayName = truncate(user.displayName?.trim() || user.email?.split('@')[0] || 'Client MERLOO', 120);
      const photoURL = truncate(user.photoURL || '', 350000);
      await setDoc(pubRef, {
        uid: user.uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      publicProfile = { uid: user.uid, displayName, photoURL };
    } else {
      publicProfile = pubSnap.data() as UserPublic;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }

  try {
    const privSnap = await getDoc(privRef);
    if (!privSnap.exists()) {
      const email = truncate(user.email || 'client@merloostore.local', 180);
      const fullName = truncate(user.displayName?.trim() || '', 120);
      await setDoc(privRef, {
        uid: user.uid,
        email,
        fullName,
        phone: '',
        deliveryAddress: '',
        city: '',
        notes: '',
        updatedAt: serverTimestamp(),
      });
      privateInfo = { uid: user.uid, email, fullName, phone: '', deliveryAddress: '', city: '', notes: '' };
    } else {
      privateInfo = privSnap.data() as UserPrivate;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/private/info`);
  }

  // Resolve Admin Role (CARL bootstrap or MERLOO invitation claim or existing admin doc)
  let adminRole: AdminRole | null = null;
  try {
    const adminRef = doc(db, 'admins', user.uid);
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      adminRole = adminSnap.data() as AdminRole;
    } else if (
      user.emailVerified &&
      user.email &&
      (SUPER_ADMIN_EMAILS as readonly string[]).includes(user.email.toLowerCase())
    ) {
      const carlRecord = {
        uid: user.uid,
        name: 'CARL',
        email: user.email,
        role: 'super_admin' as const,
        invitedBy: user.uid,
        createdAt: serverTimestamp(),
      };
      await setDoc(adminRef, carlRecord);
      adminRole = { uid: user.uid, name: 'CARL', email: user.email, role: 'super_admin', invitedBy: user.uid };
    } else if (user.emailVerified && user.email) {
      // Check if MERLOO has a pending invitation for this exact verified email
      try {
        const inviteRef = doc(db, 'adminInvitations', 'merloo');
        const inviteSnap = await getDoc(inviteRef);
        if (inviteSnap.exists()) {
          const invite = inviteSnap.data() as AdminInvitation;
          if (invite.status === 'pending' && invite.email.toLowerCase() === user.email.toLowerCase()) {
            const batch = writeBatch(db);
            batch.set(adminRef, {
              uid: user.uid,
              name: invite.name || 'MERLOO',
              email: user.email,
              role: 'admin',
              invitedBy: invite.createdBy,
              createdAt: serverTimestamp(),
            });
            batch.update(inviteRef, {
              status: 'accepted',
              acceptedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
            adminRole = {
              uid: user.uid,
              name: invite.name || 'MERLOO',
              email: user.email,
              role: 'admin',
              invitedBy: invite.createdBy,
            };
          }
        }
      } catch {
        // Non-invited customers naturally get permission denied reading adminInvitations/merloo
      }
    }
  } catch {
    adminRole = null;
  }

  return { publicProfile, privateInfo, adminRole };
}

export async function updateCustomerProfile(
  uid: string,
  displayName: string,
  photoURL: string,
  privateData: Pick<UserPrivate, 'email' | 'fullName' | 'phone' | 'deliveryAddress' | 'city' | 'notes'>,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      displayName: truncate(displayName.trim() || 'Client MERLOO', 120),
      photoURL: truncate(photoURL || '', 350000),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'private', 'info'), {
      email: truncate(privateData.email.trim(), 180),
      fullName: truncate(privateData.fullName.trim(), 120),
      phone: truncate(privateData.phone.trim(), 40),
      deliveryAddress: truncate(privateData.deliveryAddress.trim(), 300),
      city: truncate(privateData.city.trim(), 80),
      notes: truncate(privateData.notes.trim(), 400),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// -----------------------------------------------------------------------------
// Admin Team & MERLOO Invitation Management (CARL Super Admin)
// -----------------------------------------------------------------------------
export async function fetchAdmins(): Promise<AdminRole[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(20)));
    return snap.docs.map((d) => d.data() as AdminRole);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function fetchMerlooInvitation(): Promise<AdminInvitation | null> {
  try {
    const snap = await getDoc(doc(db, 'adminInvitations', 'merloo'));
    if (!snap.exists()) return null;
    return snap.data() as AdminInvitation;
  } catch {
    return null;
  }
}

export async function saveMerlooInvitation(email: string, superAdminUid: string): Promise<void> {
  const path = 'adminInvitations/merloo';
  const ref = doc(db, 'adminInvitations', 'merloo');
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: 'merloo',
        name: 'MERLOO',
        email: truncate(email.trim().toLowerCase(), 180),
        role: 'admin',
        status: 'pending',
        createdBy: superAdminUid,
        acceptedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: 'MERLOO',
        email: truncate(email.trim().toLowerCase(), 180),
        status: 'pending',
        acceptedBy: '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeAdminRole(targetUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${targetUid}`);
  }
}

// -----------------------------------------------------------------------------
// Categories
// -----------------------------------------------------------------------------
export async function fetchCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(50)));
    return snap.docs.map((d) => d.data() as Category);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function upsertCategory(input: { id?: string; name: string; description: string; sortOrder: number }): Promise<Category> {
  const isNew = !input.id;
  const id = input.id || makeSafeId('cat');
  const slug = slugify(input.name);
  const path = `categories/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', id), {
        id,
        name: truncate(input.name.trim(), 80),
        slug,
        description: truncate(input.description.trim(), 300),
        sortOrder: Math.max(0, Math.round(input.sortOrder)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', id), {
        name: truncate(input.name.trim(), 80),
        slug,
        description: truncate(input.description.trim(), 300),
        sortOrder: Math.max(0, Math.round(input.sortOrder)),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, name: input.name.trim(), slug, description: input.description.trim(), sortOrder: Math.max(0, Math.round(input.sortOrder)) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Products, Photos, Variations & Inventory
// -----------------------------------------------------------------------------
export async function fetchProducts(includeInactive = false): Promise<Product[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'products'), limit(120))
      : query(collection(db, 'products'), where('isActive', '==', true), limit(120));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchProductPhotos(productId: string): Promise<ProductPhoto[]> {
  try {
    const q = query(
      collection(db, 'productPhotos'),
      where('productId', '==', productId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ProductPhoto)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'productPhotos');
  }
}

export async function fetchProductVariations(productId: string): Promise<ProductVariation[]> {
  try {
    const q = query(
      collection(db, 'productVariations'),
      where('productId', '==', productId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProductVariation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'productVariations');
  }
}

export async function saveProduct(
  input: {
    id?: string;
    name: string;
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
  },
  actorUid: string,
): Promise<string> {
  const isNew = !input.id;
  const id = input.id || makeSafeId('prod');
  const slug = slugify(input.name);
  const stockInt = Math.max(0, Math.round(Number(input.stock) || 0));
  const lowInt = Math.max(0, Math.round(Number(input.lowStockThreshold) || 0));
  const cleanSizes = input.sizes.map((s) => truncate(s.trim(), 40)).filter(Boolean).slice(0, 12);
  const cleanColors = input.colors.map((c) => truncate(c.trim(), 40)).filter(Boolean).slice(0, 12);

  try {
    const batch = writeBatch(db);
    if (isNew) {
      batch.set(doc(db, 'products', id), {
        id,
        name: truncate(input.name.trim(), 160),
        slug,
        categoryId: input.categoryId,
        categoryName: truncate(input.categoryName.trim(), 80),
        price: Math.max(0, Number(input.price) || 0),
        compareAtPrice: Math.max(0, Number(input.compareAtPrice) || 0),
        currency: input.currency,
        description: truncate(input.description.trim(), 2000),
        primaryPhotoUrl: truncate(input.primaryPhotoUrl || '', 350000),
        isFeatured: Boolean(input.isFeatured),
        isNewArrival: Boolean(input.isNewArrival),
        isPopular: Boolean(input.isPopular),
        isActive: Boolean(input.isActive),
        stock: stockInt,
        lowStockThreshold: lowInt,
        sizes: cleanSizes,
        colors: cleanColors,
        createdBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'products', id), {
        name: truncate(input.name.trim(), 160),
        slug,
        categoryId: input.categoryId,
        categoryName: truncate(input.categoryName.trim(), 80),
        price: Math.max(0, Number(input.price) || 0),
        compareAtPrice: Math.max(0, Number(input.compareAtPrice) || 0),
        currency: input.currency,
        description: truncate(input.description.trim(), 2000),
        primaryPhotoUrl: truncate(input.primaryPhotoUrl || '', 350000),
        isFeatured: Boolean(input.isFeatured),
        isNewArrival: Boolean(input.isNewArrival),
        isPopular: Boolean(input.isPopular),
        isActive: Boolean(input.isActive),
        stock: stockInt,
        lowStockThreshold: lowInt,
        sizes: cleanSizes,
        colors: cleanColors,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'inventory', id), {
      productId: id,
      stock: stockInt,
      reserved: 0,
      lowStockThreshold: lowInt,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  try {
    const photos = await fetchProductPhotos(productId);
    const variations = await fetchProductVariations(productId);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', productId));
    batch.delete(doc(db, 'inventory', productId));
    photos.forEach((p) => batch.delete(doc(db, 'productPhotos', p.id)));
    variations.forEach((v) => batch.delete(doc(db, 'productVariations', v.id)));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function addProductPhoto(
  productId: string,
  url: string,
  alt: string,
  sortOrder: number,
  isPrimary: boolean,
  actorUid: string,
): Promise<ProductPhoto> {
  const id = makeSafeId('photo');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'productPhotos', id), {
      id,
      productId,
      url: truncate(url, 350000),
      alt: truncate(alt, 200),
      sortOrder: Math.max(0, Math.round(sortOrder)),
      isPrimary,
      uploadedBy: actorUid,
      createdAt: serverTimestamp(),
    });
    if (isPrimary) {
      batch.update(doc(db, 'products', productId), {
        primaryPhotoUrl: truncate(url, 350000),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { id, productId, url, alt, sortOrder, isPrimary, uploadedBy: actorUid };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `productPhotos/${id}`);
  }
}

export async function replaceProductPhoto(
  photo: ProductPhoto,
  newUrl: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'productPhotos', photo.id), {
      url: truncate(newUrl, 350000),
      alt: photo.alt,
      sortOrder: photo.sortOrder,
      isPrimary: photo.isPrimary,
    });
    if (photo.isPrimary) {
      batch.update(doc(db, 'products', photo.productId), {
        primaryPhotoUrl: truncate(newUrl, 350000),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `productPhotos/${photo.id}`);
  }
}

export async function setPrimaryProductPhoto(productId: string, targetPhotoId: string, allPhotos: ProductPhoto[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    let primaryUrl = '';
    for (const p of allPhotos) {
      const isPrimary = p.id === targetPhotoId;
      if (isPrimary) primaryUrl = p.url;
      batch.update(doc(db, 'productPhotos', p.id), {
        url: p.url,
        alt: p.alt,
        sortOrder: p.sortOrder,
        isPrimary,
      });
    }
    batch.update(doc(db, 'products', productId), {
      primaryPhotoUrl: truncate(primaryUrl, 350000),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function deleteProductPhoto(photo: ProductPhoto, remainingPhotos: ProductPhoto[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'productPhotos', photo.id));
    if (photo.isPrimary) {
      const nextPrimary = remainingPhotos[0];
      batch.update(doc(db, 'products', photo.productId), {
        primaryPhotoUrl: nextPrimary ? truncate(nextPrimary.url, 350000) : '',
        updatedAt: serverTimestamp(),
      });
      if (nextPrimary) {
        batch.update(doc(db, 'productPhotos', nextPrimary.id), {
          url: nextPrimary.url,
          alt: nextPrimary.alt,
          sortOrder: nextPrimary.sortOrder,
          isPrimary: true,
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `productPhotos/${photo.id}`);
  }
}

export async function fetchInventory(): Promise<InventoryRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'inventory'), limit(120)));
    return snap.docs.map((d) => d.data() as InventoryRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inventory');
  }
}

// -----------------------------------------------------------------------------
// Explicit Starter Catalog Seeding (Admin Button Only — Never Auto-Runs on Mount)
// -----------------------------------------------------------------------------
export async function seedInitialCatalog(actorUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const cat of DEFAULT_STARTER_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        sortOrder: cat.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const p of DEFAULT_STARTER_PRODUCTS) {
      batch.set(doc(db, 'products', p.id), {
        id: p.id,
        name: p.name,
        slug: slugify(p.name),
        categoryId: p.categoryId,
        categoryName: p.categoryName,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        currency: p.currency,
        description: p.description,
        primaryPhotoUrl: p.primaryPhotoUrl,
        isFeatured: p.isFeatured,
        isNewArrival: p.isNewArrival,
        isPopular: p.isPopular,
        isActive: true,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold,
        sizes: p.sizes,
        colors: p.colors,
        createdBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'inventory', p.id), {
        productId: p.id,
        stock: p.stock,
        reserved: 0,
        lowStockThreshold: p.lowStockThreshold,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });

      const primaryPhotoId = `photo_${p.id}_0`;
      batch.set(doc(db, 'productPhotos', primaryPhotoId), {
        id: primaryPhotoId,
        productId: p.id,
        url: p.primaryPhotoUrl,
        alt: p.name,
        sortOrder: 0,
        isPrimary: true,
        uploadedBy: actorUid,
        createdAt: serverTimestamp(),
      });

      p.extraPhotos.forEach((extraUrl, idx) => {
        const extraId = `photo_${p.id}_${idx + 1}`;
        batch.set(doc(db, 'productPhotos', extraId), {
          id: extraId,
          productId: p.id,
          url: extraUrl,
          alt: `${p.name} — vue ${idx + 2}`,
          sortOrder: idx + 1,
          isPrimary: false,
          uploadedBy: actorUid,
          createdAt: serverTimestamp(),
        });
      });
    }

    // Ensure settings doc exists without inventing MonCash/NatCash receiving details
    const settingsSnap = await getDoc(doc(db, 'settings', 'public'));
    if (!settingsSnap.exists()) {
      batch.set(doc(db, 'settings', 'public'), {
        ...DEFAULT_STORE_SETTINGS,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
    }

    // Ensure MERLOO admin invitation slot exists without inventing her email or password
    const merlooInviteSnap = await getDoc(doc(db, 'adminInvitations', 'merloo'));
    if (!merlooInviteSnap.exists()) {
      batch.set(doc(db, 'adminInvitations', 'merloo'), {
        id: 'merloo',
        name: 'MERLOO',
        email: '',
        role: 'admin',
        status: 'pending',
        createdBy: actorUid,
        acceptedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

// -----------------------------------------------------------------------------
// Favorites
// -----------------------------------------------------------------------------
export async function fetchUserFavorites(userId: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'favorites'), where('userId', '==', userId), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => (d.data() as Favorite).productId);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'favorites');
  }
}

export async function toggleFavorite(userId: string, productId: string, currentlyFav: boolean): Promise<void> {
  const favId = `${userId}_${productId}`;
  try {
    if (currentlyFav) {
      await deleteDoc(doc(db, 'favorites', favId));
    } else {
      await setDoc(doc(db, 'favorites', favId), {
        id: favId,
        userId,
        productId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `favorites/${favId}`);
  }
}

// -----------------------------------------------------------------------------
// Persistent Shopping Cart (Firestore)
// -----------------------------------------------------------------------------
export async function fetchUserCart(userId: string): Promise<CartItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'carts', userId, 'items'), limit(50)));
    return snap.docs.map((d) => d.data() as CartItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `carts/${userId}/items`);
  }
}

export async function syncCartToFirestore(userId: string, items: CartItem[]): Promise<void> {
  try {
    const cartRef = doc(db, 'carts', userId);
    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const batch = writeBatch(db);
    batch.set(cartRef, {
      userId,
      itemCount,
      subtotal,
      updatedAt: serverTimestamp(),
    });
    for (const item of items) {
      batch.set(doc(db, 'carts', userId, 'items', item.id), {
        id: item.id,
        productId: item.productId,
        productName: truncate(item.productName, 160),
        productPhotoUrl: truncate(item.productPhotoUrl || '', 350000),
        unitPrice: item.unitPrice,
        currency: item.currency,
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        selectedSize: truncate(item.selectedSize || '', 40),
        selectedColor: truncate(item.selectedColor || '', 40),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `carts/${userId}`);
  }
}

export async function removeCartItemFromFirestore(userId: string, itemId: string, nextItems: CartItem[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'carts', userId, 'items', itemId));
    batch.set(doc(db, 'carts', userId), {
      userId,
      itemCount: nextItems.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: nextItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `carts/${userId}/items/${itemId}`);
  }
}

export async function clearCartInFirestore(userId: string, items: CartItem[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const item of items) {
      batch.delete(doc(db, 'carts', userId, 'items', item.id));
    }
    batch.set(doc(db, 'carts', userId), {
      userId,
      itemCount: 0,
      subtotal: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `carts/${userId}`);
  }
}

// -----------------------------------------------------------------------------
// Orders, Order Items, Payments & Delivery (Atomic Batch Checkout)
// -----------------------------------------------------------------------------
export async function submitOrder(params: {
  userId: string;
  items: CartItem[];
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryNotes: string;
  deliveryFee: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  transactionRef: string;
  senderPhone: string;
  senderName: string;
}): Promise<{ orderId: string; orderNumber: string; paymentId: string }> {
  const orderId = makeSafeId('ord');
  const paymentId = makeSafeId('pay');
  const orderNumber = generateOrderNumber();

  const subtotal = params.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const deliveryFee = Math.max(0, Number(params.deliveryFee) || 0);
  const total = subtotal + deliveryFee;
  const itemCount = params.items.reduce((sum, item) => sum + item.quantity, 0);

  const hasTxRef = params.transactionRef.trim().length > 0;
  const orderPaymentStatus =
    params.paymentMethod === 'cod'
      ? 'cod_pending'
      : hasTxRef
        ? 'submitted'
        : 'pending';
  const paymentRecordStatus =
    params.paymentMethod === 'cod'
      ? 'pending'
      : hasTxRef
        ? 'submitted'
        : 'pending';

  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'orders', orderId), {
      id: orderId,
      orderNumber,
      userId: params.userId,
      customerName: truncate(params.customerName.trim(), 120),
      customerEmail: truncate(params.customerEmail.trim(), 180),
      customerPhone: truncate(params.customerPhone.trim(), 40),
      deliveryAddress: truncate(params.deliveryAddress.trim(), 300),
      deliveryCity: truncate(params.deliveryCity.trim(), 80),
      deliveryNotes: truncate(params.deliveryNotes.trim(), 400),
      subtotal,
      deliveryFee,
      total,
      currency: params.currency,
      paymentMethod: params.paymentMethod,
      paymentStatus: orderPaymentStatus,
      orderStatus: 'pending',
      itemCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const item of params.items) {
      const itemId = makeSafeId('item');
      batch.set(doc(db, 'orders', orderId, 'items', itemId), {
        id: itemId,
        productId: item.productId,
        productName: truncate(item.productName, 160),
        productPhotoUrl: truncate(item.productPhotoUrl || '', 350000),
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        selectedSize: truncate(item.selectedSize || '', 40),
        selectedColor: truncate(item.selectedColor || '', 40),
        lineTotal: item.unitPrice * item.quantity,
      });
    }

    batch.set(doc(db, 'payments', paymentId), {
      id: paymentId,
      orderId,
      orderNumber,
      userId: params.userId,
      method: params.paymentMethod,
      amount: total,
      currency: params.currency,
      transactionRef: truncate(params.transactionRef.trim(), 120),
      senderPhone: truncate(params.senderPhone.trim(), 40),
      senderName: truncate(params.senderName.trim(), 120),
      status: paymentRecordStatus,
      reviewedBy: '',
      reviewedByName: '',
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'deliveries', orderId), {
      orderId,
      userId: params.userId,
      recipientName: truncate(params.customerName.trim(), 120),
      phone: truncate(params.customerPhone.trim(), 40),
      address: truncate(params.deliveryAddress.trim(), 300),
      city: truncate(params.deliveryCity.trim(), 80),
      instructions: truncate(params.deliveryNotes.trim(), 400),
      status: 'pending',
      updatedAt: serverTimestamp(),
    });

    // Clear user's cart items atomically
    for (const item of params.items) {
      batch.delete(doc(db, 'carts', params.userId, 'items', item.id));
    }
    batch.set(doc(db, 'carts', params.userId), {
      userId: params.userId,
      itemCount: 0,
      subtotal: 0,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { orderId, orderNumber, paymentId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function fetchUserOrders(userId: string): Promise<Order[]> {
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', userId), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchUserPayments(userId: string): Promise<PaymentRecord[]> {
  try {
    const q = query(collection(db, 'payments'), where('userId', '==', userId), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PaymentRecord).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function fetchOrderItems(orderId: string): Promise<OrderItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders', orderId, 'items'), limit(60)));
    return snap.docs.map((d) => d.data() as OrderItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/items`);
  }
}

export async function submitCustomerPaymentProof(
  paymentId: string,
  orderId: string,
  transactionRef: string,
  senderPhone: string,
  senderName: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payments', paymentId), {
      transactionRef: truncate(transactionRef.trim(), 120),
      senderPhone: truncate(senderPhone.trim(), 40),
      senderName: truncate(senderName.trim(), 120),
      status: 'submitted',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', orderId), {
      paymentStatus: 'submitted',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${paymentId}`);
  }
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(150)));
    return snap.docs.map((d) => d.data() as Order).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllPaymentsAdmin(): Promise<PaymentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'payments'), limit(150)));
    return snap.docs.map((d) => d.data() as PaymentRecord).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function updateOrderStatusAdmin(orderId: string, orderStatus: OrderStatus): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      orderStatus,
      updatedAt: serverTimestamp(),
    });
    const delRef = doc(db, 'deliveries', orderId);
    const delSnap = await getDoc(delRef);
    if (delSnap.exists()) {
      batch.update(delRef, {
        status: orderStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function reviewPaymentAdmin(
  payment: PaymentRecord,
  decision: 'approved' | 'rejected',
  reviewerUid: string,
  reviewerName: string,
  reviewNote: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payments', payment.id), {
      status: decision,
      reviewedBy: reviewerUid,
      reviewedByName: truncate(reviewerName, 80),
      reviewNote: truncate(reviewNote.trim(), 400),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', payment.orderId), {
      paymentStatus: decision,
      orderStatus: decision === 'approved' ? 'confirmed' : 'pending',
      updatedAt: serverTimestamp(),
    });
    if (decision === 'approved') {
      const delSnap = await getDoc(doc(db, 'deliveries', payment.orderId));
      if (delSnap.exists()) {
        batch.update(doc(db, 'deliveries', payment.orderId), {
          status: 'confirmed',
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
  }
}

export async function fetchCustomerDirectoryAdmin(orders: Order[]): Promise<CustomerDirectoryItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    const ordersByUser = new Map<string, { count: number; total: number }>();
    for (const ord of orders) {
      if (ord.orderStatus === 'cancelled') continue;
      const cur = ordersByUser.get(ord.userId) || { count: 0, total: 0 };
      ordersByUser.set(ord.userId, { count: cur.count + 1, total: cur.total + ord.total });
    }

    const items: CustomerDirectoryItem[] = [];
    for (const docSnap of snap.docs) {
      const publicProfile = docSnap.data() as UserPublic;
      let privateInfo: UserPrivate | null = null;
      try {
        const privSnap = await getDoc(doc(db, 'users', publicProfile.uid, 'private', 'info'));
        if (privSnap.exists()) {
          privateInfo = privSnap.data() as UserPrivate;
        }
      } catch {
        privateInfo = null;
      }
      const stats = ordersByUser.get(publicProfile.uid) || { count: 0, total: 0 };
      items.push({
        publicProfile,
        privateInfo,
        orderCount: stats.count,
        totalSpent: stats.total,
      });
    }
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchDeliveryForOrder(orderId: string): Promise<DeliveryInfo | null> {
  try {
    const snap = await getDoc(doc(db, 'deliveries', orderId));
    return snap.exists() ? (snap.data() as DeliveryInfo) : null;
  } catch {
    return null;
  }
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    return new Date(ts).getTime() || 0;
  }
  return 0;
}
