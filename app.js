// ================= إعدادات المنصة المحدثة (آمنة عبر Worker Proxy) =================
const CONFIG = {
  SUPABASE_URL: window.location.origin + '/api',
  SUPABASE_ANON_KEY: 'SECURE_PROXY_MODE',
  ADMIN_PHONE: '252907941910',
  DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=600&q=80'
};

const supabaseClient = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

let allListings = [];
let currentCategory = 'الكل';
let currentStoreFilter = null;
let isAdmin = localStorage.getItem('isAdmin') === 'true';

// ================= قاموس اللغات الشامل (اللغة الافتراضية: الإنجليزية) =================
const translations = {
  en: {
    logoText: "iskaiibi.online",
    title: "iskaiibi.online | Classifieds & Direct Marketplace",
    search: "Search for phone, car, livestock, store, city...",
    btnAdd: "➕ Add Listing",
    catAll: "🏠 All", catElec: "📱 Electronics", catCars: "🚗 Cars", catLivestock: "🐑 Livestock", catRealEstate: "🏢 Real Estate", catServices: "🛠️ Services",
    sortNewest: "🕒 Newest First",
    sortPriceAsc: "💰 Price: Low to High",
    sortPriceDesc: "💎 Price: High to Low",
    adminBannerText: "🛡️ Admin Mode Active — You can delete, hide, or update any listing directly.",
    btnLogout: "Logout",
    modalAddTitle: "➕ Add New Listing",
    modalAddSub: "Enter item details clearly to attract buyers",
    lblImage: "📸 Item Image (Phone or Camera)",
    lblStoreName: "🏪 Store / Gallery Name *",
    storeNameHint: "Use the exact same store name in future ads to group them and number them automatically (#1, #2, #3...).",
    lblTitle: "🏷️ Listing Title *",
    phTitle: "Example: Clean Samsung A15 Phone",
    lblCategory: "📂 Category *",
    lblLocation: "📍 City / Region *",
    phLocation: "Example: Galkayo, Qaloocan...",
    lblPrice: "💰 Price *",
    lblCurrency: "💵 Currency",
    optUsd: "Dollar ($)",
    optSos: "Somali Shilling (SOS)",
    optEtb: "Ethiopian Birr (ETB)",
    lblNegotiable: "Price is Negotiable",
    lblPhone: "📞 Phone / WhatsApp *",
    lblDesc: "📝 Description & Details *",
    phDesc: "Mention item condition and specs...",
    lblPin: "🔑 Secret PIN (4 digits to edit/delete) *",
    submitBtn: "🚀 Publish Listing Now",
    submittingBtn: "⏳ Uploading & Publishing...",
    whatsapp: "💬 WhatsApp",
    callBtn: "📞 Call",
    details: "Details",
    soldBadge: "Sold",
    hiddenBadge: "Hidden",
    negotiable: "Negotiable",
    markSold: "Mark as Sold",
    markAvailable: "Mark Available",
    hideListing: "👁️‍🗨️ Hide",
    showListing: "👁️ Show",
    delete: "🗑️ Delete",
    commentsTitle: "💬 Comments & Discussions",
    commentPlaceholder: "Write a comment or question...",
    sendComment: "Send",
    noComments: "No comments yet. Be the first to comment!",
    visitorLabel: "👤 Visitor",
    viewingStoreLabel: "🏪 Viewing Storefront:",
    btnShareStore: "🔗 Share Store",
    btnBackAll: "✕ Show All Ads",
    storeModalTitle: "🏪 Storefront Details",
    storeTotalAds: "Total Active Listings:",
    footerTitle: "Souqna Ads",
    footerDesc: "A fast and direct platform for buying, selling, and secure communication.",
    footerAdminSupport: "📞 Admin Support:",
    footerWaBtn: "Contact Admin via WhatsApp",
    newAdToast: "🔔 New listing posted: ",
    dir: "ltr"
  },
  ar: {
    logoText: "سوقنا",
    title: "سوقنا | منصة الإعلانات والبيع المباشر",
    search: "ابحث عن هاتف، سيارة، مواشي، متجر، مدينة...",
    btnAdd: "➕ أضف إعلان",
    catAll: "🏠 الكل", catElec: "📱 إلكترونيات", catCars: "🚗 سيارات", catLivestock: "🐑 مواشي", catRealEstate: "🏢 عقارات", catServices: "🛠️ خدمات",
    sortNewest: "🕒 الأحدث أولاً",
    sortPriceAsc: "💰 السعر: من الأقل للأعلى",
    sortPriceDesc: "💎 السعر: من الأعلى للأقل",
    adminBannerText: "🛡️ وضع الإدارة مفعّل — يمكنك حذف أي إعلان أو تغيير حالته أو إخفاؤه مباشرة.",
    btnLogout: "خروج",
    modalAddTitle: "➕ نشر إعلان جديد",
    modalAddSub: "أدخل تفاصيل السلعة بوضوح لجذب المشترين",
    lblImage: "📸 صورة السلعة (من الهاتف أو الكاميرا)",
    lblStoreName: "🏪 اسم المتجر أو المعرض الخاص بك *",
    storeNameHint: "اكتب نفس اسم متجرك بدقة في كل إعلاناتك القادمة ليتم تجميعها وترقيمها تلقائياً (#1، #2، #3...).",
    lblTitle: "🏷️ عنوان الإعلان *",
    phTitle: "مثال: هاتف سامسونج A15 نظيف",
    lblCategory: "📂 التصنيف *",
    lblLocation: "📍 المدينة / المنطقة (اكتب مدينتك) *",
    phLocation: "مثال: جالكعيو، قلوقان...",
    lblPrice: "💰 السعر *",
    lblCurrency: "💵 العملة",
    optUsd: "دولار ($)",
    optSos: "شلن صومالي (SOS)",
    optEtb: "بر إثيوبي (ETB)",
    lblNegotiable: "السعر قابل للتفاوض",
    lblPhone: "📞 رقم الهاتف / واتساب للتواصل *",
    lblDesc: "📝 الوصف والتفاصيل *",
    phDesc: "اذكر حالة السلعة والمواصفات...",
    lblPin: "🔑 رمز سري للإعلان (4 أرقام للحذف أو التعديل) *",
    submitBtn: "🚀 نشر الإعلان الآن",
    submittingBtn: "⏳ جاري رفع الصورة والنشر...",
    whatsapp: "💬 واتساب",
    callBtn: "📞 اتصال",
    details: "التفاصيل",
    soldBadge: "تم البيع",
    hiddenBadge: "مخفي",
    negotiable: "قابل للتفاوض",
    markSold: "وسم كـ تم البيع",
    markAvailable: "إعادة كمتاح",
    hideListing: "👁️‍🗨️ إخفاء",
    showListing: "👁️ إظهار",
    delete: "🗑️ حذف",
    commentsTitle: "💬 التعليقات والمناقشات",
    commentPlaceholder: "اكتب تعليقاً أو استفساراً...",
    sendComment: "إرسال",
    noComments: "لا توجد تعليقات بعد. كن أول من يعلق!",
    visitorLabel: "👤 زائر",
    viewingStoreLabel: "🏪 استعراض معرض المتجر:",
    btnShareStore: "🔗 مشاركة المعرض",
    btnBackAll: "✕ إظهار كل الإعلانات",
    storeModalTitle: "🏪 تفاصيل المعرض",
    storeTotalAds: "إجمالي إعلانات المتجر:",
    footerTitle: "سوقنا للإعلانات",
    footerDesc: "منصة سريعة ومباشرة للبيع والشراء والتواصل الآمن.",
    footerAdminSupport: "📞 دعم وتواصل الإدارة:",
    footerWaBtn: "تواصل مع الإدارة عبر واتساب",
    newAdToast: "🔔 تم نشر إعلان جديد: ",
    dir: "rtl"
  },
  so: {
    logoText: "Suuqayada",
    title: "Suuqayada | Barta Xayeysiiska iyo Iibka Tooska ah",
    search: "Raadi taleefon, gaari, xoolo, dukaan, magaalo...",
    btnAdd: "➕ Ku dar Xayeysiis",
    catAll: "🏠 Dhammaan", catElec: "📱 Aaladaha", catCars: "🚗 Baabuurta", catLivestock: "🐑 Xoolaha", catRealEstate: "🏢 Guryaha", catServices: "🛠️ Adeegyada",
    sortNewest: "🕒 Kuwa u dambeeyay",
    sortPriceAsc: "💰 Qiimaha: Kan u yar",
    sortPriceDesc: "💎 Qiimaha: Kan u badan",
    adminBannerText: "🛡️ Habka Maamulka wuu shaqaynayaa — Waad tirtiri kartaa ama qarin kartaa xayeysiis kasta.",
    btnLogout: "Ka bax",
    modalAddTitle: "➕ Ku dar Xayeysiis Cusub",
    modalAddSub: "Geli faahfaahinta badeecada si cad",
    lblImage: "📸 Sawirka Badeecada",
    lblStoreName: "🏪 Magaca Dukaanka ama Xarunta *",
    storeNameHint: "Isticmaal magaca dukaankaaga si sax ah xayeysiisyadaada soo socda si loo tiriyo (#1, #2, #3...).",
    lblTitle: "🏷️ Ciwaanka Xayeysiiska *",
    phTitle: "Tusaale: Taleefon Samsung A15 nadiif ah",
    lblCategory: "📂 Qeybta *",
    lblLocation: "📍 Magaalada / Degmada *",
    phLocation: "Tusaale: Gaalkacyo, Qaloocan...",
    lblPrice: "💰 Qiimaha *",
    lblCurrency: "💵 Lacagta",
    optUsd: "Doolar ($)",
    optSos: "Shilin Soomaali (SOS)",
    optEtb: "Birr Itoobiya (ETB)",
    lblNegotiable: "Qiimaha waa la gorgortami karaa",
    lblPhone: "📞 Lambarka WhatsApp-ka *",
    lblDesc: "📝 Sifooyinka iyo Faahfaahinta *",
    phDesc: "Sheeg xaaladda badeecada...",
    lblPin: "🔑 Lambarka Sirta ah (4 lambar) *",
    submitBtn: "🚀 Daabac Xayeysiiska Hadda",
    submittingBtn: "⏳ Waa la daabacayaa...",
    whatsapp: "💬 WhatsApp",
    callBtn: "📞 Wac",
    details: "Faahfaahin",
    soldBadge: "La Iibiyey",
    hiddenBadge: "Qarsan",
    negotiable: "Gorgortan leh",
    markSold: "Calaamadi La Iibiyey",
    markAvailable: "Dib u soo celi",
    hideListing: "👁️‍🗨️ Qari",
    showListing: "👁️ Muuji",
    delete: "🗑️ Tirtir",
    commentsTitle: "💬 Faallooyinka iyo Wadahadalka",
    commentPlaceholder: "Qor faallo ama su'aal...",
    sendComment: "Dir",
    noComments: "Weli faallo lama qorin. Noqo qofka ugu horreeya!",
    visitorLabel: "👤 Booqde",
    viewingStoreLabel: "🏪 Dukaanka la eegayo:",
    btnShareStore: "🔗 Wadaag Dukaanka",
    btnBackAll: "✕ Tus Dhammaan",
    storeModalTitle: "🏪 Faahfaahinta Dukaanka",
    storeTotalAds: "Tirada Xayeysiisyada Dukaanka:",
    footerTitle: "Suuqayada Xayeysiiska",
    footerDesc: "Madal degdeg ah oo toos ah oo loogu talagalay iibka iyo xiriirka amaanka.",
    footerAdminSupport: "📞 Taageerada Maamulka:",
    footerWaBtn: "Kala xiriir Maamulka WhatsApp",
    newAdToast: "🔔 Xayeysiis cusub ayaa la soo geliyey: ",
    dir: "rtl"
  }
};

