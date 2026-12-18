import { PLANETS, FLASHES, ARTIFACTS, BODY_ZONES } from './data/catalog.js';
import { currentLang, setLanguage } from './i18n.js';
import { initHeroPlanet } from './three/heroPlanet.js';
import { initSolarSystem } from './three/solarSystem.js';
import { initAvatarStudio } from './three/avatarStudio.js';
import { toggleSfx, playClick, playScan } from './ui/audio.js';

// =====================================================================
// STATE
// =====================================================================
const state = {
  selectedPlanetId: PLANETS[0].id,
  flashFilter: 'all',
  selectedFlashId: FLASHES[0].id,
  selectedZoneId: BODY_ZONES[0].id,
  avatarScale: 1.0,
  galleryFilter: 'all',
  cart: [],
  selectedVariants: Object.fromEntries(ARTIFACTS.map((a) => [a.id, a.variants[0]])),
};

let solarCtrl = null;
let avatarCtrl = null;

// =====================================================================
// TOAST HELPER
// =====================================================================
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('hud-toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 3200);
}

// =====================================================================
// RENDER: PLANET DOCK & BESTIARY CODEX
// =====================================================================
function renderPlanetDock() {
  const dock = document.getElementById('planet-dock');
  if (!dock) return;
  dock.innerHTML = PLANETS.map(
    (p) => `
    <button type="button" class="planet-dock-btn ${p.id === state.selectedPlanetId ? 'active' : ''}" data-planet="${p.id}" role="tab" aria-selected="${p.id === state.selectedPlanetId}">
      <span class="pd-code">
        <span class="pd-dot" style="background:${p.colorHex}; box-shadow:0 0 8px ${p.colorHex};"></span>
        ${p.code}
      </span>
      <span class="pd-name">${p.name}</span>
    </button>
  `
  ).join('');

  dock.querySelectorAll('.planet-dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.getAttribute('data-planet');
      selectPlanet(pid, true);
    });
  });
}

function renderBestiary() {
  const planet = PLANETS.find((p) => p.id === state.selectedPlanetId) || PLANETS[0];
  const header = document.getElementById('bestiary-header');
  const list = document.getElementById('bestiary-list');
  if (!header || !list) return;

  const isFr = currentLang === 'fr';
  header.innerHTML = `
    <div class="planet-badge-row">
      <span class="planet-code">${planet.code} // ${isFr ? planet.biomeFr : planet.biomeEn}</span>
      <span class="planet-threat">${planet.threat}</span>
    </div>
    <h3 style="color:${planet.colorHex}">${planet.name}</h3>
    <p>${isFr ? planet.descFr : planet.descEn}</p>
  `;

  let items = FLASHES.filter((f) => f.planetId === planet.id);
  if (state.flashFilter !== 'all') {
    items = items.filter((f) => f.status === state.flashFilter);
  }

  if (items.length === 0) {
    list.innerHTML = `<p class="mono" style="color:var(--text-muted); font-size:0.8rem;">${
      isFr ? 'Aucun spécimen pour ce filtre sur cette planète.' : 'No specimens match this filter on this planet.'
    }</p>`;
    return;
  }

  list.innerHTML = items
    .map((f) => {
      const isAvail = f.status === 'available';
      return `
      <article class="flash-card">
        <div class="flash-thumb">
          <img src="${f.image}" alt="${f.name}" loading="lazy" />
          <span class="flash-status ${f.status}">${
            isAvail ? (isFr ? 'DISPO' : 'AVAIL') : isFr ? 'ADOPTÉ' : 'ADOPTED'
          }</span>
        </div>
        <div class="flash-info">
          <h4>${f.code} · ${f.name}</h4>
          <div class="flash-meta">
            <span>📏 ${f.sizeCm}</span>
            <span class="accent">${f.price}€</span>
            <span>${isFr ? 'Arrhes' : 'Deposit'} ${f.deposit}€</span>
          </div>
          <p class="flash-desc">${isFr ? f.descFr : f.descEn}</p>
          <div class="flash-actions">
            <button type="button" class="btn-cyber btn-ghost btn-sm" data-try-flash="${f.id}">
              ${isFr ? 'ESSAYER 3D' : 'TRY 3D'}
            </button>
            ${
              isAvail
                ? `<button type="button" class="btn-cyber btn-primary btn-sm" data-book-flash="${f.id}">
                    ${isFr ? 'RÉSERVER' : 'BOOK'}
                  </button>`
                : ''
            }
          </div>
        </div>
      </article>
    `;
    })
    .join('');

  list.querySelectorAll('[data-try-flash]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      const fid = btn.getAttribute('data-try-flash');
      loadFlashOnAvatar(fid);
      document.getElementById('avatar-studio')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  list.querySelectorAll('[data-book-flash]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      openBookingModal(btn.getAttribute('data-book-flash'));
    });
  });
}

