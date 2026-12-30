import React, { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Category, Product, StoreSettings } from '../types';
import { GENERATED_ASSETS } from '../lib/constants';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface HomeViewProps {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  favorites: string[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenCatalog: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  settings,
  categories,
  products,
  favorites,
  loading,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onSelectCategory,
  onSelectProduct,
  onToggleFavorite,
  onQuickAdd,
  onOpenCatalog,
}) => {
  const [collectionTab, setCollectionTab] = useState<'featured' | 'new' | 'popular'>('featured');

  const featuredProducts = products.filter((p) => p.isFeatured);
  const newArrivals = products.filter((p) => p.isNewArrival);
  const popularProducts = products.filter((p) => p.isPopular);

  const displayedTabProducts =
    collectionTab === 'featured'
      ? featuredProducts.length > 0
        ? featuredProducts
        : products
      : collectionTab === 'new'
        ? newArrivals.length > 0
          ? newArrivals
          : products
        : popularProducts.length > 0
          ? popularProducts
          : products;

  return (
    <div>
      {/* Storefront Search Layer (Alibaba marketplace inspiration, luxury minimal styling) */}
      <section className="border-b border-white/8 bg-[#141319]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="flex items-stretch gap-0 max-w-3xl mx-auto"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#A39CA9] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher un sac, une montre, un parfum, des lunettes..."
                className="w-full h-12 pl-11 pr-4 bg-[#100F13] border border-white/12 border-r-0 text-sm text-[#F6F4F8] placeholder:text-[#746D7B] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>
            <button
              type="submit"
              className="h-12 px-6 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Rechercher
            </button>
          </form>

          {categories.length > 0 && (
            <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar pt-1">
              <button
                type="button"
                onClick={onOpenCatalog}
                className="px-3.5 py-1.5 text-xs font-medium text-[#F6F4F8] bg-[#1F1D26] hover:bg-[#B58ABD] hover:text-[#100F13] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tout voir
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#A39CA9] hover:text-[#F6F4F8] hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Editorial Hero Campaign */}
      <section className="relative w-full overflow-hidden border-b border-white/8 bg-[#100F13]">
        <div className="max-w-[1380px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center px-6 sm:px-10 lg:px-12 py-12 lg:py-20 order-2 lg:order-1">
            <p className="text-xs tracking-[0.22em] uppercase text-[#B58ABD] mb-4">
              Collection officielle
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold text-[#F6F4F8] leading-[1.06] mb-5">
              {settings.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-[#A39CA9] leading-relaxed max-w-md mb-8">
              {settings.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] transition-colors cursor-pointer whitespace-nowrap"
              >
                Explorer la boutique
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#746D7B]">
                MonCash · NatCash · Livraison
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[280px] sm:min-h-[380px] lg:min-h-[500px] order-1 lg:order-2 bg-[#18171D]">
            <SafeImage
              src={GENERATED_ASSETS.hero}
              alt="Campagne éditoriale MERLOO STORE"
              className="w-full h-full object-cover"
            />
            <div
              className="hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#100F13] to-transparent pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* Primary Curated Collection Tabs (Featured / New Arrivals / Popular) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10 pb-5 border-b border-white/8">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD] mb-2">
              Sélection MERLOO
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F4F8]">
              {collectionTab === 'featured'
                ? 'Produits en vedette'
                : collectionTab === 'new'
                  ? 'Nouveautés'
                  : 'Produits populaires'}
            </h2>
          </div>

          <div className="inline-flex items-center p-1 bg-[#18171D] border border-white/8 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setCollectionTab('featured')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                collectionTab === 'featured'
                  ? 'bg-[#B58ABD] text-[#100F13]'
                  : 'text-[#A39CA9] hover:text-[#F6F4F8]'
              }`}
            >
              En vedette
            </button>
            <button
              type="button"
              onClick={() => setCollectionTab('new')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                collectionTab === 'new'
                  ? 'bg-[#B58ABD] text-[#100F13]'
                  : 'text-[#A39CA9] hover:text-[#F6F4F8]'
              }`}
            >
              Nouveautés
            </button>
            <button
              type="button"
              onClick={() => setCollectionTab('popular')}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                collectionTab === 'popular'
                  ? 'bg-[#B58ABD] text-[#100F13]'
                  : 'text-[#A39CA9] hover:text-[#F6F4F8]'
              }`}
            >
              Populaires
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="bg-[#18171D] border border-white/6 animate-pulse">
                <div className="aspect-[4/3] bg-white/5" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-white/6" />
                  <div className="h-5 w-48 bg-white/8" />
                  <div className="h-4 w-28 bg-white/6 mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedTabProducts.length === 0 ? (
          <div className="bg-[#18171D] border border-white/8 p-12 text-center">
            <h3 className="font-display text-2xl text-[#F6F4F8] mb-2">
              Le catalogue se prépare
            </h3>
            <p className="text-sm text-[#A39CA9] max-w-md mx-auto leading-relaxed">
              Aucun article publié pour le moment. Les administrateurs CARL et MERLOO peuvent publier les premiers produits depuis leur espace privé.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {displayedTabProducts.slice(0, 6).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isFavorite={favorites.includes(product.id)}
                onSelect={onSelectProduct}
                onToggleFavorite={onToggleFavorite}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        )}
      </section>

      {/* Editorial Promotional Banner */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-[#18171D] border border-white/8 items-stretch overflow-hidden">
          <div className="lg:col-span-7 relative min-h-[240px] sm:min-h-[320px]">
            <SafeImage
              src={GENERATED_ASSETS.promoAccessories}
              alt="Accessoires signature MERLOO STORE"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-5 flex flex-col justify-center p-8 sm:p-12">
            <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD] mb-3">
              Sélection atelier
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F4F8] leading-tight mb-4">
              {settings.promoTitle}
            </h2>
            <p className="text-sm text-[#A39CA9] leading-relaxed mb-7">
              {settings.promoSubtitle}
            </p>
            <div>
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#B58ABD] text-[#B58ABD] hover:bg-[#B58ABD] hover:text-[#100F13] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Voir tout le catalogue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