function changeLanguage(lang) {
  localStorage.setItem('site_lang', lang);
  const t = translations[lang] || translations.en;
  const root = document.getElementById('htmlRoot') || document.documentElement;
  
  if (root) {
    root.setAttribute('dir', t.dir);
    root.setAttribute('lang', lang);
  }

  document.title = t.title;

  const setTxt = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const setPh = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.placeholder = text;
  };

  setTxt('logoText', t.logoText);
  setPh('searchInput', t.search);
  setTxt('btnAddListing', t.btnAdd);

  setTxt('catAll', t.catAll);
  setTxt('catElec', t.catElec);
  setTxt('catCars', t.catCars);
  setTxt('catLivestock', t.catLivestock);
  setTxt('catRealEstate', t.catRealEstate);
  setTxt('catServices', t.catServices);

  setTxt('sortNewest', t.sortNewest);
  setTxt('sortPriceAsc', t.sortPriceAsc);
  setTxt('sortPriceDesc', t.sortPriceDesc);

  setTxt('adminBannerText', t.adminBannerText);
  setTxt('btnLogout', t.btnLogout);
  
  setTxt('modalAddTitle', t.modalAddTitle);
  setTxt('modalAddSub', t.modalAddSub);
  setTxt('lblImage', t.lblImage);
  setTxt('lblStoreName', t.lblStoreName);
  setPh('storeName', "Example: Galkayo Tech Store, Al-Barakah...");
  setTxt('storeNameHint', t.storeNameHint);
  setTxt('lblTitle', t.lblTitle);
  setPh('title', t.phTitle);
  setTxt('lblCategory', t.lblCategory);
  setTxt('optElec', t.catElec);
  setTxt('optCars', t.catCars);
  setTxt('optLivestock', t.catLivestock);
  setTxt('optRealEstate', t.catRealEstate);
  setTxt('optServices', t.catServices);
  setTxt('lblLocation', t.lblLocation);
  setPh('location', t.phLocation);
  setTxt('lblPrice', t.lblPrice);
  setTxt('lblCurrency', t.lblCurrency);
  setTxt('optUsd', t.optUsd);
  setTxt('optSos', t.optSos);
  setTxt('optEtb', t.optEtb);
  setTxt('lblNegotiable', t.lblNegotiable);
  setTxt('lblPhone', t.lblPhone);
  setTxt('lblDesc', t.lblDesc);
  setPh('description', t.phDesc);
  setTxt('lblPin', t.lblPin);
  
  const submitBtn = document.getElementById('submitBtn');
  if (submitBtn && !submitBtn.disabled) submitBtn.textContent = t.submitBtn;

  setTxt('footerTitle', t.footerTitle);
  setTxt('footerDesc', t.footerDesc);
  setTxt('footerAdminSupport', t.footerAdminSupport);
  setTxt('adminWhatsAppLink', t.footerWaBtn);
  setTxt('viewingStoreLabel', t.viewingStoreLabel);
  setTxt('btnShareStore', t.btnShareStore);
  setTxt('btnBackAll', t.btnBackAll);

  renderListings();
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  setupAdminUI();
  fetchListings();
  setupFilters();
  setupImagePreview();
  setupRealtimeNotifications();

  let savedLang = localStorage.getItem('site_lang');
  if (!savedLang || (savedLang !== 'en' && savedLang !== 'ar' && savedLang !== 'so')) {
    savedLang = 'en';
    localStorage.setItem('site_lang', 'en');
  }

  const langSelect = document.getElementById('langSelect');
  if (langSelect) langSelect.value = savedLang;
  changeLanguage(savedLang);

  const waAdmin = document.getElementById('adminWhatsAppLink');
  if (waAdmin) waAdmin.href = `https://wa.me/${CONFIG.ADMIN_PHONE}?text=${encodeURIComponent('Hello Souqna Admin, I have an inquiry:')}`;
});

