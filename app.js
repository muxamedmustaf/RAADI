// ================= إعدادات المنصة =================
const CONFIG = {
  SUPABASE_URL: 'https://lkrvrvxegtogewhxjlzv.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_uIE_onET4cxGVd8f2TZIOA_7trbzdf4',
  ADMIN_PHONE: '252907941910',
  ADMIN_PASSWORD: 'admin2026',
  DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=600&q=80'
};

const supabaseClient = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

let allListings = [];
let currentCategory = 'الكل';
let isAdmin = localStorage.getItem('isAdmin') === 'true';

// ================= قاموس اللغات الشامل (يشمل الأزرار والبطاقات) =================
const translations = {
  ar: {
    title: "سوقنا | منصة الإعلانات والبيع المباشر",
    search: "ابحث عن هاتف، سيارة، مواشي، مدينة...",
    btnAdd: "➕ أضف إعلان",
    catAll: "🏠 الكل", catElec: "📱 إلكترونيات", catCars: "🚗 سيارات", catLivestock: "🐑 مواشي", catRealEstate: "🏢 عقارات", catServices: "🛠️ خدمات",
    whatsapp: "💬 واتساب",
    details: "التفاصيل",
    soldBadge: "تم البيع",
    negotiable: "قابل للتفاوض",
    markSold: "وسم كـ تم البيع",
    markAvailable: "إعادة كمتاح",
    delete: "🗑️ حذف",
    footerTitle: "سوقنا للإعلانات",
    footerDesc: "منصة سريعة ومباشرة للبيع والشراء والتواصل الآمن.",
    footerAdminSupport: "📞 دعم وتواصل الإدارة:",
    dir: "rtl"
  },
  so: {
    title: "Suuqayada | Barta Xayeysiiska iyo Iibka Tooska ah",
    search: "Raadi taleefon, gaari, xoolo, magaalo...",
    btnAdd: "➕ Ku dar Xayeysiis",
    catAll: "🏠 Dhammaan", catElec: "📱 Aaladaha", catCars: "🚗 Baabuurta", catLivestock: "🐑 Xoolaha", catRealEstate: "🏢 Guryaha", catServices: "🛠️ Adeegyada",
    whatsapp: "💬 WhatsApp",
    details: "Faahfaahin",
    soldBadge: "Iibiyey",
    negotiable: "Waa la kala soocon karaa",
    markSold: "Calaamadi in la iibiyey",
    markAvailable: "Dib u geli",
    delete: "🗑️ Tirtir",
    footerTitle: "Suuqayada Xayeysiiska",
    footerDesc: "Madal degdeg ah oo toos ah oo loogu talagalay iibka iyo xiriirka amaanka.",
    footerAdminSupport: "📞 Taageerada Maamulka:",
    dir: "rtl"
  },
  en: {
    title: "Souqna | Classifieds & Direct Marketplace",
    search: "Search for phone, car, livestock, city...",
    btnAdd: "➕ Add Listing",
    catAll: "🏠 All", catElec: "📱 Electronics", catCars: "🚗 Cars", catLivestock: "🐑 Livestock", catRealEstate: "🏢 Real Estate", catServices: "🛠️ Services",
    whatsapp: "💬 WhatsApp",
    details: "Details",
    soldBadge: "Sold",
    negotiable: "Negotiable",
    markSold: "Mark as Sold",
    markAvailable: "Mark Available",
    delete: "🗑️ Delete",
    footerTitle: "Souqna Ads",
    footerDesc: "A fast and direct platform for buying, selling, and secure communication.",
    footerAdminSupport: "📞 Admin Support:",
    dir: "ltr"
  }
};

