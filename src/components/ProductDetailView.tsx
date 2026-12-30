import React, { useEffect, useState } from 'react';
import { ArrowLeft, Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import { Product, ProductPhoto } from '../types';
import { fetchProductPhotos } from '../lib/storeApi';
import { formatPrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

interface ProductDetailViewProps {
  product: Product;
  isFavorite: boolean;
  onBack: () => void;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product, qty: number, size: string, color: string) => void;
  onBuyNow: (product: Product, qty: number, size: string, color: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  isFavorite,
  onBack,
  onToggleFavorite,
  onAddToCart,
  onBuyNow,
}) => {
  const [photos, setPhotos] = useState<ProductPhoto[]>([]);
  const [selectedUrl, setSelectedUrl] = useState(product.primaryPhotoUrl);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || '');
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || '');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setSelectedUrl(product.primaryPhotoUrl);
    setSelectedSize(product.sizes[0] || '');
    setSelectedColor(product.colors[0] || '');
    setQty(1);
    let active = true;
    fetchProductPhotos(product.id)
      .then((res) => {
        if (!active) return;
        setPhotos(res);
        if (res.length > 0 && !product.primaryPhotoUrl) {
          setSelectedUrl(res[0].url);
        }
      })
      .catch(() => {
        if (active) setPhotos([]);
      });
    return () => {
      active = false;
    };
  }, [product]);

  const galleryUrls =
    photos.length > 0
      ? photos.map((p) => p.url)
      : product.primaryPhotoUrl
        ? [product.primaryPhotoUrl]
        : [];

  const inStock = product.stock > 0;
  const maxQty = Math.min(99, Math.max(1, product.stock));

  return (
    <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#A39CA9] hover:text-[#F6F4F8] mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour au catalogue
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Multi-photo gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] w-full bg-[#18171D] border border-white/8 overflow-hidden">
            <SafeImage src={selectedUrl || galleryUrls[0]} alt={product.name} />
          </div>

          {galleryUrls.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {galleryUrls.map((url, idx) => (
                <button
                  key={`${url.slice(0, 24)}-${idx}`}
                  type="button"
                  onClick={() => setSelectedUrl(url)}
                  className={`aspect-[4/3] overflow-hidden border transition-colors cursor-pointer bg-[#18171D] ${
                    selectedUrl === url
                      ? 'border-[#B58ABD]'
                      : 'border-white/8 opacity-75 hover:opacity-100'
                  }`}
                  aria-label={`Afficher photo ${idx + 1}`}
                >
                  <SafeImage src={url} alt={`${product.name} photo ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky purchase module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-[#18171D] border border-white/8 p-6 sm:p-8 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#A39CA9] mb-2">
              <span>{product.categoryName}</span>
              <span>
                {!inStock
                  ? 'Rupture de stock'
                  : product.stock <= product.lowStockThreshold
                    ? `Stock limité (${product.stock})`
                    : `Disponible (${product.stock})`}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F4F8] leading-tight">
              {product.name}
            </h1>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono tabular-nums text-2xl font-medium text-[#B58ABD]">
                {formatPrice(product.price, product.currency)}
              </span>
              {product.compareAtPrice > product.price && (
                <span className="font-mono tabular-nums text-sm text-[#746D7B] line-through">
                  {formatPrice(product.compareAtPrice, product.currency)}
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-[#A39CA9] leading-relaxed border-t border-white/8 pt-5">
            {product.description || 'Description détaillée disponible auprès de MERLOO STORE.'}
          </p>

          {product.sizes.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[#F6F4F8] mb-2.5">
                Taille : <span className="text-[#A39CA9] font-normal">{selectedSize}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-[#B58ABD] text-[#100F13] border-[#B58ABD]'
                        : 'bg-[#100F13] text-[#F6F4F8] border-white/12 hover:border-[#B58ABD]/60'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.colors.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[#F6F4F8] mb-2.5">
                Couleur : <span className="text-[#A39CA9] font-normal">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      selectedColor === color
                        ? 'bg-[#B58ABD] text-[#100F13] border-[#B58ABD]'
                        : 'bg-[#100F13] text-[#F6F4F8] border-white/12 hover:border-[#B58ABD]/60'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 space-y-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-white/14 bg-[#100F13] h-12">
                <button
                  type="button"
                  onClick={() => setQty((v) => Math.max(1, v - 1))}
                  className="h-12 w-11 inline-flex items-center justify-center text-[#F6F4F8] hover:text-[#B58ABD] cursor-pointer"
                  aria-label="Diminuer la quantité"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-mono tabular-nums text-sm text-[#F6F4F8]">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((v) => Math.min(maxQty, v + 1))}
                  className="h-12 w-11 inline-flex items-center justify-center text-[#F6F4F8] hover:text-[#B58ABD] cursor-pointer"
                  aria-label="Augmenter la quantité"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={() => onAddToCart(product, qty, selectedSize, selectedColor)}
                className="flex-1 h-12 px-5 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                {inStock ? 'Ajouter au panier' : 'Indisponible'}
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(product)}
                className="h-12 w-12 inline-flex items-center justify-center bg-[#100F13] border border-white/14 text-[#F6F4F8] hover:border-[#B58ABD] cursor-pointer shrink-0"
                aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              >
                <Heart
                  className="w-4 h-4"
                  fill={isFavorite ? '#B58ABD' : 'none'}
                  stroke={isFavorite ? '#B58ABD' : 'currentColor'}
                />
              </button>
            </div>

            {inStock && (
              <button
                type="button"
                onClick={() => onBuyNow(product, qty, selectedSize, selectedColor)}
                className="w-full h-12 border border-[#B58ABD] text-[#B58ABD] hover:bg-[#B58ABD] hover:text-[#100F13] font-semibold text-sm transition-colors cursor-pointer"
              >
                Acheter maintenant
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-white/8 text-xs text-[#A39CA9] space-y-1.5">
            <p>Modes de paiement acceptés : MonCash, NatCash et paiement à la livraison.</p>
            <p>Vérification manuelle sécurisée des références de transaction.</p>
          </div>
        </div>
      </div>
    </section>
  );
};
