// ================= التطبيق الرئيسي المتكامل (app.js) - النسخة الآمنة =================

document.addEventListener('DOMContentLoaded', async () => {
  console.log('Iska Iibi Full App Initialized 🚀');
  
  try {
    // 1. تفعيل اللغة المحفوظة (بأمان)
    const savedLang = localStorage.getItem('appLang') || 'en';
    const langSelect = document.getElementById('langSelect');
    if (langSelect) langSelect.value = savedLang;
    changeLanguage(savedLang);

    // 2. تهيئة الأحداث وعرض الإعلانات
    await loadAndDisplayListings();
    initSearchAndFilters();
    initMobileMenu();
  } catch (error) {
    console.error("Initialization Error:", error);
  }
});

// ================= 1. نظام اللغات (Language System) =================

const translations = {
  en: {
    search_placeholder: "Search for phone, car, livestock, store, city...",
    add_listing: "➕ Add Listing",
    cat_all: "🏠 All",
    cat_elec: "📱 Electronics",
    cat_cars: "🚗 Cars",
    cat_livestock: "🐑 Livestock",
    cat_realestate: "🏢 Real Estate",
    cat_services: "🛠️ Services",
    sort_newest: "🕒 Newest First",
    sort_price_asc: "💰 Price: Low to High",
    sort_price_desc: "💎 Price: High to Low",
    modal_add_title: "➕ Add New Listing",
    modal_add_sub: "Enter item details clearly to attract buyers",
    lbl_image: "📸 Item Image (Phone or Camera)",
    lbl_store: "🏪 Store / Gallery Name *",
    lbl_title: "🏷️ Listing Title *",
    lbl_cat: "📂 Category *",
    lbl_loc: "📍 City / Region *",
    lbl_price: "💰 Price *",
    lbl_currency: "💵 Currency",
    lbl_negotiable: "Price is Negotiable",
    lbl_phone: "📞 Phone / WhatsApp *",
    lbl_desc: "📝 Description & Details *",
    lbl_pin: "🔑 Secret PIN (4 digits to edit/delete) *",
    btn_publish: "🚀 Publish Listing Now",
    btn_loading: "Uploading... ⏳",
    btn_compressing: "Compressing Image... 🗜️"
  },
  ar: {
    search_placeholder: "ابحث عن هاتف، سيارة، مواشي، متجر، مدينة...",
    add_listing: "➕ إضافة إعلان",
    cat_all: "🏠 الكل",
    cat_elec: "📱 إلكترونيات",
    cat_cars: "🚗 سيارات",
    cat_livestock: "🐑 مواشي",
    cat_realestate: "🏢 عقارات",
    cat_services: "🛠️ خدمات",
    sort_newest: "🕒 الأحدث أولاً",
    sort_price_asc: "💰 السعر: من الأقل للأعلى",
    sort_price_desc: "💎 السعر: من الأعلى للأقل",
    modal_add_title: "➕ إضافة إعلان جديد",
    modal_add_sub: "أدخل تفاصيل العنصر بوضوح لجذب المشترين",
    lbl_image: "📸 صورة العنصر (هاتف أو كاميرا)",
    lbl_store: "🏪 اسم المتجر / المعرض *",
    lbl_title: "🏷️ عنوان الإعلان *",
    lbl_cat: "📂 التصنيف *",
    lbl_loc: "📍 المدينة / المنطقة *",
    lbl_price: "💰 السعر *",
    lbl_currency: "💵 العملة",
    lbl_negotiable: "السعر قابل للتفاوض",
    lbl_phone: "📞 الهاتف / واتساب *",
    lbl_desc: "📝 الوصف والتفاصيل *",
    lbl_pin: "🔑 الرمز السري (4 أرقام للتعديل/الحذف) *",
    btn_publish: "🚀 نشر الإعلان الآن",
    btn_loading: "جاري النشر... ⏳",
    btn_compressing: "جاري ضغط الصورة... 🗜️"
  },
  so: {
    search_placeholder: "Raadi taleefan, baabuur, xoolo, dukaan, magaalo...",
    add_listing: "➕ Ku dar Xayaysiis",
    cat_all: "🏠 Dhammaan",
    cat_elec: "📱 Elektaroonik",
    cat_cars: "🚗 Baabuur",
    cat_livestock: "🐑 Xoolo",
    cat_realestate: "🏢 Guryo",
    cat_services: "🛠️ Adeegyo",
    sort_newest: "🕒 Kuwa Cusub",
    sort_price_asc: "💰 Qiimaha: Ka yar ilaa ka badan",
    sort_price_desc: "💎 Qiimaha: Ka badan ilaa ka yar",
    modal_add_title: "➕ Ku dar Xayaysiis Cusub",
    modal_add_sub: "Geli faahfaahinta shayga si cad si aad u soo jiidato macaamiisha",
    lbl_image: "📸 Sawirka Shayga (Taleefan ama Kaamera)",
    lbl_store: "🏪 Magaca Dukaanka / Bandhigga *",
    lbl_title: "🏷️ Cinwaanka Xayaysiiska *",
    lbl_cat: "📂 Qaybta *",
    lbl_loc: "📍 Magaalada / Gobolka *",
    lbl_price: "💰 Qiimaha *",
    lbl_currency: "💵 Lacagta",
    lbl_negotiable: "Qiimaha waa laga wada hadli karaa",
    lbl_phone: "📞 Taleefan / Watsab *",
    lbl_desc: "📝 Sharaxaad & Faahfaahin *",
    lbl_pin: "🔑 PIN Sir ah (4 lambar si wax looga beddelo) *",
    btn_publish: "🚀 Daabac Xayaysiiska Hadda",
    btn_loading: "Garaacaya... ⏳",
    btn_compressing: "Sawirka waa la yareynayaa... 🗜️"
  }
};

