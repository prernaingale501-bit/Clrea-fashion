import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const keyId = Deno.env.get('RAZORPAY_KEY_ID')!;
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!;
  if (!supabaseUrl || !anonKey || !serviceKey || !keyId || !keySecret) {
    return Response.json({ error: 'Payment service is not configured' }, { status: 503, headers: cors });
  }
  const auth = request.headers.get('Authorization');
  if (!auth) return Response.json({ error: 'Sign in required' }, { status: 401, headers: cors });
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: auth } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return Response.json({ error: 'Invalid session' }, { status: 401, headers: cors });
  let createdOrderId: string | null = null;
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  try {
    const body = await request.json();
    const { data: created, error: createError } = await userClient.rpc('create_cod_order', {
      p_address_id: body.address_id,
      p_coupon_code: body.coupon_code || null,
    });
    if (createError) throw createError;
    const order = created?.[0];
    if (!order?.order_id) throw new Error('Order could not be created');
    createdOrderId = order.order_id;
    const { error: prepareError } = await admin.from('orders').update({ status: 'pending_payment' }).eq('id', order.order_id).eq('customer_id', user.id);
    if (prepareError) throw prepareError;
    const { error: suborderPrepareError } = await admin.from('suborders').update({ status: 'pending_payment' }).eq('order_id', order.order_id);
    if (suborderPrepareError) throw suborderPrepareError;
    const { error: paymentError } = await admin.from('payments').update({ provider: 'razorpay', status: 'created' }).eq('order_id', order.order_id).eq('provider', 'cod');
    if (paymentError) throw paymentError;
    const razorResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: Math.round(Number(order.payable_total) * 100), currency: 'INR', receipt: order.order_number }),
    });
    const razorOrder = await razorResponse.json();
    if (!razorResponse.ok) throw new Error(razorOrder.error?.description || 'Payment provider could not create an order');
    const { error: saveError } = await admin.from('payments').update({ provider_order_id: razorOrder.id }).eq('order_id', order.order_id).eq('provider', 'razorpay');
    if (saveError) throw saveError;
    return Response.json({ key_id: keyId, order_id: order.order_id, order_number: order.order_number, payable_total: order.payable_total, razorpay_order_id: razorOrder.id, amount: razorOrder.amount, currency: razorOrder.currency }, { headers: cors });
  } catch (error) {
    if (createdOrderId) await admin.rpc('fail_pending_payment_order', { p_order_id: createdOrderId });
    return Response.json({ error: error.message || 'Unable to start payment' }, { status: 400, headers: cors });
  }
});
