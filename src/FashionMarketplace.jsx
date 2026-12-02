import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowRight, Check, ChevronDown, ChevronRight, Filter, Heart, Menu, Plus, Search, ShoppingBag, Star, Truck, UserRound, X } from 'lucide-react';
import { addToCart, setSearch, toggleSaved } from './store';
import { useAuth } from './auth/AuthContext';
import { supabase, supabaseConfigured } from './lib/supabase';
import { addRemoteCartItem, addWishlistItem, loadCatalog, removeWishlistItem } from './lib/marketplace';

const imageUrl = (image, width = 900) => image?.startsWith('http') ? image : `https://images.unsplash.com/${image || 'photo-1529139574466-a303027c1d8b'}?auto=format&fit=crop&w=${width}&q=85`;
const categoryLinks = {
  Women: ['New in', 'T-shirts', 'Shirts', 'Dresses', 'Jeans', 'Trousers', 'Knitwear', 'Outerwear'],
  Men: ['New in', 'T-shirts', 'Shirts', 'Jeans', 'Trousers', 'Sweaters', 'Jackets', 'Innerwear'],
  Kids: ['New in', 'Tops', 'Bottoms', 'Sets', 'Outerwear', 'School days'],
  Baby: ['New in', 'Bodysuits', 'Sleepwear', 'Sets', 'Accessories'],
  'New Arrivals': ['Women', 'Men', 'Kids', 'Baby', 'Footwear', 'Accessories'],
  'Best Sellers': ['Women', 'Men', 'Kids', 'Baby', 'Footwear', 'Accessories'],
  Sale: ['Women', 'Men', 'Kids', 'Baby', 'Footwear', 'Accessories'],
  Accessories: ['Bags', 'Totes', 'Everyday carry', 'New in'],
  Footwear: ['Sneakers', 'Everyday shoes', 'New in'],
};
const excludedCategories = new Set(['beauty', 'makeup', 'skincare', 'haircare', 'fragrance', 'bath & body', 'beauty tools']);
const isFashionProduct = product => !excludedCategories.has(`${product.parentCategory || ''}`.toLowerCase()) && !excludedCategories.has(`${product.category || ''}`.toLowerCase());
const fashionCategories = [
  { name: 'Women', image: 'photo-1490481651871-ab68de25d43d', note: 'The everyday edit' },
  { name: 'Men', image: 'photo-1529139574466-a303027c1d8b', note: 'Good things, made easy' },
  { name: 'Kids', image: 'photo-1519238263530-99bdd11df2ea', note: 'Room to be a kid' },
  { name: 'Baby', image: 'photo-1519689680058-324335c77eba', note: 'Soft from the start' },
  { name: 'Footwear', image: 'photo-1542291026-7eec264c27ff', note: 'Find your footing' },
  { name: 'Accessories', image: 'photo-1548036328-c9fa89d128fa', note: 'The finishing touch' },
];
const swatches = { White: '#fff', Black: '#222', Oat: '#c9bea9', 'Cloud blue': '#b6c8d6', Natural: '#d9cfba', Ink: '#252a30', Stone: '#b8ad9a', Navy: '#24344a', Ecru: '#e8e1d3', Charcoal: '#4b4c4a', Olive: '#77785d', Sand: '#c8b697', 'Mid blue': '#6e8295', 'Washed black': '#4e4e4c', Sage: '#aab4a0', Butter: '#e9d8a5', Cloud: '#e9e9e4', 'White / grey': '#dededb', Moss: '#697360', Chalk: '#f0eee7', Cognac: '#946b4f', Blue: '#627d99', 'Heather grey': '#b3b4b1' };

export function FashionTopBar() {
  return <div className="fashion-announcement"><span>Thoughtful essentials, made for every day.</span><span>Complimentary delivery over ₹2,500 <span aria-hidden="true">✳</span></span></div>;
}

