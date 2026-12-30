import React from 'react';
import { Heart, Plus } from 'lucide-react';
import { Product } from '../types';
import { formatPrice } from '../lib/utils';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  isFavorite: boolean;
  onSelect: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isFavorite,
  onSelect,
  onToggleFavorite,
  onQuickAdd,
}) => {
  const inStock = product.stock > 0;
  const lowStock = inStock && product.stock <= product.lowStockThreshold;
  const hasDiscount = product.compareAtPrice > product.price;

  return (
    <article className="group flex flex-col bg-[#18171D] border border-white/6 hover:border-[#B58ABD]/45 transition-all duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#141319]">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="block w-full h-full cursor-pointer focus:outline-none"
          aria-label={`Voir ${product.name}`}
        >
          <SafeImage
            src={product.primaryPhotoUrl}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product);
          }}
          className="absolute top-3 right-3 h-9 w-9 inline-flex items-center justify-center bg-[#100F13]/80 backdrop-blur-sm border border-white/10 text-[#F6F4F8] hover:text-[#B58ABD] transition-colors cursor-pointer"
          aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        >
          <Heart
            className="w-4 h-4"
            fill={isFavorite ? '#B58ABD' : 'none'}
            stroke={isFavorite ? '#B58ABD' : 'currentColor'}
          />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#A39CA9] mb-1.5">
          <span className="truncate">{product.categoryName}</span>
          <span className="shrink-0 whitespace-nowrap">
            {!inStock ? 'Rupture' : lowStock ? `${product.stock} restants` : 'En stock'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="text-left cursor-pointer focus:outline-none mb-3"
        >
          <h3 className="text-[15px] font-semibold text-[#F6F4F8] leading-snug line-clamp-2 group-hover:text-[#B58ABD] transition-colors">
            {product.name}
          </h3>
        </button>

        <div className="mt-auto pt-3 border-t border-white/6 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="font-mono tabular-nums text-[15px] font-medium text-[#F6F4F8]">
              {formatPrice(product.price, product.currency)}
            </span>
            {hasDiscount && (
              <span className="font-mono tabular-nums text-xs text-[#746D7B] line-through">
                {formatPrice(product.compareAtPrice, product.currency)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={() => onQuickAdd(product)}
            className={`h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              inStock
                ? 'bg-[#B58ABD] text-[#100F13] hover:bg-[#C8A2CF] cursor-pointer'
                : 'bg-white/6 text-[#746D7B] cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            {inStock ? 'Ajouter' : 'Épuisé'}
          </button>
        </div>
      </div>
    </article>
  );
};
