import React, { useEffect, useState } from 'react';
import { Camera, ChevronDown, ChevronUp, Heart, LogOut, MessageCircle, Package, Save } from 'lucide-react';
import { Order, OrderItem, PaymentRecord, Product, UserPrivate, UserPublic } from '../types';
import {
  buildMerlooWhatsAppUrl,
  MERLOO_WHATSAPP_NUMBER,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_SEQUENCE,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/constants';
import {
  fetchOrderItems,
  fetchUserOrders,
  fetchUserPayments,
  submitCustomerPaymentProof,
  updateCustomerProfile,
} from '../lib/storeApi';
import { compressImageFile, formatDateTimeFr, formatPrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  userPublic: UserPublic;
  userPrivate: UserPrivate;
  products: Product[];
  favorites: string[];
  onProfileSaved: (pub: UserPublic, priv: UserPrivate) => void;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onSignOut: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  userPublic,
  userPrivate,
  products,
  favorites,
  onProfileSaved,
  onSelectProduct,
  onToggleFavorite,
  onSignOut,
}) => {
  const [tab, setTab] = useState<'orders' | 'profile' | 'favorites'>('orders');
  const [displayName, setDisplayName] = useState(userPublic.displayName);
  const [photoURL, setPhotoURL] = useState(userPublic.photoURL);
  const [fullName, setFullName] = useState(userPrivate.fullName);
  const [phone, setPhone] = useState(userPrivate.phone);
  const [deliveryAddress, setDeliveryAddress] = useState(userPrivate.deliveryAddress);
  const [city, setCity] = useState(userPrivate.city);
  const [notes, setNotes] = useState(userPrivate.notes);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, OrderItem[]>>({});
  const [txDraft, setTxDraft] = useState<Record<string, { ref: string; phone: string; name: string }>>({});
  const [submittingProof, setSubmittingProof] = useState<string | null>(null);

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      const [ordList, payList] = await Promise.all([
        fetchUserOrders(userPublic.uid),
        fetchUserPayments(userPublic.uid),
      ]);
      setOrders(ordList);
      setPayments(payList);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, [userPublic.uid]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageFile(file, 420, 120000);
      setPhotoURL(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de chargement photo.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    setErrorMsg('');
    try {
      await updateCustomerProfile(userPublic.uid, displayName || fullName || 'Client', photoURL, {
        email: userPrivate.email,
        fullName,
        phone,
        deliveryAddress,
        city,
        notes,
      });
      onProfileSaved(
        { ...userPublic, displayName: displayName || fullName || 'Client', photoURL },
        { ...userPrivate, fullName, phone, deliveryAddress, city, notes },
      );
      setSaveMsg('Vos informations ont été enregistrées.');
    } catch {
      setErrorMsg('Impossible de sauvegarder votre profil pour le moment.');
    } finally {
      setSaving(false);
    }
  };

  const toggleOrder = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (!orderItemsMap[orderId]) {
      try {
        const items = await fetchOrderItems(orderId);
        setOrderItemsMap((prev) => ({ ...prev, [orderId]: items }));
      } catch {
        // leave empty
      }
    }
  };

  const handleSendProof = async (payment: PaymentRecord) => {
    const draft = txDraft[payment.id];
    if (!draft?.ref?.trim()) return;
    setSubmittingProof(payment.id);
    try {
      await submitCustomerPaymentProof(
        payment.id,
        payment.orderId,
        draft.ref,
        draft.phone || phone,
        draft.name || fullName || displayName,
      );
      await loadOrders();
    } finally {
      setSubmittingProof(null);
    }
  };

  const favoriteProducts = products.filter((p) => favorites.includes(p.id));

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      {/* Customer Header */}
      <div className="bg-[#18171D] border border-white/8 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-[#100F13] border border-[#B58ABD]/40 overflow-hidden shrink-0 flex items-center justify-center">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-2xl font-bold text-[#B58ABD]">
                {(displayName || 'M').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6F4F8] truncate">
              {displayName || 'Mon compte'}
            </h1>
            <p className="text-xs sm:text-sm text-[#A39CA9] truncate">{userPrivate.email}</p>
            {phone && <p className="text-xs font-mono tabular-nums text-[#746D7B] mt-0.5">{phone}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/15 text-xs font-medium text-[#F6F4F8] hover:border-rose-400/60 hover:text-rose-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Déconnexion
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-white/8 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`px-5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'orders'
              ? 'border-[#B58ABD] text-[#F6F4F8]'
              : 'border-transparent text-[#A39CA9] hover:text-[#F6F4F8]'
          }`}
        >
          Mes commandes ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`px-5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'profile'
              ? 'border-[#B58ABD] text-[#F6F4F8]'
              : 'border-transparent text-[#A39CA9] hover:text-[#F6F4F8]'
          }`}
        >
          Profil & Livraison
        </button>
        <button
          type="button"
          onClick={() => setTab('favorites')}
          className={`px-5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            tab === 'favorites'
              ? 'border-[#B58ABD] text-[#F6F4F8]'
              : 'border-transparent text-[#A39CA9] hover:text-[#F6F4F8]'
          }`}
        >
          Favoris ({favoriteProducts.length})
        </button>
      </div>

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {ordersLoading ? (
            <div className="bg-[#18171D] border border-white/8 p-8 text-center text-sm text-[#A39CA9]">
              Chargement de vos commandes...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-[#18171D] border border-white/8 p-12 text-center">
              <Package className="w-8 h-8 text-[#B58ABD]/60 mx-auto mb-3" strokeWidth={1.5} />
              <p className="font-display text-2xl text-[#F6F4F8] mb-2">Aucune commande pour le moment</p>
              <p className="text-sm text-[#A39CA9]">
                Vos commandes passées apparaîtront ici avec leur suivi détaillé.
              </p>
            </div>
          ) : (
            orders.map((ord) => {
              const payment = payments.find((p) => p.orderId === ord.id);
              const isExpanded = expandedOrderId === ord.id;
              const items = orderItemsMap[ord.id] || [];
              const stepIdx = ORDER_STATUS_SEQUENCE.indexOf(ord.orderStatus);
              const draft = txDraft[payment?.id || ''] || { ref: '', phone: phone, name: fullName };

              return (
                <article key={ord.id} className="bg-[#18171D] border border-white/8">
                  <button
                    type="button"
                    onClick={() => void toggleOrder(ord.id)}
                    className="w-full p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#A39CA9]">
                        <span className="font-mono tabular-nums text-[#F6F4F8] font-medium">
                          {ord.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTimeFr(ord.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{PAYMENT_METHOD_LABELS[ord.paymentMethod]}</span>
                      </div>
                      <p className="text-sm font-semibold text-[#F6F4F8]">
                        {ORDER_STATUS_LABELS[ord.orderStatus]}
                        <span className="text-[#746D7B] font-normal">
                          {' '}· {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono tabular-nums text-base font-medium text-[#B58ABD]">
                        {formatPrice(ord.total, ord.currency)}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#A39CA9]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#A39CA9]" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-white/8 space-y-6">
                      {/* Order progress tracker */}
                      {ord.orderStatus !== 'cancelled' && (
                        <div className="grid grid-cols-5 gap-2">
                          {ORDER_STATUS_SEQUENCE.map((statusKey, idx) => (
                            <div key={statusKey} className="space-y-1.5">
                              <div
                                className={`h-1.5 w-full ${
                                  idx <= stepIdx ? 'bg-[#B58ABD]' : 'bg-white/10'
                                }`}
                              />
                              <p
                                className={`text-[11px] truncate ${
                                  idx <= stepIdx ? 'text-[#F6F4F8] font-medium' : 'text-[#746D7B]'
                                }`}
                              >
                                {ORDER_STATUS_LABELS[statusKey]}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Line items */}
                      <div className="divide-y divide-white/6">
                        {items.map((item) => (
                          <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-12 bg-[#100F13] border border-white/6 shrink-0 overflow-hidden">
                                <SafeImage src={item.productPhotoUrl} alt={item.productName} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm text-[#F6F4F8] truncate">{item.productName}</p>
                                <p className="text-xs text-[#A39CA9]">
                                  Qté {item.quantity}
                                  {item.selectedSize ? ` · ${item.selectedSize}` : ''}
                                  {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono tabular-nums text-xs text-[#F6F4F8] shrink-0">
                              {formatPrice(item.lineTotal, ord.currency)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Delivery & payment proof */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-white/6 text-xs text-[#A39CA9]">
                        <div className="space-y-1">
                          <p className="font-semibold text-[#F6F4F8] mb-1.5">Adresse de livraison</p>
                          <p>{ord.customerName}</p>
                          <p className="font-mono tabular-nums">{ord.customerPhone}</p>
                          <p>{ord.deliveryAddress}, {ord.deliveryCity}</p>
                          {ord.deliveryNotes && <p className="text-[#746D7B] italic">{ord.deliveryNotes}</p>}
                        </div>

                        {payment && (
                          <div className="space-y-2">
                            <p className="font-semibold text-[#F6F4F8]">Suivi du paiement</p>
                            <p>
                              Méthode : <span className="text-[#F6F4F8]">{PAYMENT_METHOD_LABELS[payment.method]}</span>
                            </p>
                            {payment.transactionRef && (
                              <p>
                                Référence soumise :{' '}
                                <span className="font-mono text-[#B58ABD]">{payment.transactionRef}</span>
                              </p>
                            )}
                            {payment.reviewNote && (
                              <p className="text-amber-200">Note admin : {payment.reviewNote}</p>
                            )}

                            {payment.method !== 'cod' &&
                              (payment.status === 'pending' || payment.status === 'rejected') && (
                                <div className="pt-2 space-y-2">
                                  <input
                                    type="text"
                                    value={draft.ref}
                                    onChange={(e) =>
                                      setTxDraft((prev) => ({
                                        ...prev,
                                        [payment.id]: { ...draft, ref: e.target.value },
                                      }))
                                    }
                                    placeholder="Référence de transaction"
                                    className="w-full px-3 py-2 bg-[#100F13] border border-white/12 text-xs text-[#F6F4F8] font-mono focus:outline-none focus:border-[#B58ABD]"
                                  />
                                  <button
                                    type="button"
                                    disabled={!draft.ref.trim() || submittingProof === payment.id}
                                    onClick={() => void handleSendProof(payment)}
                                    className="px-4 py-2 bg-[#B58ABD] text-[#100F13] font-semibold text-xs hover:bg-[#C8A2CF] disabled:opacity-50 cursor-pointer"
                                  >
                                    {submittingProof === payment.id
                                      ? 'Envoi...'
                                      : 'Soumettre la preuve de paiement'}
                                  </button>
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Profile Edit Tab */}
      {tab === 'profile' && (
        <div className="max-w-3xl">
          <form onSubmit={handleSaveProfile} className="bg-[#18171D] border border-white/8 p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
              Mes coordonnées sécurisées
            </h2>

            {saveMsg && (
              <div className="p-3 bg-[#B58ABD]/12 border border-[#B58ABD]/40 text-xs text-[#F6F4F8]">
                {saveMsg}
              </div>
            )}
            {errorMsg && (
              <div className="p-3 bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center gap-4 pb-4 border-b border-white/8">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#100F13] border border-white/15 hover:border-[#B58ABD] text-xs font-medium text-[#F6F4F8] cursor-pointer">
                <Camera className="w-4 h-4 text-[#B58ABD]" />
                Changer la photo de profil
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-[#746D7B]">JPG, PNG ou WebP</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Nom affiché</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Nom complet</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Téléphone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+509 ..."
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Ville</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Port-au-Prince"
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A39CA9] mb-1.5">Adresse de livraison</label>
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Rue, numéro, quartier"
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#A39CA9] mb-1.5">Notes de livraison</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </button>
          </form>
        </div>
      )}

      {/* Favorites Tab */}
      {tab === 'favorites' && (
        <div>
          {favoriteProducts.length === 0 ? (
            <div className="bg-[#18171D] border border-white/8 p-12 text-center">
              <Heart className="w-8 h-8 text-[#B58ABD]/60 mx-auto mb-3" strokeWidth={1.5} />
              <p className="font-display text-2xl text-[#F6F4F8] mb-2">Aucun favori enregistré</p>
              <p className="text-sm text-[#A39CA9]">
                Cliquez sur le cœur d&apos;un produit pour le sauvegarder ici.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {favoriteProducts.map((product) => (
                <article key={product.id} className="bg-[#18171D] border border-white/8 flex flex-col">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="aspect-[4/3] w-full overflow-hidden bg-[#100F13] cursor-pointer"
                  >
                    <SafeImage src={product.primaryPhotoUrl} alt={product.name} />
                  </button>
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F6F4F8] truncate">{product.name}</p>
                      <p className="font-mono tabular-nums text-xs text-[#B58ABD] mt-0.5">
                        {formatPrice(product.price, product.currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(product)}
                      className="text-xs text-[#A39CA9] hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      Retirer
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* OFFICIAL MERLOO STORE WHATSAPP CONTACT BUTTON — EXCLUSIVELY AT THE BOTTOM OF CUSTOMER PROFILE */}
      <div className="pt-4 border-t border-white/10">
        <div className="bg-[#18171D] border border-[#B58ABD]/35 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
              Besoin d&apos;aide ou d&apos;informations ?
            </h2>
            <p className="text-xs sm:text-sm text-[#A39CA9] leading-relaxed">
              Écrivez directement à Merloo sur WhatsApp ({MERLOO_WHATSAPP_NUMBER}) pour toute question sur nos produits ou commandes.
            </p>
          </div>

          <a
            href={buildMerlooWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Contacter Merloo Store
          </a>
        </div>
      </div>
    </section>
  );
};
