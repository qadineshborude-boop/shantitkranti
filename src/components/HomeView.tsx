import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, PackageCheck, ShieldCheck, Truck, Upload } from 'lucide-react';
import { HERO_IMAGE, IMG_CORPORATE, IMG_HOODIE, IMG_LEATHER, IMG_MUG } from '../data/seedCatalog';
import type { AppRoute, Category, Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ products, categories, loading, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<string>('featured');

  const showcasedProducts = useMemo(() => {
    if (activeTab === 'featured') {
      const feat = products.filter((p) => p.is_featured);
      return (feat.length > 0 ? feat : products).slice(0, 6);
    }
    return products.filter((p) => p.category_slug === activeTab).slice(0, 6);
  }, [products, activeTab]);

  return (
    <div className="bg-white">
      {/* 1. Hero Campaign Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 lg:pt-10 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-medium text-orange-700 tracking-wide">
              Custom Apparel · Personalized Gifts · Corporate Kits
            </p>
            <h1 className="mt-3 text-[clamp(2rem,4vw,3.35rem)] font-extrabold tracking-tight text-zinc-900 leading-[1.08] text-balance font-display">
              Your design, printed right before dispatch.
            </h1>
            <p className="mt-4 text-base text-zinc-600 leading-relaxed max-w-md">
              Oversized hoodies, sublimation mugs, engraved leather gift boxes, and employee joining kits—preview your logo or name live and order with zero minimum hassles.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ view: 'shop' })}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9480F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                Explore Catalog
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ view: 'corporate' })}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                Bulk & Corporate Quote
              </button>
            </div>
            <div className="mt-7 pt-6 border-t border-zinc-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-zinc-700" />
                Free digital proof
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-zinc-700" />
                Pan-India dispatch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <PackageCheck className="w-4 h-4 text-zinc-700" />
                Low MOQ from 1 pc
              </span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative aspect-[16/10] lg:aspect-auto lg:h-full min-h-[280px] sm:min-h-[380px] rounded-2xl overflow-hidden bg-[#F4F4F5] border border-zinc-200/80">
              <img
                src={HERO_IMAGE}
                alt="Shantit Kranti custom hoodie, coffee mugs, and personalized leather gift box"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-xs text-white/80">Featured Collection</p>
                  <p className="mt-0.5 text-lg font-bold font-display">
                    Apparel, Drinkware & Executive Sets
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'product', slug: 'leather-wallet-keychain-pen-set' })}
                  className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0"
                >
                  Customize Gift Set
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Quick 4-Card Category Strip directly below hero */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: 'Hoodies & Tees', meta: 'From ₹499', slug: 'apparel', img: IMG_HOODIE },
            { label: 'Mugs & Sippers', meta: 'From ₹249', slug: 'drinkware', img: IMG_MUG },
            { label: 'Leather Gift Sets', meta: 'From ₹599', slug: 'leather', img: IMG_LEATHER },
            { label: 'Corporate Kits', meta: 'MOQ 5 pcs', slug: 'corporate', img: IMG_CORPORATE },
          ].map((item) => (
            <button
              key={item.slug}
              type="button"
              onClick={() => onNavigate({ view: 'shop', category: item.slug })}
              className="group flex items-center gap-3.5 rounded-xl border border-zinc-200/80 bg-[#FAFAFA] p-2.5 text-left hover:bg-white hover:shadow-sm transition-all min-h-[72px]"
            >
              <div className="w-14 h-14 rounded-lg overflow-hidden bg-zinc-200 shrink-0">
                <img
                  src={item.img}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 truncate font-display">{item.label}</p>
                <p className="text-xs text-zinc-500 tabular-nums mt-0.5">{item.meta}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Featured Collection Grid with Interactive Category Filter Tabs */}
      <section className="bg-[#FAFAFA] border-y border-zinc-200/70 py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 font-display">
                Bestsellers & Custom Blanks
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600">
                Custom apparel, personalized gifts, and corporate kits crafted for quick pan-India dispatch.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'shop' })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-900 hover:text-[#D9480F] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              View all {products.length} products
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setActiveTab('featured')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                activeTab === 'featured'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-400'
              }`}
            >
              Featured
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setActiveTab(cat.slug)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                  activeTab === cat.slug
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-400'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="rounded-xl border border-zinc-200 bg-white overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-zinc-200" />
                  <div className="p-4 space-y-3">
                    <div className="h-3 w-24 bg-zinc-200 rounded" />
                    <div className="h-5 w-3/4 bg-zinc-200 rounded" />
                    <div className="h-4 w-1/3 bg-zinc-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : showcasedProducts.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
              <p className="text-sm text-zinc-600">No products in this category yet.</p>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {showcasedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={(slug) => onNavigate({ view: 'product', slug })}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. How Customization Works & Corporate Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 font-display text-balance">
                Simple 3-step custom printing for individuals & teams
              </h2>
              <p className="mt-2.5 text-sm text-zinc-600 leading-relaxed max-w-lg">
                Whether you need one personalized birthday magic mug or 100 employee welcome kits, you approve the digital proof before we print.
              </p>

              <div className="mt-8 divide-y divide-zinc-200 border-t border-b border-zinc-200">
                {[
                  {
                    num: '01',
                    title: 'Pick your product & quantity tier',
                    desc: 'Select garment size, color, or gift finish. Unit prices automatically drop at 5, 15, and 50+ pieces.',
                    icon: PackageCheck,
                  },
                  {
                    num: '02',
                    title: 'Upload logo, photo, or custom name',
                    desc: 'Preview your artwork live right on the product mockup with instant font and ink color switching.',
                    icon: Upload,
                  },
                  {
                    num: '03',
                    title: 'Approve digital proof & fast dispatch',
                    desc: 'We share a print-ready mockup on WhatsApp or email before production and ship pan-India with tracking.',
                    icon: CheckCircle2,
                  },
                ].map((step) => (
                  <div key={step.num} className="py-5 flex items-start gap-4">
                    <span className="font-mono text-xs font-medium text-zinc-400 mt-1 tabular-nums">
                      {step.num}
                    </span>
                    <div className="flex-1">
                      <h3 className="text-sm font-semibold text-zinc-900 font-display">{step.title}</h3>
                      <p className="mt-1 text-sm text-zinc-600 leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full rounded-2xl bg-zinc-900 text-white overflow-hidden flex flex-col">
              <div className="aspect-[16/9] w-full overflow-hidden">
                <img
                  src={IMG_CORPORATE}
                  alt="5-in-1 employee welcome joining kit with bottle, diary, phone stand, badge and pen"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8 flex flex-col flex-1 justify-between">
                <div>
                  <p className="text-xs text-orange-400 font-medium">GST Invoicing · Bulk Discounts</p>
                  <h3 className="mt-2 text-2xl font-bold font-display text-balance">
                    Corporate Gifting & Employee Joining Kits
                  </h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Launch branded polos, sippers, magnetic name badges, diaries, and engraved leather gift boxes starting at just 5 kits.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'corporate' })}
                    className="rounded-lg bg-[#D9480F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    Request Bulk Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'product', slug: 'employee-welcome-joining-kit' })}
                    className="rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    View 5-in-1 Kit
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
