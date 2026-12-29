// Supabase Edge Function: telegram-notify
// Deploy in Supabase Dashboard -> Edge Functions -> Create a new function -> "telegram-notify"
// Sends instant FREE Telegram push alerts whenever a new row is inserted into:
//   - public.orders
//   - public.bulk_quotes
//
// Required Secrets (Supabase Dashboard -> Edge Functions -> Secrets):
//   TELEGRAM_BOT_TOKEN  (from @BotFather)
//   TELEGRAM_CHAT_ID    (your numeric chat ID from @userinfobot or getUpdates)
// Optional Secret (recommended for webhook security):
//   WEBHOOK_SECRET      (any random string, sent in HTTP header `x-webhook-secret`)

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

interface OrderItemPayload {
  title?: string;
  variantName?: string;
  size?: string;
  quantity?: number;
  lineTotal?: number;
  customText?: string;
  uploadedImageUrl?: string;
}

interface WebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: Record<string, unknown>;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatINR(value: unknown): string {
  const num = Number(value ?? 0);
  return `₹${Math.round(Number.isFinite(num) ? num : 0).toLocaleString('en-IN')}`;
}

function buildWaLink(phone: unknown, text: string): string | null {
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10) digits = `91${digits}`;
  else if (digits.length === 11 && digits.startsWith('0')) digits = `91${digits.slice(1)}`;
  if (digits.length < 10 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function formatOrderMessage(record: Record<string, unknown>): string {
  const orderNumber = escapeHtml(record.order_number || 'N/A');
  const customerName = escapeHtml(record.customer_name || 'Customer');
  const customerPhone = String(record.customer_phone || '');
  const city = escapeHtml(record.city || '');
  const state = escapeHtml(record.state || '');
  const pincode = escapeHtml(record.pincode || '');
  const paymentMethod = escapeHtml(record.payment_method || '');
  const paymentStatus = escapeHtml(record.payment_status || '');
  const total = formatINR(record.total_inr);

  const items = Array.isArray(record.items) ? (record.items as OrderItemPayload[]) : [];
  const itemLines = items.slice(0, 10).map((it) => {
    const title = escapeHtml(it.title || 'Item');
    const variant = escapeHtml(it.variantName || '');
    const size = escapeHtml(it.size || '');
    const qty = Number(it.quantity ?? 1);
    const lineTotal = formatINR(it.lineTotal);
    const custom = it.customText ? `\n   ↳ Text: "${escapeHtml(it.customText)}"` : '';
    const art = it.uploadedImageUrl ? `\n   ↳ Artwork uploaded` : '';
    return `• ${title} (${variant}, ${size}) × ${qty} — ${lineTotal}${custom}${art}`;
  });
  if (items.length > 10) {
    itemLines.push(`• ...and ${items.length - 10} more item(s)`);
  }

  const lines = [
    `<b>🛒 New Order: ${orderNumber}</b>`,
    `<b>Total:</b> ${total} (${paymentMethod} · ${paymentStatus})`,
    `<b>Customer:</b> ${customerName}`,
    `<b>Phone:</b> ${escapeHtml(customerPhone)}`,
    `<b>Location:</b> ${city}, ${state} ${pincode}`,
  ];

  if (record.gst_required) {
    lines.push(`<b>GST:</b> ${escapeHtml(record.company_name || '')} (${escapeHtml(record.gstin || '')})`);
  }

  if (itemLines.length > 0) {
    lines.push('', '<b>Items:</b>', ...itemLines);
  }

  if (record.notes) {
    lines.push('', `<b>Notes:</b> ${escapeHtml(record.notes)}`);
  }

  const waUrl = buildWaLink(
    customerPhone,
    `Hello ${String(record.customer_name || '')}, we received your Shantit Kranti order ${String(record.order_number || '')} (${total}).`
  );
  if (waUrl) {
    lines.push('', `<a href="${waUrl}">Reply on WhatsApp</a>`);
  }

  return lines.join('\n');
}

function formatQuoteMessage(record: Record<string, unknown>): string {
  const name = escapeHtml(record.name || 'Customer');
  const company = record.company ? ` (${escapeHtml(record.company)})` : '';
  const phone = String(record.phone || '');
  const email = record.email ? escapeHtml(record.email) : '';
  const product = escapeHtml(record.product_interest || 'Bulk Order');
  const qty = Number(record.quantity ?? 0);
  const budget = record.budget_inr ? `${formatINR(record.budget_inr)}/unit` : 'Not specified';

  const lines = [
    `<b>📦 New Bulk Quote Inquiry</b>`,
    `<b>From:</b> ${name}${company}`,
    `<b>Phone:</b> ${escapeHtml(phone)}`,
  ];

  if (email) lines.push(`<b>Email:</b> ${email}`);
  lines.push(
    `<b>Product:</b> ${product}`,
    `<b>Quantity:</b> ${qty} pcs`,
    `<b>Target Budget:</b> ${budget}`
  );

  if (record.notes) {
    lines.push('', `<b>Notes:</b> ${escapeHtml(record.notes)}`);
  }

  const waUrl = buildWaLink(
    phone,
    `Hello ${String(record.name || '')}, thanks for your bulk inquiry on Shantit Kranti for ${qty} pcs of ${String(record.product_interest || '')}.`
  );
  if (waUrl) {
    lines.push('', `<a href="${waUrl}">Reply on WhatsApp</a>`);
  }

  return lines.join('\n');
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Optional webhook header check so random callers can't spam your Telegram
  const expectedSecret = Deno.env.get('WEBHOOK_SECRET');
  if (expectedSecret) {
    const providedSecret = req.headers.get('x-webhook-secret') || '';
    if (providedSecret !== expectedSecret) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
  const chatId = Deno.env.get('TELEGRAM_CHAT_ID');

  if (!botToken || !chatId) {
    return new Response(
      JSON.stringify({ error: 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID secret' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let payload: WebhookPayload;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (payload.type !== 'INSERT' || !payload.record) {
    return new Response(JSON.stringify({ skipped: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let message = '';
  if (payload.table === 'orders') {
    message = formatOrderMessage(payload.record);
  } else if (payload.table === 'bulk_quotes') {
    message = formatQuoteMessage(payload.record);
  } else {
    return new Response(JSON.stringify({ skipped: true, table: payload.table }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  if (!tgRes.ok) {
    const errText = await tgRes.text();
    console.error('Telegram API error:', errText);
    return new Response(JSON.stringify({ error: 'Telegram send failed' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
