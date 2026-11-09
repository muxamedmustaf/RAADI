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
        container.innerHTML = '<p class="loading-text">جاري تحميل التفاصيل...</p>';

        const { data, error } = await window.supabaseClient
            .from('listings')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            throw error;
        }

        if (!data) {
            container.innerHTML = '<p class="no-data">العنصر غير موجود أو تم حذفه.</p>';
            return;
        }

        // عرض التفاصيل بطريقة احترافية وآمنة
        container.innerHTML = `
            <div class="listing-detail-card">
                <h1>${escapeHtml(data.title || 'بدون عنوان')}</h1>
                <p class="price-tag">${data.price ? '$' + data.price : ''}</p>
                <div class="description-box">
                    <h3>الوصف:</h3>
                    <p>${escapeHtml(data.description || 'لا يوجد وصف متاح.')}</p>
                </div>
                <div class="meta-info">
                    <small>تاريخ الإضافة: ${new Date(data.created_at).toLocaleDateString('ar')}</small>
                </div>
                <div class="actions">
                    <a href="index.html" class="back-btn">العودة للرئيسية</a>
                </div>
            </div>
        `;

    } catch (err) {
        console.error('خطأ أثناء جلب تفاصيل العنصر:', err.message);
        container.innerHTML = `<p class="error-text">حدث خطأ أثناء جلب البيانات: ${escapeHtml(err.message)}</p>`;
    }
}

/**
 * عرض رسالة الخطأ للمستخدم
 */
function showError(message) {
    const container = document.getElementById('listing-detail-container');
    if (container) {
        container.innerHTML = `<p class="error-text">${escapeHtml(message)}</p>`;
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
