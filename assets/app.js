(() => {
  'use strict';

  const setHidden = (el, hidden) => {
    if (!el) return;
    if (hidden) el.setAttribute('hidden', '');
    else el.removeAttribute('hidden');
  };

  const formatPrice = (value) => {
    if (typeof value !== 'number' || Number.isNaN(value)) return '';
    return value.toLocaleString('ru-RU') + ' ₽';
  };

  const pluralItems = (n) => {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'товар';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'товара';
    return 'товаров';
  };

  const escapeHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const dataNode = document.getElementById('store-data');
  const STORE = dataNode ? JSON.parse(dataNode.textContent || '{}') : {};
  const SLUG = STORE.slug || 'demo';
  const PRODUCTS = Array.isArray(STORE.products) ? STORE.products : [];
  const CATEGORIES = Array.isArray(STORE.categories) ? STORE.categories : [];
  const IS_SHOP = document.body.dataset.concept === 'shop';

  const readJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJson = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage errors
    }
  };

  const CART_KEY = `demo_cart_${SLUG}`;
  const USER_KEY = `demo_user_${SLUG}`;

  let cart = readJson(CART_KEY, []);
  let userName = readJson(USER_KEY, '');
  let currentView = 'home';
  let currentProductId = PRODUCTS[0] ? PRODUCTS[0].id : null;

  // Mobile menu toggle
  const menuBtn = document.querySelector('[data-menu-toggle]');
  const mobileNav = document.querySelector('[data-mobile-nav]');
  if (menuBtn && mobileNav) {
    const openIcon = menuBtn.querySelector('[data-menu-icon-open]');
    const closeIcon = menuBtn.querySelector('[data-menu-icon-close]');
    const setMenuOpen = (isOpen) => {
      setHidden(mobileNav, !isOpen);
      menuBtn.setAttribute('aria-expanded', String(isOpen));
      setHidden(openIcon, isOpen);
      setHidden(closeIcon, !isOpen);
    };
    menuBtn.addEventListener('click', () => {
      setMenuOpen(mobileNav.hasAttribute('hidden'));
    });
    mobileNav.addEventListener('click', (e) => {
      if (e.target.closest('[data-nav], a, button')) setMenuOpen(false);
    });
  }

  // Favorite hearts
  document.addEventListener('click', (e) => {
    const favBtn = e.target.closest('[data-fav-toggle]');
    if (favBtn) {
      favBtn.classList.toggle('is-fav');
    }
  });

  // Lead & Contact forms (demo confirmation without backend)
  const leadForm = document.querySelector('[data-lead-form]');
  const leadSuccess = document.querySelector('[data-lead-success]');
  if (leadForm && leadSuccess) {
    leadForm.addEventListener('submit', (e) => {
      e.preventDefault();
      setHidden(leadForm, true);
      setHidden(leadSuccess, false);
    });
  }

  const contactForm = document.querySelector('[data-contact-form]');
  const contactSuccess = document.querySelector('[data-contact-success]');
  if (contactForm && contactSuccess) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      setHidden(contactForm, true);
      setHidden(contactSuccess, false);
    });
  }

  // Installment calculator (if present)
  const calc = document.querySelector('[data-installment-calc]');
  if (calc) {
    const orderTotal = Number(calc.dataset.orderTotal || 0);
    const monthlyEl = calc.querySelector('[data-installment-monthly]');
    const monthTabs = Array.from(calc.querySelectorAll('[data-months]'));
    monthTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const months = Number(tab.dataset.months || 12);
        monthTabs.forEach((t) => t.classList.toggle('is-active', t === tab));
        if (monthlyEl && orderTotal > 0) {
          monthlyEl.textContent = formatPrice(Math.round(orderTotal / months));
        }
      });
    });
  }

  if (!IS_SHOP) return;

  // =========================================================================
  // Concept B (Shop) — Client-side Tab/Hash Navigation, Catalog, Cart, Auth
  // =========================================================================
  const views = Array.from(document.querySelectorAll('[data-view]'));
  const navTriggers = Array.from(document.querySelectorAll('[data-nav]'));

  const syncCartAndUserUI = () => {
    document.querySelectorAll('[data-cart-count]').forEach((badge) => {
      badge.textContent = String(cart.length);
      setHidden(badge, cart.length === 0);
    });

    document.querySelectorAll('[data-add-to-cart]').forEach((btn) => {
      const id = btn.getAttribute('data-add-to-cart');
      const inCart = cart.includes(id);
      btn.textContent = inCart ? 'В корзине' : 'В корзину';
      btn.classList.toggle('btn--moss', inCart);
      btn.classList.toggle('btn--ink', !inCart);
    });

    const prodAddBtn = document.querySelector('[data-product-add]');
    if (prodAddBtn && currentProductId) {
      const inCart = cart.includes(currentProductId);
      prodAddBtn.classList.toggle('btn--moss', inCart);
      prodAddBtn.classList.toggle('btn--clay', !inCart);
      setHidden(document.querySelector('[data-product-add-check]'), !inCart);
      const txt = document.querySelector('[data-product-add-text]');
      if (txt) txt.textContent = inCart ? 'Добавлено в корзину' : 'Добавить в корзину';
    }

    document.querySelectorAll('[data-auth-icon]').forEach((el) => setHidden(el, Boolean(userName)));
    document.querySelectorAll('[data-auth-avatar]').forEach((el) => {
      setHidden(el, !userName);
      if (userName) el.textContent = userName[0].toUpperCase();
    });
    document.querySelectorAll('[data-auth-label]').forEach((el) => {
      el.textContent = userName || 'Войти';
    });
    document.querySelectorAll('[data-guest-only]').forEach((el) => setHidden(el, Boolean(userName)));

    renderCartView();
  };

  const addToCart = (id) => {
    if (!id) return;
    if (!cart.includes(id)) {
      cart = [...cart, id];
      writeJson(CART_KEY, cart);
    }
    syncCartAndUserUI();
  };

  const removeFromCart = (id) => {
    cart = cart.filter((x) => x !== id);
    writeJson(CART_KEY, cart);
    syncCartAndUserUI();
  };

  // Catalog state
  const catalogState = {
    category: 'all',
    stock: false,
    sale: false,
    sort: 'popular',
    query: '',
  };

  const catalogGrid = document.querySelector('[data-catalog-grid]');
  const catalogCards = Array.from(catalogGrid ? catalogGrid.querySelectorAll('[data-product-card]') : []);
  const catalogOriginalOrder = new Map(catalogCards.map((c, idx) => [c, idx]));

  const applyCatalog = () => {
    const catBtns = Array.from(document.querySelectorAll('[data-category-filter]'));
    const chipBtns = Array.from(document.querySelectorAll('[data-filter-chip]'));
    const countEl = document.querySelector('[data-catalog-count]');
    const emptyEl = document.querySelector('[data-catalog-empty]');
    const crumbEl = document.querySelector('[data-catalog-crumb]');
    const titleEl = document.querySelector('[data-catalog-title]');
    const leadEl = document.querySelector('[data-catalog-lead]');

    catBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.categoryFilter === catalogState.category);
    });
    chipBtns.forEach((btn) => {
      btn.classList.toggle('is-active', Boolean(catalogState[btn.dataset.filterChip]));
    });

    const catObj = CATEGORIES.find((c) => c.id === catalogState.category);
    if (crumbEl) crumbEl.textContent = catObj ? catObj.name : 'Каталог';
    if (titleEl) titleEl.textContent = catObj ? catObj.name : 'Каталог';
    if (leadEl) {
      leadEl.textContent = catObj
        ? (STORE.name ? `Раздел «${catObj.name}» — ${STORE.name}` : `Раздел «${catObj.name}»`)
        : (STORE.hero && STORE.hero.description) || (STORE.name ? `Ассортимент ${STORE.name}` : 'Каталог мебели');
    }

    const visible = [];
    catalogCards.forEach((card) => {
      const matchCat = catalogState.category === 'all' || card.dataset.cat === catalogState.category;
      const matchStock = !catalogState.stock || card.dataset.stock === 'true';
      const matchSale = !catalogState.sale || card.dataset.sale === 'true';
      const matchQuery = !catalogState.query || card.textContent.toLowerCase().includes(catalogState.query);
      const show = matchCat && matchStock && matchSale && matchQuery;
      setHidden(card, !show);
      if (show) visible.push(card);
    });

    visible.sort((a, b) => {
      const pa = Number(a.dataset.price || 0);
      const pb = Number(b.dataset.price || 0);
      if (catalogState.sort === 'cheap') return (pa || 9e12) - (pb || 9e12);
      if (catalogState.sort === 'expensive') return pb - pa;
      return catalogOriginalOrder.get(a) - catalogOriginalOrder.get(b);
    });

    if (catalogGrid) {
      visible.forEach((card) => catalogGrid.appendChild(card));
    }
    if (countEl) countEl.textContent = `${visible.length} ${pluralItems(visible.length)}`;
    if (emptyEl) setHidden(emptyEl, visible.length > 0);
  };

  // Product detail rendering
  const renderProductView = (productId) => {
    const product = PRODUCTS.find((p) => p.id === productId) || PRODUCTS[0];
    if (!product) return;
    currentProductId = product.id;

    const cat = CATEGORIES.find((c) => c.id === product.category);
    const setText = (sel, val) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = val;
    };

    const catLink = document.querySelector('[data-product-cat-link]');
    if (catLink) {
      catLink.textContent = cat ? cat.name : 'Каталог';
      catLink.dataset.openCategory = cat ? cat.id : 'all';
    }
    setText('[data-product-crumb]', product.name);
    setText('[data-product-name]', product.name);

    const metaParts = [product.material, product.size].filter(Boolean);
    const metaEl = document.querySelector('[data-product-meta]');
    if (metaEl) {
      metaEl.textContent = metaParts.join(' · ');
      setHidden(metaEl, metaParts.length === 0);
    }

    const tagEl = document.querySelector('[data-product-tag]');
    if (tagEl) {
      tagEl.textContent = product.tag || '';
      setHidden(tagEl, !product.tag);
    }

    const priceWrap = document.querySelector('[data-product-prices]');
    const priceEl = document.querySelector('[data-product-price]');
    const oldPriceEl = document.querySelector('[data-product-old-price]');
    if (priceWrap && priceEl) {
      const hasPrice = typeof product.price === 'number' && product.price > 0;
      setHidden(priceWrap, !hasPrice);
      if (hasPrice) priceEl.textContent = formatPrice(product.price);
      if (oldPriceEl) {
        const hasOld = typeof product.oldPrice === 'number' && product.oldPrice > 0;
        setHidden(oldPriceEl, !hasOld);
        if (hasOld) oldPriceEl.textContent = formatPrice(product.oldPrice);
      }
    }

    const galleryMain = document.querySelector('[data-gallery-main]');
    const thumbWrap = document.querySelector('[data-gallery-thumbs]');
    const gallery = [product.image, STORE.heroImage, STORE.showroomImage].filter(Boolean);
    const uniqueGallery = Array.from(new Set(gallery));

    if (galleryMain && uniqueGallery[0]) {
      galleryMain.src = uniqueGallery[0];
      galleryMain.alt = product.name;
    }
    if (thumbWrap) {
      thumbWrap.innerHTML = uniqueGallery
        .map(
          (src, idx) => `
          <button type="button" class="product-gallery__thumb${idx === 0 ? ' is-active' : ''}" data-gallery-pick="${escapeHtml(src)}" aria-label="Фото ${idx + 1}">
            <img src="${escapeHtml(src)}" alt="" />
          </button>`
        )
        .join('');
    }

    const specsWrap = document.querySelector('[data-product-specs-section]');
    const specsList = document.querySelector('[data-product-specs-list]');
    const specs = [];
    if (product.size) specs.push({ label: 'Размеры', value: product.size });
    if (product.material) specs.push({ label: 'Материалы', value: product.material });
    if (Array.isArray(product.specs)) {
      product.specs.forEach((s) => {
        if (s && s.label && s.value) specs.push(s);
      });
    }
    if (specsWrap && specsList) {
      setHidden(specsWrap, specs.length === 0);
      specsList.innerHTML = specs
        .map(
          (s) => `
          <div class="specs-list__row">
            <dt>${escapeHtml(s.label)}</dt>
            <dd>${escapeHtml(s.value)}</dd>
          </div>`
        )
        .join('');
    }

    const similarWrap = document.querySelector('[data-product-similar-section]');
    const similarGrid = document.querySelector('[data-similar-grid]');
    const similar = PRODUCTS.filter((p) => p.id !== product.id).slice(0, 4);
    if (similarWrap && similarGrid) {
      setHidden(similarWrap, similar.length === 0);
      similarGrid.innerHTML = similar
        .map((p) => {
          const priceHtml =
            typeof p.price === 'number' && p.price > 0
              ? `<span class="product-card__price">${formatPrice(p.price)}</span>${
                  typeof p.oldPrice === 'number' && p.oldPrice > 0
                    ? `<span class="product-card__old-price">${formatPrice(p.oldPrice)}</span>`
                    : ''
                }`
              : '';
          return `
            <article class="product-card">
              <div class="product-card__media">
                <button type="button" class="product-card__open" data-open-product="${escapeHtml(p.id)}">
                  <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="product-card__img" />
                </button>
                ${p.tag ? `<span class="product-card__tag">${escapeHtml(p.tag)}</span>` : ''}
              </div>
              <button type="button" class="product-card__info" data-open-product="${escapeHtml(p.id)}">
                <h3 class="product-card__title">${escapeHtml(p.name)}</h3>
                ${p.material ? `<p class="product-card__material">${escapeHtml(p.material)}</p>` : ''}
              </button>
              ${priceHtml ? `<div class="product-card__footer"><div class="product-card__prices">${priceHtml}</div></div>` : ''}
            </article>`;
        })
        .join('');
    }

    syncCartAndUserUI();
  };

  // Cart & Demo Checkout rendering
  const renderCartView = () => {
    const emptyEl = document.querySelector('[data-cart-empty]');
    const filledEl = document.querySelector('[data-cart-filled]');
    const listEl = document.querySelector('[data-cart-list]');
    const summaryCountEl = document.querySelector('[data-cart-summary-count]');
    const summaryTotalRow = document.querySelector('[data-cart-summary-total-row]');
    const summaryTotalEl = document.querySelector('[data-cart-summary-total]');
    const checkoutForm = document.querySelector('[data-checkout-form]');
    const checkoutSuccess = document.querySelector('[data-checkout-success]');

    if (!emptyEl || !filledEl || !listEl) return;

    const items = cart.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
    setHidden(emptyEl, items.length > 0);
    setHidden(filledEl, items.length === 0);

    if (items.length === 0) {
      if (checkoutForm) setHidden(checkoutForm, false);
      if (checkoutSuccess) setHidden(checkoutSuccess, true);
      return;
    }

    listEl.innerHTML = items
      .map(
        (p) => `
        <li class="cart-item">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="cart-item__img" />
          <div class="cart-item__body">
            <button type="button" class="cart-item__title" data-open-product="${escapeHtml(p.id)}">${escapeHtml(p.name)}</button>
            ${p.material ? `<p class="cart-item__meta">${escapeHtml(p.material)}</p>` : ''}
            ${typeof p.price === 'number' && p.price > 0 ? `<p class="cart-item__price">${formatPrice(p.price)}</p>` : ''}
          </div>
          <button type="button" class="cart-item__remove" data-remove-cart="${escapeHtml(p.id)}" aria-label="Удалить из корзины">Удалить</button>
        </li>`
      )
      .join('');

    if (summaryCountEl) summaryCountEl.textContent = `${items.length} ${pluralItems(items.length)}`;
    const pricedItems = items.filter((p) => typeof p.price === 'number' && p.price > 0);
    const sum = pricedItems.reduce((acc, p) => acc + p.price, 0);
    if (summaryTotalRow && summaryTotalEl) {
      setHidden(summaryTotalRow, pricedItems.length === 0);
      if (pricedItems.length > 0) summaryTotalEl.textContent = formatPrice(sum);
    }
  };

  // Auth / Profile view
  let authMode = userName ? 'signedIn' : 'login';
  const renderAuthView = () => {
    const authPanel = document.querySelector('[data-auth-panel]');
    const accountView = document.querySelector('[data-account-view]');
    const heading = document.querySelector('[data-auth-heading]');
    const subtitle = document.querySelector('[data-auth-subtitle]');
    const submitBtn = document.querySelector('[data-auth-submit]');
    const tabs = Array.from(document.querySelectorAll('[data-auth-tab]'));
    const regOnly = Array.from(document.querySelectorAll('[data-register-only]'));
    const loginOnly = Array.from(document.querySelectorAll('[data-login-only]'));
    const accName = document.querySelector('[data-account-name]');

    const signedIn = authMode === 'signedIn' || Boolean(userName);
    const isReg = authMode === 'register';

    if (authPanel) setHidden(authPanel, signedIn);
    if (accountView) setHidden(accountView, !signedIn);
    if (accName) accName.textContent = userName || 'Покупатель';

    tabs.forEach((tab) => {
      const active = tab.dataset.authTab === authMode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    regOnly.forEach((el) => setHidden(el, !isReg));
    loginOnly.forEach((el) => setHidden(el, isReg));

    if (heading) heading.textContent = isReg ? 'Регистрация' : 'Вход';
    if (subtitle) {
      subtitle.textContent = isReg
        ? 'Демо-профиль покупателя (без отправки данных на сервер).'
        : 'Демо-вход для просмотра профиля и сохранённой корзины.';
    }
    if (submitBtn) submitBtn.textContent = isReg ? 'Создать демо-профиль' : 'Войти';
  };

  // Router
  const validViews = new Set(views.map((v) => v.dataset.view));

  const navigate = (viewName, opts = {}) => {
    const target = validViews.has(viewName) ? viewName : 'home';
    currentView = target;

    views.forEach((v) => {
      setHidden(v, v.dataset.view !== target);
    });

    navTriggers.forEach((el) => {
      const key = el.dataset.nav;
      const active = key === target || (key === 'catalog' && target === 'product');
      if (el.classList.contains('utility-nav__link') || el.classList.contains('header-catalog-btn') || el.classList.contains('header-auth-btn')) {
        el.classList.toggle('is-active', active);
      }
    });

    if (target === 'catalog') applyCatalog();
    if (target === 'product') renderProductView(opts.productId || currentProductId);
    if (target === 'cart') renderCartView();
    if (target === 'auth') renderAuthView();

    if (!opts.fromHash) {
      const nextHash = target === 'product' && currentProductId ? `#product/${currentProductId}` : `#${target}`;
      if (window.location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
      }
    }
    window.scrollTo({ top: 0 });
  };

  const routeFromHash = () => {
    const raw = (window.location.hash || '#home').replace(/^#/, '');
    if (raw.startsWith('product/')) {
      navigate('product', { productId: raw.slice('product/'.length), fromHash: true });
      return;
    }
    if (raw.startsWith('category/')) {
      catalogState.category = raw.slice('category/'.length) || 'all';
      navigate('catalog', { fromHash: true });
      return;
    }
    navigate(raw || 'home', { fromHash: true });
  };

  // Global delegated clicks for SPA shop
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      e.preventDefault();
      if (navBtn.dataset.openCategory) {
        catalogState.category = navBtn.dataset.openCategory;
      }
      if (navBtn.dataset.authInitial === 'register' && !userName) {
        authMode = 'register';
      }
      navigate(navBtn.dataset.nav);
      return;
    }

    const catOpen = e.target.closest('[data-open-category]');
    if (catOpen) {
      e.preventDefault();
      catalogState.category = catOpen.dataset.openCategory || 'all';
      navigate('catalog');
      return;
    }

    const prodOpen = e.target.closest('[data-open-product]');
    if (prodOpen) {
      e.preventDefault();
      navigate('product', { productId: prodOpen.dataset.openProduct });
      return;
    }

    const catFilter = e.target.closest('[data-category-filter]');
    if (catFilter) {
      catalogState.category = catFilter.dataset.categoryFilter || 'all';
      applyCatalog();
      return;
    }

    const chipFilter = e.target.closest('[data-filter-chip]');
    if (chipFilter) {
      const key = chipFilter.dataset.filterChip;
      catalogState[key] = !catalogState[key];
      applyCatalog();
      return;
    }

    const resetBtn = e.target.closest('[data-catalog-reset]');
    if (resetBtn) {
      catalogState.category = 'all';
      catalogState.stock = false;
      catalogState.sale = false;
      catalogState.query = '';
      const searchInput = document.querySelector('[data-header-search-input]');
      if (searchInput) searchInput.value = '';
      applyCatalog();
      return;
    }

    const addBtn = e.target.closest('[data-add-to-cart]');
    if (addBtn) {
      addToCart(addBtn.getAttribute('data-add-to-cart'));
      return;
    }

    const prodAddBtn = e.target.closest('[data-product-add]');
    if (prodAddBtn && currentProductId) {
      addToCart(currentProductId);
      return;
    }

    const removeCartBtn = e.target.closest('[data-remove-cart]');
    if (removeCartBtn) {
      removeFromCart(removeCartBtn.getAttribute('data-remove-cart'));
      return;
    }

    const galleryPick = e.target.closest('[data-gallery-pick]');
    if (galleryPick) {
      const mainImg = document.querySelector('[data-gallery-main]');
      if (mainImg) mainImg.src = galleryPick.dataset.galleryPick;
      document.querySelectorAll('[data-gallery-pick]').forEach((b) => {
        b.classList.toggle('is-active', b === galleryPick);
      });
      return;
    }

    const authTab = e.target.closest('[data-auth-tab]');
    if (authTab) {
      authMode = authTab.dataset.authTab;
      renderAuthView();
      return;
    }

    const signOutBtn = e.target.closest('[data-sign-out]');
    if (signOutBtn) {
      userName = '';
      writeJson(USER_KEY, '');
      authMode = 'login';
      syncCartAndUserUI();
      renderAuthView();
    }
  });

  // Sort & Search inputs
  const sortEl = document.querySelector('[data-catalog-sort]');
  if (sortEl) {
    sortEl.addEventListener('change', () => {
      catalogState.sort = sortEl.value;
      applyCatalog();
    });
  }

  const searchForm = document.querySelector('[data-header-search-form]');
  const searchInput = document.querySelector('[data-header-search-input]');
  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      catalogState.query = searchInput.value.trim().toLowerCase();
      navigate('catalog');
    });
    searchInput.addEventListener('input', () => {
      catalogState.query = searchInput.value.trim().toLowerCase();
      if (currentView === 'catalog') applyCatalog();
    });
  }

  // Auth form submit
  const authForm = document.querySelector('[data-auth-form]');
  if (authForm) {
    authForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameField = authForm.querySelector('[data-auth-name-input]');
      const val = nameField && nameField.value.trim() ? nameField.value.trim() : 'Покупатель';
      userName = val;
      writeJson(USER_KEY, userName);
      authMode = 'signedIn';
      syncCartAndUserUI();
      renderAuthView();
    });
  }

  // Password eye toggle
  const passToggle = document.querySelector('[data-password-toggle]');
  const passInput = document.querySelector('[data-password-input]');
  if (passToggle && passInput) {
    passToggle.addEventListener('click', () => {
      const showing = passInput.type === 'text';
      passInput.type = showing ? 'password' : 'text';
      setHidden(document.querySelector('[data-eye-show]'), !showing);
      setHidden(document.querySelector('[data-eye-hide]'), showing);
    });
  }

  // Demo checkout submit
  const checkoutForm = document.querySelector('[data-checkout-form]');
  const checkoutSuccess = document.querySelector('[data-checkout-success]');
  if (checkoutForm && checkoutSuccess) {
    checkoutForm.addEventListener('submit', (e) => {
      e.preventDefault();
      setHidden(checkoutForm, true);
      setHidden(checkoutSuccess, false);
    });
  }

  window.addEventListener('hashchange', routeFromHash);
  syncCartAndUserUI();
  routeFromHash();
})();