function initTheme() {
  if (localStorage.getItem('theme') === 'dark') document.body.classList.add('dark');
  const btn = document.getElementById('themeToggle');
  if (btn) {
    btn.addEventListener('click', () => {
      document.body.classList.toggle('dark');
      localStorage.setItem('theme', document.body.classList.contains('dark') ? 'dark' : 'light');
    });
  }
}

function setupAdminUI() {
  const adminBtn = document.getElementById('adminToggleBtn');
  const banner = document.getElementById('adminBanner');
  if (isAdmin && banner) {
    banner.classList.remove('hidden');
    banner.style.display = 'flex';
  }

  if (adminBtn) {
    adminBtn.addEventListener('click', async () => {
      if (isAdmin) return alert('Admin mode is already active!');
      const pass = prompt('Enter Admin Password:');
      if (!pass) return;

      try {
        const res = await fetch('/api/verify-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: pass })
        });
        const result = await res.json();

        if (result.valid) {
          isAdmin = true;
          localStorage.setItem('isAdmin', 'true');
          if (banner) {
            banner.classList.remove('hidden');
            banner.style.display = 'flex';
          }
          renderListings();
        } else {
          alert('Incorrect password!');
        }
      } catch (err) {
        alert('Verification error: ' + err.message);
      }
    });
  }
}

