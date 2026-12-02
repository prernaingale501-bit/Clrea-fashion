import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  if (!url || !anonKey || !serviceKey) return Response.json({ error: 'Payment service is not configured' }, { status: 503, headers: cors });
  const authorization = request.headers.get('Authorization');
  if (!authorization) return Response.json({ error: 'Sign in required' }, { status: 401, headers: cors });
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return Response.json({ error: 'Invalid session' }, { status: 401, headers: cors });
  const { order_id: orderId } = await request.json();
  const { data: order, error } = await userClient.from('orders').select('id,status').eq('id', orderId).eq('customer_id', user.id).single();
  if (error || !order || order.status !== 'pending_payment') return Response.json({ error: 'Order is not awaiting payment' }, { status: 409, headers: cors });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { error: cancelError } = await admin.rpc('fail_pending_payment_order', { p_order_id: orderId });
  if (cancelError) return Response.json({ error: cancelError.message }, { status: 500, headers: cors });
  return Response.json({ cancelled: true }, { headers: cors });
});
