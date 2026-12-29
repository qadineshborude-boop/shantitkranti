import React, { useEffect, useState } from 'react';
import { Loader2, LogOut, Package, ShieldCheck } from 'lucide-react';
import { formatDateIN, formatINR } from '../lib/supabase';
import { fetchMyOrders, updateProfile } from '../services/storeService';
import type { Order, Profile } from '../types/store';

interface AccountViewProps {
  profile: Profile;
  onProfileUpdated: (p: Profile) => void;
  onOpenAdmin: () => void;
  onSignOut: () => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  profile,
  onProfileUpdated,
  onOpenAdmin,
  onSignOut,
  onToast,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState(profile.full_name || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [address, setAddress] = useState(profile.default_address || '');
  const [city, setCity] = useState(profile.city || '');
  const [stateName, setStateName] = useState(profile.state || 'Maharashtra');
  const [pincode, setPincode] = useState(profile.pincode || '');

  useEffect(() => {
    let active = true;
    setLoadingOrders(true);
    fetchMyOrders(profile.id)
      .then((list) => {
        if (active) setOrders(list);
      })
      .catch((err) => onToast('error', err instanceof Error ? err.message : 'Failed to load orders.'))
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [profile.id, onToast]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateProfile(profile.id, {
        full_name: fullName.trim(),
        phone: phone.trim(),
        default_address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
      });
      onProfileUpdated(updated);
      onToast('success', 'Profile saved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <p className="text-xs text-zinc-500">
            Account · {profile.role === 'admin' ? 'Store Admin' : 'Customer'} · {profile.email}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-zinc-900 font-display">
            {profile.full_name || 'My Account'}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          {profile.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9480F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] min-h-[40px]"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Panel
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 min-h-[40px]"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-zinc-900 font-display">Saved Delivery Profile</h2>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Phone (+91)</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[42px]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Address</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              placeholder="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm min-h-[42px]"
            />
            <input
              placeholder="State"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm min-h-[42px]"
            />
            <input
              placeholder="Pincode"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 min-h-[44px]"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Profile
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-bold text-zinc-900 font-display">My Orders ({orders.length})</h2>
          {loadingOrders ? (
            <div className="rounded-xl border border-zinc-200 p-8 text-center text-sm text-zinc-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-[#FAFAFA] p-10 text-center">
              <Package className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-zinc-900">No orders placed yet</p>
              <p className="text-xs text-zinc-500 mt-1">
                Orders you place while signed in will appear here with tracking details.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div key={ord.id} className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-bold text-zinc-900">{ord.order_number}</span>
                      <span className="mx-2 text-zinc-300">·</span>
                      <span className="text-xs text-zinc-500 font-mono">{formatDateIN(ord.created_at)}</span>
                    </div>
                    <span className="text-xs font-semibold text-orange-700">{ord.order_status}</span>
                  </div>
                  <div className="text-xs text-zinc-600">
                    {ord.items.map((it) => `${it.title} ×${it.quantity}`).join(', ')}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 text-xs">
                    <span className="text-zinc-500">
                      {ord.payment_method} · {ord.payment_status}
                      {ord.tracking_number ? ` · AWB: ${ord.tracking_number}` : ''}
                    </span>
                    <span className="font-mono font-bold text-sm text-zinc-900 tabular-nums">
                      {formatINR(ord.total_inr)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
