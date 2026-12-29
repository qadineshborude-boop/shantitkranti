// Supabase Edge Function: create-razorpay-order
// Deploy in Supabase Dashboard -> Edge Functions -> Create a new function -> "create-razorpay-order"
// Turn OFF "Verify JWT with legacy secret" in Settings so guest checkout can call it too.
//
// Required Secrets (already added in Supabase Dashboard -> Edge Functions -> Secrets):
//   RAZORPAY_KEY_ID
//   RAZORPAY_KEY_SECRET
// Provided automatically by Supabase:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const keyId = Deno.env.get('RAZORPAY_KEY_ID')?.trim();
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')?.trim();
  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim();
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();

  if (!keyId || !keySecret) {
    return json({ error: 'Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET secret' }, 500);
  }
  if (!supabaseUrl || !serviceKey) {
    return json({ error: 'Missing Supabase server credentials' }, 500);
  }

  let body: { order_number?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const orderNumber = String(body.order_number || '').trim();
  if (!orderNumber || orderNumber.length > 40) {
    return json({ error: 'Valid order_number is required' }, 400);
  }

  // Fetch authoritative order total directly from Postgres (prevents client tampering)
  const dbRes = await fetch(
    `${supabaseUrl}/rest/v1/orders?order_number=eq.${encodeURIComponent(orderNumber)}&select=order_number,total_inr,payment_status&limit=1`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    }
  );

  if (!dbRes.ok) {
    console.error('Supabase lookup failed:', await dbRes.text());
    return json({ error: 'Could not look up order' }, 502);
  }

  const rows = (await dbRes.json()) as Array<{
    order_number: string;
    total_inr: number | string;
    payment_status: string;
  }>;
  const order = rows[0];
  if (!order) {
    return json({ error: 'Order not found' }, 404);
  }
  if (order.payment_status === 'Paid') {
    return json({ error: 'Order is already paid' }, 400);
  }

  const amountPaise = Math.round(Number(order.total_inr) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    return json({ error: 'Order amount must be at least ₹1' }, 400);
  }

  // Create Razorpay Order
  const rzpAuth = btoa(`${keyId}:${keySecret}`);
  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${rzpAuth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.order_number,
      notes: { order_number: order.order_number },
    }),
  });

  if (!rzpRes.ok) {
    const errText = await rzpRes.text();
    console.error('Razorpay order creation failed:', errText);
    return json({ error: 'Could not initialize Razorpay order. Check Key ID/Secret and Live/Test mode.' }, 502);
  }

  const rzpOrder = (await rzpRes.json()) as {
    id: string;
    amount: number;
    currency: string;
  };

  return json({
    key_id: keyId,
    razorpay_order_id: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
  });
});
