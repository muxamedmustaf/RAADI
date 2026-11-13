
/* =========================================================
   ISKA IIBI ONLINE
   FILE 1: app.js
   Existing Supabase connection is preserved.
   ========================================================= */

(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const state = {
    language: 'en',
    listings: [],
    search: '',
    category: '',
    sort: 'newest',
    selectedImages: [],
    loading: false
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
      image: 'Item Images',
      chooseImages: 'Choose images',
      selected: 'Selected images',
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
      imageRequired: 'Please select at least one image.',
      imageLimit: 'You can select up to 10 images.',
      invalidImage: 'Please select valid image files.',
      viewing: 'Viewing Storefront:',
      share: 'Share Store',
      showAll: 'Show All Ads',
      admin: 'Admin Mode Active',
      logout: 'Logout',
      footer: 'A fast and direct platform for buying, selling, and secure communication.',
      support: 'Admin Support:',
      negotiableTag: 'Negotiable',
      close: 'Close'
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
      image: 'Sawirrada badeecadda',
      chooseImages: 'Dooro sawirrada',
      selected: 'Sawirrada la doortay',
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
      imageRequired: 'Fadlan dooro ugu yaraan hal sawir.',
      imageLimit: 'Waxaad dooran kartaa ugu badnaan 10 sawir.',
      invalidImage: 'Fadlan dooro faylal sawir ah oo sax ah.',
      viewing: 'Waxaad daawanaysaa dukaanka:',
      share: 'La wadaag dukaanka',
      showAll: 'Tus dhammaan xayeysiisyada',
      admin: 'Maamulka ayaa shaqaynaya',
      logout: 'Ka bax',
      footer: 'Madasha tooska ah ee wax lagu kala iibsado laguna wada xiriiro.',
      support: 'Taageerada maamulka:',
      negotiableTag: 'Waa laga heshiin karaa',
      close: 'Xir'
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
      image: 'صور المنتج',
      chooseImages: 'اختر الصور',
      selected: 'الصور المختارة',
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
      imageRequired: 'يرجى اختيار صورة واحدة على الأقل.',
      imageLimit: 'يمكنك اختيار 10 صور كحد أقصى.',
      invalidImage: 'يرجى اختيار ملفات صور صحيحة.',
      viewing: 'أنت تشاهد متجر:',
      share: 'مشاركة المتجر',
      showAll: 'عرض جميع الإعلانات',
      admin: 'وضع الإدارة نشط',
      logout: 'تسجيل الخروج',
      footer: 'منصة مباشرة وسريعة للبيع والشراء والتواصل.',
      support: 'دعم الإدارة:',
      negotiableTag: 'قابل للتفاوض',
      close: 'إغلاق'
    }
  };

  const CATEGORY_IDS = {
    'الكل': 'all',
    'إلكترونيات': 'electronics',
    'سيارات': 'cars',
    'مواشي': 'livestock',
    'عقارات': 'realEstate',
    'خدمات': 'services'
  };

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
      if (['http:', 'https:'].includes(url.protocol)) return url.href;
    } catch (_) {}
    return CONFIG.DEFAULT_IMG;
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
    const number = String(phone || CONFIG.ADMIN_PHONE || '').replace(/\D/g, '');
    if (!number) return '#';

    const messages = {
      en: `Hello, I am interested in: ${title}`,
      so: `Salaan, waxaan xiisaynayaa: ${title}`,
      ar: `مرحباً، أنا مهتم بهذا الإعلان: ${title}`
    };

    return `https://wa.me/${number}?text=${encodeURIComponent(messages[state.language])}`;
  }

  // ---------------------------------------------------------
  // LANGUAGE
  // ---------------------------------------------------------

  function translateStaticPage() {
    const html = document.documentElement;
    html.lang = state.language;
    html.dir = state.language === 'ar' ? 'rtl' : 'ltr';

    const setText = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    };

    const setPlaceholder = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.placeholder = value;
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

    setPlaceholder('storeName', t('store'));
    setPlaceholder('title', t('title'));
    setPlaceholder('location', t('location'));
    setPlaceholder('description', t('description'));

    const categorySelect = $('#category');
    if (categorySelect) {
      [...categorySelect.options].forEach(option => {
        const key = CATEGORY_IDS[option.value];
        if (key) {
          const icons = {
            electronics: '📱',
            cars: '🚗',
            livestock: '🐑',
            realEstate: '🏢',
            services: '🛠️'
          };
          option.textContent = `${icons[key]} ${t(key)}`;
        }
      });
    }

    const langSelect = $('#langSelect');
    if (langSelect) langSelect.value = state.language;

    const imageInput = $('#imageFile');
    if (imageInput) {
      imageInput.multiple = true;
      imageInput.accept = 'image/*';
    }
  }

  window.changeLanguage = function(language) {
    if (!LANG[language]) return;
    state.language = language;

    try {
      localStorage.setItem('iskaiibi_language', language);
    } catch (_) {}

    translateStaticPage();
    renderListings();
    renderImagePreviews();
  };

  // ---------------------------------------------------------
  // LOAD AND RENDER LISTINGS
  // ---------------------------------------------------------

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
      grid.innerHTML = `<p class="error-message">${t('error')}</p>`;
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
      items.sort((a, b) =>
        new Date(b.created_at || 0) - new Date(a.created_at || 0)
      );
    }

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>${state.listings.length ? t('noResults') : t('empty')}</p>
          <button class="btn-primary" onclick="openAddModal()">${t('add')}</button>
        </div>`;
      return;
    }

    grid.innerHTML = items.map(item => {
      const images = getImages(item);
      const image = safeUrl(images[0] || CONFIG.DEFAULT_IMG);
      const title = escapeHtml(item.title || '');
      const id = encodeURIComponent(String(item.id));
      const phone = whatsappUrl(item.phone || item.whatsapp, item.title || '');

      return `
        <article class="card card-3d-wrapper" data-id="${escapeHtml(item.id)}">
          <div class="card-img-wrap" onclick="openListingDetails('${id}')">
            <img src="${image}" alt="${title}" loading="lazy">
            <span class="badge-cat">${categoryLabel(item.category)}</span>
            ${images.length > 1
              ? `<span class="image-count">📷 ${images.length}</span>`
              : ''}
          </div>

          <div class="card-body card-3d">
            <h3 class="card-title">${title}</h3>

            <div class="card-meta">
              <span>📍 ${escapeHtml(item.location || '')}</span>
            </div>

            <div class="price-row">
              <strong class="price">${priceLabel(item)}</strong>
            </div>

            <div class="card-actions">
              <button class="btn-secondary"
                onclick="openListingDetails('${id}')">
                ${t('details')}
              </button>
              <a class="btn-whatsapp" href="${phone}"
                target="_blank" rel="noopener noreferrer">
                ${t('contact')}
              </a>
            </div>
          </div>
        </article>`;
    }).join('');

    init3DEffects();
  }

  // ---------------------------------------------------------
  // LISTING DETAILS
  // ---------------------------------------------------------

  window.openListingDetails = function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const item = state.listings.find(x => String(x.id) === id);

    if (!item) return;

    const modal = $('#detailModal');
    const body = $('#modalBody');

    if (!modal || !body) {
      location.href = `listing.html?id=${encodeURIComponent(id)}`;
      return;
    }

    const images = getImages(item);
    const gallery = images.length
      ? images.map(url => `
          <img class="detail-gallery-image"
               src="${safeUrl(url)}"
               alt="${escapeHtml(item.title)}"
               loading="lazy">`).join('')
      : `<img src="${safeUrl(CONFIG.DEFAULT_IMG)}" alt="">`;

    body.innerHTML = `
      <div class="detail-gallery">${gallery}</div>
      <h2>${escapeHtml(item.title || '')}</h2>
      <p><strong>${t('price')}:</strong> ${priceLabel(item)}</p>
      <p><strong>${t('location')}:</strong> ${escapeHtml(item.location || '')}</p>
      <p><strong>${t('category')}:</strong> ${categoryLabel(item.category)}</p>
      <p><strong>${t('store')}:</strong> ${escapeHtml(item.store_name || '')}</p>
      <p><strong>${t('description')}:</strong></p>
      <p>${escapeHtml(item.description || '')}</p>
      <a class="btn-whatsapp"
         href="${whatsappUrl(item.phone || item.whatsapp, item.title || '')}"
         target="_blank" rel="noopener noreferrer">
         ${t('contact')}
      </a>`;

    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  };

  // ---------------------------------------------------------
  // SEARCH / FILTER / SORT
  // ---------------------------------------------------------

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
        state.category = button.dataset.cat === 'الكل'
          ? ''
          : button.dataset.cat;

        categoryButtons.forEach(item => item.classList.remove('active'));
        button.classList.add('active');

        renderListings();
      });
    });
  }

  // ---------------------------------------------------------
  // 3D EFFECT
  // ---------------------------------------------------------

  function init3DEffects() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    $$('.card-3d-wrapper').forEach(wrapper => {
      if (wrapper.dataset.tiltReady) return;
      wrapper.dataset.tiltReady = '1';

      const card = $('.card-3d', wrapper) || wrapper;

      wrapper.addEventListener('mousemove', event => {
        const rect = wrapper.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;

        card.style.transform =
          `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 7}deg) translateY(-3px)`;
      });

      wrapper.addEventListener('mouseleave', () => {
        card.style.transform =
          'perspective(900px) rotateX(0) rotateY(0) translateY(0)';
      });
    });
  }

  // ---------------------------------------------------------
  // MULTIPLE IMAGE PICKER
  // ---------------------------------------------------------

  function initMultipleImagePicker() {
    const input = $('#imageFile');
    if (!input) return;

    input.multiple = true;
    input.accept = 'image/*';

    input.addEventListener('change', () => {
      const selected = [...(input.files || [])];
      const valid = selected.filter(file => file.type.startsWith('image/'));

      if (valid.length !== selected.length) alert(t('invalidImage'));
      if (valid.length > 10) alert(t('imageLimit'));

      state.selectedImages = valid.slice(0, 10);
      renderImagePreviews();
    });
  }

  function renderImagePreviews() {
    const preview = $('#imagePreview');
    if (!preview) return;

    if (!state.selectedImages.length) {
      preview.innerHTML = '';
      preview.classList.add('hidden');
      return;
    }

    preview.classList.remove('hidden');

    preview.innerHTML = `
      <p class="preview-heading">${t('selected')}</p>
      <div class="selected-image-grid">
        ${state.selectedImages.map((file, index) => `
          <div class="selected-image-item">
            <img src="${URL.createObjectURL(file)}"
                 alt="Image ${index + 1}">
            <button type="button"
                    class="remove-image-btn"
                    data-remove-image="${index}">
              ✕ ${t('remove')}
            </button>
          </div>`).join('')}
      </div>`;

    $$('[data-remove-image]', preview).forEach(button => {
      button.addEventListener('click', () => {
        state.selectedImages.splice(Number(button.dataset.removeImage), 1);
        updateImageInput();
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
    } catch (error) {
      console.warn('File input update unavailable:', error);
    }
  }

  // ---------------------------------------------------------
  // PUBLISH LISTING
  // ---------------------------------------------------------

  window.handlePublishSubmit = async function(event) {
    event.preventDefault();

    const form = $('#addListingForm');
    const submit = $('#submitBtn');

    if (state.loading) return;

    if (!state.selectedImages.length) {
      alert(t('imageRequired'));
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

      const value = id => {
        const element = document.getElementById(id);
        return element ? element.value.trim() : '';
      };

      const priceValue = value('price');

      const listingData = {
        title: value('title'),
        store_name: value('storeName'),
        category: value('category'),
        location: value('location'),
        price: priceValue === '' ? null : Number(priceValue),
        currency: value('currency') || 'USD',
        is_negotiable: Boolean($('#isNegotiable')?.checked),
        phone: value('phone'),
        description: value('description'),
        pin_code: value('pinCode'),

        // Existing primary image field remains unchanged.
        image_url: imageUrls[0],

        // Multiple images.
        image_urls: imageUrls
      };

      await db.createListing(listingData);

      alert(t('success'));

      form.reset();
      state.selectedImages = [];
      renderImagePreviews();

      closeAddModal();
      await loadAndDisplayListings(state.search, state.category);

    } catch (error) {
      console.error('Listing submission failed:', error);
      alert(
        String(error?.message || '').toLowerCase().includes('image')
          ? t('imageError')
          : t('error')
      );
    } finally {
      state.loading = false;
      if (submit) {
        submit.disabled = false;
        submit.textContent = `🚀 ${t('publish')}`;
      }
    }
  };

  // ---------------------------------------------------------
  // MODALS
  // ---------------------------------------------------------

  window.openAddModal = function() {
    const modal = $('#addModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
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

  // ---------------------------------------------------------
  // THEME
  // ---------------------------------------------------------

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

        try {
          localStorage.setItem('iskaiibi_theme', dark ? 'dark' : 'light');
        } catch (_) {}
      });
    }
  }

  // ---------------------------------------------------------
  // STORE ACTIONS
  // ---------------------------------------------------------

  window.shareCurrentStore = function() {
    const url = location.href;

    if (navigator.share) {
      navigator.share({ title: document.title, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        alert('Link copied');
      }).catch(() => {});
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

  // Preserve existing admin function if another script provides it.
  if (typeof window.logoutAdmin !== 'function') {
    window.logoutAdmin = function() {
      console.warn('Admin logout has not been configured.');
    };
  }

  // ---------------------------------------------------------
  // INITIALIZATION
  // ---------------------------------------------------------

  document.addEventListener('DOMContentLoaded', async () => {
    console.log('ISKA IIBI ONLINE initialized');

    try {
      const saved = localStorage.getItem('iskaiibi_language');
      state.language = LANG[saved] ? saved : ($('#langSelect')?.value || 'en');
    } catch (_) {
      state.language = 'en';
    }

    translateStaticPage();
    initTheme();
    initSearchAndFilters();
    initMultipleImagePicker();

    await loadAndDisplayListings();
  });

})();
