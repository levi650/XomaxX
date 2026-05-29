/* ════════════════════════════════════════════
   XomaxX — app.js
   Toutes les requêtes passent par le proxy
   Node.js → /api/* → apipostman.onrender.com
   ════════════════════════════════════════════ */

const API = '/api';   // proxy local — pas de CORS !

let allProducts    = [];
let filteredProducts = [];
let currentProduct = null;
let currentPage    = 0;
const PAGE_SIZE    = 9;
const LOW_STOCK_THRESHOLD = 5;   // seuil unique « stock faible »
let currentSort    = { by: 'id', dir: 'asc' };

/* ══════════════════════════════════════════════
   SÉCURITÉ — échappement HTML (anti-XSS)
══════════════════════════════════════════════ */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Pour insérer une valeur dans un littéral JS placé DANS un attribut HTML
// (ex: onclick="confirmDelete(1,'...')"). On échappe d'abord pour le littéral
// JS (\ et '), puis pour l'attribut HTML.
function jsStringAttr(str) {
  return escapeHtml(String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
}

/* ══════════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════════ */

function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  window.scrollTo(0, 0);

  if (name === 'home')  loadProducts();
  if (name === 'stock') { loadStockValue(); loadStockTab('available', document.getElementById('tab-available')); }
}

function setActive(id) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

/* ══════════════════════════════════════════════
   TOASTS
══════════════════════════════════════════════ */