export function FashionHeader({ categories }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cart = useSelector(state => state.shop.cart);
  const saved = useSelector(state => state.shop.saved);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const submitSearch = event => {
    event.preventDefault();
    dispatch(setSearch(query));
    navigate('/shop/All');
    setOpen(false);
  };
  return <header className="fashion-header">
    <div className="fashion-header-main">
      <button className="fashion-menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'}>{open ? <X/> : <Menu/>}</button>
      <Link to="/" className="fashion-wordmark">CLERLA<span>®</span><small>EVERYDAY, CONSIDERED</small></Link>
      <form className="fashion-search" onSubmit={submitSearch}><Search size={17}/><input aria-label="Search clothing" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search clothing, colour, or collection"/><button aria-label="Submit search"><ArrowRight size={16}/></button></form>
      <div className="fashion-header-actions">
        <button onClick={() => navigate('/account')} aria-label="Account"><UserRound/><span>Account</span></button>
        <button onClick={() => navigate('/shop/Saved')} aria-label={`Wishlist, ${saved.length} saved`}><Heart/><span className="fashion-count">{saved.length}</span></button>
        <button onClick={() => navigate('/cart')} aria-label={`Shopping bag, ${cart.reduce((count, item) => count + item.qty, 0)} items`}><ShoppingBag/><span className="fashion-count">{cart.reduce((count, item) => count + item.qty, 0)}</span><span>Bag</span></button>
      </div>
    </div>
    <nav className={`fashion-nav ${open ? 'is-open' : ''}`} aria-label="Main navigation">
      {categories.map(category => <div className="fashion-nav-item" key={category}>
        <Link to={`/shop/${encodeURIComponent(category)}`} onClick={() => setOpen(false)}>{category}<ChevronDown size={12}/></Link>
        <div className="fashion-mega-menu">
          <div className="fashion-mega-intro"><span className="fashion-kicker">THE CLERLA EDIT</span><strong>{category}</strong><p>Considered pieces for all the ways you move through a day.</p><Link to={`/shop/${encodeURIComponent(category)}`}>Shop all {category.toLowerCase()} <ArrowRight size={14}/></Link></div>
          <div className="fashion-mega-links">{(categoryLinks[category] || []).map(item => <Link key={item} to={`/shop/${encodeURIComponent(category)}`} onClick={() => setOpen(false)}>{item}</Link>)}</div>
          <Link className="fashion-mega-image" to={`/shop/${encodeURIComponent(category)}`} style={{ backgroundImage: `url(${imageUrl(fashionCategories.find(item => item.name === category)?.image || 'photo-1529139574466-a303027c1d8b', 500)})` }}><span>Made for real life <ArrowRight size={14}/></span></Link>
        </div>
      </div>)}
    </nav>
  </header>;
}

