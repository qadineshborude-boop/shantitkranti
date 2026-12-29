import React, { useEffect, useState } from 'react';
import { Send, X } from 'lucide-react';
import { buildWhatsAppUrl } from '../lib/supabase';

interface WhatsAppWidgetProps {
  whatsappNumber: string;
  brandName?: string;
}

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16.004c0 2.349.613 4.642 1.778 6.663L2.667 29.333l6.835-1.792a13.28 13.28 0 0 0 6.502 1.696h.005c7.362 0 13.324-5.973 13.324-13.337 0-3.562-1.387-6.912-3.904-9.43a13.245 13.245 0 0 0-9.425-3.803zm0 24.337h-.004a11.06 11.06 0 0 1-5.64-1.544l-.405-.24-4.056 1.063 1.083-3.953-.264-.419a11.045 11.045 0 0 1-1.697-5.907c0-6.113 4.974-11.088 11.091-11.088 2.961 0 5.744 1.154 7.837 3.248a11.02 11.02 0 0 1 3.245 7.84c-.002 6.115-4.976 11-11.19 11zm6.082-8.299c-.333-.167-1.972-.973-2.277-1.084-.306-.111-.528-.167-.75.167-.222.333-.861 1.084-1.055 1.306-.195.222-.389.25-.722.083-.333-.167-1.407-.519-2.681-1.655-.991-.884-1.66-1.976-1.854-2.31-.195-.333-.021-.513.146-.679.15-.149.333-.389.5-.583.167-.195.222-.333.333-.556.111-.222.056-.417-.028-.583-.083-.167-.75-1.806-1.028-2.473-.27-.649-.545-.561-.75-.572a12.8 12.8 0 0 0-.639-.012c-.222 0-.583.083-.889.417-.306.333-1.167 1.14-1.167 2.779s1.195 3.223 1.361 3.445c.167.222 2.351 3.591 5.696 5.035.796.344 1.417.549 1.901.703.799.254 1.526.218 2.101.132.641-.096 1.972-.806 2.25-1.584.278-.778.278-1.445.195-1.584-.083-.139-.306-.222-.639-.389z" />
  </svg>
);

export const WhatsAppWidget: React.FC<WhatsAppWidgetProps> = ({
  whatsappNumber,
  brandName = 'Shantit Kranti',
}) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const defaultMessage =
    'Hi! I would like to customize or gift a product. Sharing my design and requirements here:';
  const waUrl = buildWhatsAppUrl(whatsappNumber, defaultMessage);
  if (!waUrl) return null;

  return (
    <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-30 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="WhatsApp Support"
          className="w-[300px] sm:w-[328px] rounded-2xl overflow-hidden bg-white border border-zinc-200 shadow-2xl"
        >
          {/* Header */}
          <div className="bg-[#075E54] px-4 py-3.5 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/shantit-kranti-mark.png"
                alt={brandName}
                className="w-9 h-9 rounded-full object-cover border border-white/25 shrink-0 bg-[#FEF4E4]"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight truncate font-display">
                  {brandName}
                </p>
                <p className="text-[11px] text-emerald-100 leading-tight mt-0.5">
                  Instant WhatsApp Support
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp popup"
              className="p-1.5 rounded-full text-emerald-100 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Chat Body */}
          <div className="bg-[#EFEAE2] px-4 py-5">
            <div className="rounded-2xl rounded-tl-sm bg-white p-3.5 shadow-sm border border-black/5">
              <p className="text-sm font-bold text-zinc-900 leading-snug">
                Hi there 👋 How can we help you?
              </p>
              <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
                Tell us what you’d like to customize or gift. Send Designs And Requirements on Whatsapp For Instant Support
              </p>
            </div>
          </div>

          {/* Action Footer */}
          <div className="bg-white px-4 py-3.5 border-t border-zinc-100">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] px-4 py-2.5 text-sm font-semibold text-white transition-colors min-h-[44px]"
            >
              <Send className="w-4 h-4" />
              Chat on WhatsApp
            </a>
          </div>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close WhatsApp chat' : 'Chat with us on WhatsApp'}
        aria-expanded={open}
        className="w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-lg flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/40"
      >
        {open ? <X className="w-6 h-6" /> : <WhatsAppGlyph className="w-7 h-7" />}
      </button>
    </div>
  );
};
