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

    if (titleNorm.startsWith(query)) return 1200;
    if (storeNorm.startsWith(query)) return 1150;
    if (locNorm.startsWith(query)) return 1100;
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
        if (!current.password && item.store_password) {
          current.password = String(item.store_password);
        }
        if (!current.phone && item.phone) {
          current.phone = String(item.phone);
        }
        if (!current.recoveryWord && item.recovery_word) {
          current.recoveryWord = String(item.recovery_word);
        }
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
    try { localStorage.setItem(FREE_PROMO_KEY, state.freePromoActive ? '1' : '0'); } catch (_) {}
    syncFreePromoFormState();
    renderFreePromoBanner();
    updateAdminFreePromoButtonLabel();
  }

  async function syncFreePromoFromCloud() {
    const cfg = getCfg();
    const localActive = localStorage.getItem(FREE_PROMO_KEY) === '1';

    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      applyFreePromoUiState(localActive);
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

    // Fallback check from recent cloud listings if app_settings is restricted or empty
    try {
      const recentPromoRows = await supabaseRestRequest('listings?select=is_free_promo,created_at&order=created_at.desc&limit=5');
      if (Array.isArray(recentPromoRows) && recentPromoRows.some(r => r && r.is_free_promo === true)) {
        applyFreePromoUiState(true);
        return;
      }
    } catch (_) {}

    applyFreePromoUiState(localActive);
  }

  async function saveFreePromoToCloud(isActive) {
    const nextBool = Boolean(isActive);
    applyFreePromoUiState(nextBool);

    const cfg = getCfg();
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
      const confirmed = Array.isArray(verifyRows) && verifyRows.length > 0 &&
        (['true', '1', 'yes', 'on'].includes(String(verifyRows[0].value ?? '').trim().toLowerCase())) === nextBool;

      return { ok: true, cloudSynced: confirmed };
    } catch (err) {
      console.warn('Could not sync free promo to cloud:', err?.message);
      return { ok: false, cloudSynced: false, error: err?.message || '' };
    }
  }

  async function syncStoresFromCloud() {
    const cfg = getCfg();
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
    const cfg = getCfg();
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
    const updatedEntry = {
      ...entry,
      password: String(newPassword)
    };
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
    const updatedEntry = {
      ...entry,
      recoveryWord: cleanWord
    };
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

  const state = {
    language: 'ar',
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
    clientMode: '',
    onboardingCompleted: true,
    savedIds: loadJsonStorage(SAVED_ADS_KEY, []),
    reportedIds: loadJsonStorage(REPORTED_ADS_KEY, []),
    localViews: loadJsonStorage(LOCAL_VIEWS_KEY, {}),
    revealedViewIds: [],
    previewBlobUrls: []
  };

  const LANG = {
    en: {
      pageTitle: '⭐ Iska Iibi | Premium Classifieds & Direct Marketplace',
      logoText: 'Iska Iibi',
      loginBtn: '🔐 Login',
      loginModalTitle: '🔐 Site Login — Client Portal',
      loginModalSub: 'Choose whether you are a returning client or a new client before proceeding.',
      existingClientBtn: '👤 Existing Client',
      existingClientSub: 'Sign in to your registered store and load your store credentials smoothly.',
      newClientBtn: '✨ New Client',
      newClientSub: 'Set up a new store identity, security password, and recovery keyword.',
      existingClientSuccess: 'Logged in to your store successfully!',
      newClientPrepared: 'New client store setup ready! You can now publish your listing.',
      changePassTabBtn: '🔄 Change Store Password',
      recoverTabBtn: '🔑 Recover Password',
      changeRecWordTabBtn: '🛡️ Recover / Change Recovery Word',
      changeRecWordTitle: 'Recover or Change Store Recovery Keyword',
      changeRecWordSub: 'Verify your store phone number and current password or previous recovery keyword to view or set a new recovery keyword.',
      showRecWordBtn: '👁️ Recover / Show Recovery Word',
      newRecWordLabel: 'New Recovery Keyword',
      newRecWordPlaceholder: 'Enter new recovery keyword',
      newRecWordShort: 'Recovery keyword must be at least 2 characters long.',
      saveRecWordBtn: '💾 Save New Recovery Keyword',
      recWordChangedSuccess: 'Store recovery keyword updated successfully!',
      changePassTitle: 'Change Store Password via Phone Verification',
      changePassSub: 'Verify your phone number and recovery keyword, receive a 6-digit verification code on WhatsApp, then set a new password.',
      sendOtpBtn: '📲 Send Verification Code to Store WhatsApp',
      otpLabel: '6-Digit Verification Code',
      otpPlaceholder: 'Enter 6-digit code from WhatsApp',
      otpSentNotice: 'Verification code gateway is restricted strictly to the store owner WhatsApp number:',
      otpInvalid: 'Please enter the exact 6-digit verification code sent to the store owner WhatsApp.',
      newPassLabel: 'New Store Password',
      newPassPlaceholder: 'Enter new password (at least 4 chars)',
      newPassShort: 'Password must be at least 4 characters long.',
      confirmNewPassBtn: '✅ Save New Password',
      passwordChangedSuccess: 'Store password updated successfully across your account!',
      phoneAlreadyReservedError: 'Notice: This phone number is already reserved for another store. Each phone number can only belong to one store.',
      storeAlreadyReservedError: 'Notice: This store name is already reserved for another account. Each store name can only belong to one account.',
      adminAssistBtn: '🛡️ Admin Help & Phone Verification',
      adminAssistTitle: '🛡️ Admin Store Verification & Password Assistance',
      adminAssistSub: 'Verify the store owner by phone number or store name, view or reset the store password, and update it across the account.',
      adminLookupBtn: '🔍 Verify Store by Phone / Name',
      adminNotFoundStore: 'No store found matching this phone number or store name.',
      adminFoundAccountPrefix: 'Verified Store Record:',
      adminResetPassLabel: 'Set / Reset Store Password',
      adminResetPassPlaceholder: 'Enter new password for this store',
      adminSaveResetBtn: '💾 Update Store Password as Admin',
      adminResetSuccess: 'Admin updated the store password successfully!',
      adminAssistHint: 'Cannot recover on your own? Contact/verify with Admin by phone number.',
      search: '✨ Search for phone, car, livestock, store, city...',
      add: 'Publish New Listing',
      addSub: 'Enter professional item details clearly to attract high-value buyers',
      all: 'All Categories',
      electronics: 'Electronics',
      cars: 'Vehicles',
      livestock: 'Livestock',
      realEstate: 'Real Estate',
      services: 'Services',
      usd: 'Dollar ($)',
      sos: 'Somali Shilling (SOS)',
      etb: 'Ethiopian Birr (ETB)',
      newest: 'Newest Arrivals',
      low: 'Price: Low to High',
      high: 'Price: High to Low',
      loading: 'Loading exclusive listings...',
      empty: 'No exclusive listings available at the moment.',
      noResults: 'No matching listings found for your search.',
      details: 'Explore Details',
      contact: 'WhatsApp Seller',
      image: 'Product Showcase Images (4 Angles)',
      imageModeLabel: 'Select Image Upload Format',
      singleImageOption: 'Single High-Res Image',
      fourSidesOption: '4-Angle Cube Showcase',
      singleImageLabel: 'Primary Product Image',
      singleImageRequired: 'Please upload a clear primary product image.',
      side1: 'Angle 1 (Front)',
      side2: 'Angle 2 (Right)',
      side3: 'Angle 3 (Back)',
      side4: 'Angle 4 (Left)',
      videoLabel: 'Dynamic Video Showcase (Max 50s)',
      videoTooLong: 'Video duration must not exceed 50 seconds.',
      selected: 'Selected 4-Angle Showcase',
      remove: 'Remove',
      store: 'Verified Store Name',
      storePlaceholder: 'e.g. Al-Noor Electronics Store',
      storePass: 'Store Security Password',
      storePassPlaceholder: 'Enter a strong store password',
      recoveryWord: 'Secure Recovery Keyword',
      recoveryWordPlaceholder: 'e.g. Galkayo or favorite word',
      recoveryWordHint: 'Save a secret word (e.g. your city or favorite word) to recover or change your store password anytime.',
      recoveryWordRequired: 'Please enter a recovery keyword so you can recover or change your store password if forgotten.',
      recoverPassBtn: '🔑 Recover / Change Password',
      recoverPassTitle: 'Store Password Recovery & Change',
      recoverPassSub: 'Enter your registered phone number and recovery keyword to retrieve or change your store password.',
      recoverPhonePlaceholder: 'e.g. 252907...',
      recoverSubmitBtn: 'Verify & Recover Password',
      recoverNotFound: 'Notice: No verified store matches this phone number and recovery keyword. Please check your inputs.',
      recoverFoundPrefix: 'Success! Your verified store password is:',
      title: 'Listing Title',
      titlePlaceholder: 'e.g. iPhone 15 Pro Max 256GB',
      category: 'Category',
      location: 'City / Region',
      locationPlaceholder: 'e.g. Galkayo, Bosaso, Mogadishu',
      price: 'Price',
      pricePlaceholder: 'e.g. 250',
      currency: 'Currency',
      negotiable: 'Price is Negotiable',
      phone: 'Phone / WhatsApp',
      phonePlaceholder: 'e.g. 252907941910',
      description: 'Comprehensive Description',
      descriptionPlaceholder: 'Write clear specifications, condition, and details...',
      pin: '4-Digit Edit PIN',
      pinPlaceholder: 'e.g. 1234',
      pinInvalid: 'Please enter a secure 4-digit PIN (e.g. 1234).',
      adminPassPlaceholder: 'Enter admin password',
      publish: 'Publish Listing Now',
      publishing: 'Publishing Securely...',
      success: 'Your listing has been successfully submitted.',
      error: 'An unexpected error occurred. Please try again.',
      imageError: 'Image upload failed. Please verify files and try again.',
      imageRequired: 'Please complete uploads for all 4 product angles.',
      invoiceRequired: 'Please attach the official payment transfer invoice.',
      imageLimit: 'You can upload up to 10 images.',
      invalidImage: 'Please select valid image file formats.',
      invalidVideo: 'Please select a valid video file format.',
      viewing: 'Browsing Storefront:',
      share: 'Share Storefront',
      shareAd: 'Share Listing Link',
      linkCopied: 'Link copied successfully to clipboard!',
      copyLinkPrompt: 'Copy this secure link:',
      showAll: 'Explore All Listings',
      logout: 'Exit Admin',
      footerTitle: 'Iska Iibi Premium Network',
      footer: 'The premier direct platform for secure classifieds, verified stores, and seamless trade.',
      support: 'Official Admin Support:',
      negotiableTag: 'Negotiable',
      adminInvalid: 'Access Denied: Incorrect administrator password.',
      adminBanner: '🛡️ Advanced Supervision Hub Active — Manage store approvals, instant toggles, invoices & oversight.',
      adminFilterAll: 'All Listings (Active + Pending)',
      adminFilterPending: 'Pending Approval Only',
      adminFilterApproved: 'Approved Listings Only',
      adminFilterHidden: 'Hidden Listings Only',
      adminFilterSold: 'Sold Items Only',
      adminPinTitle: 'Administrator Secure Access',
      adminPinSub: 'Enter your authorized master admin password to unlock management privileges.',
      adminPassLabel: 'Admin Master Password',
      adminUnlockBtn: 'Authorize Access',
      approveBtn: 'Approve',
      rejectBtn: 'Reject + Notice',
      hideBtn: 'Hide',
      unhideBtn: 'Unhide',
      soldBtn: 'Mark Sold',
      unsoldBtn: 'Mark Active',
      deleteBtn: 'Delete Permanent',
      confirmDelete: 'Are you sure you want to permanently remove this listing from the system?',
      pendingTag: 'Pending Review',
      soldTag: 'Sold Out',
      hiddenTag: 'Hidden',
      expiredTag: 'Expired',
      reportedTag: 'Flagged Report',
      verifiedStoreTag: 'Verified Enterprise Store',
      heroTitle: '🌟 Featured Live Showcase',
      heroSub: 'Discover top-tier trending products in motion',
      paymentNotice: 'Please verify transfer to the official payment account before submitting your listing and attach receipt proof.',
      paymentNumberLabel: 'Official Account Number:',
      paymentNameLabel: 'Authorized Account Name:',
      durationLabel: 'Listing Duration Plan',
      weekOption: '1 Week Featured — $3 Fee',
      monthOption: '1 Month Premium — $5 Fee',
      feeWeekText: 'Required Fee: $3 (1 Week)',
      feeMonthText: 'Required Fee: $5 (1 Month)',
      invoiceLabel: 'Payment Invoice Receipt',
      invoicePreviewAlt: 'Invoice Receipt Preview',
      viewInvoiceBtn: 'View Transfer Receipt',
      noInvoiceTag: 'No Receipt Attached',
      postUploadTitle: 'Listing Submitted Successfully',
      postUploadBody: 'Your listing is successfully recorded and queued for verification',
      postUpload5Min: 'Important Notice: Complete fee transfer within 5 minutes to avoid automatic rejection.',
      postUploadWelcome: 'We broadcast your offers directly to our active buyers. Thank you for choosing Iska Iibi.',
      okBtn: 'Understood',
      editBtn: 'Quick Edit (PIN)',
      editModalTitle: 'Edit Listing Content (Text Only)',
      editModalNote: 'Note: For security, only textual fields can be modified. Media files remain locked.',
      enterEditPin: 'Enter the 4-digit security PIN assigned to this listing:',
      wrongEditPin: 'Incorrect security PIN provided for this listing.',
      saveChangesBtn: 'Save Modifications',
      editSuccess: 'Listing content updated successfully.',
      freePromoToggleOn: 'Free Promotional Mode: ACTIVE (All Users)',
      freePromoToggleOff: 'Free Promotional Mode: INACTIVE',
      freePromoBanner: '🎉 Special Notice: Platform is currently FREE for 2 months! Enjoy publishing unlimited listings at zero cost.',
      freePromoBadge: 'COMPLIMENTARY FREE ACCESS',
      onboardingTitle: '🚀 Welcome to Iska Iibi Storefront Zone',
      onboardingGuide: 'Quick Guide: Fill in your listing specifications, upload 1 or 4 angles of photos, and attach a dynamic video up to 50 seconds.',
      onboardingExistingBtn: 'Returning User — Access My Store',
      onboardingNewBtn: 'New Merchant — Register Store Zone',
      storeReservedError: 'Notice: This store name is already claimed by another merchant. Please enter your correct security password or modify the store name slightly.',
      storeZoneHint: 'Your store name and phone number are reserved for one account only upon your first publication.',
      qfAll: 'All Offers',
      qfNegotiable: 'Negotiable Prices',
      qfVideo: 'Video Showcase',
      qfSaved: 'Saved Favorites',
      qfExpired: 'Expired Records',
      qfReported: 'Flagged Items',
      resultsCount: 'Active Results:',
      saveAd: 'Save Favorite',
      savedAd: 'Saved Item',
      reportAd: 'Flag Listing',
      reportedConfirm: 'Submit this listing for administrative review?',
      reportedDone: 'Listing successfully flagged for review.',
      showViewsBtn: 'Analytics Views',
      viewsLabel: 'Total Views',
      rejectReasonPrompt: 'Select formal rejection reason:\n1 = Unclear or missing payment receipt\n2 = Fee payment window (5 minutes) expired\n3 = Incomplete product photos\n4 = Violation of marketplace publishing guidelines',
      rejectReasons: {
        '1': 'Payment transfer receipt is missing or illegible.',
        '2': 'The 5-minute fee transfer time window has expired.',
        '3': 'Required product photos are incomplete.',
        '4': 'Content violates Iska Iibi marketplace publishing policies.'
      },
      notifySellerApproveWa: 'Hello! Your listing on Iska Iibi has been officially APPROVED and is now live:',
      notifySellerRejectWa: 'Hello, your listing on Iska Iibi could not be approved. Reason:',
      secStoreTitle: '1. Store Identity & Security',
      secDetailsTitle: '2. Product Details & Pricing',
      secMediaTitle: '3. Photos & Video Showcase',
      secPlanTitle: '4. Publishing Plan & Payment'
    },
    so: {
      pageTitle: '⭐ Iska Iibi | Suuqa Xayeysiisyada & Dukaamada Xaqiijisan',
      logoText: 'Iska Iibi',
      loginBtn: '🔐 Galitaanka',
      loginModalTitle: '🔐 Galitaanka Bogga — Aagga Macmiilka',
      loginModalSub: 'Dooro haddii aad tahay macmiil hore u jiray ama macmiil cusub kahor intaadan sii wadin.',
      existingClientBtn: '👤 Macmiil Hore',
      existingClientSub: 'Ku gal dukaankaaga diiwaangashan oo si fudud u soo rar xogtaada.',
      newClientBtn: '✨ Macmiil Cusub',
      newClientSub: 'Deji magaca dukaanka cusub, furaha sirta ah, iyo erayga soo celinta.',
      existingClientSuccess: 'Si guul leh ayaad ugu gashay dukaankaaga!',
      newClientPrepared: 'Diyaarinta macmiilka cusub way dhammaatay! Hadda waad daabici kartaa.',
      changePassTabBtn: '🔄 Beddel Furaha Dukaanka',
      recoverTabBtn: '🔑 Soo Celi Furaha',
      changeRecWordTabBtn: '🛡️ Soo Celi / Beddel Erayga Xaqiijinta',
      changeRecWordTitle: 'Soo Celinta ama Beddelidda Erayga Xaqiijinta Dukaanka',
      changeRecWordSub: 'Xaqiiji lambarka dukaanka iyo furaha sirta ah ama erayga hore si aad u aragto ama u beddesho erayga xaqiijinta.',
      showRecWordBtn: '👁️ Soo Celi / Muuji Erayga Xaqiijinta',
      newRecWordLabel: 'Erayga Xaqiijinta ee Cusub',
      newRecWordPlaceholder: 'Geli erayga xaqiijinta ee cusub',
      newRecWordShort: 'Erayga xaqiijinta waa inuu ka koobnaadaa ugu yaraan 2 xaraf.',
      saveRecWordBtn: '💾 Kaydi Erayga Xaqiijinta ee Cusub',
      recWordChangedSuccess: 'Erayga xaqiijinta ee dukaanka si guul leh ayaa loo beddelay!',
      changePassTitle: 'Beddel Furaha Dukaanka Adigoo Isticmaalaya Xaqiijinta Telefoonka',
      changePassSub: 'Xaqiiji lambarkaaga iyo erayga soo celinta, hel koodka xaqiijin oo 6 god ah WhatsApp-kaaga, ka dibna geli furaha cusub.',
      sendOtpBtn: '📲 Dir Koodka Xaqiijinta WhatsApp-ka Dukaanka',
      otpLabel: 'Koodka Xaqiijinta (6 God)',
      otpPlaceholder: 'Geli koodka 6-da god ah ee WhatsApp-ka',
      otpSentNotice: 'Barta dirista koodka waxaa loo xaddiday lambarka WhatsApp-ka ee mulkiilaha dukaanka oo keliya:',
      otpInvalid: 'Fadlan geli koodka xaqiijinta ee 6-da god ah ee saxda ah ee loo diray WhatsApp-ka mulkiilaha dukaanka.',
      newPassLabel: 'Furaha Sirta ah ee Cusub',
      newPassPlaceholder: 'Geli furaha cusub (ugu yaraan 4 xaraf)',
      newPassShort: 'Furaha sirta ah waa inuu ka koobnaadaa ugu yaraan 4 xaraf.',
      confirmNewPassBtn: '✅ Kaydi Furaha Cusub',
      passwordChangedSuccess: 'Furaha sirta ah ee dukaanka si guul leh ayaa loo beddelay!',
      phoneAlreadyReservedError: 'Ogeysiis: Lambarkan telefoonka waxaa hore loogu xiray dukaan kale. Lambar kasta wuxuu u gaar yahay hal dukaan oo keliya.',
      storeAlreadyReservedError: 'Ogeysiis: Magaca dukaankan waxaa hore u qabsaday xisaab kale. Magac kasta wuxuu u gaar yahay hal xisaab oo keliya.',
      adminAssistBtn: '🛡️ Caawinta Maamulka & Xaqiijinta Telefoonka',
      adminAssistTitle: '🛡️ Xaqiijinta Dukaanka & Caawinta Furaha Sirta ah (Maamul)',
      adminAssistSub: 'Hubi mulkiilaha dukaanka lambarka telefoonka ama magaca dukaanka, eeg ama dib u deji furaha sirta ah.',
      adminLookupBtn: '🔍 Hubi Dukaanka (Telefoon / Magac)',
      adminNotFoundStore: 'Lama helin dukaan waafaqsan lambarkan telefoonka ama magaca dukaanka.',
      adminFoundAccountPrefix: 'Diiwaanka Dukaanka ee La Xaqiijiyay:',
      adminResetPassLabel: 'Deji / Beddel Furaha Sirta ah ee Dukaanka',
      adminResetPassPlaceholder: 'Geli furaha cusub ee dukaankan',
      adminSaveResetBtn: '💾 Kaydi Furaha Cusub (Maamul)',
      adminResetSuccess: 'Maamulka ayaa si guul leh u beddelay furaha sirta ah ee dukaanka!',
      adminAssistHint: 'Haddii aadan keligaa soo ceshan karin, waxaad kaashan kartaa maamulka adigoo ku xaqiijinaya lambarkaaga.',
      search: '✨ Raadi telefoon, gaari, xoolo, dukaan ama magaalo...',
      add: 'Daabac Xayeysiis Cusub',
      addSub: 'Geli xogta badeecadda si xirfad leh si ay iibsadayaashu u soo jiitaan',
      all: 'Dhammaan Qaybaha',
      electronics: 'Elektaroonig',
      cars: 'Gaadiid',
      livestock: 'Xoolo',
      realEstate: 'Guryo iyo Dhul',
      services: 'Adeegyo',
      usd: 'Dollar ($)',
      sos: 'Shilin Soomaali (SOS)',
      etb: 'Birta Itoobiya (ETB)',
      newest: 'Kuwa Ugu Cusub',
      low: 'Qiimaha: Kan Ugu Hooseeya',
      high: 'Qiimaha: Kan Ugu Sarreeya',
      loading: 'Xayeysiisyada waxaa la soo gelinayaa...',
      empty: 'Weli xayeysiis lama helin hadda.',
      noResults: 'Lama helin wax xayeysiis ah oo waafaqsan raadintaada.',
      details: 'Eeg Faahfaahinta',
      contact: 'WhatsApp Kala Xiriir',
      image: 'Sawirrada Badeecadda (4 Geesood)',
      imageModeLabel: 'Dooro Habka Sawir-gelinta',
      singleImageOption: 'Sawir Kaliya oo Tayo Sare leh',
      fourSidesOption: 'Bandhig 4 Geesood ah (Cube)',
      singleImageLabel: 'Sawirka Ugu Muhiimsan Badeecadda',
      singleImageRequired: 'Fadlan soo geli sawir cad oo badeecadda ah.',
      side1: 'Geeska 1aad (Hore)',
      side2: 'Geeska 2aad (Midig)',
      side3: 'Geeska 3aad (Dambe)',
      side4: 'Geeska 4aad (Bidix)',
      videoLabel: 'Muuqaal Muuqaal ah (Ugu Badnaan 50 Ilbiriqsi)',
      videoTooLong: 'Muuqaalku waa inuusan ka badnaan 50 ilbiriqsi.',
      selected: 'Bandhigga Sawirrada La Doortay',
      remove: 'Ka Saar',
      store: 'Magaca Dukaanka Xaqiijisan',
      storePlaceholder: 'Tusaale: Dukaanka Nuur ee Elektaroonigga',
      storePass: 'Furaha Sirta ah ee Dukaanka',
      storePassPlaceholder: 'Geli furaha sirta ah ee dukaanka',
      recoveryWord: 'Erayga Soo Celinta Ammaan',
      recoveryWordPlaceholder: 'Tusaale: Gaalkacyo ama eray aad jeceshahay',
      recoveryWordHint: 'Kaydi eray gaar ah (sida magaaladaada) si aad ugu soo ceshato ama u beddesho furaha dukaankaaga.',
      recoveryWordRequired: 'Fadlan geli eray soo celin si aad u ilaaliso magaca dukaankaaga.',
      recoverPassBtn: '🔑 Soo Celi / Beddel Furaha',
      recoverPassTitle: 'Soo Celinta & Beddelidda Furaha Dukaanka',
      recoverPassSub: 'Geli lambarkaaga telefoonka iyo erayga soo celinta si aad u hesho ama u beddesho furaha dukaankaaga.',
      recoverPhonePlaceholder: 'Tusaale: 252907...',
      recoverSubmitBtn: 'Xaqiiji oo Soo Celi Furaha',
      recoverNotFound: 'Ogeysiis: Lama helin dukaan xaqiijisan oo wata lambarkan iyo eraygan. Fadlan dib u hubi.',
      recoverFoundPrefix: 'Guul! Furahaaga sirta ah ee dukaanka waa:',
      title: 'Cinwaanka Xayeysiiska',
      titlePlaceholder: 'Tusaale: iPhone 15 Pro Max 256GB',
      category: 'Qaybta',
      location: 'Magaalada / Gobolka',
      locationPlaceholder: 'Tusaale: Gaalkacyo, Boosaaso, Muqdisho',
      price: 'Qiimaha',
      pricePlaceholder: 'Tusaale: 250',
      currency: 'Lacagta',
      negotiable: 'Qiimaha waa laga heshiin karaa',
      phone: 'Telefoon / WhatsApp',
      phonePlaceholder: 'Tusaale: 252907941910',
      description: 'Faahfaahin Dhameystiran',
      descriptionPlaceholder: 'Qor faahfaahinta badeecadda, xaaladdeeda iyo wixii muhiim ah...',
      pin: 'PIN-ka 4-ta God ah (Tafatirka)',
      pinPlaceholder: 'Tusaale: 1234',
      pinInvalid: 'Fadlan geli PIN ka kooban 4 god oo ammaan ah (tusaale: 1234).',
      adminPassPlaceholder: 'Geli furaha sirta ah ee maamulka',
      publish: 'Daabac Xayeysiiska Hadda',
      publishing: 'Waa la daabacayaa...',
      success: 'Xayeysiiskaaga si guul leh ayaa loo gudbiyey.',
      error: 'Khalad ayaa dhacay. Fadlan mar kale isku day.',
      imageError: 'Sawirrada lama kaydin. Fadlan dib u hubi.',
      imageRequired: 'Fadlan buuxi sawirrada dhammaan 4-ta geesood.',
      invoiceRequired: 'Fadlan ku lifaaq sawirka fatuuradda xawilaadda.',
      imageLimit: 'Waxaad geli kartaa ilaa 10 sawir.',
      invalidImage: 'Fadlan dooro faylal sawir oo sax ah.',
      invalidVideo: 'Fadlan dooro fayl muuqaal ah oo sax ah.',
      viewing: 'Waxaad daawanaysaa Dukaanka:',
      share: 'La Wadaag Dukaanka',
      shareAd: 'La Wadaag Linkiga Xayeysiiska',
      linkCopied: 'Linkiga waa la koobiyeeyay!',
      copyLinkPrompt: 'Koobi gareey linkigan ammaan ah:',
      showAll: 'Tus Dhammaan Xayeysiisyada',
      logout: 'Ka Bax Maamulka',
      footerTitle: 'Iska Iibi Premium Network',
      footer: 'Madasha ugu sarreysa ee xayeysiisyada tooska ah, dukaamada xaqiijisan, iyo ganacsiga sugan.',
      support: 'Taageerada Rasmiga ah:',
      negotiableTag: 'Waa laga heshiin karaa',
      adminInvalid: 'Gelitaanka waa la diiday: Furaha maamulka waa khalad.',
      adminBanner: '🛡️ Nidaamka Kormeerka Sare waa shaqeeyaa — Maamul ogolaanshaha, fatureeynta iyo xayeysiisyada.',
      adminFilterAll: 'Dhammaan (Firfircoon + Sugaya)',
      adminFilterPending: 'Kuwa Sugaya Aqbalidda Kaliya',
      adminFilterApproved: 'Kuwa La Aqbalay Kaliya',
      adminFilterHidden: 'Kuwa Qarsan Kaliya',
      adminFilterSold: 'Kuwa Iibmay Kaliya',
      adminPinTitle: 'Gelitaanka Ammaanka Maamulka',
      adminPinSub: 'Geli furahaaga sirta ah ee master-ka si aad u furto awoodaha maamulka.',
      adminPassLabel: 'Furaha Sirta ah ee Maamulka',
      adminUnlockBtn: 'Furo Maamulka',
      approveBtn: 'Aqbal',
      rejectBtn: 'Diid + Ogeysiis',
      hideBtn: 'Qari',
      unhideBtn: 'Muuji',
      soldBtn: 'Calaamadi Iibmay',
      unsoldBtn: 'Calaamadi Firfircoon',
      deleteBtn: 'Tirtir Joogto ah',
      confirmDelete: 'Ma hubtaa inaad si joogto ah uga tirtirto xayeysiiskan nidaamka?',
      pendingTag: 'Sugaya Hubin',
      soldTag: 'Waa La Iibiyay',
      hiddenTag: 'Wuu Qarsan Yahay',
      expiredTag: 'Wuu Dhacay',
      reportedTag: 'La Soo Sheegay',
      verifiedStoreTag: 'Dukaan Ganacsi oo Xaqiijisan',
      heroTitle: '🌟 Bandhigga Muuqaalka Nolosha',
      heroSub: 'Soo hel badeecadaha ugu caansan ee suuqa ku jira',
      paymentNotice: 'Fadlan xaqiiji xawilaaddaada lambarka rasmiga ah kahor intaadan dirin xayeysiiska oo ku dar rasiidka.',
      paymentNumberLabel: 'Lambarka Xisaabta Rasmiga ah:',
      paymentNameLabel: 'Magaca Xisaabta:',
      durationLabel: 'Muddada Xayeysiiska',
      weekOption: '1 Usbuuc — Khidmad $3',
      monthOption: '1 Bil — Khidmad $5',
      feeWeekText: 'Khidmada loo baahan yahay: $3 (1 Usbuuc)',
      feeMonthText: 'Khidmada loo baahan yahay: $5 (1 Bil)',
      invoiceLabel: 'Sawirka Fatuuradda Xawilaadda',
      invoicePreviewAlt: 'Muuqaalka Rasiidka',
      viewInvoiceBtn: 'Eeg Rasiidka Xawilaadda',
      noInvoiceTag: 'Fatuuro Lama Lifaaqin',
      postUploadTitle: 'Xayeysiiska waa la gudbiyay',
      postUploadBody: 'Xayeysiiskaaga waxaa loo diiwaangeliyay si guul leh waxaana la hubinayaa',
      postUpload5Min: 'Ogeysiis Muhiim ah: Bixi khidmada muddo 5 daqiiqo ah gudahood si aan loo diidin.',
      postUploadWelcome: 'Waxaan badeecaddaada u gudbinnaa iibsadayaasha firfircoon. Mahadcelin, Iska Iibi.',
      okBtn: 'Fahamay',
      editBtn: 'Wax ka beddel (PIN)',
      editModalTitle: 'Wax ka beddel Qoraalka Xayeysiiska (Qoraal Kaliya)',
      editModalNote: 'Fiiro gaar ah: Sababo ammaan awgeed, waxaa la beddeli karaa qoraalka kaliya ee ma aha sawirada.',
      enterEditPin: 'Geli PIN-ka amniga ee 4-ta god ah ee xayeysiiskan:',
      wrongEditPin: 'PIN-ka amniga ee aad gelisay waa khalad.',
      saveChangesBtn: 'Kaydi Isbeddelka',
      editSuccess: 'Qoraalka xayeysiiska si guul leh ayaa loo cusboonaysiiyay.',
      freePromoToggleOn: 'Qaabka Bilaashka ah: DAARAN (Dhammaan)',
      freePromoToggleOff: 'Qaabka Bilaashka ah: DANSAN',
      freePromoBanner: '🎉 Ogeysiis Gaar ah: Boggu wuxuu si bilaash ah u shaqeynayaa 2 bilood! Ku raaxayso soo gelinta xayeysiisyada lacag la\'aan.',
      freePromoBadge: 'BILAASH OO KHIDMAD LA\'AAN AH',
      onboardingTitle: '🚀 Ku Soo Dhowow Aagga Dukaamada Iska Iibi',
      onboardingGuide: 'Hagaha Degdegga ah: Buuxi xogta, soo geli 1 ama 4 sawir oo geesood ah, kuna dar muuqaal gaaban oo gaaraya 50 ilbiriqsi.',
      onboardingExistingBtn: 'Isticmaale Hore — Gal Dukaankayga',
      onboardingNewBtn: 'Ganacsade Cusub — Diiwaangeli Dukaan',
      storeReservedError: 'Ogeysiis: Magaca dukaankani waxaa hore u qabsaday ganacsade kale. Geli furaha sirta ah ee saxda ah ama wax yar ka beddel magaca dukaanka.',
      storeZoneHint: 'Magaca dukaankaaga iyo lambarka telefoonka waxaa loo xiraa hal xisaab oo keliya markaad markii ugu horraysay daabacdo.',
      qfAll: 'Dhammaan Dalabyada',
      qfNegotiable: 'Qiime La Iskula Meel Maro',
      qfVideo: 'Bandhig Muuqaal',
      qfSaved: 'Xayeysiisyada La Keydiyay',
      qfExpired: 'Diiwaanka Dhacay',
      qfReported: 'Waxyaabaha La Sheegay',
      resultsCount: 'Natiijooyinka Firfircoon:',
      saveAd: 'Keydi Xayeysiiska',
      savedAd: 'Waa la keydiyay',
      reportAd: 'Sheeg Xayeysiiska',
      reportedConfirm: 'Ma rabtaa inaad xayeysiiskan u gudbiso maamulka si loo eego?',
      reportedDone: 'Xayeysiiska waxaa loo gudbiyay maamulka si loo hubiyo.',
      showViewsBtn: 'Daawashada Tirakoobka',
      viewsLabel: 'Wadarta Daawashada',
      rejectReasonPrompt: 'Dooro sababta diidmada rasmiga ah:\n1 = Rasiidka lacag-bixinta oo aan caddayn ama maqan\n2 = Muddadii 5-ta daqiiqo ahayd ee xawilaaddu way dhaaftay\n3 = Sawirrada badeecadda oo aan dhammaystirnayn\n4 = Waxay ka soo horjeeddaa shuruudaha suuqa',
      rejectReasons: {
        '1': 'Rasiidka xawilaadda lacagta waa mid maqan ama aan caddayn.',
        '2': 'Muddadii 5-ta daqiiqo ahayd ee bixinta khidmada way dhammaatay.',
        '3': 'Sawirrada looga baahan yahay badeecadda ma dhammaystirna.',
        '4': 'Waxyaabaha ku jira xayeysiiska waxay ka hor imaanayaan shuruudaha Iska Iibi.'
      },
      notifySellerApproveWa: 'Salaan! Xayeysiiskaagii Iska Iibi waxaa si rasmi ah LOO AQBALAY haddana waa mid muuqda:',
      notifySellerRejectWa: 'Salaan, xayeysiiskaagii Iska Iibi lama aqbalin. Sababta:',
      secStoreTitle: '1. Xogta Dukaanka iyo Amniga',
      secDetailsTitle: '2. Faahfaahinta Badeecadda & Qiimaha',
      secMediaTitle: '3. Sawirrada iyo Muuqaalka',
      secPlanTitle: '4. Qorshaha Daabacaadda iyo Lacag-bixinta'
    },
    ar: {
      pageTitle: '⭐ إسكا إيبي | منصة الإعلانات المميزة والمتاجر الموثقة',
      logoText: 'إسكا إيبي',
      loginBtn: '🔐 الدخول',
      loginModalTitle: '🔐 تسجيل الدخول إلى الموقع — بوابة العميل',
      loginModalSub: 'اختر ما إذا كنت عميلاً موجوداً مسبقاً أو عميلاً جديداً قبل المتابعة.',
      existingClientBtn: '👤 عميل موجود',
      existingClientSub: 'سجّل دخولك إلى متجرك المسجل وحمّل بياناتك تلقائياً بسهولة.',
      newClientBtn: '✨ عميل جديد',
      newClientSub: 'جهّز هوية متجرك الجديد، كلمة السر، وكلمة الاسترداد الآمنة.',
      existingClientSuccess: 'تم تسجيل دخولك إلى متجرك بنجاح!',
      newClientPrepared: 'تم تجهيز وضع العميل الجديد! يمكنك الآن نشر إعلانك بترتيب كامل.',
      changePassTabBtn: '🔄 تغيير كلمة السر',
      recoverTabBtn: '🔑 استرداد كلمة السر',
      changeRecWordTabBtn: '🛡️ استعادة / تغيير كلمة التحقق',
      changeRecWordTitle: 'استعادة وتغيير كلمة التحقق الخاصة بالمتجر',
      changeRecWordSub: 'تحقق برقم واتساب المتجر وكلمة السر الحالية أو كلمة التحقق السابقة لاستعادة كلمة التحقق أو تعيين كلمة تحقق جديدة.',
      showRecWordBtn: '👁️ استعادة / إظهار كلمة التحقق',
      newRecWordLabel: 'كلمة التحقق الجديدة للمتجر',
      newRecWordPlaceholder: 'أدخل كلمة التحقق الجديدة',
      newRecWordShort: 'يجب أن تتكون كلمة التحقق من حرفين على الأقل.',
      saveRecWordBtn: '💾 حفظ كلمة التحقق الجديدة',
      recWordChangedSuccess: 'تم تحديث كلمة التحقق الخاصة بالمتجر بنجاح!',
      changePassTitle: 'تغيير كلمة سر المتجر عبر التحقق من الهاتف',
      changePassSub: 'أدخل رقم الهاتف المرتبط بالحساب وكلمة الاسترداد لإرسال كود تحقق مكون من 6 أرقام إلى واتساب صاحب المتجر ثم تعيين كلمة سر جديدة.',
      sendOtpBtn: '📲 إرسال كود التحقق إلى واتساب صاحب المتجر فقط',
      otpLabel: 'كود التحقق (6 أرقام)',
      otpPlaceholder: 'أدخل كود التحقق المرسل إلى واتساب صاحب المتجر',
      otpSentNotice: 'تم توجيه بوابة كود التحقق حصراً إلى رقم واتساب صاحب المتجر المسجل للحساب:',
      otpInvalid: 'يرجى إدخال كود التحقق الصحيح المكون من 6 أرقام المرسل إلى واتساب صاحب المتجر.',
      newPassLabel: 'كلمة السر الجديدة للمتجر',
      newPassPlaceholder: 'أدخل كلمة السر الجديدة (4 أحرف على الأقل)',
      newPassShort: 'يجب أن تتكون كلمة السر الجديدة من 4 أحرف على الأقل.',
      confirmNewPassBtn: '✅ حفظ كلمة السر الجديدة',
      passwordChangedSuccess: 'تم تغيير كلمة سر المتجر وحفظها بنجاح في حسابك!',
      phoneAlreadyReservedError: 'تنبيه: رقم الهاتف هذا محجوز مسبقاً لمتجر آخر. لا يُسمح بربط رقم هاتف واحد بأكثر من متجر، فالأرقام والأسماء محجوزة لحساب واحد.',
      storeAlreadyReservedError: 'تنبيه: اسم المتجر هذا محجوز مسبقاً لحساب آخر. لا يُسمح بتكرار اسم المتجر لحسابين مختلفين.',
      adminAssistBtn: '🛡️ مساعدة المشرف والتحقق بالهاتف',
      adminAssistTitle: '🛡️ التحقق من صاحب المتجر ومساعدة المشرف في الاسترداد',
      adminAssistSub: 'تحقق من صاحب المتجر عبر رقم هاتفه أو اسم المتجر، واعرض كلمة السر أو عيّن كلمة سر جديدة للمتجر.',
      adminLookupBtn: '🔍 التحقق من المتجر (بالهاتف / الاسم)',
      adminNotFoundStore: 'لم يتم العثور على متجر مطابق لرقم الهاتف أو اسم المتجر المدخل.',
      adminFoundAccountPrefix: 'سجل المتجر الموثق:',
      adminResetPassLabel: 'تعيين / إعادة ضبط كلمة سر المتجر',
      adminResetPassPlaceholder: 'أدخل كلمة السر الجديدة لهذا المتجر',
      adminSaveResetBtn: '💾 حفظ كلمة السر الجديدة (بصلاحية المشرف)',
      adminResetSuccess: 'تم تحديث كلمة سر المتجر بنجاح عبر المشرف!',
      adminAssistHint: 'إذا لم تتمكن من الاسترداد بنفسك، يمكنك طلب مساعدة المشرف للتحقق من هويتك عبر رقم هاتفك.',
      search: '✨ ابحث عن هاتف، سيارة، مواشي، متجر أو مدينة...',
      add: 'نشر إعلان جديد',
      addSub: 'أدخل تفاصيل المنتج باحترافية لجذب المشترين الجادين',
      all: 'جميع الأقسام',
      electronics: 'إلكترونيات',
      cars: 'سيارات',
      livestock: 'مواشي',
      realEstate: 'عقارات',
      services: 'خدمات',
      usd: 'دولار ($)',
      sos: 'شلن صومالي (SOS)',
      etb: 'بير إثيوبي (ETB)',
      newest: 'أحدث الإعلانات',
      low: 'السعر: من الأقل للأعلى',
      high: 'السعر: من الأعلى للأقل',
      loading: 'جارٍ تحميل الإعلانات المميزة...',
      empty: 'لا توجد إعلانات متاحة في الوقت الحالي.',
      noResults: 'لم يتم العثور على نتائج تطابق بحثك.',
      details: 'استعراض التفاصيل',
      contact: 'تواصل عبر واتساب',
      image: 'صور عرض المنتج (4 زوايا)',
      imageModeLabel: 'اختر طريقة رفع الصور',
      singleImageOption: 'صورة واحدة عالية الدقة',
      fourSidesOption: 'عرض مكعب 4 زوايا (4D)',
      singleImageLabel: 'صورة المنتج الرئيسية',
      singleImageRequired: 'يرجى إرفاق صورة رئيسية واضحة للمنتج.',
      side1: 'الجانب 1 (الأمام)',
      side2: 'الجانب 2 (اليمين)',
      side3: 'الجانب 3 (الخلف)',
      side4: 'الجانب 4 (اليسار)',
      videoLabel: 'فيديو توضيحي متحرك (بحد أقصى 50 ثانية)',
      videoTooLong: 'مدة الفيديو يجب ألا تتجاوز 50 ثانية.',
      selected: 'العرض المكعب المختار',
      remove: 'إزالة',
      store: 'اسم المتجر الموثق',
      storePlaceholder: 'مثال: متجر النور للإلكترونيات',
      storePass: 'كلمة سر حماية المتجر',
      storePassPlaceholder: 'أدخل كلمة سر قوية لحماية المتجر',
      recoveryWord: 'كلمة الاسترداد / التحقق الآمنة',
      recoveryWordPlaceholder: 'مثال: جالكعيو أو كلمة سرية خاصة بك',
      recoveryWordHint: 'احفظ كلمة سرية (مثل اسم مدينتك أو كلمة مفضلة) لاسترجاع أو تغيير كلمة سر متجرك أو كلمة التحقق عند الحاجة.',
      recoveryWordRequired: 'يرجى إدخال كلمة استرداد آمنة لحماية اسم متجرك الجديد واسترجاع كلمة السر عند الحاجة.',
      recoverPassBtn: '🔑 استرداد / تغيير كلمة السر',
      recoverPassTitle: 'استرداد وتغيير كلمة سر المتجر وكلمة التحقق',
      recoverPassSub: 'أدخل رقم هاتفك المسجل وكلمة الاسترداد لاسترجاع كلمة السر أو تغييرها عبر كود تحقق، أو استعد/غيّر كلمة التحقق.',
      recoverPhonePlaceholder: 'مثال: 252907...',
      recoverSubmitBtn: 'التحقق واستعادة كلمة السر',
      recoverNotFound: 'تنبيه: لا يوجد متجر موثق يطابق رقم الهاتف وكلمة الاسترداد المدخلة. يرجى المراجعة أو طلب مساعدة المشرف.',
      recoverFoundPrefix: 'تم التحقق بنجاح! كلمة سر متجرك الموثق هي:',
      title: 'عنوان الإعلان',
      titlePlaceholder: 'مثال: آيفون 15 برو ماكس 256 جيجا',
      category: 'القسم',
      location: 'المدينة / المنطقة',
      locationPlaceholder: 'مثال: جالكعيو، بوصاصو، مقديشو',
      price: 'السعر',
      pricePlaceholder: 'مثال: 250',
      currency: 'العملة',
      negotiable: 'السعر قابل للتفاوض',
      phone: 'الهاتف / واتساب',
      phonePlaceholder: 'مثال: 252907941910',
      description: 'الوصف التفصيلي الشامل',
      descriptionPlaceholder: 'اكتب مواصفات المنتج وحالته وأهم التفاصيل بوضوح...',
      pin: 'الرقم السري للتعديل (4 أرقام)',
      pinPlaceholder: 'مثال: 1234',
      pinInvalid: 'يرجى إدخال رقم سري مكون من 4 أرقام لتعديل الإعلان لاحقاً (مثال: 1234).',
      adminPassPlaceholder: 'أدخل كلمة سر المشرف',
      publish: 'نشر الإعلان الآن',
      publishing: 'جارٍ النشر بأمان...',
      success: 'تم إرسال إعلانك بنجاح تام.',
      error: 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.',
      imageError: 'تعذر رفع الصور. يرجى التحقق من الملفات والمحاولة.',
      imageRequired: 'يرجى إكمال رفع الصور لجميع الزوايا الأربع.',
      invoiceRequired: 'يرجى إرفاق صورة فاتورة التحويل المالي الرسمية.',
      imageLimit: 'يمكنك رفع حتى 10 صور.',
      invalidImage: 'يرجى اختيار ملفات صور صالحة.',
      invalidVideo: 'يرجى اختيار ملف فيديو صالح.',
      viewing: 'أنت تستعرض متجر:',
      share: 'مشاركة المتجر',
      shareAd: 'مشاركة رابط الإعلان',
      linkCopied: 'تم نسخ الرابط بنجاح إلى الحافظة!',
      copyLinkPrompt: 'انسخ هذا الرابط الآمن:',
      showAll: 'استعراض كافة الإعلانات',
      logout: 'خروج من الإدارة',
      footerTitle: 'شبكة إسكا إيبي المميزة',
      footer: 'المنصة الرائدة للإعلانات المباشرة، المتاجر الموثقة، والتجارة الآمنة السلسة.',
      support: 'دعم الإدارة الرسمي:',
      negotiableTag: 'قابل للتفاوض',
      adminInvalid: 'تم رفض الوصول: كلمة سر المشرف غير صحيحة.',
      adminBanner: '🛡️ لوحة الإشراف المتقدمة نشطة — إدارة الموافقات، الفواتير، والتحكم الفوري.',
      adminFilterAll: 'جميع الإعلانات (نشطة + قيد المراجعة)',
      adminFilterPending: 'قيد المراجعة فقط',
      adminFilterApproved: 'الإعلانات المقبولة فقط',
      adminFilterHidden: 'الإعلانات المخفية فقط',
      adminFilterSold: 'المباعة فقط',
      adminPinTitle: 'دخول مشرف النظام الآمن',
      adminPinSub: 'أدخل كلمة المرور الرئيسية المصرح لها لفتح صلاحيات الإدارة الكاملة.',
      adminPassLabel: 'كلمة سر المشرف الرئيسية',
      adminUnlockBtn: 'تفويض الدخول',
      approveBtn: 'قبول',
      rejectBtn: 'رفض + إشعار',
      hideBtn: 'إخفاء',
      unhideBtn: 'إظهار',
      soldBtn: 'تحديد كمباع',
      unsoldBtn: 'تحديد كنشط',
      deleteBtn: 'حذف نهائي',
      confirmDelete: 'هل أنت متأكد من حذف هذا الإعلان نهائياً من النظام؟',
      pendingTag: 'قيد المراجعة',
      soldTag: 'تم البيع',
      hiddenTag: 'مخفي',
      expiredTag: 'منتهي الصلاحية',
      reportedTag: 'مُبلّغ عنه',
      verifiedStoreTag: 'متجر تجاري موثق',
      heroTitle: '🌟 العروض البارزة الحية',
      heroSub: 'اكتشف أبرز المنتجات الرائجة والمتحركة',
      paymentNotice: 'يرجى التأكد من تحويل الرسوم إلى حساب الدفع الرسمي قبل إرسال الإعلان وإرفاق إيصال التحويل.',
      paymentNumberLabel: 'رقم الحساب الرسمي:',
      paymentNameLabel: 'اسم الحساب المعتمد:',
      durationLabel: 'خطة مدة الإعلان',
      weekOption: 'أسبوع مميز — رسوم $3',
      monthOption: 'شهر احترافي — رسوم $5',
      feeWeekText: 'الرسوم المستحقة: $3 (أسبوع واحد)',
      feeMonthText: 'الرسوم المستحقة: $5 (شهر واحد)',
      invoiceLabel: 'إيصال فاتورة التحويل المالي',
      invoicePreviewAlt: 'معاينة إيصال الدفع',
      viewInvoiceBtn: 'عرض إيصال التحويل',
      noInvoiceTag: 'لا توجد فاتورة مرفقة',
      postUploadTitle: 'تم إرسال إعلانك بنجاح',
      postUploadBody: 'تم تسجيل إعلانك بنجاح وهو في قائمة الانتظار للمراجعة',
      postUpload5Min: 'تنبيه هام: يرجى إتمام تحويل الرسوم خلال 5 دقائق لتجنب الرفض التلقائي.',
      postUploadWelcome: 'نحن نبث عروضك مباشرة إلى المشترين النشطين. شكراً لاختيارك إسكا إيبي.',
      okBtn: 'فهمت ذلك',
      editBtn: 'تعديل سريع (PIN)',
      editModalTitle: 'تعديل محتوى الإعلان (النصوص فقط)',
      editModalNote: 'ملاحظة أمنية: للحفاظ على الأمان، يمكن تعديل الحقول النصية فقط دون ملفات الوسائط.',
      enterEditPin: 'أدخل الرقم السري الأمني المخصص لهذا الإعلان:',
      wrongEditPin: 'الرقم السري الأمني المدخل غير صحيح لهذا الإعلان.',
      saveChangesBtn: 'حفظ التعديلات',
      editSuccess: 'تم تحديث محتوى الإعلان بنجاح.',
      freePromoToggleOn: 'وضع الترويج المجاني: مفعل لجميع المستخدمين',
      freePromoToggleOff: 'وضع الترويج المجاني: متوقف',
      freePromoBanner: '🎉 تنبيه خاص: الموقع مجاني تماماً لمدة شهرين لجميع المستخدمين! استمتع بنشر إعلانات غير محدودة بلا رسوم.',
      freePromoBadge: 'وصول مجاني بالكامل',
      onboardingTitle: '🚀 أهلاً بك في منطقة متاجر إسكا إيبي',
      onboardingGuide: 'دليل سريع: املأ تفاصيل إعلانك، ارفع صورة واحدة أو 4 زوايا، وأرفق فيديو ديناميكي حتى 50 ثانية.',
      onboardingExistingBtn: 'مستخدم سابق — دخول متجري',
      onboardingNewBtn: 'تاجر جديد — تسجيل منطقة متجري',
      storeReservedError: 'تنبيه: اسم المتجر هذا محجوز مسبقاً لتاجر آخر. يرجى إدخال كلمة المرور الصحيحة أو تعديل اسم المتجر قليلاً.',
      storeZoneHint: 'يتم حجز اسم المتجر ورقم الهاتف لحساب واحد فقط عند أول نشر، ولا يُسمح بربط رقم هاتف واحد بأكثر من متجر.',
      qfAll: 'جميع العروض',
      qfNegotiable: 'أسعار قابلة للتفاوض',
      qfVideo: 'عروض بالفيديو',
      qfSaved: 'المفضلات المحفوظة',
      qfExpired: 'السجلات المنتهية',
      qfReported: 'العناصر المُبلغ عنها',
      resultsCount: 'النتائج النشطة:',
      saveAd: 'حفظ للمفضلة',
      savedAd: 'محفوظ',
      reportAd: 'إبلاغ عن إعلان',
      reportedConfirm: 'هل تريد إرسال هذا الإعلان للمراجعة الإدارية؟',
      reportedDone: 'تم إرسال البلاغ للمراجعة بنجاح.',
      showViewsBtn: 'إحصائيات المشاهدات',
      viewsLabel: 'إجمالي المشاهدات',
      rejectReasonPrompt: 'اختر سبب الرفض الرسمي:\n1 = إيصال الدفع غير واضح أو مفقود\n2 = انتهت مهلة دفع الرسوم (5 دقائق)\n3 = صور المنتج غير مكتملة\n4 = مخالفة شروط وسياسات النشر في المنصة',
      rejectReasons: {
        '1': 'إيصال التحويل المالي غير واضح أو غير مرفق.',
        '2': 'انتهت مهلة الـ 5 دقائق المحددة لتحويل الرسوم.',
        '3': 'صور المنتج المطلوبة غير مكتملة.',
        '4': 'محتوى الإعلان يخالف سياسات وشروط النشر في منصة إسكا إيبي.'
      },
      notifySellerApproveWa: 'مرحباً! تم قبول إعلانك في منصة إسكا إيبي رسمياً وأصبح متاحاً الآن:',
      notifySellerRejectWa: 'مرحباً، نعتذر لعدم إمكانية قبول إعلانك في منصة إسكا إيبي. السبب:',
      secStoreTitle: '١. هوية المتجر والحماية',
      secDetailsTitle: '٢. تفاصيل المنتج والسعر',
      secMediaTitle: '٣. الصور والفيديو التوضيحي',
      secPlanTitle: '٤. خطة النشر والرسوم'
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
      .isk-login-choice-card {
        border: 1px solid var(--border, #cbd5e1);
        border-radius: 14px;
        padding: 14px;
        background: var(--bg, #f8fafc);
        display: flex;
        flex-direction: column;
        gap: 6px;
        transition: border-color 0.2s ease, transform 0.2s ease;
      }
      .isk-login-choice-card:hover {
        border-color: var(--primary, #0f766e);
        transform: translateY(-2px);
      }
      .isk-tab-switch {
        display: flex;
        gap: 8px;
        margin-bottom: 12px;
        flex-wrap: wrap;
      }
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
        background: var(--bg, #f8fafc);
        border: 1px solid var(--border, #cbd5e1);
        border-radius: 16px;
        padding: 14px 16px;
        margin-bottom: 16px;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
      }
      .isk-form-section-title {
        font-size: 0.96rem;
        font-weight: 800;
        color: var(--primary, #0f766e);
        margin: 0 0 12px 0;
        padding-bottom: 8px;
        border-bottom: 1px solid var(--border, #e2e8f0);
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .isk-recovery-card {
        margin-top: 10px;
        padding: 12px;
        border-radius: 12px;
        background: rgba(15, 118, 110, 0.07);
        border: 1px dashed rgba(15, 118, 110, 0.35);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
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
      .carton-4d-dots { pointer-events: auto; }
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
        background: var(--card-bg, #fff);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .side-picker-box label {
        font-size: 0.8rem;
        font-weight: 700;
        margin: 0;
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

  document.addEventListener('click', () => { closeAllListingMenus(''); });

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
  }

  function syncFreePromoFormState() {
    const planCard = $('#iskSecPlanCard');
    const durationGroup = $('#listingDuration')?.closest('.form-group') || $('#listingDuration')?.parentElement;
    const invoiceGroup = $('#invoiceFile')?.closest('.form-group') || $('#invoiceFile')?.parentElement;
    const paymentBox = $('#paymentNoticeText')?.closest('.payment-box') || $('#paymentNoticeText')?.parentElement;
    const durationInput = $('#listingDuration');
    const invoiceInput = $('#invoiceFile');

    const isFreeNow = Boolean(state.adminActive || state.freePromoActive);

    if (durationInput) durationInput.required = !isFreeNow;
    if (invoiceInput) invoiceInput.required = !isFreeNow;

    if (planCard) {
      planCard.style.display = isFreeNow ? 'none' : 'block';
    }
    if (durationGroup) durationGroup.classList.toggle('hidden', isFreeNow);
    if (invoiceGroup) invoiceGroup.classList.toggle('hidden', isFreeNow);
    if (paymentBox) paymentBox.classList.toggle('hidden', isFreeNow);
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

  function ensureHeaderLoginButton() {
    const langSelect = $('#langSelect');
    const adminBtn = $('#adminToggleBtn');
    let loginBtn = $('#clientLoginHeaderBtn');

    if (!loginBtn) {
      loginBtn = document.createElement('button');
      loginBtn.type = 'button';
      loginBtn.id = 'clientLoginHeaderBtn';
      loginBtn.className = 'btn-secondary';
      loginBtn.style.marginInlineStart = '6px';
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

    const activeStoreLabel = state.verifiedStoreName
      ? ` (${state.verifiedStoreName})`
      : '';
    loginBtn.textContent = `${t('loginBtn')}${activeStoreLabel}`;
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
      adminResetPassInput: 'adminResetPassPlaceholder'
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
    ensureHeaderLoginButton();
    ensureAddFormExtraFields();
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
      const isVerifiedStore = Boolean(storeRegistry[normalizeText(item.store_name)] || item.store_password);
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
                ${isVerifiedStore ? `<span style="color:#059669; font-weight:bold;" title="${escapeHtml(t('verifiedStoreTag'))}">✅</span>` : ''}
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
      btn.addEventListener('click', async () => {
        const nextVal = !state.freePromoActive;
        btn.disabled = true;
        const result = await saveFreePromoToCloud(nextVal);
        btn.disabled = false;
        if (result && result.cloudSynced === false && getCfg().SUPABASE_URL && getCfg().SUPABASE_ANON_KEY) {
          alert(
            state.language === 'ar'
              ? 'تم التفعيل على جهازك، لكن تعذّر تأكيد مزامنته مع جدول app_settings في Supabase (تحقق من وجود الجدول وسياسات RLS للقراءة والكتابة).'
              : 'Free mode updated locally, but syncing to app_settings in Supabase was not confirmed (check table and RLS policies).'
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
      try { item = await db.getListingById(id); } catch (_) {}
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

  window.openEditListingWithPin = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    let item = state.listings.find(x => String(x.id) === id);
    if (!item && typeof db?.getListingById === 'function') {
      try { item = await db.getListingById(id); } catch (_) {}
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
            <input type="text" id="editTxtTitle" value="${escapeHtml(item.title || '')}" placeholder="${escapeHtml(t('titlePlaceholder'))}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('store'))} *</label>
            <input type="text" id="editTxtStore" value="${escapeHtml(item.store_name || '')}" placeholder="${escapeHtml(t('storePlaceholder'))}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('category'))} *</label>
            <input type="text" id="editTxtCategory" value="${escapeHtml(item.category || '')}" required>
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
            <input type="text" id="editTxtPhone" value="${escapeHtml(item.phone || '')}" placeholder="${escapeHtml(t('phonePlaceholder'))}" required>
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('description'))} *</label>
            <textarea id="editTxtDesc" rows="4" placeholder="${escapeHtml(t('descriptionPlaceholder'))}" required>${escapeHtml(item.description || '')}</textarea>
          </div>
          <div style="display:flex; gap:8px; margin-top:12px;">
            <button type="submit" class="btn-primary btn-block">${escapeHtml(t('saveChangesBtn'))}</button>
            <button type="button" class="btn-secondary" id="closePinEditBtn">✕</button>
          </div>
        </form>
      </div>
    `;

    editModal.style.display = 'flex';
    $('#closePinEditBtn', editModal)?.addEventListener('click', () => { editModal.style.display = 'none'; });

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

  function organizeAddFormIntoCards() {
    const form = $('#addListingForm');
    if (!form || form.dataset.cardsOrganized === '1') return;

    const getGroup = id => {
      const el = document.getElementById(id);
      return el ? (el.closest('.form-group') || el.parentElement) : null;
    };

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
    const durGroup = getGroup('listingDuration');
    const invGroup = getGroup('invoiceFile');
    const paymentBox = $('#paymentNoticeText')?.closest('.payment-box') || $('#paymentNoticeText')?.parentElement;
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
    const card4 = makeCard('iskSecPlanCard', 'secPlanTitle');

    [storeGroup].filter(Boolean).forEach(el => card1.appendChild(el));
    [titleGroup, catGroup, locGroup, priceGroup, currGroup, negGroup, phoneGroup, descGroup, pinGroup]
      .filter(Boolean)
      .forEach(el => card2.appendChild(el));
    [imgGroup].filter(Boolean).forEach(el => card3.appendChild(el));
    [paymentBox, durGroup, invGroup].filter(Boolean).forEach(el => card4.appendChild(el));

    if (submitBtn) {
      form.insertBefore(card1, submitBtn);
      form.insertBefore(card2, submitBtn);
      form.insertBefore(card3, submitBtn);
      form.insertBefore(card4, submitBtn);
    } else {
      form.appendChild(card1);
      form.appendChild(card2);
      form.appendChild(card3);
      form.appendChild(card4);
    }
  }

  function ensureAddFormExtraFields() {
    const form = $('#addListingForm');
    if (!form) return;

    organizeAddFormIntoCards();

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

    if (!$('#storeRecoveryGroup')) {
      const passGroup = $('#storePassGroup');
      if (passGroup) {
        const recGroup = document.createElement('div');
        recGroup.id = 'storeRecoveryGroup';
        recGroup.className = 'isk-recovery-card';
        recGroup.innerHTML = `
          <span id="lblRecoverCardTitle" style="font-size:0.83rem; font-weight:700; color:var(--primary, #0f766e);">
            🗝️ ${escapeHtml(t('recoverPassTitle'))}
          </span>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn-secondary" id="btnOpenRecoverModal" onclick="openStorePasswordRecoveryModal('recover')">
              ${escapeHtml(t('recoverPassBtn'))}
            </button>
            <button type="button" class="btn-secondary" id="btnOpenChangePassModal" onclick="openStorePasswordRecoveryModal('change')">
              ${escapeHtml(t('changePassTabBtn'))}
            </button>
            <button type="button" class="btn-secondary" id="btnOpenRecWordModal" onclick="openStorePasswordRecoveryModal('recoveryWord')">
              ${escapeHtml(t('changeRecWordTabBtn'))}
            </button>
          </div>
        `;
        passGroup.insertAdjacentElement('afterend', recGroup);
      }
    } else {
      const rTitle = $('#lblRecoverCardTitle');
      if (rTitle) rTitle.textContent = `🗝️ ${t('recoverPassTitle')}`;
      const rBtn = $('#btnOpenRecoverModal');
      if (rBtn) rBtn.textContent = t('recoverPassBtn');
      const cBtn = $('#btnOpenChangePassModal');
      if (cBtn) cBtn.textContent = t('changePassTabBtn');
      const wBtn = $('#btnOpenRecWordModal');
      if (wBtn) wBtn.textContent = t('changeRecWordTabBtn');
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

  function initMultipleImagePicker() { renderFourSidesInputs(); }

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
        <p><strong>${escapeHtml(t('postUploadBody'))}</strong> (${escapeHtml(durationLabel)} — $${escapeHtml(feeAmount)})</p>
        <div class="post-upload-urgent">⏳ ${escapeHtml(t('postUpload5Min'))}</div>
        <div class="post-upload-welcome">${escapeHtml(t('postUploadWelcome'))}</div>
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
      return {
        ok: false,
        reason: t('phoneAlreadyReservedError'),
        showRecoveryOption: true
      };
    }

    if (existingByName) {
      if (existingByName.phone && phoneVal && !phonesMatch(existingByName.phone, phoneVal)) {
        return {
          ok: false,
          reason: t('phoneAlreadyReservedError'),
          showRecoveryOption: true
        };
      }
      if (existingByName.password && String(storePass) !== String(existingByName.password)) {
        return {
          ok: false,
          reason: t('storeAlreadyReservedError'),
          showRecoveryOption: true
        };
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

    let activeTab = initialMode === 'change'
      ? 'change'
      : (initialMode === 'recoveryWord' ? 'recoveryWord' : 'recover');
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

        // Restricted strictly to the verified store owner's WhatsApp number only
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
      alert(t('newClientPrepared'));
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

        if (!reg || String(reg.password) !== String(sPass)) {
          alert(t('storeReservedError'));
          return;
        }

        state.clientMode = 'existing';
        state.verifiedStoreName = norm;
        state.verifiedStorePassword = String(sPass);

        if ($('#storeName')) $('#storeName').value = reg.storeName || sName;
        if ($('#storeReservationPass')) $('#storeReservationPass').value = String(sPass);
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

      const storeAdsCount = state.listings.filter(
        x => normalizeText(x.store_name) === normalizeText(storeNameVal)
      ).length;

      const priceValue = val('price');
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
      syncInputPlaceholdersByLanguage();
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

  window.openAddModal = function() {
    const modal = $('#addModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
      ensureAddFormExtraFields();
      renderFourSidesInputs();
      updateFeePreview();
      syncFreePromoFormState();
      syncInputPlaceholdersByLanguage();

      if (state.verifiedStoreName) {
        const reg = loadStoreRegistryMerged()[state.verifiedStoreName];
        if (reg && $('#storeName') && !$('#storeName').value) {
          $('#storeName').value = reg.storeName || '';
        }
        if (state.verifiedStorePassword && $('#storeReservationPass') && !$('#storeReservationPass').value) {
          $('#storeReservationPass').value = state.verifiedStorePassword;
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
      state.language = LANG[saved] ? saved : 'ar';
    } catch (_) {
      state.language = 'ar';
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
