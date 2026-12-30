import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminOrdersInboxDrawer } from './components/AdminOrdersInboxDrawer';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { CheckoutView } from './components/CheckoutView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MerlooLogo } from './components/MerlooLogo';
import { ProductDetailView } from './components/ProductDetailView';
import { ProfileView } from './components/ProfileView';
import { DEFAULT_STORE_SETTINGS } from './lib/constants';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { playOrderNotificationSound, unlockOrderNotificationAudio } from './lib/sound';
import {
  ensureUserProfile,
  fetchCategories,
  fetchProducts,
  fetchStoreSettings,
  fetchUserCart,
  fetchUserFavorites,
  removeCartItemFromFirestore,
  syncCartToFirestore,
  toggleFavorite,
} from './lib/storeApi';
import { makeSafeId } from './lib/utils';
import {
  AdminRole,
  AppView,
  CartItem,
  Category,
  Order,
  Product,
  StoreSettings,
  UserPrivate,
  UserPublic,
} from './types';

const GUEST_CART_KEY = 'merloo_store_guest_cart_v1';
const ADMIN_SEEN_ORDERS_KEY = 'merloo_admin_seen_orders_v1';
const ADMIN_SOUND_KEY = 'merloo_admin_order_sound_v1';

function loadGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items: CartItem[]): void {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function StorefrontApp() {
  const [authReady, setAuthReady] = useState(false);
  const [userPublic, setUserPublic] = useState<UserPublic | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivate | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>(() => loadGuestCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState('');

  // Admin real-time order messages & chime alert state
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [seenOrderIds, setSeenOrderIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(ADMIN_SEEN_ORDERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ADMIN_SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [newOrderBanner, setNewOrderBanner] = useState<Order | null>(null);
  const initialOrdersLoadedRef = useRef(false);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2800);
  }, []);

  // Keep mobile Web Audio unlocked across user gestures & tab resumes
  useEffect(() => {
    const unlock = () => unlockOrderNotificationAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Real-time orders listener strictly for verified admins (CARL & MERLOO)
  const adminUid = adminRole?.uid || '';
  useEffect(() => {
    if (!authReady || !adminUid) {
      setAdminOrders([]);
      initialOrdersLoadedRef.current = false;
      knownOrderIdsRef.current = new Set();
      return;
    }

    const q = query(collection(db, 'orders'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as Order);
        list.sort((a, b) => {
          const ms = (v: unknown) => {
            if (!v) return 0;
            if (typeof v === 'object' && v !== null && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function') {
              return (v as { toMillis: () => number }).toMillis();
            }
            return typeof v === 'string' || typeof v === 'number' ? new Date(v).getTime() || 0 : 0;
          };
          return ms(b.createdAt) - ms(a.createdAt);
        });
        setAdminOrders(list);

        if (!initialOrdersLoadedRef.current) {
          knownOrderIdsRef.current = new Set(list.map((o) => o.id));
          initialOrdersLoadedRef.current = true;
          return;
        }

        const freshOrders = list.filter((o) => !knownOrderIdsRef.current.has(o.id));
        if (freshOrders.length > 0) {
          freshOrders.forEach((o) => knownOrderIdsRef.current.add(o.id));
          const latest = freshOrders[0];
          setNewOrderBanner(latest);
          if (soundEnabledRef.current) {
            playOrderNotificationSound();
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      },
    );

    return unsubscribe;
  }, [authReady, adminUid]);

  const persistSeenOrders = useCallback((ids: string[]) => {
    const trimmed = ids.slice(-200);
    setSeenOrderIds(trimmed);
    try {
      localStorage.setItem(ADMIN_SEEN_ORDERS_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }, []);

  const handleMarkAllOrdersRead = useCallback(() => {
    const merged = Array.from(new Set([...seenOrderIds, ...adminOrders.map((o) => o.id)]));
    persistSeenOrders(merged);
    setNewOrderBanner(null);
  }, [seenOrderIds, adminOrders, persistSeenOrders]);

  const handleMarkOneOrderRead = useCallback(
    (orderId: string) => {
      if (seenOrderIds.includes(orderId)) return;
      persistSeenOrders([...seenOrderIds, orderId]);
      setNewOrderBanner((prev) => (prev?.id === orderId ? null : prev));
    },
    [seenOrderIds, persistSeenOrders],
  );

  const handleToggleSound = useCallback(() => {
    unlockOrderNotificationAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADMIN_SOUND_KEY, next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const refreshPublicData = useCallback(
    async (includeInactive = false) => {
      setCatalogLoading(true);
      try {
        const [st, cats, prods] = await Promise.all([
          fetchStoreSettings(),
          fetchCategories(),
          fetchProducts(includeInactive),
        ]);
        setSettings(st);
        setCategories(cats);
        setProducts(prods);
        if (selectedProduct) {
          const updated = prods.find((p) => p.id === selectedProduct.id);
          if (updated) setSelectedProduct(updated);
        }
      } catch {
        // fail gracefully
      } finally {
        setCatalogLoading(false);
      }
    },
    [selectedProduct?.id],
  );

  useEffect(() => {
    void refreshPublicData(false);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserPublic(null);
        setUserPrivate(null);
        setAdminRole(null);
        setFavorites([]);
        setCart(loadGuestCart());
        setAuthReady(true);
        return;
      }

      try {
        const profileBundle = await ensureUserProfile({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
          emailVerified: fbUser.emailVerified,
        });
        setUserPublic(profileBundle.publicProfile);
        setUserPrivate(profileBundle.privateInfo);
        setAdminRole(profileBundle.adminRole);

        // Fetch favorites & merge guest cart into Firestore cart
        const [favIds, remoteCart] = await Promise.all([
          fetchUserFavorites(fbUser.uid).catch(() => []),
          fetchUserCart(fbUser.uid).catch(() => []),
        ]);
        setFavorites(favIds);

        const guestItems = loadGuestCart();
        if (guestItems.length > 0) {
          const merged = [...remoteCart];
          for (const gi of guestItems) {
            const matchIdx = merged.findIndex(
              (r) =>
                r.productId === gi.productId &&
                r.selectedSize === gi.selectedSize &&
                r.selectedColor === gi.selectedColor,
            );
            if (matchIdx >= 0) {
              merged[matchIdx] = {
                ...merged[matchIdx],
                quantity: Math.min(99, merged[matchIdx].quantity + gi.quantity),
              };
            } else {
              merged.push(gi);
            }
          }
          setCart(merged);
          await syncCartToFirestore(fbUser.uid, merged).catch(() => undefined);
          saveGuestCart([]);
        } else {
          setCart(remoteCart);
        }

        if (profileBundle.adminRole) {
          void refreshPublicData(true);
        }
      } catch (err) {
        console.error('Auth hydration error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const persistCart = useCallback(
    async (next: CartItem[]) => {
      setCart(next);
      if (userPublic) {
        await syncCartToFirestore(userPublic.uid, next).catch(() => undefined);
      } else {
        saveGuestCart(next);
      }
    },
    [userPublic],
  );

  const handleAddToCart = async (
    product: Product,
    qty = 1,
    size = product.sizes[0] || '',
    color = product.colors[0] || '',
    openDrawer = true,
  ) => {
    if (product.stock <= 0) {
      showToast('Cet article est actuellement en rupture de stock.');
      return;
    }

    const existingIdx = cart.findIndex(
      (i) => i.productId === product.id && i.selectedSize === size && i.selectedColor === color,
    );

    const next = [...cart];
    if (existingIdx >= 0) {
      next[existingIdx] = {
        ...next[existingIdx],
        quantity: Math.min(99, Math.min(product.stock, next[existingIdx].quantity + qty)),
        unitPrice: product.price,
        productPhotoUrl: product.primaryPhotoUrl,
      };
    } else {
      next.push({
        id: makeSafeId('cart'),
        productId: product.id,
        productName: product.name,
        productPhotoUrl: product.primaryPhotoUrl,
        unitPrice: product.price,
        currency: product.currency,
        quantity: Math.min(product.stock, qty),
        selectedSize: size,
        selectedColor: color,
      });
    }

    await persistCart(next);
    showToast(`${product.name} ajouté au panier.`);
    if (openDrawer) setCartOpen(true);
  };

  const handleUpdateQty = async (itemId: string, delta: number) => {
    const target = cart.find((i) => i.id === itemId);
    if (!target) return;
    const nextQty = target.quantity + delta;
    if (nextQty <= 0) {
      await handleRemoveCartItem(itemId);
      return;
    }
    const next = cart.map((i) =>
      i.id === itemId ? { ...i, quantity: Math.min(99, nextQty) } : i,
    );
    await persistCart(next);
  };

  const handleRemoveCartItem = async (itemId: string) => {
    const next = cart.filter((i) => i.id !== itemId);
    setCart(next);
    if (userPublic) {
      await removeCartItemFromFirestore(userPublic.uid, itemId, next).catch(() => undefined);
    } else {
      saveGuestCart(next);
    }
  };

  const handleToggleFavorite = async (product: Product) => {
    if (!userPublic) {
      setAuthModalOpen(true);
      return;
    }
    const currentlyFav = favorites.includes(product.id);
    setFavorites((prev) =>
      currentlyFav ? prev.filter((id) => id !== product.id) : [...prev, product.id],
    );
    try {
      await toggleFavorite(userPublic.uid, product.id, currentlyFav);
      showToast(currentlyFav ? 'Retiré des favoris.' : 'Ajouté aux favoris.');
    } catch {
      setFavorites((prev) =>
        currentlyFav ? [...prev, product.id] : prev.filter((id) => id !== product.id),
      );
    }
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'admin' && !adminRole) return;
    if (view === 'profile' && !userPublic) {
      setAuthModalOpen(true);
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveView('home');
    showToast('Vous êtes déconnecté.');
  };

  const publicProducts = products.filter((p) => p.isActive);
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#100F13] text-[#F6F4F8]">
      <Header
        logoUrl={settings.logoUrl}
        activeView={activeView}
        onNavigate={handleNavigate}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        isSignedIn={Boolean(userPublic)}
        onOpenAuth={() => setAuthModalOpen(true)}
        adminRole={adminRole}
        unreadOrdersCount={
          adminRole ? adminOrders.filter((o) => !seenOrderIds.includes(o.id)).length : 0
        }
        onOpenOrdersInbox={() => {
          unlockOrderNotificationAudio();
          setInboxOpen(true);
        }}
      />

      <main className="flex-1">
        {!authReady && activeView === 'admin' ? (
          <div className="py-24 text-center text-sm text-[#A39CA9]">
            Vérification des autorisations...
          </div>
        ) : activeView === 'home' ? (
          <HomeView
            settings={settings}
            categories={categories}
            products={publicProducts}
            favorites={favorites}
            loading={catalogLoading}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSearchSubmit={() => handleNavigate('catalog')}
            onSelectCategory={(catId) => {
              setSelectedCategoryId(catId);
              handleNavigate('catalog');
            }}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              handleNavigate('product');
            }}
            onToggleFavorite={handleToggleFavorite}
            onQuickAdd={(p) => void handleAddToCart(p, 1, p.sizes[0] || '', p.colors[0] || '', true)}
            onOpenCatalog={() => {
              setSelectedCategoryId('');
              handleNavigate('catalog');
            }}
          />
        ) : activeView === 'catalog' ? (
          <CatalogView
            categories={categories}
            products={publicProducts}
            favorites={favorites}
            loading={catalogLoading}
            searchQuery={searchQuery}
            selectedCategoryId={selectedCategoryId}
            onSearchChange={setSearchQuery}
            onSelectCategory={setSelectedCategoryId}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              handleNavigate('product');
            }}
            onToggleFavorite={handleToggleFavorite}
            onQuickAdd={(p) => void handleAddToCart(p, 1, p.sizes[0] || '', p.colors[0] || '', true)}
          />
        ) : activeView === 'product' && selectedProduct ? (
          <ProductDetailView
            product={selectedProduct}
            isFavorite={favorites.includes(selectedProduct.id)}
            onBack={() => handleNavigate('catalog')}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={(p, qty, size, color) => void handleAddToCart(p, qty, size, color, true)}
            onBuyNow={async (p, qty, size, color) => {
              await handleAddToCart(p, qty, size, color, false);
              handleNavigate('checkout');
            }}
          />
        ) : activeView === 'checkout' ? (
          <CheckoutView
            items={cart}
            settings={settings}
            userPublic={userPublic}
            userPrivate={userPrivate}
            onBack={() => handleNavigate(userPublic ? 'profile' : 'catalog')}
            onRequireAuth={() => setAuthModalOpen(true)}
            onOrderCreated={() => {
              setCart([]);
              saveGuestCart([]);
              showToast('Commande enregistrée avec succès.');
            }}
          />
        ) : activeView === 'profile' && userPublic && userPrivate ? (
          <ProfileView
            userPublic={userPublic}
            userPrivate={userPrivate}
            products={publicProducts}
            favorites={favorites}
            onProfileSaved={(pub, priv) => {
              setUserPublic(pub);
              setUserPrivate(priv);
            }}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              handleNavigate('product');
            }}
            onToggleFavorite={handleToggleFavorite}
            onSignOut={() => void handleSignOut()}
          />
        ) : activeView === 'admin' && adminRole ? (
          <AdminDashboard
            adminRole={adminRole}
            settings={settings}
            categories={categories}
            products={products}
            onRefreshPublicData={() => refreshPublicData(true)}
          />
        ) : (
          <HomeView
            settings={settings}
            categories={categories}
            products={publicProducts}
            favorites={favorites}
            loading={catalogLoading}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSearchSubmit={() => handleNavigate('catalog')}
            onSelectCategory={(catId) => {
              setSelectedCategoryId(catId);
              handleNavigate('catalog');
            }}
            onSelectProduct={(p) => {
              setSelectedProduct(p);
              handleNavigate('product');
            }}
            onToggleFavorite={handleToggleFavorite}
            onQuickAdd={(p) => void handleAddToCart(p, 1, p.sizes[0] || '', p.colors[0] || '', true)}
            onOpenCatalog={() => handleNavigate('catalog')}
          />
        )}
      </main>

      {/* Quiet luxury footer — NO general WhatsApp button on homepage/footer */}
      <footer className="border-t border-white/8 bg-[#100F13]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <MerlooLogo logoUrl={settings.logoUrl} size="sm" showWordmark />
            <p className="text-xs text-[#746D7B]">
              Boutique en ligne officielle · MonCash · NatCash · Paiement à la livraison
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#A39CA9]">
            <button
              type="button"
              onClick={() => handleNavigate('catalog')}
              className="hover:text-[#F6F4F8] cursor-pointer"
            >
              Catalogue
            </button>
            <button
              type="button"
              onClick={() => (userPublic ? handleNavigate('profile') : setAuthModalOpen(true))}
              className="hover:text-[#F6F4F8] cursor-pointer"
            >
              Mon compte
            </button>
            <span className="text-[#746D7B]">© {new Date().getFullYear()} MERLOO STORE</span>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        settings={settings}
        onUpdateQty={(id, delta) => void handleUpdateQty(id, delta)}
        onRemove={(id) => void handleRemoveCartItem(id)}
        onCheckout={() => {
          setCartOpen(false);
          handleNavigate('checkout');
        }}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        logoUrl={settings.logoUrl}
      />

      {adminRole && (
        <AdminOrdersInboxDrawer
          open={inboxOpen}
          onClose={() => setInboxOpen(false)}
          orders={adminOrders}
          seenOrderIds={seenOrderIds}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onMarkAllRead={handleMarkAllOrdersRead}
          onMarkOneRead={handleMarkOneOrderRead}
          onOpenAdminOrders={() => handleNavigate('admin')}
        />
      )}

      {adminRole && newOrderBanner && (
        <button
          type="button"
          onClick={() => {
            unlockOrderNotificationAudio();
            setInboxOpen(true);
            setNewOrderBanner(null);
          }}
          className="fixed top-20 right-4 z-50 max-w-xs text-left p-4 bg-[#18171D] border border-[#B58ABD] shadow-2xl cursor-pointer hover:bg-[#1F1D26] transition-colors"
        >
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#B58ABD] font-semibold">
            Nouvelle commande reçue
          </p>
          <p className="text-sm font-semibold text-[#F6F4F8] mt-1">
            {newOrderBanner.customerName}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#A39CA9] mt-0.5">
            {newOrderBanner.orderNumber} · Toucher pour voir
          </p>
        </button>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 bg-[#18171D] border border-[#B58ABD]/60 text-xs font-medium text-[#F6F4F8] shadow-2xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