function selectPlanet(planetId, focus3D = false) {
  state.selectedPlanetId = planetId;
  playScan();
  renderPlanetDock();
  renderBestiary();
  if (focus3D && solarCtrl) {
    solarCtrl.focusPlanet(planetId);
  }
}

// =====================================================================
// RENDER: AVATAR 3D CONTROLS
// =====================================================================
function renderAvatarFlashGrid() {
  const grid = document.getElementById('avatar-flash-grid');
  if (!grid) return;

  grid.innerHTML = FLASHES.map(
    (f) => `
    <button type="button" class="avatar-flash-btn ${f.id === state.selectedFlashId ? 'active' : ''}" data-avatar-flash="${f.id}">
      <img src="${f.image}" alt="${f.name}" loading="lazy" />
      <span>${f.name}</span>
    </button>
  `
  ).join('');

  grid.querySelectorAll('[data-avatar-flash]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      loadFlashOnAvatar(btn.getAttribute('data-avatar-flash'));
    });
  });
}

function loadFlashOnAvatar(flashId) {
  const flash = FLASHES.find((f) => f.id === flashId);
  if (!flash) return;
  state.selectedFlashId = flash.id;
  renderAvatarFlashGrid();
  avatarCtrl?.setFlashImage(flash.image);
}

function renderAvatarZones() {
  const grid = document.getElementById('avatar-zone-grid');
  const badge = document.getElementById('avatar-active-zone');
  if (!grid) return;
  const isFr = currentLang === 'fr';

  grid.innerHTML = BODY_ZONES.map(
    (z) => `
    <button type="button" class="zone-btn ${z.id === state.selectedZoneId ? 'active' : ''}" data-zone="${z.id}">
      ${isFr ? z.labelFr : z.labelEn}
    </button>
  `
  ).join('');

  const active = BODY_ZONES.find((z) => z.id === state.selectedZoneId) || BODY_ZONES[0];
  if (badge) {
    badge.textContent = `ZONE: ${(isFr ? active.labelFr : active.labelEn).toUpperCase()}`;
  }

  grid.querySelectorAll('[data-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      state.selectedZoneId = btn.getAttribute('data-zone');
      avatarCtrl?.setZone(state.selectedZoneId);
      renderAvatarZones();
    });
  });
}

// =====================================================================
// RENDER: ARTIFACTS SHOP & CART
// =====================================================================
function renderArtifacts() {
  const grid = document.getElementById('artifacts-grid');
  if (!grid) return;
  const isFr = currentLang === 'fr';

  grid.innerHTML = ARTIFACTS.map((art) => {
    const activeVar = state.selectedVariants[art.id];
    return `
    <article class="artifact-card hud-panel">
      <div class="artifact-media">
        <img src="${art.image}" alt="${art.name}" loading="lazy" />
        <span class="artifact-edition">${art.edition}</span>
      </div>
      <div class="artifact-body">
        <div class="artifact-top">
          <h3>${art.name}</h3>
          <span class="artifact-price">${art.price}€</span>
        </div>
        <p class="artifact-desc">${isFr ? art.descFr : art.descEn}</p>
        <div class="variant-row">
          ${art.variants
            .map(
              (v) => `
            <button type="button" class="variant-pill ${v === activeVar ? 'active' : ''}" data-art="${art.id}" data-var="${v}">
              ${v}
            </button>
          `
            )
            .join('')}
        </div>
        <button type="button" class="btn-cyber btn-primary btn-full" data-add-cart="${art.id}">
          ${isFr ? "AJOUTER À L'INVENTAIRE" : 'ADD TO INVENTORY'} — ${art.price}€
        </button>
      </div>
    </article>
  `;
  }).join('');

  grid.querySelectorAll('.variant-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      state.selectedVariants[btn.getAttribute('data-art')] = btn.getAttribute('data-var');
      renderArtifacts();
    });
  });

  grid.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playScan();
      addToCart(btn.getAttribute('data-add-cart'));
    });
  });
}

