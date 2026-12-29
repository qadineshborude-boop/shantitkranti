import React, { useState } from 'react';
import { CheckCircle2, Loader2, MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl, isValidIndianPhone, normalizeIndianPhone } from '../lib/supabase';
import { submitBulkQuote } from '../services/storeService';
import { IMG_CORPORATE } from '../data/seedCatalog';

export const CorporateView: React.FC<{
  whatsappNumber?: string;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}> = ({ whatsappNumber, onToast }) => {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [productInterest, setProductInterest] = useState('5-in-1 Employee Welcome Joining Kits');
  const [quantity, setQuantity] = useState('25');
  const [budget, setBudget] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIndianPhone(phone)) {
      onToast('error', 'Enter a valid 10-digit Indian phone number (+91).');
      return;
    }
    setSubmitting(true);
    try {
      await submitBulkQuote({
        name: name.trim(),
        company: company.trim(),
        email: email.trim(),
        phone: normalizeIndianPhone(phone),
        product_interest: productInterest,
        quantity: Math.max(5, parseInt(quantity, 10) || 25),
        budget_inr: budget ? Number(budget) : null,
        notes: notes.trim(),
      });
      setSubmitted(true);
      onToast('success', 'Quote request sent. Our team will contact you shortly.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not submit quote request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div>
            <p className="text-xs font-medium text-orange-700">B2B & Team Merchandise</p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 font-display text-balance">
              Corporate gifting with low MOQs & GST billing
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-600 leading-relaxed">
              Equip your team with branded polo tees, oversized hoodies, steel sippers, magnetic badges, engraved leather boxes, and custom welcome kits.
            </p>
          </div>

          <div className="rounded-2xl overflow-hidden border border-zinc-200 aspect-[16/10] bg-[#F4F4F5]">
            <img
              src={IMG_CORPORATE}
              alt="Corporate welcome kit with bottle, diary, mobile stand, badge and pen"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2 border-t border-zinc-200">
            <div>
              <p className="text-xl font-bold font-mono tabular-nums text-zinc-900">5 pcs</p>
              <p className="text-xs text-zinc-500 mt-0.5">Minimum joining kit order</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono tabular-nums text-zinc-900">18% GST</p>
              <p className="text-xs text-zinc-500 mt-0.5">Tax invoice for input credit</p>
            </div>
            <div>
              <p className="text-xl font-bold font-mono tabular-nums text-zinc-900">24 hrs</p>
              <p className="text-xs text-zinc-500 mt-0.5">Digital logo proof turnaround</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
            {submitted ? (
              (() => {
                const waMessage = [
                  'New Bulk Quote Request',
                  `Name: ${name.trim()}${company.trim() ? ` (${company.trim()})` : ''}`,
                  `Phone: ${normalizeIndianPhone(phone)}`,
                  email.trim() ? `Email: ${email.trim()}` : '',
                  `Product: ${productInterest}`,
                  `Quantity: ${quantity} pcs`,
                  budget ? `Target Budget: ₹${budget}/unit` : '',
                  notes.trim() ? `Notes: ${notes.trim()}` : '',
                ]
                  .filter(Boolean)
                  .join('\n');
                const waUrl = buildWhatsAppUrl(whatsappNumber, waMessage);

                return (
                  <div className="py-10 text-center space-y-3">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                    <h2 className="text-xl font-bold text-zinc-900 font-display">
                      Inquiry Received
                    </h2>
                    <p className="text-sm text-zinc-600 max-w-sm mx-auto">
                      We received your request for {quantity} units of {productInterest}. Your quote appears instantly in our Admin Panel inbox.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors min-h-[44px]"
                        >
                          <MessageCircle className="w-4 h-4" />
                          Notify Team on WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setSubmitted(false)}
                        className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 min-h-[44px]"
                      >
                        Submit Another Request
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-xl font-bold text-zinc-900 font-display">
                  Request a Bulk Quote
                </h2>
                <p className="text-xs text-zinc-500">
                  Direct factory pricing for teams, startups, gyms, colleges & events.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Your Name *</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Amit Deshmukh"
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Company / Brand</label>
                    <input
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Apex Fitness Studio"
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Phone (+91) *</label>
                    <input
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98220 12345"
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Work Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="amit@company.in"
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Product Category *</label>
                    <select
                      value={productInterest}
                      onChange={(e) => setProductInterest(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    >
                      <option>5-in-1 Employee Welcome Joining Kits</option>
                      <option>Custom Logo Polo T-Shirts / Hoodies</option>
                      <option>Personalized Leather Wallet & Pen Sets</option>
                      <option>Magnetic Name Badges & Engraved Pens</option>
                      <option>Sublimation Mugs & Steel Sippers</option>
                      <option>Acrylic Frames & LED Photo Lamps</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Quantity *</label>
                    <input
                      required
                      type="number"
                      min={5}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Target Budget (₹/unit)</label>
                    <input
                      type="number"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder="e.g. 850"
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Requirements / Deadline</label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Share your logo placement, sizes needed, or event delivery date..."
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9480F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60 min-h-[48px]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Get Custom Quote'
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