function changeLanguage(lang) {
  try {
    localStorage.setItem('appLang', lang);
    
    // تعديل اتجاه الصفحة للعربية (بأمان)
    const htmlRoot = document.getElementById('htmlRoot');
    if (htmlRoot) {
      if (lang === 'ar') {
        htmlRoot.setAttribute('dir', 'rtl');
        htmlRoot.setAttribute('lang', 'ar');
      } else {
        htmlRoot.setAttribute('dir', 'ltr');
        htmlRoot.setAttribute('lang', lang);
      }
    }

    const t = translations[lang] || translations['en'];

    // تحديث النصوص (استخدام الدالة الآمنة)
    const setText = (id, text, isPlaceholder = false) => {
      const el = document.getElementById(id);
      if (el) {
        if (isPlaceholder) el.placeholder = text;
        else el.innerHTML = text; 
      }
    };

    setText('searchInput', t.search_placeholder, true);
    setText('btnAddListing', t.add_listing);
    setText('catAll', t.cat_all);
    setText('catElec', t.cat_elec);
    setText('catCars', t.cat_cars);
    setText('catLivestock', t.cat_livestock);
    setText('catRealEstate', t.cat_realestate);
    setText('catServices', t.cat_services);
    setText('sortNewest', t.sort_newest);
    setText('sortPriceAsc', t.sort_price_asc);
    setText('sortPriceDesc', t.sort_price_desc);
    setText('modalAddTitle', t.modal_add_title);
    setText('modalAddSub', t.modal_add_sub);
    setText('lblImage', t.lbl_image);
    setText('lblStoreName', t.lbl_store);
    setText('lblTitle', t.lbl_title);
    setText('lblCategory', t.lbl_cat);
    setText('lblLocation', t.lbl_loc);
    setText('lblPrice', t.lbl_price);
    setText('lblCurrency', t.lbl_currency);
    setText('lblNegotiable', t.lbl_negotiable);
    setText('lblPhone', t.lbl_phone);
    setText('lblDesc', t.lbl_desc);
    setText('lblPin', t.lbl_pin);
    
    const submitBtn = document.getElementById('submitBtn');
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.innerHTML = t.btn_publish;
    }
  } catch (e) {
    console.error("Language Error:", e);
  }
}

