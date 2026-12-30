import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Camera,
  Check,
  Edit3,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  AdminInvitation,
  AdminRole,
  Category,
  CurrencyCode,
  CustomerDirectoryItem,
  Order,
  OrderStatus,
  PaymentRecord,
  Product,
  StoreSettings,
} from '../types';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/constants';
import {
  deleteCategory,
  deleteProduct,
  fetchAdmins,
  fetchAllOrdersAdmin,
  fetchAllPaymentsAdmin,
  fetchCustomerDirectoryAdmin,
  fetchMerlooInvitation,
  reviewPaymentAdmin,
  revokeAdminRole,
  saveMerlooInvitation,
  saveProduct,
  saveStoreSettings,
  seedInitialCatalog,
  updateOrderStatusAdmin,
  upsertCategory,
} from '../lib/storeApi';
import { compressImageFile, formatDateFr, formatDateTimeFr, formatPrice } from '../lib/utils';
import { AdminProductPhotosModal } from './AdminProductPhotosModal';
import { SafeImage } from './SafeImage';

interface AdminDashboardProps {
  adminRole: AdminRole;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  onRefreshPublicData: () => Promise<void>;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'payments'
  | 'customers'
  | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminRole,
  settings,
  categories,
  products,
  onRefreshPublicData,
}) => {
  const isSuperAdmin = adminRole.role === 'super_admin';
  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerDirectoryItem[]>([]);
  const [admins, setAdmins] = useState<AdminRole[]>([]);
  const [merlooInvite, setMerlooInvite] = useState<AdminInvitation | null>(null);
  const [merlooEmailInput, setMerlooEmailInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Product Form Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [pName, setPName] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pPrice, setPPrice] = useState('0');
  const [pComparePrice, setPComparePrice] = useState('0');
  const [pCurrency, setPCurrency] = useState<CurrencyCode>(settings.currency);
  const [pDesc, setPDesc] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pLowStock, setPLowStock] = useState('4');
  const [pSizes, setPSizes] = useState('Standard');
  const [pColors, setPColors] = useState('Noir, Mauve');
  const [pFeatured, setPFeatured] = useState(false);
  const [pNew, setPNew] = useState(true);
  const [pPopular, setPPopular] = useState(false);
  const [pActive, setPActive] = useState(true);
  const [pPrimaryUrl, setPPrimaryUrl] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Photos modal
  const [photoTargetProduct, setPhotoTargetProduct] = useState<Product | null>(null);

  // Category Form
  const [catEditId, setCatEditId] = useState<string | undefined>(undefined);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSort, setCatSort] = useState('1');

  // Settings Form
  const [sDraft, setSDraft] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Payment Review Notes
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setSDraft(settings);
  }, [settings]);

  const loadAdminData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [ordList, payList, adminList, inviteDoc] = await Promise.all([
        fetchAllOrdersAdmin(),
        fetchAllPaymentsAdmin(),
        fetchAdmins(),
        fetchMerlooInvitation(),
      ]);
      setOrders(ordList);
      setPayments(payList);
      setAdmins(adminList);
      setMerlooInvite(inviteDoc);
      if (inviteDoc?.email) setMerlooEmailInput(inviteDoc.email);
      const custDir = await fetchCustomerDirectoryAdmin(ordList);
      setCustomers(custDir);
    } catch {
      setErrorMsg('Impossible de charger toutes les données administrateur. Vérifiez vos permissions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, [adminRole.uid]);

  const notify = (msg: string) => {
    setBannerMsg(msg);
    setErrorMsg('');
    setTimeout(() => setBannerMsg(''), 4000);
  };

  // KPI Metrics
  const kpis = useMemo(() => {
    const pendingOrders = orders.filter((o) => o.orderStatus === 'pending').length;
    const confirmedOrders = orders.filter((o) =>
      ['confirmed', 'preparing', 'shipped', 'delivered'].includes(o.orderStatus),
    ).length;
    const revenue = orders
      .filter((o) => ['confirmed', 'preparing', 'shipped', 'delivered'].includes(o.orderStatus))
      .reduce((sum, o) => sum + o.total, 0);
    const pendingPayments = payments.filter((p) => p.status === 'submitted').length;
    const lowStockProducts = products.filter((p) => p.stock <= p.lowStockThreshold);
    return {
      totalProducts: products.length,
      totalCustomers: customers.length,
      totalOrders: orders.length,
      pendingOrders,
      confirmedOrders,
      revenue,
      pendingPayments,
      lowStockProducts,
    };
  }, [orders, payments, products, customers]);

  const chartData = useMemo(() => {
    const byStatus: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      preparing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.forEach((o) => {
      byStatus[o.orderStatus] = (byStatus[o.orderStatus] || 0) + o.total;
    });
    return (Object.keys(byStatus) as OrderStatus[]).map((key) => ({
      name: ORDER_STATUS_LABELS[key],
      montant: Math.round(byStatus[key]),
    }));
  }, [orders]);

  const openNewProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPCategoryId(categories[0]?.id || '');
    setPPrice('0');
    setPComparePrice('0');
    setPCurrency(settings.currency);
    setPDesc('');
    setPStock('10');
    setPLowStock('4');
    setPSizes('Standard');
    setPColors('Noir, Mauve');
    setPFeatured(false);
    setPNew(true);
    setPPopular(false);
    setPActive(true);
    setPPrimaryUrl('');
    setShowProductForm(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setPName(p.name);
    setPCategoryId(p.categoryId);
    setPPrice(String(p.price));
    setPComparePrice(String(p.compareAtPrice));
    setPCurrency(p.currency);
    setPDesc(p.description);
    setPStock(String(p.stock));
    setPLowStock(String(p.lowStockThreshold));
    setPSizes(p.sizes.join(', '));
    setPColors(p.colors.join(', '));
    setPFeatured(p.isFeatured);
    setPNew(p.isNewArrival);
    setPPopular(p.isPopular);
    setPActive(p.isActive);
    setPPrimaryUrl(p.primaryPhotoUrl);
    setShowProductForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) {
      setErrorMsg('Veuillez renseigner le nom du produit.');
      return;
    }
    setSavingProduct(true);
    try {
      let targetCatId = pCategoryId;
      let targetCatName = categories.find((c) => c.id === pCategoryId)?.name || '';
      if (!targetCatId) {
        if (categories.length > 0) {
          targetCatId = categories[0].id;
          targetCatName = categories[0].name;
        } else {
          const createdCat = await upsertCategory({
            id: 'cat-collection',
            name: 'Collection',
            description: 'Sélection MERLOO STORE',
            sortOrder: 1,
          });
          targetCatId = createdCat.id;
          targetCatName = createdCat.name;
        }
      }

      await saveProduct(
        {
          id: editingProduct?.id,
          name: pName,
          categoryId: targetCatId,
          categoryName: targetCatName || 'Collection',
          price: Number(pPrice) || 0,
          compareAtPrice: Number(pComparePrice) || 0,
          currency: pCurrency,
          description: pDesc,
          primaryPhotoUrl: pPrimaryUrl,
          isFeatured: pFeatured,
          isNewArrival: pNew,
          isPopular: pPopular,
          isActive: pActive,
          stock: Number(pStock) || 0,
          lowStockThreshold: Number(pLowStock) || 0,
          sizes: pSizes.split(',').map((s) => s.trim()).filter(Boolean),
          colors: pColors.split(',').map((c) => c.trim()).filter(Boolean),
        },
        adminRole.uid,
      );
      setShowProductForm(false);
      setTab('products');
      await onRefreshPublicData();
      notify(editingProduct ? 'Produit mis à jour.' : 'Produit publié sur la boutique avec succès.');
    } catch {
      setErrorMsg("Erreur lors de l'enregistrement du produit.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handlePrimaryFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 960, 240000);
      setPPrimaryUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur d'image.");
    }
  };

  const handleSaveLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 480, 140000);
      setSDraft((prev) => ({ ...prev, logoUrl: compressed }));
      notify('Logo MS chargé. Cliquez sur « Enregistrer les paramètres » pour publier.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors du chargement du logo.');
    }
  };

  const handleSeedCatalog = async () => {
    setLoading(true);
    try {
      await seedInitialCatalog(adminRole.uid);
      await onRefreshPublicData();
      await loadAdminData();
      notify('Catalogue initial MERLOO STORE publié.');
    } catch {
      setErrorMsg('Impossible de charger le catalogue initial.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await upsertCategory({
        id: catEditId,
        name: catName,
        description: catDesc,
        sortOrder: Number(catSort) || 1,
      });
      setCatEditId(undefined);
      setCatName('');
      setCatDesc('');
      setCatSort(String(categories.length + 1));
      await onRefreshPublicData();
      notify('Catégorie enregistrée.');
    } catch {
      setErrorMsg("Erreur d'enregistrement de la catégorie.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveStoreSettings(sDraft, adminRole.uid);
      await onRefreshPublicData();
      notify('Paramètres enregistrés et publiés.');
    } catch {
      setErrorMsg("Impossible d'enregistrer les paramètres.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleMerlooInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!merlooEmailInput.trim()) return;
    try {
      await saveMerlooInvitation(merlooEmailInput, adminRole.uid);
      await loadAdminData();
      notify("Invitation de MERLOO mise à jour. Elle pourra accéder à l'admin en se connectant avec cet e-mail vérifié.");
    } catch {
      setErrorMsg("Impossible de mettre à jour l'invitation MERLOO.");
    }
  };

  return (
    <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD] mb-2">
            Espace privé · {adminRole.role === 'super_admin' ? 'SUPER ADMIN' : 'ADMIN'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F4F8]">
            Administration MERLOO STORE
          </h1>
          <p className="text-xs text-[#A39CA9] mt-1">
            Connecté en tant que <strong className="text-[#F6F4F8]">{adminRole.name}</strong> ({adminRole.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#B58ABD] text-[#100F13] text-xs font-semibold hover:bg-[#C8A2CF] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Publier un produit
          </button>
          {products.length === 0 && (
            <button
              type="button"
              onClick={() => void handleSeedCatalog()}
              className="px-4 py-2.5 border border-[#B58ABD]/60 text-[#B58ABD] text-xs font-semibold hover:bg-[#B58ABD]/10 cursor-pointer whitespace-nowrap"
            >
              Publier le catalogue initial
            </button>
          )}
          <button
            type="button"
            onClick={() => void Promise.all([onRefreshPublicData(), loadAdminData()])}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/15 text-xs font-medium text-[#F6F4F8] hover:border-[#B58ABD] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualiser
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="p-3.5 bg-[#B58ABD]/15 border border-[#B58ABD]/50 text-xs text-[#F6F4F8]">
          {bannerMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-white/8 overflow-x-auto no-scrollbar">
        {(
          [
            ['overview', 'Vue d’ensemble'],
            ['products', `Produits (${products.length})`],
            ['categories', `Catégories (${categories.length})`],
            ['orders', `Commandes (${orders.length})`],
            ['payments', `Paiements (${kpis.pendingPayments})`],
            ['customers', `Clients (${customers.length})`],
            ['settings', 'Paiements & Équipe'],
          ] as [AdminTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === key
                ? 'border-[#B58ABD] text-[#F6F4F8]'
                : 'border-transparent text-[#A39CA9] hover:text-[#F6F4F8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#18171D] border border-white/8 p-5">
              <p className="text-xs text-[#A39CA9]">Total produits</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#F6F4F8] mt-2">
                {kpis.totalProducts}
              </p>
            </div>
            <div className="bg-[#18171D] border border-white/8 p-5">
              <p className="text-xs text-[#A39CA9]">Total clients</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#F6F4F8] mt-2">
                {kpis.totalCustomers}
              </p>
            </div>
            <div className="bg-[#18171D] border border-white/8 p-5">
              <p className="text-xs text-[#A39CA9]">Commandes en attente</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#B58ABD] mt-2">
                {kpis.pendingOrders}
              </p>
              <p className="text-[11px] text-[#746D7B] mt-1">
                {kpis.confirmedOrders} confirmée{kpis.confirmedOrders > 1 ? 's' : ''} / {kpis.totalOrders} total
              </p>
            </div>
            <div className="bg-[#18171D] border border-white/8 p-5">
              <p className="text-xs text-[#A39CA9]">Ventes confirmées</p>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#F6F4F8] mt-2">
                {formatPrice(kpis.revenue, settings.currency)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 bg-[#18171D] border border-white/8 p-6">
              <h2 className="font-display text-2xl font-semibold text-[#F6F4F8] mb-5">
                Statistiques des commandes par statut
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#A39CA9', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#A39CA9', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#100F13', borderColor: 'rgba(255,255,255,0.12)', fontSize: 12 }}
                      labelStyle={{ color: '#F6F4F8' }}
                    />
                    <Bar dataKey="montant" fill="#B58ABD" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[#18171D] border border-white/8 p-6 flex flex-col">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="w-4 h-4 text-[#B58ABD]" />
                <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
                  Alertes stock ({kpis.lowStockProducts.length})
                </h2>
              </div>
              {kpis.lowStockProducts.length === 0 ? (
                <p className="text-xs text-[#A39CA9] leading-relaxed">
                  Tous les articles disposent actuellement d&apos;un stock suffisant.
                </p>
              ) : (
                <ul className="divide-y divide-white/6 text-xs">
                  {kpis.lowStockProducts.map((p) => (
                    <li key={p.id} className="py-3 flex items-center justify-between gap-2">
                      <span className="text-[#F6F4F8] truncate">{p.name}</span>
                      <span className="font-mono tabular-nums text-amber-300 shrink-0">
                        {p.stock} restant{p.stock > 1 ? 's' : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {(!settings.moncashNumber || !settings.natcashNumber) && (
                <div className="mt-auto pt-5 border-t border-white/8 text-xs text-[#A39CA9]">
                  <p className="text-[#F6F4F8] font-semibold mb-1">Configuration requise</p>
                  <p className="mb-2">
                    Pensez à renseigner vos numéros officiels MonCash / NatCash dans « Paiements & Équipe ».
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('settings')}
                    className="text-[#B58ABD] font-medium hover:text-[#C8A2CF] cursor-pointer"
                  >
                    Configurer maintenant →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Products Tab */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
              Gestion des produits & photos
            </h2>
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#B58ABD] text-[#100F13] font-semibold text-xs hover:bg-[#C8A2CF] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter un produit
            </button>
          </div>

          <div className="overflow-x-auto bg-[#18171D] border border-white/8">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/8 text-[#A39CA9]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Produit</th>
                  <th className="py-3.5 px-4 font-medium">Catégorie</th>
                  <th className="py-3.5 px-4 font-medium">Prix</th>
                  <th className="py-3.5 px-4 font-medium">Stock</th>
                  <th className="py-3.5 px-4 font-medium">État</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-12 h-10 bg-[#100F13] border border-white/6 shrink-0 overflow-hidden">
                          <SafeImage src={p.primaryPhotoUrl} alt={p.name} />
                        </div>
                        <span className="text-[#F6F4F8] font-medium line-clamp-1">{p.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#A39CA9] whitespace-nowrap">{p.categoryName}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#F6F4F8] whitespace-nowrap">
                      {formatPrice(p.price, p.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      <span className={p.stock <= p.lowStockThreshold ? 'text-amber-300' : 'text-[#F6F4F8]'}>
                        {p.stock}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#A39CA9] whitespace-nowrap">
                      {p.isActive ? 'Publié' : 'Masqué'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPhotoTargetProduct(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#B58ABD]/50 text-[#B58ABD] hover:bg-[#B58ABD] hover:text-[#100F13] transition-colors cursor-pointer whitespace-nowrap"
                          title="Gérer les photos"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          Photos
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="p-1.5 text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
                          title="Modifier"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProduct(p.id);
                            await onRefreshPublicData();
                            notify('Produit supprimé.');
                          }}
                          className="p-1.5 text-[#A39CA9] hover:text-rose-400 cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#A39CA9]">
                      Aucun produit. Ajoutez votre premier article ou publiez le catalogue initial.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Categories Tab */}
      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveCategory} className="lg:col-span-5 bg-[#18171D] border border-white/8 p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
              {catEditId ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
            </h2>
            <div>
              <label className="block text-xs text-[#A39CA9] mb-1.5">Nom *</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Ex. Maroquinerie"
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39CA9] mb-1.5">Description</label>
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39CA9] mb-1.5">Ordre d&apos;affichage</label>
              <input
                type="number"
                min={0}
                value={catSort}
                onChange={(e) => setCatSort(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#B58ABD] text-[#100F13] text-xs font-semibold hover:bg-[#C8A2CF] cursor-pointer"
              >
                {catEditId ? 'Mettre à jour' : 'Créer'}
              </button>
              {catEditId && (
                <button
                  type="button"
                  onClick={() => {
                    setCatEditId(undefined);
                    setCatName('');
                    setCatDesc('');
                  }}
                  className="px-4 py-2.5 border border-white/15 text-xs text-[#A39CA9] cursor-pointer"
                >
                  Annuler
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-[#18171D] border border-white/8 divide-y divide-white/6">
            {categories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#F6F4F8]">{c.name}</p>
                  <p className="text-xs text-[#A39CA9]">{c.description || '—'}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCatEditId(c.id);
                      setCatName(c.name);
                      setCatDesc(c.description);
                      setCatSort(String(c.sortOrder));
                    }}
                    className="p-1.5 text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCategory(c.id);
                      await onRefreshPublicData();
                      notify('Catégorie supprimée.');
                    }}
                    className="p-1.5 text-[#A39CA9] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="overflow-x-auto bg-[#18171D] border border-white/8">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/8 text-[#A39CA9]">
              <tr>
                <th className="py-3.5 px-4 font-medium">Commande</th>
                <th className="py-3.5 px-4 font-medium">Client & Livraison</th>
                <th className="py-3.5 px-4 font-medium">Paiement</th>
                <th className="py-3.5 px-4 font-medium">Total</th>
                <th className="py-3.5 px-4 font-medium">Statut commande</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-white/[0.02]">
                  <td className="py-4 px-4 align-top whitespace-nowrap">
                    <p className="font-mono tabular-nums text-[#F6F4F8] font-medium">{ord.orderNumber}</p>
                    <p className="text-[#746D7B] mt-0.5">{formatDateTimeFr(ord.createdAt)}</p>
                  </td>
                  <td className="py-4 px-4 align-top min-w-[210px]">
                    <p className="text-[#F6F4F8] font-medium">{ord.customerName}</p>
                    <p className="text-[#A39CA9] font-mono tabular-nums">{ord.customerPhone}</p>
                    <p className="text-[#746D7B]">{ord.deliveryAddress}, {ord.deliveryCity}</p>
                  </td>
                  <td className="py-4 px-4 align-top whitespace-nowrap">
                    <p className="text-[#F6F4F8]">{PAYMENT_METHOD_LABELS[ord.paymentMethod]}</p>
                    <p className="text-[#A39CA9] mt-0.5">{PAYMENT_STATUS_LABELS[ord.paymentStatus]}</p>
                  </td>
                  <td className="py-4 px-4 align-top font-mono tabular-nums text-[#B58ABD] whitespace-nowrap">
                    {formatPrice(ord.total, ord.currency)}
                  </td>
                  <td className="py-4 px-4 align-top whitespace-nowrap">
                    <select
                      value={ord.orderStatus}
                      onChange={async (e) => {
                        const next = e.target.value as OrderStatus;
                        await updateOrderStatusAdmin(ord.id, next);
                        await loadAdminData();
                        notify(`Statut mis à jour : ${ORDER_STATUS_LABELS[next]}.`);
                      }}
                      className="px-3 py-2 bg-[#100F13] border border-white/15 text-xs text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD] cursor-pointer"
                    >
                      {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                        <option key={st} value={st} className="bg-[#100F13]">
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#A39CA9]">
                    {loading ? 'Chargement...' : 'Aucune commande enregistrée.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Payments Verification Tab */}
      {tab === 'payments' && (
        <div className="space-y-4">
          {payments.length === 0 ? (
            <div className="bg-[#18171D] border border-white/8 p-10 text-center text-sm text-[#A39CA9]">
              Aucun enregistrement de paiement pour le moment.
            </div>
          ) : (
            payments.map((pay) => (
              <article key={pay.id} className="bg-[#18171D] border border-white/8 p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#A39CA9]">
                      <span className="font-mono tabular-nums text-[#F6F4F8] font-medium">
                        {pay.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{PAYMENT_METHOD_LABELS[pay.method]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTimeFr(pay.createdAt)}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#F6F4F8] mt-1">
                      Statut : {PAYMENT_STATUS_LABELS[pay.status]}
                      {pay.reviewedByName ? ` (par ${pay.reviewedByName})` : ''}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-lg font-medium text-[#B58ABD]">
                    {formatPrice(pay.amount, pay.currency)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#A39CA9] bg-[#100F13] p-4 border border-white/6">
                  <div>
                    <span className="block text-[#746D7B]">Référence transaction</span>
                    <span className="font-mono text-[#F6F4F8]">{pay.transactionRef || 'Non fournie'}</span>
                  </div>
                  <div>
                    <span className="block text-[#746D7B]">Téléphone expéditeur</span>
                    <span className="font-mono text-[#F6F4F8]">{pay.senderPhone || '—'}</span>
                  </div>
                  <div>
                    <span className="block text-[#746D7B]">Nom expéditeur</span>
                    <span className="text-[#F6F4F8]">{pay.senderName || '—'}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    type="text"
                    value={reviewNotes[pay.id] ?? pay.reviewNote}
                    onChange={(e) => setReviewNotes((prev) => ({ ...prev, [pay.id]: e.target.value }))}
                    placeholder="Note de vérification (optionnel)"
                    className="flex-1 px-3.5 py-2 bg-[#100F13] border border-white/12 text-xs text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await reviewPaymentAdmin(
                          pay,
                          'approved',
                          adminRole.uid,
                          adminRole.name,
                          reviewNotes[pay.id] ?? pay.reviewNote,
                        );
                        await loadAdminData();
                        notify(`Paiement ${pay.orderNumber} approuvé.`);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B58ABD] text-[#100F13] text-xs font-semibold hover:bg-[#C8A2CF] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approuver
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await reviewPaymentAdmin(
                          pay,
                          'rejected',
                          adminRole.uid,
                          adminRole.name,
                          reviewNotes[pay.id] ?? pay.reviewNote,
                        );
                        await loadAdminData();
                        notify(`Paiement ${pay.orderNumber} refusé.`);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 border border-rose-500/50 text-rose-200 text-xs font-semibold hover:bg-rose-950/40 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Refuser
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Customers Tab */}
      {tab === 'customers' && (
        <div className="overflow-x-auto bg-[#18171D] border border-white/8">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/8 text-[#A39CA9]">
              <tr>
                <th className="py-3.5 px-4 font-medium">Client</th>
                <th className="py-3.5 px-4 font-medium">Téléphone</th>
                <th className="py-3.5 px-4 font-medium">Adresse</th>
                <th className="py-3.5 px-4 font-medium">Commandes</th>
                <th className="py-3.5 px-4 font-medium">Total dépensé</th>
                <th className="py-3.5 px-4 font-medium">Inscription</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {customers.map((c) => (
                <tr key={c.publicProfile.uid} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-4">
                    <p className="text-[#F6F4F8] font-medium">
                      {c.privateInfo?.fullName || c.publicProfile.displayName}
                    </p>
                    <p className="text-[#746D7B]">{c.privateInfo?.email || '—'}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-[#A39CA9] whitespace-nowrap">
                    {c.privateInfo?.phone || '—'}
                  </td>
                  <td className="py-3.5 px-4 text-[#A39CA9]">
                    {c.privateInfo?.deliveryAddress
                      ? `${c.privateInfo.deliveryAddress}, ${c.privateInfo.city}`
                      : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-[#F6F4F8]">
                    {c.orderCount}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-[#B58ABD] whitespace-nowrap">
                    {formatPrice(c.totalSpent, settings.currency)}
                  </td>
                  <td className="py-3.5 px-4 text-[#746D7B] whitespace-nowrap">
                    {formatDateFr(c.publicProfile.createdAt)}
                  </td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#A39CA9]">
                    Aucun client enregistré pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Settings & Admin Team Tab */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveSettings} className="lg:col-span-8 bg-[#18171D] border border-white/8 p-6 sm:p-8 space-y-6">
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
              Identité & Paramètres de paiement
            </h2>

            {/* Official MS Logo Upload */}
            <div className="p-4 bg-[#100F13] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#F6F4F8]">Logo officiel MS</p>
                <p className="text-xs text-[#A39CA9] mt-0.5">
                  Importez le fichier image exact fourni par le propriétaire. Il sera affiché à l&apos;identique sans modification.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B58ABD] text-[#100F13] text-xs font-semibold hover:bg-[#C8A2CF] cursor-pointer whitespace-nowrap shrink-0">
                <Camera className="w-4 h-4" />
                Importer le logo MS
                <input type="file" accept="image/*" onChange={handleSaveLogoUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Devise par défaut</label>
                <select
                  value={sDraft.currency}
                  onChange={(e) => setSDraft((prev) => ({ ...prev, currency: e.target.value as CurrencyCode }))}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                >
                  <option value="HTG">HTG (Gourde)</option>
                  <option value="USD">USD (Dollar)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Frais de livraison</label>
                <input
                  type="number"
                  min={0}
                  value={sDraft.deliveryFee}
                  onChange={(e) => setSDraft((prev) => ({ ...prev, deliveryFee: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Seuil livraison offerte</label>
                <input
                  type="number"
                  min={0}
                  value={sDraft.freeDeliveryThreshold}
                  onChange={(e) => setSDraft((prev) => ({ ...prev, freeDeliveryThreshold: Number(e.target.value) }))}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
            </div>

            {/* MonCash */}
            <div className="pt-4 border-t border-white/8 space-y-4">
              <h3 className="text-sm font-semibold text-[#B58ABD]">MonCash — Compte officiel de réception</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#A39CA9] mb-1.5">Numéro MonCash officiel</label>
                  <input
                    type="tel"
                    value={sDraft.moncashNumber}
                    onChange={(e) => setSDraft((prev) => ({ ...prev, moncashNumber: e.target.value }))}
                    placeholder="Non configuré"
                    className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A39CA9] mb-1.5">Nom du titulaire MonCash</label>
                  <input
                    type="text"
                    value={sDraft.moncashAccountName}
                    onChange={(e) => setSDraft((prev) => ({ ...prev, moncashAccountName: e.target.value }))}
                    placeholder="Nom officiel"
                    className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={sDraft.moncashInstructions}
                onChange={(e) => setSDraft((prev) => ({ ...prev, moncashInstructions: e.target.value }))}
                placeholder="Instructions affichées au client..."
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-xs text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>

            {/* NatCash */}
            <div className="pt-4 border-t border-white/8 space-y-4">
              <h3 className="text-sm font-semibold text-[#B58ABD]">NatCash — Compte officiel de réception</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#A39CA9] mb-1.5">Numéro NatCash officiel</label>
                  <input
                    type="tel"
                    value={sDraft.natcashNumber}
                    onChange={(e) => setSDraft((prev) => ({ ...prev, natcashNumber: e.target.value }))}
                    placeholder="Non configuré"
                    className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A39CA9] mb-1.5">Nom du titulaire NatCash</label>
                  <input
                    type="text"
                    value={sDraft.natcashAccountName}
                    onChange={(e) => setSDraft((prev) => ({ ...prev, natcashAccountName: e.target.value }))}
                    placeholder="Nom officiel"
                    className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={sDraft.natcashInstructions}
                onChange={(e) => setSDraft((prev) => ({ ...prev, natcashInstructions: e.target.value }))}
                placeholder="Instructions affichées au client..."
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-xs text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingSettings ? 'Enregistrement...' : 'Enregistrer les paramètres'}
            </button>
          </form>

          {/* Administrators & MERLOO Invitation */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-[#18171D] border border-white/8 p-6 space-y-4">
              <h3 className="font-display text-2xl font-semibold text-[#F6F4F8]">
                Administrateurs autorisés
              </h3>
              <ul className="divide-y divide-white/6 text-xs">
                {admins.map((a) => (
                  <li key={a.uid} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#F6F4F8]">
                        {a.name}{' '}
                        <span className="text-[#B58ABD] font-normal">
                          · {a.role === 'super_admin' ? 'SUPER ADMIN' : 'ADMIN'}
                        </span>
                      </p>
                      <p className="text-[#746D7B] truncate">{a.email}</p>
                    </div>
                    {isSuperAdmin && a.uid !== adminRole.uid && (
                      <button
                        type="button"
                        onClick={async () => {
                          await revokeAdminRole(a.uid);
                          await loadAdminData();
                          notify('Accès administrateur révoqué.');
                        }}
                        className="text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                      >
                        Révoquer
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {isSuperAdmin && (
              <form onSubmit={handleMerlooInvite} className="bg-[#18171D] border border-[#B58ABD]/35 p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold text-[#F6F4F8]">
                  Invitation MERLOO (ADMIN)
                </h3>
                <p className="text-xs text-[#A39CA9] leading-relaxed">
                  Aucun e-mail ni mot de passe n&apos;a été inventé. Saisissez l&apos;adresse e-mail exacte de MERLOO : lorsqu&apos;elle se connectera avec cet e-mail vérifié, son rôle ADMIN sera activé automatiquement.
                </p>
                {merlooInvite && (
                  <p className="text-xs text-[#B58ABD]">
                    Statut actuel :{' '}
                    <strong>
                      {merlooInvite.status === 'accepted'
                        ? 'Invitation acceptée'
                        : merlooInvite.email
                          ? 'En attente de connexion'
                          : 'E-mail non configuré'}
                    </strong>
                  </p>
                )}
                <input
                  type="email"
                  required
                  value={merlooEmailInput}
                  onChange={(e) => setMerlooEmailInput(e.target.value)}
                  placeholder="E-mail vérifié de MERLOO"
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-xs text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#B58ABD] text-[#100F13] font-semibold text-xs hover:bg-[#C8A2CF] cursor-pointer"
                >
                  Enregistrer l&apos;invitation MERLOO
                </button>
              </form>
            )}
          </aside>
        </div>
      )}

      {/* Product Create / Edit Modal */}
      {showProductForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setShowProductForm(false)} aria-hidden="true" />
          <form
            onSubmit={handleSaveProduct}
            className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#18171D] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/8">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6F4F8]">
                {editingProduct ? 'Modifier le produit' : 'Nouveau produit'}
              </h2>
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                className="text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Nom du produit *</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Catégorie</label>
                <select
                  value={pCategoryId}
                  onChange={(e) => setPCategoryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                >
                  {categories.length === 0 ? (
                    <option value="">Collection (créée automatiquement)</option>
                  ) : (
                    <>
                      <option value="">Choisir une catégorie</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Prix *</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Prix barré</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={pComparePrice}
                  onChange={(e) => setPComparePrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Devise</label>
                <select
                  value={pCurrency}
                  onChange={(e) => setPCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                >
                  <option value="HTG">HTG</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Stock disponible</label>
                <input
                  type="number"
                  min={0}
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Seuil alerte stock</label>
                <input
                  type="number"
                  min={0}
                  value={pLowStock}
                  onChange={(e) => setPLowStock(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Tailles (séparées par virgule)</label>
                <input
                  type="text"
                  value={pSizes}
                  onChange={(e) => setPSizes(e.target.value)}
                  placeholder="S, M, L"
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Couleurs (séparées par virgule)</label>
                <input
                  type="text"
                  value={pColors}
                  onChange={(e) => setPColors(e.target.value)}
                  placeholder="Noir, Mauve"
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A39CA9] mb-1.5">Description</label>
              <textarea
                rows={3}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>

            <div className="space-y-3">
              <label className="block text-xs text-[#A39CA9]">Photo principale</label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B58ABD]/15 border border-[#B58ABD]/60 text-xs font-medium text-[#F6F4F8] hover:bg-[#B58ABD]/25 cursor-pointer">
                  <Camera className="w-4 h-4 text-[#B58ABD]" />
                  Prendre une photo (Caméra)
                  <input type="file" accept="image/*" capture="environment" onChange={handlePrimaryFileSelect} className="hidden" />
                </label>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#100F13] border border-white/15 text-xs font-medium text-[#F6F4F8] hover:border-[#B58ABD] cursor-pointer">
                  <ImageIcon className="w-4 h-4 text-[#B58ABD]" />
                  Choisir dans la galerie
                  <input type="file" accept="image/*" onChange={handlePrimaryFileSelect} className="hidden" />
                </label>
              </div>
              {pPrimaryUrl && (
                <div className="flex items-center gap-3 pt-1">
                  <div className="w-20 h-16 bg-[#100F13] border border-[#B58ABD]/40 overflow-hidden shrink-0">
                    <SafeImage src={pPrimaryUrl} alt="Aperçu photo produit" />
                  </div>
                  <div className="text-xs space-y-1">
                    <p className="text-[#B58ABD] font-medium">Photo prête à être publiée</p>
                    <button
                      type="button"
                      onClick={() => setPPrimaryUrl('')}
                      className="text-[#A39CA9] hover:text-rose-300 cursor-pointer"
                    >
                      Retirer
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-5 pt-2 text-xs text-[#F6F4F8]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={pFeatured} onChange={(e) => setPFeatured(e.target.checked)} className="accent-[#B58ABD]" />
                En vedette
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={pNew} onChange={(e) => setPNew(e.target.checked)} className="accent-[#B58ABD]" />
                Nouveauté
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={pPopular} onChange={(e) => setPPopular(e.target.checked)} className="accent-[#B58ABD]" />
                Populaire
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={pActive} onChange={(e) => setPActive(e.target.checked)} className="accent-[#B58ABD]" />
                Publié sur la boutique
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-white/8">
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                className="px-5 py-2.5 border border-white/15 text-xs text-[#A39CA9] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-2.5 bg-[#B58ABD] text-[#100F13] font-semibold text-xs hover:bg-[#C8A2CF] disabled:opacity-60 cursor-pointer"
              >
                {savingProduct
                  ? 'Publication...'
                  : editingProduct
                    ? 'Enregistrer'
                    : 'Publier le produit'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Multi-photo upload modal */}
      <AdminProductPhotosModal
        product={photoTargetProduct}
        actorUid={adminRole.uid}
        onClose={() => setPhotoTargetProduct(null)}
        onUpdated={onRefreshPublicData}
      />
    </section>
  );
};