function toast(msg, type = 'info') {
  const tc = document.getElementById('toast-container');
  const icons  = { success: '✓', error: '✕', info: 'ℹ' };
  const colors = { success: '#68d391', error: '#fc8181', info: '#63b3ed' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span style="color:${colors[type]};font-size:1rem">${icons[type]}</span>${escapeHtml(msg)}`;
  tc.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 300);
  }, 3500);
}

/* ══════════════════════════════════════════════
   CHARGEMENT DES PRODUITS
══════════════════════════════════════════════ */

async function loadProducts() {
  const grid = document.getElementById('products-grid');
  grid.innerHTML = '<div class="loading"><div class="spinner"></div>Chargement des produits...</div>';

  // Render free tier se met en veille — prévenir l'utilisateur si c'est long
  const wakeTimer = setTimeout(() => {
    grid.innerHTML = `<div class="loading"><div class="spinner"></div>
      L'API se réveille...<br>
      <small style="color:var(--text3);margin-top:0.5rem;display:block">Render free tier peut prendre 30-60 sec au démarrage ☕</small>
    </div>`;
  }, 4000);

  try {
    const res = await fetch(`${API}/products`);
    clearTimeout(wakeTimer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const response = await res.json();
    allProducts = response.data || response;  // Extract data array from response
    updateStats();
    populateCategoryFilter();
    applyFilters();
  } catch (e) {
    grid.innerHTML = `<div class="empty-state">
      <div class="empty-icon">⚡</div>
      <div class="empty-text">Erreur de connexion — vérifiez que le serveur Node tourne<br><small style="color:var(--text3)">${e.message}</small></div>
    </div>`;
    toast('Impossible de charger les produits', 'error');
  }
}

async function updateStats() {
  document.getElementById('stat-total').textContent = allProducts.length;
  const cats = [...new Set(allProducts.map(p => p.category))];
  document.getElementById('stat-cats').textContent  = cats.length;
  const low = allProducts.filter(p => p.quantity > 0 && p.quantity <= LOW_STOCK_THRESHOLD).length;
  document.getElementById('stat-low').textContent = low;

  // Valeur du stock via l'API dédiée
  try {
    const res  = await fetch(`${API}/products/stock-value`);
    const data = await res.json();
    const raw  = typeof data === 'object'
      ? (data.totalValue ?? data.value ?? data.stockValue ?? data.total ?? Object.values(data)[0])
      : data;
    const num = parseFloat(raw);
    document.getElementById('stat-value').textContent = isNaN(num)
      ? '—'
      : num.toLocaleString('fr-FR') + ' MAD';
  } catch {
    // Fallback calcul local
    const total = allProducts.reduce((s, p) => s + p.price * p.quantity, 0);
    document.getElementById('stat-value').textContent = total.toLocaleString('fr-FR') + ' MAD';
  }
}

/* ══════════════════════════════════════════════
   FILTRES & TRI
══════════════════════════════════════════════ */

function populateCategoryFilter() {
  const sel  = document.getElementById('cat-filter');
  const cats = [...new Set(allProducts.map(p => p.category))].sort();
  sel.innerHTML = '<option value="">Toutes catégories</option>';
  cats.forEach(c => {
    const o = document.createElement('option');
    o.value = c; o.textContent = c;
    sel.appendChild(o);
  });
}

function applyFilters() {
  const search   = document.getElementById('search-input').value.toLowerCase();
  const cat      = document.getElementById('cat-filter').value;
  const maxPrice = parseInt(document.getElementById('price-filter').value) || Infinity;

  filteredProducts = allProducts.filter(p => {
    if (search && !p.name.toLowerCase().includes(search) && !p.category.toLowerCase().includes(search)) return false;
    if (cat && p.category !== cat) return false;
    if (p.price > maxPrice) return false;
    return true;
  });

  sortFiltered();
}

function sortFiltered() {
  const { by, dir } = currentSort;
  filteredProducts.sort((a, b) => {
    let va = a[by], vb = b[by];
    if (typeof va === 'string') { va = va.toLowerCase(); vb = vb.toLowerCase(); }
    let cmp = 0;
    if (va > vb) cmp = 1;
    else if (va < vb) cmp = -1;
    return dir === 'asc' ? cmp : -cmp;
  });
  currentPage = 0;
  renderPage();
}

function handleSearch()  { applyFilters(); }
function handleFilter()  { applyFilters(); }

function resetFilters() {
  document.getElementById('search-input').value = '';
  document.getElementById('cat-filter').value   = '';
  document.getElementById('price-filter').value = '';
  applyFilters();
}

function sortProducts(by, dir, el) {
  currentSort = { by, dir };
  document.querySelectorAll('.sort-pill').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  sortFiltered();
}

/* ══════════════════════════════════════════════
   RENDU GRILLE
══════════════════════════════════════════════ */

function renderPage() {
  const grid  = document.getElementById('products-grid');
  const start = currentPage * PAGE_SIZE;
  const slice = filteredProducts.slice(start, start + PAGE_SIZE);

  if (!filteredProducts.length) {
    grid.innerHTML = '<div class="empty-state"><div class="empty-icon">◎</div><div class="empty-text">Aucun produit trouvé</div></div>';
    document.getElementById('pagination').innerHTML = '';
    return;
  }

  grid.innerHTML = slice.map(productCard).join('');
  renderPagination();
}

function productCard(p) {
  const qtyClass = p.quantity === 0 ? 'zero' : p.quantity <= LOW_STOCK_THRESHOLD ? 'low' : '';
  const tag = p.quantity === 0
    ? '<span class="tag tag-danger">Rupture</span>'
    : p.quantity <= LOW_STOCK_THRESHOLD
    ? '<span class="tag tag-warning">Stock faible</span>'
    : '<span class="tag tag-success">En stock</span>';

  const safeName     = escapeHtml(p.name);
  const safeCategory = escapeHtml(p.category);
  const nameArg      = jsStringAttr(p.name);

  return `
    <div class="product-card" onclick="viewProduct(${p.id})">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.2rem;">
        <span class="card-category">${safeCategory}</span>
        ${tag}
      </div>
      <div class="card-name">${safeName}</div>
      <div class="card-id"># ${String(p.id).padStart(4, '0')}</div>
      <div class="card-row">
        <span class="card-label">Prix</span>
        <span class="card-val price-val">${p.price.toLocaleString('fr-FR')} MAD</span>
      </div>
      <div class="card-row">
        <span class="card-label">Quantité</span>
        <span class="card-val qty-val ${qtyClass}">${p.quantity} unités</span>
      </div>
      <div class="card-actions" onclick="event.stopPropagation()">
        <button class="btn" onclick="viewProduct(${p.id})">Détails</button>
        <button class="btn btn-edit" onclick="openEditPage(${p.id})">✎ Modifier</button>
        <button class="btn danger" onclick="confirmDelete(${p.id},'${nameArg}')">✕</button>
      </div>
    </div>`;
}

function renderPagination() {
  const total = Math.ceil(filteredProducts.length / PAGE_SIZE);
  if (total <= 1) { document.getElementById('pagination').innerHTML = ''; return; }

  let html = '';
  if (currentPage > 0)
    html += `<button class="page-btn" onclick="goPage(${currentPage - 1})">‹</button>`;
  for (let i = 0; i < total; i++)
    html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goPage(${i})">${i + 1}</button>`;
  if (currentPage < total - 1)
    html += `<button class="page-btn" onclick="goPage(${currentPage + 1})">›</button>`;

  document.getElementById('pagination').innerHTML = html;
}

function goPage(p) { currentPage = p; renderPage(); window.scrollTo(0, 64); }

/* ══════════════════════════════════════════════
   DETAIL PRODUIT
══════════════════════════════════════════════ */

async function viewProduct(id) {
  showPage('detail');
  const content = document.getElementById('detail-content');
  content.innerHTML = '<div class="loading"><div class="spinner"></div>Chargement du produit...</div>';

  try {
    const res = await fetch(`${API}/products/${id}`);
    if (res.status === 404) {
      content.innerHTML = '<div class="empty-state"><div class="empty-icon">⚠</div><div class="empty-text">Produit introuvable (404)</div></div>';
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const p = await res.json();
    currentProduct = p;

    const qtyColor = p.quantity === 0 ? 'var(--danger)' : p.quantity <= LOW_STOCK_THRESHOLD ? 'var(--accent3)' : 'var(--success)';
    const statusTag = p.quantity === 0
      ? '<span class="tag tag-danger" style="font-size:0.72rem;padding:5px 14px">Rupture de stock</span>'
      : p.quantity <= LOW_STOCK_THRESHOLD
      ? '<span class="tag tag-warning" style="font-size:0.72rem;padding:5px 14px">Stock faible</span>'
      : '<span class="tag tag-success" style="font-size:0.72rem;padding:5px 14px">Disponible</span>';

    const safeName     = escapeHtml(p.name);
    const safeCategory = escapeHtml(p.category);
    const nameArg      = jsStringAttr(p.name);

    content.innerHTML = `
      <div class="detail-card">
        <div class="detail-header">
          <div>
            <span class="card-category">${safeCategory}</span>
            <div class="detail-title">${safeName}</div>
            <div class="card-id" style="margin-top:0.3rem">Produit # ${String(p.id).padStart(4,'0')}</div>
          </div>
          <div>${statusTag}</div>
        </div>
        <div class="detail-grid">
          <div class="detail-stat">
            <div class="detail-stat-label">Prix unitaire</div>
            <div class="detail-stat-val" style="color:var(--accent3)">
              ${p.price.toLocaleString('fr-FR')}
              <span style="font-size:0.9rem;color:var(--text3)"> MAD</span>
            </div>
          </div>
          <div class="detail-stat">
            <div class="detail-stat-label">Quantité en stock</div>
            <div class="detail-stat-val" style="color:${qtyColor}">
              ${p.quantity}
              <span style="font-size:0.9rem;color:var(--text3)"> unités</span>
            </div>
          </div>
          <div class="detail-stat">
            <div class="detail-stat-label">Valeur totale</div>
            <div class="detail-stat-val" style="color:var(--accent)">
              ${(p.price * p.quantity).toLocaleString('fr-FR')}
              <span style="font-size:0.9rem;color:var(--text3)"> MAD</span>
            </div>
          </div>
          <div class="detail-stat">
            <div class="detail-stat-label">Catégorie</div>
            <div class="detail-stat-val" style="font-size:1.2rem">${safeCategory}</div>
          </div>
        </div>
        <div class="detail-actions">
          <button class="btn primary" onclick="openEditPage(${p.id})">✎ Modifier</button>
          <button class="btn danger"  onclick="confirmDelete(${p.id},'${nameArg}')">✕ Supprimer</button>
        </div>
      </div>`;
  } catch (e) {
    content.innerHTML = `<div class="empty-state"><div class="empty-icon">⚡</div><div class="empty-text">Erreur : ${e.message}</div></div>`;
  }
}

/* ══════════════════════════════════════════════
   AJOUTER UN PRODUIT
══════════════════════════════════════════════ */

async function addProduct() {
  const id       = parseInt(document.getElementById('add-id').value);
  const name     = document.getElementById('add-name').value.trim();
  const category = document.getElementById('add-category').value.trim();
  const price    = parseFloat(document.getElementById('add-price').value);
  const quantity = parseInt(document.getElementById('add-quantity').value);

  if (!id || !name || !category || isNaN(price) || isNaN(quantity)) {
    toast('Veuillez remplir tous les champs', 'error');
    return;
  }

  try {
    const res = await fetch(`${API}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name, category, price, quantity })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const msg = data.message || data.error || `Erreur ${res.status} (ID peut-être déjà existant)`;
      toast(msg, 'error');
      return;
    }

    toast(`✓ Produit "${name}" ajouté avec succès !`, 'success');

    // Vider le formulaire
    ['add-id','add-name','add-category','add-price','add-quantity']
      .forEach(id => document.getElementById(id).value = '');

    showPage('home');
    setActive('nav-home');
  } catch (e) {
    toast('Erreur réseau : ' + e.message, 'error');
  }
}

/* ══════════════════════════════════════════════
   MODIFIER UN PRODUIT
══════════════════════════════════════════════ */

function openEditPage(id) {
  const p = allProducts.find(x => x.id === id) || currentProduct;
  if (!p) { toast('Produit introuvable', 'error'); return; }

  document.getElementById('edit-id').value       = p.id;
  document.getElementById('edit-id-label').textContent = `# ${p.id}`;
  document.getElementById('edit-name').value     = p.name;
  document.getElementById('edit-category').value = p.category;
  document.getElementById('edit-price').value    = p.price;
  document.getElementById('edit-quantity').value = p.quantity;

  showPage('edit');
}

async function saveEdit() {
  const id       = document.getElementById('edit-id').value;
  const name     = document.getElementById('edit-name').value.trim();
  const category = document.getElementById('edit-category').value.trim();
  const price    = parseFloat(document.getElementById('edit-price').value);
  const quantity = parseInt(document.getElementById('edit-quantity').value);

  if (!name || !category || isNaN(price) || isNaN(quantity)) {
    toast('Veuillez remplir tous les champs', 'error');
    return;
  }

  try {
    const res = await fetch(`${API}/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category, price, quantity })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    toast('Produit modifié avec succès !', 'success');
    await loadProducts();          // rafraîchir la liste locale
    await viewProduct(parseInt(id)); // retourner sur la fiche
  } catch (e) {
    toast('Erreur lors de la modification : ' + e.message, 'error');
  }
}

/* ══════════════════════════════════════════════
   SUPPRIMER UN PRODUIT
══════════════════════════════════════════════ */

function confirmDelete(id, name) {
  document.getElementById('delete-modal-text').textContent =
    `Supprimer "${name}" (ID: ${id}) ? Cette action est irréversible.`;
  document.getElementById('confirm-delete-btn').onclick = () => deleteProduct(id);
  document.getElementById('delete-modal').classList.add('open');
}

function closeModal() {
  document.getElementById('delete-modal').classList.remove('open');
}

async function deleteProduct(id) {
  closeModal();
  try {
    const res = await fetch(`${API}/products/${id}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 204) throw new Error(`HTTP ${res.status}`);
    toast('Produit supprimé avec succès', 'success');
    showPage('home');
    setActive('nav-home');
  } catch (e) {
    toast('Erreur lors de la suppression : ' + e.message, 'error');
  }
}

// Fermer le modal en cliquant dehors
document.getElementById('delete-modal').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

/* ══════════════════════════════════════════════
   PAGE STOCK
══════════════════════════════════════════════ */

async function loadStockValue() {
  const el = document.getElementById('total-stock-val');
  if (!el) return;
  el.textContent = '...';

  try {
    const res  = await fetch(`${API}/products/stock-value`);
    const data = await res.json();
    const raw  = typeof data === 'object'
      ? (data.totalValue ?? data.value ?? data.stockValue ?? data.total ?? Object.values(data)[0])
      : data;
    const num = parseFloat(raw);
    el.textContent = isNaN(num) ? JSON.stringify(data) : num.toLocaleString('fr-FR') + ' MAD';
  } catch {
    el.textContent = 'N/A';
  }
}

async function loadStockTab(type, el) {
  if (el) {
    document.querySelectorAll('.section-tab').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
  }
  const grid = document.getElementById('stock-grid');
  grid.innerHTML = '<div class="loading"><div class="spinner"></div>Chargement...</div>';

  try {
    const res      = await fetch(`${API}/products/${type}`);
    const products = await res.json();

    if (!Array.isArray(products) || !products.length) {
      grid.innerHTML = '<div class="empty-state"><div class="empty-icon">✓</div><div class="empty-text">Aucun produit dans cette catégorie</div></div>';
      return;
    }
    grid.innerHTML = products.map(productCard).join('');
  } catch (e) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">⚡</div><div class="empty-text">Erreur API : ${e.message}</div></div>`;
  }
}

/* ══════════════════════════════════════════════
   INIT
══════════════════════════════════════════════ */

window.addEventListener('DOMContentLoaded', () => {
  loadProducts();
});
