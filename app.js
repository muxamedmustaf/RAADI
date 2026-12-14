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

  const listingViewRequests = new Map();
  let sessionStoreCache = Object.create(null);
  let sessionVisitorId = '';

  function getCfg() {
    const base = typeof window !== 'undefined' && typeof window.CONFIG !== 'undefined' && window.CONFIG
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

  async function ensureCloudConfigReady() {
    let cfg = getCfg();
    if ((!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) && typeof initSupabaseClient === 'function') {
      try {
        await initSupabaseClient();
      } catch (_) {}
      cfg = getCfg();
    }
    return cfg;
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
    const cfg = await ensureCloudConfigReady();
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
    const cfg = await ensureCloudConfigReady();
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

  function ensureInterFileBridge() {
    const defaultDbBridge = {
      async getListings() {
        return await supabaseRestRequest('listings?select=*&order=created_at.desc');
      },
      async getAllListingsAdmin() {
        return await this.getListings();
      },
      async getListingById(id) {
        const rows = await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}&select=*`);
        return Array.isArray(rows) ? rows[0] || null : null;
      },
      async createListing(payload) {
        const rows = await supabaseRestRequest('listings', { method: 'POST', body: JSON.stringify(payload) });
        return Array.isArray(rows) ? rows[0] : rows;
      },
      async updateListing(id, payload) {
        const rows = await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
        return Array.isArray(rows) ? rows[0] : rows;
      },
      async deleteListing(id) {
        return await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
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
          return new Response(JSON.stringify({ valid }), { status: 200, headers: { 'Content-Type': 'application/json' } });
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

  function normalizePhoneDigits(phone) {
    let digits = String(phone ?? '').replace(/\D/g, '');
    if (digits.startsWith('00')) {
      digits = digits.slice(2);
    }
    return digits;
  }

  function phonesMatch(phoneA, phoneB) {
    const a = normalizePhoneDigits(phoneA);
    const b = normalizePhoneDigits(phoneB);
    if (!a || !b) return false;
    if (a === b) return true;
    const minLen = Math.min(a.length, b.length);
    if (minLen >= 7) {
      return a.endsWith(b.slice(-minLen)) || b.endsWith(a.slice(-minLen));
    }
    return false;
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
    const specsNorm = normalizeText(
      item.category_specs && typeof item.category_specs === 'object'
        ? Object.values(item.category_specs).join(' ')
        : ''
    );

    if (titleNorm.startsWith(query)) return 1200;
    if (storeNorm.startsWith(query)) return 1150;
    if (locNorm.startsWith(query)) return 1100;
    if (storeNorm.includes(query)) return 650;
    if (locNorm.includes(query)) return 600;
    if (titleNorm.includes(query)) return 550;
    if (catNorm.includes(query) || descNorm.includes(query) || specsNorm.includes(query)) return 300;
    return -1;
  }

  function loadStoreRegistryMerged() {
    const merged = { ...sessionStoreCache };
    (state.listings || []).forEach(item => {
      if (!item || !item.store_name) return;
      const norm = normalizeText(item.store_name);
      if (!norm) return;
      merged[norm] = {
        storeName: merged[norm]?.storeName || item.store_name,
        password: String(merged[norm]?.password || item.store_password || ''),
        phone: String(merged[norm]?.phone || item.phone || ''),
        recoveryWord: String(merged[norm]?.recoveryWord || item.recovery_word || '')
      };
    });
    sessionStoreCache = merged;
    return { ...merged };
  }

  function saveStoreRegistryMerged(registry) {
    const current = loadStoreRegistryMerged();
    sessionStoreCache = { ...current, ...(registry || {}) };
    return { ...sessionStoreCache };
  }

  function getAllStoreEntriesList(registry = null) {
    const reg = registry || loadStoreRegistryMerged();
    const byStoreNorm = new Map();
    Object.entries(reg || {}).forEach(([normKey, entry]) => {
      if (!entry) return;
      const key = normalizeText(entry.storeName || normKey);
      if (!key) return;
      byStoreNorm.set(key, {
        storeName: entry.storeName || normKey,
        password: String(entry.password || ''),
        phone: String(entry.phone || ''),
        recoveryWord: String(entry.recoveryWord || '')
      });
    });
    (state.listings || []).forEach(item => {
      if (!item || !item.store_name) return;
      const key = normalizeText(item.store_name);
      if (!key) return;
      const current = byStoreNorm.get(key);
      if (!current) {
        byStoreNorm.set(key, {
          storeName: item.store_name,
          password: String(item.store_password || ''),
          phone: String(item.phone || ''),
          recoveryWord: String(item.recovery_word || '')
        });
      } else {
        if (!current.password && item.store_password) current.password = String(item.store_password);
        if (!current.phone && item.phone) current.phone = String(item.phone);
        if (!current.recoveryWord && item.recovery_word) current.recoveryWord = String(item.recovery_word);
      }
    });
    return [...byStoreNorm.values()];
  }

  function findStoreByName(storeName, registry = null) {
    const targetNorm = normalizeText(storeName);
    if (!targetNorm) return null;
    return getAllStoreEntriesList(registry).find(
      entry => normalizeText(entry.storeName) === targetNorm
    ) || null;
  }

  function findStoreByPhone(phone, registry = null) {
    const digits = normalizePhoneDigits(phone);
    if (!digits) return null;
    return getAllStoreEntriesList(registry).find(
      entry => phonesMatch(entry.phone, digits)
    ) || null;
  }

  function applyFreePromoUiState(isActive) {
    state.freePromoActive = Boolean(isActive);
    syncFreePromoFormState();
    renderFreePromoBanner();
    updateAdminFreePromoButtonLabel();
  }

  async function syncFreePromoFromCloud() {
    const cfg = await ensureCloudConfigReady();
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      applyFreePromoUiState(state.freePromoActive);
      return;
    }
    try {
      const rows = await supabaseRestRequest('app_settings?key=eq.free_promo_active&select=value');
      if (Array.isArray(rows) && rows.length > 0) {
        const rawVal = String(rows[0].value ?? '').trim().toLowerCase();
        const active = rawVal === 'true' || rawVal === '1' || rawVal === 'yes' || rawVal === 'on';
        applyFreePromoUiState(active);
        return;
      }
    } catch (_) {}
    try {
      const recentPromoRows = await supabaseRestRequest('listings?select=is_free_promo,created_at&order=created_at.desc&limit=5');
      if (Array.isArray(recentPromoRows) && recentPromoRows.some(r => r && r.is_free_promo === true)) {
        applyFreePromoUiState(true);
        return;
      }
    } catch (_) {}
    applyFreePromoUiState(state.freePromoActive);
  }

  async function saveFreePromoToCloud(isActive) {
    const nextBool = Boolean(isActive);
    applyFreePromoUiState(nextBool);
    const cfg = await ensureCloudConfigReady();
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      return { ok: true, cloudSynced: false };
    }
    try {
      await supabaseRestRequest('app_settings?on_conflict=key', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          key: 'free_promo_active',
          value: nextBool ? 'true' : 'false',
          updated_at: new Date().toISOString()
        })
      });
      const verifyRows = await supabaseRestRequest('app_settings?key=eq.free_promo_active&select=value');
      const confirmed = Array.isArray(verifyRows)
        && verifyRows.length > 0
        && (['true', '1', 'yes', 'on'].includes(String(verifyRows[0].value ?? '').trim().toLowerCase())) === nextBool;
      return { ok: true, cloudSynced: confirmed };
    } catch (err) {
      console.warn('Could not sync free promo to cloud:', err?.message);
      return { ok: false, cloudSynced: false, error: err?.message || '' };
    }
  }

  async function syncStoresFromCloud() {
    const cfg = await ensureCloudConfigReady();
    const mergedMap = { ...loadStoreRegistryMerged() };
    (state.listings || []).forEach(item => {
      if (item && item.store_name && item.store_password) {
        const norm = normalizeText(item.store_name);
        if (!mergedMap[norm]) {
          mergedMap[norm] = {
            storeName: item.store_name,
            password: String(item.store_password),
            phone: String(item.phone || ''),
            recoveryWord: String(item.recovery_word || '')
          };
        }
      }
    });
    if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
      try {
        const rows = await supabaseRestRequest('stores?select=*');
        if (Array.isArray(rows) && rows.length > 0) {
          rows.forEach(r => {
            if (r && r.store_name_norm) {
              mergedMap[r.store_name_norm] = {
                storeName: r.store_name,
                password: r.password,
                phone: r.phone || mergedMap[r.store_name_norm]?.phone || '',
                recoveryWord: r.recovery_word || mergedMap[r.store_name_norm]?.recoveryWord || ''
              };
            }
          });
        }
      } catch (_) {}
    }
    return saveStoreRegistryMerged(mergedMap);
  }

  async function saveStoreToCloud(entry) {
    const norm = normalizeText(entry.storeName);
    const updated = saveStoreRegistryMerged({ [norm]: entry });
    const cfg = await ensureCloudConfigReady();
    if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
      try {
        await supabaseRestRequest('stores?on_conflict=store_name_norm', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify({
            store_name_norm: norm,
            store_name: entry.storeName,
            password: entry.password,
            phone: entry.phone || '',
            recovery_word: entry.recoveryWord || ''
          })
        });
      } catch (err) {
        console.warn('Could not sync store to cloud:', err?.message);
      }
    }
    return updated;
  }

  async function updateStorePasswordEverywhere(entry, newPassword) {
    const updatedEntry = { ...entry, password: String(newPassword) };
    await saveStoreToCloud(updatedEntry);
    const norm = normalizeText(entry.storeName);
    const matchingListings = (state.listings || []).filter(
      x => normalizeText(x.store_name) === norm
    );
    for (const ad of matchingListings) {
      ad.store_password = String(newPassword);
      try {
        if (typeof db?.updateListing === 'function') {
          await db.updateListing(ad.id, { store_password: String(newPassword) });
        }
      } catch (_) {}
    }
    if (state.verifiedStoreName === norm) {
      state.verifiedStorePassword = String(newPassword);
    }
    if ($('#storeReservationPass') && normalizeText($('#storeName')?.value) === norm) {
      $('#storeReservationPass').value = String(newPassword);
    }
  }

  async function updateStoreRecoveryWordEverywhere(entry, newRecoveryWord) {
    const cleanWord = String(newRecoveryWord).trim();
    const updatedEntry = { ...entry, recoveryWord: cleanWord };
    await saveStoreToCloud(updatedEntry);
    const norm = normalizeText(entry.storeName);
    const matchingListings = (state.listings || []).filter(
      x => normalizeText(x.store_name) === norm
    );
    for (const ad of matchingListings) {
      ad.recovery_word = cleanWord;
      try {
        if (typeof db?.updateListing === 'function') {
          await db.updateListing(ad.id, { recovery_word: cleanWord });
        }
      } catch (_) {}
    }
    if ($('#storeRecoveryWord') && normalizeText($('#storeName')?.value) === norm) {
      $('#storeRecoveryWord').value = cleanWord;
    }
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

  // English ('en') is the official default language; Somali ('so') and Arabic ('ar') are optional
  const state = {
    language: 'en',
    listings: [],
    search: '',
    category: '',
    storeFilter: '',
    quickFilter: 'all',
    sort: 'newest',
    wizardStep: 1,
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
    freePromoActive: false,
    verifiedStoreName: '',
    verifiedStorePassword: '',
    clientMode: '',
    onboardingCompleted: true,
    savedIds: [],
    reportedIds: [],
    revealedViewIds: [],
    previewBlobUrls: []
  };

  const LANG = {
    en: {
      pageTitle: '⭐ Iska Iibi | Official Marketplace & Verified Storefronts',
      logoText: 'Iska Iibi',
      loginBtn: '🔐 Store Login',
      loginModalTitle: '🔐 Storefront Portal — Account Access',
      loginModalSub: 'Select whether you are accessing an existing storefront or registering a new store account.',
      existingClientBtn: '👤 Existing Store Account',
      existingClientSub: 'Sign in with your registered store name and password to auto-fill your credentials.',
      newClientBtn: '✨ New Store Registration',
      newClientSub: 'Create a unique store name, set a secure password, and save a recovery keyword.',
      existingClientSuccess: 'Signed in to your store successfully!',
      newClientPrepared: 'New store setup is ready. Complete the form below to publish your first listing.',
      changePassTabBtn: '🔄 Change Password',
      recoverTabBtn: '🔑 Recover Password',
      changeRecWordTabBtn: '🛡️ Recovery Keyword',
      changeRecWordTitle: 'View or Update Store Recovery Keyword',
      changeRecWordSub: 'Enter your registered phone number along with your current password or previous keyword to view or update it.',
      showRecWordBtn: '👁️ Verify & Show Keyword',
      newRecWordLabel: 'New Recovery Keyword',
      newRecWordPlaceholder: 'Enter new recovery keyword (min. 2 characters)',
      newRecWordShort: 'Recovery keyword must be at least 2 characters long.',
      saveRecWordBtn: '💾 Save New Keyword',
      recWordChangedSuccess: 'Store recovery keyword updated successfully!',
      changePassTitle: 'Reset Password via WhatsApp Verification',
      changePassSub: 'Step 1: Verify your phone and recovery keyword. Step 2: Enter the 6-digit WhatsApp code to set a new password.',
      sendOtpBtn: '📲 Send 6-Digit Code to Store WhatsApp',
      otpLabel: '6-Digit Verification Code',
      otpPlaceholder: 'Enter the 6-digit code sent to WhatsApp',
      otpSentNotice: 'Verification code dispatched exclusively to the store owner WhatsApp:',
      otpInvalid: 'Invalid code. Please enter the exact 6-digit verification code sent to WhatsApp.',
      newPassLabel: 'New Store Password',
      newPassPlaceholder: 'Enter new password (minimum 4 characters)',
      newPassShort: 'Password must be at least 4 characters long.',
      confirmNewPassBtn: '✅ Update Password',
      passwordChangedSuccess: 'Store password updated across all your listings!',
      phoneAlreadyReservedError: 'Notice: This phone number is already linked to another store. Each phone number can only be registered to one store.',
      storeAlreadyReservedError: 'Notice: This store name is already registered. Please sign in with its password or choose a different store name.',
      adminAssistBtn: '🛡️ Admin Verification Support',
      adminAssistTitle: '🛡️ Admin Store Verification & Password Reset',
      adminAssistSub: 'Look up a store by phone number or store name to verify ownership and reset credentials.',
      adminLookupBtn: '🔍 Search Store Record',
      adminNotFoundStore: 'No store record matched this phone number or store name.',
      adminFoundAccountPrefix: 'Verified Store Profile:',
      adminResetPassLabel: 'Assign New Store Password',
      adminResetPassPlaceholder: 'Enter new password (min. 4 characters)',
      adminSaveResetBtn: '💾 Save Password as Admin',
      adminResetSuccess: 'Store password has been updated by Admin.',
      adminAssistHint: 'Need help recovering your account? Contact Admin support for phone verification.',
      search: '🔍 Search by product, brand, store name, or city...',
      add: 'Publish New Listing',
      addSub: 'Provide clear, accurate product details to connect directly with serious buyers.',
      nextStepBtn: 'Next ➡️',
      prevStepBtn: '⬅️ Back',
      step1Incomplete: 'Please fill in all 3 required fields (Store Name, Store Password, and Recovery Keyword) before continuing.',
      step2Incomplete: 'Please fill in all required listing details and a valid 4-digit PIN before continuing.',
      all: 'All Categories',
      electronics: 'Electronics',
      cars: 'Vehicles',
      realEstate: 'Real Estate',
      fashion: 'Fashion & Consumer Goods',
      services: 'Services',
      catSpecsHeader: 'Category-Specific Details',
      specPropertyType: 'Property Type',
      specPropertyTypePh: 'e.g. House, Villa, Apartment, Land',
      specAreaSqm: 'Area (m²)',
      specAreaSqmPh: 'e.g. 250',
      specRoomsCount: 'Number of Rooms',
      specRoomsCountPh: 'e.g. 4',
      specVehicleType: 'Vehicle Type',
      specVehicleTypePh: 'e.g. Sedan, SUV, Truck, Motorcycle',
      specVehicleModel: 'Make & Model',
      specVehicleModelPh: 'e.g. Toyota Probox, Land Cruiser',
      specManufactureYear: 'Manufacture Year',
      specManufactureYearPh: 'e.g. 2019',
      specMileage: 'Mileage (km)',
      specMileagePh: 'e.g. 85000',
      specFuelType: 'Fuel Type',
      specFuelTypePh: 'e.g. Petrol, Diesel, Hybrid',
      specDeviceType: 'Device Type',
      specDeviceTypePh: 'e.g. Smartphone, Laptop, TV, Accessories',
      specBrand: 'Brand',
      specBrandPh: 'e.g. Apple, Samsung, HP, Dell',
      specStorageMemory: 'Storage / RAM',
      specStorageMemoryPh: 'e.g. 256GB / 8GB RAM',
      specFashionType: 'Item Type',
      specFashionTypePh: 'e.g. Shoes, Shirts, Women Wear, Men Wear',
      specFashionSize: 'Size',
      specFashionSizePh: 'e.g. L, XL, 42',
      specFashionColor: 'Color',
      specFashionColorPh: 'e.g. Black, White, Navy',
      specItemCondition: 'Condition',
      specItemConditionPh: 'e.g. Brand New, Like New, Used',
      specServiceField: 'Service Field',
      specServiceFieldPh: 'e.g. Maintenance, Design, Delivery, Tutoring',
      specPricingModel: 'Pricing Model',
      specPricingModelPh: 'e.g. Fixed Price, Hourly, Per Project',
      usd: 'US Dollar ($)',
      sos: 'Somali Shilling (SOS)',
      etb: 'Ethiopian Birr (ETB)',
      newest: 'Newest First',
      low: 'Price: Low to High',
      high: 'Price: High to Low',
      loading: 'Loading verified listings...',
      empty: 'No active listings available right now. Be the first to publish!',
      noResults: 'No listings matched your search or filter criteria.',
      details: 'View Details',
      contact: 'Chat on WhatsApp',
      image: 'Product Photos (4-Angle Showcase)',
      imageModeLabel: 'Choose Photo Option',
      singleImageOption: 'Single Photo',
      fourSidesOption: '4-Angle Photos',
      singleImageLabel: 'Primary Product Photo',
      singleImageRequired: 'Please upload a clear primary photo of your product.',
      side1: 'Angle 1 — Front View',
      side2: 'Angle 2 — Right View',
      side3: 'Angle 3 — Back View',
      side4: 'Angle 4 — Left View',
      videoLabel: 'Optional Product Video (Max 50 Seconds)',
      videoTooLong: 'Video length must be 50 seconds or less.',
      selected: '4-Angle Showcase Preview',
      remove: 'Remove',
      store: 'Storefront Name',
      storePlaceholder: 'Enter your store name (e.g. Al-Noor Electronics)',
      storePass: 'Store Account Password',
      storePassPlaceholder: 'Create or enter your store password',
      recoveryWord: 'Account Recovery Keyword',
      recoveryWordPlaceholder: 'Enter a memorable secret word (e.g. Galkayo)',
      recoveryWordHint: 'Keep this secret word safe—you will need it if you ever forget or reset your store password.',
      recoveryWordRequired: 'Please enter a recovery keyword to protect your store account.',
      recoverPassBtn: '🔑 Recover / Reset Password',
      recoverPassTitle: 'Store Account & Password Recovery',
      recoverPassSub: 'Enter your registered WhatsApp phone number and recovery keyword to retrieve or reset your password.',
      recoverPhonePlaceholder: 'Enter registered phone (e.g. 252907...)',
      recoverSubmitBtn: 'Verify & Reveal Password',
      recoverNotFound: 'No matching store was found for this phone number and recovery keyword. Please check your entries.',
      recoverFoundPrefix: 'Verification successful! Your store credentials:',
      title: 'Product / Listing Title',
      titlePlaceholder: 'Enter clear item name (e.g. iPhone 15 Pro Max 256GB)',
      category: 'Product Category',
      location: 'City / Location',
      locationPlaceholder: 'Enter city or district (e.g. Galkayo, Bosaso, Mogadishu)',
      price: 'Asking Price',
      pricePlaceholder: 'Enter numeric price (e.g. 250)',
      currency: 'Currency',
      negotiable: 'Price is negotiable',
      phone: 'Seller Phone / WhatsApp',
      phonePlaceholder: 'Enter active WhatsApp number (e.g. 252907941910)',
      description: 'Detailed Specifications & Condition',
      descriptionPlaceholder: 'Describe item condition, key specs, included accessories, and delivery options...',
      pin: '4-Digit Quick-Edit PIN',
      pinPlaceholder: '4 digits (e.g. 1234)',
      pinInvalid: 'Please enter a valid 4-digit numeric PIN (e.g. 1234) for future text edits.',
      adminPassPlaceholder: 'Enter master administrator password',
      publish: 'Publish Listing Now',
      publishing: 'Publishing Listing...',
      success: 'Your listing has been published successfully.',
      error: 'An unexpected error occurred. Please try again.',
      imageError: 'Photo upload failed. Please check your connection and try again.',
      imageRequired: 'Please upload photos for all 4 angles before publishing.',
      invoiceRequired: 'Please attach your payment transfer receipt.',
      imageLimit: 'Maximum of 10 images allowed.',
      invalidImage: 'Please select a valid image file (JPG, PNG, WebP).',
      invalidVideo: 'Please select a valid video file (MP4, WebM, MOV).',
      viewing: 'Browsing Storefront:',
      share: 'Share Store Link',
      shareAd: 'Share Listing Link',
      linkCopied: 'Link copied to clipboard!',
      copyLinkPrompt: 'Copy this link:',
      showAll: 'Show All Listings',
      logout: 'Exit Admin Mode',
      footerTitle: 'Iska Iibi Marketplace',
      footer: 'Direct classifieds and verified storefronts for fast, transparent trading.',
      support: 'Official Support Desk:',
      negotiableTag: 'Negotiable',
      adminInvalid: 'Access Denied: Incorrect administrator password.',
      adminBanner: '🛡️ Admin Supervision Active — Manage approvals, visibility & store support.',
      adminFilterAll: 'All Listings (Active + Pending)',
      adminFilterPending: 'Pending Review Only',
      adminFilterApproved: 'Approved Only',
      adminFilterHidden: 'Hidden Only',
      adminFilterSold: 'Sold Only',
      adminPinTitle: 'Administrator Authentication',
      adminPinSub: 'Enter the master administrator password to access management controls.',
      adminPassLabel: 'Master Admin Password',
      adminUnlockBtn: 'Unlock Admin Panel',
      approveBtn: 'Approve',
      rejectBtn: 'Reject + Notify',
      hideBtn: 'Hide',
      unhideBtn: 'Unhide',
      soldBtn: 'Mark Sold',
      unsoldBtn: 'Mark Available',
      deleteBtn: 'Delete Permanently',
      confirmDelete: 'Are you sure you want to permanently delete this listing?',
      pendingTag: 'Pending Review',
      soldTag: 'Sold',
      hiddenTag: 'Hidden',
      expiredTag: 'Expired',
      reportedTag: 'Reported',
      verifiedStoreTag: 'Verified Storefront',
      heroTitle: '🌟 Featured Listings',
      heroSub: 'Top highlighted items available right now',
      paymentNotice: 'Please complete transfer to the official account and attach your receipt.',
      paymentNumberLabel: 'Official Account Number:',
      paymentNameLabel: 'Account Holder Name:',
      durationLabel: 'Listing Duration',
      weekOption: '1 Week — $3',
      monthOption: '1 Month — $5',
      feeWeekText: 'Fee: $3 (1 Week)',
      feeMonthText: 'Fee: $5 (1 Month)',
      invoiceLabel: 'Payment Receipt Image',
      invoicePreviewAlt: 'Payment Receipt Preview',
      viewInvoiceBtn: 'View Payment Receipt',
      noInvoiceTag: 'No Receipt Attached',
      postUploadTitle: 'Listing Published Successfully!',
      postUploadBody: 'Your listing is now live and visible to buyers.',
      postUpload5Min: 'Note: Ensure payment verification is completed within 5 minutes if applicable.',
      postUploadWelcome: 'Your offer is now showcased to active buyers across Iska Iibi. Thank you for trading with us!',
      okBtn: 'Done',
      editBtn: 'Quick Edit (PIN)',
      editModalTitle: 'Edit Listing Details (Text Only)',
      editModalNote: 'Security Policy: Only text fields can be edited with your 4-digit PIN. Media files remain locked.',
      enterEditPin: 'Enter the 4-digit PIN you created for this listing:',
      wrongEditPin: 'Incorrect PIN. Please check your 4-digit code and try again.',
      saveChangesBtn: 'Save Changes',
      editSuccess: 'Listing details updated successfully.',
      freePromoToggleOn: 'Free Promotional Period: ACTIVE',
      freePromoToggleOff: 'Free Promotional Period: INACTIVE',
      freePromoBanner: '🎉 Promotional Offer: Publishing is currently 100% FREE for all stores! Post unlimited listings at zero cost.',
      freePromoBadge: 'FREE PROMO ACCESS',
      onboardingTitle: '🚀 Welcome to Iska Iibi Storefronts',
      onboardingGuide: 'How it works: Enter your store details, describe your item, upload 1 or 4 angle photos, and optionally add a 50s video.',
      onboardingExistingBtn: 'Existing Store — Sign In',
      onboardingNewBtn: 'New Store — Get Started',
      storeReservedError: 'Notice: This store name is already registered. Enter its password or choose a unique store name.',
      storeZoneHint: 'Your store name and phone number are exclusively reserved to your account upon first publication.',
      qfAll: 'All Listings',
      qfNegotiable: 'Negotiable',
      qfVideo: 'With Video',
      qfSaved: 'Saved Items',
      qfExpired: 'Expired',
      qfReported: 'Reported',
      resultsCount: 'Showing Results:',
      saveAd: 'Save Item',
      savedAd: 'Saved',
      reportAd: 'Report Listing',
      reportedConfirm: 'Flag this listing for administrator review?',
      reportedDone: 'Thank you. This listing has been flagged for review.',
      showViewsBtn: 'View Count',
      viewsLabel: 'Views',
      rejectReasonPrompt: 'Select rejection reason:\n1 = Missing or unclear payment receipt\n2 = 5-minute payment window expired\n3 = Incomplete product photos\n4 = Policy violation',
      rejectReasons: {
        '1': 'Payment transfer receipt is missing or unclear.',
        '2': 'The 5-minute fee payment window has expired.',
        '3': 'Required product photos are incomplete.',
        '4': 'Listing content violates Iska Iibi marketplace guidelines.'
      },
      notifySellerApproveWa: 'Hello! Your listing on Iska Iibi has been APPROVED and is now live:',
      notifySellerRejectWa: 'Hello, your listing on Iska Iibi could not be approved. Reason:',
      secStoreTitle: 'Step 1 • First 3 Store Fields',
      secDetailsTitle: 'Step 2 • Listing Details',
      secMediaTitle: 'Step 3 • Photos & Video'
    },
    so: {
      pageTitle: '⭐ Iska Iibi | Suuqa Rasmiga ah & Dukaamada Xaqiijisan',
      logoText: 'Iska Iibi',
      loginBtn: '🔐 Galitaanka Dukaanka',
      loginModalTitle: '🔐 Albaabka Dukaamada — Gelitaanka Xisaabta',
      loginModalSub: 'Dooro haddii aad galayso dukaan hore u diiwaangashan ama aad samaynayso dukaan cusub.',
      existingClientBtn: '👤 Dukaan Hore U Jira',
      existingClientSub: 'Ku gal magaca dukaankaaga iyo furaha sirta ah si xogtaadu si toos ah ugu soo baxdo.',
      newClientBtn: '✨ Diiwaangelin Dukaan Cusub',
      newClientSub: 'Samee magac dukaan oo gaar ah, furo sir ah, iyo erayga soo celinta ammaanka.',
      existingClientSuccess: 'Si guul leh ayaad ugu gashay dukaankaaga!',
      newClientPrepared: 'Diyaarinta dukaanka cusub way dhammaatay. Buuxi foomka hoose si aad u daabacdo.',
      changePassTabBtn: '🔄 Beddel Furaha',
      recoverTabBtn: '🔑 Soo Celi Furaha',
      changeRecWordTabBtn: '🛡️ Erayga Soo Celinta',
      changeRecWordTitle: 'Eeg ama Beddel Erayga Soo Celinta Dukaanka',
      changeRecWordSub: 'Geli lambarkaaga diiwaangashan iyo furaha hadda ama eraygii hore si aad u aragto ama u beddesho.',
      showRecWordBtn: '👁️ Xaqiiji & Muuji Erayga',
      newRecWordLabel: 'Erayga Soo Celinta ee Cusub',
      newRecWordPlaceholder: 'Geli erayga cusub (ugu yaraan 2 xaraf)',
      newRecWordShort: 'Erayga soo celintu waa inuu ka koobnaadaa ugu yaraan 2 xaraf.',
      saveRecWordBtn: '💾 Kaydi Erayga Cusub',
      recWordChangedSuccess: 'Erayga soo celinta dukaanka si guul leh ayaa loo cusboonaysiiyay!',
      changePassTitle: 'Beddel Furaha Adigoo Isticmaalaya WhatsApp',
      changePassSub: 'Tallaabada 1: Xaqiiji lambarka iyo erayga soo celinta. Tallaabada 2: Geli koodka 6-da god ah ee WhatsApp-ka.',
      sendOtpBtn: '📲 U Dir Koodka 6-da God ah WhatsApp-ka',
      otpLabel: 'Koodka Xaqiijinta (6 God)',
      otpPlaceholder: 'Geli koodka 6-da god ah ee laguugu soo diray WhatsApp',
      otpSentNotice: 'Koodka xaqiijinta waxaa loo diray lambarka WhatsApp-ka ee mulkiilaha dukaanka:',
      otpInvalid: 'Koodku waa khalad. Fadlan geli koodka saxda ah ee 6-da god ah.',
      newPassLabel: 'Furaha Cusub ee Dukaanka',
      newPassPlaceholder: 'Geli furaha cusub (ugu yaraan 4 xaraf)',
      newPassShort: 'Furaha sirta ah waa inuu ka koobnaadaa ugu yaraan 4 xaraf.',
      confirmNewPassBtn: '✅ Cusboonaysii Furaha',
      passwordChangedSuccess: 'Furaha dukaanka si guul leh ayaa loogu beddelay dhammaan xayeysiisyadaada!',
      phoneAlreadyReservedError: 'Ogeysiis: Lambarkan telefoonka waxaa hore loogu xiray dukaan kale. Lambar kasta wuxuu u gaar yahay hal dukaan.',
      storeAlreadyReservedError: 'Ogeysiis: Magaca dukaankan hore ayaa loo diiwaangeliyay. Geli furihiisa sirta ah ama dooro magac kale.',
      adminAssistBtn: '🛡️ Caawinta Xaqiijinta Maamulka',
      adminAssistTitle: '🛡️ Xaqiijinta Dukaanka & Dib-u-dejinta Furaha (Maamul)',
      adminAssistSub: 'Ku raadi dukaanka lambarka telefoonka ama magaca si aad u xaqiijiso mulkiilaha.',
      adminLookupBtn: '🔍 Raadi Diiwaanka Dukaanka',
      adminNotFoundStore: 'Lama helin dukaan waafaqsan lambarkan ama magacan.',
      adminFoundAccountPrefix: 'Xogta Dukaanka La Xaqiijiyay:',
      adminResetPassLabel: 'U Samee Fure Cusub Dukaanka',
      adminResetPassPlaceholder: 'Geli furaha cusub (ugu yaraan 4 xaraf)',
      adminSaveResetBtn: '💾 Kaydi Furaha (Maamul)',
      adminResetSuccess: 'Maamulka ayaa si guul leh u beddelay furaha dukaanka.',
      adminAssistHint: 'Ma u baahan tahay caawin? La xiriir maamulka si lagugu xaqiijiyo telefoonkaaga.',
      search: '🔍 Raadi badeecad, nooc, magac dukaan, ama magaalo...',
      add: 'Daabac Xayeysiis Cusub',
      addSub: 'Geli faahfaahinta badeecadda si cad oo sax ah si aad u soo jiidato iibsadayaasha dhabta ah.',
      nextStepBtn: 'Xiga ➡️',
      prevStepBtn: '⬅️ Ka Noqo',
      step1Incomplete: 'Fadlan buuxi 3-da goobood ee ugu horreeya (Magaca Dukaanka, Furaha Sirta, iyo Erayga Soo Celinta) kahor intaadan gudbin.',
      step2Incomplete: 'Fadlan buuxi xogta xayeysiiska ee muhiimka ah iyo PIN-ka 4-ta god ah kahor intaadan gudbin.',
      all: 'Dhammaan Qaybaha',
      electronics: 'Elektaroonig',
      cars: 'Gaadiid',
      realEstate: 'Guryo iyo Dhul',
      fashion: 'Dharka & Alaabta Isticmaalka',
      services: 'Adeegyo',
      catSpecsHeader: 'Faahfaahinta Gaarka ah ee Qaybta',
      specPropertyType: 'Nooca Guriga / Dhulka',
      specPropertyTypePh: 'tusaale: Guri, Fillo, Dabaq, Boos',
      specAreaSqm: 'Bedka (m²)',
      specAreaSqmPh: 'tusaale: 250',
      specRoomsCount: 'Tirada Qolalka',
      specRoomsCountPh: 'tusaale: 4',
      specVehicleType: 'Nooca Gaadiidka',
      specVehicleTypePh: 'tusaale: Gaari yar, SUV, Xamuul, Mooto',
      specVehicleModel: 'Shirkadda & Moodeelka',
      specVehicleModelPh: 'tusaale: Toyota Probox, Land Cruiser',
      specManufactureYear: 'Sanadka La Sameeyay',
      specManufactureYearPh: 'tusaale: 2019',
      specMileage: 'Masaafada La Jaray (km)',
      specMileagePh: 'tusaale: 85000',
      specFuelType: 'Nooca Shidaalka',
      specFuelTypePh: 'tusaale: Baasiin, Nafto, Hybrid',
      specDeviceType: 'Nooca Aaladda',
      specDeviceTypePh: 'tusaale: Telefoon, Kombiyuutar, TV',
      specBrand: 'Shirkadda / Brand',
      specBrandPh: 'tusaale: Apple, Samsung, HP, Dell',
      specStorageMemory: 'Xusuusta / RAM',
      specStorageMemoryPh: 'tusaale: 256GB / 8GB RAM',
      specFashionType: 'Nooca Alaabta',
      specFashionTypePh: 'tusaale: Kabo, Shaati, Dhar Dumar, Dhar Rag',
      specFashionSize: 'Cabbirka (Size)',
      specFashionSizePh: 'tusaale: L, XL, 42',
      specFashionColor: 'Midabka',
      specFashionColorPh: 'tusaale: Madow, Caddaan, Buluug',
      specItemCondition: 'Xaaladda Alaabta',
      specItemConditionPh: 'tusaale: Cusub, Sidii Cusub, La Isticmaalay',
      specServiceField: 'Qaybta Adeegga',
      specServiceFieldPh: 'tusaale: Dayactir, Naqshadeyn, Gaarsiin, Waxbarid',
      specPricingModel: 'Habka Qiimeynta',
      specPricingModelPh: 'tusaale: Qiime Go\'an, Saacad, Mashruuc',
      usd: 'Doollar ($)',
      sos: 'Shilin Soomaali (SOS)',
      etb: 'Birta Itoobiya (ETB)',
      newest: 'Kuwa Ugu Cusub',
      low: 'Qiimaha: Kan Ugu Hooseeya',
      high: 'Qiimaha: Kan Ugu Sarreeya',
      loading: 'Waa la soo rarayaa xayeysiisyada...',
      empty: 'Weli wax xayeysiis ah lama gelin. Noqo qofka ugu horreeya ee daabaca!',
      noResults: 'Lama helin xayeysiisyo waafaqsan raadintaada.',
      details: 'Eeg Faahfaahinta',
      contact: 'WhatsApp Kala Hadal',
      image: 'Sawirrada Badeecadda (4 Geesood)',
      imageModeLabel: 'Dooro Nooca Sawirka',
      singleImageOption: 'Hal Sawir',
      fourSidesOption: 'Sawirrada 4 Geesood',
      singleImageLabel: 'Sawirka Ugu Muhiimsan Badeecadda',
      singleImageRequired: 'Fadlan soo geli hal sawir oo cad oo badeecadda ah.',
      side1: 'Geeska 1aad — Muuqaalka Hore',
      side2: 'Geeska 2aad — Dhinaca Midig',
      side3: 'Geeska 3aad — Muuqaalka Dambe',
      side4: 'Geeska 4aad — Dhinaca Bidix',
      videoLabel: 'Muuqaal Gaaban oo Ikhtiyaari ah (Ugu Badnaan 50 Ilbiriqsi)',
      videoTooLong: 'Dhererka muuqaalku waa inuusan ka badnaan 50 ilbiriqsi.',
      selected: 'Horudhaca Sawirrada 4-ta Geesood',
      remove: 'Ka Saar',
      store: 'Magaca Dukaanka',
      storePlaceholder: 'Geli magaca dukaankaaga (tusaale: Al-Noor Electronics)',
      storePass: 'Furaha Sirta ah ee Dukaanka',
      storePassPlaceholder: 'Samee ama geli furaha sirta ah ee dukaanka',
      recoveryWord: 'Erayga Soo Celinta Xisaabta',
      recoveryWordPlaceholder: 'Geli eray sir ah oo aad xasuusan karto (tusaale: Gaalkacyo)',
      recoveryWordHint: 'Meel ammaan ah ku kaydi eraygan — waxaad u baahan doontaa haddii aad ilowdo furaha dukaanka.',
      recoveryWordRequired: 'Fadlan geli erayga soo celinta si aad u ilaaliso xisaabta dukaankaaga.',
      recoverPassBtn: '🔑 Soo Celi / Beddel Furaha',
      recoverPassTitle: 'Soo Celinta Xisaabta & Furaha Dukaanka',
      recoverPassSub: 'Geli lambarkaaga WhatsApp-ka ee diiwaangashan iyo erayga soo celinta si aad u hesho furahaaga.',
      recoverPhonePlaceholder: 'Geli lambarka diiwaangashan (tusaale: 252907...)',
      recoverSubmitBtn: 'Xaqiiji & Muuji Furaha',
      recoverNotFound: 'Lama helin dukaan waafaqsan lambarkan iyo eraygan. Fadlan dib u hubi xogta.',
      recoverFoundPrefix: 'Xaqiijintu way guulaysatay! Xogta dukaankaaga:',
      title: 'Cinwaanka Badeecadda / Xayeysiiska',
      titlePlaceholder: 'Geli magaca badeecadda (tusaale: iPhone 15 Pro Max 256GB)',
      category: 'Qaybta Badeecadda',
      location: 'Magaalada / Goobta',
      locationPlaceholder: 'Geli magaalada ama xaafadda (tusaale: Gaalkacyo, Boosaaso, Muqdisho)',
      price: 'Qiimaha',
      pricePlaceholder: 'Geli qiimaha tiro ahaan (tusaale: 250)',
      currency: 'Nooca Lacagta',
      negotiable: 'Qiimaha waa laga wada hadli karaa',
      phone: 'Telefoonka / WhatsApp-ka Iibiyaha',
      phonePlaceholder: 'Geli lambar WhatsApp ah oo shaqaynaya (tusaale: 252907941910)',
      description: 'Faahfaahinta & Xaaladda Badeecadda',
      descriptionPlaceholder: 'Qor xaaladda badeecadda, tayadeeda, agabka la socda iyo faahfaahin dheeraad ah...',
      pin: 'PIN-ka 4-ta God ah (Tafatirka Degdegga ah)',
      pinPlaceholder: '4 god (tusaale: 1234)',
      pinInvalid: 'Fadlan geli PIN ka kooban 4 god (tusaale: 1234) si aad hadhow qoraalka wax uga beddesho.',
      adminPassPlaceholder: 'Geli furaha sirta ah ee maamulka',
      publish: 'Daabac Xayeysiiska Hadda',
      publishing: 'Waa la daabacayaa...',
      success: 'Xayeysiiskaaga si guul leh ayaa loo daabacay.',
      error: 'Khalad lama filaan ah ayaa dhacay. Fadlan mar kale isku day.',
      imageError: 'Soo-gelinta sawirradu way fashilantay. Hubi khadkaaga oo mar kale isku day.',
      imageRequired: 'Fadlan soo geli sawirrada dhammaan 4-ta geesood kahor intaadan daabicin.',
      invoiceRequired: 'Fadlan ku lifaaq rasiidka xawilaadda.',
      imageLimit: 'Ugu badnaan 10 sawir ayaa la oggol yahay.',
      invalidImage: 'Fadlan dooro fayl sawir oo sax ah (JPG, PNG, WebP).',
      invalidVideo: 'Fadlan dooro fayl muuqaal oo sax ah (MP4, WebM, MOV).',
      viewing: 'Waxaad Daawanaysaa Dukaanka:',
      share: 'La Wadaag Linkiga Dukaanka',
      shareAd: 'La Wadaag Linkiga Xayeysiiska',
      linkCopied: 'Linkiga waa la koobiyeeyay!',
      copyLinkPrompt: 'Koobi gareey linkigan:',
      showAll: 'Tus Dhammaan Xayeysiisyada',
      logout: 'Ka Bax Maamulka',
      footerTitle: 'Suuqa Iska Iibi',
      footer: 'Madasha xayeysiisyada tooska ah iyo dukaamada xaqiijisan ee ganacsiga hufan.',
      support: 'Xafiiska Taageerada Rasmiga ah:',
      negotiableTag: 'Waa laga heshiin karaa',
      adminInvalid: 'Gelitaanka waa la diiday: Furaha maamulka waa khalad.',
      adminBanner: '🛡️ Kormeerka Maamulka waa Firfircoon Yahay — Maamul ogolaanshaha iyo taageerada.',
      adminFilterAll: 'Dhammaan (Firfircoon + Sugaya)',
      adminFilterPending: 'Kuwa Sugaya Hubin Kaliya',
      adminFilterApproved: 'Kuwa La Aqbalay Kaliya',
      adminFilterHidden: 'Kuwa Qarsan Kaliya',
      adminFilterSold: 'Kuwa Iibmay Kaliya',
      adminPinTitle: 'Xaqiijinta Maamulka',
      adminPinSub: 'Geli furaha sirta ah ee maamulka si aad u furto qaybta maamulka.',
      adminPassLabel: 'Furaha Sirta ah ee Maamulka',
      adminUnlockBtn: 'Furo Maamulka',
      approveBtn: 'Aqbal',
      rejectBtn: 'Diid + Ogeysii',
      hideBtn: 'Qari',
      unhideBtn: 'Muuji',
      soldBtn: 'Calaamadi Iibmay',
      unsoldBtn: 'Calaamadi Diyaar',
      deleteBtn: 'Tirtir Joogto ah',
      confirmDelete: 'Ma hubtaa inaad si joogto ah u tirtirto xayeysiiskan?',
      pendingTag: 'Sugaya Hubin',
      soldTag: 'Waa La Iibiyay',
      hiddenTag: 'Wuu Qarsan Yahay',
      expiredTag: 'Wuu Dhacay',
      reportedTag: 'La Soo Sheegay',
      verifiedStoreTag: 'Dukaan Xaqiijisan',
      heroTitle: '🌟 Xayeysiisyada Ugu Muuqda',
      heroSub: 'Badeecadaha ugu sarreeya ee hadda diyaarka ah',
      paymentNotice: 'Fadlan ku shub khidmada xisaabta rasmiga ah oo ku lifaaq rasiidka.',
      paymentNumberLabel: 'Lambarka Xisaabta Rasmiga ah:',
      paymentNameLabel: 'Magaca Mulkiilaha Xisaabta:',
      durationLabel: 'Muddada Xayeysiiska',
      weekOption: '1 Usbuuc — $3',
      monthOption: '1 Bil — $5',
      feeWeekText: 'Khidmada: $3 (1 Usbuuc)',
      feeMonthText: 'Khidmada: $5 (1 Bil)',
      invoiceLabel: 'Sawirka Rasiidka Lacag-bixinta',
      invoicePreviewAlt: 'Horudhaca Rasiidka',
      viewInvoiceBtn: 'Eeg Rasiidka',
      noInvoiceTag: 'Rasiid Lama Lifaaqin',
      postUploadTitle: 'Xayeysiiskaaga Si Guul Leh Ayaa Loo Daabacay!',
      postUploadBody: 'Xayeysiiskaagu hadda wuu muuqdaa iibsadayaashuna way arki karaan.',
      postUpload5Min: 'Fiiro gaar ah: Hubi xaqiijinta lacag-bixinta 5 daqiiqo gudahood haddii loo baahdo.',
      postUploadWelcome: 'Dalabkaaga waxaa hadda loo bandhigayaa iibsadayaasha firfircoon ee Iska Iibi. Mahadsanid!',
      okBtn: 'Waayahay',
      editBtn: 'Tafatir Degdeg ah (PIN)',
      editModalTitle: 'Wax ka beddel Xogta Xayeysiiska (Qoraal Kaliya)',
      editModalNote: 'Sharciga Amniga: Qoraalka oo keliya ayaa lagu beddeli karaa PIN-ka 4-ta god ah. Sawirradu way xiran yihiin.',
      enterEditPin: 'Geli PIN-ka 4-ta god ah ee aad u samaysay xayeysiiskan:',
      wrongEditPin: 'PIN-ka waa khalad. Hubi 4-ta god oo mar kale isku day.',
      saveChangesBtn: 'Kaydi Isbeddelka',
      editSuccess: 'Xogta xayeysiiska si guul leh ayaa loo cusboonaysiiyay.',
      freePromoToggleOn: 'Xilliga Bilaashka ah: WAA FIRFIRCOON YAHAY',
      freePromoToggleOff: 'Xilliga Bilaashka ah: WAA DANSAN YAHAY',
      freePromoBanner: '🎉 Ogeysiis Gaar ah: Daabacaadda xayeysiisyadu hadda waa 100% BILAASH dhammaan dukaamada!',
      freePromoBadge: 'BILAASH OO KHIDMAD LA\'AAN AH',
      onboardingTitle: '🚀 Ku Soo Dhowow Dukaamada Iska Iibi',
      onboardingGuide: 'Sida ay u shaqayso: Geli xogta dukaankaaga, sharax badeecadda, soo geli 1 ama 4 sawir, kuna dar muuqaal 50 ilbiriqsi ah haddii aad rabto.',
      onboardingExistingBtn: 'Dukaan Hore — Gal',
      onboardingNewBtn: 'Dukaan Cusub — Bilow',
      storeReservedError: 'Ogeysiis: Magaca dukaankan hore ayaa loo diiwaangeliyay. Geli furihiisa sirta ah ama dooro magac kale.',
      storeZoneHint: 'Magaca dukaankaaga iyo lambarka telefoonka waxay u gaar noqonayaan xisaabtaada markaad markii ugu horraysay daabacdo.',
      qfAll: 'Dhammaan',
      qfNegotiable: 'Laga Heshiin Karo',
      qfVideo: 'Leh Muuqaal',
      qfSaved: 'La Kaydiyay',
      qfExpired: 'Dhacay',
      qfReported: 'La Sheegay',
      resultsCount: 'Natiijooyinka Muuqda:',
      saveAd: 'Keydi',
      savedAd: 'Waa la keydiyay',
      reportAd: 'Soo Sheeg',
      reportedConfirm: 'Ma u gudbisaa xayeysiiskan maamulka si loo hubiyo?',
      reportedDone: 'Mahadsanid. Xayeysiiskan waxaa loo gudbiyay hubinta maamulka.',
      showViewsBtn: 'Tirada Daawashada',
      viewsLabel: 'Daawasho',
      rejectReasonPrompt: 'Dooro sababta diidmada:\n1 = Rasiidka lacag-bixinta oo maqan ama aan caddayn\n2 = Muddadii 5-ta daqiiqo ahayd way dhammaatay\n3 = Sawirrada badeecadda oo aan dhammaystirnayn\n4 = Jebinta shuruudaha suuqa',
      rejectReasons: {
        '1': 'Rasiidka xawilaadda lacagta waa maqan yahay ama ma cadda.',
        '2': 'Muddadii 5-ta daqiiqo ahayd ee bixinta khidmada way dhammaatay.',
        '3': 'Sawirrada looga baahanayay badeecadda ma dhammaystirna.',
        '4': 'Nuxurka xayeysiisku wuxuu ka hor imaanayaa shuruudaha suuqa Iska Iibi.'
      },
      notifySellerApproveWa: 'Salaan! Xayeysiiskaagii Iska Iibi waa LA AQBALAY haddana wuu muuqdaa:',
      notifySellerRejectWa: 'Salaan, xayeysiiskaagii Iska Iibi lama aqbalin. Sababta:',
      secStoreTitle: 'Tallaabada 1 • 3-da Goobood ee Ugu Horreeya',
      secDetailsTitle: 'Tallaabada 2 • Faahfaahinta Xayeysiiska',
      secMediaTitle: 'Tallaabada 3 • Sawirrada & Muuqaalka'
    },
    ar: {
      pageTitle: '⭐ إسكا إيبي | السوق الرسمي والمتاجر الموثقة',
      logoText: 'إسكا إيبي',
      loginBtn: '🔐 دخول المتجر',
      loginModalTitle: '🔐 بوابة المتاجر — تسجيل الدخول',
      loginModalSub: 'اختر ما إذا كنت تملك متجراً مسجلاً مسبقاً أو ترغب في تسجيل متجر جديد.',
      existingClientBtn: '👤 متجر مسجل مسبقاً',
      existingClientSub: 'سجّل دخولك باسم متجرك وكلمة السر لتعبئة بياناتك تلقائياً بسهولة.',
      newClientBtn: '✨ تسجيل متجر جديد',
      newClientSub: 'أنشئ اسماً فريداً لمتجرك، وحدد كلمة سر قوية، واحفظ كلمة استرداد آمنة.',
      existingClientSuccess: 'تم تسجيل الدخول إلى متجرك بنجاح!',
      newClientPrepared: 'تم تجهيز إعداد المتجر الجديد. أكمل الحقول أدناه لنشر أول إعلان لك.',
      changePassTabBtn: '🔄 تغيير كلمة السر',
      recoverTabBtn: '🔑 استرداد كلمة السر',
      changeRecWordTabBtn: '🛡️ كلمة الاسترداد',
      changeRecWordTitle: 'عرض أو تحديث كلمة الاسترداد الخاصة بالمتجر',
      changeRecWordSub: 'أدخل رقم هاتفك المسجل مع كلمة السر الحالية أو كلمة الاسترداد السابقة لعرضها أو تحديثها.',
      showRecWordBtn: '👁️ تحقق وأظهر الكلمة',
      newRecWordLabel: 'كلمة الاسترداد الجديدة',
      newRecWordPlaceholder: 'أدخل كلمة استرداد جديدة (حرفان على الأقل)',
      newRecWordShort: 'يجب أن تتكون كلمة الاسترداد من حرفين على الأقل.',
      saveRecWordBtn: '💾 حفظ الكلمة الجديدة',
      recWordChangedSuccess: 'تم تحديث كلمة الاسترداد الخاصة بالمتجر بنجاح!',
      changePassTitle: 'تغيير كلمة السر عبر التحقق من واتساب',
      changePassSub: 'الخطوة 1: تحقق من رقم الهاتف وكلمة الاسترداد. الخطوة 2: أدخل رمز التحقق المكون من 6 أرقام لتعيين كلمة سر جديدة.',
      sendOtpBtn: '📲 إرسال رمز من 6 أرقام إلى واتساب المتجر',
      otpLabel: 'رمز التحقق (6 أرقام)',
      otpPlaceholder: 'أدخل الرمز المكون من 6 أرقام المرسل إلى واتساب',
      otpSentNotice: 'تم إرسال رمز التحقق حصراً إلى رقم واتساب مالك المتجر:',
      otpInvalid: 'الرمز غير صحيح. يرجى إدخال رمز التحقق المكون من 6 أرقام بدقة.',
      newPassLabel: 'كلمة السر الجديدة للمتجر',
      newPassPlaceholder: 'أدخل كلمة سر جديدة (4 أحرف على الأقل)',
      newPassShort: 'يجب أن تتكون كلمة السر من 4 أحرف على الأقل.',
      confirmNewPassBtn: '✅ تحديث كلمة السر',
      passwordChangedSuccess: 'تم تحديث كلمة سر المتجر في جميع إعلاناتك بنجاح!',
      phoneAlreadyReservedError: 'تنبيه: رقم الهاتف هذا مرتبط مسبقاً بمتجر آخر. يُسمح بربط كل رقم هاتف بمتجر واحد فقط.',
      storeAlreadyReservedError: 'تنبيه: اسم المتجر هذا مسجل مسبقاً. يرجى تسجيل الدخول بكلمة السر الخاصة به أو اختيار اسم آخر.',
      adminAssistBtn: '🛡️ دعم التحقق من الإدارة',
      adminAssistTitle: '🛡️ التحقق من المتجر وإعادة تعيين كلمة السر (الإدارة)',
      adminAssistSub: 'ابحث عن المتجر برقم الهاتف أو الاسم للتحقق من الملكية وإعادة ضبط بيانات الدخول.',
      adminLookupBtn: '🔍 البحث في سجل المتاجر',
      adminNotFoundStore: 'لم يتم العثور على سجل متجر مطابق لرقم الهاتف أو الاسم المدخل.',
      adminFoundAccountPrefix: 'ملف المتجر الموثق:',
      adminResetPassLabel: 'تعيين كلمة سر جديدة للمتجر',
      adminResetPassPlaceholder: 'أدخل كلمة سر جديدة (4 أحرف على الأقل)',
      adminSaveResetBtn: '💾 حفظ كلمة السر (كمدير)',
      adminResetSuccess: 'تم تحديث كلمة سر المتجر بنجاح من قِبل الإدارة.',
      adminAssistHint: 'هل تحتاج إلى مساعدة في استرداد حسابك؟ تواصل مع فريق الإدارة للتحقق عبر الهاتف.',
      search: '🔍 ابحث باسم المنتج، الماركة، اسم المتجر، أو المدينة...',
      add: 'نشر إعلان جديد',
      addSub: 'أدخل تفاصيل المنتج بوضوح ودقة للتواصل المباشر مع المشترين الجادين.',
      nextStepBtn: 'التالي ➡️',
      prevStepBtn: '⬅️ السابق',
      step1Incomplete: 'يرجى تعبئة الحقول الثلاثة الأولى (اسم المتجر، كلمة السر، وكلمة الاسترداد) قبل الانتقال.',
      step2Incomplete: 'يرجى تعبئة تفاصيل الإعلان المطلوبة ورمز PIN المكون من 4 أرقام قبل الانتقال.',
      all: 'جميع الأقسام',
      electronics: 'إلكترونيات',
      cars: 'مركبات / سيارات',
      realEstate: 'عقارات',
      fashion: 'الأزياء والسلع الاستهلاكية',
      services: 'خدمات',
      catSpecsHeader: 'المواصفات التفصيلية للقسم',
      specPropertyType: 'نوع العقار',
      specPropertyTypePh: 'مثال: منزل، فيلا، شقة، أرض',
      specAreaSqm: 'المساحة بالمتر المربع (م²)',
      specAreaSqmPh: 'مثال: 250',
      specRoomsCount: 'عدد الغرف',
      specRoomsCountPh: 'مثال: 4',
      specVehicleType: 'نوع المركبة',
      specVehicleTypePh: 'مثال: سيدان، دفع رباعي، شاحنة، دراجة',
      specVehicleModel: 'الماركة والموديل',
      specVehicleModelPh: 'مثال: تويوتا بروبوكس، لاندكروزر',
      specManufactureYear: 'سنة الصنع',
      specManufactureYearPh: 'مثال: 2019',
      specMileage: 'المسافة المقطوعة (كم)',
      specMileagePh: 'مثال: 85000',
      specFuelType: 'نوع الوقود',
      specFuelTypePh: 'مثال: بنزين، ديزل، هايبرد',
      specDeviceType: 'نوع الجهاز',
      specDeviceTypePh: 'مثال: هاتف ذكي، حاسوب، تلفاز، ملحقات',
      specBrand: 'العلامة التجارية',
      specBrandPh: 'مثال: آبل، سامسونج، HP، ديل',
      specStorageMemory: 'حجم الذاكرة / التخزين',
      specStorageMemoryPh: 'مثال: 256 جيجا / 8 رام',
      specFashionType: 'نوع المنتج',
      specFashionTypePh: 'مثال: نعال، أقمصة، لباس نساء، لباس رجال',
      specFashionSize: 'المقاس',
      specFashionSizePh: 'مثال: L, XL, 42',
      specFashionColor: 'اللون',
      specFashionColorPh: 'مثال: أسود، أبيض، كحلي',
      specItemCondition: 'حالة المنتج',
      specItemConditionPh: 'مثال: جديد، شبه جديد، مستعمل',
      specServiceField: 'مجال الخدمة',
      specServiceFieldPh: 'مثال: صيانة، تصميم، توصيل، تدريس',
      specPricingModel: 'نموذج التسعير',
      specPricingModelPh: 'مثال: سعر ثابت، بالساعة، حسب المشروع',
      usd: 'دولار أمريكي ($)',
      sos: 'شلن صومالي (SOS)',
      etb: 'بير إثيوبي (ETB)',
      newest: 'الأحدث أولاً',
      low: 'السعر: من الأقل إلى الأعلى',
      high: 'السعر: من الأعلى إلى الأقل',
      loading: 'جارٍ تحميل الإعلانات الموثقة...',
      empty: 'لا توجد إعلانات نشطة حالياً. كن أول من ينشر إعلانه!',
      noResults: 'لا توجد إعلانات تطابق معايير البحث أو التصفية.',
      details: 'عرض التفاصيل',
      contact: 'محادثة عبر واتساب',
      image: 'صور المنتج (عرض من 4 زوايا)',
      imageModeLabel: 'اختر نوع الصور',
      singleImageOption: 'صورة واحدة',
      fourSidesOption: 'صور الزوايا الأربع',
      singleImageLabel: 'الصورة الرئيسية للمنتج',
      singleImageRequired: 'يرجى رفع صورة رئيسية واضحة للمنتج.',
      side1: 'الزاوية 1 — الواجهة الأمامية',
      side2: 'الزاوية 2 — الجانب الأيمن',
      side3: 'الزاوية 3 — الواجهة الخلفية',
      side4: 'الزاوية 4 — الجانب الأيسر',
      videoLabel: 'إتاحة اختيار فيديو (اختياري • بحد أقصى 50 ثانية)',
      videoTooLong: 'يجب ألا تتجاوز مدة الفيديو 50 ثانية.',
      selected: 'معاينة العرض من 4 زوايا',
      remove: 'إزالة',
      store: 'اسم المتجر',
      storePlaceholder: 'أدخل اسم متجرك (مثال: متجر النور للإلكترونيات)',
      storePass: 'كلمة سر حساب المتجر',
      storePassPlaceholder: 'أنشئ أو أدخل كلمة سر متجرك',
      recoveryWord: 'كلمة استرداد الحساب',
      recoveryWordPlaceholder: 'أدخل كلمة سرية سهلة التذكر (مثال: جالكعيو)',
      recoveryWordHint: 'احتفظ بهذه الكلمة في مكان آمن — ستحتاجها لاستعادة كلمة سر متجرك إذا نسيتها.',
      recoveryWordRequired: 'يرجى إدخال كلمة استرداد لحماية حساب متجرك.',
      recoverPassBtn: '🔑 استرداد / إعادة تعيين كلمة السر',
      recoverPassTitle: 'استرداد حساب المتجر وكلمة السر',
      recoverPassSub: 'أدخل رقم واتساب المسجل وكلمة الاسترداد لاسترجاع كلمة السر أو إعادة تعيينها.',
      recoverPhonePlaceholder: 'أدخل الرقم المسجل (مثال: 252907...)',
      recoverSubmitBtn: 'تحقق وأظهر كلمة السر',
      recoverNotFound: 'لم يتم العثور على متجر يطابق رقم الهاتف وكلمة الاسترداد. يرجى التأكد من البيانات.',
      recoverFoundPrefix: 'تم التحقق بنجاح! بيانات متجرك:',
      title: 'عنوان المنتج / الإعلان',
      titlePlaceholder: 'أدخل اسم المنتج بوضوح (مثال: آيفون 15 برو ماكس 256 جيجا)',
      category: 'قسم المنتج',
      location: 'المدينة / الموقع',
      locationPlaceholder: 'أدخل المدينة أو الحي (مثال: جالكعيو، بوصاصو، مقديشو)',
      price: 'السعر المطلوب',
      pricePlaceholder: 'أدخل السعر بالأرقام (مثال: 250)',
      currency: 'العملة',
      negotiable: 'السعر قابل للتفاوض',
      phone: 'هاتف / واتساب البائع',
      phonePlaceholder: 'أدخل رقم واتساب فعال (مثال: 252907941910)',
      description: 'المواصفات التفصيلية وحالة المنتج',
      descriptionPlaceholder: 'اذكر حالة المنتج، المواصفات الأساسية، الملحقات المرفقة، وخيارات التسليم...',
      pin: 'رمز التعديل السريع (4 أرقام)',
      pinPlaceholder: '4 أرقام (مثال: 1234)',
      pinInvalid: 'يرجى إدخال رمز PIN صحيح مكون من 4 أرقام (مثال: 1234) لتعديل النصوص مستقبلاً.',
      adminPassPlaceholder: 'أدخل كلمة سر المشرف الرئيسية',
      publish: 'نشر الإعلان الآن',
      publishing: 'جارٍ نشر الإعلان...',
      success: 'تم نشر إعلانك بنجاح.',
      error: 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.',
      imageError: 'فشل رفع الصور. يرجى التحقق من الاتصال والمحاولة مرة أخرى.',
      imageRequired: 'يرجى رفع الصور لجميع الزوايا الأربع قبل النشر.',
      invoiceRequired: 'يرجى إرفاق إيصال التحويل المالي.',
      imageLimit: 'الحد الأقصى المسموح به هو 10 صور.',
      invalidImage: 'يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).',
      invalidVideo: 'يرجى اختيار ملف فيديو صالح (MP4, WebM, MOV).',
      viewing: 'تصفح متجر:',
      share: 'مشاركة رابط المتجر',
      shareAd: 'مشاركة رابط الإعلان',
      linkCopied: 'تم نسخ الرابط إلى الحافظة!',
      copyLinkPrompt: 'انسخ هذا الرابط:',
      showAll: 'عرض جميع الإعلانات',
      logout: 'الخروج من وضع الإدارة',
      footerTitle: 'سوق إسكا إيبي',
      footer: 'إعلانات مبوبة مباشرة ومتاجر موثقة لتجارة سريعة وشفافة.',
      support: 'مكتب الدعم الرسمي:',
      negotiableTag: 'قابل للتفاوض',
      adminInvalid: 'تم رفض الوصول: كلمة سر المشرف غير صحيحة.',
      adminBanner: '🛡️ وضع إشراف الإدارة نشط — إدارة الموافقات، الظهور، ودعم المتاجر.',
      adminFilterAll: 'جميع الإعلانات (النشطة + قيد المراجعة)',
      adminFilterPending: 'قيد المراجعة فقط',
      adminFilterApproved: 'المقبولة فقط',
      adminFilterHidden: 'المخفية فقط',
      adminFilterSold: 'المباعة فقط',
      adminPinTitle: 'مصادقة المشرف',
      adminPinSub: 'أدخل كلمة سر المشرف الرئيسية للوصول إلى أدوات الإدارة.',
      adminPassLabel: 'كلمة سر المشرف الرئيسية',
      adminUnlockBtn: 'فتح لوحة الإدارة',
      approveBtn: 'موافقة',
      rejectBtn: 'رفض + إشعار',
      hideBtn: 'إخفاء',
      unhideBtn: 'إظهار',
      soldBtn: 'تحديد كمباع',
      unsoldBtn: 'تحديد كمتاح',
      deleteBtn: 'حذف نهائي',
      confirmDelete: 'هل أنت متأكد من رغبتك في حذف هذا الإعلان نهائياً؟',
      pendingTag: 'قيد المراجعة',
      soldTag: 'تم البيع',
      hiddenTag: 'مخفي',
      expiredTag: 'منتهي الصلاحية',
      reportedTag: 'مُبلّغ عنه',
      verifiedStoreTag: 'متجر موثق',
      heroTitle: '🌟 الإعلانات المميزة',
      heroSub: 'أبرز المنتجات المتوفرة حالياً',
      paymentNotice: 'يرجى إتمام التحويل إلى الحساب الرسمي وإرفاق إيصال الدفع.',
      paymentNumberLabel: 'رقم الحساب الرسمي:',
      paymentNameLabel: 'اسم صاحب الحساب:',
      durationLabel: 'مدة الإعلان',
      weekOption: 'أسبوع واحد — $3',
      monthOption: 'شهر واحد — $5',
      feeWeekText: 'الرسوم: $3 (أسبوع واحد)',
      feeMonthText: 'الرسوم: $5 (شهر واحد)',
      invoiceLabel: 'صورة إيصال الدفع',
      invoicePreviewAlt: 'معاينة إيصال الدفع',
      viewInvoiceBtn: 'عرض إيصال الدفع',
      noInvoiceTag: 'لا يوجد إيصال مرفق',
      postUploadTitle: 'تم نشر إعلانك بنجاح!',
      postUploadBody: 'إعلانك متاح الآن ويمكن للمشترين مشاهدته.',
      postUpload5Min: 'ملاحظة: يرجى التأكد من إتمام التحقق من الدفع خلال 5 دقائق عند الاقتضاء.',
      postUploadWelcome: 'يُعرض إعلانك الآن أمام المشترين النشطين في إسكا إيبي. شكراً لتعاملك معنا!',
      okBtn: 'تم',
      editBtn: 'تعديل سريع (PIN)',
      editModalTitle: 'تعديل تفاصيل الإعلان (النصوص فقط)',
      editModalNote: 'سياسة الأمان: يمكن تعديل الحقول النصية فقط باستخدام رمز PIN المكون من 4 أرقام. تبقى الصور والفيديو مقفلة.',
      enterEditPin: 'أدخل رمز PIN المكون من 4 أرقام الذي أنشأته لهذا الإعلان:',
      wrongEditPin: 'رمز PIN غير صحيح. يرجى التحقق من الرمز والمحاولة مرة أخرى.',
      saveChangesBtn: 'حفظ التغييرات',
      editSuccess: 'تم تحديث تفاصيل الإعلان بنجاح.',
      freePromoToggleOn: 'الفترة الترويجية المجانية: مفعّلة',
      freePromoToggleOff: 'الفترة الترويجية المجانية: متوقفة',
      freePromoBanner: '🎉 عرض ترويجي: النشر مجاني 100% حالياً لجميع المتاجر! انشر إعلانات غير محدودة بدون أي رسوم.',
      freePromoBadge: 'نشر مجاني ترويجي',
      onboardingTitle: '🚀 مرحباً بك في متاجر إسكا إيبي',
      onboardingGuide: 'طريقة الاستخدام: أدخل بيانات متجرك، صف منتجك، ارفع صورة واحدة أو 4 صور من زوايا مختلفة، وأضف فيديو حتى 50 ثانية اختيارياً.',
      onboardingExistingBtn: 'متجر مسجل — تسجيل الدخول',
      onboardingNewBtn: 'متجر جديد — ابدأ الآن',
      storeReservedError: 'تنبيه: اسم المتجر هذا مسجل مسبقاً. أدخل كلمة السر الخاصة به أو اختر اسماً فريداً.',
      storeZoneHint: 'يتم حجز اسم متجرك ورقم هاتفك حصرياً لحسابك عند أول عملية نشر.',
      qfAll: 'الكل',
      qfNegotiable: 'قابل للتفاوض',
      qfVideo: 'مع فيديو',
      qfSaved: 'المحفوظات',
      qfExpired: 'منتهي',
      qfReported: 'مُبلّغ عنه',
      resultsCount: 'النتائج المعروضة:',
      saveAd: 'حفظ',
      savedAd: 'محفوظ',
      reportAd: 'إبلاغ',
      reportedConfirm: 'هل تريد إرسال هذا الإعلان لمراجعة الإدارة؟',
      reportedDone: 'شكراً لك. تم إرسال الإعلان للمراجعة.',
      showViewsBtn: 'عدد المشاهدات',
      viewsLabel: 'مشاهدة',
      rejectReasonPrompt: 'اختر سبب الرفض:\n1 = إيصال الدفع مفقود أو غير واضح\n2 = انتهت مهلة الدفع (5 دقائق)\n3 = صور المنتج غير مكتملة\n4 = مخالفة سياسات السوق',
      rejectReasons: {
        '1': 'إيصال التحويل المالي مفقود أو غير واضح.',
        '2': 'انتهت مهلة الـ 5 دقائق المحددة لدفع الرسوم.',
        '3': 'صور المنتج المطلوبة غير مكتملة.',
        '4': 'محتوى الإعلان يخالف إرشادات سوق إسكا إيبي.'
      },
      notifySellerApproveWa: 'مرحباً! تمت الموافقة على إعلانك في إسكا إيبي وأصبح متاحاً الآن:',
      notifySellerRejectWa: 'مرحباً، تعذرت الموافقة على إعلانك في إسكا إيبي. السبب:',
      secStoreTitle: 'الخطوة 1 • الحقول الثلاثة الأولى',
      secDetailsTitle: 'الخطوة 2 • تفاصيل الإعلان',
      secMediaTitle: 'الخطوة 3 • الصور والفيديو'
    }
  };

  const ANGLE_NAMES = {
    en: ['Front', 'Right', 'Back', 'Left'],
    so: ['Hore', 'Midig', 'Dambe', 'Bidix'],
    ar: ['الأمام', 'اليمين', 'الخلف', 'اليسار']
  };

  const CATEGORY_IDS = {
    'الكل': 'all',
    'عقارات': 'realEstate',
    'سيارات': 'cars',
    'إلكترونيات': 'electronics',
    'الأزياء والسلع الاستهلاكية': 'fashion',
    'خدمات': 'services'
  };

  const CATEGORY_DEFINITIONS = [
    { value: 'عقارات', id: 'catRealEstate', optId: 'optRealEstate', icon: '🏢', key: 'realEstate' },
    { value: 'سيارات', id: 'catCars', optId: 'optCars', icon: '🚗', key: 'cars' },
    { value: 'إلكترونيات', id: 'catElec', optId: 'optElec', icon: '📱', key: 'electronics' },
    { value: 'الأزياء والسلع الاستهلاكية', id: 'catFashion', optId: 'optFashion', icon: '👗', key: 'fashion' },
    { value: 'خدمات', id: 'catServices', optId: 'optServices', icon: '🛠️', key: 'services' }
  ];

  const CATEGORY_SPEC_FIELDS = {
    'عقارات': [
      { key: 'property_type', labelKey: 'specPropertyType', phKey: 'specPropertyTypePh', type: 'text' },
      { key: 'area_sqm', labelKey: 'specAreaSqm', phKey: 'specAreaSqmPh', type: 'number' },
      { key: 'rooms_count', labelKey: 'specRoomsCount', phKey: 'specRoomsCountPh', type: 'number' }
    ],
    'سيارات': [
      { key: 'vehicle_type', labelKey: 'specVehicleType', phKey: 'specVehicleTypePh', type: 'text' },
      { key: 'vehicle_model', labelKey: 'specVehicleModel', phKey: 'specVehicleModelPh', type: 'text' },
      { key: 'manufacture_year', labelKey: 'specManufactureYear', phKey: 'specManufactureYearPh', type: 'number' },
      { key: 'mileage_km', labelKey: 'specMileage', phKey: 'specMileagePh', type: 'number' },
      { key: 'fuel_type', labelKey: 'specFuelType', phKey: 'specFuelTypePh', type: 'text' }
    ],
    'إلكترونيات': [
      { key: 'device_type', labelKey: 'specDeviceType', phKey: 'specDeviceTypePh', type: 'text' },
      { key: 'brand', labelKey: 'specBrand', phKey: 'specBrandPh', type: 'text' },
      { key: 'storage_memory', labelKey: 'specStorageMemory', phKey: 'specStorageMemoryPh', type: 'text' }
    ],
    'الأزياء والسلع الاستهلاكية': [
      { key: 'fashion_type', labelKey: 'specFashionType', phKey: 'specFashionTypePh', type: 'text' },
      { key: 'fashion_size', labelKey: 'specFashionSize', phKey: 'specFashionSizePh', type: 'text' },
      { key: 'fashion_color', labelKey: 'specFashionColor', phKey: 'specFashionColorPh', type: 'text' },
      { key: 'item_condition', labelKey: 'specItemCondition', phKey: 'specItemConditionPh', type: 'text' }
    ],
    'خدمات': [
      { key: 'service_field', labelKey: 'specServiceField', phKey: 'specServiceFieldPh', type: 'text' },
      { key: 'pricing_model', labelKey: 'specPricingModel', phKey: 'specPricingModelPh', type: 'text' }
    ]
  };

  function resolveCategoryValue(rawCat) {
    const norm = normalizeText(rawCat);
    if (!norm || norm === normalizeText('الكل') || norm === 'all') return 'الكل';
    if (norm === normalizeText('عقارات') || norm.includes('real estate') || norm.includes('guryo')) return 'عقارات';
    if (norm === normalizeText('سيارات') || norm.includes('vehicle') || norm.includes('car') || norm.includes('gaadiid')) return 'سيارات';
    if (norm === normalizeText('إلكترونيات') || norm.includes('electronic') || norm.includes('elektaroonig')) return 'إلكترونيات';
    if (norm === normalizeText('الأزياء والسلع الاستهلاكية') || norm.includes('fashion') || norm.includes('dharka') || norm.includes('ازياء') || norm.includes('ملابس')) {
      return 'الأزياء والسلع الاستهلاكية';
    }
    if (norm === normalizeText('خدمات') || norm.includes('service') || norm.includes('adeeg')) return 'خدمات';
    return String(rawCat || '').trim();
  }

  function syncCategorySelectAndPills() {
    const catSelect = $('#category');
    if (catSelect) {
      const currentVal = resolveCategoryValue(catSelect.value);
      catSelect.innerHTML = CATEGORY_DEFINITIONS.map(cat => `
        <option value="${escapeHtml(cat.value)}" id="${escapeHtml(cat.optId)}">${cat.icon} ${escapeHtml(t(cat.key))}</option>
      `).join('');
      if (CATEGORY_DEFINITIONS.some(c => c.value === currentVal)) {
        catSelect.value = currentVal;
      }
      if (catSelect.dataset.specBound !== '1') {
        catSelect.dataset.specBound = '1';
        catSelect.addEventListener('change', () => {
          renderDynamicCategoryFields(catSelect.value);
        });
      }
    }

    const pillsContainer = $('#categoryPills');
    if (pillsContainer) {
      const activeNorm = normalizeText(state.category || 'الكل');
      const pillsHtml = [
        `<button type="button" class="pill ${!state.category || activeNorm === normalizeText('الكل') ? 'active' : ''}" data-cat="الكل" id="catAll">🏠 ${escapeHtml(t('all'))}</button>`,
        ...CATEGORY_DEFINITIONS.map(cat => {
          const isActive = activeNorm === normalizeText(cat.value);
          return `<button type="button" class="pill ${isActive ? 'active' : ''}" data-cat="${escapeHtml(cat.value)}" id="${escapeHtml(cat.id)}">${cat.icon} ${escapeHtml(t(cat.key))}</button>`;
        })
      ].join('');
      pillsContainer.innerHTML = pillsHtml;
      $$('[data-cat]', pillsContainer).forEach(button => {
        button.addEventListener('click', () => {
          state.category = button.dataset.cat === 'الكل' ? '' : button.dataset.cat;
          $$('[data-cat]', pillsContainer).forEach(item => item.classList.remove('active'));
          button.classList.add('active');
          renderListings();
        });
      });
    }
  }

  function renderDynamicCategoryFields(categoryValue, existingSpecs = null) {
    const catSelect = $('#category');
    const catGroup = catSelect?.closest('.form-group') || catSelect?.parentElement;
    if (!catGroup) return;

    let box = $('#dynamicCategorySpecsBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'dynamicCategorySpecsBox';
      box.className = 'isk-dynamic-specs-box';
      catGroup.insertAdjacentElement('afterend', box);
    }

    const resolvedCat = resolveCategoryValue(categoryValue || catSelect.value || 'عقارات');
    const fields = CATEGORY_SPEC_FIELDS[resolvedCat] || [];
    if (!fields.length) {
      box.innerHTML = '';
      box.style.display = 'none';
      return;
    }

    const prevValues = existingSpecs && typeof existingSpecs === 'object' ? { ...existingSpecs } : {};
    $$('[data-cat-spec-key]', box).forEach(inp => {
      if (inp.value.trim()) {
        prevValues[inp.dataset.catSpecKey] = inp.value.trim();
      }
    });

    box.style.display = 'block';
    box.innerHTML = `
      <div class="isk-dynamic-specs-title">✨ ${escapeHtml(t('catSpecsHeader'))} — ${escapeHtml(categoryLabel(resolvedCat))}</div>
      <div class="isk-dynamic-specs-grid">
        ${fields.map(f => {
          const val = prevValues[f.key] ?? '';
          return `
            <div class="form-group" style="margin-bottom:0;">
              <label for="catSpec_${escapeHtml(f.key)}">${escapeHtml(t(f.labelKey))}</label>
              <input
                type="${escapeHtml(f.type || 'text')}"
                id="catSpec_${escapeHtml(f.key)}"
                data-cat-spec-key="${escapeHtml(f.key)}"
                value="${escapeHtml(val)}"
                placeholder="${escapeHtml(t(f.phKey))}"
              >
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function collectDynamicCategorySpecs() {
    const box = $('#dynamicCategorySpecsBox');
    if (!box) return null;
    const specs = {};
    let hasValue = false;
    $$('[data-cat-spec-key]', box).forEach(inp => {
      const k = inp.dataset.catSpecKey;
      const v = String(inp.value || '').trim();
      if (k && v) {
        specs[k] = v;
        hasValue = true;
      }
    });
    return hasValue ? specs : null;
  }

  function extractParsedSpecsFromItem(item) {
    if (item?.category_specs && typeof item.category_specs === 'object') {
      return item.category_specs;
    }
    const desc = String(item?.description || '');
    const match = desc.match(/\[SPECS:([^\]]+)\]/);
    if (!match) return null;
    const parsed = {};
    match[1].split('|').forEach(pair => {
      const idx = pair.indexOf('=');
      if (idx > 0) {
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (k && v) parsed[k] = v;
      }
    });
    return Object.keys(parsed).length ? parsed : null;
  }

  function cleanDescriptionText(rawDesc) {
    return String(rawDesc || '').replace(/\s*\[SPECS:[^\]]+\]\s*/g, '').trim();
  }

  function formatCategorySpecsTags(item, maxItems = 3) {
    const specs = extractParsedSpecsFromItem(item);
    if (!specs || typeof specs !== 'object') return '';
    const resolvedCat = resolveCategoryValue(item.category);
    const defs = CATEGORY_SPEC_FIELDS[resolvedCat] || [];
    const labelMap = Object.fromEntries(defs.map(d => [d.key, t(d.labelKey)]));
    const entries = Object.entries(specs).filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');
    if (!entries.length) return '';
    const sliced = maxItems > 0 ? entries.slice(0, maxItems) : entries;
    return `
      <div class="isk-specs-pills">
        ${sliced.map(([k, v]) => {
          const lbl = labelMap[k] || k;
          return `<span class="isk-spec-chip"><strong>${escapeHtml(lbl)}:</strong> ${escapeHtml(v)}</span>`;
        }).join('')}
      </div>
    `;
  }

  function injectCartonStyles() {
    if (document.getElementById('carton4dStyles')) return;
    const style = document.createElement('style');
    style.id = 'carton4dStyles';
    style.textContent = `
      @keyframes iskFloatCard {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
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
      #listingsGrid > .card:nth-child(2n) { animation-delay: 1.1s; }
      #listingsGrid > .card:nth-child(3n) { animation-delay: 2.1s; }
      #listingsGrid > .card:hover {
        box-shadow: 0 20px 38px rgba(15, 23, 42, 0.16) !important;
      }
      .listing-dots-menu.hidden { display: none !important; }
      .listing-dots-menu {
        max-width: min(230px, calc(100vw - 24px)) !important;
        border-radius: 14px !important;
        padding: 8px !important;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.28) !important;
      }
      h1, h2, h3, h4, .card-title, .modal-header h2, .modal-header h3, .custom-overlay-card h3 {
        color: var(--text-color, #0f172a);
        font-weight: 800;
        letter-spacing: -0.01em;
        line-height: 1.3;
      }
      body.dark h1, body.dark h2, body.dark h3, body.dark h4,
      body.dark .card-title, body.dark .custom-overlay-card h3 {
        color: #f8fafc;
      }
      .form-group label {
        display: block;
        font-weight: 700;
        font-size: 0.9rem;
        color: var(--text-color, #1e293b);
        margin-bottom: 6px;
      }
      body.dark .form-group label { color: #e2e8f0; }
      input[type="text"], input[type="number"], input[type="password"], input[type="tel"], input[type="search"], select, textarea {
        background-color: #f1f5f9 !important;
        color: #0f172a !important;
        border: 1.5px solid #cbd5e1 !important;
        border-radius: 11px !important;
        padding: 10px 13px !important;
        font-size: 0.94rem !important;
        transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease !important;
        width: 100%;
        box-sizing: border-box;
      }
      input::placeholder, textarea::placeholder { color: #64748b !important; opacity: 0.9 !important; }
      input:focus, select:focus, textarea:focus {
        background-color: #ffffff !important;
        border-color: var(--primary, #0f766e) !important;
        box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14) !important;
        outline: none !important;
      }
      body.dark input[type="text"], body.dark input[type="number"], body.dark input[type="password"], body.dark input[type="tel"], body.dark input[type="search"], body.dark select, body.dark textarea {
        background-color: rgba(30, 41, 59, 0.72) !important;
        color: #f1f5f9 !important;
        border-color: rgba(148, 163, 184, 0.35) !important;
      }
      body.dark input::placeholder, body.dark textarea::placeholder { color: #94a3b8 !important; }
      body.dark input:focus, body.dark select:focus, body.dark textarea:focus {
        background-color: #1e293b !important;
        border-color: #2dd4bf !important;
        box-shadow: 0 0 0 3px rgba(45, 212, 191, 0.18) !important;
      }
      .isk-dynamic-specs-box {
        margin: 12px 0 14px;
        padding: 12px 14px;
        border-radius: 12px;
        background: rgba(15, 118, 110, 0.06);
        border: 1px dashed rgba(15, 118, 110, 0.35);
      }
      body.dark .isk-dynamic-specs-box {
        background: rgba(45, 212, 191, 0.08);
        border-color: rgba(45, 212, 191, 0.35);
      }
      .isk-dynamic-specs-title {
        font-size: 0.86rem;
        font-weight: 800;
        color: var(--primary, #0f766e);
        margin-bottom: 10px;
      }
      body.dark .isk-dynamic-specs-title { color: #2dd4bf; }
      .isk-dynamic-specs-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 520px) {
        .isk-dynamic-specs-grid { grid-template-columns: 1fr; }
      }
      .isk-specs-pills { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
      .isk-spec-chip {
        font-size: 0.76rem;
        padding: 3px 9px;
        border-radius: 999px;
        background: rgba(15, 118, 110, 0.1);
        color: var(--text-color, #0f172a);
        border: 1px solid rgba(15, 118, 110, 0.22);
      }
      body.dark .isk-spec-chip {
        background: rgba(45, 212, 191, 0.14);
        color: #f1f5f9;
        border-color: rgba(45, 212, 191, 0.28);
      }
      .isk-login-choice-card {
        border: 1px solid var(--border, #cbd5e1);
        border-radius: 14px;
        padding: 14px;
        background: #f8fafc;
        display: flex;
        flex-direction: column;
        gap: 6px;
        transition: border-color 0.2s ease, transform 0.2s ease;
      }
      body.dark .isk-login-choice-card { background: rgba(30, 41, 59, 0.65); }
      .isk-login-choice-card:hover {
        border-color: var(--primary, #0f766e);
        transform: translateY(-2px);
      }
      .isk-tab-switch { display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; }
      .isk-otp-box {
        margin-top: 10px;
        padding: 12px;
        border-radius: 12px;
        background: rgba(16, 185, 129, 0.08);
        border: 1px solid rgba(16, 185, 129, 0.35);
      }
      .isk-admin-assist-box {
        margin-top: 12px;
        padding: 12px;
        border-radius: 12px;
        background: rgba(37, 99, 235, 0.07);
        border: 1px solid rgba(37, 99, 235, 0.3);
      }
      .isk-form-section-card {
        background: rgba(248, 250, 252, 0.85);
        border: 1px solid var(--border, #cbd5e1);
        border-radius: 16px;
        padding: 16px 18px;
        margin-bottom: 16px;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
      }
      body.dark .isk-form-section-card { background: rgba(15, 23, 42, 0.55); }
      .isk-form-section-title {
        font-size: 1.04rem;
        font-weight: 800;
        letter-spacing: 0.01em;
        color: var(--primary, #0f766e);
        margin: 0 0 14px 0;
        padding-bottom: 9px;
        border-bottom: 1.5px solid var(--border, #e2e8f0);
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      body.dark .isk-form-section-title { color: #2dd4bf; }
      .isk-wizard-nav {
        display: flex;
        gap: 10px;
        margin-top: 14px;
        align-items: center;
        justify-content: space-between;
      }
      .isk-wizard-nav .btn-primary,
      .isk-wizard-nav .btn-secondary {
        flex: 1;
      }
      .carton-4d-wrap {
        position: relative;
        width: 100%;
        min-height: 280px;
        aspect-ratio: 4 / 5;
        perspective: 1100px;
        overflow: hidden;
        border-radius: 14px;
        background: #f1f5f9;
        touch-action: pan-y;
        user-select: none;
      }
      body.dark .carton-4d-wrap { background: rgba(15, 23, 42, 0.72); }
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
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .carton-4d-face img { width: 100%; height: 100%; object-fit: contain; display: block; }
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
      .carton-4d-btn, .carton-4d-dots { pointer-events: auto; }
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
      .carton-4d-dot.active { background: #fff; transform: scale(1.25); }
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
        padding: 10px;
        background: #f8fafc;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      body.dark .side-picker-box { background: rgba(30, 41, 59, 0.65); }
      .side-picker-box label { font-size: 0.82rem; font-weight: 700; margin: 0; }
      .side-thumb-wrap {
        position: relative;
        border-radius: 8px;
        overflow: hidden;
        aspect-ratio: 4 / 5;
        background: #0f172a;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .side-thumb-wrap img { width: 100%; height: 100%; object-fit: contain; }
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
      .quick-filter-pills { display: flex; gap: 6px; flex-wrap: wrap; }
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
        object-fit: contain;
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
        padding: 20px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
      }
      .admin-control-bar {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px dashed rgba(148, 163, 184, 0.3);
      }
      .admin-action-btn {
        padding: 6px 12px;
        font-size: 0.78rem;
        font-weight: 700;
        border-radius: 8px;
        border: none;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        transition: transform 0.1s ease, opacity 0.2s;
      }
      .admin-action-btn:active { transform: scale(0.96); }
      .admin-btn-approve { background: #059669; color: #fff; }
      .admin-btn-hide { background: #d97706; color: #fff; }
      .admin-btn-sold { background: #2563eb; color: #fff; }
      .admin-btn-delete { background: #dc2626; color: #fff; }
      .isk-header-control {
        border-radius: 10px !important;
        padding: 0 12px !important;
        font-size: 0.84rem !important;
        font-weight: 700 !important;
        line-height: 1 !important;
        box-sizing: border-box !important;
      }
      .isk-bell-badge {
        margin-inline-start: 5px;
        background: #dc2626;
        color: #fff;
        font-size: 0.7rem;
        font-weight: 800;
        min-width: 17px;
        height: 17px;
        padding: 0 4px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .isk-error-guide {
        margin-top: 8px;
        padding: 9px 12px;
        border-radius: 10px;
        background: rgba(220, 38, 38, 0.09);
        border: 1px solid rgba(220, 38, 38, 0.35);
        color: #b91c1c;
        font-size: 0.82rem;
        font-weight: 700;
      }
      body.dark .isk-error-guide {
        background: rgba(248, 113, 113, 0.14);
        color: #fca5a5;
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
    }[char]));
  }

  function safeUrl(value) {
    try {
      const url = new URL(value, location.origin);
      if (['http:', 'https:', 'blob:', 'data:'].includes(url.protocol)) return url.href;
    } catch (_) {}
    return getCfg().DEFAULT_IMG;
  }

  function categoryLabel(category) {
    const resolved = resolveCategoryValue(category);
    const key = CATEGORY_IDS[resolved];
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
    const raw = item?.views ?? item?.views_count ?? 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  function setListingViewsCountEverywhere(id, count) {
    const cleanId = String(id);
    const num = Math.max(0, Number(count) || 0);
    state.listings.forEach(item => {
      if (item && String(item.id) === cleanId) {
        item.views = num;
        if ('views_count' in item) {
          item.views_count = num;
        }
      }
    });
  }

  
  function setCookieValue(name, value, days = 30) {
    try {
      const maxAge = Math.max(1, Math.floor(days * 86400));
      const secureFlag = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(String(value))}; Max-Age=${maxAge}; Path=/; SameSite=Lax${secureFlag}`;
    } catch (_) {}
  }

  function getCookieValue(name) {
    try {
      const target = `${encodeURIComponent(name)}=`;
      const parts = String(document.cookie || '').split(';');
      for (const rawPart of parts) {
        const part = rawPart.trim();
        if (part.startsWith(target)) {
          return decodeURIComponent(part.slice(target.length));
        }
      }
    } catch (_) {}
    return '';
  }

  function recordListingViewInCookie(listingId) {
    const cleanId = String(listingId || '').trim();
    if (!cleanId) return [];
    let history = [];
    try {
      const raw = getCookieValue('isk_viewed_listings');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) history = parsed;
    } catch (_) {
      history = [];
    }
    const nowIso = new Date().toISOString();
    const existing = history.find(x => x && String(x.id) === cleanId);
    if (existing) {
      existing.count = (Number(existing.count) || 0) + 1;
      existing.lastViewedAt = nowIso;
    } else {
      history.unshift({ id: cleanId, count: 1, lastViewedAt: nowIso });
    }
    const trimmed = history.slice(0, 60);
    setCookieValue('isk_viewed_listings', JSON.stringify(trimmed), 30);
    return trimmed;
  }

  function pushUserNotification(title, body, type = 'info') {
    if (!Array.isArray(state.notifications)) state.notifications = [];
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: String(title || ''),
      body: String(body || ''),
      type,
      createdAt: new Date().toISOString(),
      read: false
    };
    state.notifications.unshift(entry);
    state.notifications = state.notifications.slice(0, 30);
    setCookieValue('isk_notifications_log', JSON.stringify(state.notifications.slice(0, 15)), 14);
    updateNotificationBellBadge();
  }

  function getListingViewVisitorId() {
    if (sessionVisitorId) return sessionVisitorId;
    const cookieId = getCookieValue('isk_visitor_id');
    if (cookieId) {
      sessionVisitorId = cookieId;
      return sessionVisitorId;
    }
    sessionVisitorId = (window.crypto && typeof window.crypto.randomUUID === 'function')
      ? window.crypto.randomUUID()
      : `visitor_${Date.now()}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
    setCookieValue('isk_visitor_id', sessionVisitorId, 365);
    return sessionVisitorId;
  }

  async function incrementListingViewCount(item) {
    if (!item || item.id === undefined || item.id === null) return null;
    const id = String(item.id);
    const visitorId = getListingViewVisitorId();
    recordListingViewInCookie(id);

    const cfg = await ensureCloudConfigReady();
    let baselineCount = getListingViewsCount(item);

    if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
      try {
        const freshRows = await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}&select=id,views`);
        if (Array.isArray(freshRows) && freshRows[0]) {
          baselineCount = getListingViewsCount(freshRows[0]);
        }
      } catch (_) {}
    }

    const expectedNext = baselineCount + 1;
    setListingViewsCountEverywhere(id, expectedNext);

    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      return expectedNext;
    }

    let persistedInSupabase = false;
    const rpcPayloads = [
      { listing_id: id, p_listing_id: id, visitor_id: visitorId, p_visitor_id: visitorId },
      { listing_id: id, visitor_id: visitorId },
      { p_listing_id: id, p_visitor_id: visitorId },
      { listing_id: id },
      { p_listing_id: id },
      { id }
    ];

    for (const payload of rpcPayloads) {
      try {
        const result = await supabaseRestRequest('rpc/increment_listing_view', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        const rpcVal = Array.isArray(result) ? result[0] : result;
        const parsedRpc = Number(
          typeof rpcVal === 'object' && rpcVal !== null
            ? (rpcVal.views ?? rpcVal.views_count ?? rpcVal.count ?? rpcVal.increment_listing_view)
            : rpcVal
        );
        if (Number.isFinite(parsedRpc) && parsedRpc >= expectedNext) {
          setListingViewsCountEverywhere(id, parsedRpc);
          persistedInSupabase = true;
          break;
        }
        if (result !== null && result !== undefined && !(typeof rpcVal === 'object' && rpcVal !== null && 'error' in rpcVal)) {
          persistedInSupabase = true;
          break;
        }
      } catch (_) {}
    }

    if (!persistedInSupabase) {
      try {
        await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ views: expectedNext })
        });
        persistedInSupabase = true;
      } catch (err) {
        console.warn('Supabase view update failed:', err?.message || err);
      }
    }

    try {
      const confirmedRows = await supabaseRestRequest(`listings?id=eq.${encodeURIComponent(id)}&select=id,views`);
      if (Array.isArray(confirmedRows) && confirmedRows[0]) {
        const dbViews = getListingViewsCount(confirmedRows[0]);
        if (dbViews >= expectedNext) {
          setListingViewsCountEverywhere(id, dbViews);
          return dbViews;
        }
      }
    } catch (_) {}

    return expectedNext;
  }

  window.revealListingViews = async function(event, encodedId) {
    if (event) event.stopPropagation();
    const id = decodeURIComponent(String(encodedId));
    if (!state.revealedViewIds.includes(id)) {
      state.revealedViewIds.push(id);
    }
    const item = state.listings.find(x => String(x.id) === id);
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

  function buildRichSharePayload(url) {
    let parsedId = '';
    try {
      const u = new URL(url, location.origin);
      parsedId = u.searchParams.get('id') || '';
    } catch (_) {}
    const item = parsedId ? state.listings.find(x => String(x.id) === String(parsedId)) : null;
    if (!item) {
      return { title: document.title, text: document.title, shareText: url, url };
    }
    const pText = item.price !== null && item.price !== undefined && item.price !== ''
      ? `${Number(item.price).toLocaleString()} ${item.currency || 'USD'}${item.is_negotiable ? ' • ' + t('negotiableTag') : ''}`
      : t('negotiableTag');
    const cleanDesc = cleanDescriptionText(item.description || '').slice(0, 140);
    const shareTitle = `${item.title || ''} — ${pText}`.trim();
    const lines = [
      `🛍️ ${item.title || ''}`,
      `💰 ${pText}`,
      item.location ? `📍 ${item.location}` : '',
      item.store_name ? `🏪 ${item.store_name}` : '',
      cleanDesc ? `📝 ${cleanDesc}` : '',
      `🔗 ${url}`
    ].filter(Boolean);
    return {
      title: shareTitle,
      text: lines.slice(0, -1).join(' | '),
      shareText: lines.join('\n'),
      url
    };
  }

  function listingShareLink(id) {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set('id', String(id));
    const item = state.listings.find(x => String(x.id) === String(id));
    if (item) {
      if (item.title) url.searchParams.set('title', String(item.title).slice(0, 80));
      if (item.price !== null && item.price !== undefined && item.price !== '') {
        url.searchParams.set('price', `${item.price} ${item.currency || 'USD'}`);
      }
      if (item.location) url.searchParams.set('loc', String(item.location).slice(0, 50));
    }
    return url.href;
  }

  function storeShareLink(storeName) {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set('store', String(storeName));
    return url.href;
  }

  window.shareToFacebook = function(url) {
    const targetUrl = String(url || location.href);
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(targetUrl)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer');
  };

  window.copyShareLink = function(url) {
    const payload = buildRichSharePayload(url);
    if (navigator.share) {
      navigator.share({ title: payload.title, text: payload.text, url: payload.url }).catch(() => {});
      return;
    }
    const textToCopy = payload.shareText || payload.url;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(textToCopy)
        .then(() => alert(t('linkCopied')))
        .catch(() => prompt(t('copyLinkPrompt'), textToCopy));
    } else {
      prompt(t('copyLinkPrompt'), textToCopy);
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
    renderListings();
  };

  window.reportListing = function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    if (!confirm(t('reportedConfirm'))) return;
    if (!state.reportedIds.includes(id)) {
      state.reportedIds.push(id);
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
      let left = document.documentElement.dir === 'rtl' ? rect.left : rect.right - menuWidth;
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
        if (cube) cube.style.transform = `rotateY(${-step * 90}deg)`;
        const normalized = ((step % 4) + 4) % 4;
        if (label) label.textContent = `${normalized + 1}/4 • ${names[normalized]}`;
        dots.forEach((dot, idx) => dot.classList.toggle('active', idx === normalized));
      }

      layoutFaces();
      applyStep(step);
      prevBtn?.addEventListener('click', ev => { ev.stopPropagation(); layoutFaces(); applyStep(step - 1); });
      nextBtn?.addEventListener('click', ev => { ev.stopPropagation(); layoutFaces(); applyStep(step + 1); });
      dots.forEach((dot, idx) => {
        dot.addEventListener('click', ev => { ev.stopPropagation(); layoutFaces(); applyStep(idx); });
      });

      let startX = null;
      wrap.addEventListener('pointerdown', ev => { startX = ev.clientX; });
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

  function positionHeroShowcaseRelativeToResults() {
    const stage = $('#heroFloatStage');
    const grid = $('#listingsGrid');
    const qfBar = $('#quickFilterBar');
    if (!stage || !grid) return;
    const hasSearchQuery = Boolean(normalizeText(state.search));
    if (hasSearchQuery) {
      grid.insertAdjacentElement('afterend', stage);
    } else {
      const anchor = qfBar || grid;
      anchor.insertAdjacentElement('beforebegin', stage);
    }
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
          <span class="hero-float-badge">${escapeHtml(t('heroTitle'))}</span>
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
    positionHeroShowcaseRelativeToResults();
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
        <span>${escapeHtml(t('freePromoBanner'))}</span>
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
    positionHeroShowcaseRelativeToResults();
  }

  function syncFreePromoFormState() {
    const planCard = $('#iskSecPlanCard');
    const durationGroup = $('#listingDuration')?.closest('.form-group') || $('#listingDuration')?.parentElement;
    const invoiceGroup = $('#invoiceFile')?.closest('.form-group') || $('#invoiceFile')?.parentElement;
    const paymentBox = $('#paymentNoticeText')?.closest('.payment-box') || $('#paymentNoticeText')?.parentElement;
    const durationInput = $('#listingDuration');
    const invoiceInput = $('#invoiceFile');
    if (durationInput) durationInput.required = false;
    if (invoiceInput) invoiceInput.required = false;
    if (planCard) {
      planCard.style.display = 'none';
      planCard.remove();
    }
    if (durationGroup) {
      durationGroup.classList.add('hidden');
      durationGroup.style.display = 'none';
    }
    if (invoiceGroup) {
      invoiceGroup.classList.add('hidden');
      invoiceGroup.style.display = 'none';
    }
    if (paymentBox) {
      paymentBox.classList.add('hidden');
      paymentBox.style.display = 'none';
    }
  }

  // English is official primary; Somali & Arabic are clearly marked optional choices
  function syncLanguageSelectOptions() {
    const langSelect = $('#langSelect');
    if (!langSelect) return;
    const desired = [
      { value: 'en', label: '🌐 English (Official)' },
      { value: 'so', label: 'Soomaali (Optional)' },
      { value: 'ar', label: 'العربية (اختياري)' }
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

  function updateNotificationBellBadge() {
    const badge = $('#iskBellBadge');
    const unread = (state.notifications || []).filter(n => n && !n.read).length;
    if (badge) {
      badge.textContent = String(unread);
      badge.style.display = unread > 0 ? 'inline-flex' : 'none';
    }
  }

  window.openNotificationsModal = function() {
    let modal = $('#iskNotificationsModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'iskNotificationsModal';
      modal.className = 'custom-overlay-modal';
      document.body.appendChild(modal);
    }
    const list = Array.isArray(state.notifications) ? state.notifications : [];
    list.forEach(n => { if (n) n.read = true; });
    updateNotificationBellBadge();

    const bellTitle = state.language === 'ar' ? '🔔 الإشعارات والتنبيهات' : state.language === 'so' ? '🔔 Ogeysiisyada & Digniimaha' : '🔔 Notifications & Alerts';
    const emptyText = state.language === 'ar' ? 'لا توجد إشعارات جديدة حالياً.' : state.language === 'so' ? 'Ma jiraan ogeysiisyo cusub hadda.' : 'No notifications yet.';
    const clearText = state.language === 'ar' ? 'مسح الكل' : state.language === 'so' ? 'Nadiifi Dhammaan' : 'Clear All';

    modal.innerHTML = `
      <div class="custom-overlay-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <h3 style="margin:0;">${escapeHtml(bellTitle)}</h3>
          <div style="display:flex; gap:6px;">
            ${list.length ? `<button type="button" class="btn-secondary" id="btnClearNotifications">${escapeHtml(clearText)}</button>` : ''}
            <button type="button" class="btn-secondary" id="closeNotificationsModalBtn">✕</button>
          </div>
        </div>
        <div style="margin-top:12px; display:flex; flex-direction:column; gap:8px;">
          ${list.length ? list.map(n => `
            <div style="padding:10px 12px; border-radius:10px; border:1px solid var(--border, #cbd5e1); background:${n.type === 'error' ? 'rgba(220,38,38,0.08)' : 'rgba(15,118,110,0.07)'};">
              <div style="font-weight:800; font-size:0.9rem;">${escapeHtml(n.title)}</div>
              ${n.body ? `<div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">${escapeHtml(n.body)}</div>` : ''}
            </div>
          `).join('') : `<p style="color:var(--text-muted); font-size:0.88rem;">${escapeHtml(emptyText)}</p>`}
        </div>
      </div>
    `;
    modal.style.display = 'flex';
    $('#closeNotificationsModalBtn', modal)?.addEventListener('click', () => {
      modal.style.display = 'none';
    });
    $('#btnClearNotifications', modal)?.addEventListener('click', () => {
      state.notifications = [];
      setCookieValue('isk_notifications_log', '[]', 14);
      updateNotificationBellBadge();
      window.openNotificationsModal();
    });
  };

  function ensureHeaderLoginButton() {
    const langSelect = $('#langSelect');
    const adminBtn = $('#adminToggleBtn');
    const hostContainer = adminBtn?.parentElement || langSelect?.parentElement;

    if (hostContainer) {
      hostContainer.style.display = 'flex';
      hostContainer.style.alignItems = 'center';
      hostContainer.style.flexWrap = 'wrap';
      hostContainer.style.gap = '8px';
    }

    let bellBtn = $('#iskNotificationBellBtn');
    if (!bellBtn) {
      bellBtn = document.createElement('button');
      bellBtn.type = 'button';
      bellBtn.id = 'iskNotificationBellBtn';
      bellBtn.className = 'btn-secondary isk-header-control';
      bellBtn.setAttribute('aria-label', 'Notifications');
      bellBtn.innerHTML = `<span>🔔</span><span id="iskBellBadge" class="isk-bell-badge" style="display:none;">0</span>`;
      bellBtn.addEventListener('click', () => window.openNotificationsModal());
      if (adminBtn && adminBtn.parentElement) {
        adminBtn.insertAdjacentElement('beforebegin', bellBtn);
      } else if (langSelect && langSelect.parentElement) {
        langSelect.insertAdjacentElement('afterend', bellBtn);
      } else {
        document.body.prepend(bellBtn);
      }
    }

    let loginBtn = $('#clientLoginHeaderBtn');
    if (!loginBtn) {
      loginBtn = document.createElement('button');
      loginBtn.type = 'button';
      loginBtn.id = 'clientLoginHeaderBtn';
      loginBtn.className = 'btn-secondary isk-header-control';
      loginBtn.addEventListener('click', () => {
        window.openSiteLoginModal();
      });
      if (adminBtn && adminBtn.parentElement) {
        adminBtn.insertAdjacentElement('beforebegin', loginBtn);
      } else if (langSelect && langSelect.parentElement) {
        langSelect.insertAdjacentElement('afterend', loginBtn);
      } else {
        document.body.prepend(loginBtn);
      }
    }

    [langSelect, bellBtn, loginBtn, adminBtn].filter(Boolean).forEach(ctrl => {
      ctrl.classList.add('isk-header-control');
      ctrl.style.margin = '0';
      ctrl.style.minHeight = '38px';
      ctrl.style.height = '38px';
      ctrl.style.display = 'inline-flex';
      ctrl.style.alignItems = 'center';
      ctrl.style.justifyContent = 'center';
      ctrl.style.whiteSpace = 'nowrap';
      ctrl.style.flexShrink = '0';
    });

    const activeStoreLabel = state.verifiedStoreName ? ` (${state.verifiedStoreName})` : '';
    loginBtn.textContent = `${t('loginBtn')}${activeStoreLabel}`;
    updateNotificationBellBadge();
  }

  function syncInputPlaceholdersByLanguage() {
    const map = {
      searchInput: 'search',
      storeName: 'storePlaceholder',
      storeReservationPass: 'storePassPlaceholder',
      storeRecoveryWord: 'recoveryWordPlaceholder',
      title: 'titlePlaceholder',
      location: 'locationPlaceholder',
      price: 'pricePlaceholder',
      phone: 'phonePlaceholder',
      description: 'descriptionPlaceholder',
      pinCode: 'pinPlaceholder',
      adminPasswordInput: 'adminPassPlaceholder',
      recoverPhoneInput: 'recoverPhonePlaceholder',
      recoverWordInput: 'recoveryWordPlaceholder',
      loginExistingStoreInput: 'storePlaceholder',
      loginExistingPassInput: 'storePassPlaceholder',
      otpCodeInput: 'otpPlaceholder',
      newStorePassInput: 'newPassPlaceholder',
      newRecWordInput: 'newRecWordPlaceholder',
      adminAssistQueryInput: 'recoverPhonePlaceholder',
      adminResetPassInput: 'adminResetPassPlaceholder',
      editTxtTitle: 'titlePlaceholder',
      editTxtStore: 'storePlaceholder',
      editTxtLocation: 'locationPlaceholder',
      editTxtPrice: 'pricePlaceholder',
      editTxtPhone: 'phonePlaceholder',
      editTxtDesc: 'descriptionPlaceholder'
    };
    Object.entries(map).forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (el) {
        el.placeholder = t(key);
      }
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

    setText('pageTitle', t('pageTitle'));
    setText('logoText', t('logoText'));
    setText('btnAddListing', `➕ ${t('add')}`);
    setText('modalAddSub', t('addSub'));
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
    setText('lblDuration', `⏳ ${t('durationLabel')}`);
    setText('optWeek', t('weekOption'));
    setText('optMonth', t('monthOption'));
    setText('lblInvoice', `🧾 ${t('invoiceLabel')}`);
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

    syncCategorySelectAndPills();
    syncLanguageSelectOptions();
    ensureHeaderLoginButton();
    ensureAddFormExtraFields();
    renderDynamicCategoryFields($('#category')?.value || 'عقارات');
    syncInputPlaceholdersByLanguage();
    renderFourSidesInputs();
    updateFeePreview();
    syncFreePromoFormState();
    renderFreePromoBanner();
    updateAdminFreePromoButtonLabel();
  }

  window.changeLanguage = function(language) {
    if (!LANG[language]) return;
    state.language = language;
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
      await syncStoresFromCloud();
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
      const targetCat = normalizeText(resolveCategoryValue(state.category));
      items = items.filter(item => normalizeText(resolveCategoryValue(item.category)) === targetCat);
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
        </div>
      `;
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
      const isVerifiedStore = Boolean(storeRegistry[normalizeText(item.store_name)] || item.store_password);
      const timeText = relativeTimeLabel(item.created_at);
      const menuId = `dotsMenu-${item.id}`;
      const shareUrl = listingShareLink(item.id);
      const storeUrl = storeShareLink(item.store_name || '');
      const viewsRevealed = state.revealedViewIds.includes(idRaw);
      const viewsCount = getListingViewsCount(item);
      const specsHtml = formatCategorySpecsTags(item, 3);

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
                ${isVerifiedStore ? `<span style="color:#059669; font-weight:bold;" title="${escapeHtml(t('verifiedStoreTag'))}">✅</span>` : ''}
              </span>
              ${timeText ? `<span>🕒 ${escapeHtml(timeText)}</span>` : ''}
            </div>
            ${specsHtml}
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
        </article>
      `;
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
      await db.updateListing(id, { is_hidden: nextHidden, status: nextHidden ? 'hidden' : (item?.is_sold ? 'sold' : 'approved') });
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
      await db.updateListing(id, { is_sold: nextSold, status: nextSold ? 'sold' : 'approved' });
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
      btn.addEventListener('click', async () => {
        const nextVal = !state.freePromoActive;
        btn.disabled = true;
        const result = await saveFreePromoToCloud(nextVal);
        btn.disabled = false;
        const cfg = getCfg();
        if (result && result.cloudSynced === false && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
          alert(
            state.language === 'ar'
              ? 'تم التفعيل في الجلسة الحالية، لكن تعذّر تأكيد مزامنته مع جدول app_settings في Supabase (تحقق من وجود الجدول وسياسات RLS للقراءة والكتابة).'
              : state.language === 'so'
              ? 'Waa lagu shaqeysiiyay kulankaaga hadda, balse lama xaqiijin isku-xirka app_settings ee Supabase.'
              : 'Free mode updated in current session, but syncing to app_settings in Supabase was not confirmed (check table and RLS policies).'
          );
        }
      });
    }
    updateAdminFreePromoButtonLabel();
  }

  function ensureAdminStoreAssistButton() {
    const banner = $('#adminBanner');
    if (!banner) return;
    let assistBtn = $('#adminStoreAssistHeaderBtn');
    if (!assistBtn) {
      assistBtn = document.createElement('button');
      assistBtn.type = 'button';
      assistBtn.id = 'adminStoreAssistHeaderBtn';
      assistBtn.className = 'btn-secondary';
      assistBtn.style.marginInlineStart = '8px';
      assistBtn.addEventListener('click', () => {
        window.openAdminStoreAssistModal();
      });
      banner.appendChild(assistBtn);
    }
    assistBtn.textContent = t('adminAssistBtn');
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
        syncInputPlaceholdersByLanguage();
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
          const guide = state.language === 'ar'
            ? `${t('adminInvalid')} — تأكد من إدخال كلمة سر المشرف الصحيحة دون مسافات إضافية.`
            : state.language === 'so'
            ? `${t('adminInvalid')} — Hubi inaad galisay furaha saxda ah ee maamulka.`
            : `${t('adminInvalid')} — Please verify the master admin password and try again.`;
          pushUserNotification(t('adminInvalid'), guide, 'error');
          alert(guide);
          pinInput?.focus();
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
          ensureAdminStoreAssistButton();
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
    if (!state.listings.some(x => String(x.id) === String(item.id))) {
      state.listings.push(item);
    }

    updateUrlParam('id', String(item.id));
    if (!state.revealedViewIds.includes(String(item.id))) {
      state.revealedViewIds.push(String(item.id));
    }
    const modal = $('#detailModal');
    const body = $('#modalBody');
    if (!modal || !body) return;

    try {
      await incrementListingViewCount(item);
    } catch (err) {
      console.warn('Could not record listing view:', err?.message || err);
    }

    const updatedItem = state.listings.find(x => String(x.id) === String(item.id)) || item;
    const modalViewSpan = document.getElementById('detailModalViewsValue');
    if (modalViewSpan) {
      modalViewSpan.textContent = `👁️ ${getListingViewsCount(updatedItem)}`;
    }
    renderListings();

    const images = getImages(updatedItem);
    const cartonHtml = buildCarton4DHtml(images, updatedItem.title || '', `modalCarton-${updatedItem.id}`);
    const shareUrl = listingShareLink(updatedItem.id);
    const storeUrl = storeShareLink(updatedItem.store_name || '');
    const isSaved = state.savedIds.includes(String(updatedItem.id));
    const viewsCount = getListingViewsCount(updatedItem);
    const allSpecsHtml = formatCategorySpecsTags(updatedItem, 0);
    const videoHtml = updatedItem.video_url
      ? `
        <div style="margin-top: 12px;">
          <video src="${safeUrl(updatedItem.video_url)}" controls playsinline style="width:100%; max-height:320px; border-radius:12px; background:#000;"></video>
        </div>
      `
      : '';

    body.innerHTML = `
      <h2>${escapeHtml(updatedItem.title || '')}</h2>
      <div class="modal-4d-stage">
        ${cartonHtml}
      </div>
      ${videoHtml}
      ${buildAdminControlsHtml(updatedItem)}
      <p><strong>${t('price')}:</strong> ${priceLabel(updatedItem)}</p>
      <p><strong>${t('location')}:</strong> ${escapeHtml(updatedItem.location || '')}</p>
      <p><strong>${t('category')}:</strong> ${categoryLabel(updatedItem.category)}</p>
      ${allSpecsHtml ? `<div style="margin: 10px 0;"><strong>${escapeHtml(t('catSpecsHeader'))}:</strong>${allSpecsHtml}</div>` : ''}
      <p><strong>${t('viewsLabel')}:</strong> <span id="detailModalViewsValue">👁️ ${viewsCount}</span></p>
      <p><strong>${t('store')}:</strong> <button type="button" class="store-link-btn" onclick="closeModal(); openStoreFront('${encodeURIComponent(String(updatedItem.store_name || ''))}')">${escapeHtml(updatedItem.store_name || '')}</button></p>
      <p><strong>${t('description')}:</strong></p>
      <p>${escapeHtml(cleanDescriptionText(updatedItem.description || ''))}</p>
      <div style="margin-top: 16px; display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary" onclick="openEditListingWithPin('${encodeURIComponent(String(updatedItem.id))}')">
          ✏️ ${escapeHtml(t('editBtn'))}
        </button>
        <button type="button" class="btn-secondary" onclick="revealListingViews(event, '${encodeURIComponent(String(updatedItem.id))}')">
          👁️ ${escapeHtml(t('viewsLabel'))}: ${viewsCount}
        </button>
        <button type="button" class="btn-secondary" onclick="copyShareLink('${escapeHtml(shareUrl)}')">
          🔗 ${escapeHtml(t('shareAd'))}
        </button>
        <button type="button" class="btn-secondary" onclick="copyShareLink('${escapeHtml(storeUrl)}')">
          🏪 ${escapeHtml(t('share'))}
        </button>
        <button type="button" class="btn-secondary" onclick="toggleSaveListing('${encodeURIComponent(String(updatedItem.id))}')">
          ${isSaved ? '❤️ ' + escapeHtml(t('savedAd')) : '🤍 ' + escapeHtml(t('saveAd'))}
        </button>
        <button type="button" class="btn-secondary" onclick="reportListing('${encodeURIComponent(String(updatedItem.id))}')">
          🚩 ${escapeHtml(t('reportAd'))}
        </button>
        <a class="btn-whatsapp btn-block" href="${whatsappUrl(updatedItem.phone || updatedItem.whatsapp, updatedItem.title || '')}" target="_blank" rel="noopener noreferrer">
          ${t('contact')}
        </a>
      </div>
    `;
    bindCarton4D(body);
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  };

  window.openListingModal = window.openListingDetails;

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

    const resolvedCat = resolveCategoryValue(item.category);
    const categoryOptionsHtml = CATEGORY_DEFINITIONS.map(cat => `
      <option value="${escapeHtml(cat.value)}" ${cat.value === resolvedCat ? 'selected' : ''}>${cat.icon} ${escapeHtml(t(cat.key))}</option>
    `).join('');

    editModal.innerHTML = `
      <div class="custom-overlay-card">
        <h3>✏️ ${escapeHtml(t('editModalTitle'))}</h3>
        <p style="font-size:0.85rem; color:var(--text-muted);">${escapeHtml(t('editModalNote'))}</p>
        <form id="pinTextEditForm">
          <div class="form-group">
            <label>${escapeHtml(t('title'))} *</label>
            <input type="text" id="editTxtTitle" value="${escapeHtml(item.title || '')}" placeholder="${escapeHtml(t('titlePlaceholder'))}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('store'))} *</label>
            <input type="text" id="editTxtStore" value="${escapeHtml(item.store_name || '')}" placeholder="${escapeHtml(t('storePlaceholder'))}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('category'))} *</label>
            <select id="editTxtCategory" required>${categoryOptionsHtml}</select>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('location'))} *</label>
            <input type="text" id="editTxtLocation" value="${escapeHtml(item.location || '')}" placeholder="${escapeHtml(t('locationPlaceholder'))}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('price'))}</label>
            <input type="number" step="any" id="editTxtPrice" value="${item.price ?? ''}" placeholder="${escapeHtml(t('pricePlaceholder'))}">
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('currency'))}</label>
            <input type="text" id="editTxtCurrency" value="${item.currency || 'USD'}">
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" id="editTxtNegotiable" ${item.is_negotiable ? 'checked' : ''}>
              ${escapeHtml(t('negotiable'))}
            </label>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('phone'))} *</label>
            <input type="text" id="editTxtPhone" value="${escapeHtml(item.phone || '')}" placeholder="${escapeHtml(t('phonePlaceholder'))}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('description'))} *</label>
            <textarea id="editTxtDesc" rows="4" placeholder="${escapeHtml(t('descriptionPlaceholder'))}" required>${escapeHtml(cleanDescriptionText(item.description || ''))}</textarea>
          </div>
          <div style="display:flex; gap:8px; margin-top:12px;">
            <button type="submit" class="btn-primary btn-block">${escapeHtml(t('saveChangesBtn'))}</button>
            <button type="button" class="btn-secondary" id="closePinEditBtn">✕</button>
          </div>
        </form>
      </div>
    `;
    editModal.style.display = 'flex';
    syncInputPlaceholdersByLanguage();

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
    syncCategorySelectAndPills();
  }

  function validateStepOneFields() {
    const sName = String($('#storeName')?.value || '').trim();
    const sPass = String($('#storeReservationPass')?.value || '').trim();
    const sRec = String($('#storeRecoveryWord')?.value || '').trim();
    const norm = normalizeText(sName);
    const reg = loadStoreRegistryMerged();
    const isExistingStore = Boolean(norm && reg[norm] && reg[norm].recoveryWord);
    if (!sName || !sPass || (!isExistingStore && !sRec)) {
      alert(t('step1Incomplete'));
      if (!sName) $('#storeName')?.focus();
      else if (!sPass) $('#storeReservationPass')?.focus();
      else $('#storeRecoveryWord')?.focus();
      return false;
    }
    return true;
  }

  function validateStepTwoFields() {
    const titleVal = String($('#title')?.value || '').trim();
    const catVal = String($('#category')?.value || '').trim();
    const locVal = String($('#location')?.value || '').trim();
    const priceVal = String($('#price')?.value || '').trim();
    const phoneVal = String($('#phone')?.value || '').trim();
    const descVal = String($('#description')?.value || '').trim();
    const pinVal = String($('#pinCode')?.value || '').trim();

    if (!titleVal || !catVal || !locVal || !priceVal || !phoneVal || !descVal) {
      alert(t('step2Incomplete'));
      if (!titleVal) $('#title')?.focus();
      else if (!locVal) $('#location')?.focus();
      else if (!priceVal) $('#price')?.focus();
      else if (!phoneVal) $('#phone')?.focus();
      else $('#description')?.focus();
      return false;
    }
    if (!/^\d{4}$/.test(pinVal)) {
      alert(t('pinInvalid'));
      $('#pinCode')?.focus();
      return false;
    }
    return true;
  }

  function applyWizardStepVisibility() {
    const form = $('#addListingForm');
    if (!form) return;
    const card1 = $('#iskSecStoreCard', form);
    const card2 = $('#iskSecDetailsCard', form);
    const card3 = $('#iskSecMediaCard', form);
    const submitBtn = $('#submitBtn', form);

    if (card1) card1.style.display = state.wizardStep === 1 ? 'block' : 'none';
    if (card2) card2.style.display = state.wizardStep === 2 ? 'block' : 'none';
    if (card3) card3.style.display = state.wizardStep === 3 ? 'block' : 'none';
    if (submitBtn) submitBtn.style.display = state.wizardStep === 3 ? 'inline-flex' : 'none';

    const step1Next = $('#wizardNextStep1', form);
    const step2Prev = $('#wizardPrevStep2', form);
    const step2Next = $('#wizardNextStep2', form);
    const step3Prev = $('#wizardPrevStep3', form);
    if (step1Next) step1Next.textContent = t('nextStepBtn');
    if (step2Prev) step2Prev.textContent = t('prevStepBtn');
    if (step2Next) step2Next.textContent = t('nextStepBtn');
    if (step3Prev) step3Prev.textContent = t('prevStepBtn');
  }

  window.setListingWizardStep = function(stepNum) {
    state.wizardStep = Math.min(3, Math.max(1, Number(stepNum) || 1));
    applyWizardStepVisibility();
  };

  function organizeAddFormIntoCards() {
    const form = $('#addListingForm');
    if (!form) return;
    $('#storeRecoveryGroup', form)?.remove();
    $('#iskSecPlanCard', form)?.remove();

    const getGroup = id => {
      const el = document.getElementById(id);
      return el ? (el.closest('.form-group') || el.parentElement) : null;
    };

    const durGroup = getGroup('listingDuration');
    const invGroup = getGroup('invoiceFile');
    const paymentBox = $('#paymentNoticeText')?.closest('.payment-box') || $('#paymentNoticeText')?.parentElement;
    [paymentBox, durGroup, invGroup].filter(Boolean).forEach(el => {
      el.classList.add('hidden');
      el.style.display = 'none';
    });

    if (form.dataset.cardsOrganized === '1') {
      applyWizardStepVisibility();
      return;
    }

    const storeGroup = getGroup('storeName');
    const titleGroup = getGroup('title');
    const catGroup = getGroup('category');
    const locGroup = getGroup('location');
    const priceGroup = getGroup('price');
    const currGroup = getGroup('currency');
    const negGroup = getGroup('isNegotiable');
    const phoneGroup = getGroup('phone');
    const descGroup = getGroup('description');
    const pinGroup = getGroup('pinCode');
    const imgGroup = getGroup('imageFile');
    const submitBtn = $('#submitBtn');
    if (!storeGroup || !titleGroup) return;

    form.dataset.cardsOrganized = '1';

    const makeCard = (id, titleKey) => {
      const card = document.createElement('div');
      card.id = id;
      card.className = 'isk-form-section-card';
      const header = document.createElement('h4');
      header.className = 'isk-form-section-title';
      header.dataset.secTitleKey = titleKey;
      header.textContent = t(titleKey);
      card.appendChild(header);
      return card;
    };

    const card1 = makeCard('iskSecStoreCard', 'secStoreTitle');
    const card2 = makeCard('iskSecDetailsCard', 'secDetailsTitle');
    const card3 = makeCard('iskSecMediaCard', 'secMediaTitle');

    [storeGroup].filter(Boolean).forEach(el => card1.appendChild(el));
    const nav1 = document.createElement('div');
    nav1.className = 'isk-wizard-nav';
    nav1.innerHTML = `<button type="button" class="btn-primary" id="wizardNextStep1">${escapeHtml(t('nextStepBtn'))}</button>`;
    card1.appendChild(nav1);

    [titleGroup, catGroup, locGroup, priceGroup, currGroup, negGroup, phoneGroup, descGroup, pinGroup]
      .filter(Boolean)
      .forEach(el => card2.appendChild(el));
    const nav2 = document.createElement('div');
    nav2.className = 'isk-wizard-nav';
    nav2.innerHTML = `
      <button type="button" class="btn-secondary" id="wizardPrevStep2">${escapeHtml(t('prevStepBtn'))}</button>
      <button type="button" class="btn-primary" id="wizardNextStep2">${escapeHtml(t('nextStepBtn'))}</button>
    `;
    card2.appendChild(nav2);

    [imgGroup].filter(Boolean).forEach(el => card3.appendChild(el));
    const nav3 = document.createElement('div');
    nav3.className = 'isk-wizard-nav';
    nav3.innerHTML = `<button type="button" class="btn-secondary" id="wizardPrevStep3">${escapeHtml(t('prevStepBtn'))}</button>`;
    card3.appendChild(nav3);

    if (submitBtn) {
      form.insertBefore(card1, submitBtn);
      form.insertBefore(card2, submitBtn);
      form.insertBefore(card3, submitBtn);
      card3.appendChild(submitBtn);
    } else {
      form.appendChild(card1);
      form.appendChild(card2);
      form.appendChild(card3);
    }

    $('#wizardNextStep1', card1)?.addEventListener('click', () => {
      if (validateStepOneFields()) {
        window.setListingWizardStep(2);
      }
    });
    $('#wizardPrevStep2', card2)?.addEventListener('click', () => {
      window.setListingWizardStep(1);
    });
    $('#wizardNextStep2', card2)?.addEventListener('click', () => {
      if (validateStepTwoFields()) {
        window.setListingWizardStep(3);
      }
    });
    $('#wizardPrevStep3', card3)?.addEventListener('click', () => {
      window.setListingWizardStep(2);
    });

    applyWizardStepVisibility();
  }

  function ensureAddFormExtraFields() {
    const form = $('#addListingForm');
    if (!form) return;
    organizeAddFormIntoCards();
    syncCategorySelectAndPills();
    renderDynamicCategoryFields($('#category')?.value || 'عقارات');

    $$('[data-sec-title-key]', form).forEach(h => {
      h.textContent = t(h.dataset.secTitleKey);
    });

    const pinInput = $('#pinCode');
    if (pinInput) {
      pinInput.maxLength = 4;
      pinInput.pattern = '\\d{4}';
      pinInput.inputMode = 'numeric';
    }

    if (!$('#storePassGroup')) {
      const storeInput = $('#storeName');
      const storeParent = storeInput?.closest('.form-group') || storeInput?.parentElement;
      if (storeParent) {
        const group = document.createElement('div');
        group.id = 'storePassGroup';
        group.className = 'form-group';
        group.innerHTML = `
          <label for="storeReservationPass" id="lblStorePass">🔐 ${escapeHtml(t('storePass'))} *</label>
          <input type="password" id="storeReservationPass" required placeholder="${escapeHtml(t('storePassPlaceholder'))}">
          <small id="hintStoreZone" style="display:block; color:var(--text-muted); font-size:0.78rem; margin-top:4px;">
            ${escapeHtml(t('storeZoneHint'))}
          </small>
          <div id="storeRecoveryWordGroup" style="margin-top:10px;">
            <label for="storeRecoveryWord" id="lblRecoveryWord">🛡️ ${escapeHtml(t('recoveryWord'))} *</label>
            <input type="text" id="storeRecoveryWord" placeholder="${escapeHtml(t('recoveryWordPlaceholder'))}">
            <small id="hintRecoveryWord" style="display:block; color:var(--text-muted); font-size:0.78rem; margin-top:4px;">
              ${escapeHtml(t('recoveryWordHint'))}
            </small>
          </div>
        `;
        storeParent.insertAdjacentElement('afterend', group);
      }
    } else {
      const lblPass = $('#lblStorePass');
      if (lblPass) lblPass.textContent = `🔐 ${t('storePass')} *`;
      const hintZone = $('#hintStoreZone');
      if (hintZone) hintZone.textContent = t('storeZoneHint');
      const lblRec = $('#lblRecoveryWord');
      if (lblRec) lblRec.textContent = `🛡️ ${t('recoveryWord')} *`;
      const hintRec = $('#hintRecoveryWord');
      if (hintRec) hintRec.textContent = t('recoveryWordHint');
    }

    const storeNameInput = $('#storeName');
    if (storeNameInput && storeNameInput.dataset.recListener !== '1') {
      storeNameInput.dataset.recListener = '1';
      storeNameInput.addEventListener('input', () => {
        const norm = normalizeText(storeNameInput.value);
        const reg = loadStoreRegistryMerged();
        const recBox = $('#storeRecoveryWordGroup');
        if (!recBox) return;
        if (norm && reg[norm] && reg[norm].recoveryWord) {
          recBox.style.opacity = '0.75';
        } else {
          recBox.style.opacity = '1';
        }
      });
    }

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
        vGroup.style.marginTop = '12px';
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

    applyWizardStepVisibility();
    syncInputPlaceholdersByLanguage();
  }

  function initVideoPicker() {
    const videoInput = $('#videoFile');
    const videoPreview = $('#videoPreview');
    if (!videoInput || videoInput.dataset.videoBound === '1') return;
    videoInput.dataset.videoBound = '1';
    videoInput.addEventListener('change', () => {
      const file = videoInput.files?.[0];
      if (state.videoPreviewUrl) {
        try {
          URL.revokeObjectURL(state.videoPreviewUrl);
        } catch (_) {}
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
        <input type="file" id="singleImageInput" accept="image/*">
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
          try {
            URL.revokeObjectURL(state.singleImagePreviewUrl);
          } catch (_) {}
        }
        state.singleImageFile = file;
        state.singleImagePreviewUrl = URL.createObjectURL(file);
        state.selectedImages = [file];
        renderFourSidesInputs();
        renderImagePreviews();
      });
      $('#clearSingleImageBtn', singleBox)?.addEventListener('click', () => {
        if (state.singleImagePreviewUrl) {
          try {
            URL.revokeObjectURL(state.singleImagePreviewUrl);
          } catch (_) {}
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
          <input type="file" id="sideInput${idx}" data-side-idx="${idx}" accept="image/*">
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
          try {
            URL.revokeObjectURL(state.anglePreviewUrls[idx]);
          } catch (_) {}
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
          try {
            URL.revokeObjectURL(state.anglePreviewUrls[idx]);
          } catch (_) {}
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
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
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
        try {
          URL.revokeObjectURL(state.invoicePreviewUrl);
        } catch (_) {}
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
    const hint = $('#feePreviewText');
    if (!hint) return;
    hint.textContent = '';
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

  function showPostUploadNotice() {
    const modal = $('#postUploadModal');
    const body = $('#postUploadBody');
    if (!modal || !body) {
      alert(`${t('postUploadTitle')}\n${t('postUploadWelcome')}`);
      return;
    }
    body.innerHTML = `
      <div class="post-upload-card">
        <h3>✅ ${escapeHtml(t('postUploadTitle'))}</h3>
        <div class="post-upload-welcome">${escapeHtml(t('postUploadWelcome'))}</div>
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

  async function validateOrReserveStoreName(storeName, storePass, recoveryWord = '', phoneVal = '') {
    const normalizedStore = normalizeText(storeName);
    if (!normalizedStore) {
      return { ok: false, reason: t('storeReservedError') };
    }
    if (!String(storePass || '').trim()) {
      return { ok: false, reason: t('storeReservedError') };
    }
    const registry = await syncStoresFromCloud();
    let existingByName = findStoreByName(storeName, registry);
    const existingByPhone = findStoreByPhone(phoneVal, registry);

    if (existingByPhone && normalizeText(existingByPhone.storeName) !== normalizedStore) {
      return { ok: false, reason: t('phoneAlreadyReservedError'), showRecoveryOption: true };
    }

    if (existingByName) {
      if (existingByName.phone && phoneVal && !phonesMatch(existingByName.phone, phoneVal)) {
        return { ok: false, reason: t('phoneAlreadyReservedError'), showRecoveryOption: true };
      }
      if (existingByName.password && String(storePass) !== String(existingByName.password)) {
        return { ok: false, reason: t('storeAlreadyReservedError'), showRecoveryOption: true };
      }
      const nextEntry = {
        storeName: existingByName.storeName || storeName,
        password: String(storePass),
        phone: String(phoneVal || existingByName.phone || '').trim(),
        recoveryWord: String(recoveryWord || existingByName.recoveryWord || '').trim()
      };
      await saveStoreToCloud(nextEntry);
      state.verifiedStoreName = normalizedStore;
      state.verifiedStorePassword = String(storePass);
      return { ok: true };
    }

    const recWord = String(recoveryWord || $('#storeRecoveryWord')?.value || '').trim();
    if (!recWord) {
      return { ok: false, reason: t('recoveryWordRequired'), focusRecovery: true };
    }
    const newEntry = {
      storeName: storeName,
      password: String(storePass),
      phone: String(phoneVal || '').trim(),
      recoveryWord: recWord
    };
    await saveStoreToCloud(newEntry);
    state.verifiedStoreName = normalizedStore;
    state.verifiedStorePassword = String(storePass);
    return { ok: true };
  }

  function findStoreAccountByPhoneAndWord(registry, phoneDigits, wordNorm) {
    return getAllStoreEntriesList(registry).find(entry => {
      if (!entry) return false;
      const phoneMatch = phoneDigits && entry.phone && phonesMatch(entry.phone, phoneDigits);
      const entryWord = normalizeText(entry.recoveryWord || '');
      const wordMatch = wordNorm && entryWord && entryWord === wordNorm;
      return Boolean(phoneMatch && wordMatch);
    }) || null;
  }

  window.openAdminStoreAssistModal = async function(prefillQuery = '') {
    if (!state.adminActive) {
      alert(t('adminInvalid'));
      return;
    }
    await syncStoresFromCloud();
    let modal = $('#adminStoreAssistModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'adminStoreAssistModal';
      modal.className = 'custom-overlay-modal';
      document.body.appendChild(modal);
    }

    let foundEntry = null;
    const renderAssist = () => {
      modal.innerHTML = `
        <div class="custom-overlay-card">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <h3 style="margin:0;">${escapeHtml(t('adminAssistTitle'))}</h3>
            <button type="button" class="btn-secondary" id="closeAdminAssistBtn">✕</button>
          </div>
          <p style="font-size:0.84rem; color:var(--text-muted); margin-top:6px;">
            ${escapeHtml(t('adminAssistSub'))}
          </p>
          <div class="form-group">
            <label>${escapeHtml(t('phone'))} / ${escapeHtml(t('store'))}</label>
            <input type="text" id="adminAssistQueryInput" value="${escapeHtml(prefillQuery || (foundEntry ? foundEntry.phone : ''))}" placeholder="${escapeHtml(t('recoverPhonePlaceholder'))}">
          </div>
          <button type="button" class="btn-primary btn-block" id="btnAdminLookupStore">
            ${escapeHtml(t('adminLookupBtn'))}
          </button>
          <div id="adminAssistStatusBox" style="margin-top:10px; font-weight:700;"></div>
          ${foundEntry ? `
            <div class="isk-admin-assist-box">
              <div><strong>${escapeHtml(t('adminFoundAccountPrefix'))}</strong></div>
              <div style="margin-top:6px;">🏪 <strong>${escapeHtml(foundEntry.storeName)}</strong></div>
              <div>📞 <span dir="ltr">${escapeHtml(foundEntry.phone || '—')}</span></div>
              <div>🛡️ ${escapeHtml(t('recoveryWord'))}: <strong>${escapeHtml(foundEntry.recoveryWord || '—')}</strong></div>
              <div>🔑 ${escapeHtml(t('storePass'))}: <span dir="ltr"><strong>${escapeHtml(foundEntry.password || '—')}</strong></span></div>
              <div class="form-group" style="margin-top:12px;">
                <label>${escapeHtml(t('adminResetPassLabel'))}</label>
                <input type="text" id="adminResetPassInput" placeholder="${escapeHtml(t('adminResetPassPlaceholder'))}">
              </div>
              <button type="button" class="btn-primary btn-block" id="btnAdminSaveResetPass">
                ${escapeHtml(t('adminSaveResetBtn'))}
              </button>
            </div>
          ` : ''}
        </div>
      `;
      modal.style.display = 'flex';
      syncInputPlaceholdersByLanguage();

      $('#closeAdminAssistBtn', modal)?.addEventListener('click', () => {
        modal.style.display = 'none';
      });

      $('#btnAdminLookupStore', modal)?.addEventListener('click', async () => {
        const q = ($('#adminAssistQueryInput', modal)?.value || '').trim();
        const statusBox = $('#adminAssistStatusBox', modal);
        const reg = await syncStoresFromCloud();
        const byPhone = findStoreByPhone(q, reg);
        const byName = findStoreByName(q, reg);
        foundEntry = byPhone || byName || null;
        if (!foundEntry) {
          if (statusBox) {
            statusBox.style.color = '#dc2626';
            statusBox.textContent = t('adminNotFoundStore');
          }
          return;
        }
        renderAssist();
      });

      $('#btnAdminSaveResetPass', modal)?.addEventListener('click', async () => {
        const nextPass = ($('#adminResetPassInput', modal)?.value || '').trim();
        const statusBox = $('#adminAssistStatusBox', modal);
        if (!foundEntry) return;
        if (nextPass.length < 4) {
          if (statusBox) {
            statusBox.style.color = '#dc2626';
            statusBox.textContent = t('newPassShort');
          }
          return;
        }
        await updateStorePasswordEverywhere(foundEntry, nextPass);
        foundEntry = { ...foundEntry, password: nextPass };
        alert(t('adminResetSuccess'));
        ensureHeaderLoginButton();
        renderAssist();
      });
    };

    renderAssist();
  };

  window.openStorePasswordRecoveryModal = async function(initialMode = 'recover') {
    await syncStoresFromCloud();
    let modal = $('#storeRecoveryModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'storeRecoveryModal';
      modal.className = 'custom-overlay-modal';
      document.body.appendChild(modal);
    }

    let activeTab = initialMode === 'change' ? 'change' : (initialMode === 'recoveryWord' ? 'recoveryWord' : 'recover');
    let generatedOtp = '';
    let verifiedAccountForChange = null;
    let verifiedAccountForRecWord = null;

    const getHeaderTitle = () => {
      if (activeTab === 'change') return t('changePassTitle');
      if (activeTab === 'recoveryWord') return t('changeRecWordTitle');
      return t('recoverPassTitle');
    };

    const getHeaderSub = () => {
      if (activeTab === 'change') return t('changePassSub');
      if (activeTab === 'recoveryWord') return t('changeRecWordSub');
      return t('recoverPassSub');
    };

    const renderModalContent = () => {
      modal.innerHTML = `
        <div class="custom-overlay-card">
          <h3>🗝️ ${escapeHtml(getHeaderTitle())}</h3>
          <p style="font-size:0.85rem; color:var(--text-muted);">
            ${escapeHtml(getHeaderSub())}
          </p>
          <div class="isk-tab-switch">
            <button type="button" class="qf-pill ${activeTab === 'recover' ? 'active' : ''}" id="tabRecoverMode">
              ${escapeHtml(t('recoverTabBtn'))}
            </button>
            <button type="button" class="qf-pill ${activeTab === 'change' ? 'active' : ''}" id="tabChangePassMode">
              ${escapeHtml(t('changePassTabBtn'))}
            </button>
            <button type="button" class="qf-pill ${activeTab === 'recoveryWord' ? 'active' : ''}" id="tabRecWordMode">
              ${escapeHtml(t('changeRecWordTabBtn'))}
            </button>
          </div>
          <form id="storeRecoveryForm">
            <div class="form-group">
              <label>${escapeHtml(t('phone'))} *</label>
              <input type="text" id="recoverPhoneInput" required placeholder="${escapeHtml(t('recoverPhonePlaceholder'))}">
            </div>
            ${activeTab === 'recoveryWord' ? `
              <div class="form-group">
                <label>${escapeHtml(t('storePass'))} / ${escapeHtml(t('recoveryWord'))}</label>
                <input type="text" id="recoverWordInput" placeholder="${escapeHtml(t('storePassPlaceholder'))} / ${escapeHtml(t('recoveryWordPlaceholder'))}">
              </div>
            ` : `
              <div class="form-group">
                <label>${escapeHtml(t('recoveryWord'))} *</label>
                <input type="text" id="recoverWordInput" required placeholder="${escapeHtml(t('recoveryWordPlaceholder'))}">
              </div>
            `}
            <div id="recoverResultBox" style="margin:10px 0; font-weight:700;"></div>
            ${activeTab === 'recover' ? `
              <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
                <button type="submit" class="btn-primary btn-block">${escapeHtml(t('recoverSubmitBtn'))}</button>
                <button type="button" class="btn-secondary" id="closeStoreRecoveryBtn">✕</button>
              </div>
            ` : activeTab === 'change' ? `
              <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
                <button type="button" class="btn-primary btn-block" id="btnSendVerificationOtp">
                  ${escapeHtml(t('sendOtpBtn'))}
                </button>
                <button type="button" class="btn-secondary" id="closeStoreRecoveryBtn">✕</button>
              </div>
              <div id="otpVerificationStepBox" class="isk-otp-box hidden">
                <div id="otpSentBanner" style="font-size:0.84rem; font-weight:700; color:#059669; margin-bottom:8px;"></div>
                <div class="form-group">
                  <label>${escapeHtml(t('otpLabel'))} *</label>
                  <input type="text" id="otpCodeInput" maxlength="6" inputmode="numeric" placeholder="${escapeHtml(t('otpPlaceholder'))}">
                </div>
                <div class="form-group">
                  <label>${escapeHtml(t('newPassLabel'))} *</label>
                  <input type="password" id="newStorePassInput" placeholder="${escapeHtml(t('newPassPlaceholder'))}">
                </div>
                <button type="button" class="btn-primary btn-block" id="btnApplyNewPassword">
                  ${escapeHtml(t('confirmNewPassBtn'))}
                </button>
              </div>
            ` : `
              <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
                <button type="button" class="btn-secondary" style="flex:1;" id="btnVerifyAndShowRecWord">
                  ${escapeHtml(t('showRecWordBtn'))}
                </button>
                <button type="button" class="btn-secondary" id="closeStoreRecoveryBtn">✕</button>
              </div>
              <div class="isk-otp-box" style="margin-top:12px;">
                <div class="form-group">
                  <label>${escapeHtml(t('newRecWordLabel'))} *</label>
                  <input type="text" id="newRecWordInput" placeholder="${escapeHtml(t('newRecWordPlaceholder'))}">
                </div>
                <button type="button" class="btn-primary btn-block" id="btnApplyNewRecWord">
                  ${escapeHtml(t('saveRecWordBtn'))}
                </button>
              </div>
            `}
          </form>
          <div class="isk-admin-assist-box">
            <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:8px;">
              ${escapeHtml(t('adminAssistHint'))}
            </div>
            <button type="button" class="btn-secondary btn-block" id="btnRequestAdminAssist">
              ${escapeHtml(t('adminAssistBtn'))}
            </button>
          </div>
        </div>
      `;
      modal.style.display = 'flex';
      syncInputPlaceholdersByLanguage();

      $('#closeStoreRecoveryBtn', modal)?.addEventListener('click', () => {
        modal.style.display = 'none';
      });

      $('#btnRequestAdminAssist', modal)?.addEventListener('click', () => {
        const currentPhone = ($('#recoverPhoneInput', modal)?.value || '').trim();
        modal.style.display = 'none';
        if (state.adminActive) {
          window.openAdminStoreAssistModal(currentPhone);
        } else {
          const waPhone = String(getCfg().ADMIN_PHONE || '').replace(/\D/g, '');
          const msg = `${t('adminAssistBtn')} — ${t('phone')}: ${currentPhone || '-'}`;
          if (waPhone) {
            window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
          }
          const pinModal = $('#adminPinModal');
          if (pinModal) {
            pinModal.classList.remove('hidden');
            pinModal.style.display = 'flex';
            syncInputPlaceholdersByLanguage();
          }
        }
      });

      $('#tabRecoverMode', modal)?.addEventListener('click', () => {
        activeTab = 'recover';
        generatedOtp = '';
        verifiedAccountForChange = null;
        verifiedAccountForRecWord = null;
        renderModalContent();
      });

      $('#tabChangePassMode', modal)?.addEventListener('click', () => {
        activeTab = 'change';
        generatedOtp = '';
        verifiedAccountForChange = null;
        verifiedAccountForRecWord = null;
        renderModalContent();
      });

      $('#tabRecWordMode', modal)?.addEventListener('click', () => {
        activeTab = 'recoveryWord';
        generatedOtp = '';
        verifiedAccountForChange = null;
        verifiedAccountForRecWord = null;
        renderModalContent();
      });

      const formEl = $('#storeRecoveryForm', modal);
      formEl?.addEventListener('submit', async ev => {
        ev.preventDefault();
        const phoneInput = $('#recoverPhoneInput', modal).value.trim().replace(/\D/g, '');
        const wordInput = normalizeText($('#recoverWordInput', modal).value.trim());
        const resultBox = $('#recoverResultBox', modal);
        const registry = await syncStoresFromCloud();
        const matchedEntry = findStoreAccountByPhoneAndWord(registry, phoneInput, wordInput);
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
      });

      const resolveStoreForRecWord = async () => {
        const rawPhone = ($('#recoverPhoneInput', modal)?.value || '').trim();
        const secretOrWordRaw = ($('#recoverWordInput', modal)?.value || '').trim();
        const wordNorm = normalizeText(secretOrWordRaw);
        const registry = await syncStoresFromCloud();
        const byPhone = findStoreByPhone(rawPhone, registry);
        if (!byPhone) return null;
        const phoneDigits = normalizePhoneDigits(rawPhone);
        const storePhoneDigits = normalizePhoneDigits(byPhone.phone);
        if (!storePhoneDigits || !phonesMatch(storePhoneDigits, phoneDigits)) {
          return null;
        }
        const matchesPass = Boolean(byPhone.password && secretOrWordRaw && String(byPhone.password) === secretOrWordRaw);
        const matchesRec = Boolean(byPhone.recoveryWord && wordNorm && normalizeText(byPhone.recoveryWord) === wordNorm);
        if (!matchesPass && !matchesRec) {
          return null;
        }
        return byPhone;
      };

      $('#btnVerifyAndShowRecWord', modal)?.addEventListener('click', async () => {
        const resultBox = $('#recoverResultBox', modal);
        const matched = await resolveStoreForRecWord();
        if (!matched) {
          verifiedAccountForRecWord = null;
          if (resultBox) {
            resultBox.style.color = '#dc2626';
            resultBox.textContent = t('recoverNotFound');
          }
          return;
        }
        verifiedAccountForRecWord = matched;
        if (resultBox) {
          resultBox.style.color = '#059669';
          resultBox.innerHTML = `
            <div>🏪 ${escapeHtml(matched.storeName)} — 🛡️ ${escapeHtml(t('recoveryWord'))}:</div>
            <div style="margin-top:6px; padding:8px; border-radius:8px; background:rgba(16,185,129,0.12);">
              <strong>${escapeHtml(matched.recoveryWord || '—')}</strong>
            </div>
          `;
        }
      });

      $('#btnApplyNewRecWord', modal)?.addEventListener('click', async () => {
        const newWord = ($('#newRecWordInput', modal)?.value || '').trim();
        const resultBox = $('#recoverResultBox', modal);
        const matched = verifiedAccountForRecWord || (await resolveStoreForRecWord());
        if (!matched) {
          if (resultBox) {
            resultBox.style.color = '#dc2626';
            resultBox.textContent = t('recoverNotFound');
          }
          return;
        }
        if (newWord.length < 2) {
          if (resultBox) {
            resultBox.style.color = '#dc2626';
            resultBox.textContent = t('newRecWordShort');
          }
          return;
        }
        await updateStoreRecoveryWordEverywhere(matched, newWord);
        verifiedAccountForRecWord = { ...matched, recoveryWord: newWord };
        alert(t('recWordChangedSuccess'));
        if (resultBox) {
          resultBox.style.color = '#059669';
          resultBox.textContent = `${t('recWordChangedSuccess')} (${newWord})`;
        }
      });

      $('#btnSendVerificationOtp', modal)?.addEventListener('click', async () => {
        const phoneInput = $('#recoverPhoneInput', modal).value.trim().replace(/\D/g, '');
        const wordInput = normalizeText($('#recoverWordInput', modal).value.trim());
        const resultBox = $('#recoverResultBox', modal);
        const registry = await syncStoresFromCloud();
        const matchedEntry = findStoreAccountByPhoneAndWord(registry, phoneInput, wordInput);
        if (!matchedEntry) {
          verifiedAccountForChange = null;
          generatedOtp = '';
          $('#otpVerificationStepBox', modal)?.classList.add('hidden');
          if (resultBox) {
            resultBox.style.color = '#dc2626';
            resultBox.textContent = t('recoverNotFound');
          }
          return;
        }
        const ownerPhoneDigits = normalizePhoneDigits(matchedEntry.phone);
        if (!ownerPhoneDigits || !phonesMatch(ownerPhoneDigits, phoneInput)) {
          verifiedAccountForChange = null;
          generatedOtp = '';
          $('#otpVerificationStepBox', modal)?.classList.add('hidden');
          if (resultBox) {
            resultBox.style.color = '#dc2626';
            resultBox.textContent = t('phoneAlreadyReservedError');
          }
          return;
        }
        verifiedAccountForChange = matchedEntry;
        generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
        const otpBox = $('#otpVerificationStepBox', modal);
        const otpBanner = $('#otpSentBanner', modal);
        if (otpBox) otpBox.classList.remove('hidden');
        if (otpBanner) {
          otpBanner.innerHTML = `
            <div>${escapeHtml(t('otpSentNotice'))} <span dir="ltr">${escapeHtml(ownerPhoneDigits)}</span></div>
          `;
        }
        if (resultBox) resultBox.textContent = '';
        const waMsg = `Iska Iibi Verification Code (${matchedEntry.storeName}): ${generatedOtp}`;
        try {
          window.open(`https://wa.me/${ownerPhoneDigits}?text=${encodeURIComponent(waMsg)}`, '_blank', 'noopener');
        } catch (_) {}
      });

      $('#btnApplyNewPassword', modal)?.addEventListener('click', async () => {
        const enteredOtp = ($('#otpCodeInput', modal)?.value || '').trim();
        const newPass = ($('#newStorePassInput', modal)?.value || '').trim();
        const resultBox = $('#recoverResultBox', modal);
        if (!generatedOtp || enteredOtp !== generatedOtp) {
          if (resultBox) {
            resultBox.style.color = '#dc2626';
            resultBox.textContent = t('otpInvalid');
          }
          return;
        }
        if (newPass.length < 4) {
          if (resultBox) {
            resultBox.style.color = '#dc2626';
            resultBox.textContent = t('newPassShort');
          }
          return;
        }
        if (!verifiedAccountForChange) return;
        await updateStorePasswordEverywhere(verifiedAccountForChange, newPass);
        alert(t('passwordChangedSuccess'));
        ensureHeaderLoginButton();
        modal.style.display = 'none';
      });
    };

    renderModalContent();
  };

  window.openSiteLoginModal = function() {
    let modal = $('#siteLoginChoiceModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'siteLoginChoiceModal';
      modal.className = 'custom-overlay-modal';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="custom-overlay-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <h3 style="margin:0;">${escapeHtml(t('loginModalTitle'))}</h3>
          <button type="button" class="btn-secondary" id="closeSiteLoginBtn">✕</button>
        </div>
        <p style="font-size:0.86rem; color:var(--text-muted); margin-top:6px;">
          ${escapeHtml(t('loginModalSub'))}
        </p>
        <div id="siteLoginActionArea" style="display:flex; flex-direction:column; gap:12px; margin-top:14px;">
          <div class="isk-login-choice-card">
            <strong>${escapeHtml(t('existingClientBtn'))}</strong>
            <span style="font-size:0.82rem; color:var(--text-muted);">${escapeHtml(t('existingClientSub'))}</span>
            <button type="button" class="btn-primary" id="btnChooseExistingClient" style="margin-top:6px;">
              ${escapeHtml(t('existingClientBtn'))}
            </button>
          </div>
          <div class="isk-login-choice-card">
            <strong>${escapeHtml(t('newClientBtn'))}</strong>
            <span style="font-size:0.82rem; color:var(--text-muted);">${escapeHtml(t('newClientSub'))}</span>
            <button type="button" class="btn-secondary" id="btnChooseNewClient" style="margin-top:6px;">
              ${escapeHtml(t('newClientBtn'))}
            </button>
          </div>
        </div>
      </div>
    `;
    modal.style.display = 'flex';

    $('#closeSiteLoginBtn', modal)?.addEventListener('click', () => {
      modal.style.display = 'none';
    });

    $('#btnChooseNewClient', modal)?.addEventListener('click', () => {
      state.clientMode = 'new';
      state.verifiedStoreName = '';
      state.verifiedStorePassword = '';
      ensureHeaderLoginButton();
      modal.style.display = 'none';
      window.openAddModal();
      if ($('#storeName')) {
        $('#storeName').value = '';
        $('#storeName').focus();
      }
      if ($('#storeReservationPass')) {
        $('#storeReservationPass').value = '';
      }
      if ($('#storeRecoveryWord')) {
        $('#storeRecoveryWord').value = '';
      }
    });

    $('#btnChooseExistingClient', modal)?.addEventListener('click', () => {
      const area = $('#siteLoginActionArea', modal);
      if (!area) return;
      area.innerHTML = `
        <div class="form-group">
          <label>${escapeHtml(t('store'))} *</label>
          <input type="text" id="loginExistingStoreInput" placeholder="${escapeHtml(t('storePlaceholder'))}" required>
        </div>
        <div class="form-group">
          <label>${escapeHtml(t('storePass'))} *</label>
          <input type="password" id="loginExistingPassInput" placeholder="${escapeHtml(t('storePassPlaceholder'))}" required>
        </div>
        <button type="button" class="btn-primary btn-block" id="btnSubmitExistingLogin">
          ✅ ${escapeHtml(t('existingClientBtn'))}
        </button>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" style="flex:1;" id="btnLoginRecoverPass">
            ${escapeHtml(t('recoverTabBtn'))}
          </button>
          <button type="button" class="btn-secondary" style="flex:1;" id="btnLoginChangePass">
            ${escapeHtml(t('changePassTabBtn'))}
          </button>
          <button type="button" class="btn-secondary" style="flex:1;" id="btnLoginChangeRecWord">
            ${escapeHtml(t('changeRecWordTabBtn'))}
          </button>
        </div>
      `;
      syncInputPlaceholdersByLanguage();

      $('#btnLoginRecoverPass', area)?.addEventListener('click', () => {
        modal.style.display = 'none';
        window.openStorePasswordRecoveryModal('recover');
      });

      $('#btnLoginChangePass', area)?.addEventListener('click', () => {
        modal.style.display = 'none';
        window.openStorePasswordRecoveryModal('change');
      });

      $('#btnLoginChangeRecWord', area)?.addEventListener('click', () => {
        modal.style.display = 'none';
        window.openStorePasswordRecoveryModal('recoveryWord');
      });

      $('#btnSubmitExistingLogin', area)?.addEventListener('click', async () => {
        const sName = ($('#loginExistingStoreInput', area)?.value || '').trim();
        const sPass = ($('#loginExistingPassInput', area)?.value || '').trim();
        const norm = normalizeText(sName);
        await syncStoresFromCloud();
        const reg = findStoreByName(sName);
        if (!sName || !sPass) {
          const missMsg = state.language === 'ar'
            ? 'يرجى إدخال اسم المتجر وكلمة السر معاً لإتمام الدخول.'
            : state.language === 'so'
            ? 'Fadlan geli magaca dukaanka iyo furaha sirta ah.'
            : 'Please enter both the store name and password to sign in.';
          alert(missMsg);
          if (!sName) $('#loginExistingStoreInput', area)?.focus();
          else $('#loginExistingPassInput', area)?.focus();
          return;
        }
        if (!reg) {
          const notFoundMsg = state.language === 'ar'
            ? 'اسم المتجر غير مسجل بعد: تأكد من كتابة الاسم بدقة أو اختر "تسجيل متجر جديد".'
            : state.language === 'so'
            ? 'Magaca dukaanka weli lama diiwaangelin: hubi qoraalka ama dooro "Diiwaangelin Dukaan Cusub".'
            : 'Store name not found: check spelling or choose "New Store Registration".';
          pushUserNotification(t('store'), notFoundMsg, 'error');
          alert(notFoundMsg);
          $('#loginExistingStoreInput', area)?.focus();
          return;
        }
        if (String(reg.password) !== String(sPass)) {
          const wrongPassMsg = state.language === 'ar'
            ? 'كلمة سر المتجر غير مطابقة: تحقق من الأحرف والأرقام أو استخدم خيار "استرداد كلمة السر".'
            : state.language === 'so'
            ? 'Furaha sirta ah ee dukaanku waa khalad: hubi furaha ama isticmaal "Soo Celi Furaha".'
            : 'Incorrect store password: check your password or use "Recover Password".';
          pushUserNotification(reg.storeName || sName, wrongPassMsg, 'error');
          alert(wrongPassMsg);
          $('#loginExistingPassInput', area)?.focus();
          return;
        }
        state.clientMode = 'existing';
        state.verifiedStoreName = norm;
        state.verifiedStorePassword = String(sPass);
        if ($('#storeName')) $('#storeName').value = reg.storeName || sName;
        if ($('#storeReservationPass')) $('#storeReservationPass').value = String(sPass);
        if ($('#storeRecoveryWord') && reg.recoveryWord) $('#storeRecoveryWord').value = reg.recoveryWord;
        if ($('#phone') && reg.phone && !$('#phone').value) $('#phone').value = reg.phone;
        ensureHeaderLoginButton();
        modal.style.display = 'none';
        alert(`${t('existingClientSuccess')} (${reg.storeName || sName})`);
      });
    });
  };

  window.handlePublishSubmit = async function(event) {
    event.preventDefault();
    const form = $('#addListingForm');
    const submit = $('#submitBtn');
    if (state.loading) return;

    if (!validateStepOneFields()) {
      window.setListingWizardStep(1);
      return;
    }
    if (!validateStepTwoFields()) {
      window.setListingWizardStep(2);
      return;
    }

    const val = id => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : '';
    };

    const storeNameVal = val('storeName');
    const storePassVal = val('storeReservationPass');
    const storeRecWordVal = val('storeRecoveryWord');
    const phoneVal = val('phone');

    const storeCheck = await validateOrReserveStoreName(storeNameVal, storePassVal, storeRecWordVal, phoneVal);
    if (!storeCheck.ok) {
      window.setListingWizardStep(1);
      alert(storeCheck.reason);
      if (storeCheck.showRecoveryOption) {
        window.openStorePasswordRecoveryModal('recover');
      } else if (storeCheck.focusRecovery) {
        $('#storeRecoveryWord')?.focus();
      } else {
        $('#storeName')?.focus();
      }
      return;
    }

    ensureHeaderLoginButton();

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

      const storeAdsCount = state.listings.filter(
        x => normalizeText(x.store_name) === normalizeText(storeNameVal)
      ).length;
      const priceValue = val('price');
      const categorySpecs = collectDynamicCategorySpecs();
      const baseDescription = val('description');
      const encodedSpecsSuffix = categorySpecs
        ? `\n[SPECS:${Object.entries(categorySpecs).map(([k, v]) => `${k}=${String(v).replace(/[\]|=]/g, ' ')}`).join('|')}]`
        : '';

      const listingData = {
        title: val('title'),
        store_name: storeNameVal,
        store_password: storePassVal,
        recovery_word: storeRecWordVal || loadStoreRegistryMerged()[normalizeText(storeNameVal)]?.recoveryWord || null,
        store_item_no: storeAdsCount + 1,
        category: val('category'),
        location: val('location'),
        price: priceValue === '' ? null : Number(priceValue),
        currency: val('currency') || 'USD',
        is_negotiable: Boolean($('#isNegotiable')?.checked),
        phone: phoneVal,
        description: `${baseDescription}${encodedSpecsSuffix}`,
        pin_code: val('pinCode'),
        image_url: imageUrls[0],
        image_urls: imageUrls,
        video_url: videoUrl || null,
        is_free_promo: Boolean(state.freePromoActive),
        views: 0,
        status: 'approved',
        is_approved: true,
        is_hidden: false,
        is_sold: false
      };

      await db.createListing(listingData);
      if (form) form.reset();
      state.wizardStep = 1;
      syncCategorySelectAndPills();
      renderDynamicCategoryFields($('#category')?.value || 'عقارات');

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
      applyWizardStepVisibility();
      syncInputPlaceholdersByLanguage();
      closeAddModal();
      showPostUploadNotice();

      if (document.body.dataset.page === 'add-listing') {
        setTimeout(() => {
          location.href = 'index.html';
        }, 3500);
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
      state.wizardStep = 1;
      ensureAddFormExtraFields();
      renderDynamicCategoryFields($('#category')?.value || 'عقارات');
      renderFourSidesInputs();
      updateFeePreview();
      syncFreePromoFormState();
      applyWizardStepVisibility();
      syncInputPlaceholdersByLanguage();
      if (state.verifiedStoreName) {
        const reg = loadStoreRegistryMerged()[state.verifiedStoreName];
        if (reg && $('#storeName') && !$('#storeName').value) {
          $('#storeName').value = reg.storeName || '';
        }
        if (state.verifiedStorePassword && $('#storeReservationPass') && !$('#storeReservationPass').value) {
          $('#storeReservationPass').value = state.verifiedStorePassword;
        }
        if (reg && reg.recoveryWord && $('#storeRecoveryWord') && !$('#storeRecoveryWord').value) {
          $('#storeRecoveryWord').value = reg.recoveryWord;
        }
      }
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
    if (toggle) {
      toggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
      toggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        const dark = document.body.classList.contains('dark');
        toggle.textContent = dark ? '☀️' : '🌙';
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

  // English ('en') is the official default language; Somali ('so') and Arabic ('ar') are optional
  document.addEventListener('DOMContentLoaded', async () => {
    injectCartonStyles();
    loadStoreRegistryMerged();
    getListingViewVisitorId();
    try {
      const savedNotifs = getCookieValue('isk_notifications_log');
      if (savedNotifs) {
        const parsedNotifs = JSON.parse(savedNotifs);
        if (Array.isArray(parsedNotifs)) state.notifications = parsedNotifs;
      }
    } catch (_) {}
    state.language = 'en';
    state.wizardStep = 1;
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
    await Promise.all([
      syncFreePromoFromCloud(),
      syncStoresFromCloud()
    ]);

    const targetId = params.get('id');
    if (targetId) {
      await window.openListingDetails(encodeURIComponent(targetId));
    }
  });
})();