function logoutAdmin() {
  isAdmin = false;
  localStorage.removeItem('isAdmin');
  const banner = document.getElementById('adminBanner');
  if (banner) {
    banner.classList.add('hidden');
    banner.style.display = 'none';
  }
  renderListings();
}

async function fetchListings() {
  const { data, error } = await supabaseClient
    .from('listings')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    document.getElementById('listingsGrid').innerHTML = '<p style="text-align:center; padding:20px;">Error loading data.</p>';
    return;
  }

  allListings = data || [];
  renderListings();
}

function renderListings() {
  const grid = document.getElementById('listingsGrid');
  if (!grid) return;

  const search = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const sort = document.getElementById('sortFilter')?.value || 'newest';
  const currentLang = localStorage.getItem('site_lang') || 'en';
  const t = translations[currentLang] || translations.en;

  let filtered = allListings.filter(item => {
    if (!isAdmin && item.is_hidden) return false;

    if (currentStoreFilter && (item.store_name || '').trim().toLowerCase() !== currentStoreFilter.trim().toLowerCase()) {
      return false;
    }

    const matchCat = currentCategory === 'الكل' || item.category === currentCategory;
    const matchSearch = (item.title || '').toLowerCase().includes(search) || 
                        (item.description || '').toLowerCase().includes(search) || 
                        (item.location || '').toLowerCase().includes(search) ||
                        (item.store_name || '').toLowerCase().includes(search);
    return matchCat && matchSearch;
  });

  if (sort === 'price_asc') filtered.sort((a, b) => (a.price || 0) - (b.price || 0));
  if (sort === 'price_desc') filtered.sort((a, b) => (b.price || 0) - (a.price || 0));

  if (filtered.length === 0) {
    grid.innerHTML = '<p style="grid-column:1/-1; text-align:center; padding:40px;">No matching listings found.</p>';
    return;
  }

  grid.innerHTML = filtered.map(item => {
    const img = item.image_url || CONFIG.DEFAULT_IMG;
    const phone = item.phone || CONFIG.ADMIN_PHONE;
    const currSymbol = item.currency === 'SOS' ? 'SOS' : item.currency === 'ETB' ? 'ETB' : '$';
    const storeName = item.store_name || 'General Store';
    const itemNo = item.store_item_no || 1;
    const waText = encodeURIComponent(`Hello, I saw your listing on Souqna [Store: ${storeName} - #${itemNo}]: "${item.title}" priced at ${item.price} ${currSymbol}`);

    return `
      <div class="card" style="${item.is_hidden ? 'opacity: 0.65; border: 2px dashed #e74c3c;' : ''}">
        <div class="card-img-wrap" onclick="openDetails('${item.id}')" style="cursor:pointer;">
          <img src="${img}" alt="${escapeHtml(item.title)}" loading="lazy" />
          <span class="badge-cat">${escapeHtml(item.category || 'General')}</span>
          ${item.is_sold ? `<div class="badge-sold">${t.soldBadge}</div>` : ''}
          ${item.is_hidden ? `<div class="badge-sold" style="background:#e74c3c; left:10px; right:auto;">${t.hiddenBadge}</div>` : ''}
        </div>
        <div class="card-body">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <span class="store-badge" onclick="openStorefront('${escapeHtml(storeName)}')" title="View Store">
              🏪 ${escapeHtml(storeName)}
            </span>
            <span style="font-size:0.75rem; font-weight:700; color:var(--text-muted); background:var(--bg); padding:2px 6px; border-radius:6px; border:1px solid var(--border);">
              #${itemNo}
            </span>
          </div>

          <div class="price-row">
            <span class="price">${item.price || 0} ${currSymbol}</span>
            ${item.is_negotiable ? `<span class="negotiable">${t.negotiable}</span>` : ''}
          </div>
          <h3 class="card-title" onclick="openDetails('${item.id}')" style="cursor:pointer;">${escapeHtml(item.title)}</h3>
          <div class="card-meta">
            <span>📍 ${escapeHtml(item.location || 'Not specified')}</span>
            <span>🕒 ${new Date(item.created_at).toLocaleDateString()}</span>
          </div>
          <div class="card-actions">
            <a href="https://wa.me/${phone}?text=${waText}" target="_blank" class="btn-whatsapp">${t.whatsapp}</a>
            <button onclick="openDetails('${item.id}')" class="btn-secondary">${t.details}</button>
          </div>
          ${isAdmin ? `
            <div class="admin-controls" style="display:flex; gap:4px; margin-top:8px; flex-wrap:wrap;">
              <button onclick="toggleSold('${item.id}', ${!item.is_sold})" class="btn-warn" style="flex:1; font-size:0.8rem;">${item.is_sold ? t.markAvailable : t.markSold}</button>
              <button onclick="toggleHidden('${item.id}', ${!item.is_hidden})" class="btn-secondary" style="flex:1; background:#f39c12; color:#fff; font-size:0.8rem; border:none;">${item.is_hidden ? t.showListing : t.hideListing}</button>
              <button onclick="deleteListing('${item.id}')" class="btn-danger" style="flex:1; font-size:0.8rem;">${t.delete}</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function setupFilters() {
  const searchInput = document.getElementById('searchInput');
  const sortFilter = document.getElementById('sortFilter');
  if (searchInput) searchInput.addEventListener('input', renderListings);
  if (sortFilter) sortFilter.addEventListener('change', renderListings);

  document.querySelectorAll('#categoryPills .pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#categoryPills .pill').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      currentCategory = btn.dataset.cat;
      renderListings();
    });
  });
}