function addToCart(artifactId) {
  const art = ARTIFACTS.find((a) => a.id === artifactId);
  if (!art) return;
  const variant = state.selectedVariants[artifactId];
  const existing = state.cart.find((item) => item.id === artifactId && item.variant === variant);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ id: art.id, name: art.name, price: art.price, image: art.image, variant, qty: 1 });
  }
  renderCart();
  showToast(currentLang === 'fr' ? `✦ ${art.name} ajouté à l'inventaire` : `✦ ${art.name} added to inventory`);
}

function renderCart() {
  const countEl = document.getElementById('cart-count');
  const container = document.getElementById('cart-items');
  const totalEl = document.getElementById('cart-total');
  const shipEl = document.getElementById('cart-shipping');
  if (!countEl || !container) return;

  const totalQty = state.cart.reduce((s, i) => s + i.qty, 0);
  countEl.textContent = String(totalQty);

  const isFr = currentLang === 'fr';
  if (state.cart.length === 0) {
    container.innerHTML = `<p class="mono" style="color:var(--text-muted); font-size:0.82rem;">${
      isFr ? 'Ton inventaire est vide. Explore la boutique Artifacts !' : 'Your inventory is empty. Explore the Artifacts shop!'
    }</p>`;
    if (shipEl) shipEl.textContent = '0€';
    if (totalEl) totalEl.textContent = '0€';
    return;
  }

  container.innerHTML = state.cart
    .map(
      (item, idx) => `
    <div class="cart-item">
      <img src="${item.image}" alt="${item.name}" />
      <div>
        <strong style="font-family:var(--font-display); font-size:0.9rem;">${item.name}</strong>
        <div class="mono" style="font-size:0.68rem; color:var(--text-dim);">${item.variant}</div>
        <div class="mono accent" style="font-size:0.78rem;">${item.price * item.qty}€</div>
      </div>
      <div class="cart-qty">
        <button type="button" data-cart-dec="${idx}">-</button>
        <span class="mono">${item.qty}</span>
        <button type="button" data-cart-inc="${idx}">+</button>
      </div>
    </div>
  `
    )
    .join('');

  const subtotal = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal >= 120 ? 0 : 6;
  if (shipEl) shipEl.textContent = shipping === 0 ? (isFr ? 'OFFERTE' : 'FREE') : `${shipping}€`;
  if (totalEl) totalEl.textContent = `${subtotal + shipping}€`;

  container.querySelectorAll('[data-cart-dec]').forEach((b) => {
    b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-cart-dec'));
      state.cart[i].qty -= 1;
      if (state.cart[i].qty <= 0) state.cart.splice(i, 1);
      renderCart();
    });
  });

  container.querySelectorAll('[data-cart-inc]').forEach((b) => {
    b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-cart-inc'));
      state.cart[i].qty += 1;
      renderCart();
    });
  });
}

