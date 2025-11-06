
(() => {
  'use strict';

  // Detect page
  const page = document.body.dataset.page || '';

  // Simple router helpers
  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

  // ----- Cart state (localStorage) -----
  const CART_KEY = 'simple_catalog_cart';
  const loadCart = () => {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { return {}; }
  };
  const saveCart = (cart) => localStorage.setItem(CART_KEY, JSON.stringify(cart));
  const cart = loadCart();

  function cartCount(cartObj){
    return Object.values(cartObj).reduce((s,n)=>s+n,0);
  }
  function updateCartBadge(){
    const badge = $('#cartCount');
    if (!badge) return;
    badge.textContent = cartCount(cart);
  }
  function addToCart(id){
    cart[id] = (cart[id]||0)+1;
    saveCart(cart);
    updateCartBadge();
    showToast('Added to cart');
  }

  // ----- Toast -----
  let toastTimer;
  function showToast(msg){
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=> t.classList.remove('show'), 1600);
  }

  // ----- INR price format -----
  function priceINR(v){ return '₹ ' + Number(v).toFixed(0); }

  // ----- Products data loader -----
  const DATA_URL = 'products.json';
  async function loadProducts(){
    const res = await fetch(DATA_URL);
    if(!res.ok) throw new Error('Failed to load products.json');
    return await res.json();
  }

  // ----- Build product card -----
  function cardFromProduct(p){
    const tpl = $('#productCardTpl');
    const node = tpl.content.cloneNode(true);
    const img   = $('.card-img', node);
    const title = $('.card-title', node);
    const desc  = $('.card-desc', node);
    const price = $('.card-price', node);
    const rate  = $('.card-rating', node);
    const btn   = $('.add-btn', node);

    img.src = p.image; img.alt = p.title;
    title.textContent = p.title;
    desc.textContent = p.description;
    price.textContent = priceINR(p.price);
    rate.textContent = '★ ' + p.rating.toFixed(1);

    btn.disabled = !p.inStock;
    btn.textContent = p.inStock ? 'Add to Cart' : 'Out of stock';
    btn.addEventListener('click', () => addToCart(p.id));

    return node;
  }

  // ----- PRODUCTS PAGE logic -----
  async function initProductsPage(){
    const productGrid = $('#productGrid');
    const categorySel = $('#categoryFilter');
    const searchInput = $('#search');
    const sortSel     = $('#sortBy');
    const inStockOnly = $('#filterInStock');
    const priceMinEl  = $('#priceMin');
    const priceMaxEl  = $('#priceMax');
    const applyBtn    = $('#applyFilters');
    const clearBtn    = $('#clearFilters');

    let products = [];
    try {
      products = await loadProducts();
    } catch (e){
      productGrid.innerHTML = '<p class="text-center text-muted py-5">Unable to load products. Please serve via a local server.</p>';
      return;
    }
    let working = products.slice();

    // categories
    const cats = Array.from(new Set(products.map(p=>p.category))).sort();
    categorySel.innerHTML = '<option value="">All</option>' + cats.map(c=>`<option value="${c}">${c}</option>`).join('');

    function render(list){
      productGrid.innerHTML = '';
      if(!list.length){
        productGrid.innerHTML = '<p class="text-center text-muted py-5">No products match your filters.</p>';
        return;
      }
      const frag = document.createDocumentFragment();
      list.forEach(p => frag.appendChild(cardFromProduct(p)));
      productGrid.appendChild(frag);
    }

    function applyFilters(){
      const q = (searchInput.value||'').trim().toLowerCase();
      const cat = categorySel.value;
      const min = Number(priceMinEl.value)||0;
      const max = Number(priceMaxEl.value)||Infinity;
      const stock = inStockOnly.checked;

      let out = products.filter(p=>{
        if (stock && !p.inStock) return false;
        if (p.price < min || p.price > max) return false;
        if (cat && p.category !== cat) return false;
        if (q){
          const hay = `${p.title} ${p.description} ${p.category}`.toLowerCase();
          if(!hay.includes(q)) return false;
        }
        return true;
      });

      const s = sortSel.value;
      if (s === 'price-asc') out.sort((a,b)=>a.price-b.price);
      else if (s === 'price-desc') out.sort((a,b)=>b.price-a.price);
      else if (s === 'rating-desc') out.sort((a,b)=>b.rating-a.rating);

      working = out;
      render(out);
    }

    function clearFilters(){
      searchInput.value='';
      categorySel.value='';
      priceMinEl.value='';
      priceMaxEl.value='';
      inStockOnly.checked=false;
      sortSel.value='';
      working = products.slice();
      render(working);
    }

    // listeners
    applyBtn.addEventListener('click', applyFilters);
    clearBtn.addEventListener('click', clearFilters);
    searchInput.addEventListener('keydown', e=>{ if(e.key==='Enter') applyFilters(); });
    categorySel.addEventListener('change', applyFilters);
    sortSel.addEventListener('change', applyFilters);
    inStockOnly.addEventListener('change', applyFilters);

    // first render
    render(working);
  }

  // ----- HOME PAGE logic (show featured products) -----
  async function initHomePage(){
    const wrap = $('#featuredGrid');
    if(!wrap) return;
    let products = [];
    try{
      products = await loadProducts();
    } catch(e){
      wrap.innerHTML = '<p class="text-center text-muted py-3">Featured products unavailable.</p>';
      return;
    }
    // pick top 4 by rating
    const featured = products.slice().sort((a,b)=>b.rating-a.rating).slice(0,4);
    const frag = document.createDocumentFragment();
    featured.forEach(p=> frag.appendChild(cardFromProduct(p)));
    wrap.appendChild(frag);
  }

  // ----- CONTACT PAGE (store messages locally) -----
  function initContactPage(){
    const form = $('#contactForm');
    const list = $('#messageList');
    if(!form || !list) return;

    const KEY = 'contact_messages';
    const read = () => { try{ return JSON.parse(localStorage.getItem(KEY))||[] } catch { return [] } };
    const write = (arr) => localStorage.setItem(KEY, JSON.stringify(arr));

    function render(){
      const msgs = read();
      list.innerHTML = '';
      if(!msgs.length){
        list.innerHTML = '<p class="text-muted">No messages yet.</p>';
        return;
      }
      const ul = document.createElement('ul');
      ul.className = 'list-group';
      msgs.forEach(m => {
        const li = document.createElement('li');
        li.className = 'list-group-item';
        li.innerHTML = `<strong>${m.name}</strong> &lt;${m.email}&gt;<br><span class="text-muted small">${new Date(m.ts).toLocaleString()}</span><p class="mb-0">${m.message}</p>`;
        ul.appendChild(li);
      });
      list.appendChild(ul);
    }

    form.addEventListener('submit', (e)=>{
      e.preventDefault();
      const fd = new FormData(form);
      const name = (fd.get('name')||'').toString().trim();
      const email = (fd.get('email')||'').toString().trim();
      const message = (fd.get('message')||'').toString().trim();

      if(!name || !email || !message){
        showToast('Please fill all fields');
        return;
      }
      const msgs = read();
      msgs.unshift({ name, email, message, ts: Date.now() });
      write(msgs);
      form.reset();
      render();
      showToast('Message saved locally');
    });

    render();
  }

  // ----- About page: nothing special for now -----

  

// ----- CART PAGE logic -----
async function initCartPage(){
  const wrapEmpty = document.getElementById('cartEmpty');
  const tableWrap = document.getElementById('cartTableWrap');
  const tbody = document.getElementById('cartTbody');
  const subtotalEl = document.getElementById('cartSubtotal');
  const clearBtn = document.getElementById('clearCart');
  const checkoutBtn = document.getElementById('checkoutBtn');
  if(!tbody) return;

  // Load product catalog so we can map ids -> details
  let products = [];
  try {
    products = await loadProducts();
  } catch (e){
    wrapEmpty.style.display = '';
    wrapEmpty.textContent = 'Could not load products.json';
    return;
  }
  const byId = new Map(products.map(p => [String(p.id), p]));

  function priceINR(v){ return '₹ ' + Number(v).toFixed(0); }

  function render(){
    const entries = Object.entries(cart); // [id, qty]
    if(entries.length === 0){
      tableWrap.style.display = 'none';
      wrapEmpty.style.display = '';
      subtotalEl.textContent = priceINR(0);
      return;
    }
    wrapEmpty.style.display = 'none';
    tableWrap.style.display = '';

    let subtotal = 0;
    tbody.innerHTML = '';
    for (const [id, qty] of entries){
      const p = byId.get(String(id));
      if(!p) continue; // unknown id
      const line = p.price * qty;
      subtotal += line;

      tbody.insertAdjacentHTML('beforeend', `
        <tr data-id="${id}">
          <td><img src="${p.image || ''}" alt="${p.title}" style="width:64px;height:48px;object-fit:cover;border-radius:6px;border:1px solid #e6e6e6"></td>
          <td>
            <div class="fw-semibold">${p.title}</div>
            <div class="text-muted small">${p.category}</div>
          </td>
          <td class="text-end">${priceINR(p.price)}</td>
          <td class="text-center">
            <div class="btn-group btn-group-sm" role="group" aria-label="Quantity">
              <button class="btn btn-outline-secondary btn-qty" data-act="dec">−</button>
              <span class="btn btn-light disabled" style="width:48px">${qty}</span>
              <button class="btn btn-outline-secondary btn-qty" data-act="inc">+</button>
            </div>
          </td>
          <td class="text-end">${priceINR(line)}</td>
          <td class="text-end">
            <button class="btn btn-outline-danger btn-sm btn-remove">Remove</button>
          </td>
        </tr>
      `);
    }
    subtotalEl.textContent = priceINR(subtotal);
  }

  // delegate clicks
  document.addEventListener('click', (e)=>{
    const row = e.target.closest('tr[data-id]');
    if(!row) return;
    const id = row.getAttribute('data-id');
    if (e.target.matches('.btn-qty')){
      const act = e.target.getAttribute('data-act');
      const current = cart[id] || 0;
      if (act === 'inc') cart[id] = current + 1;
      else if (act === 'dec') cart[id] = Math.max(0, current - 1);
      if (cart[id] === 0) delete cart[id];
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
      updateCartBadge();
      render();
    }
    if (e.target.matches('.btn-remove')){
      delete cart[id];
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
      updateCartBadge();
      render();
    }
  });

  clearBtn.addEventListener('click', ()=>{
    if (confirm('Clear all items from cart?')){
      for (const key of Object.keys(cart)) delete cart[key];
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
      updateCartBadge();
      render();
    }
  });

  checkoutBtn.addEventListener('click', ()=>{
    showToast('Checkout is a demo. Implement server/payment here.');
  });

  render();
}

  // ----- Init -----
  document.addEventListener('DOMContentLoaded', () => {
    updateCartBadge();

    if (page === 'products')      initProductsPage();
    else if (page === 'home')     initHomePage();
    else if (page === 'contact')  initContactPage();
    else if (page === 'cart')     initCartPage();
  });

})();