function changeLanguage(lang) {
  localStorage.setItem('site_lang', lang);
  const t = translations[lang] || translations.ar;
  const root = document.getElementById('htmlRoot') || document.documentElement;
  
  if (root) {
    root.setAttribute('dir', t.dir);
    root.setAttribute('lang', lang);
  }

  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.placeholder = t.search;

  const btnAdd = document.querySelector('button[onclick="openAddModal()"]');
  if (btnAdd) btnAdd.innerHTML = t.btnAdd;

  const pills = document.querySelectorAll('#categoryPills .pill');
  if (pills.length >= 6) {
    pills[0].textContent = t.catAll;
    pills[1].textContent = t.catElec;
    pills[2].textContent = t.catCars;
    pills[3].textContent = t.catLivestock;
    pills[4].textContent = t.catRealEstate;
    pills[5].textContent = t.catServices;
  }

  const footerTitle = document.querySelector('.footer h3');
  if (footerTitle) footerTitle.textContent = t.footerTitle;

  const footerDesc = document.querySelector('.footer p');
  if (footerDesc) footerDesc.textContent = t.footerDesc;

  const footerSupport = document.querySelector('.admin-contact span');
  if (footerSupport) footerSupport.textContent = t.footerAdminSupport;

  // إعادة رسم الإعلانات لتتحدث لغتها فوراً
  renderListings();
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  setupAdminUI();
  fetchListings();
  setupFilters();
  setupAddForm();

  const savedLang = localStorage.getItem('site_lang') || 'ar';
  const langSelect = document.getElementById('langSelect');
  if (langSelect) langSelect.value = savedLang;
  changeLanguage(savedLang);

  const waAdmin = document.getElementById('adminWhatsAppLink');
  if (waAdmin) waAdmin.href = `https://wa.me/${CONFIG.ADMIN_PHONE}?text=${encodeURIComponent('مرحباً إدارة سوقنا، لدي استفسار:')}`;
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
  if (isAdmin && banner) banner.classList.remove('hidden');

  if (adminBtn) {
    adminBtn.addEventListener('click', () => {
      if (isAdmin) return alert('وضع الإدارة مفعّل بالفعل!');
      const pass = prompt('أدخل كلمة مرور الإدارة:');
      if (pass === CONFIG.ADMIN_PASSWORD) {
        isAdmin = true;
        localStorage.setItem('isAdmin', 'true');
        if (banner) banner.classList.remove('hidden');
        renderListings();
      } else if (pass !== null) {
        alert('كلمة المرور غير صحيحة!');
      }
    });
  }
}

function logoutAdmin() {
  isAdmin = false;
  localStorage.removeItem('isAdmin');
  document.getElementById('adminBanner').classList.add('hidden');
  renderListings();
}

async function fetchListings() {
  const { data, error } = await supabaseClient
    .from('listings')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    document.getElementById('listingsGrid').innerHTML = '<p>حدث خطأ في تحميل البيانات.</p>';
    return;
  }

  allListings = data || [];
  renderListings();
}