// =====================================================================
// RENDER: GALLERY & LIGHTBOX
// =====================================================================
function renderGallery() {
  const grid = document.getElementById('gallery-grid');
  if (!grid) return;
  const isFr = currentLang === 'fr';

  const allItems = [
    ...FLASHES.map((f) => ({
      title: f.name,
      tag: f.category === 'flora' ? 'FLORA // FLASH' : 'CREATURE // FLASH',
      cat: f.category,
      image: f.image,
      desc: isFr ? f.descFr : f.descEn,
    })),
    ...ARTIFACTS.map((a) => ({
      title: a.name,
      tag: '3D // ARTIFACT',
      cat: 'artifact',
      image: a.image,
      desc: isFr ? a.descFr : a.descEn,
    })),
  ];

  const visible = state.galleryFilter === 'all' ? allItems : allItems.filter((item) => item.cat === state.galleryFilter);

  grid.innerHTML = visible
    .map(
      (item, idx) => `
    <button type="button" class="gallery-card" data-gal-idx="${idx}">
      <img src="${item.image}" alt="${item.title}" loading="lazy" />
      <div class="gallery-caption">
        <span>${item.tag}</span>
        <strong>${item.title}</strong>
      </div>
    </button>
  `
    )
    .join('');

  grid.querySelectorAll('.gallery-card').forEach((card) => {
    card.addEventListener('click', () => {
      playClick();
      const item = visible[Number(card.getAttribute('data-gal-idx'))];
      if (!item) return;
      document.getElementById('lightbox-img').src = item.image;
      document.getElementById('lightbox-tag').textContent = item.tag;
      document.getElementById('lightbox-title').textContent = item.title;
      document.getElementById('lightbox-desc').textContent = item.desc;
      document.getElementById('lightbox-modal').hidden = false;
    });
  });
}

// =====================================================================
// BOOKING MODAL (FLASH RESERVATION & DEPOSIT)
// =====================================================================
function populateBookingSelect(selectedId) {
  const sel = document.getElementById('b-flash-select');
  if (!sel) return;
  sel.innerHTML = FLASHES.filter((f) => f.status === 'available')
    .map((f) => `<option value="${f.id}" ${f.id === selectedId ? 'selected' : ''}>${f.code} — ${f.name} (${f.price}€)</option>`)
    .join('');
  updateBookingPreview(sel.value);
}

function updateBookingPreview(flashId) {
  const f = FLASHES.find((item) => item.id === flashId) || FLASHES[0];
  const preview = document.getElementById('booking-preview');
  const totalEl = document.getElementById('b-total-price');
  const depEl = document.getElementById('b-deposit-price');
  if (!f || !preview) return;

  preview.innerHTML = `
    <img src="${f.image}" alt="${f.name}" />
    <span class="mono accent">${f.code}</span>
    <strong style="font-family:var(--font-display)">${f.name}</strong>
    <span class="mono" style="font-size:0.75rem; color:var(--text-dim)">${f.sizeCm} · ${f.price}€</span>
  `;
  if (totalEl) totalEl.textContent = `${f.price}€`;
  if (depEl) depEl.textContent = `${f.deposit}€`;
}

function openBookingModal(flashId, presetZone = '', presetSize = '') {
  const modal = document.getElementById('booking-modal');
  const success = document.getElementById('booking-success');
  if (!modal) return;
  if (success) success.hidden = true;

  populateBookingSelect(flashId || FLASHES[0].id);
  if (presetZone) document.getElementById('b-zone').value = presetZone;
  if (presetSize) document.getElementById('b-size').value = presetSize;

  modal.hidden = false;
}

