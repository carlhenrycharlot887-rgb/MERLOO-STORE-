import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Category, Product } from '../types';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  categories: Category[];
  products: Product[];
  favorites: string[];
  loading: boolean;
  searchQuery: string;
  selectedCategoryId: string;
  onSearchChange: (q: string) => void;
  onSelectCategory: (id: string) => void;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  categories,
  products,
  favorites,
  loading,
  searchQuery,
  selectedCategoryId,
  onSearchChange,
  onSelectCategory,
  onSelectProduct,
  onToggleFavorite,
  onQuickAdd,
}) => {
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategoryId && p.categoryId !== selectedCategoryId) return false;
      if (onlyAvailable && p.stock <= 0) return false;
      if (q) {
        const hay = `${p.name} ${p.categoryName} ${p.description} ${p.colors.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, searchQuery, selectedCategoryId, onlyAvailable, sortBy]);

  return (
    <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="mb-8 pb-6 border-b border-white/8">
        <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD] mb-2">Boutique</p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#F6F4F8]">
            Catalogue complet
          </h1>
          <span className="text-xs font-mono tabular-nums text-[#A39CA9]">
            {filtered.length} article{filtered.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div className="relative w-full lg:max-w-md">
          <Search className="w-4 h-4 text-[#A39CA9] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filtrer par nom, catégorie ou couleur..."
            className="w-full h-11 pl-11 pr-9 bg-[#18171D] border border-white/12 text-sm text-[#F6F4F8] placeholder:text-[#746D7B] focus:outline-none focus:border-[#B58ABD]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
              aria-label="Effacer la recherche"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#A39CA9] cursor-pointer select-none px-3 py-2 bg-[#18171D] border border-white/10">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="accent-[#B58ABD]"
            />
            En stock uniquement
          </label>

          <div className="inline-flex items-center gap-2 px-3 py-2 bg-[#18171D] border border-white/10">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#A39CA9]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'default' | 'price_asc' | 'price_desc')}
              className="bg-transparent text-xs text-[#F6F4F8] focus:outline-none cursor-pointer"
            >
              <option value="default" className="bg-[#18171D]">Tri par défaut</option>
              <option value="price_asc" className="bg-[#18171D]">Prix croissant</option>
              <option value="price_desc" className="bg-[#18171D]">Prix décroissant</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-6">
        <button
          type="button"
          onClick={() => onSelectCategory('')}
          className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
            selectedCategoryId === ''
              ? 'bg-[#B58ABD] text-[#100F13] border-[#B58ABD]'
              : 'bg-[#18171D] text-[#A39CA9] border-white/8 hover:text-[#F6F4F8]'
          }`}
        >
          Toutes les catégories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
              selectedCategoryId === cat.id
                ? 'bg-[#B58ABD] text-[#100F13] border-[#B58ABD]'
                : 'bg-[#18171D] text-[#A39CA9] border-white/8 hover:text-[#F6F4F8]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="bg-[#18171D] border border-white/6 animate-pulse">
              <div className="aspect-[4/3] bg-white/5" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-24 bg-white/6" />
                <div className="h-5 w-44 bg-white/8" />
                <div className="h-4 w-24 bg-white/6" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#18171D] border border-white/8 p-12 text-center">
          <p className="font-display text-2xl text-[#F6F4F8] mb-2">Aucun résultat trouvé</p>
          <p className="text-sm text-[#A39CA9] mb-5">
            Essayez un autre mot-clé ou réinitialisez les filtres actifs.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onSelectCategory('');
              setOnlyAvailable(false);
            }}
            className="px-5 py-2.5 bg-[#B58ABD] text-[#100F13] text-xs font-semibold cursor-pointer hover:bg-[#C8A2CF]"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {filtered.map((product) => (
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
  );
};