export function FashionHome({ products }) {
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState('');
  const [email, setEmail] = useState('');
  const [newsletterMessage, setNewsletterMessage] = useState('');
  useEffect(() => {
    if (!supabaseConfigured) return undefined;
    let active = true;
    loadCatalog().then(rows => { if (active) setCatalog(rows || []); }).catch(error => {
      if (active) { setCatalog([]); setCatalogError(error.message); }
    });
    return () => { active = false; };
  }, []);
  const items = (catalog ?? (supabaseConfigured ? [] : products)).filter(isFashionProduct);
  const newArrivals = items.filter(product => /new|just in|just landed/i.test(product.tag || '')).slice(0, 4);
  const bestSellers = items.filter(product => /best|daily essential/i.test(product.tag || '')).slice(0, 4);
  const submitNewsletter = event => {
    event.preventDefault();
    try {
      const subscribers = JSON.parse(localStorage.getItem('clerla-newsletter') || '[]');
      if (!subscribers.includes(email)) localStorage.setItem('clerla-newsletter', JSON.stringify([...subscribers, email]));
      setNewsletterMessage('You’re on the list. Look out for a little something from us.');
      setEmail('');
    } catch (error) {
      setNewsletterMessage(`We couldn’t save your subscription: ${error.message}`);
    }
  };
  return <main className="fashion-home">
    <section className="fashion-hero">
      <img src={imageUrl('photo-1529139574466-a303027c1d8b', 2000)} alt="A new-season everyday look"/>
      <div className="fashion-hero-shade"/>
      <div className="fashion-hero-copy"><span className="fashion-kicker">A NEW SEASON, A CLEAR POINT OF VIEW</span><h1>Less, but<br/>better made.</h1><p>Everyday pieces designed with intention. Easy to wear, easy to keep.</p><div className="fashion-hero-actions"><Link className="fashion-button fashion-button-light" to="/shop/Women">Shop women <ArrowRight size={16}/></Link><Link className="fashion-button fashion-button-ghost" to="/shop/Men">Shop men <ArrowRight size={16}/></Link></div></div>
      <span className="fashion-hero-caption">01 / THE EVERYDAY COLLECTION</span>
    </section>
    <section className="fashion-section fashion-category-section"><div className="fashion-section-heading"><div><span className="fashion-kicker">FIND YOUR EVERYDAY</span><h2>Shop by category</h2></div><Link to="/shop/All" className="fashion-text-link">Explore everything <ArrowRight size={15}/></Link></div><div className="fashion-category-grid">{fashionCategories.map((category, index) => <Link to={`/shop/${category.name}`} className="fashion-category-card" key={category.name}><img src={imageUrl(category.image, 750)} alt=""/><span className="fashion-category-index">0{index + 1}</span><div><h3>{category.name}</h3><span>{category.note} <ArrowRight size={14}/></span></div></Link>)}</div></section>
    <section className="fashion-section fashion-products-section"><div className="fashion-section-heading"><div><span className="fashion-kicker">JUST FOUND THEIR WAY HERE</span><h2>New arrivals</h2><p>Fresh pieces, same thoughtful approach.</p></div><Link to="/shop/New%20Arrivals" className="fashion-text-link">Shop new arrivals <ArrowRight size={15}/></Link></div>{catalogError&&<p className="fashion-inline-error">Catalog couldn’t load: {catalogError}</p>}<div className="fashion-product-grid">{newArrivals.map(product=><FashionProductCard key={product.id} product={product}/>)}</div>{!newArrivals.length&&<p className="fashion-empty-note">{supabaseConfigured?'New vendor pieces will appear here as they are approved.':'New pieces are on their way.'}</p>}</section>
    <section className="fashion-editorial-band"><div className="fashion-editorial-photo"><img src={imageUrl('photo-1490481651871-ab68de25d43d', 1100)} alt="A considered everyday wardrobe"/></div><div className="fashion-editorial-copy"><span className="fashion-kicker">A SMALLER, BETTER WARDROBE</span><h2>Good clothes.<br/>More life in them.</h2><p>Thoughtful fabrics, useful details and shapes you’ll want to reach for again tomorrow.</p><Link className="fashion-button fashion-button-dark" to="/shop/Best%20Sellers">Discover the everyday edit <ArrowRight size={16}/></Link></div></section>
    <section className="fashion-section fashion-products-section"><div className="fashion-section-heading"><div><span className="fashion-kicker">THE PIECES YOU COME BACK TO</span><h2>Best sellers</h2><p>Easy favourites, chosen again and again.</p></div><Link to="/shop/Best%20Sellers" className="fashion-text-link">See the best sellers <ArrowRight size={15}/></Link></div><div className="fashion-product-grid">{bestSellers.map(product=><FashionProductCard key={product.id} product={product}/>)}</div>{!bestSellers.length&&<p className="fashion-empty-note">{supabaseConfigured?'Customer favourites will appear here soon.':'Our most-loved pieces are on their way.'}</p>}</section>
    <section className="fashion-seasonal-grid"><Link to="/shop/Women" className="fashion-seasonal-card fashion-seasonal-light" style={{ backgroundImage: `url(${imageUrl('photo-1539109136881-3be0616acf4b', 1100)})` }}><span className="fashion-kicker">WARM DAYS, EASY LAYERS</span><h2>Summer,<br/>uncomplicated.</h2><span className="fashion-text-link">Explore the edit <ArrowRight size={15}/></span></Link><Link to="/shop/Men" className="fashion-seasonal-card fashion-seasonal-dark" style={{ backgroundImage: `url(${imageUrl('photo-1529139574466-a303027c1d8b', 1100)})` }}><span className="fashion-kicker">MADE FOR THE IN-BETWEEN</span><h2>Layers that<br/>do more.</h2><span className="fashion-text-link">Find your next layer <ArrowRight size={15}/></span></Link></section>
    <section className="fashion-section fashion-essential-section"><div className="fashion-section-heading"><div><span className="fashion-kicker">THE BUILDING BLOCKS</span><h2>Everyday, considered.</h2><p>Good basics make getting dressed feel simple.</p></div></div><div className="fashion-essential-links">{['T-shirts','Shirts','Denim','Trousers','Knitwear','Outerwear'].map((item, index)=><Link to={`/shop/${index % 2 ? 'Men' : 'Women'}`} key={item}><span>0{index + 1}</span><strong>{item}</strong><ArrowRight size={18}/></Link>)}</div></section>
    <section className="fashion-values"><div className="fashion-values-heading"><span className="fashion-kicker">MADE TO MAKE SENSE</span><h2>Good by design.</h2></div><div className="fashion-value-grid"><article><span>01</span><h3>Better materials</h3><p>Thoughtful fabrics selected for comfort, quality and a lighter footprint.</p></article><article><span>02</span><h3>Made for real life</h3><p>Comfortable fits, useful details and pieces that earn their place in your wardrobe.</p></article><article><span>03</span><h3>Easy to live with</h3><p>Reliable delivery, simple returns and support when you need it.</p></article><article><span>04</span><h3>Good people, good things</h3><p>Independent makers and considered labels, brought together in one place.</p></article></div></section>
    <section className="fashion-newsletter"><div><span className="fashion-kicker">NOTES FROM THE CLOTHES RAIL</span><h2>A little more considered.</h2><p>New arrivals, useful ideas and early access. Only when we have something worth saying.</p></div><form onSubmit={submitNewsletter}><label htmlFor="fashion-newsletter-email">Your email address</label><div><input id="fashion-newsletter-email" type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/><button aria-label="Subscribe"><ArrowRight size={18}/></button></div>{newsletterMessage&&<small role="status">{newsletterMessage}</small>}</form></section>
  </main>;
}

