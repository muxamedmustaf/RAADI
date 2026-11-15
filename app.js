(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const FALLBACK_CONFIG = {
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    ADMIN_PHONE: '252907941910',
    DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=90'
  };

  function getCfg() {
    return typeof CONFIG !== 'undefined' && CONFIG ? CONFIG : FALLBACK_CONFIG;
  }

  const state = {
    language: 'en',
    listings: [],
    search: '',
    category: '',
    sort: 'newest',
    selectedImages: [],
    loading: false,
    adminActive: false,
    previewBlobUrls: []
  };

  const LANG = {
    en: {
      search: 'Search for phone, car, livestock, store, city...',
      add: 'Add Listing',
      all: 'All',
      electronics: 'Electronics',
      cars: 'Cars',
      livestock: 'Livestock',
      realEstate: 'Real Estate',
      services: 'Services',
      newest: 'Newest First',
      low: 'Price: Low to High',
      high: 'Price: High to Low',
      loading: 'Loading listings...',
      empty: 'No listings have been published yet.',
      noResults: 'No matching listings found.',
      details: 'View Details',
      contact: 'WhatsApp Seller',
      image: 'Item Images (All 4 Angles)',
      selected: 'Selected 4-angle images',
      remove: 'Remove',
      store: 'Store / Gallery Name',
      title: 'Listing Title',
      category: 'Category',
      location: 'City / Region',
      price: 'Price',
      currency: 'Currency',
      negotiable: 'Price is Negotiable',
      phone: 'Phone / WhatsApp',
      description: 'Description & Details',
      pin: 'Secret PIN',
      publish: 'Publish Listing Now',
      publishing: 'Publishing...',
      success: 'Your listing has been submitted successfully.',
      error: 'Something went wrong. Please try again.',
      imageError: 'Unable to upload images. Please try again.',
      imageRequired: 'Please select images for all 4 angles of the item.',
      imageLimit: 'You can select up to 10 images (4 angles recommended).',
      invalidImage: 'Please select valid image files.',
      viewing: 'Viewing Storefront:',
      share: 'Share Store',
      showAll: 'Show All Ads',
      logout: 'Logout',
      footer: 'A fast and direct platform for buying, selling, and secure communication.',
      support: 'Admin Support:',
      negotiableTag: 'Negotiable',
      anglesHint: 'Upload all 4 angles (Front, Right, Back, Left) for 4-side square carton rotation.'
    },
    so: {
      search: 'Raadi telefoon, gaari, xoolo, dukaan ama magaalo...',
      add: 'Ku dar xayeysiis',
      all: 'Dhammaan',
      electronics: 'Elektaroonig',
      cars: 'Gaadiid',
      livestock: 'Xoolo',
      realEstate: 'Guryo iyo dhul',
      services: 'Adeegyo',
      newest: 'Kuwa ugu cusub',
      low: 'Qiimaha: kan ugu hooseeya',
      high: 'Qiimaha: kan ugu sarreeya',
      loading: 'Xayeysiisyada waa la soo gelinayaa...',
      empty: 'Weli xayeysiis lama soo gelin.',
      noResults: 'Wax natiijo ah lama helin.',
      details: 'Faahfaahin',
      contact: 'WhatsApp kala xiriir',
      image: 'Sawirrada badeecadda (4-ta geesood)',
      selected: 'Sawirrada 4-ta geesood ee la doortay',
      remove: 'Ka saar',
      store: 'Magaca dukaanka',
      title: 'Cinwaanka xayeysiiska',
      category: 'Qaybta',
      location: 'Magaalada / Gobolka',
      price: 'Qiimaha',
      currency: 'Lacagta',
      negotiable: 'Qiimaha waa laga heshiin karaa',
      phone: 'Telefoon / WhatsApp',
      description: 'Faahfaahin',
      pin: 'PIN sir ah',
      publish: 'Daabac xayeysiiska',
      publishing: 'Waa la gudbinayaa...',
      success: 'Xayeysiiskaaga si guul leh ayaa loo gudbiyey.',
      error: 'Khalad ayaa dhacay. Fadlan mar kale isku day.',
      imageError: 'Sawirrada lama kaydin. Mar kale isku day.',
      imageRequired: 'Fadlan soo geli sawirrada 4-ta geesood ee alaabta.',
      imageLimit: 'Waxaad dooran kartaa ugu badnaan 10 sawir (4 geesood ayaa lagu talinayaa).',
      invalidImage: 'Fadlan dooro faylal sawir ah oo sax ah.',
      viewing: 'Waxaad daawanaysaa dukaanka:',
      share: 'La wadaag dukaanka',
      showAll: 'Tus dhammaan xayeysiisyada',
      logout: 'Ka bax',
      footer: 'Madasha tooska ah ee wax lagu kala iibsado laguna wada xiriiro.',
      support: 'Taageerada maamulka:',
      negotiableTag: 'Waa laga heshiin karaa',
      anglesHint: 'Soo geli dhammaan 4-ta geesood (Hore, Midig, Dambe, Bidix) si kartoon 4-geesood ah loogu wareejiyo.'
    },
    ar: {
      search: 'ابحث عن هاتف أو سيارة أو مواشٍ أو متجر أو مدينة...',
      add: 'أضف إعلاناً',
      all: 'الكل',
      electronics: 'إلكترونيات',
      cars: 'سيارات',
      livestock: 'مواشي',
      realEstate: 'عقارات وأراضٍ',
      services: 'خدمات',
      newest: 'الأحدث أولاً',
      low: 'السعر: من الأقل إلى الأعلى',
      high: 'السعر: من الأعلى إلى الأقل',
      loading: 'جارٍ تحميل الإعلانات...',
      empty: 'لا توجد إعلانات حتى الآن.',
      noResults: 'لم يتم العثور على نتائج.',
      details: 'عرض التفاصيل',
      contact: 'تواصل عبر واتساب',
      image: 'صور المنتج (جميع الزوايا الأربع)',
      selected: 'صور الزوايا الأربع المختارة',
      remove: 'إزالة',
      store: 'اسم المتجر أو المعرض',
      title: 'عنوان الإعلان',
      category: 'القسم',
      location: 'المدينة / المنطقة',
      price: 'السعر',
      currency: 'العملة',
      negotiable: 'السعر قابل للتفاوض',
      phone: 'الهاتف / واتساب',
      description: 'الوصف والتفاصيل',
      pin: 'الرقم السري',
      publish: 'انشر الإعلان الآن',
      publishing: 'جارٍ النشر...',
      success: 'تم إرسال إعلانك بنجاح.',
      error: 'حدث خطأ. يرجى المحاولة مرة أخرى.',
      imageError: 'تعذر رفع الصور. حاول مرة أخرى.',
      imageRequired: 'يرجى تحميل صور جميع زوايا المنتج الأربع.',
      imageLimit: 'يمكنك اختيار 10 صور كحد أقصى (يُفضل 4 زوايا).',
      invalidImage: 'يرجى اختيار ملفات صور صحيحة.',
      viewing: 'أنت تشاهد متجر:',
      share: 'مشاركة المتجر',
      showAll: 'عرض جميع الإعلانات',
      logout: 'تسجيل الخروج',
      footer: 'منصة مباشرة وسريعة للبيع والشراء والتواصل.',
      support: 'دعم الإدارة:',
      negotiableTag: 'قابل للتفاوض',
      anglesHint: 'يرجى تحميل جميع زوايا الشيء الأربع (الأمام، اليمين، الخلف، اليسار) ليعمل دوران الكرتون المربع رباعي الجوانب.'
    }
  };

  const ANGLE_NAMES = {
    en: ['Front', 'Right', 'Back', 'Left'],
    so: ['Hore', 'Midig', 'Dambe', 'Bidix'],
    ar: ['الأمام', 'اليمين', 'الخلف', 'اليسار']
  };

  const CATEGORY_IDS = {
    'الكل': 'all',
    'إلكترونيات': 'electronics',
    'سيارات': 'cars',
    'مواشي': 'livestock',
    'عقارات': 'realEstate',
    'خدمات': 'services'
  };

  function injectCartonStyles() {
    if (document.getElementById('carton4dStyles')) return;
    const style = document.createElement('style');
    style.id = 'carton4dStyles';
    style.textContent = `
      .carton-4d-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1;
        perspective: 1100px;
        overflow: hidden;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.06);
        touch-action: pan-y;
        user-select: none;
      }
      .carton-4d-cube {
        width: 100%;
        height: 100%;
        position: relative;
        transform-style: preserve-3d;
        transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .carton-4d-face {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
        overflow: hidden;
        border-radius: 12px;
      }
      .carton-4d-face img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .carton-4d-controls {
        position: absolute;
        left: 8px;
        right: 8px;
        bottom: 8px;
        z-index: 6;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        pointer-events: none;
      }
      .carton-4d-btn,
      .carton-4d-dots {
        pointer-events: auto;
      }
      .carton-4d-btn {
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        border: none;
        border-radius: 8px;
        padding: 4px 9px;
        font-size: 0.78rem;
        cursor: pointer;
      }
      .carton-4d-dots {
        display: flex;
        gap: 5px;
        background: rgba(15, 23, 42, 0.65);
        padding: 4px 8px;
        border-radius: 999px;
      }
      .carton-4d-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        border: none;
        padding: 0;
        background: rgba(255, 255, 255, 0.45);
        cursor: pointer;
      }
      .carton-4d-dot.active {
        background: #fff;
        transform: scale(1.25);
      }
      .carton-4d-quarter {
        position: absolute;
        top: 8px;
        left: 8px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        font-size: 0.72rem;
        padding: 3px 8px;
        border-radius: 999px;
        pointer-events: none;
      }
      .angles-prompt-box {
        margin-top: 8px;
        padding: 10px;
        border-radius: 10px;
        border: 1px dashed #2563eb;
        background: rgba(37, 99, 235, 0.06);
        font-size: 0.82rem;
      }
      .angles-prompt-slots {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        margin-top: 6px;
      }
      .angles-prompt-slot {
        border: 1px solid rgba(128, 128, 128, 0.35);
        border-radius: 8px;
        padding: 6px 4px;
        text-align: center;
        font-size: 0.75rem;
        cursor: pointer;
      }
      .angles-prompt-slot.ready {
        border-color: #16a34a;
        background: rgba(22, 163, 74, 0.14);
        font-weight: 700;
      }
    `;
    document.head.appendChild(style);
  }

  function t(key) {
    return LANG[state.language]?.[key] || LANG.en[key] || key;
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function safeUrl(value) {
    try {
      const url = new URL(value, location.origin);
      if (['http:', 'https:', 'blob:', 'data:'].includes(url.protocol)) return url.href;
    } catch (_) {}
    return getCfg().DEFAULT_IMG;
  }

  function categoryLabel(category) {
    const key = CATEGORY_IDS[category];
    return key ? t(key) : escapeHtml(category || '');
  }

  function getImages(item) {
    let images = [];
    if (Array.isArray(item.image_urls)) {
      images = item.image_urls;
    } else if (typeof item.image_urls === 'string') {
      try {
        const parsed = JSON.parse(item.image_urls);
        if (Array.isArray(parsed)) images = parsed;
      } catch (_) {
        images = item.image_urls.split(',').map(x => x.trim());
      }
    }
    if (item.image_url && !images.includes(item.image_url)) {
      images.unshift(item.image_url);
    }
    return [...new Set(images.filter(Boolean))];
  }

  function priceLabel(item) {
    if (item.is_negotiable && !item.price) return t('negotiableTag');
    if (item.price === null || item.price === undefined || item.price === '') {
      return t('negotiableTag');
    }
    const price = Number(item.price);
    if (!Number.isFinite(price)) return escapeHtml(item.price);
    return `${price.toLocaleString()} ${escapeHtml(item.currency || 'USD')}`;
  }

  function whatsappUrl(phone, title) {
    const number = String(phone || getCfg().ADMIN_PHONE || '').replace(/\D/g, '');
    if (!number) return '#';
    const messages = {
      en: `Hello, I am interested in: ${title}`,
      so: `Salaan, waxaan xiisaynayaa: ${title}`,
      ar: `مرحباً، أنا مهتم بهذا الإعلان: ${title}`
    };
    return `https://wa.me/${number}?text=${encodeURIComponent(messages[state.language] || messages.en)}`;
  }

  function buildCarton4DHtml(images, altText, containerId) {
    const list = images.length ? images : [getCfg().DEFAULT_IMG];
    const faces = Array.from({ length: 4 }, (_, idx) => safeUrl(list[idx % list.length]));
    const names = ANGLE_NAMES[state.language] || ANGLE_NAMES.en;

    return `
      <div class="carton-4d-wrap" id="${escapeHtml(containerId)}" data-carton-step="0">
        <span class="carton-4d-quarter" data-carton-label>1/4 • ${escapeHtml(names[0])}</span>
        <div class="carton-4d-cube" data-carton-cube>
          ${faces.map((src, idx) => `
            <div class="carton-4d-face" data-face="${idx}">
              <img class="crisp-4d-img" src="${src}" alt="${escapeHtml(altText)} - ${escapeHtml(names[idx])}" loading="lazy" decoding="async">
            </div>
          `).join('')}
        </div>
        <div class="carton-4d-controls">
          <button type="button" class="carton-4d-btn" data-carton-prev>◀</button>
          <div class="carton-4d-dots">
            ${faces.map((_, idx) => `<button type="button" class="carton-4d-dot ${idx === 0 ? 'active' : ''}" data-carton-dot="${idx}" aria-label="${escapeHtml(names[idx])}"></button>`).join('')}
          </div>
          <button type="button" class="carton-4d-btn" data-carton-next>▶</button>
        </div>
      </div>
    `;
  }

  function bindCarton4D(root = document) {
    $$('.carton-4d-wrap', root).forEach(wrap => {
      if (wrap.dataset.cartonBound === '1') return;
      wrap.dataset.cartonBound = '1';

      const cube = $('[data-carton-cube]', wrap);
      const faces = $$('.carton-4d-face', wrap);
      const label = $('[data-carton-label]', wrap);
      const dots = $$('[data-carton-dot]', wrap);
      const prevBtn = $('[data-carton-prev]', wrap);
      const nextBtn = $('[data-carton-next]', wrap);
      const names = ANGLE_NAMES[state.language] || ANGLE_NAMES.en;

      let step = Number(wrap.dataset.cartonStep || 0);

      function layoutFaces() {
        const width = wrap.clientWidth || 260;
        const half = Math.max(80, Math.round(width / 2));
        faces.forEach((face, idx) => {
          face.style.transform = `rotateY(${idx * 90}deg) translateZ(${half}px)`;
        });
      }

      function applyStep(nextStep) {
        step = nextStep;
        wrap.dataset.cartonStep = String(step);
        if (cube) {
          cube.style.transform = `rotateY(${-step * 90}deg)`;
        }
        const normalized = ((step % 4) + 4) % 4;
        if (label) {
          label.textContent = `${normalized + 1}/4 • ${names[normalized]}`;
        }
        dots.forEach((dot, idx) => {
          dot.classList.toggle('active', idx === normalized);
        });
      }

      layoutFaces();
      applyStep(step);

      prevBtn?.addEventListener('click', ev => {
        ev.stopPropagation();
        layoutFaces();
        applyStep(step - 1);
      });

      nextBtn?.addEventListener('click', ev => {
        ev.stopPropagation();
        layoutFaces();
        applyStep(step + 1);
      });

      dots.forEach((dot, idx) => {
        dot.addEventListener('click', ev => {
          ev.stopPropagation();
          layoutFaces();
          applyStep(idx);
        });
      });

      let startX = null;
      wrap.addEventListener('pointerdown', ev => {
        startX = ev.clientX;
      });
      wrap.addEventListener('pointerup', ev => {
        if (startX === null) return;
        const delta = ev.clientX - startX;
        startX = null;
        if (Math.abs(delta) > 25) {
          ev.stopPropagation();
          layoutFaces();
          applyStep(delta < 0 ? step + 1 : step - 1);
        }
      });
    });
  }

  function translateStaticPage() {
    const html = document.documentElement;
    html.lang = state.language;
    html.dir = state.language === 'ar' ? 'rtl' : 'ltr';

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };
    const setPlaceholder = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.placeholder = value;
    };

    setPlaceholder('searchInput', t('search'));
    setText('btnAddListing', `➕ ${t('add')}`);
    setText('catAll', `🏠 ${t('all')}`);
    setText('catElec', `📱 ${t('electronics')}`);
    setText('catCars', `🚗 ${t('cars')}`);
    setText('catLivestock', `🐑 ${t('livestock')}`);
    setText('catRealEstate', `🏢 ${t('realEstate')}`);
    setText('catServices', `🛠️ ${t('services')}`);
    setText('sortNewest', `🕒 ${t('newest')}`);
    setText('sortPriceAsc', `💰 ${t('low')}`);
    setText('sortPriceDesc', `💎 ${t('high')}`);
    setText('viewingStoreLabel', `🏪 ${t('viewing')}`);
    setText('btnShareStore', `🔗 ${t('share')}`);
    setText('btnBackAll', `✕ ${t('showAll')}`);
    setText('btnLogout', t('logout'));
    setText('modalAddTitle', `➕ ${t('add')}`);
    setText('lblImage', `📸 ${t('image')}`);
    setText('lblStoreName', `🏪 ${t('store')} *`);
    setText('lblTitle', `🏷️ ${t('title')} *`);
    setText('lblCategory', `📂 ${t('category')} *`);
    setText('lblLocation', `📍 ${t('location')} *`);
    setText('lblPrice', `💰 ${t('price')} *`);
    setText('lblCurrency', `💵 ${t('currency')}`);
    setText('lblNegotiable', t('negotiable'));
    setText('lblPhone', `📞 ${t('phone')} *`);
    setText('lblDesc', `📝 ${t('description')} *`);
    setText('lblPin', `🔑 ${t('pin')} *`);
    setText('submitBtn', `🚀 ${t('publish')}`);
    setText('footerDesc', t('footer'));
    setText('footerAdminSupport', `📞 ${t('support')}`);

    const adminWa = $('#adminWhatsAppLink');
    const cfg = getCfg();
    if (adminWa && cfg.ADMIN_PHONE) {
      adminWa.href = `https://wa.me/${String(cfg.ADMIN_PHONE).replace(/\D/g, '')}`;
    }

    const langSelect = $('#langSelect');
    if (langSelect) langSelect.value = state.language;

    renderAnglesGuide();
  }

  window.changeLanguage = function(language) {
    if (!LANG[language]) return;
    state.language = language;
    try { localStorage.setItem('iskaiibi_language', language); } catch (_) {}
    translateStaticPage();
    renderListings();
    renderImagePreviews();
  };

  async function loadAndDisplayListings(searchTerm = '', category = '') {
    const grid = $('#listingsGrid');
    if (!grid) return;

    state.search = searchTerm;
    if (category !== undefined) state.category = category;

    grid.innerHTML = `<div class="loading-message">${t('loading')}</div>`;

    try {
      state.listings = await db.getListings();
      renderListings();
    } catch (error) {
      console.error('Could not load listings:', error);
      grid.innerHTML = `<p class="error-message">${t('error')} (${escapeHtml(error?.message || '')})</p>`;
    }
  }

  function renderListings() {
    const grid = $('#listingsGrid');
    if (!grid) return;

    let items = [...state.listings];
    const query = state.search.trim().toLowerCase();

    if (query) {
      items = items.filter(item => [
        item.title,
        item.description,
        item.location,
        item.store_name,
        item.category
      ].join(' ').toLowerCase().includes(query));
    }

    if (state.category && state.category !== 'الكل') {
      items = items.filter(item => item.category === state.category);
    }

    if (state.sort === 'price_asc') {
      items.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (state.sort === 'price_desc') {
      items.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else {
      items.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>${state.listings.length ? t('noResults') : t('empty')}</p>
          <button class="btn-primary" onclick="openAddModal()">${t('add')}</button>
        </div>`;
      return;
    }

    grid.innerHTML = items.map((item, idx) => {
      const images = getImages(item);
      const title = escapeHtml(item.title || '');
      const id = encodeURIComponent(String(item.id));
      const phone = whatsappUrl(item.phone || item.whatsapp, item.title || '');
      const cartonHtml = buildCarton4DHtml(images, item.title || '', `cardCarton-${idx}-${item.id}`);

      return `
        <article class="card card-3d-wrapper" data-id="${escapeHtml(item.id)}" data-listing-id="${escapeHtml(item.id)}">
          <div class="card-img-wrap" onclick="openListingDetails('${id}')">
            ${cartonHtml}
            <span class="badge-cat">${categoryLabel(item.category)}</span>
            ${images.length > 1 ? `<span class="image-count">📷 ${images.length}</span>` : ''}
          </div>
          <div class="card-body card-3d">
            <h3 class="card-title">${title}</h3>
            <div class="card-meta">
              <span>📍 ${escapeHtml(item.location || '')}</span>
              <span>🏪 ${escapeHtml(item.store_name || '')}</span>
            </div>
            <div class="price-row">
              <strong class="price">${priceLabel(item)}</strong>
            </div>
            <div class="card-actions">
              <button class="btn-secondary" onclick="openListingDetails('${id}')">${t('details')}</button>
              <a class="btn-whatsapp" href="${phone}" target="_blank" rel="noopener noreferrer">${t('contact')}</a>
            </div>
          </div>
        </article>`;
    }).join('');

    bindCarton4D(grid);
  }

  window.openListingDetails = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    let item = state.listings.find(x => String(x.id) === id);

    if (!item && typeof db?.getListingById === 'function') {
      try {
        item = await db.getListingById(id);
      } catch (_) {}
    }
    if (!item) return;

    const modal = $('#detailModal');
    const body = $('#modalBody');
    if (!modal || !body) return;

    try {
      if (window.supabaseClient && typeof window.supabaseClient.rpc === 'function') {
        await window.supabaseClient.rpc('increment_listing_view', { listing_id: id });
      }
    } catch (_) {}

    const images = getImages(item);
    const cartonHtml = buildCarton4DHtml(images, item.title || '', `modalCarton-${item.id}`);

    body.innerHTML = `
      <h2>${escapeHtml(item.title || '')}</h2>
      <div class="modal-4d-stage">
        ${cartonHtml}
      </div>
      <p><strong>${t('price')}:</strong> ${priceLabel(item)}</p>
      <p><strong>${t('location')}:</strong> ${escapeHtml(item.location || '')}</p>
      <p><strong>${t('category')}:</strong> ${categoryLabel(item.category)}</p>
      <p><strong>${t('store')}:</strong> ${escapeHtml(item.store_name || '')}</p>
      <p><strong>${t('description')}:</strong></p>
      <p>${escapeHtml(item.description || '')}</p>
      <div style="margin-top: 16px;">
        <a class="btn-whatsapp btn-block"
           href="${whatsappUrl(item.phone || item.whatsapp, item.title || '')}"
           target="_blank" rel="noopener noreferrer">
          ${t('contact')}
        </a>
      </div>`;

    bindCarton4D(body);
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  };

  window.openListingModal = window.openListingDetails;

  function initSearchAndFilters() {
    const search = $('#searchInput');
    const sort = $('#sortFilter');

    if (search) {
      search.addEventListener('input', event => {
        state.search = event.target.value || '';
        renderListings();
      });
    }

    if (sort) {
      sort.addEventListener('change', event => {
        state.sort = event.target.value || 'newest';
        renderListings();
      });
    }

    const categoryButtons = $$('#categoryPills [data-cat]');
    categoryButtons.forEach(button => {
      button.addEventListener('click', () => {
        state.category = button.dataset.cat === 'الكل' ? '' : button.dataset.cat;
        categoryButtons.forEach(item => item.classList.remove('active'));
        button.classList.add('active');
        renderListings();
      });
    });
  }

  function renderAnglesGuide() {
    const imageInput = $('#imageFile');
    if (!imageInput) return;

    let guide = $('#anglesPromptGuide');
    if (!guide) {
      guide = document.createElement('div');
      guide.id = 'anglesPromptGuide';
      guide.className = 'angles-prompt-box';
      imageInput.insertAdjacentElement('afterend', guide);
    }

    const names = ANGLE_NAMES[state.language] || ANGLE_NAMES.en;
    const count = state.selectedImages.length;

    guide.innerHTML = `
      <div><strong>📦 ${escapeHtml(t('anglesHint'))}</strong> (${count}/4)</div>
      <div class="angles-prompt-slots">
        ${names.map((name, idx) => `
          <div class="angles-prompt-slot ${state.selectedImages[idx] ? 'ready' : ''}" data-slot-idx="${idx}">
            ${idx + 1}. ${escapeHtml(name)} ${state.selectedImages[idx] ? '✓' : ''}
          </div>
        `).join('')}
      </div>
    `;

    $$('[data-slot-idx]', guide).forEach(slot => {
      slot.addEventListener('click', () => {
        imageInput.click();
      });
    });
  }

  function revokePreviewUrls() {
    state.previewBlobUrls.forEach(url => {
      try { URL.revokeObjectURL(url); } catch (_) {}
    });
    state.previewBlobUrls = [];
  }

  function initMultipleImagePicker() {
    const input = $('#imageFile');
    if (!input) return;

    input.multiple = true;
    input.accept = 'image/*';
    renderAnglesGuide();

    input.addEventListener('change', () => {
      const selected = [...(input.files || [])];
      const valid = selected.filter(file => file.type.startsWith('image/'));

      if (valid.length !== selected.length) alert(t('invalidImage'));
      if (valid.length > 10) alert(t('imageLimit'));

      state.selectedImages = valid.slice(0, 10);
      renderAnglesGuide();
      renderImagePreviews();
    });
  }

  function renderImagePreviews() {
    const preview = $('#imagePreview');
    if (!preview) return;

    revokePreviewUrls();

    if (!state.selectedImages.length) {
      preview.innerHTML = '';
      preview.classList.add('hidden');
      return;
    }

    const blobUrls = state.selectedImages.map(file => {
      const url = URL.createObjectURL(file);
      state.previewBlobUrls.push(url);
      return url;
    });

    preview.classList.remove('hidden');
    preview.innerHTML = `
      <p class="preview-heading">${t('selected')} (${state.selectedImages.length})</p>
      ${buildCarton4DHtml(blobUrls, 'Preview', 'uploadCartonPreview')}
      <div class="selected-image-grid" style="margin-top: 10px;">
        ${state.selectedImages.map((file, index) => `
          <div class="selected-image-item">
            <img src="${blobUrls[index]}" alt="Image ${index + 1}">
            <button type="button" class="remove-image-btn" data-remove-image="${index}">
              ✕ ${t('remove')}
            </button>
          </div>`).join('')}
      </div>`;

    bindCarton4D(preview);

    $$('[data-remove-image]', preview).forEach(button => {
      button.addEventListener('click', () => {
        state.selectedImages.splice(Number(button.dataset.removeImage), 1);
        updateImageInput();
        renderAnglesGuide();
        renderImagePreviews();
      });
    });
  }

  function updateImageInput() {
    const input = $('#imageFile');
    if (!input) return;
    try {
      const transfer = new DataTransfer();
      state.selectedImages.forEach(file => transfer.items.add(file));
      input.files = transfer.files;
    } catch (_) {}
  }

  window.handlePublishSubmit = async function(event) {
    event.preventDefault();
    const form = $('#addListingForm');
    const submit = $('#submitBtn');
    if (state.loading) return;

    if (state.selectedImages.length < 4) {
      alert(t('imageRequired'));
      const input = $('#imageFile');
      if (input) input.click();
      return;
    }

    state.loading = true;
    if (submit) {
      submit.disabled = true;
      submit.textContent = t('publishing');
    }

    try {
      const imageUrls = [];
      for (const file of state.selectedImages) {
        const url = await db.uploadImage(file);
        if (url) imageUrls.push(url);
      }
      if (!imageUrls.length) throw new Error('Image upload failed');

      const val = id => {
        const el = document.getElementById(id);
        return el ? el.value.trim() : '';
      };

      const priceValue = val('price');
      const listingData = {
        title: val('title'),
        store_name: val('storeName'),
        category: val('category'),
        location: val('location'),
        price: priceValue === '' ? null : Number(priceValue),
        currency: val('currency') || 'USD',
        is_negotiable: Boolean($('#isNegotiable')?.checked),
        phone: val('phone'),
        description: val('description'),
        pin_code: val('pinCode'),
        image_url: imageUrls[0],
        image_urls: imageUrls
      };

      await db.createListing(listingData);
      alert(t('success'));

      if (form) form.reset();
      state.selectedImages = [];
      renderAnglesGuide();
      renderImagePreviews();
      closeAddModal();

      if (document.body.dataset.page === 'add-listing') {
        location.href = 'index.html';
        return;
      }

      await loadAndDisplayListings(state.search, state.category);
    } catch (error) {
      console.error('Listing submission failed:', error);
      const msg = String(error?.message || '').toLowerCase();
      alert(
        msg.includes('image') || msg.includes('bucket') || msg.includes('storage')
          ? `${t('imageError')} (${error.message})`
          : `${t('error')} (${error?.message || ''})`
      );
    } finally {
      state.loading = false;
      if (submit) {
        submit.disabled = false;
        submit.textContent = `🚀 ${t('publish')}`;
      }
    }
  };

  window.openAddModal = function() {
    const modal = $('#addModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
      renderAnglesGuide();
    } else {
      location.href = 'add-listing.html';
    }
  };

  window.closeAddModal = function() {
    const modal = $('#addModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  window.closeModal = function() {
    const modal = $('#detailModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  window.closeStoreModal = function() {
    const modal = $('#storeModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  function initTheme() {
    const toggle = $('#themeToggle');
    try {
      if (localStorage.getItem('iskaiibi_theme') === 'dark') {
        document.body.classList.add('dark');
      }
    } catch (_) {}

    if (toggle) {
      toggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
      toggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        const dark = document.body.classList.contains('dark');
        toggle.textContent = dark ? '☀️' : '🌙';
        try { localStorage.setItem('iskaiibi_theme', dark ? 'dark' : 'light'); } catch (_) {}
      });
    }
  }

  window.shareCurrentStore = function() {
    const url = location.href;
    if (navigator.share) {
      navigator.share({ title: document.title, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => alert('Link copied')).catch(() => {});
    }
  };

  window.exitStoreFilter = function() {
    state.category = '';
    state.search = '';
    const search = $('#searchInput');
    if (search) search.value = '';
    $$('#categoryPills .pill').forEach(button => {
      button.classList.toggle('active', button.dataset.cat === 'الكل');
    });
    loadAndDisplayListings('', '');
  };

  if (typeof window.logoutAdmin !== 'function') {
    window.logoutAdmin = function() {
      state.adminActive = false;
      const banner = $('#adminBanner');
      if (banner) {
        banner.style.display = 'none';
        banner.classList.add('hidden');
      }
    };
  }

  document.addEventListener('DOMContentLoaded', async () => {
    injectCartonStyles();

    try {
      const saved = localStorage.getItem('iskaiibi_language');
      state.language = LANG[saved] ? saved : 'en';
    } catch (_) {
      state.language = 'en';
    }

    translateStaticPage();
    initTheme();
    initSearchAndFilters();
    initMultipleImagePicker();

    if ($('#listingsGrid')) {
      await loadAndDisplayListings();
    }

    const params = new URLSearchParams(window.location.search);
    const targetId = params.get('id');
    if (targetId) {
      await window.openListingDetails(encodeURIComponent(targetId));
    }
  });
})();
