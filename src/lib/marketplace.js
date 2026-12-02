import { supabase } from './supabase';

export async function loadCatalog() {
  if (!supabase) return null;
  const { data, error } = await supabase.from('products')
    .select('id,vendor_id,name,slug,description,price,sale_price,average_rating,review_count,category:categories(name,slug,parent:categories!parent_id(name,slug)),brand:brands(name),images:product_images(storage_path,alt_text,display_order),variants:product_variants(id,size,colour,price_delta,inventory(quantity))')
    .eq('status', 'approved').order('created_at', { ascending: false });
  if (error) throw error;
  const { data: stores, error: storeError } = await supabase.from('public_vendor_stores').select('vendor_id,store_name');
  if (storeError) throw storeError;
  const storeNames = new Map((stores || []).map(store => [store.vendor_id, store.store_name]));
  return (data || []).map(product => {
    const image = (product.images || []).sort((a,b)=>a.display_order-b.display_order)[0];
    const path = image?.storage_path;
    const imageUrl = path ? supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl : '';
    const variant = (product.variants || []).find(item => item.inventory?.quantity > 0) || product.variants?.[0];
    return {
      id: product.id, name: product.name, brand: product.brand?.name || 'Independent brand', vendorId: product.vendor_id, vendor: storeNames.get(product.vendor_id) || 'Marketplace vendor',
      category: product.category?.name || 'Other', categorySlug: product.category?.slug || '', parentCategory: product.category?.parent?.name || '',
      price: product.sale_price ?? product.price, old: product.sale_price ? product.price : null,
      rating: Number(product.average_rating || 0), reviews: product.review_count || 0,
      image: imageUrl, alt: image?.alt_text || product.name, description: product.description,
      variants: product.variants || [], variantId: variant?.id, stock: variant?.inventory?.quantity ?? 0,
      slug: product.slug, tag: product.sale_price ? 'SALE' : '',
    };
  });
}

async function ensureCart(userId) {
  const { data, error } = await supabase.from('carts').upsert({ user_id: userId }, { onConflict: 'user_id' }).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function addRemoteCartItem(userId, product, quantity = 1) {
  if (!product.variantId) throw new Error('This product has no available size or colour variant yet.');
  const cartId = await ensureCart(userId);
  const { data: existing, error: readError } = await supabase.from('cart_items').select('id,quantity').eq('cart_id', cartId).eq('variant_id', product.variantId).maybeSingle();
  if (readError) throw readError;
  const request = existing
    ? supabase.from('cart_items').update({ quantity: existing.quantity + quantity }).eq('id', existing.id)
    : supabase.from('cart_items').insert({ cart_id: cartId, product_id: product.id, variant_id: product.variantId, quantity });
  const { error } = await request;
  if (error) throw error;
}

export async function updateRemoteCartItem(userId, variantId, delta) {
  const { data: cart, error: cartError } = await supabase.from('carts').select('id').eq('user_id', userId).single();
  if (cartError) throw cartError;
  const { data: item, error } = await supabase.from('cart_items').select('id,quantity').eq('cart_id', cart.id).eq('variant_id', variantId).single();
  if (error) throw error;
  const quantity = item.quantity + delta;
  if (quantity <= 0) return removeRemoteCartItem(userId, variantId);
  const { error: updateError } = await supabase.from('cart_items').update({ quantity }).eq('id', item.id);
  if (updateError) throw updateError;
}

export async function removeRemoteCartItem(userId, variantId) {
  const { data: cart, error: cartError } = await supabase.from('carts').select('id').eq('user_id', userId).single();
  if (cartError) throw cartError;
  const { error } = await supabase.from('cart_items').delete().eq('cart_id', cart.id).eq('variant_id', variantId);
  if (error) throw error;
}

export async function loadRemoteCart(userId) {
  const { data: cart, error: cartError } = await supabase.from('carts').select('id').eq('user_id', userId).maybeSingle();
  if (cartError) throw cartError;
  if (!cart) return [];
  const { data, error } = await supabase.from('cart_items').select('id,quantity,variant_id,product:products(id,name,slug,price,sale_price,brand:brands(name),category:categories(name),images:product_images(storage_path),variants:product_variants(id,size,colour,price_delta))').eq('cart_id', cart.id);
  if (error) throw error;
  return (data || []).map(item => {
    const p=item.product,variant=p?.variants?.find(v=>v.id===item.variant_id),path=p?.images?.[0]?.storage_path;
    return { id:p.id, name:p.name, slug:p.slug, brand:p.brand?.name||'', category:p.category?.name||'', price:(p.sale_price??p.price)+(variant?.price_delta||0), image:path?supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl:'', qty:item.quantity, variantId:item.variant_id, size:variant?.size, colour:variant?.colour };
  });
}

export async function addWishlistItem(userId, productId) {
  const { error } = await supabase.from('wishlists').upsert({ user_id:userId, product_id:productId });
  if (error) throw error;
}
export async function removeWishlistItem(userId, productId) {
  const { error } = await supabase.from('wishlists').delete().eq('user_id',userId).eq('product_id',productId);
  if (error) throw error;
}
