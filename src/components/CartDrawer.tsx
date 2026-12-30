import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { CartItem, CurrencyCode, StoreSettings } from '../types';
import { formatPrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: StoreSettings;
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemove: (itemId: string) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  settings,
  onUpdateQty,
  onRemove,
  onCheckout,
}) => {
  if (!open) return null;

  const currency: CurrencyCode = items[0]?.currency || settings.currency || 'HTG';
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const freeShippingReached = settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold;
  const deliveryFee = items.length === 0 ? 0 : freeShippingReached ? 0 : settings.deliveryFee;
  const total = subtotal + deliveryFee;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="relative w-full max-w-md bg-[#18171D] border-l border-white/10 h-full flex flex-col shadow-2xl"
        aria-label="Votre panier"
      >
        <div className="px-6 py-5 border-b border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#B58ABD]" strokeWidth={1.6} />
            <h2 className="font-display text-2xl font-semibold text-[#F6F4F8]">Votre panier</h2>
            <span className="text-xs font-mono tabular-nums text-[#A39CA9]">
              ({items.reduce((s, i) => s + i.quantity, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 inline-flex items-center justify-center text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
            aria-label="Fermer le panier"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <ShoppingBag className="w-10 h-10 text-[#B58ABD]/50 mb-4" strokeWidth={1.3} />
            <p className="font-display text-2xl text-[#F6F4F8] mb-2">Votre panier est vide</p>
            <p className="text-sm text-[#A39CA9] mb-6 leading-relaxed">
              Explorez nos collections et ajoutez vos pièces favorites pour passer commande.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 bg-[#B58ABD] text-[#100F13] text-sm font-semibold hover:bg-[#C8A2CF] transition-colors cursor-pointer"
            >
              Découvrir le catalogue
            </button>
          </div>
        ) : (
          <>
            {settings.freeDeliveryThreshold > 0 && (
              <div className="px-6 py-3 bg-[#100F13]/70 border-b border-white/6 text-xs text-[#A39CA9]">
                {freeShippingReached ? (
                  <span className="text-[#B58ABD] font-medium">
                    Livraison offerte débloquée pour cette commande.
                  </span>
                ) : (
                  <span>
                    Ajoutez <strong className="text-[#F6F4F8] font-mono tabular-nums">{formatPrice(settings.freeDeliveryThreshold - subtotal, currency)}</strong> pour la livraison offerte.
                  </span>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-white/6">
              {items.map((item) => (
                <div key={item.id} className="py-4 flex gap-4">
                  <div className="w-20 h-20 shrink-0 bg-[#100F13] overflow-hidden border border-white/6">
                    <SafeImage src={item.productPhotoUrl} alt={item.productName} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F6F4F8] line-clamp-2 leading-snug">
                        {item.productName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        className="text-[#746D7B] hover:text-rose-400 transition-colors p-1 cursor-pointer shrink-0"
                        aria-label={`Supprimer ${item.productName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {(item.selectedSize || item.selectedColor) && (
                      <p className="text-xs text-[#A39CA9] mt-1">
                        {[item.selectedSize, item.selectedColor].filter(Boolean).join(' · ')}
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-white/12 bg-[#100F13]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          className="h-8 w-8 inline-flex items-center justify-center text-[#F6F4F8] hover:text-[#B58ABD] cursor-pointer"
                          aria-label="Diminuer la quantité"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono tabular-nums text-[#F6F4F8]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          className="h-8 w-8 inline-flex items-center justify-center text-[#F6F4F8] hover:text-[#B58ABD] cursor-pointer"
                          aria-label="Augmenter la quantité"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="font-mono tabular-nums text-sm text-[#F6F4F8]">
                        {formatPrice(item.unitPrice * item.quantity, item.currency)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-5 border-t border-white/10 bg-[#100F13] space-y-3">
              <div className="flex justify-between text-sm text-[#A39CA9]">
                <span>Sous-total</span>
                <span className="font-mono tabular-nums text-[#F6F4F8]">{formatPrice(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-sm text-[#A39CA9]">
                <span>Livraison estimée</span>
                <span className="font-mono tabular-nums text-[#F6F4F8]">
                  {deliveryFee === 0 ? 'Offerte' : formatPrice(deliveryFee, currency)}
                </span>
              </div>
              <div className="pt-3 border-t border-white/8 flex justify-between items-baseline">
                <span className="text-sm font-semibold text-[#F6F4F8]">Total</span>
                <span className="font-mono tabular-nums text-lg font-medium text-[#B58ABD]">
                  {formatPrice(total, currency)}
                </span>
              </div>

              <button
                type="button"
                onClick={onCheckout}
                className="w-full py-3.5 px-6 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] transition-colors cursor-pointer mt-2"
              >
                Passer à la caisse
              </button>
              <p className="text-xs text-center text-[#746D7B]">
                MonCash · NatCash · Paiement à la livraison
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};
