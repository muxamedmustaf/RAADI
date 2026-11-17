(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const FALLBACK_CONFIG = {
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    SUPABASE_BUCKET: 'listings',
    ADMIN_PHONE: '252907941910',
    PAYMENT_NUMBER: '0025297941910',
    PAYMENT_NAME: 'Maxamed mustaf cabdi cabdile',
    DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=90'
  };

  const STORE_REGISTRY_KEY = 'iskaiibi_store_registry_v1';
  const STORE_REGISTRY_BACKUP_KEY = 'iskaiibi_store_registry_cloud_v1';
  const LOCAL_LISTINGS_KEY = 'iskaiibi_listings_fallback_v1';
  const FREE_PROMO_KEY = 'iskaiibi_free_promo_2m_v1';
  const ONBOARDING_DONE_KEY = 'iskaiibi_onboarding_done_v1';
  const SAVED_ADS_KEY = 'iskaiibi_saved_ads_v1';
  const REPORTED_ADS_KEY = 'iskaiibi_reported_ads_v1';
  const LOCAL_VIEWS_KEY = 'iskaiibi_local_views_v1';

  function getCfg() {
    const base =
      typeof window !== 'undefined' && typeof window.CONFIG !== 'undefined' && window.CONFIG
        ? window.CONFIG
        : typeof CONFIG !== 'undefined' && CONFIG
          ? CONFIG
          : {};
    const merged = { ...FALLBACK_CONFIG, ...base };
    if (typeof window !== 'undefined') {
      window.CONFIG = merged;
    }
    return merged;
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve('');
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('File read error'));
      reader.readAsDataURL(file);
    });
  }

  async function supabaseRestRequest(path, options = {}) {
    const cfg = getCfg();
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      throw new Error('Supabase credentials not configured');
    }
    const url = `${String(cfg.SUPABASE_URL).replace(/\/+$/, '')}/rest/v1/${path}`;
    const headers = {
      apikey: cfg.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(options.headers || {})
    };
    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(errText || `Supabase HTTP ${res.status}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : [];
  }

  async function supabaseStorageUpload(file) {
    const cfg = getCfg();
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      return await fileToDataUrl(file);
    }
    const bucket = encodeURIComponent(cfg.SUPABASE_BUCKET || 'listings');
    const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${(file.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const uploadUrl = `${String(cfg.SUPABASE_URL).replace(/\/+$/, '')}/storage/v1/object/${bucket}/${safeName}`;
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        apikey: cfg.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`,
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'true'
      },
      body: file
    });
    if (!res.ok) {
      return await fileToDataUrl(file);
    }
    return `${String(cfg.SUPABASE_URL).replace(/\/+$/, '')}/storage/v1/object/public/${bucket}/${safeName}`;
  }

  function readLocalFallbackListings() {
    try {
      const raw = localStorage.getItem(LOCAL_LISTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeLocalFallbackListings(list) {
    try {
      localStorage.setItem(LOCAL_LISTINGS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function ensureInterFileBridge() {
    const defaultDbBridge = {
      async getListings() {
        const cfg = getCfg();
        if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
          return await supabaseRestRequest('listings?select=*&order=created_at.desc');
        }
        return readLocalFallbackListings();
      },
      async getAllListingsAdmin() {
        return await this.getListings();
      },
      async getListingById(id) {
        const cfg = getCfg();
        if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
          const rows = await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}&select=*`);
          return Array.isArray(rows) ? rows[0] || null : null;
        }
        return readLocalFallbackListings().find(x => String(x.id) === String(id)) || null;
      },
      async createListing(payload) {
        const cfg = getCfg();
        if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
          const rows = await supabaseRestRequest('listings', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
          return Array.isArray(rows) ? rows[0] : rows;
        }
        const list = readLocalFallbackListings();
        const created = {
          id: `local_${Date.now()}`,
          created_at: new Date().toISOString(),
          ...payload
        };
        list.unshift(created);
        writeLocalFallbackListings(list);
        return created;
      },
      async updateListing(id, payload) {
        const cfg = getCfg();
        if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
          const rows = await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload)
          });
          return Array.isArray(rows) ? rows[0] : rows;
        }
        const list = readLocalFallbackListings();
        const idx = list.findIndex(x => String(x.id) === String(id));
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...payload };
          writeLocalFallbackListings(list);
          return list[idx];
        }
        return null;
      },
      async deleteListing(id) {
        const cfg = getCfg();
        if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
          return await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}`, {
            method: 'DELETE'
          });
        }
        const list = readLocalFallbackListings().filter(x => String(x.id) !== String(id));
        writeLocalFallbackListings(list);
        return { error: null };
      },
      async uploadImage(file) {
        return await supabaseStorageUpload(file);
      },
      async uploadFile(file) {
        return await supabaseStorageUpload(file);
      }
    };

    if (typeof window.db === 'undefined' || !window.db) {
      window.db = defaultDbBridge;
    } else {
      Object.keys(defaultDbBridge).forEach(fnName => {
        if (typeof window.db[fnName] !== 'function') {
          window.db[fnName] = defaultDbBridge[fnName].bind(window.db);
        }
      });
    }

    if (!window.supabaseClient) {
      window.supabaseClient = {
        async rpc() {
          return { data: null, error: null };
        }
      };
    }

    if (!window.__iskaiibiFetchBridged) {
      window.__iskaiibiFetchBridged = true;
      const nativeFetch = window.fetch.bind(window);
      window.fetch = async (input, init = {}) => {
        const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
        if (urlStr.includes('/api/verify-admin')) {
          try {
            const res = await nativeFetch(input, init);
            if (res && res.ok) return res;
          } catch (_) {}
          let bodyObj = {};
          try {
            bodyObj = init && init.body ? JSON.parse(init.body) : {};
          } catch (_) {}
          const cfg = getCfg();
          const expected = cfg.ADMIN_PASSWORD || 'admin123';
          const valid = Boolean(bodyObj && bodyObj.password && String(bodyObj.password) === String(expected));
          return new Response(JSON.stringify({ valid }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        return await nativeFetch(input, init);
      };
    }
  }

  ensureInterFileBridge();

  function normalizeText(value) {
    return String(value ?? '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[إأآا]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function scrollResultsToTop() {
    try {
      const target = $('#quickFilterBar') || $('#listingsGrid');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (_) {
      window.scrollTo(0, 0);
    }
  }

  function getSystemPrefixScore(item, query) {
    if (!query) return 0;

    const titleNorm = normalizeText(item.title || '');
    const storeNorm = normalizeText(item.store_name || '');
    const locNorm = normalizeText(item.location || '');
    const catNorm = normalizeText(item.category || '');
    const descNorm = normalizeText(item.description || '');

    const titleWords = titleNorm.split(' ').filter(Boolean);
    const storeWords = storeNorm.split(' ').filter(Boolean);
    const locWords = locNorm.split(' ').filter(Boolean);

    if (titleNorm.startsWith(query)) {
      return 1200 - Math.min(150, Math.max(0, titleNorm.length - query.length));
    }
    if (storeNorm.startsWith(query)) {
      return 1150 - Math.min(150, Math.max(0, storeNorm.length - query.length));
    }
    if (locNorm.startsWith(query)) {
      return 1100 - Math.min(150, Math.max(0, locNorm.length - query.length));
    }

    if (storeWords.some(w => w.startsWith(query))) return 950;
    if (locWords.some(w => w.startsWith(query))) return 900;
    if (titleWords.some(w => w.startsWith(query))) return 850;

    if (storeNorm.includes(query)) return 650;
    if (locNorm.includes(query)) return 600;
    if (titleNorm.includes(query)) return 550;

    if (catNorm.includes(query) || descNorm.includes(query)) return 300;

    return -1;
  }

  function loadJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function loadStoreRegistryMerged() {
    const primary = loadJsonStorage(STORE_REGISTRY_KEY, {});
    const backup = loadJsonStorage(STORE_REGISTRY_BACKUP_KEY, {});
    const merged = { ...backup, ...primary };
    saveJsonStorage(STORE_REGISTRY_KEY, merged);
    saveJsonStorage(STORE_REGISTRY_BACKUP_KEY, merged);
    return merged;
  }

  function saveStoreRegistryMerged(registry) {
    const current = loadStoreRegistryMerged();
    const next = { ...current, ...registry };
    saveJsonStorage(STORE_REGISTRY_KEY, next);
    saveJsonStorage(STORE_REGISTRY_BACKUP_KEY, next);
    return next;
  }

  function updateUrlParam(key, value) {
    try {
      const url = new URL(location.href);
      if (value) {
        url.searchParams.set(key, value);
      } else {
        url.searchParams.delete(key);
      }
      history.replaceState({}, '', url.toString());
    } catch (_) {}
  }

  function syncStoreBanner() {
    const storeBar = $('#storeBanner') || $('#activeStoreBanner');
    const storeNameEl = $('#activeStoreName');
    if (state.storeFilter) {
      if (storeBar) {
        storeBar.classList.remove('hidden');
        storeBar.style.display = 'flex';
      }
      if (storeNameEl) {
        storeNameEl.textContent = state.storeFilter;
      }
    } else if (storeBar) {
      storeBar.style.display = 'none';
      storeBar.classList.add('hidden');
    }
  }

  const state = {
    language: 'en',
    listings: [],
    search: '',
    category: '',
    storeFilter: '',
    quickFilter: 'all',
    sort: 'newest',
    imageUploadMode: 'four',
    singleImageFile: null,
    singleImagePreviewUrl: '',
    angleFiles: [null, null, null, null],
    anglePreviewUrls: ['', '', '', ''],
    selectedImages: [],
    selectedInvoice: null,
    invoicePreviewUrl: '',
    selectedVideo: null,
    videoPreviewUrl: '',
    loading: false,
    adminActive: false,
    adminFilterMode: 'all',
    freePromoActive: localStorage.getItem(FREE_PROMO_KEY) === '1',
    verifiedStoreName: '',
    verifiedStorePassword: '',
    onboardingCompleted: localStorage.getItem(ONBOARDING_DONE_KEY) === '1',
    savedIds: loadJsonStorage(SAVED_ADS_KEY, []),
    reportedIds: loadJsonStorage(REPORTED_ADS_KEY, []),
    localViews: loadJsonStorage(LOCAL_VIEWS_KEY, {}),
    revealedViewIds: [],
    previewBlobUrls: []
  };

  const LANG = {
    en: {
      pageTitle: 'Iska Iibi | Classifieds & Direct Marketplace',
      logoText: 'Iska Iibi',
      search: 'Search for phone, car, livestock, store, city...',
      add: 'Add Listing',
      addSub: 'Enter item details clearly to attract buyers',
      all: 'All',
      electronics: 'Electronics',
      cars: 'Cars',
      livestock: 'Livestock',
      realEstate: 'Real Estate',
      services: 'Services',
      usd: 'Dollar ($)',
      sos: 'Somali Shilling (SOS)',
      etb: 'Ethiopian Birr (ETB)',
      newest: 'Newest First',
      low: 'Price: Low to High',
      high: 'Price: High to Low',
      loading: 'Loading listings...',
      empty: 'No listings have been published yet.',
      noResults: 'No matching listings found.',
      details: 'View Details',
      contact: 'WhatsApp Seller',
      image: 'Item Images (4 Sides)',
      imageModeLabel: 'Image Upload Option',
      singleImageOption: 'Single Image',
      fourSidesOption: '4-Side Images',
      singleImageLabel: 'Single Product Image',
      singleImageRequired: 'Please select a single product image.',
      side1: 'Side 1 (Front)',
      side2: 'Side 2 (Right)',
      side3: 'Side 3 (Back)',
      side4: 'Side 4 (Left)',
      videoLabel: 'Short Video (Max 50 seconds)',
      videoTooLong: 'Video must be 50 seconds or less.',
      selected: 'Selected 4-angle images',
      remove: 'Remove',
      store: 'Store / Gallery Name',
      storePass: 'Store Reservation Password',
      recoveryWord: 'Recovery Word',
      recoveryWordHint: 'Save a recovery word when reserving your store name to recover your password via phone if forgotten.',
      recoveryWordRequired: 'Please enter a recovery word when reserving your store name.',
      recoverPassBtn: 'Recover Password via Phone',
      recoverPassTitle: 'Store Password Recovery',
      recoverPassSub: 'Enter your phone number and recovery word to recover your store password.',
      recoverSubmitBtn: 'Recover Password',
      recoverNotFound: 'No matching store found for this phone number and recovery word.',
      recoverFoundPrefix: 'Store verified! Your store password is:',
      title: 'Listing Title',
      category: 'Category',
      location: 'City / Region',
      price: 'Price',
      currency: 'Currency',
      negotiable: 'Price is Negotiable',
      phone: 'Phone / WhatsApp',
      description: 'Description & Details',
      pin: '4-Digit Edit PIN',
      pinInvalid: 'Please enter a valid 4-digit PIN (e.g. 1234).',
      publish: 'Publish Listing Now',
      publishing: 'Publishing...',
      success: 'Your listing has been submitted successfully.',
      error: 'Something went wrong. Please try again.',
      imageError: 'Unable to upload images. Please try again.',
      imageRequired: 'Please select images for all 4 sides.',
      invoiceRequired: 'Please attach the payment invoice image.',
      imageLimit: 'You can select up to 10 images (4 angles recommended).',
      invalidImage: 'Please select valid image files.',
      invalidVideo: 'Please select a valid video file.',
      viewing: 'Viewing Storefront:',
      share: 'Share Store',
      shareAd: 'Share Ad Link',
      linkCopied: 'Link copied to clipboard!',
      copyLinkPrompt: 'Copy this link:',
      showAll: 'Show All Ads',
      logout: 'Logout',
      footerTitle: 'Iska Iibi Ads',
      footer: 'A fast and direct platform for buying, selling, and secure communication.',
      support: 'Admin Support:',
      negotiableTag: 'Negotiable',
      adminInvalid: 'Invalid admin password.',
      adminBanner: 'Admin Suite Active — Review invoices, approve, reject with reason, hide, or mark sold.',
      adminFilterAll: 'All (Pending + Active)',
      adminFilterPending: 'Pending Only',
      adminFilterApproved: 'Approved Only',
      adminFilterHidden: 'Hidden Only',
      adminFilterSold: 'Sold Only',
      adminPinTitle: 'Admin Control Access',
      adminPinSub: 'Enter the admin password configured in Cloudflare Runtime Variables.',
      adminPassLabel: 'Admin Password',
      adminUnlockBtn: 'Unlock Admin Panel',
      approveBtn: 'Approve',
      rejectBtn: 'Reject + Notify',
      hideBtn: 'Hide',
      unhideBtn: 'Unhide',
      soldBtn: 'Mark Sold',
      unsoldBtn: 'Available',
      deleteBtn: 'Delete',
      confirmDelete: 'Are you sure you want to permanently delete this listing?',
      pendingTag: 'Pending Approval',
      soldTag: 'Sold',
      hiddenTag: 'Hidden',
      expiredTag: 'Expired',
      reportedTag: 'Reported',
      verifiedStoreTag: 'Verified Store',
      heroTitle: 'Live Floating Showcase',
      heroSub: 'Featured storefront items in motion',
      paymentNotice: 'Confirm payment to this number before sending your listing and attach the invoice image.',
      paymentNumberLabel: 'Payment Number:',
      paymentNameLabel: 'Account Name:',
      durationLabel: 'Listing Duration',
      weekOption: '1 Week — $3 Weekly Fee',
      monthOption: '1 Month — $5 Monthly Fee',
      feeWeekText: 'Due Fee: $3 (1 Week)',
      feeMonthText: 'Due Fee: $5 (1 Month)',
      invoiceLabel: 'Invoice Image',
      invoicePreviewAlt: 'Invoice Preview',
      viewInvoiceBtn: 'View Payment Invoice',
      noInvoiceTag: 'No Invoice Attached',
      postUploadTitle: 'Listing Submitted Successfully',
      postUploadBody: 'Your listing has been submitted and will be visible after fee verification',
      postUpload5Min: 'Important: Please pay the fee within 5 minutes of submission or it will be rejected.',
      postUploadWelcome: 'We deliver your message to our visitors and are pleased to serve your listing — feel free to contact us.',
      okBtn: 'OK',
      editBtn: 'Edit (PIN)',
      editModalTitle: 'Edit Listing Text Only',
      editModalNote: 'Only text fields can be edited. Photos and videos cannot be changed.',
      enterEditPin: 'Enter the 4-digit PIN for this listing:',
      wrongEditPin: 'Incorrect 4-digit PIN for this listing.',
      saveChangesBtn: 'Save Text Changes',
      editSuccess: 'Listing text updated successfully.',
      freePromoToggleOn: 'Free Site (2 Months): ON',
      freePromoToggleOff: 'Free Site (2 Months): OFF',
      freePromoBanner: 'Site is FREE for 2 months! Take advantage and publish your listings free until further notice.',
      freePromoBadge: 'FREE UNTIL FURTHER NOTICE',
      onboardingTitle: 'First-Time Listing Guide & Store Zone',
      onboardingGuide: 'How to upload: Fill your listing details, add a single image or 4-side photos, and attach a short video up to 50 seconds max.',
      onboardingExistingBtn: 'Existing User — Enter My Store Zone',
      onboardingNewBtn: 'New User — Register Store Zone',
      storeReservedError: 'This store name is reserved by another owner. Enter its password or make a slight 1-character change.',
      storeZoneHint: 'Reserve your store name with a private password on your first listing.',
      qfAll: 'All Ads',
      qfNegotiable: 'Negotiable',
      qfVideo: 'Has Video',
      qfSaved: 'Saved',
      qfExpired: 'Expired (Admin)',
      qfReported: 'Reported (Admin)',
      resultsCount: 'Results:',
      saveAd: 'Save',
      savedAd: 'Saved',
      reportAd: 'Report',
      reportedConfirm: 'Flag this listing for admin review?',
      reportedDone: 'Listing flagged for admin review.',
      showViewsBtn: 'Show Views',
      viewsLabel: 'Views',
      rejectReasonPrompt: 'Choose rejection reason:\n1 = Unclear / missing payment invoice\n2 = 5-minute payment window expired\n3 = Incomplete 4-side photos\n4 = Violates marketplace rules',
      rejectReasons: {
        '1': 'Payment invoice is unclear or missing.',
        '2': 'The 5-minute fee payment window expired.',
        '3': 'Product photos for all 4 sides are incomplete.',
        '4': 'Listing content violates marketplace guidelines.'
      },
      notifySellerApproveWa: 'Hello, your listing on Iska Iibi has been APPROVED and is now live:',
      notifySellerRejectWa: 'Hello, your listing on Iska Iibi was NOT approved. Reason:'
    },
    so: {
      pageTitle: 'Iska Iibi | Suuqa Tooska ah ee Xayeysiisyada',
      logoText: 'Iska Iibi',
      search: 'Raadi telefoon, gaari, xoolo, dukaan ama magaalo...',
      add: 'Ku dar xayeysiis',
      addSub: 'Geli xogta alaabta si cad si iibsadayaashu u soo jiitaan',
      all: 'Dhammaan',
      electronics: 'Elektaroonig',
      cars: 'Gaadiid',
      livestock: 'Xoolo',
      realEstate: 'Guryo iyo dhul',
      services: 'Adeegyo',
      usd: 'Dollar ($)',
      sos: 'Shilin Soomaali (SOS)',
      etb: 'Birta Itoobiya (ETB)',
      newest: 'Kuwa ugu cusub',
      low: 'Qiimaha: kan ugu hooseeya',
      high: 'Qiimaha: kan ugu sarreeya',
      loading: 'Xayeysiisyada waa la soo gelinayaa...',
      empty: 'Weli xayeysiis lama soo gelin.',
      noResults: 'Wax natiijo ah lama helin.',
      details: 'Faahfaahin',
      contact: 'WhatsApp kala xiriir',
      image: 'Sawirrada badeecadda (4 Geesood)',
      imageModeLabel: 'Doorashada Habka Sawir-gelinta',
      singleImageOption: 'Sawir Kaliya',
      fourSidesOption: 'Sawir Rubuc ah (4 Geesood)',
      singleImageLabel: 'Sawirka Kaliya ee Badeecadda',
      singleImageRequired: 'Fadlan dooro hal sawir oo badeecadda ah.',
      side1: 'Geeska 1aad (Hore)',
      side2: 'Geeska 2aad (Midig)',
      side3: 'Geeska 3aad (Dambe)',
      side4: 'Geeska 4aad (Bidix)',
      videoLabel: 'Muuqaal gaaban (Ugu badnaan 50 ilbiriqsi)',
      videoTooLong: 'Muuqaalku waa inuusan ka badnaan 50 ilbiriqsi.',
      selected: 'Sawirrada 4-ta geesood ee la doortay',
      remove: 'Ka saar',
      store: 'Magaca dukaanka',
      storePass: 'Furaha sirta ah ee dukaanka',
      recoveryWord: 'Erayga Soo Celinta',
      recoveryWordHint: 'Kaydi erayga soo celinta markaad dukaanka qabsanayso si aad furaha ula soo baxdo telefoonkaaga haddii aad ilowdo.',
      recoveryWordRequired: 'Fadlan geli erayga soo celinta markaad magaca dukaanka qabsanayso.',
      recoverPassBtn: 'Soo Celi Furaha Sirta (Telefoon)',
      recoverPassTitle: 'Soo Celinta Furaha Dukaanka',
      recoverPassSub: 'Geli lambarkaaga telefoonka iyo erayga soo celinta si aad u hesho furaha dukaankaaga.',
      recoverSubmitBtn: 'Soo Celi Furaha',
      recoverNotFound: 'Lama helin dukaan u dhigma lambarkan iyo erayga soo celinta.',
      recoverFoundPrefix: 'Dukaanka waa la helay! Furahaaga sirta ah waa:',
      title: 'Cinwaanka xayeysiiska',
      category: 'Qaybta',
      location: 'Magaalada / Gobolka',
      price: 'Qiimaha',
      currency: 'Lacagta',
      negotiable: 'Qiimaha waa laga heshiin karaa',
      phone: 'Telefoon / WhatsApp',
      description: 'Faahfaahin',
      pin: 'PIN sir ah (4 god)',
      pinInvalid: 'Fadlan geli PIN ka kooban 4 god (tusaale: 1234).',
      publish: 'Daabac xayeysiiska',
      publishing: 'Waa la gudbinayaa...',
      success: 'Xayeysiiskaaga si guul leh ayaa loo gudbiyey.',
      error: 'Khalad ayaa dhacay. Fadlan mar kale isku day.',
      imageError: 'Sawirrada lama kaydin. Mar kale isku day.',
      imageRequired: 'Fadlan soo geli sawirrada dhammaan 4-ta geesood.',
      invoiceRequired: 'Fadlan ku lifaaq sawirka fatuuradda lacag-bixinta.',
      imageLimit: 'Waxaad dooran kartaa ugu badnaan 10 sawir (4 geesood ayaa lagu talinayaa).',
      invalidImage: 'Fadlan dooro faylal sawir ah oo sax ah.',
      invalidVideo: 'Fadlan dooro fayl muuqaal ah oo sax ah.',
      viewing: 'Waxaad daawanaysaa dukaanka:',
      share: 'La wadaag dukaanka',
      shareAd: 'La wadaag xayeysiiska',
      linkCopied: 'Linkiga waa la koobiyeeyay!',
      copyLinkPrompt: 'Koobi gareey linkigan:',
      showAll: 'Tus dhammaan xayeysiisyada',
      logout: 'Ka bax',
      footerTitle: 'Xayeysiisyada Iska Iibi',
      footer: 'Madasha tooska ah ee wax lagu kala iibsado laguna wada xiriiro.',
      support: 'Taageerada maamulka:',
      negotiableTag: 'Waa laga heshiin karaa',
      adminInvalid: 'Furaha maamulka waa khalad.',
      adminBanner: 'Nidaamka Maamulka — Eeg fatuuradaha, aqbal, diid adigoo sabab raacinaya, qari, ama tirtir.',
      adminFilterAll: 'Dhammaan (Sugaya + Firfircoon)',
      adminFilterPending: 'Kuwa Sugaya Kaliya',
      adminFilterApproved: 'Kuwa La Aqbalay Kaliya',
      adminFilterHidden: 'Kuwa Qarsan Kaliya',
      adminFilterSold: 'Kuwa Iibmay Kaliya',
      adminPinTitle: 'Gelitaanka Maamulka',
      adminPinSub: 'Geli furaha sirta ah ee maamulka ee ku kaydsan Cloudflare.',
      adminPassLabel: 'Furaha Maamulka',
      adminUnlockBtn: 'Fur Looxa Maamulka',
      approveBtn: 'Aqbal',
      rejectBtn: 'Diid + Ogeysii',
      hideBtn: 'Qari',
      unhideBtn: 'Muuji',
      soldBtn: 'Iibmay',
      unsoldBtn: 'Bannaan',
      deleteBtn: 'Tirtir',
      confirmDelete: 'Ma hubtaa inaad si joogto ah u tirtirto xayeysiiskan?',
      pendingTag: 'Sugaya Aqbalid',
      soldTag: 'Waa La Iibiyay',
      hiddenTag: 'Wuu Qarsan Yahay',
      expiredTag: 'Wuu Dhacay',
      reportedTag: 'La Soo Sheegay',
      verifiedStoreTag: 'Dukaan Xaqiijisan',
      heroTitle: 'Bandhigga Sawirrada Sabaynaya',
      heroSub: 'Alaabta ugu cusub ee dukaamada',
      paymentNotice: 'Xaqiiji inaad khidmada ku bixisay lambarkan kahor intaadan dirin xayeysiiska, kuna lifaaq sawirka fatuuradda.',
      paymentNumberLabel: 'Lambarka lacag-bixinta:',
      paymentNameLabel: 'Magaca lambarka ku xiran:',
      durationLabel: 'Muddada xayeysiiska',
      weekOption: 'Usbuuc — Khidmad usbuucle ah $3',
      monthOption: 'Bil — Khidmad bille ah $5',
      feeWeekText: 'Khidmada loo baahan yahay: $3 (Usbuuc)',
      feeMonthText: 'Khidmada loo baahan yahay: $5 (Bil)',
      invoiceLabel: 'Sawirka fatuuradda',
      invoicePreviewAlt: 'Muuqaalka Fatuuradda',
      viewInvoiceBtn: 'Eeg Sawirka Fatuuradda',
      noInvoiceTag: 'Fatuuro Lama Lifaaqin',
      postUploadTitle: 'Xayeysiiskaaga waa la gudbiyay',
      postUploadBody: 'Waxaa la gudbiyay xayeysiiskaaga waxaadna arki kartaa marka aad bixiso khidmada',
      postUpload5Min: 'Ogeysiis muhiim ah: Waa inaad khidmada bixisaa muddo 5 daqiiqo ah gudahood laga bilaabo marka la gudbiyo, haddii kale waa la diidayaa.',
      postUploadWelcome: 'Waxaan fariintaada u gudbinnaa booqdayaasheena, waana ku faraxsanahay adeegga boggaaga — ha ka waaban inaad nala soo xiriirto.',
      okBtn: 'Haye',
      editBtn: 'Wax ka beddel (PIN)',
      editModalTitle: 'Wax ka beddel qoraalka xayeysiiska oo keliya',
      editModalNote: 'Kaliya qoraalka ayaa la beddeli karaa; sawirrada iyo muuqaalka lama beddeli karo.',
      enterEditPin: 'Geli PIN-ka 4-ta god ah ee xayeysiiskan:',
      wrongEditPin: 'PIN-ka 4-ta god ah waa khalad.',
      saveChangesBtn: 'Kaydi Isbeddelka Qoraalka',
      editSuccess: 'Qoraalka xayeysiiska si guul leh ayaa loo cusboonaysiiyay.',
      freePromoToggleOn: 'Bilaash 2 Bilood: DAARAN',
      freePromoToggleOff: 'Bilaash 2 Bilood: DANSAN',
      freePromoBanner: 'Boggu waa bilaash muddo laba bilood ah! Ka faa’iidayso oo xayeysiiskaaga ku soo geli bilaash ilaa ogeysiis dambe.',
      freePromoBadge: 'BILAASH ILAA OGAYSIIS DAMBE',
      onboardingTitle: 'Tilmaanta Soo Gelinta & Aagga Dukaanka',
      onboardingGuide: 'Sida loo soo geliyo: Buuxi xogta xayeysiiska, geli hal sawir ama 4 sawir oo dhinacyada ah, kuna dar muuqaal gaaban oo ugu badnaan 50 ilbiriqsi ah.',
      onboardingExistingBtn: 'Isticmaale Hore — Gal Aagga Dukaankayga',
      onboardingNewBtn: 'Isticmaale Cusub — Diiwaangeli Aag Cusub',
      storeReservedError: 'Magaca dukaankan waxaa horay u qabsaday mulkiile kale. Geli furaha dukaanka ama wax yar ka beddel xaraf.',
      storeZoneHint: 'Magaca dukaankaaga waxaa lagu xirayaa furahaaga sirta ah markaad markii ugu horraysay soo geliso.',
      qfAll: 'Dhammaan',
      qfNegotiable: 'Waa laga heshiin karaa',
      qfVideo: 'Leh Muuqaal',
      qfSaved: 'La Keydiyay',
      qfExpired: 'Dhacay (Maamul)',
      qfReported: 'La Sheegay (Maamul)',
      resultsCount: 'Natiijooyinka:',
      saveAd: 'Keydi',
      savedAd: 'Keydsan',
      reportAd: 'Sheeg',
      reportedConfirm: 'Ma rabtaa inaad xayeysiiskan u gudbiso maamulka si loo hubiyo?',
      reportedDone: 'Xayeysiiska waxaa loo gudbiyey maamulka.',
      showViewsBtn: 'Muuji Daawashada',
      viewsLabel: 'Daawasho',
      rejectReasonPrompt: 'Dooro sababta diidmada:\n1 = Fatuurad aan caddeyn ama maqan\n2 = Muddadii 5-ta daqiiqo way dhammaatay\n3 = Sawirrada 4-ta geesood ma dhammaystirna\n4 = Waxay khilaafsan tahay shuruudaha',
      rejectReasons: {
        '1': 'Fatuuradda lacag-bixintu ma cadda ama way maqan tahay.',
        '2': 'Muddadii 5-ta daqiiqo ee bixinta khidmadu way dhammaatay.',
        '3': 'Sawirrada 4-ta dhinac ee alaabtu ma dhammaystirna.',
        '4': 'Xayeysiisku wuxuu khilaafsan yahay shuruudaha suuqa.'
      },
      notifySellerApproveWa: 'Salaan, xayeysiiskaagii Iska Iibi waa LA AQBALAY haddana wuu muuqdaa:',
      notifySellerRejectWa: 'Salaan, xayeysiiskaagii Iska Iibi lama aqbalin. Sababta:'
    },
    ar: {
      pageTitle: 'إسكا إيبي | منصة الإعلانات المبوبة والتواصل المباشر',
      logoText: 'إسكا إيبي',
      search: 'ابحث عن هاتف أو سيارة أو مواشٍ أو متجر أو مدينة...',
      add: 'أضف إعلاناً',
      addSub: 'أدخل تفاصيل المنتج بوضوح لجذب المشترين',
      all: 'الكل',
      electronics: 'إلكترونيات',
      cars: 'سيارات',
      livestock: 'مواشي',
      realEstate: 'عقارات وأراضٍ',
      services: 'خدمات',
      usd: 'دولار ($)',
      sos: 'شلن صومالي (SOS)',
      etb: 'بير إثيوبي (ETB)',
      newest: 'الأحدث أولاً',
      low: 'السعر: من الأقل إلى الأعلى',
      high: 'السعر: من الأعلى إلى الأقل',
      loading: 'جارٍ تحميل الإعلانات...',
      empty: 'لا توجد إعلانات حتى الآن.',
      noResults: 'لم يتم العثور على نتائج.',
      details: 'عرض التفاصيل',
      contact: 'تواصل عبر واتساب',
      image: 'صور المنتج (4 جوانب)',
      imageModeLabel: 'خيار طريقة رفع الصورة',
      singleImageOption: 'صورة واحدة',
      fourSidesOption: 'صورة رباعية (4 جوانب)',
      singleImageLabel: 'الصورة الواحدة للمنتج',
      singleImageRequired: 'يرجى اختيار صورة واحدة للإعلان.',
      side1: 'الجانب 1 (الأمام)',
      side2: 'الجانب 2 (اليمين)',
      side3: 'الجانب 3 (الخلف)',
      side4: 'الجانب 4 (اليسار)',
      videoLabel: 'فيديو قصير (بحد أقصى 50 ثانية)',
      videoTooLong: 'مدة الفيديو يجب ألا تتجاوز 50 ثانية.',
      selected: 'صور الزوايا الأربع المختارة',
      remove: 'إزالة',
      store: 'اسم المتجر أو المعرض',
      storePass: 'كلمة سر حجز المتجر',
      recoveryWord: 'كلمة الاسترداد',
      recoveryWordHint: 'أدخل كلمة استرداد عند حجز اسم دكانك لتستعيد بها كلمة السر عبر هاتفك إذا نسيتها مستقبلاً.',
      recoveryWordRequired: 'يرجى إدخال كلمة استرداد عند حجز اسم الدكان.',
      recoverPassBtn: 'استرداد كلمة السر عبر الهاتف',
      recoverPassTitle: 'استرداد كلمة سر الدكان عبر الهاتف',
      recoverPassSub: 'أدخل رقم الهاتف وكلمة الاسترداد التي حفظتها عند حجز اسم دكانك لاستعادة كلمة السر.',
      recoverSubmitBtn: 'استرداد كلمة السر',
      recoverNotFound: 'لم يتم العثور على متجر مطابق لرقم الهاتف وكلمة الاسترداد هذه.',
      recoverFoundPrefix: 'تم التحقق بنجاح! كلمة سر دكانك هي:',
      title: 'عنوان الإعلان',
      category: 'القسم',
      location: 'المدينة / المنطقة',
      price: 'السعر',
      currency: 'العملة',
      negotiable: 'السعر قابل للتفاوض',
      phone: 'الهاتف / واتساب',
      description: 'الوصف والتفاصيل',
      pin: 'الرقم السري (4 أرقام)',
      pinInvalid: 'يرجى إدخال كلمة سر مكوّنة من 4 أرقام (مثال: 1234).',
      publish: 'انشر الإعلان الآن',
      publishing: 'جارٍ النشر...',
      success: 'تم إرسال إعلانك بنجاح.',
      error: 'حدث خطأ. يرجى المحاولة مرة أخرى.',
      imageError: 'تعذر رفع الصور. حاول مرة أخرى.',
      imageRequired: 'يرجى اختيار صور لجميع الجوانب الأربعة.',
      invoiceRequired: 'يرجى إرفاق صورة الفاتورة لإثبات دفع الرسوم.',
      imageLimit: 'يمكنك اختيار 10 صور كحد أقصى (يُفضل 4 زوايا).',
      invalidImage: 'يرجى اختيار ملفات صور صحيحة.',
      invalidVideo: 'يرجى اختيار ملف فيديو صالح.',
      viewing: 'أنت تشاهد متجر:',
      share: 'مشاركة المتجر',
      shareAd: 'مشاركة رابط الإعلان',
      linkCopied: 'تم نسخ الرابط بنجاح!',
      copyLinkPrompt: 'انسخ هذا الرابط:',
      showAll: 'عرض جميع الإعلانات',
      logout: 'تسجيل الخروج',
      footerTitle: 'إعلانات إسكا إيبي',
      footer: 'منصة مباشرة وسريعة للبيع والشراء والتواصل.',
      support: 'دعم الإدارة:',
      negotiableTag: 'قابل للتفاوض',
      adminInvalid: 'كلمة سر الإدارة غير صحيحة.',
      adminBanner: 'مركز الإشراف المتكامل — راجع الفواتير، اقبل، ارفض مع سبب وإشعار واتساب، أخفِ، أو احذف.',
      adminFilterAll: 'الكل (قيد المراجعة + النشط)',
      adminFilterPending: 'قيد المراجعة فقط',
      adminFilterApproved: 'المقبولة فقط',
      adminFilterHidden: 'المخفية فقط',
      adminFilterSold: 'المباعة فقط',
      adminPinTitle: 'دخول لوحة التحكم',
      adminPinSub: 'أدخل كلمة سر الإدارة المضبوطة في متغيرات Cloudflare.',
      adminPassLabel: 'كلمة سر الإدارة',
      adminUnlockBtn: 'فتح لوحة التحكم',
      approveBtn: 'قبول',
      rejectBtn: 'رفض + إشعار',
      hideBtn: 'إخفاء',
      unhideBtn: 'إظهار',
      soldBtn: 'تم البيع',
      unsoldBtn: 'متاح',
      deleteBtn: 'مسح',
      confirmDelete: 'هل أنت متأكد من مسح هذا الإعلان نهائياً؟',
      pendingTag: 'بانتظار القبول',
      soldTag: 'تم البيع',
      hiddenTag: 'مخفي',
      expiredTag: 'منتهي الصلاحية',
      reportedTag: 'مُبلّغ عنه',
      verifiedStoreTag: 'متجر محجوز وموثق',
      heroTitle: 'واجهة العروض المتحركة والسابحة',
      heroSub: 'صور متحركة حيوية لأحدث الإعلانات المعتمدة',
      paymentNotice: 'تأكد دفع الرسوم الى هذا الرقم قبل ارسالك الاعلان وارفق صورة الفاتورة في',
      paymentNumberLabel: 'رقم الدفع:',
      paymentNameLabel: 'الاسم المرتبط بالرقم:',
      durationLabel: 'مدة الإعلان',
      weekOption: 'أسبوع — رسوم أسبوعية $3',
      monthOption: 'شهر — رسوم شهرية $5',
      feeWeekText: 'الرسوم المستحقة: $3 (أسبوع)',
      feeMonthText: 'الرسوم المستحقة: $5 (شهر)',
      invoiceLabel: 'صورة الفاتورة',
      invoicePreviewAlt: 'معاينة الفاتورة',
      viewInvoiceBtn: 'عرض صورة الفاتورة',
      noInvoiceTag: 'لا توجد فاتورة مرفقة',
      postUploadTitle: 'تم رفع إعلانك بنجاح',
      postUploadBody: 'تم رفع اعلانك وتستطيع رؤيته بعد دفعك لرسم',
      postUpload5Min: 'تنبيه مهم: يجب دفع الرسوم بمهلة خمسة دقائق من رفع الاعلان والا سيتم رفضه.',
      postUploadWelcome: 'نحن نحمل رسالتك الى زوارنا ويسرنا بخدمة موقعك لا تتردد بالتواصل معنا،',
      okBtn: 'حسناً',
      editBtn: 'تعديل (PIN)',
      editModalTitle: 'تعديل المحتوى الكتابي للإعلان فقط',
      editModalNote: 'التعديلات المتاحة هي تبديل المحتوى الكتابي فقط دون الصور أو الفيديو.',
      enterEditPin: 'أدخل كلمة السر المكونة من 4 أرقام الخاصة بهذا الإعلان:',
      wrongEditPin: 'كلمة السر الرباعية غير صحيحة لهذا الإعلان.',
      saveChangesBtn: 'حفظ التعديلات الكتابية',
      editSuccess: 'تم تحديث المحتوى الكتابي للإعلان بنجاح.',
      freePromoToggleOn: 'الموقع مجاني خلال شهرين: مفعّل',
      freePromoToggleOff: 'الموقع مجاني خلال شهرين: متوقف',
      freePromoBanner: 'الموقع مجاني خلال شهرين! اغتنم الفرصة واستفد من رفع إعلاناتك مجاناً حتى إشعار آخر.',
      freePromoBadge: 'الرفع مجاني حتى إشعار آخر',
      onboardingTitle: 'رسالة تعليمية لطريقة الرفع وحجز منطقة الدكان',
      onboardingGuide: 'طريقة رفع الإعلان: املأ بيانات إعلانك، اختر صورة واحدة أو صور الجوانب الأربعة، ويمكنك إضافة فيديو قصير بحد أقصى 50 ثانية.',
      onboardingExistingBtn: 'مستخدم سابق — دخول لمنطقة دكاني',
      onboardingNewBtn: 'مستخدم جديد — تسجيل منطقة وحجز اسم الدكان',
      storeReservedError: 'هذا الاسم محجوز لصاحب دكان آخر. أدخل كلمة سر الدكان أو قم بإجراء تغيير بسيط بحرف واحد.',
      storeZoneHint: 'يتم حجز اسم الدكان بكلمة مرور خاصة عند رفع أول إعلان ولا يُسمح باستخدامه إلا بعد التحقق.',
      qfAll: 'الكل',
      qfNegotiable: 'قابل للتفاوض',
      qfVideo: 'يحتوي فيديو',
      qfSaved: 'المحفوظات',
      qfExpired: 'منتهي الصلاحية (إدارة)',
      qfReported: 'المُبلّغ عنه (إدارة)',
      resultsCount: 'عدد النتائج:',
      saveAd: 'حفظ',
      savedAd: 'محفوظ',
      reportAd: 'إبلاغ',
      reportedConfirm: 'هل تريد إرسال تنبيه للمشرف لمراجعة هذا الإعلان؟',
      reportedDone: 'تم إرسال البلاغ للمشرف بنجاح.',
      showViewsBtn: 'إظهار المشاهدات',
      viewsLabel: 'المشاهدات',
      rejectReasonPrompt: 'اختر سبب الرفض:\n1 = صورة الفاتورة غير واضحة أو مفقودة\n2 = انتهاء مهلة دفع الرسوم (5 دقائق)\n3 = صور الجوانب الأربعة غير مكتملة\n4 = مخالفة شروط النشر في المنصة',
      rejectReasons: {
        '1': 'صورة الفاتورة غير واضحة أو غير مرفقة.',
        '2': 'انتهت مهلة الـ 5 دقائق المحددة لدفع الرسوم.',
        '3': 'صور الجوانب الأربعة للمنتج غير مكتملة.',
        '4': 'محتوى الإعلان يخالف شروط النشر في المنصة.'
      },
      notifySellerApproveWa: 'مرحباً، تم قبول إعلانك في منصة إسكا إيبي وأصبح متاحاً للزوار:',
      notifySellerRejectWa: 'مرحباً، نعتذر لعدم قبول إعلانك في منصة إسكا إيبي. السبب:'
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
      @keyframes iskFloatCard {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
      }
      @keyframes iskFloatThumb {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-5px) scale(1.015); }
      }
      #listingsGrid {
        display: grid !important;
        grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)) !important;
        gap: 24px !important;
        padding: 10px 4px 20px !important;
        align-items: start;
      }
      @media (max-width: 640px) {
        #listingsGrid {
          grid-template-columns: 1fr !important;
          gap: 22px !important;
        }
      }
      #listingsGrid > .card,
      #listingsGrid > article.card {
        border-radius: 18px !important;
        padding: 4px !important;
        box-shadow: 0 14px 30px rgba(15, 23, 42, 0.1) !important;
        border: 1px solid rgba(148, 163, 184, 0.25) !important;
        animation: iskFloatCard 5.2s ease-in-out infinite;
        transition: box-shadow 0.25s ease, transform 0.25s ease;
      }
      #listingsGrid > .card:nth-child(2n),
      #listingsGrid > article.card:nth-child(2n) {
        animation-delay: 1.1s;
      }
      #listingsGrid > .card:nth-child(3n),
      #listingsGrid > article.card:nth-child(3n) {
        animation-delay: 2.1s;
      }
      #listingsGrid > .card:hover,
      #listingsGrid > article.card:hover {
        box-shadow: 0 20px 38px rgba(15, 23, 42, 0.16) !important;
      }
      .card-img-wrap,
      .card-img-wrap img,
      .hero-float-card,
      .hero-float-card img,
      .side-thumb-wrap img,
      .admin-invoice-box img,
      .modal-4d-stage {
        animation: iskFloatThumb 4.6s ease-in-out infinite;
      }
      .listing-dots-menu.hidden {
        display: none !important;
      }
      .listing-dots-menu {
        max-width: min(230px, calc(100vw - 24px)) !important;
        border-radius: 14px !important;
        padding: 8px !important;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.28) !important;
      }
      .carton-4d-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1;
        perspective: 1100px;
        overflow: hidden;
        border-radius: 14px;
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
        border-radius: 14px;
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
      .four-sides-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-top: 8px;
      }
      .side-picker-box {
        border: 1px solid var(--border, #cbd5e1);
        border-radius: 12px;
        padding: 8px;
        background: var(--bg, #f8fafc);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .side-picker-box label {
        font-size: 0.8rem;
        font-weight: 700;
        margin: 0;
      }
      .side-picker-box input[type="file"] {
        font-size: 0.78rem;
        padding: 6px;
      }
      .side-thumb-wrap {
        position: relative;
        border-radius: 8px;
        overflow: hidden;
        aspect-ratio: 1 / 1;
        background: #0f172a;
      }
      .side-thumb-wrap img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .free-promo-banner {
        margin: 10px 0;
        padding: 12px 14px;
        border-radius: 12px;
        background: linear-gradient(135deg, #059669, #10b981);
        color: #fff;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .quick-filter-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin: 10px 0 18px;
      }
      .quick-filter-pills {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .qf-pill {
        border: 1px solid var(--border, #cbd5e1);
        background: var(--card-bg, #fff);
        color: var(--text-color, #0f172a);
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 0.8rem;
        cursor: pointer;
      }
      .qf-pill.active {
        background: var(--primary, #0f766e);
        color: #fff;
        border-color: var(--primary, #0f766e);
      }
      .store-link-btn {
        background: none;
        border: none;
        padding: 0;
        color: var(--primary, #0f766e);
        font-weight: 700;
        cursor: pointer;
        text-decoration: underline;
        font-size: inherit;
      }
      .admin-invoice-box {
        margin-top: 8px;
        padding: 8px;
        border-radius: 10px;
        background: rgba(14, 165, 233, 0.1);
        border: 1px solid rgba(14, 165, 233, 0.35);
        font-size: 0.82rem;
      }
      .admin-invoice-box img {
        max-width: 100%;
        max-height: 150px;
        border-radius: 8px;
        margin-top: 6px;
        display: block;
      }
      .custom-overlay-modal {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(15, 23, 42, 0.72);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .custom-overlay-card {
        background: var(--card-bg, #ffffff);
        color: var(--text-color, #0f172a);
        width: 100%;
        max-width: 520px;
        max-height: 90vh;
        overflow-y: auto;
        border-radius: 16px;
        padding: 18px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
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

  function isListingExpired(item) {
    if (!item?.expires_at) return false;
    const ts = Date.parse(item.expires_at);
    return Number.isFinite(ts) && ts < Date.now();
  }

  function relativeTimeLabel(isoDate) {
    if (!isoDate) return '';
    const diffSec = Math.max(1, Math.floor((Date.now() - Date.parse(isoDate)) / 1000));
    if (!Number.isFinite(diffSec)) return '';
    const mins = Math.floor(diffSec / 60);
    const hrs = Math.floor(mins / 60);
    const days = Math.floor(hrs / 24);
    if (state.language === 'ar') {
      if (days > 0) return `منذ ${days} يوم`;
      if (hrs > 0) return `منذ ${hrs} ساعة`;
      return `منذ ${Math.max(1, mins)} دقيقة`;
    }
    if (state.language === 'so') {
      if (days > 0) return `${days} maalmood kahor`;
      if (hrs > 0) return `${hrs} saac kahor`;
      return `${Math.max(1, mins)} daqiiqo kahor`;
    }
    if (days > 0) return `${days}d ago`;
    if (hrs > 0) return `${hrs}h ago`;
    return `${Math.max(1, mins)}m ago`;
  }

  function priceLabel(item) {
    if (item.is_negotiable && !item.price) return t('negotiableTag');
    if (item.price === null || item.price === undefined || item.price === '') {
      return t('negotiableTag');
    }
    const price = Number(item.price);
    if (!Number.isFinite(price)) return escapeHtml(item.price);
    const base = `${price.toLocaleString()} ${escapeHtml(item.currency || 'USD')}`;
    return item.is_negotiable ? `${base} • ${t('negotiableTag')}` : base;
  }

  function getListingViewsCount(item) {
    const idKey = String(item?.id ?? '');
    const serverViews = Number(item?.views ?? item?.views_count ?? 0) || 0;
    const localExtra = Number(state.localViews?.[idKey] ?? 0) || 0;
    return serverViews + localExtra;
  }

  function incrementListingViewCount(item) {
    if (!item || item.id === undefined || item.id === null) return;
    const idKey = String(item.id);
    state.localViews[idKey] = (Number(state.localViews[idKey] ?? 0) || 0) + 1;
    saveJsonStorage(LOCAL_VIEWS_KEY, state.localViews);
  }

  window.revealListingViews = async function(event, encodedId) {
    if (event) event.stopPropagation();
    const id = decodeURIComponent(String(encodedId));
    if (!state.revealedViewIds.includes(id)) {
      state.revealedViewIds.push(id);
    }
    const item = state.listings.find(x => String(x.id) === id);
    if (item) {
      incrementListingViewCount(item);
      try {
        if (window.supabaseClient && typeof window.supabaseClient.rpc === 'function') {
          await window.supabaseClient.rpc('increment_listing_view', { listing_id: id });
        }
      } catch (_) {}
    }
    const count = item ? getListingViewsCount(item) : 0;
    const targetSpan = document.getElementById(`viewsCountText-${id}`);
    if (targetSpan) {
      targetSpan.textContent = `${t('viewsLabel')}: ${count}`;
    }
    renderListings();
  };

  function whatsappUrl(phone, title, customText = '') {
    const number = String(phone || getCfg().ADMIN_PHONE || '').replace(/\D/g, '');
    if (!number) return '#';
    const messages = {
      en: `Hello, I am interested in: ${title}`,
      so: `Salaan, waxaan xiisaynayaa: ${title}`,
      ar: `مرحباً، أنا مهتم بهذا الإعلان: ${title}`
    };
    const text = customText || messages[state.language] || messages.en;
    return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  }

  function listingShareLink(id) {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set('id', String(id));
    return url.href;
  }

  function storeShareLink(storeName) {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set('store', String(storeName));
    return url.href;
  }

  window.copyShareLink = function(url) {
    if (navigator.share) {
      navigator.share({ title: document.title, url }).catch(() => {});
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url)
        .then(() => alert(t('linkCopied')))
        .catch(() => prompt(t('copyLinkPrompt'), url));
    } else {
      prompt(t('copyLinkPrompt'), url);
    }
  };

  window.toggleSaveListing = function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const idx = state.savedIds.indexOf(id);
    if (idx >= 0) {
      state.savedIds.splice(idx, 1);
    } else {
      state.savedIds.push(id);
    }
    saveJsonStorage(SAVED_ADS_KEY, state.savedIds);
    renderListings();
  };

  window.reportListing = function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    if (!confirm(t('reportedConfirm'))) return;
    if (!state.reportedIds.includes(id)) {
      state.reportedIds.push(id);
      saveJsonStorage(REPORTED_ADS_KEY, state.reportedIds);
    }
    alert(t('reportedDone'));
    if (state.adminActive) renderListings();
  };

  function closeAllListingMenus(exceptId = '') {
    $$('.listing-dots-menu').forEach(m => {
      if (m.id === exceptId) return;
      m.classList.add('hidden');
      m.style.display = 'none';
      m.style.position = 'fixed';
      m.style.left = '';
      m.style.right = '';
      m.style.top = '';
      m.style.bottom = '';
    });
  }

  window.toggleListingMenu = function(event, menuId) {
    if (event) event.stopPropagation();
    closeAllListingMenus(menuId);
    const target = document.getElementById(menuId);
    if (!target) return;

    const isHiddenNow = target.classList.contains('hidden') || target.style.display === 'none';
    if (!isHiddenNow) {
      target.classList.add('hidden');
      target.style.display = 'none';
      return;
    }

    target.classList.remove('hidden');
    target.style.display = 'flex';
    target.style.flexDirection = 'column';
    target.style.gap = '4px';

    const btn = event?.currentTarget;
    if (btn && typeof btn.getBoundingClientRect === 'function') {
      const rect = btn.getBoundingClientRect();
      target.style.position = 'fixed';
      target.style.zIndex = '9999';
      target.style.bottom = 'auto';
      target.style.insetInlineEnd = 'auto';

      const menuWidth = Math.min(210, window.innerWidth - 16);
      target.style.width = `${menuWidth}px`;
      const menuHeight = target.offsetHeight || 220;

      let left = document.documentElement.dir === 'rtl'
        ? rect.left
        : rect.right - menuWidth;
      left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, left));

      let top = rect.top - menuHeight - 6;
      if (top < 8) {
        top = Math.min(window.innerHeight - menuHeight - 8, rect.bottom + 6);
      }

      target.style.left = `${Math.round(left)}px`;
      target.style.top = `${Math.round(top)}px`;
    }
  };

  document.addEventListener('click', () => {
    closeAllListingMenus('');
  });

  window.openStoreFront = function(encodedStore) {
    const storeName = decodeURIComponent(String(encodedStore || '')).trim();
    state.storeFilter = storeName;
    syncStoreBanner();
    updateUrlParam('store', storeName);
    renderListings();
  };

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

  function renderFloatingHeroShowcase(approvedItems) {
    const grid = $('#listingsGrid');
    if (!grid) return;

    let stage = $('#heroFloatStage');
    if (!stage) {
      stage = document.createElement('section');
      stage.id = 'heroFloatStage';
      stage.className = 'hero-float-stage';
      grid.insertAdjacentElement('beforebegin', stage);
    }

    const featured = (approvedItems || []).slice(0, 4);
    if (!featured.length) {
      stage.classList.add('hidden');
      return;
    }

    stage.classList.remove('hidden');
    stage.innerHTML = `
      <div class="hero-float-header">
        <div>
          <span class="hero-float-badge">✨ ${escapeHtml(t('heroTitle'))}</span>
          <span style="margin: 0 8px; color: var(--text-muted); font-size: 0.85rem;">${escapeHtml(t('heroSub'))}</span>
        </div>
      </div>
      <div class="hero-float-track">
        ${featured.map(item => {
          const imgs = getImages(item);
          const imgSrc = safeUrl(imgs[0]);
          const id = encodeURIComponent(String(item.id));
          return `
            <div class="hero-float-card" onclick="openListingDetails('${id}')">
              <img src="${imgSrc}" alt="${escapeHtml(item.title || '')}" loading="lazy" decoding="async">
              <div class="hero-float-caption">
                <span>${escapeHtml(item.title || '')}</span>
                <span>${priceLabel(item)}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderFreePromoBanner() {
    const grid = $('#listingsGrid');
    if (!grid) return;
    let banner = $('#freePromoPublicBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'freePromoPublicBanner';
      banner.className = 'free-promo-banner hidden';
      grid.insertAdjacentElement('beforebegin', banner);
    }
    if (state.freePromoActive) {
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <span>🎉 ${escapeHtml(t('freePromoBanner'))}</span>
        <span class="badge-cat">${escapeHtml(t('freePromoBadge'))}</span>
      `;
    } else {
      banner.classList.add('hidden');
      banner.innerHTML = '';
    }
  }

  function renderQuickFilterBar(totalCount) {
    const grid = $('#listingsGrid');
    if (!grid) return;
    let bar = $('#quickFilterBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'quickFilterBar';
      bar.className = 'quick-filter-bar';
      grid.insertAdjacentElement('beforebegin', bar);
    }

    const pills = [
      { id: 'all', label: t('qfAll') },
      { id: 'negotiable', label: `🤝 ${t('qfNegotiable')}` },
      { id: 'video', label: `🎬 ${t('qfVideo')}` },
      { id: 'saved', label: `❤️ ${t('qfSaved')} (${state.savedIds.length})` }
    ];

    if (state.adminActive) {
      pills.push({ id: 'expired', label: `⏰ ${t('qfExpired')}` });
      pills.push({ id: 'reported', label: `🚩 ${t('qfReported')} (${state.reportedIds.length})` });
    }

    bar.innerHTML = `
      <div class="quick-filter-pills">
        ${pills.map(p => `
          <button type="button" class="qf-pill ${state.quickFilter === p.id ? 'active' : ''}" data-qf="${p.id}">
            ${escapeHtml(p.label)}
          </button>
        `).join('')}
      </div>
      <div style="font-size:0.84rem; font-weight:700; color:var(--text-muted);">
        ${escapeHtml(t('resultsCount'))} ${totalCount}
        ${state.storeFilter ? ` • 🏪 ${escapeHtml(state.storeFilter)} <button type="button" class="store-link-btn" onclick="exitStoreFilter()">(${escapeHtml(t('showAll'))})</button>` : ''}
      </div>
    `;

    $$('[data-qf]', bar).forEach(btn => {
      btn.addEventListener('click', () => {
        state.quickFilter = btn.dataset.qf || 'all';
        renderListings();
      });
    });
  }

  function syncFreePromoFormState() {
    const durationGroup = $('#listingDuration')?.closest('.form-group') || $('#listingDuration')?.parentElement;
    const invoiceGroup = $('#invoiceFile')?.closest('.form-group') || $('#invoiceFile')?.parentElement;
    const paymentBox = $('#paymentNoticeText')?.closest('.payment-box') || $('#paymentNoticeText')?.parentElement;
    const durationInput = $('#listingDuration');
    const invoiceInput = $('#invoiceFile');

    // تخصيص للمشرف بعدم طلب رفع فاتورة
    if (state.adminActive) {
      if (durationInput) durationInput.required = false;
      if (invoiceInput) invoiceInput.required = false;
      durationGroup?.classList.add('hidden');
      invoiceGroup?.classList.add('hidden');
      paymentBox?.classList.add('hidden');
      return;
    }

    if (state.freePromoActive) {
      if (durationInput) durationInput.required = false;
      if (invoiceInput) invoiceInput.required = false;
      durationGroup?.classList.add('hidden');
      invoiceGroup?.classList.add('hidden');
      paymentBox?.classList.add('hidden');
    } else {
      if (durationInput) durationInput.required = true;
      if (invoiceInput) invoiceInput.required = true;
      durationGroup?.classList.remove('hidden');
      invoiceGroup?.classList.remove('hidden');
      paymentBox?.classList.remove('hidden');
    }
  }

  function syncLanguageSelectOptions() {
    const langSelect = $('#langSelect');
    if (!langSelect) return;
    const desired = [
      { value: 'en', label: 'English' },
      { value: 'so', label: 'Soomaali' },
      { value: 'ar', label: 'العربية' }
    ];
    desired.forEach(optData => {
      let opt = [...langSelect.options].find(o => o.value === optData.value);
      if (!opt) {
        opt = document.createElement('option');
        opt.value = optData.value;
        langSelect.appendChild(opt);
      }
      opt.textContent = optData.label;
      opt.hidden = false;
      opt.disabled = false;
    });
    langSelect.value = state.language;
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

    setText('pageTitle', t('pageTitle'));
    setText('logoText', t('logoText'));
    setPlaceholder('searchInput', t('search'));
    setText('btnAddListing', `➕ ${t('add')}`);
    setText('modalAddSub', t('addSub'));
    setText('catAll', `🏠 ${t('all')}`);
    setText('catElec', `📱 ${t('electronics')}`);
    setText('catCars', `🚗 ${t('cars')}`);
    setText('catLivestock', `🐑 ${t('livestock')}`);
    setText('catRealEstate', `🏢 ${t('realEstate')}`);
    setText('catServices', `🛠️ ${t('services')}`);
    setText('optElec', `📱 ${t('electronics')}`);
    setText('optCars', `🚗 ${t('cars')}`);
    setText('optLivestock', `🐑 ${t('livestock')}`);
    setText('optRealEstate', `🏢 ${t('realEstate')}`);
    setText('optServices', `🛠️ ${t('services')}`);
    setText('optUsd', t('usd'));
    setText('optSos', t('sos'));
    setText('optEtb', t('etb'));
    setText('sortNewest', `🕒 ${t('newest')}`);
    setText('sortPriceAsc', `💰 ${t('low')}`);
    setText('sortPriceDesc', `💎 ${t('high')}`);
    setText('viewingStoreLabel', `🏪 ${t('viewing')}`);
    setText('btnShareStore', `🔗 ${t('share')}`);
    setText('btnBackAll', `✕ ${t('showAll')}`);
    setText('adminBannerText', `🛡️ ${t('adminBanner')}`);
    setText('btnLogout', t('logout'));
    setText('adminPinTitle', `🔒 ${t('adminPinTitle')}`);
    setText('adminPinSubtitle', t('adminPinSub'));
    setText('lblAdminPass', `🔑 ${t('adminPassLabel')}`);
    setText('btnVerifyAdmin', `🔓 ${t('adminUnlockBtn')}`);
    setText('paymentNoticeText', t('paymentNotice'));
    setText('lblPaymentNumber', t('paymentNumberLabel'));
    setText('lblPaymentName', t('paymentNameLabel'));
    setText('paymentNameValue', getCfg().PAYMENT_NAME);
    setText('paymentNumberValue', getCfg().PAYMENT_NUMBER);
    setText('lblDuration', `⏳ ${t('durationLabel')} *`);
    setText('optWeek', t('weekOption'));
    setText('optMonth', t('monthOption'));
    setText('lblInvoice', `🧾 ${t('invoiceLabel')} *`);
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
    setText('footerTitle', t('footerTitle'));
    setText('footerDesc', t('footer'));
    setText('footerAdminSupport', `📞 ${t('support')}`);

    const filterMap = {
      all: t('adminFilterAll'),
      pending: t('adminFilterPending'),
      approved: t('adminFilterApproved'),
      hidden: t('adminFilterHidden'),
      sold: t('adminFilterSold')
    };
    setText('adminFilterStatus', filterMap[state.adminFilterMode] || t('adminFilterAll'));

    const adminWa = $('#adminWhatsAppLink');
    const cfg = getCfg();
    if (adminWa && cfg.ADMIN_PHONE) {
      adminWa.href = `https://wa.me/${String(cfg.ADMIN_PHONE).replace(/\D/g, '')}`;
    }

    syncLanguageSelectOptions();
    ensureAddFormExtraFields();
    renderFourSidesInputs();
    updateFeePreview();
    syncFreePromoFormState();
    renderFreePromoBanner();
    updateAdminFreePromoButtonLabel();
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
      if (state.adminActive && typeof db.getAllListingsAdmin === 'function') {
        state.listings = await db.getAllListingsAdmin();
      } else {
        state.listings = await db.getListings();
      }
      renderListings();
    } catch (error) {
      console.error('Could not load listings:', error);
      grid.innerHTML = `<p class="error-message">${t('error')} (${escapeHtml(error?.message || '')})</p>`;
    }
  }

  function buildAdminInvoiceHtml(item) {
    if (!state.adminActive) return '';
    const feeInfo = item.is_free_promo
      ? t('freePromoBadge')
      : `${escapeHtml(item.duration_type || 'week')} — $${escapeHtml(item.fee_amount ?? '')}`;
    if (!item.invoice_url) {
      return `
        <div class="admin-invoice-box">
          <div><strong>🧾 ${escapeHtml(feeInfo)}</strong></div>
          <div>${escapeHtml(t('noInvoiceTag'))}</div>
        </div>
      `;
    }
    const safeInv = safeUrl(item.invoice_url);
    return `
      <div class="admin-invoice-box" onclick="event.stopPropagation()">
        <div><strong>🧾 ${escapeHtml(feeInfo)}</strong></div>
        <a href="${safeInv}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('viewInvoiceBtn'))}</a>
        <img src="${safeInv}" alt="${escapeHtml(t('invoicePreviewAlt'))}" loading="lazy" decoding="async">
      </div>
    `;
  }

  function buildAdminControlsHtml(item) {
    if (!state.adminActive) return '';
    const id = encodeURIComponent(String(item.id));
    const isApproved = Boolean(item.is_approved);
    const isHidden = Boolean(item.is_hidden);
    const isSold = Boolean(item.is_sold);

    return `
      <div class="admin-control-bar" onclick="event.stopPropagation()">
        ${!isApproved ? `
          <button type="button" class="admin-action-btn admin-btn-approve" onclick="adminApproveListing('${id}')">
            ✅ ${escapeHtml(t('approveBtn'))}
          </button>
        ` : ''}
        <button type="button" class="admin-action-btn admin-btn-delete" onclick="adminRejectWithReason('${id}')">
          ⚠️ ${escapeHtml(t('rejectBtn'))}
        </button>
        <button type="button" class="admin-action-btn admin-btn-hide" onclick="adminToggleHideListing('${id}')">
          ${isHidden ? `👁️ ${escapeHtml(t('unhideBtn'))}` : `🙈 ${escapeHtml(t('hideBtn'))}`}
        </button>
        <button type="button" class="admin-action-btn admin-btn-sold" onclick="adminToggleSoldListing('${id}')">
          ${isSold ? `🔄 ${escapeHtml(t('unsoldBtn'))}` : `🏷️ ${escapeHtml(t('soldBtn'))}`}
        </button>
        <button type="button" class="admin-action-btn admin-btn-delete" onclick="adminDeleteListing('${id}')">
          🗑️ ${escapeHtml(t('deleteBtn'))}
        </button>
      </div>
      ${buildAdminInvoiceHtml(item)}
    `;
  }

  function buildStatusBadgeHtml(item) {
    const badges = [];
    if (state.adminActive) {
      if (item.is_sold || item.status === 'sold') {
        badges.push(`<span class="status-pill-badge status-sold">🏷️ ${escapeHtml(t('soldTag'))}</span>`);
      }
      if (item.is_hidden || item.status === 'hidden') {
        badges.push(`<span class="status-pill-badge status-hidden">🙈 ${escapeHtml(t('hiddenTag'))}</span>`);
      }
      if (!item.is_approved || item.status === 'pending') {
        badges.push(`<span class="status-pill-badge status-pending">⏳ ${escapeHtml(t('pendingTag'))}</span>`);
      }
      if (isListingExpired(item)) {
        badges.push(`<span class="status-pill-badge status-hidden">⏰ ${escapeHtml(t('expiredTag'))}</span>`);
      }
      if (state.reportedIds.includes(String(item.id))) {
        badges.push(`<span class="status-pill-badge status-hidden">🚩 ${escapeHtml(t('reportedTag'))}</span>`);
      }
    } else if (item.is_sold || item.status === 'sold') {
      badges.push(`<span class="status-pill-badge status-sold">🏷️ ${escapeHtml(t('soldTag'))}</span>`);
    }
    return badges.join(' ');
  }

  function renderListings() {
    const grid = $('#listingsGrid');
    if (!grid) return;

    renderFreePromoBanner();

    const approvedOnly = state.listings.filter(item => item.is_approved !== false && !item.is_hidden);
    renderFloatingHeroShowcase(state.adminActive ? state.listings : approvedOnly);

    let items = [...state.listings];

    if (!state.adminActive) {
      items = items.filter(item => item.is_approved !== false && !item.is_hidden);
    } else if (state.adminFilterMode === 'pending') {
      items = items.filter(item => !item.is_approved);
    } else if (state.adminFilterMode === 'approved') {
      items = items.filter(item => Boolean(item.is_approved));
    } else if (state.adminFilterMode === 'hidden') {
      items = items.filter(item => Boolean(item.is_hidden));
    } else if (state.adminFilterMode === 'sold') {
      items = items.filter(item => Boolean(item.is_sold));
    }

    if (state.storeFilter) {
      const targetStore = normalizeText(state.storeFilter);
      items = items.filter(item => normalizeText(item.store_name) === targetStore);
    }

    if (state.quickFilter === 'negotiable') {
      items = items.filter(item => Boolean(item.is_negotiable));
    } else if (state.quickFilter === 'video') {
      items = items.filter(item => Boolean(item.video_url));
    } else if (state.quickFilter === 'saved') {
      items = items.filter(item => state.savedIds.includes(String(item.id)));
    } else if (state.quickFilter === 'expired' && state.adminActive) {
      items = items.filter(item => isListingExpired(item));
    } else if (state.quickFilter === 'reported' && state.adminActive) {
      items = items.filter(item => state.reportedIds.includes(String(item.id)));
    }

    const query = normalizeText(state.search);
    const scoreMap = new Map();
    if (query) {
      items = items.filter(item => {
        const score = getSystemPrefixScore(item, query);
        if (score >= 0) {
          scoreMap.set(item, score);
          return true;
        }
        return false;
      });
    }

    if (state.category && state.category !== 'الكل') {
      const targetCat = normalizeText(state.category);
      items = items.filter(item => normalizeText(item.category) === targetCat);
    }

    items.sort((a, b) => {
      if (query) {
        const scoreDiff = (scoreMap.get(b) || 0) - (scoreMap.get(a) || 0);
        if (scoreDiff !== 0) return scoreDiff;
      }
      if (state.sort === 'price_asc') {
        return Number(a.price || 0) - Number(b.price || 0);
      }
      if (state.sort === 'price_desc') {
        return Number(b.price || 0) - Number(a.price || 0);
      }
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });

    renderQuickFilterBar(items.length);

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>${state.listings.length ? t('noResults') : t('empty')}</p>
          <button class="btn-primary" onclick="openAddModal()">${t('add')}</button>
        </div>`;
      return;
    }

    const storeRegistry = loadStoreRegistryMerged();

    grid.innerHTML = items.map((item, idx) => {
      const images = getImages(item);
      const title = escapeHtml(item.title || '');
      const idRaw = String(item.id);
      const id = encodeURIComponent(idRaw);
      const storeEncoded = encodeURIComponent(String(item.store_name || ''));
      const phone = whatsappUrl(item.phone || item.whatsapp, item.title || '');
      const cartonHtml = buildCarton4DHtml(images, item.title || '', `cardCarton-${idx}-${item.id}`);
      const isSaved = state.savedIds.includes(idRaw);
      const isVerifiedStore = Boolean(storeRegistry[normalizeText(item.store_name)]);
      const timeText = relativeTimeLabel(item.created_at);
      const menuId = `dotsMenu-${item.id}`;
      const shareUrl = listingShareLink(item.id);
      const storeUrl = storeShareLink(item.store_name || '');
      const viewsRevealed = state.revealedViewIds.includes(idRaw);
      const viewsCount = getListingViewsCount(item);

      return `
        <article class="card card-3d-wrapper" data-id="${escapeHtml(item.id)}" data-listing-id="${escapeHtml(item.id)}">
          <div class="card-img-wrap" onclick="openListingDetails('${id}')">
            ${cartonHtml}
            <span class="badge-cat">${categoryLabel(item.category)}</span>
            ${buildStatusBadgeHtml(item)}
            ${item.video_url ? `<span class="image-count" style="inset-inline-start:8px; inset-inline-end:auto; top:38px;">🎬 50s</span>` : ''}
            ${images.length > 1 ? `<span class="image-count">📷 ${images.length}</span>` : ''}
          </div>
          <div class="card-body card-3d">
            <h3 class="card-title">${title}</h3>
            <div class="card-meta">
              <span>📍 ${escapeHtml(item.location || '')}</span>
              <span>
                🏪 <button type="button" class="store-link-btn" onclick="openStoreFront('${storeEncoded}')">${escapeHtml(item.store_name || '')}</button>
                ${isVerifiedStore ? `✅` : ''}
              </span>
              ${timeText ? `<span>🕒 ${escapeHtml(timeText)}</span>` : ''}
            </div>
            <div class="price-row">
              <strong class="price">${priceLabel(item)}</strong>
            </div>
            ${buildAdminControlsHtml(item)}
            <div class="card-actions" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <button class="btn-secondary" onclick="openListingDetails('${id}')">${t('details')}</button>
              <button type="button" class="btn-secondary" onclick="revealListingViews(event, '${id}')">
                👁️ <span id="viewsCountText-${escapeHtml(idRaw)}">${viewsRevealed ? `${escapeHtml(t('viewsLabel'))}: ${viewsCount}` : escapeHtml(t('showViewsBtn'))}</span>
              </button>
              <a class="btn-whatsapp" href="${phone}" target="_blank" rel="noopener noreferrer">${t('contact')}</a>
              <div class="listing-dots-wrap" style="position:relative; display:inline-block;" onclick="event.stopPropagation()">
                <button type="button" class="btn-secondary" aria-label="Options" onclick="toggleListingMenu(event, '${escapeHtml(menuId)}')">
                  ⋮
                </button>
                <div id="${escapeHtml(menuId)}" class="listing-dots-menu hidden" style="display:none; position:fixed; z-index:9999; width:210px; max-width:calc(100vw - 16px); background:var(--card-bg, #fff); color:var(--text-color, #0f172a); border:1px solid var(--border, #cbd5e1); border-radius:14px; padding:8px; box-shadow:0 18px 40px rgba(15,23,42,0.28); flex-direction:column; gap:5px;">
                  <button type="button" class="btn-secondary" style="text-align:start;" onclick="openEditListingWithPin('${id}'); closeAllListingMenus()">
                    ✏️ ${escapeHtml(t('editBtn'))}
                  </button>
                  <button type="button" class="btn-secondary" style="text-align:start;" onclick="revealListingViews(event, '${id}'); closeAllListingMenus()">
                    👁️ ${escapeHtml(t('showViewsBtn'))} (${viewsCount})
                  </button>
                  <button type="button" class="btn-secondary" style="text-align:start;" onclick="copyShareLink('${escapeHtml(shareUrl)}'); closeAllListingMenus()">
                    🔗 ${escapeHtml(t('shareAd'))}
                  </button>
                  <button type="button" class="btn-secondary" style="text-align:start;" onclick="copyShareLink('${escapeHtml(storeUrl)}'); closeAllListingMenus()">
                    🏪 ${escapeHtml(t('share'))}
                  </button>
                  <button type="button" class="btn-secondary" style="text-align:start;" onclick="toggleSaveListing('${id}'); closeAllListingMenus()">
                    ${isSaved ? '❤️ ' + escapeHtml(t('savedAd')) : '🤍 ' + escapeHtml(t('saveAd'))}
                  </button>
                  <button type="button" class="btn-secondary" style="text-align:start;" onclick="reportListing('${id}'); closeAllListingMenus()">
                    🚩 ${escapeHtml(t('reportAd'))}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');

    bindCarton4D(grid);
  }

  window.adminApproveListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const item = state.listings.find(x => String(x.id) === id);
    try {
      await db.updateListing(id, { is_approved: true, is_hidden: false, status: 'approved' });
      await loadAndDisplayListings(state.search, state.category);
      if (item?.phone) {
        const msg = `${t('notifySellerApproveWa')} ${item.title || ''} (${listingShareLink(id)})`;
        window.open(whatsappUrl(item.phone, item.title || '', msg), '_blank', 'noopener');
      }
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  window.adminRejectWithReason = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const item = state.listings.find(x => String(x.id) === id);
    if (!item) return;

    const choice = prompt(t('rejectReasonPrompt'), '1');
    if (choice === null) return;
    const reasonText = t('rejectReasons')[String(choice).trim()] || String(choice).trim();

    try {
      await db.updateListing(id, { is_approved: false, is_hidden: true, status: 'rejected' });
      await loadAndDisplayListings(state.search, state.category);
      if (item.phone) {
        const msg = `${t('notifySellerRejectWa')} ${reasonText} — (${item.title || ''})`;
        window.open(whatsappUrl(item.phone, item.title || '', msg), '_blank', 'noopener');
      }
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  window.adminToggleHideListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const item = state.listings.find(x => String(x.id) === id);
    const nextHidden = !Boolean(item?.is_hidden);
    try {
      await db.updateListing(id, {
        is_hidden: nextHidden,
        status: nextHidden ? 'hidden' : (item?.is_sold ? 'sold' : 'approved')
      });
      await loadAndDisplayListings(state.search, state.category);
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  window.adminToggleSoldListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const item = state.listings.find(x => String(x.id) === id);
    const nextSold = !Boolean(item?.is_sold);
    try {
      await db.updateListing(id, {
        is_sold: nextSold,
        status: nextSold ? 'sold' : 'approved'
      });
      await loadAndDisplayListings(state.search, state.category);
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  window.adminDeleteListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    if (!confirm(t('confirmDelete'))) return;
    try {
      if (typeof db?.deleteListing !== 'function') {
        throw new Error('db.deleteListing is not defined');
      }
      const result = await db.deleteListing(id);
      if (result && result.error) {
        throw new Error(result.error.message || 'Supabase delete failed');
      }
      state.listings = state.listings.filter(item => String(item.id) !== String(id));
      renderListings();
      await loadAndDisplayListings(state.search, state.category);
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  function ensureAdminFreePromoButton() {
    const banner = $('#adminBanner');
    if (!banner) return;
    let btn = $('#adminFreePromoToggleBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'adminFreePromoToggleBtn';
      btn.className = 'btn-primary';
      btn.style.marginInlineStart = '8px';
      banner.appendChild(btn);
      btn.addEventListener('click', () => {
        state.freePromoActive = !state.freePromoActive;
        try { localStorage.setItem(FREE_PROMO_KEY, state.freePromoActive ? '1' : '0'); } catch (_) {}
        syncFreePromoFormState();
        renderFreePromoBanner();
        updateAdminFreePromoButtonLabel();
      });
    }
    updateAdminFreePromoButtonLabel();
  }

  function updateAdminFreePromoButtonLabel() {
    const btn = $('#adminFreePromoToggleBtn');
    if (!btn) return;
    btn.textContent = state.freePromoActive
      ? `🎁 ${t('freePromoToggleOn')}`
      : `💳 ${t('freePromoToggleOff')}`;
  }

  function initAdminLock() {
    const lockBtn = $('#adminToggleBtn');
    const pinModal = $('#adminPinModal');
    const pinForm = $('#adminPinForm');
    const pinInput = $('#adminPasswordInput');
    const filterBtn = $('#adminFilterStatus');

    lockBtn?.addEventListener('click', () => {
      if (state.adminActive) {
        const banner = $('#adminBanner');
        banner?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (pinModal) {
        pinModal.classList.remove('hidden');
        pinModal.style.display = 'flex';
        pinInput?.focus();
      }
    });

    pinForm?.addEventListener('submit', async ev => {
      ev.preventDefault();
      const password = pinInput?.value || '';
      if (!password) return;

      try {
        const res = await fetch('/api/verify-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (!data?.valid) {
          alert(t('adminInvalid'));
          return;
        }

        state.adminActive = true;
        window.closeAdminPinModal();
        if (pinInput) pinInput.value = '';

        const banner = $('#adminBanner');
        if (banner) {
          banner.classList.remove('hidden');
          banner.style.display = 'flex';
          ensureAdminFreePromoButton();
        }
        syncFreePromoFormState();
        await loadAndDisplayListings(state.search, state.category);
      } catch (err) {
        alert(`${t('error')} (${err?.message || ''})`);
      }
    });

    filterBtn?.addEventListener('click', () => {
      const modes = ['all', 'pending', 'approved', 'hidden', 'sold'];
      const nextIdx = (modes.indexOf(state.adminFilterMode) + 1) % modes.length;
      state.adminFilterMode = modes[nextIdx];
      translateStaticPage();
      renderListings();
    });
  }

  window.closeAdminPinModal = function() {
    const modal = $('#adminPinModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  window.logoutAdmin = async function() {
    state.adminActive = false;
    state.adminFilterMode = 'all';
    if (state.quickFilter === 'expired' || state.quickFilter === 'reported') {
      state.quickFilter = 'all';
    }
    const banner = $('#adminBanner');
    if (banner) {
      banner.style.display = 'none';
      banner.classList.add('hidden');
    }
    syncFreePromoFormState();
    await loadAndDisplayListings(state.search, state.category);
  };

  window.openListingDetails = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    let item = state.listings.find(x => String(x.id) === id);

    if (!item && typeof db?.getListingById === 'function') {
      try {
        item = await db.getListingById(id);
      } catch (_) {}
    }
    if (!item) {
      alert(t('noResults'));
      return;
    }

    updateUrlParam('id', String(item.id));
    incrementListingViewCount(item);
    if (!state.revealedViewIds.includes(String(item.id))) {
      state.revealedViewIds.push(String(item.id));
    }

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
    const shareUrl = listingShareLink(item.id);
    const storeUrl = storeShareLink(item.store_name || '');
    const isSaved = state.savedIds.includes(String(item.id));
    const viewsCount = getListingViewsCount(item);
    const videoHtml = item.video_url
      ? `
        <div style="margin-top: 12px;">
          <video src="${safeUrl(item.video_url)}" controls playsinline style="width:100%; max-height:320px; border-radius:12px; background:#000;"></video>
        </div>
      `
      : '';

    body.innerHTML = `
      <h2>${escapeHtml(item.title || '')}</h2>
      <div class="modal-4d-stage">
        ${cartonHtml}
      </div>
      ${videoHtml}
      ${buildAdminControlsHtml(item)}
      <p><strong>${t('price')}:</strong> ${priceLabel(item)}</p>
      <p><strong>${t('location')}:</strong> ${escapeHtml(item.location || '')}</p>
      <p><strong>${t('category')}:</strong> ${categoryLabel(item.category)}</p>
      <p><strong>${t('viewsLabel')}:</strong> 👁️ ${viewsCount}</p>
      <p><strong>${t('store')}:</strong> <button type="button" class="store-link-btn" onclick="closeModal(); openStoreFront('${encodeURIComponent(String(item.store_name || ''))}')">${escapeHtml(item.store_name || '')}</button></p>
      <p><strong>${t('description')}:</strong></p>
      <p>${escapeHtml(item.description || '')}</p>
      <div style="margin-top: 16px; display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary" onclick="openEditListingWithPin('${encodeURIComponent(String(item.id))}')">
          ✏️ ${escapeHtml(t('editBtn'))}
        </button>
        <button type="button" class="btn-secondary" onclick="revealListingViews(event, '${encodeURIComponent(String(item.id))}')">
          👁️ ${escapeHtml(t('viewsLabel'))}: ${viewsCount}
        </button>
        <button type="button" class="btn-secondary" onclick="copyShareLink('${escapeHtml(shareUrl)}')">
          🔗 ${escapeHtml(t('shareAd'))}
        </button>
        <button type="button" class="btn-secondary" onclick="copyShareLink('${escapeHtml(storeUrl)}')">
          🏪 ${escapeHtml(t('share'))}
        </button>
        <button type="button" class="btn-secondary" onclick="toggleSaveListing('${encodeURIComponent(String(item.id))}')">
          ${isSaved ? '❤️ ' + escapeHtml(t('savedAd')) : '🤍 ' + escapeHtml(t('saveAd'))}
        </button>
        <button type="button" class="btn-secondary" onclick="reportListing('${encodeURIComponent(String(item.id))}')">
          🚩 ${escapeHtml(t('reportAd'))}
        </button>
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

  /* تعديل المحتوى الكتابي فقط عبر كلمة السر الرباعية (4 أرقام) دون المساس بالصور أو الفيديو */
  window.openEditListingWithPin = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    let item = state.listings.find(x => String(x.id) === id);
    if (!item && typeof db?.getListingById === 'function') {
      try {
        item = await db.getListingById(id);
      } catch (_) {}
    }
    if (!item) return;

    const enteredPin = prompt(t('enterEditPin'));
    if (enteredPin === null) return;

    const cleanPin = String(enteredPin).trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      alert(t('pinInvalid'));
      return;
    }

    const storedPin = String(item.pin_code || item.pin || '').trim();
    if (!storedPin || cleanPin !== storedPin) {
      alert(t('wrongEditPin'));
      return;
    }

    let editModal = $('#pinTextEditModal');
    if (!editModal) {
      editModal = document.createElement('div');
      editModal.id = 'pinTextEditModal';
      editModal.className = 'custom-overlay-modal';
      document.body.appendChild(editModal);
    }

    editModal.innerHTML = `
      <div class="custom-overlay-card">
        <h3>✏️ ${escapeHtml(t('editModalTitle'))}</h3>
        <p style="font-size:0.85rem; color:var(--text-muted);">${escapeHtml(t('editModalNote'))}</p>
        <form id="pinTextEditForm">
          <div class="form-group">
            <label>${escapeHtml(t('title'))} *</label>
            <input type="text" id="editTxtTitle" value="${escapeHtml(item.title || '')}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('store'))} *</label>
            <input type="text" id="editTxtStore" value="${escapeHtml(item.store_name || '')}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('category'))} *</label>
            <input type="text" id="editTxtCategory" value="${escapeHtml(item.category || '')}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('location'))} *</label>
            <input type="text" id="editTxtLocation" value="${escapeHtml(item.location || '')}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('price'))}</label>
            <input type="number" step="any" id="editTxtPrice" value="${item.price ?? ''}">
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('currency'))}</label>
            <input type="text" id="editTxtCurrency" value="${escapeHtml(item.currency || 'USD')}">
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" id="editTxtNegotiable" ${item.is_negotiable ? 'checked' : ''}>
              ${escapeHtml(t('negotiable'))}
            </label>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('phone'))} *</label>
            <input type="text" id="editTxtPhone" value="${escapeHtml(item.phone || '')}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('description'))} *</label>
            <textarea id="editTxtDesc" rows="4" required>${escapeHtml(item.description || '')}</textarea>
          </div>
          <div style="display:flex; gap:8px; margin-top:12px;">
            <button type="submit" class="btn-primary btn-block">${escapeHtml(t('saveChangesBtn'))}</button>
            <button type="button" class="btn-secondary" id="closePinEditBtn">✕</button>
          </div>
        </form>
      </div>
    `;

    editModal.style.display = 'flex';
    $('#closePinEditBtn', editModal)?.addEventListener('click', () => {
      editModal.style.display = 'none';
    });

    $('#pinTextEditForm', editModal)?.addEventListener('submit', async ev => {
      ev.preventDefault();
      const priceRaw = $('#editTxtPrice', editModal).value.trim();
      const textOnlyPayload = {
        title: $('#editTxtTitle', editModal).value.trim(),
        store_name: $('#editTxtStore', editModal).value.trim(),
        category: $('#editTxtCategory', editModal).value.trim(),
        location: $('#editTxtLocation', editModal).value.trim(),
        price: priceRaw === '' ? null : Number(priceRaw),
        currency: $('#editTxtCurrency', editModal).value.trim() || 'USD',
        is_negotiable: Boolean($('#editTxtNegotiable', editModal).checked),
        phone: $('#editTxtPhone', editModal).value.trim(),
        description: $('#editTxtDesc', editModal).value.trim()
      };

      try {
        await db.updateListing(id, textOnlyPayload);
        editModal.style.display = 'none';
        alert(t('editSuccess'));
        await loadAndDisplayListings(state.search, state.category);
      } catch (err) {
        alert(`${t('error')} (${err?.message || ''})`);
      }
    });
  };

  function initSearchAndFilters() {
    const search = $('#searchInput');
    const sort = $('#sortFilter');

    const triggerSearch = event => {
      state.search = event?.target?.value ?? (search ? search.value : '');
      renderListings();
    };

    if (search) {
      search.addEventListener('input', triggerSearch);
      search.addEventListener('keyup', triggerSearch);
      search.addEventListener('search', triggerSearch);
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

  function ensureAddFormExtraFields() {
    const form = $('#addListingForm');
    if (!form) return;

    const pinInput = $('#pinCode');
    if (pinInput) {
      pinInput.maxLength = 4;
      pinInput.pattern = '\\d{4}';
      pinInput.inputMode = 'numeric';
      pinInput.placeholder = '1234';
    }

    if (!$('#storePassGroup')) {
      const storeInput = $('#storeName');
      const storeParent = storeInput?.closest('.form-group') || storeInput?.parentElement;
      if (storeParent) {
        const group = document.createElement('div');
        group.id = 'storePassGroup';
        group.className = 'form-group';
        group.innerHTML = `
          <label for="storeReservationPass">🔐 ${escapeHtml(t('storePass'))} *</label>
          <input type="password" id="storeReservationPass" required placeholder="****">
          <small style="display:block; color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('storeZoneHint'))}</small>
        `;
        storeParent.insertAdjacentElement('afterend', group);
      }
    } else {
      const lbl = $('label[for="storeReservationPass"]');
      if (lbl) lbl.textContent = `🔐 ${t('storePass')} *`;
    }

    if (!$('#storeRecoveryGroup')) {
      const passGroup = $('#storePassGroup');
      if (passGroup) {
        const recGroup = document.createElement('div');
        recGroup.id = 'storeRecoveryGroup';
        recGroup.className = 'form-group';
        recGroup.innerHTML = `
          <label for="storeRecoveryWord">🗝️ ${escapeHtml(t('recoveryWord'))} *</label>
          <input type="text" id="storeRecoveryWord" placeholder="${escapeHtml(t('recoveryWord'))}">
          <small style="display:block; color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('recoveryWordHint'))}</small>
          <button type="button" class="btn-secondary" style="margin-top:6px;" onclick="openStorePasswordRecoveryModal()">
            📱 ${escapeHtml(t('recoverPassBtn'))}
          </button>
        `;
        passGroup.insertAdjacentElement('afterend', recGroup);
      }
    } else {
      const rLbl = $('label[for="storeRecoveryWord"]');
      if (rLbl) rLbl.textContent = `🗝️ ${t('recoveryWord')} *`;
      const rBtn = $('button[onclick*="openStorePasswordRecoveryModal"]');
      if (rBtn) rBtn.textContent = `📱 ${t('recoverPassBtn')}`;
    }

    // 1. إضافة خيار الاختيار بين رفع صورة واحدة وبين الصورة الرباعية
    const mainInput = $('#imageFile');
    const imageAnchor = mainInput?.closest('.form-group') || mainInput;
    if (imageAnchor && !$('#imageUploadModeSelector')) {
      const modeBox = document.createElement('div');
      modeBox.id = 'imageUploadModeSelector';
      modeBox.className = 'form-group';
      modeBox.innerHTML = `
        <label style="display:block; font-weight:700; margin-bottom:6px;">🖼️ ${escapeHtml(t('imageModeLabel'))}</label>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="qf-pill ${state.imageUploadMode === 'four' ? 'active' : ''}" data-img-mode="four">
            📐 ${escapeHtml(t('fourSidesOption'))}
          </button>
          <button type="button" class="qf-pill ${state.imageUploadMode === 'single' ? 'active' : ''}" data-img-mode="single">
            🖼️ ${escapeHtml(t('singleImageOption'))}
          </button>
        </div>
      `;
      imageAnchor.insertAdjacentElement('beforebegin', modeBox);

      $$('[data-img-mode]', modeBox).forEach(btn => {
        btn.addEventListener('click', () => {
          state.imageUploadMode = btn.dataset.imgMode === 'single' ? 'single' : 'four';
          $$('[data-img-mode]', modeBox).forEach(b => b.classList.toggle('active', b === btn));
          renderFourSidesInputs();
          renderImagePreviews();
        });
      });
    } else if ($('#imageUploadModeSelector')) {
      const modeBox = $('#imageUploadModeSelector');
      const lbl = $('label', modeBox);
      if (lbl) lbl.textContent = `🖼️ ${t('imageModeLabel')}`;
      $$('[data-img-mode]', modeBox).forEach(btn => {
        const m = btn.dataset.imgMode;
        btn.classList.toggle('active', state.imageUploadMode === m);
        btn.textContent = m === 'single' ? `🖼️ ${t('singleImageOption')}` : `📐 ${t('fourSidesOption')}`;
      });
    }

    if (!$('#videoUploadGroup')) {
      const grid = $('#fourSidesPickerGrid') || $('#singleImagePickerBox') || $('#imageFile');
      const anchor = grid?.closest('.form-group') || grid;
      if (anchor) {
        const vGroup = document.createElement('div');
        vGroup.id = 'videoUploadGroup';
        vGroup.className = 'form-group';
        vGroup.innerHTML = `
          <label for="videoFile">🎬 ${escapeHtml(t('videoLabel'))}</label>
          <input type="file" id="videoFile" accept="video/*">
          <div id="videoPreview" class="hidden" style="margin-top:8px;"></div>
        `;
        anchor.insertAdjacentElement('afterend', vGroup);
        initVideoPicker();
      }
    } else {
      const vLbl = $('label[for="videoFile"]');
      if (vLbl) vLbl.textContent = `🎬 ${t('videoLabel')}`;
    }
  }

  function initVideoPicker() {
    const videoInput = $('#videoFile');
    const videoPreview = $('#videoPreview');
    if (!videoInput || videoInput.dataset.videoBound === '1') return;
    videoInput.dataset.videoBound = '1';

    videoInput.addEventListener('change', () => {
      const file = videoInput.files?.[0];
      if (state.videoPreviewUrl) {
        try { URL.revokeObjectURL(state.videoPreviewUrl); } catch (_) {}
        state.videoPreviewUrl = '';
      }
      state.selectedVideo = null;

      if (!file) {
        if (videoPreview) {
          videoPreview.innerHTML = '';
          videoPreview.classList.add('hidden');
        }
        return;
      }

      if (!file.type.startsWith('video/')) {
        alert(t('invalidVideo'));
        videoInput.value = '';
        return;
      }

      const tempUrl = URL.createObjectURL(file);
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.src = tempUrl;

      probe.onloadedmetadata = () => {
        // 2. إتاحة رفع فيديو حتى 50 ثانية للزوار والمشرف
        if (probe.duration > 50.5) {
          URL.revokeObjectURL(tempUrl);
          videoInput.value = '';
          state.selectedVideo = null;
          if (videoPreview) {
            videoPreview.innerHTML = '';
            videoPreview.classList.add('hidden');
          }
          alert(t('videoTooLong'));
          return;
        }
        state.selectedVideo = file;
        state.videoPreviewUrl = tempUrl;
        if (videoPreview) {
          videoPreview.classList.remove('hidden');
          videoPreview.innerHTML = `
            <video src="${tempUrl}" controls playsinline style="width:100%; max-height:200px; border-radius:10px;"></video>
          `;
        }
      };

      probe.onerror = () => {
        URL.revokeObjectURL(tempUrl);
        videoInput.value = '';
        alert(t('invalidVideo'));
      };
    });
  }

  function renderFourSidesInputs() {
    const mainInput = $('#imageFile');
    if (!mainInput) return;

    mainInput.classList.add('hidden');
    mainInput.required = false;

    let grid = $('#fourSidesPickerGrid');
    if (!grid) {
      grid = document.createElement('div');
      grid.id = 'fourSidesPickerGrid';
      grid.className = 'four-sides-grid';
      mainInput.insertAdjacentElement('afterend', grid);
    }

    let singleBox = $('#singleImagePickerBox');
    if (!singleBox) {
      singleBox = document.createElement('div');
      singleBox.id = 'singleImagePickerBox';
      singleBox.className = 'side-picker-box';
      singleBox.style.marginTop = '8px';
      grid.insertAdjacentElement('afterend', singleBox);
    }

    if (state.imageUploadMode === 'single') {
      grid.classList.add('hidden');
      grid.style.display = 'none';
      singleBox.classList.remove('hidden');
      singleBox.style.display = 'flex';

      singleBox.innerHTML = `
        <label for="singleImageInput">${escapeHtml(t('singleImageLabel'))} *</label>
        <input
          type="file"
          id="singleImageInput"
          accept="image/*"
        />
        ${state.singleImagePreviewUrl ? `
          <div class="side-thumb-wrap">
            <img src="${state.singleImagePreviewUrl}" alt="${escapeHtml(t('singleImageLabel'))}">
          </div>
          <button type="button" class="remove-image-btn" id="clearSingleImageBtn">
            ✕ ${escapeHtml(t('remove'))}
          </button>
        ` : ''}
      `;

      $('#singleImageInput', singleBox)?.addEventListener('change', ev => {
        const file = ev.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          alert(t('invalidImage'));
          ev.target.value = '';
          return;
        }
        if (state.singleImagePreviewUrl) {
          try { URL.revokeObjectURL(state.singleImagePreviewUrl); } catch (_) {}
        }
        state.singleImageFile = file;
        state.singleImagePreviewUrl = URL.createObjectURL(file);
        state.selectedImages = [file];
        renderFourSidesInputs();
        renderImagePreviews();
      });

      $('#clearSingleImageBtn', singleBox)?.addEventListener('click', () => {
        if (state.singleImagePreviewUrl) {
          try { URL.revokeObjectURL(state.singleImagePreviewUrl); } catch (_) {}
        }
        state.singleImageFile = null;
        state.singleImagePreviewUrl = '';
        state.selectedImages = [];
        renderFourSidesInputs();
        renderImagePreviews();
      });
      return;
    }

    singleBox.classList.add('hidden');
    singleBox.style.display = 'none';
    grid.classList.remove('hidden');
    grid.style.display = 'grid';

    const sideLabels = [t('side1'), t('side2'), t('side3'), t('side4')];

    grid.innerHTML = sideLabels.map((label, idx) => {
      const previewUrl = state.anglePreviewUrls[idx];
      return `
        <div class="side-picker-box">
          <label for="sideInput${idx}">${escapeHtml(label)} *</label>
          <input
            type="file"
            id="sideInput${idx}"
            data-side-idx="${idx}"
            accept="image/*"
          />
          ${previewUrl ? `
            <div class="side-thumb-wrap">
              <img src="${previewUrl}" alt="${escapeHtml(label)}">
            </div>
            <button type="button" class="remove-image-btn" data-clear-side="${idx}">
              ✕ ${escapeHtml(t('remove'))}
            </button>
          ` : ''}
        </div>
      `;
    }).join('');

    $$('[data-side-idx]', grid).forEach(input => {
      input.addEventListener('change', () => {
        const idx = Number(input.dataset.sideIdx);
        const file = input.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
          alert(t('invalidImage'));
          input.value = '';
          return;
        }

        if (state.anglePreviewUrls[idx]) {
          try { URL.revokeObjectURL(state.anglePreviewUrls[idx]); } catch (_) {}
        }

        state.angleFiles[idx] = file;
        state.anglePreviewUrls[idx] = URL.createObjectURL(file);
        state.selectedImages = state.angleFiles.filter(Boolean);
        renderFourSidesInputs();
        renderImagePreviews();
      });
    });

    $$('[data-clear-side]', grid).forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.clearSide);
        if (state.anglePreviewUrls[idx]) {
          try { URL.revokeObjectURL(state.anglePreviewUrls[idx]); } catch (_) {}
        }
        state.angleFiles[idx] = null;
        state.anglePreviewUrls[idx] = '';
        state.selectedImages = state.angleFiles.filter(Boolean);
        renderFourSidesInputs();
        renderImagePreviews();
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
    renderFourSidesInputs();
  }

  function initInvoicePicker() {
    const invoiceInput = $('#invoiceFile');
    const invoicePreview = $('#invoicePreview');
    if (!invoiceInput) return;

    invoiceInput.addEventListener('change', () => {
      const file = invoiceInput.files?.[0];
      if (state.invoicePreviewUrl) {
        try { URL.revokeObjectURL(state.invoicePreviewUrl); } catch (_) {}
        state.invoicePreviewUrl = '';
      }
      if (!file) {
        state.selectedInvoice = null;
        if (invoicePreview) {
          invoicePreview.innerHTML = '';
          invoicePreview.classList.add('hidden');
        }
        return;
      }
      if (!file.type.startsWith('image/')) {
        alert(t('invalidImage'));
        invoiceInput.value = '';
        return;
      }
      state.selectedInvoice = file;
      state.invoicePreviewUrl = URL.createObjectURL(file);
      if (invoicePreview) {
        invoicePreview.classList.remove('hidden');
        invoicePreview.innerHTML = `<img src="${state.invoicePreviewUrl}" alt="${escapeHtml(t('invoicePreviewAlt'))}">`;
      }
    });
  }

  function updateFeePreview() {
    const select = $('#listingDuration');
    const hint = $('#feePreviewText');
    if (!select || !hint) return;
    if (state.adminActive || state.freePromoActive) {
      hint.textContent = t('freePromoBadge');
      return;
    }
    const isMonth = select.value === 'month';
    hint.textContent = isMonth ? t('feeMonthText') : t('feeWeekText');
  }

  function renderImagePreviews() {
    const preview = $('#imagePreview');
    if (!preview) return;

    revokePreviewUrls();

    if (state.imageUploadMode === 'single') {
      if (!state.singleImageFile) {
        preview.innerHTML = '';
        preview.classList.add('hidden');
        return;
      }
      const singleUrl = URL.createObjectURL(state.singleImageFile);
      state.previewBlobUrls.push(singleUrl);
      preview.classList.remove('hidden');
      preview.innerHTML = `
        <p class="preview-heading">${escapeHtml(t('singleImageLabel'))} (1/1)</p>
        <div class="side-thumb-wrap" style="max-width:260px;">
          <img src="${singleUrl}" alt="${escapeHtml(t('singleImageLabel'))}">
        </div>
      `;
      return;
    }

    const activeFiles = state.angleFiles.filter(Boolean);
    if (!activeFiles.length) {
      preview.innerHTML = '';
      preview.classList.add('hidden');
      return;
    }

    const blobUrls = activeFiles.map(file => {
      const url = URL.createObjectURL(file);
      state.previewBlobUrls.push(url);
      return url;
    });

    preview.classList.remove('hidden');
    preview.innerHTML = `
      <p class="preview-heading">${t('selected')} (${activeFiles.length}/4)</p>
      ${buildCarton4DHtml(blobUrls, t('image'), 'uploadCartonPreview')}
    `;

    bindCarton4D(preview);
  }

  function showPostUploadNotice(durationLabel, feeAmount) {
    const modal = $('#postUploadModal');
    const body = $('#postUploadBody');
    const cfg = getCfg();

    if (state.adminActive || state.freePromoActive) {
      const freeMsg = `${t('freePromoBanner')}\n${t('postUploadWelcome')}`;
      if (!modal || !body) {
        alert(freeMsg);
        return;
      }
      body.innerHTML = `
        <div class="post-upload-card">
          <h3>✅ ${escapeHtml(t('postUploadTitle'))}</h3>
          <div class="post-upload-welcome">${escapeHtml(t('freePromoBanner'))}</div>
          <div class="post-upload-welcome">${escapeHtml(t('postUploadWelcome'))}</div>
          <button type="button" class="btn-primary btn-block" onclick="closePostUploadModal()">${escapeHtml(t('okBtn'))}</button>
        </div>
      `;
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
      return;
    }

    if (!modal || !body) {
      alert(
        `${t('postUploadBody')} (${durationLabel}: $${feeAmount})\n` +
        `${t('postUpload5Min')}\n` +
        `${t('postUploadWelcome')}\n` +
        `${t('paymentNumberLabel')} ${cfg.PAYMENT_NUMBER} | ${t('paymentNameLabel')} ${cfg.PAYMENT_NAME}`
      );
      return;
    }

    body.innerHTML = `
      <div class="post-upload-card">
        <h3>✅ ${escapeHtml(t('postUploadTitle'))}</h3>
        <p>
          <strong>${escapeHtml(t('postUploadBody'))}</strong> (${escapeHtml(durationLabel)} — $${escapeHtml(feeAmount)})
        </p>
        <div class="post-upload-urgent">
          ⏳ ${escapeHtml(t('postUpload5Min'))}
        </div>
        <div class="post-upload-welcome">
          ${escapeHtml(t('postUploadWelcome'))}
        </div>
        <div class="payment-account-card">
          <div><strong>${escapeHtml(t('paymentNumberLabel'))}</strong> <span dir="ltr">${escapeHtml(cfg.PAYMENT_NUMBER)}</span></div>
          <div><strong>${escapeHtml(t('paymentNameLabel'))}</strong> <span>${escapeHtml(cfg.PAYMENT_NAME)}</span></div>
        </div>
        <button type="button" class="btn-primary btn-block" onclick="closePostUploadModal()">${escapeHtml(t('okBtn'))}</button>
      </div>
    `;
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }

  window.closePostUploadModal = function() {
    const modal = $('#postUploadModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
    scrollResultsToTop();
  };

  function validateOrReserveStoreName(storeName, storePass, recoveryWord = '', phoneVal = '') {
    const normalizedStore = normalizeText(storeName);
    const registry = loadStoreRegistryMerged();
    const existingEntry = registry[normalizedStore];

    const existsInListings = state.listings.some(
      item => normalizeText(item.store_name) === normalizedStore
    );

    if (existingEntry) {
      if (String(storePass || '') !== String(existingEntry.password || '')) {
        return { ok: false, reason: t('storeReservedError') };
      }
      if (recoveryWord && !existingEntry.recoveryWord) {
        existingEntry.recoveryWord = String(recoveryWord).trim();
        if (phoneVal) existingEntry.phone = String(phoneVal).trim();
        registry[normalizedStore] = existingEntry;
        saveStoreRegistryMerged(registry);
      }
      return { ok: true };
    }

    if (existsInListings && state.verifiedStoreName !== normalizedStore) {
      return { ok: false, reason: t('storeReservedError') };
    }

    const recWord = String(recoveryWord || $('#storeRecoveryWord')?.value || '').trim();
    if (!recWord) {
      return { ok: false, reason: t('recoveryWordRequired'), focusRecovery: true };
    }

    registry[normalizedStore] = {
      storeName: storeName,
      password: String(storePass || ''),
      phone: String(phoneVal || '').trim(),
      recoveryWord: recWord
    };
    saveStoreRegistryMerged(registry);
    state.verifiedStoreName = normalizedStore;
    state.verifiedStorePassword = String(storePass || '');
    return { ok: true };
  }

  window.openStorePasswordRecoveryModal = function() {
    let modal = $('#storeRecoveryModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'storeRecoveryModal';
      modal.className = 'custom-overlay-modal';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="custom-overlay-card">
        <h3>🗝️ ${escapeHtml(t('recoverPassTitle'))}</h3>
        <p style="font-size:0.85rem; color:var(--text-muted);">${escapeHtml(t('recoverPassSub'))}</p>
        <form id="storeRecoveryForm">
          <div class="form-group">
            <label>${escapeHtml(t('phone'))} *</label>
            <input type="text" id="recoverPhoneInput" required placeholder="25290...">
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('recoveryWord'))} *</label>
            <input type="text" id="recoverWordInput" required placeholder="${escapeHtml(t('recoveryWord'))}">
          </div>
          <div id="recoverResultBox" style="margin:10px 0; font-weight:700;"></div>
          <div style="display:flex; gap:8px; margin-top:12px;">
            <button type="submit" class="btn-primary btn-block">${escapeHtml(t('recoverSubmitBtn'))}</button>
            <button type="button" class="btn-secondary" id="closeStoreRecoveryBtn">✕</button>
          </div>
        </form>
      </div>
    `;

    modal.style.display = 'flex';

    $('#closeStoreRecoveryBtn', modal)?.addEventListener('click', () => {
      modal.style.display = 'none';
    });

    $('#storeRecoveryForm', modal)?.addEventListener('submit', ev => {
      ev.preventDefault();
      const phoneInput = $('#recoverPhoneInput', modal).value.trim().replace(/\D/g, '');
      const wordInput = normalizeText($('#recoverWordInput', modal).value.trim());
      const resultBox = $('#recoverResultBox', modal);
      const registry = loadStoreRegistryMerged();

      const matchedEntry = Object.values(registry).find(entry => {
        if (!entry) return false;
        const entryPhone = String(entry.phone || '').replace(/\D/g, '');
        const entryWord = normalizeText(entry.recoveryWord || '');
        const phoneMatch = phoneInput && entryPhone && (entryPhone === phoneInput || entryPhone.endsWith(phoneInput) || phoneInput.endsWith(entryPhone));
        const wordMatch = wordInput && entryWord && entryWord === wordInput;
        return Boolean(phoneMatch && wordMatch);
      });

      if (!matchedEntry) {
        if (resultBox) {
          resultBox.style.color = '#dc2626';
          resultBox.textContent = t('recoverNotFound');
        }
        return;
      }

      if (resultBox) {
        resultBox.style.color = '#059669';
        resultBox.innerHTML = `
          <div>${escapeHtml(t('recoverFoundPrefix'))}</div>
          <div style="margin-top:6px; padding:8px; border-radius:8px; background:rgba(16,185,129,0.12);">
            🏪 ${escapeHtml(matchedEntry.storeName)} — 🔑 <span dir="ltr">${escapeHtml(matchedEntry.password)}</span>
          </div>
        `;
      }

      if ($('#storeName')) $('#storeName').value = matchedEntry.storeName || '';
      if ($('#storeReservationPass')) $('#storeReservationPass').value = matchedEntry.password || '';
      if ($('#zoneExistingStoreInput')) $('#zoneExistingStoreInput').value = matchedEntry.storeName || '';
      if ($('#zoneExistingPassInput')) $('#zoneExistingPassInput').value = matchedEntry.password || '';
    });
  };

  window.handlePublishSubmit = async function(event) {
    event.preventDefault();
    const form = $('#addListingForm');
    const submit = $('#submitBtn');
    if (state.loading) return;

    const val = id => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : '';
    };

    const storeNameVal = val('storeName');
    const storePassVal = val('storeReservationPass');
    const storeRecWordVal = val('storeRecoveryWord');
    const phoneVal = val('phone');
    const storeCheck = validateOrReserveStoreName(storeNameVal, storePassVal, storeRecWordVal, phoneVal);
    if (!storeCheck.ok) {
      alert(storeCheck.reason);
      if (storeCheck.focusRecovery) {
        $('#storeRecoveryWord')?.focus();
      } else {
        $('#storeName')?.focus();
      }
      return;
    }

    const pinVal = val('pinCode');
    if (!/^\d{4}$/.test(pinVal)) {
      alert(t('pinInvalid'));
      $('#pinCode')?.focus();
      return;
    }

    let filesToUpload = [];
    if (state.imageUploadMode === 'single') {
      if (!state.singleImageFile) {
        alert(t('singleImageRequired'));
        $('#singleImageInput')?.click();
        return;
      }
      filesToUpload = [state.singleImageFile];
    } else {
      const fourSideFiles = state.angleFiles.filter(Boolean);
      if (fourSideFiles.length < 4) {
        alert(t('imageRequired'));
        const firstEmptyIdx = state.angleFiles.findIndex(f => !f);
        const targetInput = $(`#sideInput${firstEmptyIdx >= 0 ? firstEmptyIdx : 0}`);
        targetInput?.click();
        return;
      }
      filesToUpload = fourSideFiles;
    }

    // المشرف معفى من طلب رفع الفاتورة
    if (!state.adminActive && !state.freePromoActive && !state.selectedInvoice) {
      alert(t('invoiceRequired'));
      const invInput = $('#invoiceFile');
      invInput?.click();
      return;
    }

    state.loading = true;
    if (submit) {
      submit.disabled = true;
      submit.textContent = t('publishing');
    }

    try {
      const imageUrls = [];
      for (const file of filesToUpload) {
        const url = await db.uploadImage(file);
        if (url) imageUrls.push(url);
      }
      if (!imageUrls.length) throw new Error(t('imageError'));

      let videoUrl = '';
      if (state.selectedVideo) {
        if (typeof db.uploadFile === 'function') {
          videoUrl = await db.uploadFile(state.selectedVideo);
        } else {
          videoUrl = await db.uploadImage(state.selectedVideo);
        }
      }

      let invoiceUrl = '';
      if (state.selectedInvoice) {
        invoiceUrl = await db.uploadImage(state.selectedInvoice);
      }

      const durationType = val('listingDuration') || 'week';
      const isMonth = durationType === 'month';
      const isExemptFromFee = Boolean(state.adminActive || state.freePromoActive);
      const feeAmount = isExemptFromFee ? 0 : (isMonth ? 5 : 3);
      const durationLabel = isMonth
        ? (state.language === 'ar' ? 'شهر' : state.language === 'so' ? 'Bil' : '1 Month')
        : (state.language === 'ar' ? 'أسبوع' : state.language === 'so' ? 'Usbuuc' : '1 Week');
      const expiresAt = new Date(
        Date.now() + (isMonth ? 30 : 7) * 24 * 60 * 60 * 1000
      ).toISOString();

      const priceValue = val('price');
      const listingData = {
        title: val('title'),
        store_name: storeNameVal,
        category: val('category'),
        location: val('location'),
        price: priceValue === '' ? null : Number(priceValue),
        currency: val('currency') || 'USD',
        is_negotiable: Boolean($('#isNegotiable')?.checked),
        phone: phoneVal,
        description: val('description'),
        pin_code: pinVal,
        image_url: imageUrls[0],
        image_urls: imageUrls,
        video_url: videoUrl || null,
        duration_type: durationType,
        fee_amount: feeAmount,
        is_free_promo: isExemptFromFee,
        invoice_url: invoiceUrl || null,
        expires_at: expiresAt,
        status: isExemptFromFee ? 'approved' : 'pending',
        is_approved: isExemptFromFee,
        is_hidden: false,
        is_sold: false
      };

      await db.createListing(listingData);

      if (form) form.reset();
      if (state.singleImagePreviewUrl) {
        try { URL.revokeObjectURL(state.singleImagePreviewUrl); } catch (_) {}
        state.singleImagePreviewUrl = '';
      }
      state.singleImageFile = null;
      state.anglePreviewUrls.forEach(url => {
        if (url) {
          try { URL.revokeObjectURL(url); } catch (_) {}
        }
      });
      state.angleFiles = [null, null, null, null];
      state.anglePreviewUrls = ['', '', '', ''];
      state.selectedImages = [];
      state.selectedInvoice = null;
      if (state.invoicePreviewUrl) {
        try { URL.revokeObjectURL(state.invoicePreviewUrl); } catch (_) {}
        state.invoicePreviewUrl = '';
      }
      if (state.videoPreviewUrl) {
        try { URL.revokeObjectURL(state.videoPreviewUrl); } catch (_) {}
        state.videoPreviewUrl = '';
      }
      state.selectedVideo = null;
      $('#invoicePreview')?.classList.add('hidden');
      $('#videoPreview')?.classList.add('hidden');
      renderFourSidesInputs();
      renderImagePreviews();
      updateFeePreview();
      closeAddModal();

      showPostUploadNotice(durationLabel, feeAmount);

      if (document.body.dataset.page === 'add-listing') {
        setTimeout(() => { location.href = 'index.html'; }, 3500);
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

  function openStoreOnboardingModal(onDone) {
    let modal = $('#storeOnboardingModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'storeOnboardingModal';
      modal.className = 'custom-overlay-modal';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="custom-overlay-card">
        <h3>📘 ${escapeHtml(t('onboardingTitle'))}</h3>
        <p style="line-height:1.6;">${escapeHtml(t('onboardingGuide'))}</p>
        <div id="storeZoneStepBox" style="margin-top:12px; display:flex; flex-direction:column; gap:8px;">
          <button type="button" class="btn-primary btn-block" id="btnExistingStoreZone">
            🔐 ${escapeHtml(t('onboardingExistingBtn'))}
          </button>
          <button type="button" class="btn-secondary btn-block" id="btnNewStoreZone">
            🏪 ${escapeHtml(t('onboardingNewBtn'))}
          </button>
          <button type="button" class="btn-secondary btn-block" id="btnRecoverStorePassZone">
            🗝️ ${escapeHtml(t('recoverPassBtn'))}
          </button>
        </div>
      </div>
    `;

    modal.style.display = 'flex';

    $('#btnRecoverStorePassZone', modal)?.addEventListener('click', () => {
      window.openStorePasswordRecoveryModal();
    });

    const finishOnboarding = (storeName = '', storePass = '') => {
      state.onboardingCompleted = true;
      try { localStorage.setItem(ONBOARDING_DONE_KEY, '1'); } catch (_) {}
      modal.style.display = 'none';
      if (typeof onDone === 'function') onDone(storeName, storePass);
    };

    $('#btnNewStoreZone', modal)?.addEventListener('click', () => {
      finishOnboarding('', '');
    });

    $('#btnExistingStoreZone', modal)?.addEventListener('click', () => {
      const box = $('#storeZoneStepBox', modal);
      if (!box) return;
      box.innerHTML = `
        <div class="form-group">
          <label>${escapeHtml(t('store'))}</label>
          <input type="text" id="zoneExistingStoreInput" required>
        </div>
        <div class="form-group">
          <label>${escapeHtml(t('storePass'))}</label>
          <input type="password" id="zoneExistingPassInput" required>
        </div>
        <button type="button" class="btn-primary btn-block" id="btnConfirmExistingZone">
          ✅ ${escapeHtml(t('okBtn'))}
        </button>
        <button type="button" class="btn-secondary btn-block" id="btnRecoverFromExistingZone">
          🗝️ ${escapeHtml(t('recoverPassBtn'))}
        </button>
      `;
      $('#btnRecoverFromExistingZone', box)?.addEventListener('click', () => {
        window.openStorePasswordRecoveryModal();
      });
      $('#btnConfirmExistingZone', box)?.addEventListener('click', () => {
        const sName = $('#zoneExistingStoreInput', box).value.trim();
        const sPass = $('#zoneExistingPassInput', box).value;
        const norm = normalizeText(sName);
        const reg = loadStoreRegistryMerged()[norm];
        if (!reg || String(reg.password) !== String(sPass)) {
          alert(t('storeReservedError'));
          return;
        }
        state.verifiedStoreName = norm;
        state.verifiedStorePassword = String(sPass);
        finishOnboarding(sName, sPass);
      });
    });
  }

  window.openAddModal = function() {
    const showModalNow = (prefillStore = '', prefillPass = '') => {
      const modal = $('#addModal');
      if (modal) {
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
        ensureAddFormExtraFields();
        renderFourSidesInputs();
        updateFeePreview();
        syncFreePromoFormState();
        if (prefillStore && $('#storeName')) $('#storeName').value = prefillStore;
        if (prefillPass && $('#storeReservationPass')) $('#storeReservationPass').value = prefillPass;
      } else {
        location.href = 'add-listing.html';
      }
    };

    if (!state.onboardingCompleted) {
      openStoreOnboardingModal((sName, sPass) => showModalNow(sName, sPass));
      return;
    }
    showModalNow();
  };

  window.closeAddModal = function() {
    const modal = $('#addModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
    scrollResultsToTop();
  };

  window.closeModal = function() {
    const modal = $('#detailModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
    updateUrlParam('id', '');
    scrollResultsToTop();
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
    const url = state.storeFilter ? storeShareLink(state.storeFilter) : location.href;
    window.copyShareLink(url);
  };

  window.exitStoreFilter = function() {
    state.category = '';
    state.search = '';
    state.storeFilter = '';
    state.quickFilter = 'all';
    const search = $('#searchInput');
    if (search) search.value = '';
    syncStoreBanner();
    updateUrlParam('store', '');
    $$('#categoryPills .pill').forEach(button => {
      button.classList.toggle('active', button.dataset.cat === 'الكل');
    });
    loadAndDisplayListings('', '').then(() => scrollResultsToTop());
  };

  document.addEventListener('DOMContentLoaded', async () => {
    injectCartonStyles();
    loadStoreRegistryMerged();

    try {
      const saved = localStorage.getItem('iskaiibi_language');
      state.language = LANG[saved] ? saved : 'en';
    } catch (_) {
      state.language = 'en';
    }

    initTheme();
    initSearchAndFilters();
    initAdminLock();
    initMultipleImagePicker();
    initInvoicePicker();
    $('#listingDuration')?.addEventListener('change', updateFeePreview);

    const params = new URLSearchParams(window.location.search);
    const storeParam = params.get('store');
    if (storeParam) {
      state.storeFilter = storeParam.trim();
    }

    translateStaticPage();
    syncStoreBanner();

    if ($('#listingsGrid')) {
      await loadAndDisplayListings();
    }

    const targetId = params.get('id');
    if (targetId) {
      await window.openListingDetails(encodeURIComponent(targetId));
    }
  });
})();