function FashionProductCard({ product }) {
  const location = useLocation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const saved = useSelector(state => state.shop.saved.includes(product.id));
  const added = useSelector(state => state.shop.cart.some(item => item.id === product.id));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const variant = product.variants?.find(item => (item.inventory?.quantity ?? 1) > 0) || product.variants?.[0];
  const colors = product.colours || [...new Set((product.variants || []).map(item => item.colour).filter(Boolean))];
  const toggleWishlist = async () => {
    try {
      if (supabaseConfigured) {
        if (!user) { navigate(`/auth?next=${encodeURIComponent(location.pathname + location.search)}`); return; }
        if (saved) await removeWishlistItem(user.id, product.id);
        else await addWishlistItem(user.id, product.id);
      }
      dispatch(toggleSaved(product.id));
    } catch (error) { setMessage(error.message || 'Unable to update your wishlist.'); }
  };
  const add = async () => {
    setBusy(true);
    try {
      if (supabaseConfigured) {
        if (!user) { navigate(`/auth?next=${encodeURIComponent(location.pathname + location.search)}`); return; }
        await addRemoteCartItem(user.id, { ...product, variantId: variant?.id });
      }
      dispatch(addToCart({ ...product, variantId: variant?.id, size: variant?.size, colour: variant?.colour, qty: 1 }));
    } catch (error) { setMessage(error.message || 'Unable to add this item.'); }
    finally { setBusy(false); }
  };
  return <article className="fashion-product-card">
    <div className="fashion-product-image"><Link to={`/product/${product.slug}`} aria-label={`View ${product.name}`}><img src={imageUrl(product.image, 760)} alt={product.alt || product.name}/></Link>{product.tag&&<span className="fashion-product-tag">{product.tag}</span>}<button className={`fashion-wishlist ${saved?'is-saved':''}`} onClick={toggleWishlist} aria-label={saved?'Remove from wishlist':'Save to wishlist'}><Heart size={18} fill={saved?'currentColor':'none'}/></button><button className="fashion-quick-add" onClick={add} disabled={busy}>{busy?'Adding…':added?<><Check size={15}/> In your bag</>:<><Plus size={15}/> Quick add</>}</button></div>
    <div className="fashion-product-info"><span>{product.brand}</span><Link to={`/product/${product.slug}`}>{product.name}</Link><div><strong>₹{product.price?.toLocaleString('en-IN')}</strong>{product.old&&<del>₹{product.old.toLocaleString('en-IN')}</del>}<small><Star size={12} fill="currentColor"/> {product.rating || 'New'}</small></div><div className="fashion-product-colours" aria-label={`${colors.length} colours`}>{colors.slice(0,5).map(color=><i key={color} title={color} style={{ backgroundColor: swatches[color] || '#d8d5cf' }}/>)}</div>{message&&<small className="fashion-inline-error">{message}</small>}</div>
  </article>;
}

