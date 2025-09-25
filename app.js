


const API = 'http://localhost:3000/shops';

const map = L.map('map').setView([-1.1025, 37.0140], 15);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const barberIcon = L.icon({
  iconUrl: 'assets/barber.png',
  iconSize: [34, 34],
  iconAnchor: [17, 34],
  popupAnchor: [0, -28]
});
const salonIcon = L.icon({
  iconUrl: 'assets/salon.png',
  iconSize: [34, 34],
  iconAnchor: [17, 34],
  popupAnchor: [0, -28]
});

let allShops = [];
let markers = [];
const listingsEl = document.getElementById('listings');
const favEl = document.getElementById('favorites');
const compareCount = document.getElementById('compare-count');
const searchBox = document.getElementById('searchBox');
const filterType = document.getElementById('filterType');
const filterService = document.getElementById('filterService');
const resetBtn = document.getElementById('resetBtn');

function getFavs() {
  return JSON.parse(localStorage.getItem('kc_favs') || '[]');
}
function saveFavs(arr) {
  localStorage.setItem('kc_favs', JSON.stringify(arr));
  updateFavUI();
}
function toggleFav(id) {
  const favs = getFavs();
  if (favs.includes(id)) {
    saveFavs(favs.filter(x => x !== id));
  } else {
    favs.push(id);
    saveFavs(favs);
  }
}

// Update favorites list in sidebar
function updateFavUI() {
  const favIds = getFavs();
  compareCount.textContent = favIds.length;
  favEl.innerHTML = '';
  if (!favIds.length) { favEl.innerHTML = '<div class="text-muted small">No favorites yet</div>'; return; }

  const selected = allShops.filter(s => favIds.includes(s.id));
  selected.forEach(s => {
    const li = document.createElement('div');
    li.className = 'list-group-item d-flex justify-content-between align-items-start';
    li.innerHTML = `
      <div>
        <div class="fw-semibold">${s.name}</div>
        <div class="b-listing-meta">${s.type} • ${s.priceRange}</div>
      </div>
      <div class="d-flex flex-column gap-1">
        <button class="btn btn-sm btn-outline-primary" onclick="zoomTo(${s.coords.lat},${s.coords.lng})">View</button>
        <button class="btn btn-sm btn-outline-danger" onclick="toggleFav(${s.id})">Remove</button>
      </div>
    `;
    favEl.appendChild(li);
  });
}

function zoomTo(lat, lng) {
  map.setView([lat, lng], 17, { animate: true });
}

function buildServiceOptions(shops) {
  const set = new Set();
  shops.forEach(s => (s.services || []).forEach(x => set.add(x)));
  filterService.innerHTML = `<option value="all">All services</option>`;
  Array.from(set).sort().forEach(sv => {
    const o = document.createElement('option');
    o.value = sv;
    o.textContent = sv;
    filterService.appendChild(o);
  });
}

function shopPopupHTML(s) {
  return `
    <div style="min-width:220px">
      <h6 class="mb-1">${s.name}</h6>
      <div class="text-muted small mb-1">${s.type} • ${s.priceRange}</div>
      <div style="font-size:.92rem"><strong>Services:</strong> ${s.services.join(', ')}</div>
      <div style="margin-top:.4rem"><strong>Rating:</strong> ⭐ ${s.rating} ${s.discount ? '• ' + s.discount : ''}</div>
      <div style="margin-top:.4rem" class="small text-muted">${s.contacts}</div>
      <div class="mt-2 d-flex gap-2">
        <button class="btn btn-sm btn-primary add-compare">Add to favorites</button>
        <button class="btn btn-sm btn-outline-secondary view-zoom">Zoom</button>
      </div>
    </div>
  `;
}

