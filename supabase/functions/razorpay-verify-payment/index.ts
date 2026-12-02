import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

async function makeSignature(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return [...new Uint8Array(signature)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const keyId = Deno.env.get('RAZORPAY_KEY_ID')!;
  const secret = Deno.env.get('RAZORPAY_KEY_SECRET')!;
  if (!url || !anonKey || !serviceKey || !keyId || !secret) return Response.json({ error: 'Payment verification is not configured' }, { status: 503, headers: cors });
  const authorization = request.headers.get('Authorization');
  if (!authorization) return Response.json({ error: 'Sign in required' }, { status: 401, headers: cors });
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return Response.json({ error: 'Invalid session' }, { status: 401, headers: cors });
  try {
    const body = await request.json();
    const orderId = String(body.order_id || '');
    const paymentId = String(body.razorpay_payment_id || '');
    const received = String(body.razorpay_signature || '');
    if (!orderId || !paymentId || !received) throw new Error('Payment verification fields are required');
    const { data: order, error: orderError } = await userClient.from('orders').select('id,status').eq('id', orderId).eq('customer_id', user.id).single();
    if (orderError || !order) throw new Error('Order was not found for this account');
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: payment, error: paymentError } = await admin.from('payments').select('id,provider_order_id,status,amount,currency').eq('order_id', orderId).eq('provider', 'razorpay').single();
    if (paymentError || !payment || payment.status !== 'created') throw new Error('Payment is not awaiting verification');
    const expected = await makeSignature(secret, `${payment.provider_order_id}|${paymentId}`);
    if (!safeEqual(expected, received)) throw new Error('Payment signature is invalid');
    const providerResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${btoa(`${keyId}:${secret}`)}` },
    });
    const providerPayment = await providerResponse.json();
    if (!providerResponse.ok || providerPayment.order_id !== payment.provider_order_id || providerPayment.status !== 'captured' || providerPayment.amount !== Math.round(Number(payment.amount) * 100) || providerPayment.currency !== payment.currency) {
      throw new Error('Payment provider confirmation does not match the order');
    }
    const { error: updatePaymentError } = await admin.from('payments').update({ provider_payment_id: paymentId, status: 'captured', verified_at: new Date().toISOString() }).eq('id', payment.id);
    if (updatePaymentError) throw updatePaymentError;
    const { error: updateOrderError } = await admin.from('orders').update({ status: 'placed' }).eq('id', orderId).eq('status', 'pending_payment');
    if (updateOrderError) throw updateOrderError;
    const { error: updateSubordersError } = await admin.from('suborders').update({ status: 'placed' }).eq('order_id', orderId).eq('status', 'pending_payment');
    if (updateSubordersError) throw updateSubordersError;
    return Response.json({ verified: true, order_id: orderId }, { headers: cors });
  } catch (error) {
    return Response.json({ error: error.message || 'Payment verification failed' }, { status: 400, headers: cors });
  }
});