function categoryMatches(category, product) {
  const aliases = {
    Women: ['women', 'women’s clothing', 'womens clothing', 'dresses'],
    Men: ['men', 'men’s clothing', 'mens clothing'],
    Kids: ['kids', 'kids’ clothing', 'kids clothing', 'children'],
    Baby: ['baby', 'infant'],
    Footwear: ['footwear', 'shoes', 'sneakers', 'sandals', 'flats'],
    Accessories: ['accessories', 'bags', 'belts', 'jewellery'],
  };
  if (category === 'All' || category === 'Saved') return true;
  if (category === 'Sale') return Boolean(product.old || product.tag?.toLowerCase().includes('sale'));
  if (category === 'New Arrivals') return /new|just in|just landed/i.test(product.tag || '');
  if (category === 'Best Sellers') return /best|daily essential/i.test(product.tag || '');
  const names = aliases[category] || [category.toLowerCase()];
  const productCategory = (product.category || '').toLowerCase();
  const parentCategory = (product.parentCategory || '').toLowerCase();
  return names.some(name => productCategory === name || parentCategory === name);
}

export function FashionShop({ products }) {
  const location = useLocation();
  const dispatch = useDispatch();
  const search = useSelector(state => state.shop.search);
  const saved = useSelector(state => state.shop.saved);
  const category = decodeURIComponent(location.pathname.split('/').pop() || 'All');
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState('recommended');
  const [brand, setBrand] = useState('All');
  const [size, setSize] = useState('All');
  const [colour, setColour] = useState('All');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('0');
  const [inStock, setInStock] = useState(false);
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (!supabaseConfigured) return undefined;
    let active = true;
    loadCatalog().then(rows => { if (active) setCatalog(rows || []); }).catch(reason => {
      if (active) { setCatalog([]); setError(reason.message); }
    });
    return () => { active = false; };
  }, []);
  useEffect(() => setPage(1), [category, search, brand, size, colour, maxPrice, minRating, inStock, sort]);
  const source = (catalog ?? (supabaseConfigured ? [] : products)).filter(isFashionProduct);
  const brands = [...new Set(source.map(item => item.brand).filter(Boolean))];
  const sizes = [...new Set(source.flatMap(item => (item.variants || []).map(variant => variant.size).filter(Boolean)))];
  const colours = [...new Set(source.flatMap(item => (item.variants || []).map(variant => variant.colour).filter(Boolean)))];
  let filtered = source.filter(product => categoryMatches(category, product));
  if (category === 'Saved') filtered = filtered.filter(product => saved.includes(product.id));
  filtered = filtered.filter(product => {
    const text = `${product.name} ${product.brand} ${product.category}`.toLowerCase();
    return text.includes(search.toLowerCase()) && (brand === 'All' || product.brand === brand) &&
      (!maxPrice || Number(product.price) <= Number(maxPrice)) && Number(product.rating || 0) >= Number(minRating) &&
      (!inStock || Number(product.stock ?? product.variants?.[0]?.inventory?.quantity ?? 0) > 0) &&
      (size === 'All' || product.variants?.some(variant => variant.size === size)) &&
      (colour === 'All' || product.variants?.some(variant => variant.colour === colour));
  });
  if (sort === 'price-low') filtered = [...filtered].sort((a, b) => a.price - b.price);
  if (sort === 'price-high') filtered = [...filtered].sort((a, b) => b.price - a.price);
  if (sort === 'rating') filtered = [...filtered].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
  if (sort === 'best') filtered = [...filtered].sort((a, b) => Number(b.reviews || 0) - Number(a.reviews || 0));
  if (sort === 'newest') filtered = [...filtered].sort((a, b) => Number(/new|just in|just landed/i.test(b.tag || '')) - Number(/new|just in|just landed/i.test(a.tag || '')) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 12));
  const pageItems = filtered.slice((page - 1) * 12, page * 12);
  const clearFilters = () => { setBrand('All'); setSize('All'); setColour('All'); setMaxPrice(''); setMinRating('0'); setInStock(false); };
  return <main className="fashion-shop">
    <div className="fashion-breadcrumbs"><Link to="/">Home</Link><ChevronRight size={13}/><span>{category}</span></div>
    <div className="fashion-shop-heading"><div><span className="fashion-kicker">THE CLERLA COLLECTION</span><h1>{category === 'All' ? 'Clothes for real life.' : category}</h1><p>Considered pieces, good materials and room to move.</p></div><label className="fashion-sort">Sort by<select value={sort} onChange={event => setSort(event.target.value)}><option value="recommended">Recommended</option><option value="newest">New arrivals</option><option value="best">Best sellers</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="rating">Customer ratings</option></select></label></div>
    <div className="fashion-shop-categories">{['All','Women','Men','Kids','Baby','Footwear','Accessories'].map(item=><Link className={category === item ? 'is-active' : ''} key={item} to={`/shop/${encodeURIComponent(item)}`}>{item}</Link>)}</div>
    <div className="fashion-catalog-layout">
      <aside className="fashion-filter-sidebar"><div className="fashion-filter-heading"><strong>Filter</strong><button onClick={clearFilters}>Clear all</button></div>
        <label>Brand<select value={brand} onChange={event => setBrand(event.target.value)}><option>All</option>{brands.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Size<select value={size} onChange={event => setSize(event.target.value)}><option>All</option>{sizes.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Colour<select value={colour} onChange={event => setColour(event.target.value)}><option>All</option>{colours.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Maximum price (₹)<input type="number" min="0" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} placeholder="Any price"/></label>
        <label>Customer rating<select value={minRating} onChange={event => setMinRating(event.target.value)}><option value="0">All ratings</option><option value="3">3+ stars</option><option value="4">4+ stars</option><option value="4.5">4.5+ stars</option></select></label>
        <label className="fashion-stock-filter"><input type="checkbox" checked={inStock} onChange={event => setInStock(event.target.checked)}/> In stock</label>
      </aside>
      <section className="fashion-catalog-results"><div className="fashion-results-bar"><span>{filtered.length} pieces</span><span><Filter size={14}/> Thoughtfully selected</span></div>
        {error&&<p className="fashion-inline-error">Catalog error: {error}</p>}
        {pageItems.length?<div className="fashion-product-grid">{pageItems.map(product=><FashionProductCard key={product.id} product={product}/>)}</div>:<div className="fashion-no-results"><h2>{supabaseConfigured&&!catalog?'Loading the collection…':'Nothing in this edit just yet.'}</h2><p>{error||'Try another category or clear your filters.'}</p><button className="fashion-button fashion-button-dark" onClick={clearFilters}>Clear filters</button></div>}
        {pageCount>1&&<div className="fashion-pagination"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page} of {pageCount}</span><button disabled={page===pageCount} onClick={()=>setPage(page+1)}>Next</button></div>}
      </section>
    </div>
  </main>;
}

