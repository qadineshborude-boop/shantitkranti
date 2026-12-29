import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { getSourceInitials } from '../lib/supabase';
import type { Category, Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface ShopViewProps {
  products: Product[];
  categories: Category[];
  initialCategory?: string;
  initialQuery?: string;
  loading: boolean;
  onSelectProduct: (slug: string) => void;
}

export const ShopView: React.FC<ShopViewProps> = ({
  products,
  categories,
  initialCategory = 'all',
  initialQuery = '',
  loading,
  onSelectProduct,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating'>('featured');
  const [onlySinglePc, setOnlySinglePc] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.category_slug !== selectedCategory) return false;
      if (selectedSource !== 'all' && p.source_ref !== selectedSource) return false;
      if (onlySinglePc && p.moq > 1) return false;
      if (q) {
        const hay = `${p.title} ${p.sku} ${p.description} ${p.category_slug} ${p.source_ref}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price_inr - b.price_inr);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.price_inr - a.price_inr);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    return [...list].sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
  }, [products, selectedCategory, selectedSource, onlySinglePc, searchQuery, sortBy]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedSource('all');
    setSearchQuery('');
    setOnlySinglePc(false);
    setSortBy('featured');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <p className="text-xs text-zinc-500">
            Catalog · {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 font-display">
            {activeCategoryObj ? activeCategoryObj.name : 'All Custom Products'}
          </h1>
          {activeCategoryObj?.description && (
            <p className="mt-1 text-sm text-zinc-600">{activeCategoryObj.description}</p>
          )}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hoodies, mugs, wallets..."
              className="w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-8 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 min-h-[44px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      {/* Category Filter Row */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[38px] ${
            selectedCategory === 'all'
              ? 'bg-zinc-900 text-white'
              : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setSelectedCategory(cat.slug)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[38px] ${
              selectedCategory === cat.slug
                ? 'bg-zinc-900 text-white'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Secondary Filter Toolbar */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-zinc-600">
        <div className="flex items-center gap-1.5 text-zinc-500">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Collection:</span>
        </div>
        {['all', 'Shantit Kranti', 'Deeher Gifts', 'PrintMine Style'].map((src) => (
          <button
            key={src}
            type="button"
            onClick={() => setSelectedSource(src)}
            className={`py-1 font-medium border-b-2 transition-colors whitespace-nowrap ${
              selectedSource === src
                ? 'border-[#D9480F] text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            {src === 'all' ? 'All Lines' : getSourceInitials(src)}
          </button>
        ))}

        <label className="ml-auto inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlySinglePc}
            onChange={(e) => setOnlySinglePc(e.target.checked)}
            className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
          />
          <span className="text-zinc-700 font-medium">Available as 1 pc</span>
        </label>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="rounded-xl border border-zinc-200 bg-white overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-zinc-200" />
              <div className="p-4 space-y-3">
                <div className="h-3 w-20 bg-zinc-200 rounded" />
                <div className="h-5 w-3/4 bg-zinc-200 rounded" />
                <div className="h-4 w-28 bg-zinc-200 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-zinc-300 bg-[#FAFAFA] p-12 text-center">
          <p className="text-base font-semibold text-zinc-900 font-display">No matching products</p>
          <p className="mt-1 text-sm text-zinc-500">Try clearing a filter or searching for another item.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
          ))}
        </div>
      )}
    </div>
  );
};
