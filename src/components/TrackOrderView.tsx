import React, { useState } from 'react';
import { Loader2, PackageCheck, Search, Truck } from 'lucide-react';
import { formatDateIN, formatINR } from '../lib/supabase';
import { trackOrderPublic } from '../services/storeService';
import type { Order, OrderStatus } from '../types/store';

const STATUS_STEPS: OrderStatus[] = [
  'Pending Proof',
  'Proof Sent',
  'In Production',
  'Packed',
  'Shipped',
  'Delivered',
];

export const TrackOrderView: React.FC<{ initialOrderNumber?: string }> = ({
  initialOrderNumber = '',
}) => {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState('+91 ');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Partial<Order> | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    if (!orderNumber.trim() || phone.replace(/\D/g, '').length < 10) {
      setError('Enter your Order Number (e.g. SK2612-1234) and 10-digit mobile number.');
      return;
    }
    setLoading(true);
    try {
      const found = await trackOrderPublic(orderNumber, phone);
      if (!found) {
        setError('No matching order found. Please verify your Order Number and mobile number.');
      } else {
        setResult(found);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check order status right now.');
    } finally {
      setLoading(false);
    }
  };

  const currentIdx = result?.order_status ? STATUS_STEPS.indexOf(result.order_status) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
      <div className="text-center max-w-lg mx-auto">
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 font-display">
          Track Your Order
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Enter your order number and the +91 phone number used during checkout.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
          placeholder="Order Number (e.g. SK2612-4501)"
          className="sm:col-span-5 rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+91 98220 12345"
          className="sm:col-span-4 rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-3 inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 min-h-[44px]"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Track
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-200">
            <div>
              <p className="text-xs text-zinc-500">Order</p>
              <p className="text-lg font-bold font-mono text-zinc-900">{result.order_number}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500">Placed {formatDateIN(result.created_at)}</p>
              <p className="text-base font-bold font-mono text-zinc-900">
                {formatINR(Number(result.total_inr || 0))}
              </p>
            </div>
          </div>

          {/* Step Tracker */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {STATUS_STEPS.map((step, idx) => {
              const reached = currentIdx >= idx;
              return (
                <div
                  key={step}
                  className={`rounded-lg border p-2.5 text-center ${
                    reached
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-[#FAFAFA] text-zinc-400'
                  }`}
                >
                  <p className="text-[11px] font-semibold leading-tight">{step}</p>
                </div>
              );
            })}
          </div>

          {(result.tracking_courier || result.tracking_number) && (
            <div className="rounded-xl bg-[#FAFAFA] border border-zinc-200 p-4 flex items-center gap-3">
              <Truck className="w-5 h-5 text-zinc-700 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold text-zinc-900">
                  {result.tracking_courier || 'Courier Assigned'}
                </p>
                <p className="font-mono text-xs text-zinc-600">
                  AWB / Tracking: {result.tracking_number}
                </p>
              </div>
            </div>
          )}

          {Array.isArray(result.items) && result.items.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-zinc-700 flex items-center gap-1.5">
                <PackageCheck className="w-4 h-4" />
                Items in this order
              </p>
              <div className="divide-y divide-zinc-100">
                {result.items.map((item, i) => (
                  <div key={i} className="py-2 flex justify-between text-sm">
                    <span className="text-zinc-800">
                      {item.title} ({item.variantName}, {item.size}) × {item.quantity}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-zinc-900">
                      {formatINR(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
