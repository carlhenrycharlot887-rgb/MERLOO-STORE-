import React, { useState } from 'react';
import {
  CheckCheck,
  ChevronDown,
  ChevronUp,
  MessageSquareText,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Order, OrderItem, OrderStatus } from '../types';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '../lib/constants';
import { fetchOrderItems, updateOrderStatusAdmin } from '../lib/storeApi';
import { formatDateTimeFr, formatPrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

interface AdminOrdersInboxDrawerProps {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  seenOrderIds: string[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onMarkAllRead: () => void;
  onMarkOneRead: (orderId: string) => void;
  onOpenAdminOrders: () => void;
}

export const AdminOrdersInboxDrawer: React.FC<AdminOrdersInboxDrawerProps> = ({
  open,
  onClose,
  orders,
  seenOrderIds,
  soundEnabled,
  onToggleSound,
  onMarkAllRead,
  onMarkOneRead,
  onOpenAdminOrders,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [itemsMap, setItemsMap] = useState<Record<string, OrderItem[]>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  if (!open) return null;

  const unreadCount = orders.filter((o) => !seenOrderIds.includes(o.id)).length;

  const handleToggleExpand = async (order: Order) => {
    onMarkOneRead(order.id);
    if (expandedId === order.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(order.id);
    if (!itemsMap[order.id]) {
      try {
        const list = await fetchOrderItems(order.id);
        setItemsMap((prev) => ({ ...prev, [order.id]: list }));
      } catch {
        // leave empty on error
      }
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await updateOrderStatusAdmin(orderId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="relative w-full max-w-md bg-[#18171D] border-l border-white/10 h-full flex flex-col shadow-2xl"
        aria-label="Messages de commandes clients"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquareText className="w-5 h-5 text-[#B58ABD] shrink-0" strokeWidth={1.7} />
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-semibold text-[#F6F4F8] leading-tight truncate">
                Commandes reçues
              </h2>
              <p className="text-[11px] text-[#A39CA9]">
                {unreadCount > 0
                  ? `${unreadCount} nouvelle${unreadCount > 1 ? 's' : ''} commande${unreadCount > 1 ? 's' : ''}`
                  : 'Toutes les commandes sont lues'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 inline-flex items-center justify-center text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer shrink-0"
            aria-label="Fermer les messages"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sound & Read Toolbar */}
        <div className="px-5 py-3 bg-[#100F13]/80 border-b border-white/6 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onToggleSound}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              soundEnabled
                ? 'border-[#B58ABD]/60 text-[#B58ABD] bg-[#B58ABD]/10'
                : 'border-white/12 text-[#746D7B]'
            }`}
            title={soundEnabled ? 'Désactiver le son' : 'Activer le son'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundEnabled ? 'Son activé' : 'Son coupé'}
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-[#B58ABD] hover:text-[#C8A2CF] font-medium cursor-pointer whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Tout lire
            </button>
          )}
        </div>

        {/* Order Messages Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {orders.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
              <MessageSquareText className="w-9 h-9 text-[#B58ABD]/45 mb-3" strokeWidth={1.4} />
              <p className="font-display text-2xl text-[#F6F4F8] mb-1.5">
                Aucune commande reçue
              </p>
              <p className="text-xs text-[#A39CA9] leading-relaxed max-w-[28ch]">
                Dès qu&apos;un client passe une commande, elle apparaît ici en temps réel avec un signal sonore.
              </p>
            </div>
          ) : (
            orders.map((ord) => {
              const isUnread = !seenOrderIds.includes(ord.id);
              const isExpanded = expandedId === ord.id;
              const items = itemsMap[ord.id] || [];

              return (
                <article
                  key={ord.id}
                  className={`border transition-colors ${
                    isUnread
                      ? 'bg-[#1F1D26] border-[#B58ABD]/65'
                      : 'bg-[#100F13] border-white/8'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleExpand(ord)}
                    className="w-full p-4 text-left space-y-2 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-[#A39CA9] flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono tabular-nums font-semibold text-[#F6F4F8]">
                            {ord.orderNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateTimeFr(ord.createdAt)}</span>
                        </p>
                        <p className="text-sm font-semibold text-[#F6F4F8] mt-1 truncate">
                          {ord.customerName}
                          {isUnread && (
                            <span className="ml-2 text-[11px] font-medium text-[#B58ABD]">
                              · Nouveau
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-medium text-[#B58ABD] shrink-0">
                        {formatPrice(ord.total, ord.currency)}
                      </span>
                    </div>

                    <p className="text-xs text-[#A39CA9] line-clamp-2">
                      {ord.itemCount} article{ord.itemCount > 1 ? 's' : ''} · {PAYMENT_METHOD_LABELS[ord.paymentMethod]} · {ord.deliveryCity}
                    </p>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#746D7B]">
                      <span>
                        {ORDER_STATUS_LABELS[ord.orderStatus]} · {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-[#A39CA9]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#A39CA9]" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-white/8 space-y-3 text-xs">
                      <div className="space-y-1 text-[#A39CA9]">
                        <p className="font-semibold text-[#F6F4F8]">Coordonnées client</p>
                        <p className="font-mono tabular-nums text-[#F6F4F8]">{ord.customerPhone}</p>
                        <p>{ord.deliveryAddress}, {ord.deliveryCity}</p>
                        {ord.deliveryNotes && (
                          <p className="italic text-[#B58ABD]/90">Note : {ord.deliveryNotes}</p>
                        )}
                      </div>

                      {items.length > 0 && (
                        <div className="divide-y divide-white/6 border-t border-white/6 pt-2">
                          {items.map((item) => (
                            <div key={item.id} className="py-2 flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-10 h-10 bg-[#18171D] border border-white/8 shrink-0 overflow-hidden">
                                  <SafeImage src={item.productPhotoUrl} alt={item.productName} />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[#F6F4F8] truncate">{item.productName}</p>
                                  <p className="text-[11px] text-[#746D7B]">
                                    Qté {item.quantity}
                                    {item.selectedSize ? ` · ${item.selectedSize}` : ''}
                                    {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                                  </p>
                                </div>
                              </div>
                              <span className="font-mono tabular-nums text-[#F6F4F8] shrink-0">
                                {formatPrice(item.lineTotal, ord.currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-2 border-t border-white/6 flex items-center justify-between gap-2">
                        <span className="text-[#A39CA9]">Statut :</span>
                        <select
                          value={ord.orderStatus}
                          disabled={updatingId === ord.id}
                          onChange={(e) => void handleStatusChange(ord.id, e.target.value as OrderStatus)}
                          className="px-2.5 py-1.5 bg-[#18171D] border border-white/15 text-xs text-[#F6F4F8] focus:outline-none focus:border-[#B58ABD] cursor-pointer"
                        >
                          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                            <option key={st} value={st} className="bg-[#18171D]">
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Footer Action */}
        <div className="px-5 py-4 border-t border-white/8 bg-[#100F13]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdminOrders();
            }}
            className="w-full py-3 bg-[#B58ABD] text-[#100F13] font-semibold text-xs hover:bg-[#C8A2CF] transition-colors cursor-pointer"
          >
            Ouvrir le tableau d&apos;administration
          </button>
        </div>
      </aside>
    </div>
  );
};