export function FashionProductDetails({ products }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const product = products.find(item => item.slug === slug);
  const [variantId, setVariantId] = useState(product?.variants?.[0]?.id || '');
  const [quantity, setQuantity] = useState(1);
  const [pin, setPin] = useState('');
  const [pinMessage, setPinMessage] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => setVariantId(product?.variants?.[0]?.id || ''), [product]);
  if (!product) return <main className="fashion-shop"><div className="fashion-no-results"><h1>This piece has moved on.</h1><Link className="fashion-button fashion-button-dark" to="/shop/All">Shop the collection <ArrowRight size={16}/></Link></div></main>;
  const variant = product.variants.find(item => item.id === variantId);
  const colours = [...new Set(product.variants.map(item => item.colour))];
  const sizes = [...new Set(product.variants.filter(item => item.colour === variant?.colour).map(item => item.size))];
  const chooseColour = nextColour => setVariantId(product.variants.find(item => item.colour === nextColour)?.id || '');
  const chooseSize = nextSize => setVariantId(product.variants.find(item => item.colour === variant?.colour && item.size === nextSize)?.id || '');
  const add = () => {
    if (!variant) { setMessage('Choose a size and colour before adding this piece.'); return; }
    dispatch(addToCart({ ...product, variantId: variant.id, size: variant.size, colour: variant.colour, qty: quantity }));
    setMessage('Added to your bag.');
  };
  return <main className="fashion-product-detail">
    <div className="fashion-breadcrumbs"><Link to="/">Home</Link><ChevronRight size={13}/><Link to={`/shop/${product.category}`}>{product.category}</Link><ChevronRight size={13}/><span>{product.name}</span></div>
    <div className="fashion-detail-layout"><div className="fashion-detail-gallery"><img className="fashion-detail-main-image" src={imageUrl(product.image, 1400)} alt={product.alt || product.name}/>{product.gallery?.length>1&&<div className="fashion-detail-thumbnails">{product.gallery.slice(1).map((image,index)=><img key={image} src={imageUrl(image,260)} alt={`${product.name}, view ${index+2}`}/>)}</div>}</div>
      <section className="fashion-detail-copy"><span className="fashion-kicker">{product.brand}</span><h1>{product.name}</h1><p className="fashion-detail-rating"><Star size={14} fill="currentColor"/> {product.rating} <span>({product.reviews} reviews)</span></p><div className="fashion-detail-price"><strong>₹{product.price.toLocaleString('en-IN')}</strong>{product.old&&<del>₹{product.old.toLocaleString('en-IN')}</del>}</div><p>{product.description}</p>
        <div className="fashion-option-label"><strong>Colour</strong><span>{variant?.colour}</span></div><div className="fashion-colour-options">{colours.map(colour=><button key={colour} onClick={()=>chooseColour(colour)} className={variant?.colour===colour?'is-selected':''} style={{ backgroundColor: swatches[colour] || '#d8d5cf' }} aria-label={colour} title={colour}/>)}</div>
        <div className="fashion-option-label"><strong>Size</strong><details><summary>Size guide</summary><p>Choose your usual size for a comfortable, relaxed fit. Between sizes? We recommend sizing up.</p></details></div><div className="fashion-size-options">{sizes.map(size=><button key={size} onClick={()=>chooseSize(size)} className={variant?.size===size?'is-selected':''}>{size}</button>)}</div>
        <div className="fashion-quantity"><span>Quantity</span><button onClick={()=>setQuantity(Math.max(1,quantity-1))} aria-label="Decrease quantity">−</button><strong>{quantity}</strong><button onClick={()=>setQuantity(Math.min(10,quantity+1))} aria-label="Increase quantity">+</button></div>
        <div className="fashion-detail-actions"><button className="fashion-button fashion-button-dark" onClick={add}>Add to bag · ₹{(product.price * quantity).toLocaleString('en-IN')} <ShoppingBag size={16}/></button><button className="fashion-button fashion-button-outline" onClick={() => { add(); navigate('/checkout'); }}>Buy now</button></div>{message&&<p className="fashion-form-message" role="status">{message}</p>}
        <form className="fashion-delivery-check" onSubmit={event => { event.preventDefault(); setPinMessage(/^\d{6}$/.test(pin)?'Delivery is available for this PIN code.':'Enter a valid 6 digit PIN code.'); }}><label htmlFor="fashion-pin">Check delivery to your PIN code</label><div><input id="fashion-pin" inputMode="numeric" maxLength="6" value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, ''))} placeholder="6-digit PIN code"/><button>Check</button></div>{pinMessage&&<small>{pinMessage}</small>}</form>
        <div className="fashion-delivery-note"><Truck size={17}/><span>Complimentary delivery over ₹2,500. Easy 30-day returns.</span></div><div className="fashion-material-note"><h2>Details, considered.</h2><p>{product.material}. Designed for comfort, made to be worn often and cared for easily.</p><details><summary>Care instructions</summary><p>Wash with similar colours in cold water. Line dry where possible. Follow the care label.</p></details></div>
      </section>
    </div>
    <section className="fashion-section"><div className="fashion-section-heading"><div><span className="fashion-kicker">GOOD WITH THIS</span><h2>More everyday favourites</h2></div></div><div className="fashion-product-grid">{products.filter(item => item.id !== product.id && item.category === product.category).slice(0,4).map(item=><FashionProductCard key={item.id} product={item}/>)}</div></section>
  </main>;
}

