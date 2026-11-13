// ================= التطبيق الرئيسي المتكامل (app.js) =================

document.addEventListener('DOMContentLoaded', async () => {
  console.log('Iska Iibi Full App Initialized 🚀');
  
  // تهيئة الأحداث وعرض الإعلانات
  await loadAndDisplayListings();
  initSearchAndFilters();
  initMobileMenu();
});

/**
 * دالة أمان لتطهير النصوص المدخلة وحمايتها من ثغرات الحقن (XSS)
 * تم دمجها من ملف script.js القديم
 */
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * 1. جلب الإعلانات وعرضها في الصفحة مع تفعيل تأثيرات الـ 3D التفاعلية
 */
async function loadAndDisplayListings(searchTerm = '', category = '') {
  const gridContainer = document.getElementById('listingsGrid'); // متوافق مع index.html
  if (!gridContainer) return;

  try {
    gridContainer.innerHTML = `
      <div class="text-center py-12 text-slate-400" style="grid-column: 1 / -1;">
        <p class="animate-pulse">جاري تحميل الإعلانات...</p>
      </div>
    `;

    const listings = await db.getListings(); // متوافق مع supabase.js

    if (!listings || listings.length === 0) {
      gridContainer.innerHTML = `
        <div class="text-center py-12 text-slate-500" style="grid-column: 1 / -1;">
          <p class="text-lg">لا توجد إعلانات مضافة حالياً.</p>
          <button onclick="openAddModal()" class="btn-primary mt-4">أضف أول إعلان الآن</button>
        </div>
      `;
      return;
    }

    // تطبيق الفلترة
    let filtered = listings;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item => 
        (item.title && item.title.toLowerCase().includes(term)) || 
        (item.description && item.description.toLowerCase().includes(term)) ||
        (item.location && item.location.toLowerCase().includes(term))
      );
    }
    if (category && category !== 'all') {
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
      // استخدام دالة escapeHtml لحماية البيانات قبل عرضها
      const safeTitle = escapeHtml(item.title || 'بدون عنوان');
      const safeDesc = escapeHtml(item.description || '');
      const safeLoc = escapeHtml(item.location || 'الصومال');
      const safeImage = item.image_url || CONFIG.DEFAULT_IMG;

      const cardHTML = `
        <div class="card-3d-wrapper bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden p-4 transition hover:shadow-lg">
          <div class="card-3d relative overflow-hidden rounded-xl bg-slate-100 h-48 cursor-pointer flex items-center justify-center" onclick="window.location.href='listing.html?id=${item.id}'">
            <img src="${safeImage}" 
                 alt="${safeTitle}" 
                 class="w-full h-full object-cover transition duration-300 pointer-events-none">
            <span class="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-lg backdrop-blur">معاينة 3D</span>
          </div>
          <div class="mt-4">
            <h3 class="font-bold text-lg text-slate-800 truncate">${safeTitle}</h3>
            <p class="text-emerald-600 font-extrabold mt-1">${item.price || '0'} ${item.currency || '$'}</p>
            <p class="text-slate-500 text-xs mt-2 truncate">📍 ${safeLoc}</p>
            <div class="mt-4 flex gap-2">
              <a href="listing.html?id=${item.id}" class="flex-1 text-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl text-sm font-bold transition">
                التفاصيل
              </a>
              <a href="https://wa.me/${item.phone || CONFIG.ADMIN_PHONE}?text=${encodeURIComponent('مرحباً، أنا مهتم بالإعلان: ' + safeTitle)}" 
                 target="_blank" 
                 class="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-2 rounded-xl text-sm font-bold transition flex items-center justify-center">
                💬 واتساب
              </a>
            </div>
          </div>
        </div>
      `;
      gridContainer.insertAdjacentHTML('beforeend', cardHTML);
    });

    init3DEffects();

  } catch (error) {
    console.error('خطأ في جلب الإعلانات:', error);
    gridContainer.innerHTML = `
      <div class="text-center py-12 text-red-500" style="grid-column: 1 / -1;">
        <p>حدث خطأ أثناء تحميل الإعلانات. يرجى المحاولة لاحقاً.</p>
      </div>
    `;
  }
}

/**
 * 2. تفعيل البحث والفلترة الفورية
 */
function initSearchAndFilters() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      loadAndDisplayListings(e.target.value);
    });
  }
}

/**
 * 3. تفعيل تأثير الـ 3D Card Tilt والتفاعل مع تحريك الماوس
 */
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

/**
 * 4. إدارة القائمة الجانبية للأجهزة الهواتف (إن وجدت)
 */
function initMobileMenu() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
    });
  }
}

// ================= إدارة النافذة المنبثقة (Modal) وإضافة الإعلانات =================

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
    document.getElementById('addListingForm').reset();
  }
}

async function handlePublishSubmit(event) {
  event.preventDefault();
  
  const submitBtn = document.getElementById('submitBtn');
  const originalText = submitBtn.textContent;
  
  submitBtn.disabled = true;
  submitBtn.textContent = 'جاري النشر... ⏳';

  try {
    const title = document.getElementById('title').value;
    const storeName = document.getElementById('storeName').value;
    const category = document.getElementById('category').value;
    const location = document.getElementById('location').value;
    const price = parseFloat(document.getElementById('price').value);
    const currency = document.getElementById('currency').value;
    const phone = document.getElementById('phone').value;
    const description = document.getElementById('description').value;
    const pinCode = document.getElementById('pinCode').value;
    const isNegotiable = document.getElementById('isNegotiable').checked;
    
    const imageFile = document.getElementById('imageFile').files[0];

    let imageUrl = '';
    if (imageFile) {
      imageUrl = await db.uploadImage(imageFile);
    }

    const listingData = {
      title: title,
      store_name: storeName,
      category: category,
      location: location,
      price: price,
      currency: currency,
      phone: phone,
      description: description,
      pin_code: pinCode,
      is_negotiable: isNegotiable,
      image_url: imageUrl || CONFIG.DEFAULT_IMG
    };

    await db.createListing(listingData);

    alert('تم نشر الإعلان بنجاح! 🎉');
    closeAddModal();
    
    // إعادة تحميل الإعلانات لتظهر في الصفحة فوراً
    await loadAndDisplayListings();

  } catch (error) {
    console.error('خطأ أثناء النشر:', error);
    alert('فشل نشر الإعلان. يرجى المحاولة مرة أخرى.\n' + error.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
}
