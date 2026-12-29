import React, { useCallback, useEffect, useState } from 'react';
import {
  Grid2x2,
  Home,
  Instagram,
  Package,
  ShoppingBag,
  User,
} from 'lucide-react';
import { DEFAULT_SETTINGS, SEED_CATEGORIES } from './data/seedCatalog';
import {
  fetchCategories,
  fetchCoupons,
  fetchProducts,
  fetchStoreSettings,
  getCurrentSessionProfile,
  signOutUser,
} from './services/storeService';
import type {
  AppRoute,
  CartItem,
  Category,
  Coupon,
  Order,
  Product,
  Profile,
  StoreSettings,
} from './types/store';
import { AccountView } from './components/AccountView';
import { AdminView } from './components/AdminView';
import { AuthView } from './components/AuthView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView, OrderSuccessView } from './components/CheckoutView';
import { CorporateView } from './components/CorporateView';
import { HomeView } from './components/HomeView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ProductDetailView } from './components/ProductDetailView';
import { ShopView } from './components/ShopView';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { TrackOrderView } from './components/TrackOrderView';
import { WhatsAppWidget } from './components/WhatsAppWidget';

const CART_STORAGE_KEY = 'sk_cart_v1';

function isAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  return path === '/admin' || hash === '#/admin' || hash === '#admin';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    isAdminUrl() ? { view: 'admin' } : { view: 'home' }
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshCatalog = useCallback(async () => {
    const [prods, cats] = await Promise.all([
      fetchProducts(true),
      fetchCategories(),
    ]);
    setProducts(prods);
    if (cats.length > 0) setCategories(cats);
  }, []);

  const refreshCoupons = useCallback(async () => {
    const cpns = await fetchCoupons();
    setCoupons(cpns);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      try {
        const [prods, cats, cpns, stg, prof] = await Promise.all([
          fetchProducts(true),
          fetchCategories(),
          fetchCoupons(),
          fetchStoreSettings(),
          getCurrentSessionProfile(),
        ]);
        if (!active) return;
        setProducts(prods);
        if (cats.length > 0) setCategories(cats);
        setCoupons(cpns);
        setSettings(stg);
        setProfile(prof);
      } catch (err) {
        if (active) {
          pushToast('error', err instanceof Error ? err.message : 'Unable to load store catalog.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [pushToast]);

  useEffect(() => {
    const syncFromUrl = () => {
      if (isAdminUrl()) {
        setRoute({ view: 'admin' });
      } else {
        setRoute((prev) => (prev.view === 'admin' ? { view: 'home' } : prev));
      }
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    if (next.view === 'admin') {
      if (!isAdminUrl()) {
        window.history.pushState({}, '', '/admin');
      }
    } else if (isAdminUrl()) {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAddToCart = (item: CartItem, buyNow = false) => {
    setCart((prev) => [...prev, item]);
    if (buyNow) {
      setCartOpen(false);
      navigate({ view: 'checkout' });
    } else {
      pushToast('success', `${item.title} added to cart.`);
      setCartOpen(true);
    }
  };

  const handleUpdateQty = (id: string, qty: number) => {
    setCart((prev) => prev.map((it) => (it.id === id ? { ...it, quantity: qty } : it)));
  };

  const handleRemoveCartItem = (id: string) => {
    setCart((prev) => prev.filter((it) => it.id !== id));
  };

  const handleOrderPlaced = (order: Order) => {
    setLastOrder(order);
    setCart([]);
    navigate({ view: 'order-success', orderNumber: order.order_number });
  };

  const handleSignOut = async () => {
    await signOutUser();
    setProfile(null);
    pushToast('info', 'Signed out.');
    navigate({ view: 'home' });
  };

  const visibleProducts = products.filter((p) => p.is_active);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const activeProduct =
    route.view === 'product' ? visibleProducts.find((p) => p.slug === route.slug) || null : null;

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-6 lg:gap-8">
          {/* Zone 1: Brand logo */}
          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            aria-label="Shantit Kranti Home"
            className="shrink-0 flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D9480F] rounded-lg"
          >
            <img
              src="/assets/shantit-kranti-logo.png"
              alt="Shantit Kranti — Peacefully Unhinged"
              className="h-11 sm:h-12 w-auto object-contain block"
            />
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600">
            <button
              type="button"
              onClick={() => navigate({ view: 'shop' })}
              className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 ${
                route.view === 'shop' ? 'text-zinc-900 underline underline-offset-8 decoration-[#D9480F] decoration-2' : ''
              }`}
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'shop', category: 'apparel' })}
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Apparel
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'shop', category: 'drinkware' })}
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Gifts
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'corporate' })}
              className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 ${
                route.view === 'corporate' ? 'text-zinc-900 underline underline-offset-8 decoration-[#D9480F] decoration-2' : ''
              }`}
            >
              Corporate
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'track' })}
              className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 ${
                route.view === 'track' ? 'text-zinc-900 underline underline-offset-8 decoration-[#D9480F] decoration-2' : ''
              }`}
            >
              Track Order
            </button>
          </nav>

          {/* Zone 3: Cart & Account primary action cluster */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate(profile ? { view: 'account' } : { view: 'auth' })}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <User className="w-3.5 h-3.5" />
              {profile ? (profile.full_name.split(' ')[0] || 'Account') : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Cart ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Routed Content */}
      <main className="flex-1 pb-20 md:pb-0">
        {route.view === 'home' && (
          <HomeView
            products={visibleProducts}
            categories={categories}
            loading={loading}
            onNavigate={navigate}
          />
        )}

        {route.view === 'shop' && (
          <ShopView
            key={`${route.category || 'all'}-${route.query || ''}`}
            products={visibleProducts}
            categories={categories}
            initialCategory={route.category || 'all'}
            initialQuery={route.query || ''}
            loading={loading}
            onSelectProduct={(slug) => navigate({ view: 'product', slug })}
          />
        )}

        {route.view === 'product' && activeProduct && (
          <ProductDetailView
            key={activeProduct.id}
            product={activeProduct}
            relatedProducts={visibleProducts.filter(
              (p) => p.id !== activeProduct.id && p.category_slug === activeProduct.category_slug
            )}
            onBack={() => navigate({ view: 'shop' })}
            onSelectProduct={(slug) => navigate({ view: 'product', slug })}
            onAddToCart={handleAddToCart}
            onToast={pushToast}
          />
        )}

        {route.view === 'product' && !activeProduct && (
          <div className="max-w-lg mx-auto px-4 py-16 text-center">
            <p className="text-lg font-bold text-zinc-900 font-display">Product not found</p>
            <button
              type="button"
              onClick={() => navigate({ view: 'shop' })}
              className="mt-4 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Back to Catalog
            </button>
          </div>
        )}

        {route.view === 'checkout' && (
          <CheckoutView
            items={cart}
            coupons={coupons}
            settings={settings}
            profile={profile}
            onBack={() => navigate({ view: 'shop' })}
            onOrderPlaced={handleOrderPlaced}
            onToast={pushToast}
          />
        )}

        {route.view === 'order-success' && lastOrder && (
          <OrderSuccessView
            order={lastOrder}
            whatsappNumber={settings.whatsapp_number}
            onContinue={() => navigate({ view: 'shop' })}
            onTrack={() => navigate({ view: 'track' })}
          />
        )}

        {route.view === 'track' && (
          <TrackOrderView initialOrderNumber={lastOrder?.order_number || ''} />
        )}

        {route.view === 'corporate' && (
          <CorporateView
            whatsappNumber={settings.whatsapp_number}
            onToast={pushToast}
          />
        )}

        {route.view === 'auth' && (
          <AuthView
            onSuccess={(prof) => {
              setProfile(prof);
              navigate(prof.role === 'admin' ? { view: 'admin' } : { view: 'account' });
            }}
            onToast={pushToast}
          />
        )}

        {route.view === 'account' && profile && (
          <AccountView
            profile={profile}
            onProfileUpdated={setProfile}
            onOpenAdmin={() => navigate({ view: 'admin' })}
            onSignOut={() => void handleSignOut()}
            onToast={pushToast}
          />
        )}

        {route.view === 'admin' && (
          <AdminView
            profile={profile}
            products={products}
            categories={categories}
            coupons={coupons}
            settings={settings}
            onRefreshCatalog={refreshCatalog}
            onRefreshCoupons={refreshCoupons}
            onSettingsUpdated={setSettings}
            onAdminSignedIn={(prof) => setProfile(prof)}
            onSignedOut={() => setProfile(null)}
            onToast={pushToast}
          />
        )}
      </main>

      {/* Clean Footer with Install App Button */}
      <footer className="bg-zinc-900 text-zinc-300 border-t border-zinc-800 pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <img
              src="/assets/shantit-kranti-logo.png"
              alt="Shantit Kranti — Peacefully Unhinged"
              className="h-14 sm:h-16 w-auto object-contain block"
            />
            <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
              {settings.announcement_text}
            </p>
            <div className="pt-2">
              <PWAInstallButton variant="footer" />
            </div>
          </div>

          <div className="md:col-span-2 space-y-2 text-sm">
            <p className="font-semibold text-white mb-3">Shop</p>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => navigate({ view: 'shop', category: cat.slug })}
                className="block hover:text-white text-left"
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="md:col-span-2 space-y-2 text-sm">
            <p className="font-semibold text-white mb-3">Orders</p>
            <button type="button" onClick={() => navigate({ view: 'track' })} className="block hover:text-white">
              Track Order
            </button>
            <button type="button" onClick={() => navigate({ view: 'corporate' })} className="block hover:text-white">
              Bulk Quote
            </button>
            <button type="button" onClick={() => navigate(profile ? { view: 'account' } : { view: 'auth' })} className="block hover:text-white">
              My Account
            </button>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <p className="font-semibold text-white mb-3">Support</p>
            <p className="font-mono text-xs text-zinc-400">{settings.whatsapp_number}</p>
            <p className="text-xs text-zinc-400">{settings.support_email}</p>
            <div className="pt-3">
              <p className="text-xs font-semibold text-white mb-2">Follow Us</p>
              <a
                href="https://www.instagram.com/shantitkranti.official/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800 hover:text-white transition-colors"
              >
                <Instagram className="w-4 h-4 text-[#E4405F] shrink-0" />
                <span>@shantitkranti.official</span>
              </a>
            </div>
            <p className="text-xs text-zinc-500 pt-2">
              All prices in INR (₹) · Pan-India dispatch
            </p>
          </div>
        </div>
        <div className="border-t border-zinc-800 py-4 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} Shantit Kranti. All rights reserved.
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (PWA Native Feel) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 pb-safe"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-5 h-16">
          {[
            { id: 'home', label: 'Home', icon: Home, active: route.view === 'home', action: () => navigate({ view: 'home' }) },
            { id: 'shop', label: 'Shop', icon: Grid2x2, active: route.view === 'shop' || route.view === 'product', action: () => navigate({ view: 'shop' }) },
            { id: 'track', label: 'Track', icon: Package, active: route.view === 'track', action: () => navigate({ view: 'track' }) },
            {
              id: 'account',
              label: 'Account',
              icon: User,
              active: route.view === 'account' || route.view === 'auth',
              action: () => navigate(profile ? { view: 'account' } : { view: 'auth' }),
            },
            { id: 'cart', label: `Cart (${cartCount})`, icon: ShoppingBag, active: cartOpen, action: () => setCartOpen(true) },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] ${
                  item.active ? 'text-[#D9480F]' : 'text-zinc-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        freeShippingThreshold={settings.free_shipping_threshold_inr}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveCartItem}
        onCheckout={() => {
          setCartOpen(false);
          navigate({ view: 'checkout' });
        }}
        onBrowse={() => navigate({ view: 'shop' })}
      />

      {/* Floating Bottom-Right WhatsApp Support Widget */}
      {route.view !== 'admin' && (
        <WhatsAppWidget
          whatsappNumber={settings.whatsapp_number}
          brandName={settings.brand_name}
        />
      )}

      <OfflineIndicator />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