// Render markers and listing cards
function render(shops) {
  markers.forEach(m => map.removeLayer(m));
  markers = [];
  listingsEl.innerHTML = '';

  shops.forEach(s => {
    const icon = s.type === 'barber' ? barberIcon : salonIcon;

    const marker = L.marker([s.coords.lat, s.coords.lng], { icon }).addTo(map);
    marker.bindPopup(shopPopupHTML(s));
    marker.on('popupopen', (e) => {
      const p = e.popup.getElement();
      const addBtn = p.querySelector('.add-compare');
      const zoomBtn = p.querySelector('.view-zoom');
      if (addBtn) addBtn.onclick = () => toggleFav(s.id);
      if (zoomBtn) zoomBtn.onclick = () => { map.setView([s.coords.lat, s.coords.lng], 17); };
    });

    markers.push(marker);

    // listing card
    const card = document.createElement('div');
    card.className = 'list-group-item listing-card';
    card.innerHTML = `
      <div class="d-flex w-100 justify-content-between">
        <h6 class="mb-1">${s.name}</h6>
        <small class="text-muted">⭐ ${s.rating}</small>
      </div>
      <p class="mb-1 b-listing-meta">${s.type} • ${s.priceRange}</p>
      <div class="d-flex gap-2 mt-2">
        <button class="btn btn-sm btn-outline-primary">View</button>
        <button class="btn btn-sm btn-outline-success">Compare</button>
      </div>
    `;
    
    // view button: zoom and open popup
    card.querySelector('.btn-outline-primary').addEventListener('click', () => {
      map.setView([s.coords.lat, s.coords.lng], 17, { animate: true });
      marker.openPopup();
    });
    // compare button
    card.querySelector('.btn-outline-success').addEventListener('click', () => {
      toggleFav(s.id);
    });

    listingsEl.appendChild(card);
  });
}
document.getElementById('logoutBtn')?.addEventListener('click', () => {
  localStorage.removeItem('kc_user'); 
  window.location.href = "signup.html";
});

async function init() {
  try {
    const res = await fetch(API);
    allShops = await res.json();
    render(allShops);
    buildServiceOptions(allShops);
    updateFavUI();

    const params = new URLSearchParams(location.search);
    const qlat = params.get('lat'), qlng = params.get('lng');
    if (qlat && qlng) map.setView([parseFloat(qlat), parseFloat(qlng)], parseInt(params.get('z')||17));
  } catch (err) {
    console.error('Failed to load shops:', err);
    listingsEl.innerHTML = '<div class="alert alert-danger">Failed to load data. Is json-server running?</div>';
  }
}

// Filters & search wiring
searchBox.addEventListener('input', async (e) => {
  const q = e.target.value.trim().toLowerCase();
  applyFilters(q, filterType.value, filterService.value);
});
filterType.addEventListener('change', () => applyFilters(searchBox.value.trim().toLowerCase(), filterType.value, filterService.value));
filterService.addEventListener('change', () => applyFilters(searchBox.value.trim().toLowerCase(), filterType.value, filterService.value));
resetBtn.addEventListener('click', () => {
  searchBox.value = '';
  filterType.value = 'all';
  filterService.value = 'all';
  render(allShops);
});

function applyFilters(q = '', type = 'all', service = 'all') {
  let filtered = allShops.slice();
  if (type !== 'all') filtered = filtered.filter(s => s.type === type);
  if (service !== 'all') filtered = filtered.filter(s => (s.services || []).some(x => x.toLowerCase() === service.toLowerCase()));
  if (q) {
    filtered = filtered.filter(s => s.name.toLowerCase().includes(q) || (s.services || []).some(x => x.toLowerCase().includes(q)));
  }
  render(filtered);
}

// Clear favorites button
document.getElementById('clearFavorites').addEventListener('click', () => {
  if (!confirm('Clear favorites?')) return;
  saveFavs([]);
});

function addToFavorites(shopId) {
  let favs = JSON.parse(localStorage.getItem('kc_favs') || '[]');

  favs = favs.map(String);

  if (!favs.includes(String(shopId))) {
    favs.push(String(shopId));
    localStorage.setItem('kc_favs', JSON.stringify(favs));
  }

  updateFavoritesUI();
}

init();


window.toggleFav = toggleFav;
window.zoomTo = zoomTo;