export function FashionFooter() {
  return <footer className="fashion-footer"><div className="fashion-footer-main"><div className="fashion-footer-brand"><Link to="/" className="fashion-wordmark">CLERLA<span>®</span><small>EVERYDAY, CONSIDERED</small></Link><p>Considered essentials for a life well lived.</p><a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram <ArrowRight size={14}/></a></div><div><strong>Explore</strong><Link to="/shop/Women">Women</Link><Link to="/shop/Men">Men</Link><Link to="/shop/Kids">Kids</Link><Link to="/shop/Baby">Baby</Link></div><div><strong>Collections</strong><Link to="/shop/New%20Arrivals">New arrivals</Link><Link to="/shop/Best%20Sellers">Best sellers</Link><Link to="/shop/Footwear">Footwear</Link><Link to="/shop/Accessories">Accessories</Link></div><div><strong>Here to help</strong><a href="mailto:hello@clerla.com">Contact us</a><a href="mailto:hello@clerla.com?subject=Shipping%20and%20returns">Shipping & returns</a><a href="mailto:hello@clerla.com?subject=Privacy%20policy">Privacy policy</a><a href="mailto:hello@clerla.com?subject=Terms%20and%20conditions">Terms & conditions</a></div><div><strong>Marketplace</strong><Link to="/vendor">Sell with Clerla</Link><Link to="/admin">Admin sign in</Link><Link to="/account">My account</Link></div></div><div className="fashion-footer-bottom"><span>© 2026 CLERLA. MADE TO BE WORN OFTEN.</span><span>Thoughtful pieces. Everyday ease.</span></div></footer>;
}