// =====================================================================
// BOOTSTRAP APP
// =====================================================================
function boot() {
  // Init 3D Scenes
  initHeroPlanet(document.getElementById('hero-3d-canvas'));

  const tooltip = document.getElementById('planet-tooltip');
  solarCtrl = initSolarSystem(document.getElementById('solar-3d-canvas'), PLANETS, {
    onSelectPlanet: (pid) => selectPlanet(pid, false),
    onHoverPlanet: (planet, x, y) => {
      if (!tooltip) return;
      if (!planet) {
        tooltip.hidden = true;
        return;
      }
      tooltip.hidden = false;
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${y}px`;
      tooltip.textContent = `${planet.code} // ${planet.name} — ${currentLang === 'fr' ? planet.biomeFr : planet.biomeEn}`;
    },
  });

  avatarCtrl = initAvatarStudio(document.getElementById('avatar-3d-canvas'));
  avatarCtrl?.setFlashImage(FLASHES[0].image);

  // Initial Renders
  setLanguage('fr');
  renderPlanetDock();
  renderBestiary();
  renderAvatarFlashGrid();
  renderAvatarZones();
  renderArtifacts();
  renderCart();
  renderGallery();

  // HUD Controls
  document.getElementById('btn-lang')?.addEventListener('click', () => {
    playClick();
    setLanguage(currentLang === 'fr' ? 'en' : 'fr');
    renderBestiary();
    renderAvatarZones();
    renderArtifacts();
    renderCart();
    renderGallery();
  });

  document.getElementById('btn-sfx')?.addEventListener('click', (e) => {
    const on = toggleSfx();
    e.currentTarget.setAttribute('aria-pressed', String(on));
    showToast(on ? 'HUD SFX // ACTIVÉ' : 'HUD SFX // MUTED');
  });

  document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
    document.getElementById('hud-nav')?.classList.toggle('open');
  });

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      playClick();
      document.getElementById('hud-nav')?.classList.remove('open');
    });
  });

  // Solar System Buttons & Filters
  document.getElementById('btn-solar-reset')?.addEventListener('click', () => {
    playClick();
    solarCtrl?.resetView();
  });

  document.querySelectorAll('[data-flash-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      state.flashFilter = btn.getAttribute('data-flash-filter');
      document.querySelectorAll('[data-flash-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderBestiary();
    });
  });

  // Avatar Studio Sliders & Actions
  const bindSlider = (id, labelId, formatter, onVal) => {
    const input = document.getElementById(id);
    const lbl = document.getElementById(labelId);
    input?.addEventListener('input', () => {
      const val = Number(input.value);
      if (lbl) lbl.textContent = formatter(val);
      onVal(val);
    });
  };

  bindSlider('ctrl-scale', 'val-scale', (v) => `${Math.round(v * 12)} cm`, (v) => {
    state.avatarScale = v;
    avatarCtrl?.setTransform({ scale: v });
  });
  bindSlider('ctrl-pos-y', 'val-pos-y', (v) => v.toFixed(2), (v) => avatarCtrl?.setTransform({ posY: v }));
  bindSlider('ctrl-pos-x', 'val-pos-x', (v) => v.toFixed(2), (v) => avatarCtrl?.setTransform({ posX: v }));
  bindSlider('ctrl-rot', 'val-rot', (v) => `${v}°`, (v) => avatarCtrl?.setTransform({ rotDeg: v }));
  bindSlider('ctrl-opacity', 'val-opacity', (v) => `${Math.round(v * 100)}%`, (v) => avatarCtrl?.setTransform({ opacity: v }));

  document.getElementById('avatar-upload-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      avatarCtrl?.setFlashImage(reader.result);
      showToast(currentLang === 'fr' ? '✦ Visuel importé sur le mannequin 3D' : '✦ Custom image loaded on 3D mannequin');
    };
    reader.readAsDataURL(file);
  });

  document.querySelectorAll('[data-mannequin-mat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      document.querySelectorAll('[data-mannequin-mat]').forEach((b) => b.classList.toggle('active', b === btn));
      avatarCtrl?.setMaterial(btn.getAttribute('data-mannequin-mat'));
    });
  });

  document.getElementById('btn-avatar-spin')?.addEventListener('click', (e) => {
    playClick();
    const pressed = e.currentTarget.getAttribute('aria-pressed') === 'true';
    e.currentTarget.setAttribute('aria-pressed', String(!pressed));
    avatarCtrl?.setAutoSpin(!pressed);
  });

  document.getElementById('btn-avatar-reset')?.addEventListener('click', () => {
    playClick();
    document.getElementById('ctrl-scale').value = '1.0';
    document.getElementById('val-scale').textContent = '12 cm';
    document.getElementById('ctrl-pos-y').value = '0';
    document.getElementById('val-pos-y').textContent = '0';
    document.getElementById('ctrl-pos-x').value = '0';
    document.getElementById('val-pos-x').textContent = '0';
    document.getElementById('ctrl-rot').value = '0';
    document.getElementById('val-rot').textContent = '0°';
    avatarCtrl?.resetCamera();
  });

  document.getElementById('btn-book-from-avatar')?.addEventListener('click', () => {
    playClick();
    const z = BODY_ZONES.find((item) => item.id === state.selectedZoneId) || BODY_ZONES[0];
    const zoneLabel = currentLang === 'fr' ? z.labelFr : z.labelEn;
    const cm = `${Math.round(state.avatarScale * 12)} cm`;
    openBookingModal(state.selectedFlashId, zoneLabel, cm);
  });

  // Hero Book CTA & Booking Form
  document.getElementById('btn-hero-book')?.addEventListener('click', () => {
    playClick();
    openBookingModal(FLASHES[0].id);
  });

  document.getElementById('b-flash-select')?.addEventListener('change', (e) => {
    updateBookingPreview(e.target.value);
  });

  document.getElementById('booking-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    playScan();
    const flashId = document.getElementById('b-flash-select').value;
    const flash = FLASHES.find((f) => f.id === flashId);
    const box = document.getElementById('booking-success');
    if (box) {
      box.hidden = false;
      box.textContent =
        currentLang === 'fr'
          ? `✓ SIGNAL REÇU ! En production, ce bouton redirigera vers Stripe Checkout (${flash?.deposit ?? 50}€ d'arrhes) et verrouillera automatiquement "${flash?.name}".`
          : `✓ SIGNAL RECEIVED! In production, this redirects to Stripe Checkout (€${flash?.deposit ?? 50} deposit) and locks "${flash?.name}".`;
    }
  });

  // Cart Drawer
  document.getElementById('btn-open-cart')?.addEventListener('click', () => {
    playClick();
    document.getElementById('cart-drawer').hidden = false;
  });

  document.getElementById('btn-checkout-cart')?.addEventListener('click', () => {
    if (state.cart.length === 0) return;
    playScan();
    const fb = document.getElementById('cart-feedback');
    if (fb) {
      fb.textContent =
        currentLang === 'fr'
          ? '✓ Prototype v1 : prêt à connecter à Stripe Checkout (CB / Apple Pay) pour la micro-entreprise.'
          : '✓ Prototype v1: ready to connect to Stripe Checkout (Card / Apple Pay).';
    }
  });

  // Gallery Filter
  document.querySelectorAll('[data-gal-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playClick();
      state.galleryFilter = btn.getAttribute('data-gal-filter');
      document.querySelectorAll('[data-gal-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderGallery();
    });
  });

  // Contact Form
  document.getElementById('contact-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    playScan();
    const fb = document.getElementById('contact-feedback');
    if (fb) {
      fb.textContent =
        currentLang === 'fr'
          ? '✓ TRANSMISSION ENVOYÉE ! Chloé (@eyebot.tattoo) te répondra très vite.'
          : '✓ TRANSMISSION SENT! Chloé (@eyebot.tattoo) will get back to you soon.';
    }
    e.target.reset();
  });

  // Modal & Drawer Closing
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-close-modal');
      document.getElementById(id).hidden = true;
    });
  });

  ['booking-modal', 'cart-drawer', 'lightbox-modal'].forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('click', (e) => {
      if (e.target === el) el.hidden = true;
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      ['booking-modal', 'cart-drawer', 'lightbox-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.hidden = true;
      });
    }
  });

  // Active nav highlight on scroll
  const sections = [...document.querySelectorAll('main section[id]')];
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          document.querySelectorAll('.nav-link').forEach((a) => {
            a.classList.toggle('active', a.getAttribute('data-section') === id);
          });
        }
      });
    },
    { rootMargin: '-35% 0px -55% 0px' }
  );
  sections.forEach((s) => observer.observe(s));
}

boot();
