// ================= التطبيق الرئيسي المتكامل (app.js) =================
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Iska Iibi Full App Initialized 🚀');
  
  // تهيئة الأحداث وعرض الإعلانات حسب الصفحة الحالية
  await loadAndDisplayListings();
  initSearchAndFilters();
  initMobileMenu();
});

/**
 * 1. جلب الإعلانات وعرضها في الصفحة مع تفعيل تأثيرات الـ 3D التفاعلية
 */
async function loadAndDisplayListings(searchTerm = '', category = '') {
  const gridContainer = document.getElementById('listings-grid');
  if (!gridContainer) return;

  try {
    gridContainer.innerHTML = `
      <div class="col-span-full text-center py-12 text-slate-400">
        <p class="animate-pulse">جاري تحميل الإعلانات...</p>
      </div>
    `;

    const listings = await db.getListings();

    if (!listings || listings.length === 0) {
      gridContainer.innerHTML = `
        <div class="col-span-full text-center py-12 text-slate-500">
          <p class="text-lg">لا توجد إعلانات مضافة حالياً.</p>
          <a href="add-listing.html" class="text-emerald-600 font-bold underline mt-2 inline-block">أضف أول إعلان الآن</a>
        </div>
      `;
      return;
    }

    // تطبيق الفلترة حسب البحث أو التصنيف إن وجدت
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
        <div class="col-span-full text-center py-12 text-slate-500">
          <p class="text-lg">لا توجد نتائج مطابقة لبحثك.</p>
        </div>
      `;
      return;
    }

    gridContainer.innerHTML = '';

    filtered.forEach(item => {
      const cardHTML = `
        <div class="card-3d-wrapper bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden p-4 transition hover:shadow-lg">
          <div class="card-3d relative overflow-hidden rounded-xl bg-slate-100 h-48 cursor-pointer flex items-center justify-center">
            <img src="${item.image_url || CONFIG.DEFAULT_IMG}" 
                 alt="${item.title || 'إعلان'}" 
                 class="w-full h-full object-cover transition duration-300 pointer-events-none">
            <span class="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-lg backdrop-blur">معاينة 3D</span>
          </div>
          <div class="mt-4">
            <h3 class="font-bold text-lg text-slate-800 truncate">${item.title || 'بدون عنوان'}</h3>
            <p class="text-emerald-600 font-extrabold mt-1">$${item.price || '0'}</p>
            <p class="text-slate-500 text-xs mt-2 truncate">📍 ${item.location || 'الصومال'}</p>
            <div class="mt-4 flex gap-2">
              <a href="listing.html?id=${item.id}" class="flex-1 text-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl text-sm font-bold transition">
                التفاصيل
              </a>
              <a href="https://wa.me/${CONFIG.ADMIN_PHONE}?text=${encodeURIComponent('مرحباً، أنا مهتم بالإعلان: ' + (item.title || ''))}" 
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
      <div class="col-span-full text-center py-12 text-red-500">
        <p>حدث خطأ أثناء تحميل الإعلانات. يرجى المحاولة لاحقاً.</p>
      </div>
    `;
  }
}

/**
 * 2. تفعيل البحث والفلترة الفورية
 */
function initSearchAndFilters() {
  const searchInput = document.getElementById('search-input');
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
