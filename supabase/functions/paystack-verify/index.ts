// Paystack server-side verification — developed by Prince Korankye Akonno
//
// Verifies a Paystack transaction against the Paystack Verification API before
// an enquiry is marked "paid". The client callback alone is never trusted: the
// browser calls this function with the transaction reference and the enquiry is
// only marked paid after the server confirms the charge succeeded and the
// amount matches the stored enquiry.
//
// Demo mode: when the app runs without a live Paystack secret key (no
// PAYSTACK_SECRET_KEY secret), a client sending `demo: true` is recorded as
// paid directly, without contacting Paystack. This keeps the local / capstone
// demo flow working end-to-end. As soon as PAYSTACK_SECRET_KEY is configured,
// every payment is verified against Paystack, and `demo` is ignored.
//
// Secrets used from the Edge Function environment:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (pre-configured),
//   PAYSTACK_SECRET_KEY (set in Supabase Console -> Edge Functions -> Secrets)
import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PAYSTACK_BASE = 'https://api.paystack.co';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const log = (msg, extra) => console.log('[paystack-verify] ' + msg, extra ?? '');

  // -- Authentication: only a logged-in user may verify their own payment.
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const token = authHeader.replace('Bearer ', '');

  const anonClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
  );
  const { data: { user }, error: userError } = await anonClient.auth.getUser(token);
  if (userError || !user) {
    log('auth failed', { userId: user?.id, error: userError?.message });
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // -- Parse the request body.
  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const { enquiryId, reference, method, provider, phone, demo } = body || {};
  if (!enquiryId || !reference) {
    return new Response(JSON.stringify({ ok: false, error: 'enquiryId and reference are required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const secretKey = Deno.env.get('PAYSTACK_SECRET_KEY');
  const demoMode = demo === true;
  if (!secretKey && !demoMode) {
    log('PAYSTACK_SECRET_KEY not configured');
    return new Response(JSON.stringify({ ok: false, error: 'PAYSTACK_SECRET_KEY not configured' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // -- Service-role client for privileged DB reads/writes (server-side only).
  const serviceClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  // -- Load the enquiry.
  const { data: enquiry, error: enquiryError } = await serviceClient
    .from('enquiries')
    .select('*')
    .eq('id', String(enquiryId))
    .maybeSingle();

  if (enquiryError || !enquiry) {
    log('enquiry not found', { enquiryId });
    return new Response(JSON.stringify({ ok: false, error: 'Enquiry not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // -- The paying student must own the enquiry.
  if (enquiry.user_id !== user.id) {
    log('enquiry does not belong to user', { enquiryId, userId: user.id });
    return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // -- Enquiry must be payable: approved, not already paid, not expired.
  const amount = Number(enquiry.amount) || 0;
  if (enquiry.payment_status === 'paid') {
    return new Response(JSON.stringify({ ok: true, alreadyPaid: true, enquiry: mapEnquiry(enquiry) }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (enquiry.status !== 'approved') {
    log('enquiry not approved', { enquiryId });
    return new Response(JSON.stringify({ ok: false, error: 'This enquiry has not been approved yet' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (enquiry.payment_deadline && new Date(enquiry.payment_deadline).getTime() < Date.now()) {
    log('payment window expired', { enquiryId });
    return new Response(JSON.stringify({ ok: false, error: 'The payment window for this enquiry has expired' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // -- Verify the transaction. With a secret key configured we always verify
  // against Paystack; otherwise the demo path (reference "DEMO") records the
  // payment locally without contacting Paystack.
  let tx = null;
  if (secretKey) {
    const verifyUrl = `${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(reference)}`;
    let verifyRes;
    try {
      verifyRes = await fetch(verifyUrl, {
        headers: { Authorization: `Bearer ${secretKey}` },
      });
    } catch (err) {
      log('paystack verify network error', { error: String(err) });
      return new Response(JSON.stringify({ ok: false, error: 'Could not reach Paystack, please try again.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const verification = await verifyRes.json();
    if (!verifyRes.ok || !verification?.status) {
      log('paystack verify non-2xx', { status: verifyRes.status, body: verification });
      return new Response(JSON.stringify({ ok: false, error: 'Paystack could not verify this transaction.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    tx = verification?.data || {};
  } else if (demoMode) {
    // Demo path: no live key, so simulate a successful matching charge.
    tx = { status: 'success', amount: Math.round(amount * 100), reference };
  }

  const paidInGhs = Number(tx?.amount) / 100; // Paystack returns amount in pesewas
  const success = tx?.status === 'success';

  // -- Amount must match the stored enquiry (never read from the URL).
  if (!success) {
    log('transaction not successful', { reference, status: tx?.status });
    return new Response(JSON.stringify({ ok: false, error: 'Payment not successful.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (Math.abs(paidInGhs - amount) > 0.01) {
    log('amount mismatch', { reference, paidInGhs, expected: amount });
    return new Response(JSON.stringify({ ok: false, error: 'Payment amount did not match the enquiry.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const paidAt = new Date().toISOString();
  const paymentReference = tx?.reference || reference;
  const paymentMethod = method === 'card' ? 'card' : 'momo';

  const { data: updated, error: updateError } = await serviceClient
    .from('enquiries')
    .update({
      payment_status: 'paid',
      paid_at: paidAt,
      payment_method: paymentMethod,
      payment_provider: paymentMethod === 'momo' ? (provider || '') : '',
      payment_reference: paymentReference,
    })
    .eq('id', enquiry.id)
    .select('*')
    .single();

  if (updateError) {
    log('failed to mark paid', { error: updateError.message });
    return new Response(JSON.stringify({ ok: false, error: 'Could not record the payment, please contact support.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  log('payment verified and recorded', { enquiryId, reference, demo: demoMode });
  return new Response(JSON.stringify({ ok: true, enquiry: mapEnquiry(updated) }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Map a DB row back to the camelCase shape the frontend context uses.
function mapEnquiry(row) {
  return {
    id: row.id,
    propertyId: row.property_id,
    propertyName: row.property_name,
    userId: row.user_id || 'guest',
    roomType: row.room_type,
    amount: row.amount,
    priceType: row.price_type,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: row.status,
    approvedAt: row.approved_at,
    paymentDeadline: row.payment_deadline,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    paymentProvider: row.payment_provider,
    paymentReference: row.payment_reference,
    paidAt: row.paid_at,
    createdAt: row.created_at
  };
}
