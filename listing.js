// listing.js - إدارة وعرض تفاصيل عنصر معين بناءً على معرفه (ID)

document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const listingId = urlParams.get('id');

    if (!listingId) {
        showError('لم يتم تحديد العنصر المطلوب.');
        return;
    }

    await fetchListingDetails(listingId);
});

/**
 * جلب تفاصيل قائمة معينة من Supabase وعرضها
 */
async function fetchListingDetails(id) {
    const container = document.getElementById('listing-detail-container');
    if (!container) return;

    try {
        container.innerHTML = '<p class="loading-text" style="text-align:center;">جاري تحميل التفاصيل...</p>';

        // استخدام دالة db المتصلة بـ supabase.js
        const data = await db.getListingById(id);

        if (!data) {
            container.innerHTML = '<p class="no-data" style="text-align:center;">العنصر غير موجود أو تم حذفه.</p>';
            return;
        }

        // تجهيز البيانات
        const imageUrl = data.image_url || CONFIG.DEFAULT_IMG;
        const phone = data.phone || CONFIG.ADMIN_PHONE;
        const whatsappText = encodeURIComponent(`مرحباً، أنا مهتم بالإعلان: ${data.title}`);
        
        // تاريخ الإضافة
        const dateObj = data.created_at ? new Date(data.created_at) : new Date();
        const formattedDate = dateObj.toLocaleDateString('ar');

        // عرض التفاصيل بطريقة احترافية وآمنة
        container.innerHTML = `
            <div class="listing-detail-card">
                <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(data.title)}" style="width: 100%; max-height: 450px; object-fit: cover; border-radius: var(--radius); margin-bottom: 1.5rem; border: 1px solid var(--border-color);">
                
                <h1>${escapeHtml(data.title || 'بدون عنوان')}</h1>
                <p class="price-tag">${data.price ? data.price + ' ' + (data.currency || '$') : 'السعر غير محدد'}</p>
                
                <div class="meta-info" style="display: flex; gap: 15px; flex-wrap: wrap; margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid var(--border-color);">
                    <span>📍 الموقع: ${escapeHtml(data.location || 'غير محدد')}</span>
                    <span>🏪 المتجر: ${escapeHtml(data.store_name || 'غير محدد')}</span>
                    <span>🗓️ تاريخ الإضافة: ${formattedDate}</span>
                </div>

                <div class="description-box">
                    <h3>الوصف:</h3>
                    <p>${escapeHtml(data.description || 'لا يوجد وصف متاح.')}</p>
                </div>

                <div class="actions" style="display: flex; gap: 10px; margin-top: 2rem;">
                    <a href="index.html" class="back-btn">⬅️ العودة للرئيسية</a>
                    <a href="https://wa.me/${escapeHtml(phone)}?text=${whatsappText}" target="_blank" class="back-btn" style="background-color: #25D366; color: white; flex-grow: 1; text-align: center; border: none;">
                        💬 تواصل عبر واتساب
                    </a>
                </div>
            </div>
        `;

    } catch (err) {
        console.error('خطأ أثناء جلب تفاصيل العنصر:', err.message);
        container.innerHTML = `<p class="error-text" style="text-align:center; color:red;">حدث خطأ أثناء جلب البيانات: ${escapeHtml(err.message)}</p>`;
    }
}

/**
 * عرض رسالة الخطأ للمستخدم
 */
function showError(message) {
    const container = document.getElementById('listing-detail-container');
    if (container) {
        container.innerHTML = `<p class="error-text" style="text-align:center; color:red;">${escapeHtml(message)}</p>`;
    }
}

/**
 * دالة أمان لتطهير النصوص المدخلة وحمايتها من ثغرات الحقن (XSS)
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