function openAddModal() {
  const modal = document.getElementById('addModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }
}

function closeAddModal() {
  const modal = document.getElementById('addModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}

async function handlePublishSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('submitBtn');
  if (!btn || btn.disabled) return;

  const currentLang = localStorage.getItem('site_lang') || 'en';
  const t = translations[currentLang] || translations.en;

  btn.disabled = true;
  btn.textContent = t.submittingBtn;

  try {
    let imageUrl = null;
    const fileInput = document.getElementById('imageFile');
    const file = fileInput ? fileInput.files[0] : null;

    if (file) {
      const fileName = `${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
      const { error: uploadError } = await supabaseClient.storage
        .from('listing-images')
        .upload(fileName, file);

      if (!uploadError) {
        const { data: urlData } = supabaseClient.storage
          .from('listing-images')
          .getPublicUrl(fileName);
        imageUrl = urlData.publicUrl;
      }
    }

    const storeNameInput = (document.getElementById('storeName').value || 'General Store').trim();
    const storeExistingItems = allListings.filter(x => (x.store_name || '').trim().toLowerCase() === storeNameInput.toLowerCase());
    const nextItemNo = storeExistingItems.length + 1;

    const newListing = {
      title: document.getElementById('title').value,
      category: document.getElementById('category').value,
      location: document.getElementById('location').value,
      price: parseFloat(document.getElementById('price').value),
      currency: document.getElementById('currency').value,
      is_negotiable: document.getElementById('isNegotiable').checked,
      phone: document.getElementById('phone').value.replace(/\D/g, ''),
      description: document.getElementById('description').value,
      pin_code: document.getElementById('pinCode').value,
      image_url: imageUrl,
      store_name: storeNameInput,
      store_item_no: nextItemNo
    };

    const { error } = await supabaseClient.from('listings').insert([newListing]);

    if (error) {
      alert('Error publishing listing: ' + error.message);
    } else {
      alert(`✅ Listing published successfully in store "${storeNameInput}" as Item #${nextItemNo}! Keep your secret PIN (` + newListing.pin_code + ') to edit or delete later.');
      closeAddModal();
      document.getElementById('addListingForm').reset();
      const preview = document.getElementById('imagePreview');
      if (preview) preview.classList.add('hidden');
      fetchListings();
    }
  } catch (err) {
    alert('Unexpected error: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = t.submitBtn;
  }
}

function setupImagePreview() {
  const fileInput = document.getElementById('imageFile');
  const preview = document.getElementById('imagePreview');
  if (fileInput && preview) {
    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (file) {
        preview.innerHTML = `<img src="${URL.createObjectURL(file)}" style="width:100%; max-height:180px; object-fit:cover; border-radius:10px; margin-top:8px;" />`;
        preview.classList.remove('hidden');
      }
    });
  }
}

function openStorefront(storeName) {
  const storeItems = allListings.filter(x => (x.store_name || '').trim().toLowerCase() === storeName.trim().toLowerCase() && (isAdmin || !x.is_hidden));
  const currentLang = localStorage.getItem('site_lang') || 'en';
  const t = translations[currentLang] || translations.en;
  
  const sampleItem = storeItems[0] || {};
  const storePhone = sampleItem.phone || CONFIG.ADMIN_PHONE;
  const storeWaText = encodeURIComponent(`Hello, I am contacting you regarding your store "${storeName}" on Souqna.`);

  const storeModalBody = document.getElementById('storeModalBody');
  storeModalBody.innerHTML = `
    <div style="text-align: center; margin-bottom: 20px;">
      <span style="font-size: 2.2rem;">🏪</span>
      <h2 style="margin: 8px 0 4px 0; color: var(--primary);">${escapeHtml(storeName)}</h2>
      <p style="color: var(--text-muted); font-size: 0.9rem;">${t.storeTotalAds} <b>${storeItems.length}</b></p>
      
      <div style="display: flex; justify-content: center; gap: 10px; margin-top: 14px;">
        <a href="https://wa.me/${storePhone}?text=${storeWaText}" target="_blank" class="btn-whatsapp">💬 Contact Store WhatsApp</a>
        <button onclick="filterByStore('${escapeHtml(storeName)}')" class="btn-primary">🔍 Filter Home Feed</button>
      </div>
    </div>

    <hr style="border: 0; border-top: 1px solid var(--border); margin: 16px 0;" />

    <h3 style="font-size: 1.1rem; margin-bottom: 10px;">📦 Store Catalog & Items</h3>
    <div class="store-gallery-grid">
      ${storeItems.map(item => `
        <div class="store-item-card" onclick="closeStoreModal(); openDetails('${item.id}');">
          <div style="position:relative; height:120px;">
            <img src="${item.image_url || CONFIG.DEFAULT_IMG}" style="width:100%; height:100%; object-fit:cover;" />
            <span style="position:absolute; top:6px; left:6px; background:rgba(0,0,0,0.7); color:#fff; padding:2px 6px; border-radius:6px; font-size:0.75rem; font-weight:700;">#${item.store_item_no || 1}</span>
          </div>
          <div style="padding: 8px;">
            <div style="font-weight: 700; color: var(--primary); font-size: 0.9rem; margin-bottom: 4px;">${item.price} ${item.currency || '$'}</div>
            <div style="font-size: 0.8rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text);">${escapeHtml(item.title)}</div>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  const storeModal = document.getElementById('storeModal');
  if (storeModal) {
    storeModal.classList.remove('hidden');
    storeModal.style.display = 'flex';
  }
}

function closeStoreModal() {
  const modal = document.getElementById('storeModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}

function filterByStore(storeName) {
  currentStoreFilter = storeName;
  closeStoreModal();
  
  const banner = document.getElementById('activeStoreBanner');
  const titleEl = document.getElementById('activeStoreTitle');
  if (banner && titleEl) {
    titleEl.textContent = storeName;
    banner.classList.remove('hidden');
    banner.style.display = 'block';
  }
  renderListings();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function exitStoreFilter() {
  currentStoreFilter = null;
  const banner = document.getElementById('activeStoreBanner');
  if (banner) {
    banner.classList.add('hidden');
    banner.style.display = 'none';
  }
  renderListings();
}

function shareCurrentStore() {
  if (!currentStoreFilter) return;
  const text = encodeURIComponent(`Check out this store "${currentStoreFilter}" on Souqna Marketplace!`);
  window.open(`https://wa.me/?text=${text}`, '_blank');
}

async function openDetails(id) {
  const item = allListings.find(x => x.id === id);
  if (!item) return;

  const img = item.image_url || CONFIG.DEFAULT_IMG;
  const phone = item.phone || CONFIG.ADMIN_PHONE;
  const currSymbol = item.currency === 'SOS' ? 'SOS' : item.currency === 'ETB' ? 'ETB' : '$';
  const storeName = item.store_name || 'General Store';
  const itemNo = item.store_item_no || 1;
  const waText = encodeURIComponent(`Hello, I'm inquiring about [Store: ${storeName} - #${itemNo}]: "${item.title}"`);
  const currentLang = localStorage.getItem('site_lang') || 'en';
  const t = translations[currentLang] || translations.en;

  const modalBody = document.getElementById('modalBody');
  modalBody.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <span class="store-badge" onclick="closeModal(); openStorefront('${escapeHtml(storeName)}')">🏪 ${escapeHtml(storeName)}</span>
      <span style="font-size:0.8rem; font-weight:700; color:var(--text-muted); background:var(--bg); padding:2px 8px; border-radius:6px; border:1px solid var(--border);">Item #${itemNo}</span>
    </div>

    <img src="${img}" style="width:100%; max-height:260px; object-fit:cover; border-radius:12px; margin-bottom:14px;" />
    
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <span class="price" style="font-size:1.5rem;">${item.price} ${currSymbol}</span>
      <span class="pill active">${escapeHtml(item.category || 'General')}</span>
    </div>
    
    <h2 style="margin-bottom:8px;">${escapeHtml(item.title)}</h2>
    <p style="color:var(--text-muted); margin-bottom:12px;">📍 ${escapeHtml(item.location || 'Not specified')} | 🕒 ${new Date(item.created_at).toLocaleDateString()}</p>
    <p style="background:var(--bg); padding:12px; border-radius:10px; margin-bottom:16px; white-space:pre-line;">${escapeHtml(item.description || 'No description')}</p>
    
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:16px;">
      <a href="tel:${phone}" class="btn-call">${t.callBtn} (${phone})</a>
      <a href="https://wa.me/${phone}?text=${waText}" target="_blank" class="btn-whatsapp">${t.whatsapp}</a>
    </div>

    <div style="border-top:1px solid var(--border); padding-top:16px; margin-top:16px;">
      <h3 style="margin-bottom:12px; font-size:1.1rem;">${t.commentsTitle}</h3>
      
      <div id="commentsContainer" style="max-height:180px; overflow-y:auto; margin-bottom:12px; display:flex; flex-direction:column; gap:8px;">
        <p style="text-align:center; color:var(--text-muted); font-size:0.9rem;">...</p>
      </div>

      <form id="commentForm" onsubmit="postComment(event, '${item.id}')" style="display:flex; gap:8px;">
        <input type="text" id="commentInput" placeholder="${t.commentPlaceholder}" required style="flex:1; padding:10px; border-radius:8px; border:1px solid var(--border); background:var(--bg); color:var(--text); font-size:0.9rem;" />
        <button type="submit" class="btn-primary" style="padding:10px 14px; font-size:0.9rem;">${t.sendComment}</button>
      </form>
    </div>

    <div style="border-top:1px solid var(--border); padding-top:12px; margin-top:16px; display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
      <button onclick="ownerAction('${item.id}', 'sold')" class="btn-secondary">✅ ${t.soldBadge} (PIN)</button>
      <button onclick="ownerAction('${item.id}', 'delete')" class="btn-danger">${t.delete} (PIN)</button>
    </div>
  `;

  const detailModal = document.getElementById('detailModal');
  detailModal.classList.remove('hidden');
  detailModal.style.display = 'flex';

  loadComments(item.id);
}

async function loadComments(listingId) {
  const container = document.getElementById('commentsContainer');
  if (!container) return;

  const currentLang = localStorage.getItem('site_lang') || 'en';
  const t = translations[currentLang] || translations.en;

  const { data, error } = await supabaseClient
    .from('comments')
    .select('*')
    .eq('listing_id', listingId)
    .order('created_at', { ascending: true });

  if (error || !data || data.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:var(--text-muted); font-size:0.85rem;">${t.noComments}</p>`;
    return;
  }

  container.innerHTML = data.map(c => `
    <div style="background:var(--bg); padding:8px 12px; border-radius:8px; border:1px solid var(--border); font-size:0.9rem;">
      <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.75rem; color:var(--text-muted);">
        <span>${t.visitorLabel}</span>
        <span>${new Date(c.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
      </div>
      <div>${escapeHtml(c.comment_text)}</div>
    </div>
  `).join('');
}

async function postComment(e, listingId) {
  e.preventDefault();
  const input = document.getElementById('commentInput');
  const text = input.value.trim();
  if (!text) return;

  const { error } = await supabaseClient.from('comments').insert([
    { listing_id: listingId, comment_text: text }
  ]);

  if (error) {
    alert('Error posting comment: ' + error.message);
  } else {
    input.value = '';
    loadComments(listingId);
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

function closeModal() {
  const modal = document.getElementById('detailModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}

async function ownerAction(id, action) {
  const item = allListings.find(x => x.id === id);
  const enteredPin = prompt('Enter the Secret PIN for this listing or Admin Password:');
  if (!enteredPin) return;

  const res = await fetch('/api/verify-admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: enteredPin })
  });
  const adminRes = await res.json();

  if (enteredPin === item.pin_code || adminRes.valid) {
    if (action === 'sold') await toggleSold(id, !item.is_sold);
    if (action === 'delete') await deleteListing(id);
    closeModal();
  } else {
    alert('❌ Incorrect PIN!');
  }
}

async function toggleSold(id, newState) {
  await supabaseClient.from('listings').update({ is_sold: newState }).eq('id', id);
  fetchListings();
}

async function toggleHidden(id, newState) {
  const { error } = await supabaseClient.from('listings').update({ is_hidden: newState }).eq('id', id);
  if (error) {
    alert('Make sure is_hidden column exists in Supabase: ' + error.message);
  } else {
    fetchListings();
  }
}

async function deleteListing(id) {
  if (!confirm('Are you sure you want to delete this listing?')) return;
  await supabaseClient.from('listings').delete().eq('id', id);
  fetchListings();
}

function setupRealtimeNotifications() {
  try {
    supabaseClient
      .channel('realtime-listings')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'listings' }, payload => {
        const newListing = payload.new;
        const currentLang = localStorage.getItem('site_lang') || 'en';
        const t = translations[currentLang] || translations.en;

        showToast(`${t.newAdToast}${newListing.title}`);
        if (!allListings.some(x => x.id === newListing.id)) {
          allListings.unshift(newListing);
          renderListings();
        }
      })
      .subscribe();

    supabaseClient
      .channel('realtime-comments')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, payload => {
        const newComment = payload.new;
        const container = document.getElementById('commentsContainer');
        if (container) {
          loadComments(newComment.listing_id);
        }
      })
      .subscribe();
  } catch (err) {
    console.warn('Realtime notifications not active:', err);
  }
}

function showToast(message) {
  const existingToast = document.getElementById('liveToast');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.id = 'liveToast';
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    background: #27ae60;
    color: #fff;
    padding: 12px 20px;
    border-radius: 12px;
    box-shadow: 0 6px 20px rgba(0,0,0,0.2);
    z-index: 10000;
    font-weight: 600;
    font-size: 0.95rem;
  `;
  
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.5s ease';
    setTimeout(() => toast.remove(), 500);
  }, 4000);
}