// ================= 2. ضغط الصور =================

async function compressImage(file, maxWidth = 800, maxHeight = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) { height *= maxWidth / width; width = maxWidth; }
        } else {
          if (height > maxHeight) { width *= maxHeight / height; height = maxHeight; }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          resolve(new File([blob], file.name, { type: 'image/jpeg', lastModified: Date.now() }));
        }, 'image/jpeg', quality);
      };
    };
    reader.onerror = error => reject(error);
  });
}

// ================= 3. جلب وعرض الإعلانات =================

function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

async function loadAndDisplayListings(searchTerm = '', category = '') {
  const gridContainer = document.getElementById('listingsGrid');
  if (!gridContainer) return; // تأمين إذا لم تكن الحاوية موجودة

  try {
    gridContainer.innerHTML = `
      <div class="text-center py-12 text-slate-400" style="grid-column: 1 / -1;">
        <p class="animate-pulse">جاري تحميل الإعلانات...</p>
      </div>
    `;

    // التحقق من وجود دالة db
    if (typeof db === 'undefined' || !db.getListings) {
        throw new Error("Database not loaded");
    }

    const listings = await db.getListings();

    if (!listings || listings.length === 0) {
      gridContainer.innerHTML = `
        <div class="text-center py-12 text-slate-500" style="grid-column: 1 / -1;">
          <p class="text-lg">لا توجد إعلانات مضافة حالياً.</p>
          <button onclick="openAddModal()" class="btn-primary mt-4">أضف أول إعلان الآن</button>
        </div>
      `;
      return;
    }

    let filtered = listings;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item => 
        (item.title && item.title.toLowerCase().includes(term)) || 
        (item.description && item.description.toLowerCase().includes(term)) ||
        (item.location && item.location.toLowerCase().includes(term))
      );
    }
    if (category && category !== 'all' && category !== 'الكل') {
      filtered = filtered.filter(item => item.category === category);
    }

    if (filtered.length === 0) {
      gridContainer.innerHTML = `
        <div class="text-center py-12 text-slate-500" style="grid-column: 1 / -1;">
          <p class="text-lg">لا توجد نتائج مطابقة لبحثك.</p>
        </div>
      `;
      return;
    }

    gridContainer.innerHTML = '';

    filtered.forEach(item => {
      const safeTitle = escapeHtml(item.title || 'بدون عنوان');
      const safeLoc = escapeHtml(item.location || 'الصومال');
      const safeImage = item.image_url || (typeof CONFIG !== 'undefined' ? CONFIG.DEFAULT_IMG : '');

      const cardHTML = `
        <div class="card-3d-wrapper bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden p-4 transition hover:shadow-lg">
          <div class="card-3d relative overflow-hidden rounded-xl bg-slate-100 h-48 cursor-pointer flex items-center justify-center" onclick="window.location.href='listing.html?id=${item.id}'">
            <img src="${safeImage}" alt="${safeTitle}" class="w-full h-full object-cover transition duration-300 pointer-events-none">
            <span class="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-lg backdrop-blur">معاينة 3D</span>
          </div>
          <div class="mt-4">
            <h3 class="font-bold text-lg text-slate-800 truncate">${safeTitle}</h3>
            <p class="text-emerald-600 font-extrabold mt-1">${item.price || '0'} ${item.currency || '$'}</p>
            <p class="text-slate-500 text-xs mt-2 truncate">📍 ${safeLoc}</p>
            <div class="mt-4 flex gap-2">
              <a href="listing.html?id=${item.id}" class="flex-1 text-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl text-sm font-bold transition">التفاصيل</a>
              <a href="https://wa.me/${item.phone || (typeof CONFIG !== 'undefined' ? CONFIG.ADMIN_PHONE : '')}?text=${encodeURIComponent('مرحباً، أنا مهتم بالإعلان: ' + safeTitle)}" target="_blank" class="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-2 rounded-xl text-sm font-bold transition flex items-center justify-center">💬 واتساب</a>
            </div>
          </div>
        </div>
      `;
      gridContainer.insertAdjacentHTML('beforeend', cardHTML);
    });

    init3DEffects();

  } catch (error) {
    console.error('خطأ في جلب الإعلانات:', error);
    gridContainer.innerHTML = `<div class="text-center py-12 text-red-500" style="grid-column: 1 / -1;"><p>حدث خطأ أثناء تحميل الإعلانات. يرجى المحاولة لاحقاً.</p></div>`;
  }
}

