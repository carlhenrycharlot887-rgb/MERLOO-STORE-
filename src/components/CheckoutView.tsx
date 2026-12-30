import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import { CartItem, CurrencyCode, PaymentMethod, StoreSettings, UserPrivate, UserPublic } from '../types';
import { PAYMENT_METHOD_LABELS } from '../lib/constants';
import { submitOrder } from '../lib/storeApi';
import { formatPrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

interface CheckoutViewProps {
  items: CartItem[];
  settings: StoreSettings;
  userPublic: UserPublic | null;
  userPrivate: UserPrivate | null;
  onBack: () => void;
  onRequireAuth: () => void;
  onOrderCreated: (orderId: string, orderNumber: string) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  settings,
  userPublic,
  userPrivate,
  onBack,
  onRequireAuth,
  onOrderCreated,
}) => {
  const [customerName, setCustomerName] = useState(userPrivate?.fullName || userPublic?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(userPrivate?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(userPrivate?.deliveryAddress || '');
  const [deliveryCity, setDeliveryCity] = useState(userPrivate?.city || '');
  const [deliveryNotes, setDeliveryNotes] = useState(userPrivate?.notes || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('moncash');
  const [transactionRef, setTransactionRef] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [senderName, setSenderName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{ orderId: string; orderNumber: string; method: PaymentMethod } | null>(null);

  useEffect(() => {
    if (userPrivate) {
      if (!customerName && userPrivate.fullName) setCustomerName(userPrivate.fullName);
      if (!customerPhone && userPrivate.phone) setCustomerPhone(userPrivate.phone);
      if (!deliveryAddress && userPrivate.deliveryAddress) setDeliveryAddress(userPrivate.deliveryAddress);
      if (!deliveryCity && userPrivate.city) setDeliveryCity(userPrivate.city);
    }
  }, [userPrivate]);

  const currency: CurrencyCode = items[0]?.currency || settings.currency || 'HTG';
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const freeShippingReached = settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold;
  const deliveryFee = items.length === 0 ? 0 : freeShippingReached ? 0 : settings.deliveryFee;
  const total = subtotal + deliveryFee;

  const isMobileMoney = paymentMethod === 'moncash' || paymentMethod === 'natcash';
  const officialNumber =
    paymentMethod === 'moncash' ? settings.moncashNumber : settings.natcashNumber;
  const officialName =
    paymentMethod === 'moncash' ? settings.moncashAccountName : settings.natcashAccountName;
  const instructions =
    paymentMethod === 'moncash' ? settings.moncashInstructions : settings.natcashInstructions;

  const handleCopyNumber = () => {
    if (!officialNumber) return;
    void navigator.clipboard?.writeText(officialNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!userPublic) {
      onRequireAuth();
      return;
    }
    if (items.length === 0) {
      setError('Votre panier est vide.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !deliveryAddress.trim() || !deliveryCity.trim()) {
      setError('Veuillez remplir tous les champs obligatoires de livraison.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitOrder({
        userId: userPublic.uid,
        items,
        customerName,
        customerEmail: userPrivate?.email || '',
        customerPhone,
        deliveryAddress,
        deliveryCity,
        deliveryNotes,
        deliveryFee,
        currency,
        paymentMethod,
        transactionRef: isMobileMoney ? transactionRef : '',
        senderPhone: isMobileMoney ? senderPhone : '',
        senderName: isMobileMoney ? senderName : '',
      });
      setConfirmedOrder({ orderId: result.orderId, orderNumber: result.orderNumber, method: paymentMethod });
      onOrderCreated(result.orderId, result.orderNumber);
    } catch (err) {
      setError(
        err instanceof Error
          ? "Impossible d'enregistrer votre commande pour le moment. Vérifiez votre connexion et réessayez."
          : 'Erreur lors de la validation de la commande.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#18171D] border border-[#B58ABD]/40 p-8 sm:p-12 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-[#B58ABD] mx-auto" strokeWidth={1.5} />
          <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD]">Commande enregistrée</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F4F8]">
            Merci pour votre commande
          </h1>
          <p className="font-mono tabular-nums text-base text-[#F6F4F8]">
            Numéro : <strong className="text-[#B58ABD]">{confirmedOrder.orderNumber}</strong>
          </p>
          <p className="text-sm text-[#A39CA9] leading-relaxed max-w-md mx-auto">
            {confirmedOrder.method === 'cod'
              ? 'Votre commande en paiement à la livraison est en attente de confirmation par notre équipe.'
              : transactionRef.trim()
                ? `Votre référence ${PAYMENT_METHOD_LABELS[confirmedOrder.method]} a été transmise. Un administrateur MERLOO STORE la vérifiera avant de confirmer la commande.`
                : `Votre commande est enregistrée en attente de paiement ${PAYMENT_METHOD_LABELS[confirmedOrder.method]}. Vous pourrez soumettre votre référence de transaction depuis votre profil.`}
          </p>
          <div className="pt-4">
            <button
              type="button"
              onClick={onBack}
              className="px-7 py-3 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] transition-colors cursor-pointer"
            >
              Suivre ma commande dans mon profil
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#A39CA9] hover:text-[#F6F4F8] mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour
      </button>

      <div className="mb-8 pb-5 border-b border-white/8">
        <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD] mb-2">Finalisation</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F4F8]">
          Passer la commande
        </h1>
      </div>

      {!userPublic && (
        <div className="mb-8 p-5 bg-[#18171D] border border-[#B58ABD]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#F6F4F8]">Connexion requise</p>
            <p className="text-xs text-[#A39CA9] mt-1">
              Connectez-vous ou créez un compte pour enregistrer votre commande et suivre son statut en temps réel.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2.5 bg-[#B58ABD] text-[#100F13] text-xs font-semibold hover:bg-[#C8A2CF] whitespace-nowrap cursor-pointer"
          >
            Se connecter
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Delivery + Payment */}
        <div className="lg:col-span-7 space-y-8">
          {error && (
            <div className="p-4 bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="bg-[#18171D] border border-white/8 p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
              1. Informations de livraison
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Nom complet *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nom et prénom"
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Téléphone *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+509 ..."
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#A39CA9] mb-1.5">Adresse complète *</label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Rue, numéro, quartier, repère"
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A39CA9] mb-1.5">Ville / Zone *</label>
                <input
                  type="text"
                  required
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="Ex. Port-au-Prince"
                  className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A39CA9] mb-1.5">Instructions de livraison (optionnel)</label>
              <textarea
                rows={2}
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Horaires souhaités, point de repère..."
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>
          </div>

          <div className="bg-[#18171D] border border-white/8 p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
              2. Mode de paiement
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['moncash', 'natcash', 'cod'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`p-4 text-left border transition-colors cursor-pointer ${
                    paymentMethod === method
                      ? 'bg-[#B58ABD]/12 border-[#B58ABD] text-[#F6F4F8]'
                      : 'bg-[#100F13] border-white/10 text-[#A39CA9] hover:border-white/25'
                  }`}
                >
                  <span className="block text-sm font-semibold text-[#F6F4F8]">
                    {PAYMENT_METHOD_LABELS[method]}
                  </span>
                  <span className="block text-xs text-[#A39CA9] mt-1">
                    {method === 'cod' ? 'À la réception' : 'Vérification manuelle'}
                  </span>
                </button>
              ))}
            </div>

            {isMobileMoney ? (
              <div className="p-5 bg-[#100F13] border border-white/10 space-y-4">
                {officialNumber ? (
                  <div className="space-y-2 pb-4 border-b border-white/8">
                    <p className="text-xs text-[#A39CA9]">
                      Compte officiel {PAYMENT_METHOD_LABELS[paymentMethod]} :
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono tabular-nums text-lg font-medium text-[#B58ABD]">
                          {officialNumber}
                        </p>
                        {officialName && (
                          <p className="text-xs text-[#F6F4F8] mt-0.5">Titulaire : {officialName}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyNumber}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/15 text-xs text-[#F6F4F8] hover:border-[#B58ABD] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copied ? 'Copié' : 'Copier'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 p-3.5 bg-amber-950/30 border border-amber-500/35 text-xs text-amber-200 leading-relaxed">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Le numéro officiel {PAYMENT_METHOD_LABELS[paymentMethod]} n&apos;a pas encore été configuré par l&apos;administrateur. Vous pouvez tout de même enregistrer votre commande en attente ou choisir le paiement à la livraison.
                    </span>
                  </div>
                )}

                {instructions && (
                  <p className="text-xs text-[#A39CA9] leading-relaxed">{instructions}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#A39CA9] mb-1.5">
                      Référence de transaction {PAYMENT_METHOD_LABELS[paymentMethod]} (si déjà payé)
                    </label>
                    <input
                      type="text"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="Ex. numéro de confirmation / ID transaction"
                      className="w-full px-3.5 py-2.5 bg-[#18171D] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A39CA9] mb-1.5">
                      Numéro expéditeur
                    </label>
                    <input
                      type="tel"
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="+509 ..."
                      className="w-full px-3.5 py-2.5 bg-[#18171D] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#A39CA9] mb-1.5">
                      Nom sur le compte expéditeur
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Nom complet"
                      className="w-full px-3.5 py-2.5 bg-[#18171D] border border-white/12 text-sm text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD]"
                    />
                  </div>
                </div>
                <p className="text-xs text-[#746D7B]">
                  Aucun paiement n&apos;est confirmé automatiquement : CARL ou MERLOO vérifie chaque référence avant expédition.
                </p>
              </div>
            ) : (
              <div className="p-5 bg-[#100F13] border border-white/10 text-xs text-[#A39CA9] leading-relaxed">
                Vous réglerez le montant exact de{' '}
                <strong className="text-[#F6F4F8] font-mono tabular-nums">
                  {formatPrice(total, currency)}
                </strong>{' '}
                en espèces au moment de la livraison de votre commande.
              </div>
            )}
          </div>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[#18171D] border border-white/8 p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">
            Récapitulatif
          </h2>

          <div className="divide-y divide-white/6 max-h-80 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.id} className="py-3 flex gap-3.5">
                <div className="w-16 h-16 shrink-0 bg-[#100F13] border border-white/6 overflow-hidden">
                  <SafeImage src={item.productPhotoUrl} alt={item.productName} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#F6F4F8] truncate">{item.productName}</p>
                  <p className="text-xs text-[#A39CA9] mt-0.5">
                    Qté {item.quantity}
                    {item.selectedSize ? ` · ${item.selectedSize}` : ''}
                    {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#F6F4F8] shrink-0">
                  {formatPrice(item.unitPrice * item.quantity, item.currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/8 space-y-2.5 text-sm">
            <div className="flex justify-between text-[#A39CA9]">
              <span>Sous-total</span>
              <span className="font-mono tabular-nums text-[#F6F4F8]">{formatPrice(subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-[#A39CA9]">
              <span>Livraison</span>
              <span className="font-mono tabular-nums text-[#F6F4F8]">
                {deliveryFee === 0 ? 'Offerte' : formatPrice(deliveryFee, currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#A39CA9]">
              <span>Paiement</span>
              <span className="text-[#F6F4F8]">{PAYMENT_METHOD_LABELS[paymentMethod]}</span>
            </div>
            <div className="pt-3 border-t border-white/8 flex justify-between items-baseline">
              <span className="font-semibold text-[#F6F4F8]">Total à payer</span>
              <span className="font-mono tabular-nums text-xl font-medium text-[#B58ABD]">
                {formatPrice(total, currency)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || items.length === 0}
            className="w-full py-3.5 px-6 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'Validation en cours...' : 'Confirmer la commande'}
          </button>
        </aside>
      </form>
    </section>
  );
};
