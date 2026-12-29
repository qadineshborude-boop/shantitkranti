// Supabase Edge Function: verify-razorpay-payment
// Deploy in Supabase Dashboard -> Edge Functions -> Create a new function -> "verify-razorpay-payment"
// Turn OFF "Verify JWT with legacy secret" in Settings so guest checkout can call it too.
//
// Required Secrets:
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

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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

  if (!keyId || !keySecret || !supabaseUrl || !serviceKey) {
    return json({ error: 'Missing server secrets for Razorpay verification' }, 500);
  }

  let body: {
    order_number?: string;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
    payment_method?: string;
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const orderNumber = String(body.order_number || '').trim();
  const rzpOrderId = String(body.razorpay_order_id || '').trim();
  const rzpPaymentId = String(body.razorpay_payment_id || '').trim();
  const rzpSignature = String(body.razorpay_signature || '').trim();
  const method = body.payment_method === 'RAZORPAY' ? 'RAZORPAY' : 'UPI';

  if (!orderNumber || !rzpOrderId || !rzpPaymentId || !rzpSignature) {
    return json({ error: 'Missing Razorpay verification fields' }, 400);
  }

  // 1. Verify HMAC-SHA256 signature from Razorpay Checkout
  const expectedSig = await hmacSha256Hex(keySecret, `${rzpOrderId}|${rzpPaymentId}`);
  if (!timingSafeEqual(expectedSig.toLowerCase(), rzpSignature.toLowerCase())) {
    return json({ error: 'Invalid Razorpay payment signature' }, 400);
  }

  // 2. Confirm order metadata & amount directly with Razorpay API
  const rzpAuth = btoa(`${keyId}:${keySecret}`);
  const rzpRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(rzpOrderId)}`, {
    headers: { Authorization: `Basic ${rzpAuth}` },
  });
  if (!rzpRes.ok) {
    console.error('Razorpay verify lookup failed:', await rzpRes.text());
    return json({ error: 'Could not confirm payment with Razorpay' }, 502);
  }
  const rzpOrder = (await rzpRes.json()) as {
    amount: number;
    amount_paid: number;
    notes?: { order_number?: string };
  };
  if (rzpOrder.notes?.order_number && rzpOrder.notes.order_number !== orderNumber) {
    return json({ error: 'Razorpay order does not match this store order' }, 400);
  }

  // 3. Look up DB order to verify amount matches before marking Paid
  const dbRes = await fetch(
    `${supabaseUrl}/rest/v1/orders?order_number=eq.${encodeURIComponent(orderNumber)}&select=id,total_inr,notes,payment_status&limit=1`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    }
  );
  if (!dbRes.ok) {
    return json({ error: 'Could not load order for update' }, 502);
  }
  const rows = (await dbRes.json()) as Array<{
    id: string;
    total_inr: number | string;
    notes: string;
    payment_status: string;
  }>;
  const dbOrder = rows[0];
  if (!dbOrder) {
    return json({ error: 'Order not found' }, 404);
  }

  const expectedPaise = Math.round(Number(dbOrder.total_inr) * 100);
  if (Number(rzpOrder.amount) !== expectedPaise) {
    return json({ error: 'Payment amount mismatch' }, 400);
  }

  // 4. Mark order Paid in Supabase & record Razorpay Payment ID in notes
  const refNote = `Razorpay ID: ${rzpPaymentId}`;
  const updatedNotes = dbOrder.notes?.includes(rzpPaymentId)
    ? dbOrder.notes
    : [dbOrder.notes, refNote].filter(Boolean).join(' · ');

  const patchRes = await fetch(
    `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(dbOrder.id)}`,
    {
      method: 'PATCH',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        payment_status: 'Paid',
        payment_method: method,
        notes: updatedNotes,
      }),
    }
  );

  if (!patchRes.ok) {
    console.error('Order status update failed:', await patchRes.text());
    return json({ error: 'Verified payment, but failed to update order record' }, 502);
  }

  return json({
    verified: true,
    payment_status: 'Paid',
    razorpay_payment_id: rzpPaymentId,
  });
});