// ================= 4. إدارة البحث والنوافذ =================

function initSearchAndFilters() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => loadAndDisplayListings(e.target.value));
  }
}

function init3DEffects() {
  const wrappers = document.querySelectorAll('.card-3d-wrapper');
  wrappers.forEach(wrapper => {
    const card = wrapper.querySelector('.card-3d');
    if (!card) return;
    wrapper.addEventListener('mousemove', (e) => {
      const rect = wrapper.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const rotateX = -(y - centerY) / 8;
      const rotateY = (x - centerX) / 8;
      card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`;
    });
    wrapper.addEventListener('mouseleave', () => {
      card.style.transform = 'rotateX(0deg) rotateY(0deg) scale(1)';
    });
  });
}

function initMobileMenu() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
  }
}

function openAddModal() {
  const modal = document.getElementById('addModal');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.remove('hidden');
  }
}

function closeAddModal() {
  const modal = document.getElementById('addModal');
  if (modal) {
    modal.style.display = 'none';
    modal.classList.add('hidden');
    const form = document.getElementById('addListingForm');
    if (form) form.reset();
  }
}

// ================= 5. نشر الإعلان =================

async function handlePublishSubmit(event) {
  if (event) event.preventDefault();
  
  const submitBtn = document.getElementById('submitBtn');
  if (!submitBtn) return; 

  const currentLang = localStorage.getItem('appLang') || 'en';
  const t = translations[currentLang] || translations['en'];
  
  submitBtn.disabled = true;
  submitBtn.textContent = t.btn_loading || "Loading...";

  try {
    const title = document.getElementById('title')?.value;
    const storeName = document.getElementById('storeName')?.value;
    const category = document.getElementById('category')?.value;
    const location = document.getElementById('location')?.value;
    const price = parseFloat(document.getElementById('price')?.value);
    const currency = document.getElementById('currency')?.value;
    const phone = document.getElementById('phone')?.value;
    const description = document.getElementById('description')?.value;
    const pinCode = document.getElementById('pinCode')?.value;
    const isNegotiable = document.getElementById('isNegotiable')?.checked || false;
    
    const imageFileInput = document.getElementById('imageFile');
    const imageFile = imageFileInput && imageFileInput.files ? imageFileInput.files[0] : null;
    
    let imageUrl = '';

    if (imageFile) {
      submitBtn.textContent = t.btn_compressing || "Compressing...";
      const compressedFile = await compressImage(imageFile);
      
      submitBtn.textContent = t.btn_loading || "Uploading...";
      
      if (typeof db === 'undefined' || !db.uploadImage) {
          throw new Error("Upload function not found");
      }
      imageUrl = await db.uploadImage(compressedFile);
    }

    const listingData = {
      title, store_name: storeName, category, location, price, currency, 
      phone, description, pin_code: pinCode, is_negotiable: isNegotiable,
      image_url: imageUrl || (typeof CONFIG !== 'undefined' ? CONFIG.DEFAULT_IMG : '')
    };

    if (typeof db === 'undefined' || !db.createListing) {
        throw new Error("Create function not found");
    }
    await db.createListing(listingData);

    alert('تم نشر الإعلان بنجاح! 🎉');
    closeAddModal();
    await loadAndDisplayListings();

  } catch (error) {
    console.error('خطأ أثناء النشر:', error);
    alert('فشل نشر الإعلان. يرجى المحاولة مرة أخرى.\n' + error.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = t.btn_publish || "🚀 Publish Listing Now"; 
  }
}