function renderListings() {
  const grid = document.getElementById('listingsGrid');
  const search = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const sort = document.getElementById('sortFilter')?.value || 'newest';
  const currentLang = localStorage.getItem('site_lang') || 'ar';
  const t = translations[currentLang] || translations.ar;

  let filtered = allListings.filter(item => {
    const matchCat = currentCategory === 'الكل' || item.category === currentCategory;
    const matchSearch = (item.title || '').toLowerCase().includes(search) || (item.description || '').toLowerCase().includes(search) || (item.location || '').toLowerCase().includes(search);
    return matchCat && matchSearch;
  });

  if (sort === 'price_asc') filtered.sort((a, b) => (a.price || 0) - (b.price || 0));
  if (sort === 'price_desc') filtered.sort((a, b) => (b.price || 0) - (a.price || 0));

  if (filtered.length === 0) {
    grid.innerHTML = '<p style="grid-column:1/-1; text-align:center; padding:40px;">لا توجد إعلانات مطابقة لبحثك حالياً.</p>';
    return;
  }

  grid.innerHTML = filtered.map(item => {
    const img = item.image_url || CONFIG.DEFAULT_IMG;
    const phone = item.phone || CONFIG.ADMIN_PHONE;
    const currSymbol = item.currency === 'SOS' ? 'SOS' : item.currency === 'ETB' ? 'ETB' : '$';
    const waText = encodeURIComponent(`مرحباً، رأيت إعلانك في سوقنا: "${item.title}" بسعر ${item.price} ${currSymbol}`);

    return `
      <div class="card">
        <div class="card-img-wrap" onclick="openDetails('${item.id}')" style="cursor:pointer;">
          <img src="${img}" alt="${item.title}" loading="lazy" />
          <span class="badge-cat">${item.category || 'عام'}</span>
          ${item.is_sold ? `<div class="badge-sold">${t.soldBadge}</div>` : ''}
        </div>
        <div class="card-body">
          <div class="price-row">
            <span class="price">${item.price || 0} ${currSymbol}</span>
            ${item.is_negotiable ? `<span class="negotiable">${t.negotiable}</span>` : ''}
          </div>
          <h3 class="card-title" onclick="openDetails('${item.id}')" style="cursor:pointer;">${item.title}</h3>
          <div class="card-meta">
            <span>📍 ${item.location || 'غير محدد'}</span>
            <span>🕒 ${new Date(item.created_at).toLocaleDateString('ar-EG')}</span>
          </div>
          <div class="card-actions">
            <a href="https://wa.me/${phone}?text=${waText}" target="_blank" class="btn-whatsapp">${t.whatsapp}</a>
            <button onclick="openDetails('${item.id}')" class="btn-secondary">${t.details}</button>
          </div>
          ${isAdmin ? `
            <div class="admin-controls">
              <button onclick="toggleSold('${item.id}', ${!item.is_sold})" class="btn-warn">${item.is_sold ? t.markAvailable : t.markSold}</button>
              <button onclick="deleteListing('${item.id}')" class="btn-danger">${t.delete}</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function setupFilters() {
  document.getElementById('searchInput').addEventListener('input', renderListings);
  document.getElementById('sortFilter').addEventListener('change', renderListings);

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
  document.getElementById('addModal').classList.remove('hidden');
}

function closeAddModal() {
  document.getElementById('addModal').classList.add('hidden');
}

function openDetails(id) {
  const item = allListings.find(x => x.id === id);
  if (!item) return;

  const img = item.image_url || CONFIG.DEFAULT_IMG;
  const phone = item.phone || CONFIG.ADMIN_PHONE;
  const currSymbol = item.currency === 'SOS' ? 'SOS' : item.currency === 'ETB' ? 'ETB' : '$';
  const waText = encodeURIComponent(`مرحباً، أستفسر عن: "${item.title}"`);
  const currentLang = localStorage.getItem('site_lang') || 'ar';
  const t = translations[currentLang] || translations.ar;

  document.getElementById('modalBody').innerHTML = `
    <img src="${img}" style="width:100%; max-height:260px; object-fit:cover; border-radius:12px; margin-bottom:14px;" />
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <span class="price" style="font-size:1.5rem;">${item.price} ${currSymbol}</span>
      <span class="pill active">${item.category || 'عام'}</span>
    </div>
    <h2 style="margin-bottom:8px;">${item.title}</h2>
    <p style="color:var(--text-muted); margin-bottom:12px;">📍 ${item.location || 'غير محدد'} | 🕒 ${new Date(item.created_at).toLocaleDateString('ar-EG')}</p>
    <p style="background:var(--bg); padding:12px; border-radius:10px; margin-bottom:16px; white-space:pre-line;">${item.description || 'لا يوجد وصف'}</p>
    
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:16px;">
      <a href="tel:${phone}" class="btn-call">📞 اتصال (${phone})</a>
      <a href="https://wa.me/${phone}?text=${waText}" target="_blank" class="btn-whatsapp">${t.whatsapp}</a>
    </div>

    <div style="border-top:1px solid var(--border); padding-top:12px; display:flex; gap:8px; justify-content:flex-end;">
      <button onclick="ownerAction('${item.id}', 'sold')" class="btn-secondary">✅ ${t.soldBadge} (PIN)</button>
      <button onclick="ownerAction('${item.id}', 'delete')" class="btn-danger">${t.delete} (PIN)</button>
    </div>
  `;

  document.getElementById('detailModal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('detailModal').classList.add('hidden');
}

function setupAddForm() {
  const fileInput = document.getElementById('imageFile');
  const preview = document.getElementById('imagePreview');

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file) {
      preview.innerHTML = `<img src="${URL.createObjectURL(file)}" style="width:100%; max-height:180px; object-fit:cover; border-radius:10px; margin-top:8px;" />`;
      preview.classList.remove('hidden');
    }
  });

  document.getElementById('addListingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('submitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ جاري رفع الصورة والنشر...';

    let imageUrl = null;
    const file = fileInput.files[0];

    if (file) {
      const fileName = `${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
      const { data: uploadData, error: uploadError } = await supabaseClient.storage
        .from('listing-images')
        .upload(fileName, file);

      if (!uploadError) {
        const { data: urlData } = supabaseClient.storage
          .from('listing-images')
          .getPublicUrl(fileName);
        imageUrl = urlData.publicUrl;
      }
    }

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
      image_url: imageUrl
    };

    const { error } = await supabaseClient.from('listings').insert([newListing]);

    if (error) {
      alert('حدث خطأ أثناء النشر: ' + error.message);
      btn.disabled = false;
      btn.textContent = '🚀 نشر الإعلان الآن';
    } else {
      alert('✅ تم نشر إعلانك بنجاح! احتفظ برمزك السري (' + newListing.pin_code + ') لتعديل أو حذف إعلانك لاحقاً.');
      closeAddModal();
      document.getElementById('addListingForm').reset();
      preview.classList.add('hidden');
      btn.disabled = false;
      btn.textContent = '🚀 نشر الإعلان الآن';
      fetchListings();
    }
  });
}

async function ownerAction(id, action) {
  const item = allListings.find(x => x.id === id);
  const enteredPin = prompt('أدخل الرمز السري (PIN) الخاص بهذا الإعلان أو كلمة مرور الإدارة:');
  if (!enteredPin) return;

  if (enteredPin === item.pin_code || enteredPin === CONFIG.ADMIN_PASSWORD) {
    if (action === 'sold') await toggleSold(id, !item.is_sold);
    if (action === 'delete') await deleteListing(id);
    closeModal();
  } else {
    alert('❌ الرمز السري غير صحيح!');
  }
}

async function toggleSold(id, newState) {
  await supabaseClient.from('listings').update({ is_sold: newState }).eq('id', id);
  fetchListings();
}

async function deleteListing(id) {
  if (!confirm('هل أنت متأكد من حذف هذا الإعلان؟')) return;
  await supabaseClient.from('listings'].delete().eq('id', id);
  fetchListings();
}
